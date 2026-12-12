import { storage } from '../session.js'
import { clamp } from './math.js'
import {
  choice,
  label,
  icon,
  demoButton,
  button,
  within,
  addNotice,
  onCommand,
  exportImage,
} from './common.js'
import { defaults, processes, validExposure } from './emulsion.js'
import { granules } from './granules.js'
import { surface, printSize } from './art-surface.js'
import './grain.css'

const controls = [
  ['density', '密度', 'Density'],
  ['depth', '起伏', 'Relief'],
  ['light', '光向', 'Light angle'],
]
const initial = () => ({ yaw: 0, tilt: 0, zoom: 1, x: 0, y: 0, brush: 0, wind: 0 })
const sampleURL = new URL('./grain/camera.webp', document.baseURI).href
function readPhoto(src) {
  const image = new Image()
  image.src = src
  return image.decode().then(() => image)
}

export function createGrain(host, language) {
  host.className = 'studio grain'
  const get = within(host)
  const saved = storage.get('grain')
  const state = validExposure(saved) ? saved : { ...defaults }
  const view = initial()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let tr = choice(language),
    image,
    filename = '',
    count = 0,
    version = 0
  let pulse = 0,
    picking = false,
    scatter = 0,
    revision = 0,
    lastGrid
  const touches = new Map()
  host.innerHTML = `<div class="shop-page gr-page">
    <header class="gr-head"></header>
    <section class="gr-bench">
      <canvas class="gr-photo" tabindex="0" role="application"></canvas>
      <div class="gr-aim" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <output class="gr-loading"></output>
      <div class="gr-actions"></div>
      <div class="gr-drop" hidden></div>
    </section>
    <aside class="gr-tools"></aside>
    <input type="file" hidden accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp"/>
  </div>`
  const notice = addNotice(host)
  const canvas = get('.gr-photo'),
    chooser = get('input[type=file]'),
    bench = get('.gr-bench')
  const { renderer, load, draw } = granules(canvas)
  const stage = surface(
    canvas,
    renderer,
    (w, h, t, dt, print, reduced) => {
      if (!image) return
      if (!print) {
        if (!picking) view.brush = reduced ? 0 : Math.max(0, view.brush - dt * 2.7)
        if (pulse > 0) {
          pulse = Math.max(0, pulse - dt * 0.64)
          view.wind = Math.sin(Math.PI * pulse) ** 2
        } else view.wind = scatter
      }
      draw(w, h, t, state, view, print)
      return (
        pulse > 0 || (!picking && view.brush > 0) || (!reduced && renderer && [0, 3].includes(state.mode))
      )
    },
    { fps: 30 },
  )
  function scatterLabel() {
    const el = get('[data-control=scatter]')
    const title = motion.matches
      ? scatter
        ? tr('聚拢', 'Gather')
        : tr('散开', 'Scatter')
      : tr('散开再聚拢', 'Scatter and return')
    label(el, title)
    el.querySelector('span').textContent = title
  }
  motion.addEventListener('change', () => {
    scatter = pulse = 0
    scatterLabel()
    stage.redraw()
  })
  function info() {
    const name = get('.gr-name')
    name.textContent = filename || tr('胶片相机', 'Film Camera')
    name.title = name.textContent
    get('.gr-count').textContent = count.toLocaleString(host.lang) + tr(' 颗', ' grains')
    get('[data-control=sample]').hidden = !filename
    get('[data-control=export]').disabled = !image
    get('[data-control=home] span').textContent = Math.round(view.zoom * 100) + '%'
    for (const [key] of controls) {
      const v = state[key]
      get('[data-value=' + key + ']').textContent = key === 'light' ? Math.round(v * 3.6) + '°' : v + '%'
      get('[data-param=' + key + ']').style.setProperty('--level', v + '%')
    }
    for (const [i, item] of processes.entries())
      get('[data-control=' + item.id + ']').setAttribute('aria-pressed', String(i === state.mode))
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    const title = tr('打开照片', 'Open photo')
    get('.gr-head').innerHTML = `<div class="grain-logo">${icon('grain')}Grain${demoButton(lang)}</div>
      <div class="gr-file"><span class="gr-name"></span><span class="gr-count"></span></div>
      ${button('sample', 'reload', tr('返回示例照片', 'Use sample photo'))}
      ${button('upload', 'plus', title, title)}
      ${button('export', 'download', tr('导出高清 PNG', 'Export high-resolution PNG'), tr('导出', 'Export'))}`
    const hint = tr('拖动旋转，划过拨动微粒', 'Drag to orbit, hover to stir')
    canvas.setAttribute(
      'aria-label',
      hint +
        tr(
          '。方向键旋转，空格键散开，双击复位。',
          '. Arrows to orbit, space to scatter, double-click to reset.',
        ),
    )
    get('.gr-actions').innerHTML = `<span>${hint}</span><div>
      ${button('out', 'minus', tr('缩小', 'Zoom out'))}${button('home', '', tr('复位视角', 'Reset view'), '100%')}
      ${button('in', 'plus', tr('放大', 'Zoom in'))}</div>`
    get('.gr-drop').textContent = tr('松开以打开照片', 'Drop to open photo')
    get('.gr-loading').textContent = tr('正在显影…', 'Developing…')
    get('.gr-tools').innerHTML = `<div class="gr-title"><h1>${tr('微粒暗房', 'Darkroom')}</h1>
      ${button('reset', 'reload', tr('恢复默认设置', 'Reset settings'))}</div>
      <div class="gr-process">${processes
        .map(
          (p) => `<button data-control="${p.id}">
        <i class="gr-swatch gr-${p.id}" aria-hidden="true"></i>${p[lang]}</button>`,
        )
        .join('')}</div>
      <div class="gr-sliders">${controls
        .map(
          ([key, zh, en]) => `<label>
        <span>${tr(zh, en)}</span><output data-value="${key}"></output>
        <input aria-label="${tr(zh, en)}" type="range" min="0" max="100" data-param="${key}" value="${state[key]}"/>
        </label>`,
        )
        .join('')}</div>
      ${button('scatter', 'grain', '', ' ')}
      <p>${renderer ? tr('照片只在你的设备上处理。', 'Photos stay on your device.') : tr('未启用 WebGL，正在使用简化预览。', 'Simplified preview. WebGL is unavailable.')}</p>`
    scatterLabel()
    info()
  }
  function develop() {
    cancelAnimationFrame(revision)
    if (!image) return
    const grains = load(image, state)
    if (!grains) {
      if (lastGrid) {
        Object.assign(state, lastGrid)
        get('[data-param=density]').value = state.density
        storage.set('grain', state)
      }
      notice(
        tr('画面太暗或透明，请试试亮一些的照片。', 'Image is too dark or transparent. Try a brighter photo.'),
      )
      return false
    }
    count = grains
    lastGrid = { mode: state.mode, density: state.density }
    info()
    stage.redraw()
    host.dataset.renderer = renderer ? 'webgl' : 'fallback'
    return true
  }
  function resetView() {
    Object.assign(view, initial())
    scatter = pulse = 0
    scatterLabel()
    info()
    stage.redraw()
  }
  async function open(file) {
    if (file && (!/^image\/(jpeg|png|webp|avif|gif|bmp)$/i.test(file.type) || file.size > 50 * 1024 * 1024)) {
      notice(tr('请选择 50 MB 以内的 JPG、PNG 或 WebP 等照片', 'Choose a JPG, PNG or WebP image up to 50 MB'))
      return
    }
    const id = ++version
    const src = file ? URL.createObjectURL(file) : sampleURL
    get('.gr-loading').hidden = false
    try {
      const next = await readPhoto(src)
      if (id !== version) return
      const previous = image
      image = next
      if (develop()) {
        filename = file?.name || ''
        resetView()
      } else {
        image = previous
        info()
      }
    } catch {
      if (id === version)
        notice(tr('未能读取照片，请换一张试试', 'Could not read that photo. Try another image.'))
    } finally {
      if (file) URL.revokeObjectURL(src)
      if (id === version) get('.gr-loading').hidden = true
    }
  }
  function setZoom(v) {
    view.zoom = clamp(v, 0.35, 4)
    info()
    stage.redraw()
  }
  function burst() {
    if (motion.matches) {
      scatter = scatter ? 0 : 0.54
      scatterLabel()
    } else pulse = 1
    stage.redraw()
  }
  function aim(e) {
    const b = canvas.getBoundingClientRect()
    view.x = (e.clientX - b.x) / b.width - 0.5
    view.y = 0.5 - (e.clientY - b.y) / b.height
    view.brush = 1
    stage.redraw()
  }
  canvas.onpointerdown = (e) => {
    if (e.button) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, e)
    picking = true
    aim(e)
  }
  canvas.onpointermove = (e) => {
    const prev = touches.get(e.pointerId)
    if (!prev) {
      if (!touches.size && e.pointerType !== 'touch') aim(e)
      return
    }
    if (touches.size > 1) {
      const other = [...touches.values()].find((p) => p.pointerId !== e.pointerId)
      const distance = (p) => Math.max(1, Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY))
      setZoom((view.zoom * distance(e)) / distance(prev))
    } else {
      view.yaw = clamp(view.yaw + (e.clientX - prev.clientX) * 0.009, -1.5, 1.5)
      view.tilt = clamp(view.tilt + (prev.clientY - e.clientY) * 0.009, -1.34, 1.34)
      aim(e)
    }
    touches.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => {
    touches.delete(e.pointerId)
    picking = !!touches.size
    stage.redraw()
  }
  canvas.ondblclick = resetView
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      setZoom(view.zoom * Math.exp(-e.deltaY * 0.0015))
    },
    { passive: false },
  )
  canvas.onkeydown = (e) => {
    const step = e.shiftKey ? 0.025 : 0.12
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      view.yaw = clamp(view.yaw + (e.key === 'ArrowLeft' ? -step : step), -1.5, 1.5)
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      view.tilt = clamp(view.tilt + (e.key === 'ArrowUp' ? step : -step), -1.34, 1.34)
    else if (e.key === ' ') burst()
    else if (e.key === 'Home') resetView()
    else return
    e.preventDefault()
    stage.redraw()
  }
  chooser.onchange = () => {
    const file = chooser.files[0]
    if (file) open(file)
    chooser.value = ''
  }
  bench.ondragover = (e) => {
    e.preventDefault()
    get('.gr-drop').hidden = false
  }
  bench.ondragleave = (e) => {
    if (!bench.contains(e.relatedTarget)) get('.gr-drop').hidden = true
  }
  bench.ondrop = (e) => {
    e.preventDefault()
    get('.gr-drop').hidden = true
    if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0])
  }
  host.oninput = (e) => {
    const key = e.target.dataset.param
    if (!key) return
    state[key] = +e.target.value
    storage.set('grain', state)
    info()
    if (key === 'density') {
      cancelAnimationFrame(revision)
      revision = requestAnimationFrame(develop)
    } else stage.redraw()
  }
  onCommand(host, async (key, el) => {
    const mode = processes.findIndex((p) => p.id === key)
    if (mode >= 0 || key === 'reset') {
      if (key === 'reset') {
        Object.assign(state, defaults)
        for (const [k] of controls) get('[data-param=' + k + ']').value = state[k]
        resetView()
      } else state.mode = mode
      storage.set('grain', state)
      develop()
    } else if (key === 'home') resetView()
    else if (key === 'in' || key === 'out') setZoom(view.zoom * (key === 'in' ? 1.2 : 1 / 1.2))
    else if (key === 'scatter') burst()
    else if (key === 'upload') chooser.click()
    else if (key === 'sample') open()
    else if (key === 'export' && image) {
      el.disabled = true
      try {
        const copy = stage.capture(...printSize(image.width / image.height, 3200))
        await exportImage(copy, 'Grain-' + processes[state.mode].id)
      } catch {
        notice(tr('导出失败，请重试', 'Export failed. Please try again.'))
      } finally {
        el.disabled = false
      }
    }
  })
  setLanguage(language)
  open()
  return { setLanguage, setActive: stage.setActive }
}
