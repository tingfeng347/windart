import { demoButton, label, within } from '../common.js'
import { translate } from '../../i18n.js'
import { isDark } from '../../theme.js'
import { Renderer } from './renderer.js'
import { loadSignFonts } from './textures.js'
import { makeWorld, buildStreets } from './city.js'
import { buildArchitecture } from './architecture.js'
import { buildCoast } from './coast.js'
import { buildFurniture } from './furniture.js'
import { Actors } from './actors.js'
import { GameAudio } from './audio.js'
import { Game } from './game.js'
import { Hud } from './hud.js'
import { clamp } from './geometry.js'
import { layout, localize } from './layout.js'
import './style.css'

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

export function createPalmline(host, language) {
  host.className = 'studio palmline'
  host.innerHTML = `<div class="shop-page palm-page">${layout}${demoButton(language)}</div>`
  const $ = within(host)
  const canvas = $('#palm-city'),
    loading = $('#palm-loader')
  const status = $('#palm-loadingStatus')
  let active = false,
    started = false,
    ready = false
  let renderer, game, actors, hud, input
  let frameID = 0,
    last = 0,
    sampling = 0,
    elapsed = 0
  let phase = ['正在驶入棕榈海湾', 'Arriving in Solana Bay']

  function message(zh, en) {
    phase = [zh, en]
    status.textContent = language === 'zh' ? zh : en
  }
  function setLanguage(lang) {
    host.lang = language = lang
    localize(host, lang)
    message(...phase)
    for (const button of host.querySelectorAll('.demo-toggle')) label(button, translate(lang, 'demos'))
    hud?.setLanguage(lang)
    if (host.dataset.renderer === 'fallback') preview(isDark())
  }
  function preview(dark) {
    const src = './previews/palmline.' + language + (dark ? '.dark.webp' : '.webp')
    loading.style.setProperty('--preview', `url("${new URL(src, document.baseURI).href}")`)
  }
  function setTheme(dark) {
    if (host.dataset.renderer === 'fallback') preview(dark)
    if (game && !game.lightingChosen) {
      game.setWeather(dark ? 1 : 0, false)
      if (game.paused && hud.tab === 'options') $('#palm-lighting').value = game.weather
    }
  }
  function schedule() {
    if (active && ready && !frameID && !game.paused) frameID = requestAnimationFrame(frame)
  }
  function frame(now) {
    frameID = 0
    if (!active || !ready || game.paused) return
    const delta = last ? Math.max(0, (now - last) * 0.001) : 0
    last = now
    if (renderer.quality === 'auto' && game.moved && delta > 0 && delta < 2) {
      elapsed += delta
      sampling++
      if (sampling >= 45 || elapsed > 1.8) {
        const rate = sampling / elapsed
        renderer.scale = clamp(renderer.scale * (rate < 33 ? 0.84 : rate > 54 ? 1.06 : 1), 0.57, 1)
        renderer.resize()
        sampling = elapsed = 0
      }
    }
    game.tick(Math.min(0.12, delta))
    const view = game.view(canvas.width / canvas.height)
    actors.draw(game, view)
    renderer.render(view, game)
    hud.update()
    if (!loading.hidden) {
      loading.hidden = true
      host.dataset.renderer = 'webgl'
    }
    schedule()
  }
  function suspend() {
    cancelAnimationFrame(frameID)
    frameID = last = 0
    input?.clear()
    game?.audio.update({ paused: true, inCar: game.inCar })
  }
  function updateActivity() {
    if (!ready) return
    if (!active || game.paused) suspend()
    else {
      renderer.resize()
      schedule()
    }
  }
  function error(zh, en) {
    ready = false
    suspend()
    hud?.menu.close()
    loading.hidden = false
    $('#palm-loadingLine').hidden = true
    $('.palm-recovery').hidden = false
    preview(isDark())
    host.dataset.renderer = 'fallback'
    message(zh, en)
  }
  async function buildCity() {
    // Signs are rasterized during construction, so the typefaces must be
    // ready. Street geometry does not depend on the road and sky images.
    await loadSignFonts()
    if (host.dataset.renderer === 'fallback') return
    const world = makeWorld()
    message('正在铺设棕榈大道', 'Building Palm Avenue')
    await nextFrame()
    renderer.scenery(buildStreets, world, false)
    renderer.scenery(buildArchitecture, world)
    await nextFrame()
    if (host.dataset.renderer === 'fallback') return
    message('正在准备海岸与车流', 'Bringing the coast to life')
    renderer.scenery(buildCoast, world)
    renderer.scenery(buildFurniture, world)
    renderer.uploadTexture(8, renderer.atlas.context.canvas)
    actors = new Actors(renderer)
    return world
  }
  async function start() {
    started = true
    try {
      renderer = new Renderer(canvas)
      const [world] = await Promise.all([buildCity(), renderer.init()])
      if (host.dataset.renderer === 'fallback') return
      game = new Game(world, new GameAudio())
      setTheme(isDark())
      hud = new Hud(host, game, renderer, updateActivity)
      hud.setLanguage(language)
      input = controls(host, canvas, game, hud, () => ready && active)
      ready = true
      updateActivity()
    } catch (e) {
      console.warn('Palmline', e)
      error(
        '无法启动棕榈海湾。请检查 WebGL 2 和浏览器硬件加速，再重试。',
        'Could not start Palmline. Check WebGL 2 and hardware acceleration, then retry.',
      )
    }
  }
  new ResizeObserver(() => {
    if (active && ready && !game.paused) renderer.resize()
  }).observe(canvas)
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    error('图形连接中断，请重新载入。', 'Graphics connection lost. Please reload.')
  })
  $('#palm-retry').onclick = () => location.reload()
  setLanguage(language)
  return {
    setLanguage,
    setTheme,
    setActive(on) {
      active = on
      if (on && !started) start()
      // A hidden native dialog still occupies the top layer. Keep the paused
      // game state but return focus and pointer events to the WindArt shell.
      if (!on) hud?.menu.close()
      else if (ready && game.paused && !hud.menu.open) hud.open(hud.tab)
      updateActivity()
    },
  }
}

function controls(host, canvas, game, hud, enabled) {
  let dragging = null
  const buttons = [...host.querySelectorAll('[data-drive]')]
  function clear() {
    dragging = null
    game.controls.clear()
    for (const button of buttons) button.classList.remove('held')
  }
  function press(key) {
    if (!enabled() || game.paused) return
    game.controls.add(key)
    game.action(key)
  }
  host.addEventListener(
    'pointerdown',
    (event) => {
      if (enabled() && !game.paused && !event.target.closest('.demo-toggle')) game.audio.unlock()
    },
    { capture: true },
  )
  const keys = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
    'ShiftLeft',
    'ShiftRight',
    'KeyF',
    'KeyR',
    'KeyC',
    'KeyX',
    'KeyQ',
    'KeyE',
    'KeyH',
    'KeyT',
    'KeyB',
    'KeyN',
    'KeyV',
  ])
  window.addEventListener('keydown', (event) => {
    if (!enabled() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.code
    if (event.target.closest('input,select,textarea,[contenteditable]')) return
    if (['Escape', 'KeyP', 'KeyM'].includes(key)) {
      event.preventDefault()
      if (event.repeat) return
      if (key === 'KeyM' && (!game.paused || hud.tab !== 'map')) hud.open('map')
      else if (game.paused) hud.close()
      else hud.open('options')
      return
    }
    if (game.paused || !keys.has(key)) return
    if (key === 'Space' && event.target.matches('button:focus-visible')) return
    event.preventDefault()
    if (event.repeat) return
    game.audio.unlock()
    press(key)
  })
  window.addEventListener('keyup', (event) => game.controls.delete(event.code))
  window.addEventListener('blur', clear)
  canvas.addEventListener('pointerdown', (event) => {
    if (!enabled() || game.paused) return
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging || dragging.id !== event.pointerId || game.paused) return
    game.look(event.clientX - dragging.x, event.clientY - dragging.y)
    dragging.x = event.clientX
    dragging.y = event.clientY
  })
  canvas.addEventListener('lostpointercapture', () => {
    dragging = null
  })
  canvas.addEventListener('contextmenu', (event) => event.preventDefault())
  for (const button of buttons) {
    const key = button.dataset.drive
    button.addEventListener('pointerdown', (event) => {
      if (!enabled() || game.paused) return
      event.preventDefault()
      button.setPointerCapture(event.pointerId)
      button.classList.add('held')
      press(key)
    })
    function release() {
      game.controls.delete(key)
      button.classList.remove('held')
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(name, release)
    button.addEventListener('contextmenu', (event) => event.preventDefault())
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        press(key)
        requestAnimationFrame(release)
      }
    })
  }
  return { clear }
}
