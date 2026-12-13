import { createRenderer } from './renderer.js'
import { createFallback } from './fallback.js'

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const mix = (a, b, t) => a + (b - a) * t
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const smooth = (t) => t * t * (3 - 2 * t)
const dimensions = [
  [77, 133],
  [77, 133],
  [66.64, 62.36],
  [77, 133],
]
const rack = [5, 7, 8, 9, 14, 6]
const physical = { left: 49, up: 49, right: 49, down: 49, a: 50, b: 51, select: 52, start: 53 }
const control = { left: [0, 7, 9, 10], up: [7, 0, 10, 9], right: [15, 7, 9, 10], down: [7, 15, 10, 9] }
const offset = [
  [24.38, 10.04, 96.45, -2, 2.4, 0],
  [27.43, 22.9, 91.84, 0, -8, -1.5],
  [26.64, 30.53, 89.94, 0, -8, -1.5],
  [25.85, 38.17, 88.04, 0, -8, -1.5],
  [-67.96, 118.86, 124.36, 47.8, 0, 1.8],
  [-65.08, 98.02, -95.44, 8, 3, 0],
]
const rotate = (m, x, y, z = 0) => m.rotateSelf(x, 0, 0).rotateSelf(0, y, 0).rotateSelf(0, 0, z)
function matrix([x, y, k, pitch, yaw], [w, h]) {
  return rotate(new DOMMatrix().translateSelf(x, y).scaleSelf(k, k, k), pitch, yaw).translateSelf(
    -w / 2,
    -h / 2,
  )
}
function coords(m, x, y, z = 0) {
  return [x * m.a + y * m.c + z * m.m31 + m.e, x * m.b + y * m.d + z * m.m32 + m.f]
}

// Every hit area follows the orthographic projection of its physical part.
// A high-resolution local box keeps the LCD and the type sharp on Retina.
export function place(el, m, x, y, width, height, z = 0, px = 6) {
  const [l, t] = coords(m, x, y, z)
  el.style.width = width * px + 'px'
  el.style.height = height * px + 'px'
  el.style.transform = `matrix(${m.a / px},${m.b / px},${m.c / px},${m.d / px},${l},${t})`
}

function layout(w, h, vertical) {
  const k = Math.min(w / 909, h / 569, (h - 75) / 505)
  if (!vertical) {
    const free = clamp((w / k - 909) / 219)
    return [
      [-218, -88, 1.847],
      [-68.74, -54, 2.0874],
      [81.93, -59.54, 2.607],
      [296.75, 10.94, 3.198],
    ].map(([x, y, s], i) => [
      w / 2 + (x + free * [-13, -3, 7, 22][i]) * k,
      h / 2 + (y + 13) * k,
      s * k,
      -18,
      31 + (i === 0 ? 180 : 0),
    ])
  }
  const top = Math.max(48, h * 0.09),
    height = h - top - Math.max(105, h * 0.174)
  const scale = Math.min(w / 352, height / 414)
  return [
    [0.356, 0.184, 1.038],
    [0.595, 0.19, 1.09],
    [0.853, 0.244, 1.202],
    [0.523, 0.683, 2.2],
  ].map(([x, y, s], i) => [
    w * x,
    top + y * height,
    s * (i === 3 ? Math.min(w / 327, height / 515) : scale),
    i === 3 ? -15 : -18,
    i === 0 ? 212 : i === 3 ? 28 : 32,
  ])
}

function explodedRack(w, h, base, vertical) {
  if (!vertical) return offset
  // Convert the portrait layout back to mounting coordinates. The loose
  // parts can then travel along the same axes as the rear housing rotates.
  const [cx, cy, k, pitch, yaw] = base
  const toRad = Math.PI / 180
  const a = pitch * toRad,
    b = yaw * toRad
  const top = Math.max(48, h * 0.09),
    height = h - top - Math.max(105, h * 0.174)
  return [
    [0.135, 0.095],
    [0.126, 0.22],
    [0.13, 0.266],
    [0.134, 0.312],
    [0.182, 0.405],
    [0.855, 0.441],
  ].map(([u, v], j) => {
    const z = offset[j][2]
    const dx = ((u * w - cx) / k - Math.sin(b) * z) / Math.cos(b)
    const dy =
      ((top + v * height - cy) / k + Math.sin(a) * (Math.cos(b) * z - Math.sin(b) * dx)) / Math.cos(a)
    return [dx, dy + 66.5 - [32.5, 85.82, 100.62, 115.42, 104.41, 100.9][j], z, ...offset[j].slice(3)]
  })
}

function linePath(m, pack) {
  const path = []
  const wire = (from, to) => {
    const point = ([i, ...p]) =>
      coords(m[i], ...p)
        .map((n) => n.toFixed(1))
        .join(' ')
    path.push('M' + point(from) + 'L' + point(to))
  }
  wire([0, 5.1, 5.1], [3, 71.9, 5.1])
  wire([0, 71.9, 104.7], [3, 5.1, 104.7])
  if (pack < 0.92) {
    for (const x of [1, 56]) {
      wire([5, x, 6], [0, x + 10, 6, 8])
      wire([14, x, 1], [0, x + 8.5, 76, 16])
      wire([6, x, 2], [0, x + 9, 78, 2])
    }
    for (let j = 0; j < 3; j++) wire([7 + j, 0, 7], [0, 14, 85 + j * 14.8, 10])
  }
  return path.join('')
}

export function createScene(root, onAction, label) {
  const model = root.querySelector('#model'),
    lcd = root.querySelector('#lcd')
  const hits = root.querySelector('#hits'),
    wires = root.querySelector('.wires path')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const mount = (tag, id, attr = {}) => {
    const el = document.createElement(tag)
    el.className = id
    Object.assign(el.dataset, attr)
    hits.append(el)
    return el
  }
  const parts = [0, 1, 2, 3, ...rack].map((i) => [i, mount('button', 'part', { part: i })])
  const keys = Object.entries(physical).map(([key, id]) => [id, mount('button', 'key', { key })])
  const labels = [7, 8, 9].map((i) => {
    const el = mount('span', 'cell-type')
    el.textContent = '− MODRETRO  AA +'
    el.setAttribute('aria-hidden', 'true')
    return el
  })
  const print = mount('span', 'cell-type rear-print')
  print.textContent = 'The Future is Retro'
  print.setAttribute('aria-hidden', 'true')
  const annotations = root.querySelector('#annotations')
  const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  leaders.setAttribute('aria-hidden', 'true')
  annotations.append(leaders)
  const notes = Array.from({ length: 4 }, () => {
    const el = document.createElement('button')
    annotations.append(el)
    return el
  })
  // Each callout is anchored to a CAD node. The anchor follows that piece
  // as it moves away from its parent in the separated view.
  const anchors = [
    [
      [5, 28, 27],
      [10, 2, 2],
      [6, 20, 29],
      [7, 38, 8],
    ],
    [
      [19, 7, 7],
      [1, 18, 89],
      [45, 14, 11],
      [17, 4.5, 4],
    ],
    [
      [40, 36, 18],
      [38, 5, 21],
      [37, 40, 49],
      [39, 9, 5],
    ],
    [
      [42, 6, 1],
      [49, 12, 12],
      [50, 5.5, 5.5],
      [53, 6.5, 2.5],
    ],
  ]
  const callouts = notes.map(() => {
    const path = document.createElementNS(leaders.namespaceURI, 'path')
    const dot = document.createElementNS(leaders.namespaceURI, 'circle')
    dot.setAttribute('r', '2.6')
    leaders.append(path, dot)
    return { path, dot }
  })
  let renderer,
    frame = 0,
    last = 0,
    w = 0,
    h = 0,
    vertical = false,
    hover = -1
  let packed = false,
    part = -1,
    flip = false,
    spread = false,
    mode = 'home',
    active = true
  let drag = null,
    yaw = 0,
    pitch = 0,
    initial = 0,
    start = 0
  const target = {
    pack: 0,
    turn: 0,
    tilt: 0,
    focus: 0,
    flip: 0,
    spread: 0,
    play: 0,
    layer0: 0,
    layer1: 0,
    layer2: 0,
    layer3: 0,
  }
  const current = { ...target }
  const held = new Set()
  const request = () => {
    if (renderer && active && !frame) frame = requestAnimationFrame(render)
  }
  function resize() {
    if (!root.clientWidth || !root.clientHeight) return
    w = root.clientWidth
    h = root.clientHeight
    vertical = (w < 600 && h >= 480) || w / h < 1.03 || w <= 485
    root.classList.toggle('portrait', vertical)
    const unit = clamp(Math.min(w / 1586, h / 992), 0.48, 1.35)
    root.style.setProperty('--u', unit + 'px')
    request()
  }
  new ResizeObserver(resize).observe(root)
  resize()
  function render(now) {
    frame = 0
    if (!w || !h || !active) return
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    if (!start) start = now
    initial = reduced.matches ? 1 : clamp((now - start) / 790)
    for (const name in current) {
      const gap = target[name] - current[name]
      if (reduced.matches || Math.abs(gap) < 0.0004) current[name] = target[name]
      else {
        current[name] += gap * (1 - Math.exp(-dt * (name === 'pack' || name === 'play' ? 7 : 12)))
        request()
      }
    }
    if (initial < 1) request()
    const { turn, tilt, focus, play } = current
    const pack = smooth(current.pack),
      loose = (1 - pack) * (1 - focus)
    const rest = layout(w, h, vertical)
    const pieces = explodedRack(w, h, rest[0], vertical)
    const matrices = [],
      opacity = []
    const isPC = mode === 'pc',
      isPhone = mode === 'phone',
      screenOnly = isPC || isPhone
    const margin = vertical ? Math.max(110, h * 0.175) : 0
    // Keep the top switches clear of the toolbar when the shell is upright.
    const top = vertical ? 52 : Math.max(60, h * 0.084)
    const bottom = vertical ? margin + 12 : Math.max(20, h * 0.035)
    const assembledScale = Math.min((h - top - bottom) / 133, (w * (vertical ? 0.84 : 0.61)) / 77)
    const px = vertical
      ? w * 0.5
      : Math.max(
          w * 0.52,
          Math.min(w * 0.63, root.querySelector('.selector').offsetWidth + 54 + 38.5 * assembledScale),
        )
    const py = (h + top - bottom) / 2
    const playScale = Math.min((h - (h < 480 && w > 485 ? 90 : 124)) / 133, (w - 36) / 77)
    for (let i = 0; i < 4; i++) {
      const adj = i === 2 ? -30.14 : 0
      let pose = blend(rest[i], [px, py + adj * assembledScale, assembledScale, 0, i ? 0 : 180], pack)
      const emphasis = current['layer' + i]
      if (emphasis) {
        const area = vertical ? w * 0.86 : w * 0.57
        const fit = Math.min(area / (i === 2 ? 89 : 87), (h - (vertical ? 234 : 134)) / (i === 2 ? 79 : 133))
        pose = blend(
          pose,
          [
            w * (vertical ? 0.5 : 0.61),
            vertical ? h * 0.536 : h * 0.53,
            fit * (1 - current.spread * 0.12),
            -8,
            16 + (i ? 0 : 180) + current.flip * 180,
          ],
          emphasis,
        )
      }
      pose = blend(pose, [w / 2, (h + 12) / 2 + adj * playScale, playScale, 0, i ? 0 : 180], play)
      pose[3] += tilt * (1 - play)
      pose[4] += turn * (1 - play)
      matrices.push(matrix(pose, dimensions[i]))
      const opacityHome = i === 3 ? 1 : clamp((1 - pack) * 6)
      opacity[i] = mix(clamp(opacityHome * (1 - focus) + emphasis), i === 3 && !screenOnly ? 1 : 0, play)
    }
    for (let i = 4; i < renderer.nodes.length; i++) {
      const {
        loc: [x, y, z, bw, bh, r],
        parent,
        layer,
      } = renderer.nodes[i]
      const j = rack.indexOf(i)
      let [dx, dy, dz, rx, ry, rz] = j === -1 ? [0, 0, 0, 0, 0, 0] : pieces[j].map((v) => v * loose)
      if (layer === part && parent === part) {
        const gap = current.spread * focus
        dz += gap * (Math.sign(z) || 1) * (12 + (i % 4) * 5)
        dx += gap * (x + bw / 2 - 38.5) * 0.18
      }
      if (held.has(i)) dz -= 1.12
      const local = matrices[parent].translate(x + bw / 2 + dx, y + bh / 2 + dy, z + dz)
      matrices.push(rotate(local, rx, ry, rz + r).translateSelf(-bw / 2, -bh / 2))
    }
    const dpr = Math.min(Math.max(1.65, devicePixelRatio), 3, Math.sqrt(8.5e6 / (w * h)))
    if (!screenOnly || play < 0.999)
      renderer.draw({
        matrices,
        width: w,
        height: h,
        opacity,
        highlight: hover,
        dpr,
        scan: initial,
        paper: document.documentElement.dataset.theme === 'light',
        engraving: root.dataset.palette === 'print',
      })
    wires.setAttribute('d', linePath(matrices, pack))
    wires.style.opacity = loose * initial * 0.88
    const front = matrices[3]
    const faceVisible = front.m33 > 0 && opacity[3] > 0.35
    lcd.hidden = !screenOnly && (!faceVisible || initial < 0.62)
    if (!screenOnly) place(lcd, front, 14.5, 13.9, 48, 43.2, 0.32, 10)
    parts.forEach(([i, el]) => {
      const hide = mode !== 'home' || part >= 0 || (i !== 3 && pack > 0.85)
      el.hidden = hide
      if (!hide) {
        let [a, b] = i < 4 ? dimensions[i] : renderer.nodes[i].loc.slice(3, 5)
        place(el, matrices[i], 0, 0, a, b)
      }
    })
    keys.forEach(([i, el]) => {
      el.hidden = screenOnly || !faceVisible || part >= 0
      if (!el.hidden)
        place(el, matrices[i], ...(control[el.dataset.key] || [0, 0, ...renderer.nodes[i].loc.slice(3, 5)]))
    })
    labels.forEach((el, i) => {
      el.hidden = loose < 0.78 || matrices[0].m33 > 0 || initial < 0.65
      if (!el.hidden) {
        const m = matrices[i + 7].translate(46.5, 4.5, -7.2).scale(-1, 1)
        place(el, m, 0, 0, 43, 5)
      }
    })
    print.hidden = opacity[0] < 0.97 || matrices[0].m33 > 0 || initial < 0.65
    if (!print.hidden) {
      const m = matrices[0].translate(57.5, 50.1, 11.25).scale(-1, 1)
      place(print, m, 0, 0, 34, 4.5)
    }
    const drawNotes = part >= 0 && current['layer' + part] > 0.92 && !flip && current.flip < 0.1
    const compact = vertical || w < 750 || h < 440
    annotations.hidden = !drawNotes || compact
    if (drawNotes && !compact) {
      notes.forEach((el, i) => {
        const [id, dx, dy] = anchors[part][i]
        const [x, y] = coords(matrices[id], dx, dy)
        const right = i % 2 === 0
        const ex = right ? w * 0.87 : w * 0.39
        const ey = clamp(y, Math.max(100, (i > 1 ? 0.62 : 0.18) * h), h * (i > 1 ? 0.82 : 0.52))
        const elbow = ex + (right ? -1 : 1) * Math.min(w * 0.04, Math.abs(ex - x) * 0.32)
        el.style.left = ex + 'px'
        el.style.top = ey + 'px'
        el.classList.toggle('on-left', !right)
        const { path, dot } = callouts[i]
        path.setAttribute('d', `M${x} ${y}L${elbow} ${ey}H${ex}`)
        dot.setAttribute('cx', x)
        dot.setAttribute('cy', y)
      })
    }
  }
  function updateText() {
    for (const [i, el] of parts) el.ariaLabel = label('part' + (i >= 7 && i < 10 ? 7 : i))
    for (const [, el] of keys) {
      let key = el.dataset.key
      if (mode === 'home')
        key = {
          a: 'play',
          start: 'play',
          b: 'library',
          select: 'library',
          left: 'prev',
          right: 'next',
          up: 'prev',
          down: 'next',
        }[key]
      el.ariaLabel = label(key)
    }
    notes.forEach((el, i) => {
      if (part >= 0) el.textContent = label('notes' + part).split('|')[i]
    })
  }
  notes.forEach(
    (el, i) =>
      (el.onclick = () => {
        if (part < 0) return
        hover = anchors[part][i][0]
        spread = true
        target.spread = 1
        request()
        onAction('redraw')
      }),
  )
  const stage = root.querySelector('#stage')
  stage.addEventListener('pointerdown', (e) => {
    if (mode !== 'home' || e.target.closest('.key,#lcd,#annotations') || e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, move: false, part: e.target.dataset.part, id: e.pointerId }
    stage.setPointerCapture(e.pointerId)
  })
  stage.addEventListener('pointermove', (e) => {
    if (mode !== 'home') return
    if (drag) {
      if (e.pointerId !== drag.id) return
      let dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (Math.hypot(dx, dy) > 5) drag.move = true
      if (!drag.move) return
      target.turn = yaw + (dx * 160) / w
      target.tilt = clamp(pitch - (dy * 120) / h, -70, 70)
      stage.classList.add('drag')
    } else if (e.pointerType !== 'touch' && !reduced.matches) {
      const rect = root.getBoundingClientRect()
      target.turn = yaw + ((e.clientX - rect.x) / w - 0.5) * 5
      target.tilt = pitch + ((e.clientY - rect.y) / h - 0.5) * 3
      hover = Number(e.target.dataset.part ?? -1)
    }
    request()
  })
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return
    stage.classList.remove('drag')
    const { move, part: id } = drag
    drag = null
    if (move && part >= 0) {
      yaw = target.turn
      pitch = target.tilt
    } else {
      target.turn = yaw
      target.tilt = pitch
    }
    if (!move && e.type === 'pointerup') {
      if (id != null) onAction('inspect', Math.min(3, +id > 3 ? 0 : +id))
      else if (part >= 0) onAction('closePart')
    }
    request()
  }
  stage.addEventListener('pointerup', release)
  stage.addEventListener('pointercancel', release)
  stage.addEventListener('pointerleave', () => {
    if (!drag) {
      target.turn = yaw
      target.tilt = pitch
      hover = -1
      request()
    }
  })
  hits.addEventListener('click', (e) => {
    if (!e.detail && e.target.dataset.part)
      onAction('inspect', +e.target.dataset.part > 3 ? 0 : +e.target.dataset.part)
  })
  stage.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || mode !== 'home' || Math.abs(e.deltaY) < 3 || part !== -1) return
      const next = e.deltaY > 0
      if (packed !== next || current.pack !== target.pack) {
        e.preventDefault()
        if (packed !== next) onAction('pack')
      }
    },
    { passive: false },
  )
  function inspect(index) {
    part = index
    for (let i = 0; i < 4; i++) target['layer' + i] = Number(i === part)
    flip = spread = false
    yaw = pitch = target.turn = target.tilt = target.flip = target.spread = 0
    target.focus = Number(part >= 0)
    hover = -1
    updateText()
    request()
  }
  function setMode(next) {
    if (next !== mode) inspect(-1)
    mode = next
    target.play = Number(next !== 'home')
    target.pack = mode === 'home' ? Number(packed) : 1
    root.dataset.mode = next
    updateText()
    request()
  }
  updateText()
  // The startup route is selected synchronously. A direct studio or gallery
  // visit should never allocate the arcade GPU buffers or fetch its CAD file.
  let started = false
  async function prepare() {
    if (!active || started) return
    started = true
    try {
      renderer = await createRenderer(model)
    } catch (error) {
      console.warn('Using the 2D blueprint projection', error)
      renderer = await createFallback(root.querySelector('#fallback'))
    }
    root.dataset.renderer = renderer.kind || 'webgl2'
    request()
  }
  queueMicrotask(prepare)
  return {
    get part() {
      return part
    },
    get packed() {
      return packed
    },
    get spread() {
      return spread
    },
    setMode,
    inspect,
    updateText,
    redraw: request,
    pack(value) {
      inspect(-1)
      packed = value
      target.pack = Number(packed)
      request()
    },
    flip() {
      flip = !flip
      target.flip = Number(flip)
      request()
    },
    split() {
      spread = !spread
      target.spread = Number(spread)
      hover = -1
      request()
    },
    show(value) {
      active = value
      if (active) {
        prepare()
        resize()
        request()
      }
    },
    press(key, down) {
      const id = physical[key]
      if (id == null) return
      const el = keys.find(([, el]) => el.dataset.key === key)[1]
      el.classList.toggle('pressed', down)
      if (down) held.add(id)
      else held.delete(id)
      if (mode !== 'pc' && mode !== 'phone') request()
    },
  }
}
