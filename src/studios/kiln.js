import {
  choice,
  demoButton,
  icon,
  button,
  label,
  within,
  makeCanvas,
  exportImage,
  download,
  onCommand,
  addNotice,
} from './common.js'
import {
  newVessel,
  validVessel,
  vessels,
  glazes,
  reshape,
  profile,
  potteryMesh,
  vesselSTL,
} from './pottery.js'
import { createCeramic, ceramicFallback, drawWheel, wheelView } from './wheel.js'
import { clamp, smooth } from './math.js'
import { storage } from '../session.js'
import './kiln.css'

function stamp(id) {
  const path = profile(newVessel(id), 22).slice(2, 28)
  const xy = (row, d) => [20 + d * row.radius * 12, 36 - row.y * 12].join(',')
  const outline = [...path.map((r) => xy(r, 1)), ...path.reverse().map((r) => xy(r, -1))].join(' ')
  return (
    '<svg aria-hidden="true" viewBox="0 0 40 40"><polygon fill="currentColor" points="' +
    outline +
    '"/></svg>'
  )
}

export function createKiln(host, language, go) {
  host.className = 'studio kiln'
  host.innerHTML = `<div class="shop-page pottery">
    <div class="kw-light"></div>
    <header class="kw-top"></header>
    <div class="kw-area">
      <canvas class="kw-base"></canvas>
      <canvas class="kw-pot" tabindex="0" role="application"></canvas>
      <div class="kw-guide" hidden></div>
    </div>
    <div class="kw-side"></div>
    <div class="kw-hint"></div>
    <section class="kw-tools"></section>
    <div class="kw-glow"></div>
  </div>`
  const get = within(host),
    floor = get('.kw-base'),
    notice = addNotice(host)
  let canvas = get('.kw-pot'),
    tr = choice(language),
    renderer,
    view
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  let active = false,
    playing = !reduced.matches,
    frame = 0,
    last = 0,
    angle = 0.2,
    drag = null,
    fireStart = null,
    fireTime = 0
  let p = storage.get('kiln')
  if (!validVessel(p)) p = newVessel()
  let model = potteryMesh(p),
    at = 0.54
  const history = []
  try {
    renderer = createCeramic(canvas)
  } catch (e) {
    console.warn(e)
    replaceCanvas()
  }
  function replaceCanvas() {
    const next = canvas.cloneNode(false)
    canvas.replaceWith(next)
    canvas = next
    renderer = null
    host.dataset.renderer = 'fallback'
  }
  host.dataset.renderer = renderer ? 'webgl2' : 'fallback'
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      replaceCanvas()
      if (active) resize()
    },
    { once: true },
  )
  function save() {
    storage.set('kiln', p)
  }
  function checkpoint() {
    history.push(p)
    if (history.length > 35) history.shift()
  }
  function form() {
    model = potteryMesh(p)
    if (view) drawWheel(floor, p, view)
  }
  function resize() {
    if (!active || !canvas.clientWidth) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2850000 / (w * h)))
    view = { ...wheelView(w, h, p), px: Math.round(w * ratio), py: Math.round(h * ratio) }
    floor.width = view.px
    floor.height = view.py
    if (!renderer) {
      canvas.width = view.px
      canvas.height = view.py
    }
    drawWheel(floor, p, view)
    paint()
  }
  function paint() {
    if (!active || !view) return
    const heat = fireStart === null ? 0 : Math.sin(fireTime * Math.PI) ** 2
    const fired = fireStart === null ? +p.fired : smooth((fireTime - 0.4) * 3)
    if (renderer) renderer(p, model, view, angle, heat, fired)
    else ceramicFallback(canvas, p, view, angle, heat, fired)
    get('.kw-glow').style.opacity = String(heat)
  }
  function animate(now) {
    frame = 0
    if (!active) return
    const dt = last ? clamp((now - last) / 1000, 0, 0.06) : 0
    last = now
    if (fireStart !== null) {
      fireTime = clamp((now - fireStart) / (reduced.matches ? 400 : 2700))
      angle += reduced.matches ? 0 : dt * 1.7
      const status = get('.kw-fire span')
      if (status) status.textContent = tr('烧制中 ', 'Firing ') + Math.round(fireTime * 100) + '%'
      if (fireTime >= 1) finish()
    } else if (playing && !drag) angle += dt * 0.29
    paint()
    loop()
  }
  function loop() {
    if (!frame && active && ((playing && !drag) || fireStart !== null)) frame = requestAnimationFrame(animate)
  }
  function finish() {
    fireStart = null
    fireTime = 0
    p = { ...p, fired: true }
    save()
    update()
  }
  function update() {
    const firing = fireStart !== null
    const m = glazes[p.glaze]
    const pset = vessels[p.id]
    get('.kw-tools h1').textContent = pset[host.lang]
    get('.kw-swatch-name').textContent = m[host.lang]
    get('.kw-number').textContent = 'N° 0' + (p.id + 1) + ' / 04'
    let maxX = 0
    for (let i = 0; i < model.positions.length; i += 3)
      maxX = Math.max(maxX, Math.hypot(model.positions[i], model.positions[i + 2]))
    get('.kw-measure').textContent = Math.round(pset.height * 60) + ' × ' + Math.round(maxX * 120) + ' mm'
    get('.kw-status').textContent = firing
      ? tr('窑火', 'Firing')
      : p.fired
        ? tr('已出窑', 'Fired')
        : tr('釉色预览', 'Glaze preview')
    const fire = get('.kw-fire')
    fire.classList.toggle('kw-done', p.fired)
    fire.innerHTML = p.fired
      ? icon('edit') + '<span>' + tr('重新拉坯', 'Return to wheel') + '</span>'
      : icon('vase') + '<span>' + tr('入窑烧制', 'Fire the piece') + '</span>'
    const play = get('[data-control=play]')
    play.innerHTML = icon(playing ? 'pause' : 'play')
    label(play, playing ? tr('暂停转盘', 'Pause wheel') : tr('启动转盘', 'Start wheel'))
    for (const b of host.querySelectorAll('button[data-control]')) {
      const [key, id] = b.dataset.control.split('-')
      if (key === 'glaze' || key === 'shape')
        b.setAttribute('aria-pressed', String(+id === (key === 'glaze' ? p.glaze : p.id)))
      b.disabled = firing || (key === 'undo' && !history.length)
    }
    get('input').disabled = firing
    get('input').value = p.ribs
    get('.kw-rvalue').textContent = p.ribs
    get('.kw-instruction').textContent = p.fired
      ? tr('已保留器型，拖动瓶身可继续修改', 'Drag the vessel to reshape it')
      : tr('左右拖动器身，收窄或撑开', 'Drag horizontally to shape the clay')
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    get('.kw-top').innerHTML = `
    <div class="kw-brand"><strong>Kiln<span>.</span></strong>${demoButton(lang)}</div>
    <nav>${button('garden', 'garden', tr('带到借景插花', 'Arrange in the garden'), tr('去插花', 'Garden'))}
    ${button('photo', 'camera', tr('保存作品图', 'Save portrait'), tr('作品图', 'Portrait'))}
    ${button('stl', 'download', tr('导出 STL 模型', 'Export STL model'), tr('模型 STL', 'Model STL'))}</nav>`
    get('.kw-side').innerHTML =
      `<span></span><b>${tr('一日陶坊', 'WHEEL STUDIO')}</b><i></i><small class="kw-measure"></small>`
    get('.kw-hint').innerHTML = button('play', 'pause', '') + '<span class="kw-instruction"></span>'
    get('.kw-tools').innerHTML =
      `<div class="kw-meta"><div class="kw-number"></div><span class="kw-status"></span></div>
      <h1></h1>
      <div class="kw-forms"></div>
      <div class="kw-label"><span>${tr('釉色', 'Glaze')}</span><strong class="kw-swatch-name"></strong></div>
      <div class="kw-glazes"></div>
      <label class="kw-grain">
        <span class="kw-label"><span>${tr('棱纹深度', 'Fluting')}</span><output class="kw-rvalue"></output></span>
        <input type="range" aria-label="${tr('棱纹深度', 'Fluting')}" min="0" max="100" step="1">
      </label>
      <div class="kw-end">${button('undo', 'undo', tr('撤销', 'Undo'))}<button type="button" class="kw-fire" data-control="fire"></button></div>`
    get('.kw-forms').innerHTML = vessels
      .map(
        (v, i) =>
          `<button type="button" data-control="shape-${i}" title="${v[lang]}" aria-label="${v[lang]}">${stamp(i)}</button>`,
      )
      .join('')
    get('.kw-glazes').innerHTML = glazes
      .map(
        (v, i) =>
          `<button type="button" data-control="glaze-${i}" style="--light:${v.light};--mid:${v.base};--deep:${v.deep}" title="${v[lang]}" aria-label="${v[lang]}"></button>`,
      )
      .join('')
    canvas.setAttribute(
      'aria-label',
      tr(
        '陶轮。上下键选择高度，左右键调整半径',
        'Pottery wheel. Select a level with up or down. Use left and right to adjust the radius.',
      ),
    )
    update()
  }
  function photo() {
    const picture = makeCanvas(1960, 2240),
      ctx = picture.getContext('2d')
    const gradient = ctx.createLinearGradient(0, 0, 1550, 2240)
    gradient.addColorStop(0, '#fff7df')
    gradient.addColorStop(1, '#ccb39b')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, picture.width, picture.height)
    const temp = makeCanvas(1960, 1800)
    const v = { ...wheelView(temp.width, temp.height, p), px: temp.width, py: temp.height }
    drawWheel(temp, p, v)
    ctx.drawImage(temp, 0, 170)
    if (renderer) {
      renderer(p, model, v, angle, 0, +p.fired)
      ctx.drawImage(canvas, 0, 170)
      paint()
    } else {
      ceramicFallback(temp, p, v, angle, 0, +p.fired)
      ctx.drawImage(temp, 0, 170)
    }
    ctx.fillStyle = '#4c3122'
    ctx.font = '630 100px "Studio Serif",serif'
    ctx.fillText('Kiln.', 100, 2110)
    ctx.textAlign = 'right'
    ctx.font = '500 50px "Studio Serif",serif'
    ctx.fillText(vessels[p.id][host.lang] + '   /   ' + glazes[p.glaze][host.lang], 1850, 2090)
    exportImage(picture, 'Kiln-' + (p.id + 1)).catch(() => notice(tr('保存失败', 'Export failed')))
  }
  function guide(show) {
    const line = get('.kw-guide')
    line.hidden = !show
    line.style.top = view.foot - at * (view.foot - view.top) + 'px'
  }
  const area = get('.kw-area')
  area.addEventListener('pointerdown', (e) => {
    if (e.button || drag || fireStart !== null || !view) return
    const r = area.getBoundingClientRect(),
      x = e.clientX - r.x - view.cx,
      y = e.clientY - r.y
    at = clamp((view.foot - y) / (view.foot - view.top))
    drag = { id: e.pointerId, x: e.clientX, dir: x < 0 ? -1 : 1, before: p, moved: false }
    area.setPointerCapture(e.pointerId)
    guide(true)
    area.classList.add('kw-dragging')
  })
  area.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const dx = (e.clientX - drag.x) * drag.dir
    if (!drag.moved && Math.abs(dx) > 1) {
      checkpoint()
      drag.moved = true
    }
    if (!drag.moved) return
    p = reshape(drag.before, at, dx / view.unit)
    form()
    paint()
  })
  function release() {
    if (!drag) return
    if (drag.moved) {
      save()
      update()
    }
    drag = null
    guide(false)
    area.classList.remove('kw-dragging')
    loop()
  }
  area.addEventListener('lostpointercapture', release)
  area.addEventListener('keydown', (e) => {
    if (!e.key.startsWith('Arrow') || fireStart !== null) return
    e.preventDefault()
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') at = clamp(at + (e.key === 'ArrowUp' ? 0.08 : -0.08))
    else {
      if (!e.repeat) checkpoint()
      p = reshape(p, at, e.key === 'ArrowLeft' ? -0.046 : 0.046)
      form()
      paint()
      update()
      save()
    }
    guide(true)
  })
  area.addEventListener('focusout', () => guide(false))
  let slider = false
  host.addEventListener('input', (e) => {
    if (!e.target.matches('input') || fireStart !== null) return
    if (!slider) {
      checkpoint()
      slider = true
    }
    p = { ...p, ribs: e.target.valueAsNumber, fired: false }
    form()
    paint()
    update()
    save()
  })
  host.addEventListener('change', () => (slider = false))
  onCommand(host, (command) => {
    const [key, number] = command.split('-'),
      id = Number(number)
    if (key === 'garden') {
      go('garden', { vessel: structuredClone(p) })
      return
    }
    if (key === 'photo') {
      photo()
      return
    }
    if (key === 'stl') {
      download(new Blob([vesselSTL(model)], { type: 'model/stl' }), 'Kiln-' + (p.id + 1) + '.stl')
      return
    }
    if (key === 'play') {
      playing = !playing
      last = 0
      loop()
      update()
      return
    }
    if (key === 'undo') {
      if (!history.length) return
      p = history.pop()
    } else {
      checkpoint()
      if (key === 'shape') p = { ...newVessel(id), glaze: p.glaze, ribs: p.ribs }
      else if (key === 'glaze') p = { ...p, glaze: id, fired: false }
      else if (key === 'fire') {
        if (!p.fired) {
          fireStart = performance.now()
          fireTime = 0
          last = 0
          update()
          loop()
          return
        }
        p = { ...p, fired: false }
      }
    }
    model = potteryMesh(p)
    resize()
    update()
    save()
  })
  setLanguage(language)
  new ResizeObserver(() => {
    if (canvas.clientWidth !== view?.w || canvas.clientHeight !== view?.h) resize()
  }).observe(area)
  return {
    setLanguage,
    setActive(on) {
      active = on
      cancelAnimationFrame(frame)
      last = frame = 0
      if (on) {
        resize()
        loop()
      } else {
        release()
        if (fireStart !== null) finish()
      }
    },
  }
}
