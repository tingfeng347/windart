import { starField, fields, gravityStep, snapshotTime } from './orbit.js'
import { drawUniverse, createStars, drawFallback, shine } from './starlight.js'
import {
  button,
  choice,
  demoButton,
  icon,
  label,
  makeCanvas,
  exportImage,
  onCommand,
  within,
  addNotice,
} from './common.js'
import { clamp } from './math.js'
import './gravity.css'
export function createGravity(host, language) {
  host.className = 'studio gravity'
  host.innerHTML = `<div class="shop-page universe">
    <div class="cosmic-sky">
      <canvas class="gr-space"></canvas>
      <canvas class="gr-stars"></canvas>
      <canvas class="gr-suns" role="application" tabindex="0"></canvas>
    </div>
    <header class="cosmic-top"></header>
    <div class="cosmic-name"></div>
    <div class="cosmic-direction"></div>
    <footer class="cosmic-controls"></footer>
  </div>`
  const get = within(host)
  const bg = get('.gr-space'),
    fg = get('.gr-suns')
  let sky = get('.gr-stars'),
    renderer = null,
    index = 0,
    state,
    view
  let tr = choice(language),
    active = false,
    running = !matchMedia('(prefers-reduced-motion:reduce)').matches
  let frame = 0,
    last = 0,
    acc = 0,
    drag = null,
    force = null,
    invert = false
  const notice = addNotice(host)
  try {
    renderer = createStars(sky)
  } catch (e) {
    console.warn(e)
    fallback()
  }
  host.dataset.renderer = renderer ? 'webgl2' : 'fallback'
  sky.addEventListener(
    'webglcontextlost',
    () => {
      fallback()
      restart(index)
      resize()
    },
    { once: true },
  )
  function fallback() {
    const next = sky.cloneNode(false)
    sky.replaceWith(next)
    sky = next
    renderer = null
    host.dataset.renderer = 'fallback'
  }
  function restart(i) {
    index = i
    state = starField(i, renderer ? (matchMedia('(pointer:coarse)').matches ? 9000 : 17500) : 3400)
    force = null
    drag = null
    acc = 0
    last = 0
  }
  function resize() {
    if (!active || !fg.clientWidth) return
    const w = fg.clientWidth,
      h = fg.clientHeight
    const portrait = w / h < 0.91
    const unit = portrait ? Math.min(w * 0.5, h * 0.26) : Math.min(w * 0.322, h * 0.485)
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3550000 / (w * h)))
    if (view?.w !== w || view.h !== h || view.dpr !== dpr) {
      view = { w, h, dpr, unit, portrait }
      for (const canvas of [bg, sky, fg]) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      drawUniverse(bg)
    }
    paint()
  }
  function transport() {
    const play = get('[data-control=play]')
    if (!play) return
    play.innerHTML = icon(running ? 'pause' : 'play')
    label(play, running ? tr('暂停', 'Pause') : tr('继续', 'Play'))
    get('[data-control=force]').setAttribute('aria-pressed', String(invert))
    get('[data-control=force] span').textContent = invert ? tr('排斥', 'Repel') : tr('吸引', 'Attract')
  }
  function controls() {
    const slider = get('input')
    if (!slider) return
    const max = state.frames - 1
    slider.max = Math.max(1, max)
    slider.value = state.position
    slider.disabled = !max
    get('[data-control=rewind]').disabled = state.position === 0
    const t = (max - state.position) * snapshotTime
    get('.cosmic-now').textContent = t > 0.01 ? '−' + t.toFixed(1) + ' s' : tr('现在', 'NOW')
    slider.style.setProperty('--fill', (max ? (100 * state.position) / max : 0) + '%')
    get('.cosmic-start').textContent = (max ? '−' : '') + (max * snapshotTime).toFixed(1) + ' s'
    get('.cosmic-t').textContent = 'T + ' + state.seconds.toFixed(2).padStart(6, '0') + ' s'
  }
  function paint() {
    if (!active || !view) return
    if (renderer) renderer(state, fields[index], view)
    else drawFallback(sky, state, fields[index], view)
    shine(fg, state, fields[index], view, force)
    controls()
  }
  function tick(now) {
    if (!active || !running) return
    if (!last) last = now
    acc += Math.min((now - last) / 1000, 0.07)
    last = now
    while (acc >= gravityStep) {
      state.tick(force)
      acc -= gravityStep
    }
    paint()
    frame = requestAnimationFrame(tick)
  }
  function play(value) {
    cancelAnimationFrame(frame)
    running = value
    last = 0
    acc = 0
    if (active && running) frame = requestAnimationFrame(tick)
    transport()
  }
  function ui() {
    get('.cosmic-top').innerHTML = `
      <div class="cosmic-logo">${icon('orbit')}<strong>Lagrange</strong>${demoButton(host.lang)}</div>
      <nav>${button('force', 'orbit', tr('切换引力方向', 'Switch force'), tr('吸引', 'Attract'))}
      ${button('reset', 'reload', tr('重置星群', 'Reset field'))}
      ${button('photo', 'camera', tr('保存星图', 'Capture sky'), tr('保存星图', 'Capture'))}</nav>`
    get('.cosmic-name').innerHTML = `
      <div>0${index + 1} <i></i> 03</div>
      <h1>${fields[index][host.lang]}</h1>
      <div>${button('prev', 'left', tr('上一片星系', 'Previous galaxy'))}
      ${button('next', 'right', tr('下一片星系', 'Next galaxy'))}
      <small class="cosmic-t"></small></div>`
    get('.cosmic-direction').innerHTML =
      '<span></span>' + tr('拖动星核，或按住空白处扰动星流', 'Move a core or hold anywhere to bend the stars')
    get('.cosmic-controls').innerHTML = `
      ${button('play', 'pause', tr('暂停', 'Pause'))}
      ${button('rewind', 'rewind', tr('回退两秒', 'Back two seconds'))}
      <span class="cosmic-start"></span>
      <input type="range" aria-label="${tr('回拨时间', 'Scrub through time')}" min="0" step="1" max="150" value="0">
      <output class="cosmic-now"></output>`
    fg.setAttribute(
      'aria-label',
      tr('引力沙盒，方向键移动第一颗星核', 'Gravity field. Use arrows to move the first core.'),
    )
    controls()
    transport()
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    ui()
  }
  const world = (e) => {
    const r = fg.getBoundingClientRect()
    const x = (e.clientX - r.x - view.w / 2) / view.unit,
      y = (view.h / 2 - e.clientY + r.y) / view.unit
    return view.portrait ? [y, -x] : [x, y]
  }
  const near = (point) =>
    state.centers.findIndex((m) => Math.hypot(point[0] - m[0], point[1] - m[1]) * view.unit < 35)
  fg.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    const a = world(e)
    drag = { id: e.pointerId, core: near(a) }
    fg.setPointerCapture(e.pointerId)
    if (drag.core < 0) {
      force = [...a, invert ? -0.98 : 1.16]
      if (!running) play(true)
    }
    paint()
  })
  fg.addEventListener('pointermove', (e) => {
    const p = world(e)
    if (!drag) {
      fg.style.cursor = near(p) >= 0 ? 'grab' : 'crosshair'
      return
    }
    if (drag.id !== e.pointerId) return
    if (drag.core >= 0) {
      const m = state.centers[drag.core]
      const limits = view.portrait ? [view.h * 0.33, view.w * 0.42] : [view.w * 0.45, view.h * 0.33]
      for (let i = 0; i < 2; i++) m[i] = clamp(p[i], -limits[i] / view.unit, limits[i] / view.unit)
      fg.style.cursor = 'grabbing'
      if (!running) state.commit()
    } else force = [...p, invert ? -0.98 : 1.16]
    if (!running) paint()
  })
  fg.addEventListener('lostpointercapture', () => {
    drag = force = null
    fg.style.cursor = 'crosshair'
    paint()
  })
  fg.addEventListener('keydown', (e) => {
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    const m = state.centers[0]
    const x = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key] || 0
    const y = { ArrowUp: 0.05, ArrowDown: -0.05 }[e.key] || 0
    m[0] = clamp(m[0] + (view.portrait ? y : x), -1.1, 1.1)
    m[1] = clamp(m[1] + (view.portrait ? -x : y), -0.6, 0.6)
    if (!running) state.commit()
    paint()
  })
  host.addEventListener('input', (e) => {
    if (!e.target.matches('input')) return
    const target = e.target.valueAsNumber
    play(false)
    state.seek(target)
    paint()
  })
  onCommand(host, (key) => {
    if (key === 'play') play(!running)
    else if (key === 'rewind') {
      play(false)
      state.seek(state.position - 30)
      paint()
    } else if (key === 'force') {
      invert = !invert
      transport()
      notice(
        invert
          ? tr('按住画面推开粒子', 'Hold to push stars away')
          : tr('按住画面吸引粒子', 'Hold to draw stars in'),
      )
    } else if (key === 'photo') {
      const capture = makeCanvas(bg.width, bg.height),
        c = capture.getContext('2d')
      paint()
      shine(fg, state, fields[index], view, null, false)
      c.drawImage(bg, 0, 0)
      c.globalCompositeOperation = 'screen'
      c.drawImage(sky, 0, 0)
      c.drawImage(fg, 0, 0)
      c.globalCompositeOperation = 'source-over'
      paint()
      exportImage(capture, 'Lagrange-0' + (index + 1)).catch(() => notice(tr('保存失败', 'Export failed')))
    } else if (['prev', 'next', 'reset'].includes(key)) {
      restart((index + (key === 'prev' ? 2 : key === 'next' ? 1 : 0)) % 3)
      ui()
      paint()
    }
  })
  restart(0)
  setLanguage(language)
  new ResizeObserver(() => {
    if (fg.clientWidth !== view?.w || fg.clientHeight !== view?.h) resize()
  }).observe(host)
  return {
    setLanguage,
    setActive(on) {
      active = on
      if (on) resize()
      else {
        force = null
        drag = null
      }
      play(running)
    },
  }
}
