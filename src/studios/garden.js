import { storage } from '../session.js'
import { isDark } from '../theme.js'
import {
  choice,
  demoButton,
  button,
  icon,
  closeOnBackdrop,
  within,
  onCommand,
  exportImage,
  addNotice,
} from './common.js'
import { clamp, TAU } from './math.js'
import { flowerName, validFlower, illustrate, origin, species } from './flowers.js'
import { glazes, vessels, newVessel, validVessel, profile } from './pottery.js'
import { newGarden, seasons, validGarden } from './garden-state.js'
import { courtyard } from './courtyard.js'
import { printSize, surface } from './art-surface.js'
import './garden.css'

const weather = [
  ['细雨', 'Rain'],
  ['流萤', 'Fireflies'],
  ['落枫', 'Leaves'],
  ['飞雪', 'Snow'],
]
function stillLife(canvas, v) {
  const c = canvas.getContext('2d'),
    clay = glazes[v.glaze]
  const w = canvas.width,
    h = vessels[v.id].height
  const scale = (w * 0.8) / Math.max(2.6, h)
  c.translate(w * 0.5, w * 0.5 + h * 0.5 * scale)
  c.scale(scale, -scale)
  const r = Math.max(...v.radii)
  const body = c.createLinearGradient(-r, 0, r, 0)
  ;[clay.deep, clay.base, clay.light, clay.base, clay.deep].forEach((p, i) => body.addColorStop(i / 4, p))
  c.fillStyle = body
  c.beginPath()
  const outside = profile(v).slice(0, 94)
  for (const p of outside) c.lineTo(-p.radius, p.y)
  for (const p of outside.reverse()) c.lineTo(p.radius, p.y)
  c.fill()
  c.fillStyle = clay.deep
  c.beginPath()
  c.ellipse(0, h, v.radii.at(-1), 0.057, 0, 0, TAU)
  c.fill()
}
function choices(current, stored, all, id) {
  const result = []
  for (const piece of [...stored, current, ...all]) {
    if (!result.some((a) => id(a) === id(piece))) result.push(piece)
  }
  return result
}
const vesselId = (v) => JSON.stringify([v.id, v.glaze, v.ribs, v.radii])
const stemId = (f) => f.seed

export function createGarden(host, language, go) {
  host.className = 'studio garden'
  const get = within(host)
  const saved = storage.get('garden')
  let tr = choice(language),
    untouched = !validGarden(saved)
  const state = untouched ? newGarden(isDark()) : saved
  const recentFlower = storage.get('flowers.last'),
    recentPot = storage.get('kiln')
  if (untouched) {
    if (validFlower(recentFlower)) state.flower = recentFlower
    if (validVessel(recentPot)) state.vessel = recentPot
  }
  let picking = null,
    flowers = [],
    pots = []
  host.innerHTML = `<div class="shop-page gd-page">
    <canvas class="gd-art" tabindex="0" role="application"></canvas>
    <header class="gd-head"></header>
    <footer class="gd-foot"></footer>
    <dialog class="gd-dresser"></dialog>
  </div>`
  const notice = addNotice(host),
    canvas = get('canvas'),
    box = get('dialog')
  closeOnBackdrop(box)
  const view = courtyard(canvas)
  const stage = surface(
    canvas,
    view.renderer,
    (w, h, t, dt, print, reduced) => {
      view.draw(w, h, print ? 0 : t, state, print)
      if (!host.dataset.renderer) host.dataset.renderer = view.renderer ? 'webgl' : 'fallback'
      return !reduced && !!view.renderer && !box.open
    },
    { fps: 30, pixels: 2950000 },
  )
  box.onclose = () => stage.redraw()
  const save = () => {
    untouched = false
    storage.set('garden', state)
    stage.redraw()
  }
  function refresh() {
    host.dataset.season = state.season
    for (const i of seasons.keys())
      get('[data-control="season-' + i + '"]').setAttribute('aria-pressed', String(i === state.season))
    const time = get('.gd-hour input')
    time.value = state.minute
    const format = (n) => String(n).padStart(2, '0')
    const clock = format(Math.floor(state.minute / 60)) + ':' + format(state.minute % 60)
    get('.gd-hour output').textContent = clock
    time.setAttribute('aria-valuetext', clock)
    const air = get('[data-control=weather]')
    air.setAttribute('aria-pressed', String(state.weather))
    air.querySelector('span').textContent = tr(...weather[state.season])
    const label = tr(
      (state.weather ? '关闭' : '开启') + weather[state.season][0],
      (state.weather ? 'Hide ' : 'Show ') + weather[state.season][1].toLowerCase(),
    )
    air.ariaLabel = air.title = label
    get('[data-control=home]').disabled = state.pan === 0 && state.rise === 0
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    const compose = tr('插花', 'Arrange'),
      send = tr('寄明信片', 'Postcard')
    const guide = tr('拖动画面移步换景，轻点池塘', 'Drag to reframe, tap the pond')
    get('.gd-head').innerHTML =
      `<div class="gd-brand"><h1>${tr('借景', 'Borrowed Garden')}</h1><b aria-hidden="true">四<br>時</b>${demoButton(lang)}</div>
      <nav>${button('arrange', 'vase', compose, compose)}
      ${button('export', 'camera', tr('保存窗景', 'Save the view'))}
      ${button('post', 'postcard', send, send)}</nav>`
    get('.gd-foot').innerHTML = `<nav class="gd-seasons" aria-label="${tr('四季', 'Seasons')}">
      ${seasons.map((s, i) => button('season-' + i, '', s[lang], s[lang])).join('')}</nav>
      <div class="gd-guide">${button('home', 'reload', tr('回到窗前', 'Reset framing'))}<span>${guide}</span></div>
      <div class="gd-weather">${button('weather', '', tr('天气', 'Weather'), ' ')}
        <label class="gd-hour">${icon('sun')}<input aria-label="${tr('时刻', 'Time of day')}" type="range" min="300" max="1260" step="5"/>${icon('moon')}<output></output></label>
      </div>`
    canvas.setAttribute(
      'aria-label',
      guide +
        tr(
          '，也可以按方向键。双击或按 Home 键复位。',
          ' or use arrow keys. Double-click or press Home to reset.',
        ),
    )
    get('.gd-hour input').oninput = (e) => {
      state.minute = +e.target.value
      refresh()
      save()
    }
    refresh()
  }

  function selectArt() {
    const last = storage.get('flowers.last')
    const collection = storage.get('flowers.collection')
    const shelf = storage.get('kiln')
    const kept = [last, ...(Array.isArray(collection) ? collection.slice(0, 30) : [])].filter(validFlower)
    flowers = choices(
      state.flower,
      kept,
      species.map((_, i) => origin(i)),
      stemId,
    )
    pots = choices(
      state.vessel,
      validVessel(shelf) ? [shelf] : [],
      vessels.map((_, i) => ({ ...newVessel(i), glaze: [0, 3, 1, 2][i] })),
      vesselId,
    )
    const list = (items, key, label) =>
      items
        .map(
          (
            p,
            i,
          ) => `<button data-control="${key}-${i}" aria-pressed="${key === 'pot' ? vesselId(state.vessel) === vesselId(p) : p.seed === state.flower.seed}">
      <canvas width="152" height="152" aria-hidden="true"></canvas><span>${label(p, i)}</span></button>`,
        )
        .join('')
    box.innerHTML = `<header><h2>${tr('窗前插花', 'Arrange flowers')}</h2>${button('close', 'close', tr('关闭', 'Close'))}</header>
      <div class="gd-shelf"><div><h3>${tr('花器', 'Vessels')}</h3>${button('kiln', 'arrow', tr('去陶坊拉坯', 'Open Kiln'), tr('去陶坊拉坯', 'Open Kiln'))}</div>
      <div class="gd-options">${list(pots, 'pot', (v, i) => (i === 0 && validVessel(shelf) ? tr('我的陶器', 'My pottery') : vessels[v.id][host.lang]))}</div>
      <div><h3>${tr('花材', 'Flowers')}</h3>${button('pollen', 'arrow', tr('去培育新花', 'Open Pollen'), tr('去培育新花', 'Open Pollen'))}</div>
      <div class="gd-options">${list(flowers, 'stem', (f) => flowerName(f, host.lang))}</div></div>
      ${button('close', 'check', tr('看窗景', 'View garden'), tr('看窗景', 'View garden'))}`
    for (const [i, v] of pots.entries()) stillLife(get('[data-control=pot-' + i + '] canvas'), v)
    for (const [i, f] of flowers.entries())
      illustrate(get('[data-control=stem-' + i + '] canvas').getContext('2d'), f, 76, 76, 56)
    box.showModal()
  }
  function reframe(x, y) {
    state.pan = clamp(Math.round(x), -100, 100)
    state.rise = clamp(Math.round(y), -100, 100)
    refresh()
    stage.redraw()
  }
  canvas.onpointerdown = (e) => {
    if (e.button || picking) return
    canvas.setPointerCapture(e.pointerId)
    picking = { x: e.clientX, y: e.clientY, pan: state.pan, rise: state.rise, id: e.pointerId, moved: false }
  }
  canvas.onpointermove = (e) => {
    if (picking?.id !== e.pointerId) return
    const dx = e.clientX - picking.x,
      dy = e.clientY - picking.y
    if (!picking.moved && Math.hypot(dx, dy) < 3) return
    picking.moved = true
    reframe(picking.pan - (dx * 280) / canvas.clientWidth, picking.rise - (dy * 490) / canvas.clientHeight)
  }
  canvas.onpointerup = (e) => {
    if (picking?.id !== e.pointerId || picking.moved) return
    const box = canvas.getBoundingClientRect()
    view.ripple((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height)
    stage.redraw()
  }
  canvas.onlostpointercapture = () => {
    if (picking?.moved) save()
    picking = null
  }
  canvas.ondblclick = () => {
    reframe(0, 0)
    save()
  }
  canvas.onkeydown = (e) => {
    if (e.key === 'Home') {
      e.preventDefault()
      reframe(0, 0)
      save()
      return
    }
    const dx = { ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0
    const dy = { ArrowUp: -1, ArrowDown: 1 }[e.key] || 0
    if (!dx && !dy) return
    e.preventDefault()
    reframe(state.pan + dx * 6, state.rise + dy * 6)
    save()
  }
  onCommand(host, async (key, el) => {
    const [action, n] = key.split('-')
    if (key === 'arrange') return selectArt()
    if (key === 'close') return box.close()
    if (key === 'kiln' || key === 'pollen') {
      box.close()
      go(key)
      return
    }
    if (action === 'pot' || action === 'stem') {
      if (action === 'pot') state.vessel = pots[+n]
      else state.flower = flowers[+n]
      for (const item of el.parentNode.querySelectorAll('button'))
        item.setAttribute('aria-pressed', String(item === el))
    }
    if (action === 'season') state.season = +n
    if (key === 'weather') state.weather = !state.weather
    if (key === 'home') reframe(0, 0)
    if (key === 'post' || key === 'export') {
      el.disabled = true
      try {
        if (key === 'post') {
          const photo = stage.capture(3000, 1800)
          go('post', { garden: structuredClone(state), photo, flower: state.flower })
        } else {
          const photo = stage.capture(...printSize(canvas.clientWidth / canvas.clientHeight))
          await exportImage(photo, 'Garden-' + seasons[state.season].en)
        }
      } catch {
        notice(tr('取景失败，请重试', 'Could not capture the view. Try again.'))
      } finally {
        el.disabled = false
      }
      return
    }
    refresh()
    save()
  })
  setLanguage(language)
  return {
    setLanguage,
    setActive: stage.setActive,
    setTheme(dark) {
      if (!untouched) return
      state.minute = dark ? 1170 : 980
      refresh()
      stage.redraw()
    },
    accept(data) {
      if (validGarden(data.garden)) Object.assign(state, structuredClone(data.garden))
      if (validFlower(data.flower)) state.flower = data.flower
      if (validVessel(data.vessel)) state.vessel = data.vessel
      refresh()
      save()
    },
  }
}
