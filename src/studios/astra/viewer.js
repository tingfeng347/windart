import * as T from 'three'
import { clamp, lightStudio, point, rad } from './materials.js'
import { icon, gestures } from './controls.js'
import { modelText, descriptions } from './labels.js'
import { choice, label } from '../common.js'
import { clearNotes, drawNotes } from './annotations.js'
import { createBracket } from './bracket.js'
import { createBoard } from './board.js'
import { createFlex } from './flex.js'
import { canvasRenderer } from './canvas.js'

export const factories = {
  'technical-drawing': createBracket,
  'pcb-routing': createBoard,
  'flexible-circuit': createFlex,
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export function createViewer(ui, language, rendererChanged, saveView) {
  let lang = language,
    tr = choice(lang),
    sceneKey,
    file
  const translate = (name) => modelText(lang, name)
  const { root, canvas } = ui
  let renderer, light
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 30)
  camera.position.z = 10
  camera.updateMatrixWorld()
  const pivot = new T.Group()
  scene.add(pivot)

  let model,
    preset,
    layer,
    mode = 0
  let running = false,
    rotating = true,
    notes = false
  let width = 1,
    height = 1,
    moving = false
  const page = root.closest('.as-page')
  const header = page.querySelector('.as-head')
  const footer = ui.$('.scene-footer')
  const panel = ui.$('.title-block')
  let area, expanded
  let frame = 0,
    lastFrame = 0,
    firstSpin = 0
  let saveURL, spinStart, detail, transition
  const offset = point(0, 0, 0)
  const nearestTurn = (radians, current) =>
    radians + Math.round((current - radians) / (2 * Math.PI)) * 2 * Math.PI
  const target = {
    pitch: 0,
    yaw: 0,
    roll: 0,
    scale: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    mix: 0,
    focus: 0,
    inspect: 0,
    centerX: 0.5,
    centerY: 0.5,
    fit: 1,
  }
  const pose = { ...target }
  let fullRatio = 1,
    motionRatio = 1,
    slowFrames = 0

  function resolution(movingFrame, force = false) {
    let ratio = movingFrame ? Math.min(motionRatio, fullRatio) : fullRatio
    if (!renderer.isWebGLRenderer) {
      const budget = movingFrame ? 750_000 : 2_000_000
      ratio = Math.min(ratio, movingFrame ? 1 : 1.6, Math.sqrt(budget / (width * height)))
    }
    if (
      force ||
      ui.canvas.width !== Math.floor(width * ratio) ||
      ui.canvas.height !== Math.floor(height * ratio)
    ) {
      renderer.setDrawingBufferSize(width, height, ratio)
    }
  }

  function replaceCanvas(next) {
    const focused = document.activeElement === ui.canvas
    next.hidden = ui.canvas.hidden
    next.ariaLabel = ui.canvas.ariaLabel
    ui.canvas.replaceWith(next)
    ui.canvas = next
    if (focused) next.focus({ preventScroll: true })
    resolution(false, true)
    rendererChanged(renderer.isWebGLRenderer ? 'webgl' : 'canvas')
    schedule()
  }

  function useCanvas() {
    if (ui.canvas !== canvas) return
    renderer?.dispose()
    scene.clear().add(pivot)
    scene.environment = null
    const next = canvas.cloneNode(false)
    renderer = canvasRenderer(next)
    light = null
    replaceCanvas(next)
  }

  function enableWebGL() {
    const settings = { antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' }
    try {
      const context = canvas.getContext('webgl2', settings)
      if (!context || context.isContextLost()) return useCanvas()
      const gpu = new T.WebGLRenderer({ context, canvas, ...settings })
      gpu.localClippingEnabled = true
      gpu.toneMapping = T.NeutralToneMapping
      gpu.setClearColor(0, 0)
      renderer = gpu
      light = lightStudio(gpu, scene)
      if (model) light(...model.lighting)
      if (ui.canvas !== canvas) replaceCanvas(canvas)
    } catch (error) {
      console.warn('Astra WebGL', error)
      useCanvas()
    }
  }

  enableWebGL()
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    useCanvas()
  })
  canvas.addEventListener('webglcontextrestored', enableWebGL)

  function schedule() {
    if (running && !frame && !document.hidden) frame = requestAnimationFrame(render)
  }

  function sameBox(previous, next) {
    return (
      previous &&
      previous.x === next.x &&
      previous.y === next.y &&
      previous.width === next.width &&
      previous.height === next.height
    )
  }

  function resize(onlyIfChanged = false) {
    if (!running || !ui.board.clientWidth || !ui.board.clientHeight) return
    const bounds = ui.board.getBoundingClientRect()
    const slot = ui.frame.getBoundingClientRect()
    const resized = width !== ui.board.clientWidth || height !== ui.board.clientHeight
    width = ui.board.clientWidth
    height = ui.board.clientHeight
    // The grid measures the space beside (or above) the explanatory text.
    // It never clips the camera. The renderer, gestures and SVGs share the
    // full page in both the overview and the centred view.
    const nextArea = {
      x: slot.left - bounds.left,
      y: slot.top - bounds.top,
      width: slot.width,
      height: slot.height,
    }
    const top = header.getBoundingClientRect().bottom - bounds.top
    const tools = footer.getBoundingClientRect()
    const bottom = target.focus ? Math.min(tools.top, panel.getBoundingClientRect().top) : tools.top
    const nextExpanded = {
      x: tools.left - bounds.left,
      y: top,
      width: tools.width,
      height: Math.max(1, bottom - bounds.top - top),
    }
    const ratio = Math.min(Math.max(1.4, devicePixelRatio), 2, Math.sqrt(3_800_000 / (width * height)))
    if (
      onlyIfChanged &&
      !resized &&
      ratio === fullRatio &&
      sameBox(area, nextArea) &&
      sameBox(expanded, nextExpanded)
    ) return
    area = nextArea
    expanded = nextExpanded
    const region = target.focus ? expanded : area
    target.centerX = (region.x + region.width / 2) / width
    target.centerY = (region.y + region.height * (target.focus ? 0.5 : 0.49)) / height
    // The long flex assembly can use more of the horizontal space available
    // in native fullscreen. The ordinary wheel zoom keeps the same scale.
    const flex = sceneKey === 'flexible-circuit'
    const tall = flex && document.fullscreenElement?.contains(root)
    const fitHeight = tall ? expanded.height * 1.52 : area.height * (flex ? 1.16 : 1.08)
    target.fit = Math.min(fitHeight, region.width * (sceneKey === 'technical-drawing' ? 1.35 : 1.04)) / height
    if (resized || reduced.matches) {
      pose.centerX = target.centerX
      pose.centerY = target.centerY
      pose.fit = target.fit
    }
    ui.board.style.setProperty('--head-h', top + 'px')
    ui.board.style.setProperty('--frame-w', slot.width + 'px')
    ui.board.style.setProperty('--frame-h', slot.height + 'px')
    camera.right = width / height / 2
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    fullRatio = ratio
    motionRatio = fullRatio
    slowFrames = 0
    resolution(false)
    schedule()
  }

  const observer = new ResizeObserver(() => resize(true))
  for (const element of [ui.board, ui.frame, panel, header, footer]) observer.observe(element)

  function updateFocus() {
    const focused = target.zoom > 1.09 || !!document.fullscreenElement?.contains(root)
    if (focused === !!target.focus) return
    target.focus = Number(focused)
    root.classList.toggle('focused', focused)
    resize()
  }
  document.addEventListener('fullscreenchange', () => {
    if (target.zoom > 1.09) resize()
    else updateFocus()
  })

  function setSpin(on) {
    rotating = on && !preset?.paper
    firstSpin = performance.now()
    spinStart = { yaw: target.yaw, pitch: target.pitch, roll: target.roll, time: 0 }
    spinLabel()
    schedule()
  }
  function spinLabel() {
    const button = ui.action('spin')
    button.setAttribute('aria-pressed', String(rotating))
    label(button, rotating ? tr('暂停自动旋转', 'Pause rotation') : tr('自动旋转', 'Auto-rotate'))
    button.innerHTML =
      icon(rotating ? 'pause' : 'play') + '<span>' + tr('自动旋转', 'Auto-rotate') + '</span>'
  }

  function setNotes(on) {
    notes = on
    ui.action('notes').setAttribute('aria-pressed', String(on))
    if (!notes) clearNotes(ui)
    if (notes && rotating) setSpin(false)
    schedule()
  }

  function setZoom(value) {
    if (target.inspect && value <= 1.09) return leaveDetail()
    target.zoom = clamp(value, 0.7, preset.paper ? 6 : 12)
    updateFocus()
    if (target.zoom <= 1) target.panX = target.panY = 0
    if (target.zoom > 1.09 && rotating) setSpin(false)

    const label = Math.round(target.zoom * 100) + '%'
    const reset = ui.action('zoomReset')
    reset.textContent = label
    reset.setAttribute('aria-label', label + tr(' · 恢复原始比例', ' · Reset zoom'))
    ui.action('out').disabled = target.zoom <= 0.7
    ui.action('in').disabled = target.zoom >= (preset.paper ? 6 : 12)
    schedule()
  }

  function move(dx, dy) {
    if (!running) return
    const limit = Math.max(0.16, target.zoom * 0.38)
    target.panX = clamp(target.panX + dx / width, -limit, limit)
    target.panY = clamp(target.panY + dy / height, -limit, limit)
    schedule()
  }
  function orbit(dx, dy) {
    if (rotating && (dx || dy)) setSpin(false)
    target.pitch = clamp(target.pitch + (dy / Math.min(width, height)) * 4.2, -Math.PI, Math.PI)
    target.yaw += (dx / Math.min(width, height)) * 4.8
    schedule()
  }

  // Zoom about the actual 3D feature. Store the caller's orbit so that returning
  // from a close-up preserves the user's viewpoint, even after manual rotation.
  function inspect(index) {
    const note = model.notes(mode, pose.mix, layer)[index]
    if (!note) return
    setSpin(false)
    setNotes(false)
    detail = { saved: { ...target }, note }
    target.inspect = 1
    target.panX = target.panY = 0
    if (note.angle) {
      target.pitch = rad(note.angle[0])
      target.yaw = nearestTurn(rad(note.angle[1]), pose.yaw)
      target.roll = nearestTurn(rad(note.angle[2] || 0), pose.roll)
    }
    setZoom(note.zoom || 3.5)
    ui.back.hidden = false
    ui.back.querySelector('span').textContent = tr('返回整体', 'Back') + ' · ' + translate(note.label)
    ui.back.focus({ preventScroll: true })
  }

  function leaveDetail() {
    if (!target.inspect) return
    setSpin(false)
    const { pitch, yaw, roll, zoom, panX, panY } = detail.saved
    Object.assign(target, { pitch, yaw: nearestTurn(yaw, pose.yaw), roll, inspect: 0 })
    setZoom(zoom)
    Object.assign(target, { panX, panY })
    setNotes(true)
    ui.back.hidden = true
    if (root.contains(document.activeElement) && document.activeElement !== ui.slider)
      ui.canvas.focus({ preventScroll: true })
  }

  function home() {
    const single = layer >= 0 && preset.layers
    target.inspect = 0
    ui.back.hidden = true
    target.pitch = rad(single ? -10 : preset.pitch)
    target.yaw = nearestTurn(rad(single ? -3 : preset.yaw), pose.yaw)
    target.roll = single ? 0 : rad(preset.roll || 0)
    adjustBend(1, target.mix)
    target.scale = 1 / (single ? 85 : preset.span)
    setZoom(1)
  }

  // Rotate the fold into view as it lifts out of the drawing plane. Only add
  // the change in angle, preserving the orbit chosen by hand.
  function adjustBend(from, to) {
    if (!preset.bent) return
    const toAdjust = target.inspect ? detail.saved : target
    for (const axis of ['pitch', 'yaw', 'roll'])
      toAdjust[axis] += rad(preset.bent[axis] - preset[axis]) * (from - to)
  }

  function showValue(amount) {
    ui.slider.value = Math.round(1000 * amount)
    ui.slider.style.setProperty('--filled', amount * 100 + '%')
    const text = preset.setting.format(amount)
    ui.readout.textContent = text
    ui.slider.setAttribute('aria-valuetext', text)
  }
  function setValue(amount) {
    adjustBend(target.mix, amount)
    target.mix = amount
    if (preset.setting) showValue(amount)
    schedule()
  }

  function fileLink(next) {
    file = next
    if (saveURL) URL.revokeObjectURL(saveURL)
    saveURL = null
    ui.download.hidden = !file
    if (!file) return
    if (file.text) saveURL = URL.createObjectURL(new Blob([file.text], { type: 'image/svg+xml' }))
    ui.download.href = saveURL || file.url
    ui.download.download = file.name
    downloadLabel()
  }
  function downloadLabel() {
    if (!file) return
    ui.download.querySelector('span').textContent = translate(file.label)
    ui.download.title = tr('下载 ', 'Download ') + translate(file.label)
    ui.download.setAttribute('aria-label', ui.download.title)
  }

  function selectLayer(index) {
    if (target.inspect) leaveDetail()
    const changed = index >= 0 !== layer >= 0
    layer = index
    setSpin(false)
    if (changed) home()
    for (const button of ui.layers.children) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.layer) === layer))
    }
    if (preset.layerFile) fileLink(layer < 0 ? preset.file : preset.layerFile(layer))
    const desc = preset.layers?.[layer]
    ui.readout.textContent = desc
      ? 'L' + (index + 1) + ' · ' + translate(desc)
      : preset.setting.format(target.mix)
    schedule()
  }

  function choose(i, first = false) {
    const previous = first ? null : preset
    transition = null
    detail = null
    pose.inspect = target.inspect = 0
    clearNotes(ui)
    ui.pulses.replaceChildren()
    mode = i
    preset = model.views[i]
    ui.pulses.toggleAttribute('hidden', !preset.pulses)
    if (preset.pulses) ui.pulses.innerHTML = preset.pulses
    root.dataset.view = String(i)
    root.classList.toggle('drawing', !!preset.paper)
    ui.label.textContent = preset.kicker
    ui.title.textContent = model.title
    ui.paper.hidden = !preset.paper
    ui.paper.innerHTML = preset.paper || ''
    if (preset.paper && !reduced.matches) {
      // Normalize only the on-screen geometry. The downloadable SVG is static.
      ui.paper.querySelectorAll('.draft-lines :is(path,circle)').forEach((stroke, index) => {
        if (stroke.closest('[stroke-dasharray]')) return
        stroke.setAttribute('pathLength', '1')
        stroke.classList.add('trace-in')
        stroke.style.setProperty('--delay', Math.min(550, index * 42) + 'ms')
      })
    }
    ui.canvas.hidden = !!preset.paper
    ui.board.tabIndex = preset.paper ? 0 : -1
    ui.params.hidden = !preset.setting
    ui.action('spin').hidden = ui.action('notes').hidden = !!preset.paper
    ui.layers.hidden = !preset.layers
    layer = -1
    localize()
    setValue(preset.setting?.initial ?? 0)
    fileLink(preset.file)
    setNotes(!!preset.notes)
    home()
    setSpin(!reduced.matches && i === 0 && first)
    if (first || preset.paper || reduced.matches) {
      Object.assign(pose, target)
      if (first && !reduced.matches) {
        pose.yaw -= 0.15
        pose.scale *= 0.96
      }
    } else if (!previous.paper && (preset.setting || previous.setting) && !pose.focus) {
      transition = {
        from: { ...pose },
        start: performance.now(),
        duration: preset.duration || previous.duration || 850,
      }
    }
    schedule()
  }

  function localize() {
    ui.canvas.ariaLabel = tr(
      '三维模型，拖动或按方向键旋转，Home 复位',
      '3D model. Drag or use arrow keys to rotate. Home resets the view.',
    )
    ui.modes.ariaLabel = tr('视图', 'View')
    ui.layers.ariaLabel = tr('选择板层', 'Select layer')
    const noteLabel = tr('标注', 'Labels')
    label(ui.action('notes'), noteLabel)
    ui.action('notes').querySelector('span').textContent = noteLabel
    for (const [name, zh, en] of [
      ['out', '缩小', 'Zoom out'],
      ['zoomReset', '恢复原始比例', 'Reset zoom'],
      ['in', '放大', 'Zoom in'],
      ['reset', '复位视角', 'Reset view'],
    ])
      label(ui.action(name), tr(zh, en))
    spinLabel()
    downloadLabel()
    ui.hint.textContent = preset.paper
      ? tr('拖动平移 · 滚轮缩放', 'Drag to pan · Scroll to zoom')
      : tr('拖动旋转 · 滚轮缩放', 'Drag to rotate · Scroll to zoom')
    ui.caption.textContent = preset.paper ? '' : tr(...descriptions[sceneKey][mode])
    ui.modes.innerHTML = model.views
      .map(
        ({ name, glyph }, i) =>
          `<button data-view="${i}" aria-label="${translate(name)}" aria-pressed="${i === mode}">${icon(glyph)}<span>${translate(name)}</span></button>`,
      )
      .join('')
    if (preset.setting) {
      ui.$('.parameter-label').textContent = translate(preset.setting.label)
      ui.slider.ariaLabel = translate(preset.setting.label)
    }
    ui.layers.innerHTML = (preset.layers || [])
      .map(
        (name, id) =>
          `<button aria-label="L${id + 1} ${translate(name)}" title="${translate(name)}" data-layer="${id}" aria-pressed="${layer === id}">L${id + 1}</button>`,
      )
      .join('')
    if (layer >= 0) ui.readout.textContent = 'L' + (layer + 1) + ' · ' + translate(preset.layers[layer])
    if (detail)
      ui.back.querySelector('span').textContent =
        tr('返回整体', 'Back') + ' · ' + translate(detail.note.label)
    schedule()
  }

  function spin(dt, now) {
    const step = dt * clamp((now - firstSpin - 1100) / 1350, 0, 1)
    // Thin parts would briefly disappear in a full turn. A gentle two-axis
    // orbit keeps the traces readable. Manual orbit always has full travel.
    if (preset.arc || layer >= 0) {
      const angle = (spinStart.time += step * 0.29)
      const sweep = layer >= 0 ? 21 : preset.arc
      target.yaw = spinStart.yaw + rad(sweep) * Math.sin(angle)
      target.pitch = spinStart.pitch + rad(6.5) * (1 - Math.cos(angle))
      target.roll = spinStart.roll + rad(3) * Math.sin(angle * 2)
    } else target.yaw += (step * (preset.rpm || 1.3) * Math.PI) / 30
  }

  function render(now) {
    frame = 0
    if (!running || document.hidden) return
    const interval = lastFrame ? now - lastFrame : 16
    const dt = Math.min(0.14, interval / 1000)
    // Use the full buffer for stills. Lower the sampling rate only for moving
    // frames on devices that miss their budget several times in a row.
    if (interval > 35 && !reduced.matches) {
      if (++slowFrames >= 5) {
        const minRatio = Math.min(1, Math.max(0.76, 840 / width))
        motionRatio = Math.max(minRatio, motionRatio * 0.78)
        slowFrames = 0
      }
    } else slowFrames = Math.max(0, slowFrames - 1)
    lastFrame = now
    if (rotating && !moving) spin(dt, now)
    let animate = rotating
    const ease = reduced.matches ? 1 : 1 - Math.exp(-(moving ? 26 : 8.4) * dt)
    if (transition && !reduced.matches) {
      const t = clamp((now - transition.start) / transition.duration, 0, 1)
      const k = 0.5 - 0.5 * Math.cos(t * Math.PI)
      for (const key in pose) pose[key] = T.MathUtils.lerp(transition.from[key], target[key], k)
      if (preset.setting) showValue(pose.mix)
      if (t >= 1) transition = null
      else animate = true
    } else
      for (const key in pose) {
        const diff = target[key] - pose[key]
        if (Math.abs(diff) < (key === 'scale' ? 0.000001 : 0.0002)) pose[key] = target[key]
        else {
          pose[key] += diff * ease
          animate = true
        }
      }

    const { mix, focus, zoom, fit } = pose
    const cx = (pose.centerX + pose.panX) * width
    const cy = (pose.centerY + pose.panY) * height
    if (preset.paper) {
      ui.paper.style.transform = `translate(${cx - width / 2}px, ${cy - height / 2}px) scale(${zoom})`
    } else {
      resolution(animate)
      pivot.rotation.set(pose.pitch, pose.yaw, pose.roll, 'XYZ')
      model.update?.({
        mode,
        mix,
        layer,
        zoom,
        inMotion: animate,
        facing: Math.cos(pose.pitch) * Math.cos(pose.yaw),
      })
      const markers = notes || detail ? model.notes(mode, mix, layer) : []
      const scale = pose.scale * zoom * fit
      pivot.scale.setScalar(scale)
      pivot.position.set((cx - width / 2) / height, 0.5 - cy / height, 0)
      if (detail && pose.inspect) {
        const movingPoint = markers.find((m) => m.label === detail.note.label)
        if (movingPoint) detail.note = movingPoint
        else if (target.inspect) leaveDetail()
        // Interpolate the feature in screen space, compensating for changing zoom.
        const weight = 1 - ((1 - pose.inspect) * detail.saved.zoom) / zoom
        offset.copy(detail.note.center || detail.note.at).applyQuaternion(pivot.quaternion)
        pivot.position.addScaledVector(offset, -scale * weight)
      } else if (!target.inspect) detail = null
      pivot.updateMatrixWorld(true)
      model.clip?.(mix)
      if (preset.pulses) model.flow(ui.pulses, pivot, height)
      ui.floor.style.left = cx + 'px'
      ui.floor.style.top = cy + fit * height * 0.41 + 'px'
      ui.floor.style.opacity = (1 - focus) * (preset.shadow ?? 0.65)
      if (notes && !detail)
        drawNotes(ui, markers, pivot, camera, width, height, target.focus ? expanded : area, translate, tr)
      try {
        renderer.render(scene, camera)
      } catch (error) {
        if (!renderer.isWebGLRenderer) throw error
        console.warn('Astra WebGL', error)
        useCanvas()
      }
    }
    if (animate) schedule()
    else lastFrame = 0
  }

  const actions = {
    reset: () => {
      setSpin(false)
      leaveDetail()
      home()
    },
    back: leaveDetail,
    spin: () => setSpin(!rotating),
    notes: () => (target.inspect ? leaveDetail() : setNotes(!notes)),
    in: () => setZoom(target.zoom + 0.25),
    out: () => setZoom(target.zoom - 0.25),
    zoomReset: () => setZoom(1),
  }
  function saveSelection() {
    const mix = preset.setting && target.mix !== preset.setting.initial ? target.mix : undefined
    saveView({ view: mode, mix, layer })
  }
  function interrupt() {
    if (!transition) return
    transition = null
    if (preset.setting) showValue(target.mix)
  }
  for (const name of ['pointerdown', 'keydown', 'wheel'])
    root.addEventListener(name, interrupt, { capture: true, passive: true })
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.dataset.spot != null) inspect(+button.dataset.spot)
    if (button.dataset.tool) actions[button.dataset.tool]()
    if (button.dataset.view != null && +button.dataset.view !== mode) {
      choose(+button.dataset.view)
      ui.modes.children[mode].focus({ preventScroll: true })
    }
    if (button.dataset.layer != null)
      selectLayer(layer === +button.dataset.layer ? -1 : +button.dataset.layer)
    if (button.dataset.view != null || button.dataset.layer != null) saveSelection()
  })
  ui.slider.addEventListener('change', saveSelection)
  ui.slider.addEventListener('input', () => {
    transition = null
    setSpin(false)
    if (preset.layers && layer >= 0) selectLayer(-1)
    setValue(Number(ui.slider.value) / 1000)
  })
  gestures(ui.board, {
    start() {
      ui.board.classList.remove('keyboard-focus')
      moving = true
    },
    end() {
      moving = false
    },
    pan: move,
    orbit,
    zoom: setZoom,
    getZoom: () => target.zoom,
    flat: () => !!preset.paper,
    reset: actions.reset,
  })
  // Chromium can switch :focus-visible on during a Shift-drag. Only show
  // the navigation cue when keyboard focus actually enters the workbench.
  ui.board.addEventListener('focusin', (event) => {
    ui.board.classList.toggle('keyboard-focus', !moving && event.target.matches(':focus-visible'))
  })
  window.addEventListener('keydown', (e) => {
    if (!running || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape' && (target.inspect || target.zoom > 1.09)) {
      e.preventDefault()
      if (target.inspect) leaveDetail()
      else setZoom(1)
      return
    }
    if (e.target === ui.slider) return
    const key = e.key.toLowerCase()
    if (key === 'f' && !e.repeat) page.querySelector('[data-action=full]').click()
    if (e.target !== ui.canvas && e.target !== ui.board) return
    const nudge = preset.paper || e.shiftKey ? move : orbit
    const keyboard = {
      arrowleft: () => nudge(-25, 0),
      arrowright: () => nudge(25, 0),
      arrowup: () => nudge(0, -25),
      arrowdown: () => nudge(0, 25),
      home: actions.reset,
      '+': actions.in,
      '=': actions.in,
      '-': actions.out,
      ' ': () => {
        if (!preset.paper) actions.spin()
      },
    }
    if (keyboard[key]) {
      e.preventDefault()
      keyboard[key]()
    }
  })
  reduced.addEventListener('change', () => {
    interrupt()
    if (reduced.matches) setSpin(false)
    schedule()
  })
  return {
    get renderer() {
      return renderer.isWebGLRenderer ? 'webgl' : 'canvas'
    },
    show(key, next, options) {
      sceneKey = key
      model = next
      pivot.clear()
      pivot.add(model.root)
      light?.(...model.lighting)
      const initial = options.view
      choose(initial, true)
      if (preset.setting && options.mix != null) setValue(clamp(options.mix, 0, 1))
      if (
        preset.layers &&
        Number.isInteger(options.layer) &&
        options.layer >= 0 &&
        options.layer < preset.layers.length
      )
        selectLayer(options.layer)
      if (initial) Object.assign(pose, target)
    },
    setLanguage(value) {
      lang = value
      tr = choice(value)
      if (model) localize()
    },
    setActive(value) {
      running = value && !!model
      lastFrame = 0
      if (running) resize()
      else {
        cancelAnimationFrame(frame)
        frame = 0
        moving = false
      }
    },
  }
}
