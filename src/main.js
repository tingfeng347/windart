import './style.css'
import './arcade-palette.css'
import { createMenu } from './menu.js'
import { startHardware } from './renderer.js'
import { createGallery } from './gallery.js'
import { icon } from './icons.js'
import { translate } from './i18n.js'
import { createSound, storage } from './session.js'
import { validSave } from './replay.js'
import { createTheme } from './theme.js'

const githubPages = import.meta.env.VITE_GITHUB_PAGES === 'true'
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const root = $('#arcade'),
  panel = $('#panel'),
  menu = $('#demo-menu'),
  showcase = $('#gallery'),
  canvas = $('#game')
const demos = [
  { slug: 'arcade' },
  {
    slug: 'bay',
    source: 'https://bay.openai.chatgpt.site/',
    load: async () => (await import('./shops/bay.js')).createBay,
  },
  {
    slug: 'fruup',
    source: 'https://fruup.petergostev.chatgpt.site/',
    load: async () => (await import('./shops/fruit.js')).createFruit,
  },
  { slug: 'pollen', load: async () => (await import('./studios/pollen.js')).createPollen },
  { slug: 'groove', load: async () => (await import('./studios/groove.js')).createGroove },
  { slug: 'post', load: async () => (await import('./studios/post.js')).createPost },
  { slug: 'gravity', load: async () => (await import('./studios/gravity.js')).createGravity },
  { slug: 'kiln', load: async () => (await import('./studios/kiln.js')).createKiln },
  { slug: 'metro', load: async () => (await import('./studios/metro.js')).createMetro },
  { slug: 'press', load: async () => (await import('./studios/press.js')).createPress },
  { slug: 'shadow', load: async () => (await import('./studios/shadow.js')).createShadow },
  {
    slug: 'grain',
    load: async () => {
      const sample = new Image()
      sample.src = './grain/camera.webp'
      const { createGrain } = await import('./studios/grain.js')
      return (host, lang) => createGrain(host, lang, sample)
    },
  },
  { slug: 'garden', load: async () => (await import('./studios/garden.js')).createGarden },
  {
    slug: 'astra',
    pauseOnMenu: true,
    load: async () => (await import('./studios/astra/index.js')).createAstra,
  },
  {
    slug: 'palmline',
    pauseOnMenu: true,
    load: async () => (await import('./studios/palmline/index.js')).createPalmline,
  },
]
const pages = new Map()
const indexFor = (slug) => demos.findIndex((entry) => entry.slug === slug)
const go = (slug, payload) => switchTab(indexFor(slug), payload)
const modes = ['pc', 'handheld', 'phone']
const startParams = new URLSearchParams(location.search)
const savedMode = storage.get('mode')
let mode = modes.includes(savedMode)
  ? savedMode
  : matchMedia('(pointer: coarse)').matches
    ? 'phone'
    : 'handheld'
const requestedLang = startParams.get('lang')
let lang = ['zh', 'en'].includes(requestedLang) ? requestedLang : storage.get('lang') === 'en' ? 'en' : 'zh'
let view = 'home',
  tab = 0,
  paused = false,
  dialog = '',
  fromLibrary = 'home',
  last = 0
let toastTimer,
  previewDirty = true,
  libraryOrigin = 0,
  priorPause = false
const t = (key) => translate(lang, key)
const title = () => games[session.index][lang === 'zh' ? 'titleZh' : 'title']
const hint = () => games[session.index][lang === 'zh' ? 'hintZh' : 'hint']
const pageActive = () => !document.hidden && !showcase.open && !(menu.open && demos[tab].pauseOnMenu)
const visible = () => !tab && pageActive()
const sound = createSound()
const workMenu = createMenu(menu, demos, t)
const gallery = createGallery(showcase, go, () => act('language'))

for (const el of $$('i[data-icon]')) el.innerHTML = icon(el.dataset.icon)
let games, session, scene, library, libraryDisplay, input, playerLoad, hardware
const theme = createTheme(
  t,
  (dark) => {
    scene?.redraw()
    gallery.setTheme()
    for (const page of pages.values()) page.instance?.setTheme?.(dark)
  },
  () => scene?.redraw(),
)

// Start the model and cartridges in parallel only when the console opens.
function startPlayer() {
  if (playerLoad) return playerLoad
  hardware ??= startHardware(root)
  playerLoad = import('./player.js').then(mountPlayer, (error) => {
    // Leave navigation available if a chunk is missing after a deployment.
    console.warn('Could not load the game library', error)
    playerLoad = null
    if (!tab && !showcase.open) act('gallery')
  })
  return playerLoad
}

function mountPlayer({ createPlayer, createScene }) {
  scene = createScene(root, act, t, hardware)
  scene.setMode('home')
  const pad = (key) =>
    `<button data-key="${key}" data-label="${key}">${key === 'a' || key === 'b' ? key.toUpperCase() : icon(key === 'left' ? 'left' : 'right')}</button>`
  $('#touch').innerHTML =
    `<div class="pad">${['left', 'up', 'down', 'right'].map(pad).join('')}</div><div class="ab">${pad('b')}${pad('a')}</div>`
  for (const el of $$('#touch [data-label]')) label(el, t(el.dataset.label))
  const player = createPlayer(root, lang, sound.beep, {
    act,
    select,
    onKey,
    enabled: () => visible() && !panel.open && !menu.open,
    connected: () => toast(t('gamepad')),
    updateScore: (best) => ($('.best').textContent = t('best') + ' ' + best),
    onPress(key, down) {
      scene.press(key, down)
      $('#touch [data-key="' + key + '"]')?.classList.toggle('pressed', down)
    },
  })
  ;({ games, session, library, libraryDisplay, input } = player)
  window.addEventListener('pagehide', session.save)
  translatePlayer()
  syncSurface()
  syncVisibility()
}

function toast(message) {
  const el = $('#toast')
  clearTimeout(toastTimer)
  el.textContent = message
  el.hidden = false
  toastTimer = setTimeout(() => (el.hidden = true), 1800)
}
function label(button, text) {
  button.title = text
  button.ariaLabel = text
}
function showPart() {
  const i = scene.part
  $('#detail').hidden = i < 0
  if (i < 0) return
  $('#detail .part-id span').textContent = t('part') + ' 0' + (i + 1) + ' / 04'
  $('#detail strong').textContent = t('part' + i)
  $('#detail p').textContent = t('desc' + i)
  $('#detail [data-action=spread] span').textContent = t(scene.spread ? 'join' : 'spread')
}
function presentation() {
  $('#stage').hidden = view === 'library'
  $('#library').hidden = view !== 'library'
  $('#home').hidden = view !== 'home'
  $('#player').hidden = view !== 'play'
  $('#resume').hidden = view !== 'play' || !paused
  $('#screen').hidden = view === 'play' && paused
  $('#actions [data-action=pack]').hidden = view !== 'home'
  $('#actions [data-action=library]').hidden = view === 'library'
  $('#actions [data-palette-choice]').hidden = view === 'home'
  for (const button of $$('[data-action=pack]')) {
    const text = t(scene.packed ? 'unpack' : 'pack')
    button.querySelector('span').textContent = text
    label(button, text)
  }
  for (const button of $$('#actions [data-action]'))
    label(button, button.innerText || button.textContent.trim())
  $('#count').textContent = String(session.index + 1).padStart(2, '0') + ' / ' + games.length
  $('#title').textContent = title()
  $('#playing').textContent = title()
  const secondary = $('#touch [data-key=b]')
  if (session.index >= 3) {
    secondary.innerHTML = icon(paused ? 'play' : 'pause')
    label(secondary, t(paused ? 'resume' : 'pause'))
  } else {
    secondary.textContent = 'B'
    label(secondary, t('b'))
  }
  $('.hint').textContent = hint()
  $('#keymap').hidden = mode === 'phone' || matchMedia('(pointer: coarse)').matches
  $('.best').textContent = t('best') + ' ' + session.best
  const launch = t(session.canResume(session.index) ? 'resume' : 'play')
  $('#play span').textContent = launch
  $('#play').setAttribute('aria-label', launch + ' ' + title())
  label($('#screen'), view === 'play' ? t(mode === 'phone' ? 'full' : 'zoom') : launch + ' ' + title())
  label($('.selection'), t('library') + ' · ' + title())
  label($('#playing'), t('library'))
  const pause = $('#player [data-action=pause]')
  label(pause, t(paused ? 'resume' : 'pause'))
  pause.innerHTML = icon(paused ? 'play' : 'pause')
  for (const button of $$('.sound')) {
    button.innerHTML = icon(sound.muted ? 'mute' : 'sound')
    label(button, t(sound.muted ? 'sound' : 'mute'))
    button.setAttribute('aria-pressed', String(sound.muted))
  }
  showPart()
  library.setMuted(sound.muted)
  library.select(session.index)
  previewDirty = true
  updateTitle()
}
function translatePage() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  for (const button of $$('.lang-quick, #language')) {
    button.querySelector('span').textContent = lang === 'zh' ? 'EN' : '中文'
    label(button, t('language'))
  }
  for (const el of $$('[data-text]')) el.textContent = t(el.dataset.text)
  for (const el of $$('[data-label]')) label(el, t(el.dataset.label))
  for (const item of pages.values()) item.instance?.setLanguage(lang)
  gallery.setLanguage(lang)
  theme.refresh()
  workMenu.translate()
  syncFullscreen()
  if (session) translatePlayer()
  else updateTitle()
}
function translatePlayer() {
  session.setLanguage(lang)
  scene.updateText()
  library.setLanguage(lang)
  presentation()
}
function updateTitle() {
  document.title = showcase.open ? $('#gallery-title').textContent : workMenu.title()
}
// Keep the static console hidden until the initial URL or a user action selects it.
function syncSurface() {
  if (!tab && !showcase.open && !playerLoad) startPlayer()
  root.hidden = !!tab || showcase.open || !session
  $('#shop').hidden = !tab
  $('#actions').hidden = !!tab || !session
  theme.refresh()
  updateTitle()
}
function switchTab(next, payload) {
  if (next === tab || !demos[next]) return
  if (view === 'play' && !paused) togglePause()
  root.classList.remove('expanded')
  syncFullscreen()
  input?.clear()
  tab = next
  workMenu.select(tab)
  syncSurface()
  schedulePlayer()
  scene?.show(!tab && view !== 'library')
  const url = new URL(location.href)
  if (url.hash.startsWith('#letter=') && demos[tab].slug !== 'post') url.hash = ''
  if (url.hash.startsWith('#model=') && demos[tab].slug !== 'astra') url.hash = ''
  url.searchParams.set('demo', demos[tab].slug)
  if (url.href !== location.href) history.replaceState(history.state, '', url)
  for (const [id, page] of pages) {
    page.host.hidden = id !== tab
    page.instance?.setActive?.(id === tab && pageActive())
  }
  if (tab && !pages.has(tab)) loadPage(tab, payload)
  else if (payload) {
    const page = pages.get(tab)
    if (page.instance) page.instance.accept?.(payload)
    else page.payload = payload
  }
}
async function loadPage(id, payload) {
  const host = document.createElement('section')
  const record = { host, payload }
  pages.set(id, record)
  host.dataset.site = id
  host.setAttribute('aria-busy', 'true')
  $('#shop').append(host)
  try {
    const create = await demos[id].load()
    record.instance = create(host, lang, go)
    record.instance.setActive?.(id === tab && pageActive())
    if (record.payload) record.instance.accept?.(record.payload)
    record.payload = null
  } catch (error) {
    console.error(error)
    host.textContent = t('shopError')
    const retry = document.createElement('button')
    retry.textContent = t('retry')
    retry.onclick = () => {
      host.remove()
      pages.delete(id)
      loadPage(id, record.payload)
    }
    host.append(retry)
  } finally {
    host.removeAttribute('aria-busy')
  }
}
function setView(next, index = session.index, options = {}) {
  const previous = view
  if (next === 'library' && view !== 'library') {
    fromLibrary = view
    libraryOrigin = session.index
    priorPause = paused
  }
  view = next
  if (view !== 'play' && root.classList.contains('expanded')) {
    root.classList.remove('expanded')
    syncFullscreen()
  }
  paused = Boolean(options.pause)
  $('#toast').hidden = true
  last = performance.now()
  const restored = session.set(index, next === 'play', options)
  scene.show(next !== 'library')
  if (next !== 'library') {
    scene.setMode(next === 'play' ? mode : 'home')
    if (next === 'home' && previous !== 'home') scene.inspect(-1)
  }
  if (next === 'play' || previous !== next) root.focus({ preventScroll: true })
  presentation()
  if (options.transfer) toast(t('transferred'))
  else if (restored && !paused && previous !== 'play') toast(t('saved'))
}
function select(i) {
  sound.beep(420 + i * 24)
  const next = (i + games.length) % games.length
  if (view === 'play') setView(view, next)
  else {
    session.set(next)
    presentation()
  }
}
function togglePause() {
  if (view !== 'play') return
  paused = !paused
  if (paused) session.save()
  presentation()
}
function chooseDevice(value) {
  if (!modes.includes(value)) return
  mode = value
  storage.set('mode', mode)
  if (view === 'play') {
    scene.setMode(mode)
    presentation()
    root.focus({ preventScroll: true })
  } else setView('play')
}

function openPanel(name) {
  dialog = name
  input.clear()
  session.save()
  const line = (a, b) => `<div class="line"><span>${a}</span><strong>${b}</strong></div>`
  panel.innerHTML = `<header><span id="panel-title">${t(name === 'device' ? 'devices' : name)}</span><button data-action="close" aria-label="${t('close')}">${icon('close')}</button></header>`
  panel.setAttribute('aria-labelledby', 'panel-title')
  if (name === 'device') {
    panel.insertAdjacentHTML(
      'beforeend',
      `
      <p>${t('here')}</p>
      <div class="choices">${modes.map((m) => `<button data-mode-choice="${m}" class="${mode === m ? 'selected' : ''}" aria-pressed="${mode === m}">${icon(m)}${t(m)}</button>`).join('')}</div>`,
    )
    if (!githubPages) {
      panel.insertAdjacentHTML(
        'beforeend',
        `<button class="send" data-action="share">${icon('share')}${t('transfer')}</button>
        <div id="transfer" role="status"></div>`,
      )
    }
  } else {
    panel.insertAdjacentHTML(
      'beforeend',
      `
      <strong>${title()}</strong><p>${hint()}</p>
      ${line(t('move'), '← ↑ ↓ → · WASD')}
      ${line('A / B', 'Z / X')}
      ${line(t('play') + ' / ' + t('pause'), 'Enter · P')}
      ${line(t('library'), 'Shift')}
      ${line(t('change'), '[ &nbsp; ]')}
      ${line(t('restart') + ' / ' + t('back'), 'R · Esc')}
      ${line(t('zoom') + ' / ' + t('full'), 'V · F')}
      <p>${t('hint')}</p><p>${t('tip')}</p>
      <button class="send" data-action="language">${icon('globe')}${lang === 'zh' ? 'English' : '中文'}</button>`,
    )
  }
  if (!panel.open) panel.showModal()
}
async function share() {
  const output = $('#transfer'),
    button = $('#panel .send')
  const save = session.snapshot()
  if (!save) {
    output.textContent = t('tooLong')
    return
  }
  output.textContent = t('loading')
  button.disabled = true
  try {
    const res = await fetch('./api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...save, lang }),
    })
    if (!res.ok) throw Error('Transfer unavailable')
    const { url } = await res.json()
    const qr = await import('qrcode')
    const code = document.createElement('canvas')
    await qr.default.toCanvas(code, url, { width: 208, margin: 3, errorCorrectionLevel: 'M' })
    const field = document.createElement('input')
    field.readOnly = true
    field.value = url
    field.ariaLabel = t('transfer')
    field.onclick = () => field.select()
    const tip = document.createElement('p')
    tip.textContent = t('transferHelp')
    const copy = document.createElement('button')
    copy.className = 'copy-link'
    copy.textContent = t('copy')
    copy.onclick = async () => {
      field.select()
      try {
        if (navigator.clipboard) await navigator.clipboard.writeText(url)
        else if (!document.execCommand('copy')) throw Error()
        copy.textContent = t('copied')
      } catch {
        copy.textContent = t('selectLink')
      }
    }
    output.replaceChildren(code, tip, field, copy)
  } catch {
    output.textContent = t('unavailable')
  } finally {
    button.disabled = false
  }
}
async function receive() {
  const token = location.hash.match(/^#join=([a-zA-Z0-9_-]{32})$/)?.[1]
  if (!token) return
  await startPlayer()
  if (!session) return
  // Once the handoff has been consumed, reloading should still open the arcade.
  const url = new URL(location.href)
  url.hash = ''
  url.searchParams.set('demo', 'arcade')
  history.replaceState(null, '', url)
  if (showcase.open) showcase.close()
  try {
    const res = await fetch('./api/handoff/' + token, { cache: 'no-store' })
    if (!res.ok) throw Error('Link expired')
    const save = await res.json()
    if (!validSave(save, games.length)) throw Error('Invalid game data')
    if (save.lang === 'en' || save.lang === 'zh') {
      lang = save.lang
      storage.set('lang', lang)
      translatePage()
    }
    setView('play', save.index, { transfer: save, pause: true })
  } catch {
    toast(t('expired'))
  }
}
function syncFullscreen() {
  const active = !!document.fullscreenElement || root.classList.contains('expanded')
  const name = active ? 'exitFull' : 'full'
  for (const button of $$('[data-action=full]')) {
    button.innerHTML = icon(name)
    label(button, t(name))
  }
  $('#demo-menu [data-action=full]').hidden = !document.fullscreenEnabled && !active
}
document.addEventListener('fullscreenchange', syncFullscreen)
async function fullscreen() {
  if (document.fullscreenElement) {
    await document.exitFullscreen()
  } else if (root.classList.contains('expanded')) {
    root.classList.remove('expanded')
  } else {
    try {
      await $('main').requestFullscreen()
    } catch {
      // A browser that blocks native fullscreen can still offer a quiet player.
      if (!tab && view === 'play') root.classList.add('expanded')
    }
  }
  syncFullscreen()
}
function act(action, arg) {
  switch (action) {
    case 'demos':
      input?.clear()
      menu.showModal()
      if (demos[tab].pauseOnMenu) pages.get(tab)?.instance?.setActive(false)
      menu.querySelector('[aria-current]').focus()
      break
    case 'closeDemos':
      menu.close()
      break
    case 'gallery':
      input?.clear()
      gallery.show(lang)
      syncSurface()
      scene?.show(false)
      pages.get(tab)?.instance?.setActive?.(false)
      break
    case 'toggleTheme':
      theme.toggle()
      break
    case 'language':
      lang = lang === 'zh' ? 'en' : 'zh'
      storage.set('lang', lang)
      if (startParams.has('lang')) {
        const url = new URL(location.href)
        url.searchParams.set('lang', lang)
        history.replaceState(history.state, '', url)
      }
      translatePage()
      if (panel.open) openPanel(dialog)
      break
    case 'sound':
      sound.toggle()
      presentation()
      break
    case 'prev':
      select(session.index - 1)
      break
    case 'next':
      select(session.index + 1)
      break
    case 'screen':
      if (view === 'play' && mode === 'phone') fullscreen()
      else if (view === 'play')
        chooseDevice(mode === 'pc' ? (matchMedia('(pointer: coarse)').matches ? 'phone' : 'handheld') : 'pc')
      else act('play')
      break
    case 'play':
      sound.beep(640, 0.09)
      setView('play')
      break
    case 'restart':
      if (view === 'play') setView('play', session.index, { restart: true })
      break
    case 'pause':
      togglePause()
      break
    case 'library':
      if (view === 'library') act('back')
      else setView('library')
      break
    case 'back':
      if (view === 'library' && fromLibrary === 'play') setView('play', libraryOrigin, { pause: priorPause })
      else act('home')
      break
    case 'home':
      setView('home')
      break
    case 'device':
    case 'help':
      openPanel(action)
      break
    case 'close':
      panel.close()
      break
    case 'full':
      fullscreen()
      break
    case 'share':
      if (!githubPages) share()
      break
    case 'escape':
      if (root.classList.contains('expanded')) fullscreen()
      else if (view !== 'home') act('back')
      else if (scene.part >= 0) act('closePart')
      else if (scene.packed) act('unpack')
      break
    case 'pack':
    case 'assemble':
    case 'unpack':
      if (view !== 'home') return
      sound.beep(320, 0.075, 'triangle')
      scene.pack(action === 'pack' ? !scene.packed : action === 'assemble')
      presentation()
      break
    case 'inspect':
      scene.inspect(arg)
      sound.beep(495)
      showPart()
      break
    case 'nextPart':
    case 'prevPart':
      scene.inspect((scene.part + (action === 'nextPart' ? 1 : 3)) % 4)
      showPart()
      break
    case 'closePart':
      scene.inspect(-1)
      showPart()
      break
    case 'flip':
      scene.flip()
      break
    case 'spread':
      scene.split()
      showPart()
      break
    case 'redraw':
      showPart()
      break
  }
}
function onKey(key) {
  if (view === 'play' && key === 'b' && session.index >= 3 && !session.over) {
    togglePause()
    return false
  }
  if (view === 'play' && ['a', 'b', 'left', 'right', 'up', 'down'].includes(key)) {
    if (paused) togglePause()
    return true
  }
  if (view === 'home' && scene.part >= 0 && ['left', 'right'].includes(key)) {
    act(key === 'left' ? 'prevPart' : 'nextPart')
    return false
  }
  const actions = {
    left: 'prev',
    up: 'prev',
    right: 'next',
    down: 'next',
    start: view === 'play' ? 'pause' : 'play',
    a: 'play',
    b: view === 'library' ? 'back' : 'library',
    select: view === 'library' ? 'back' : 'library',
  }
  act(actions[key] || key)
  return false
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (!button) return
  if (button.dataset.themeChoice) return theme.choose(button.dataset.themeChoice)
  if (menu.contains(button)) menu.close()
  if (button.dataset.paletteChoice) return theme.choosePalette(button.dataset.paletteChoice)
  if (button.dataset.tab != null) {
    switchTab(+button.dataset.tab)
    if (!tab && e.detail > 0) root.focus({ preventScroll: true })
  }
  if (button.dataset.action) act(button.dataset.action)
  if (button.dataset.modeChoice) {
    panel.close()
    chooseDevice(button.dataset.modeChoice)
  }
})
for (const popup of [panel, menu]) {
  popup.addEventListener('click', (e) => {
    if (e.target !== popup || e.detail === 0) return
    const b = popup.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) popup.close()
  })
}
menu.addEventListener('close', () => {
  if (demos[tab].pauseOnMenu) pages.get(tab)?.instance?.setActive(pageActive())
})
panel.addEventListener('close', () => {
  last = performance.now()
  dialog = ''
})
for (const event of ['keydown', 'pointerdown'])
  window.addEventListener(
    event,
    () => {
      if (!tab) sound.unlock()
    },
    { capture: true },
  )
function syncVisibility() {
  if (document.hidden && view === 'play' && !paused) togglePause()
  schedulePlayer()
  scene?.show(visible() && view !== 'library')
  pages.get(tab)?.instance?.setActive?.(pageActive())
  last = performance.now()
}
document.addEventListener('visibilitychange', syncVisibility)
showcase.addEventListener('close', () => {
  syncSurface()
  const url = new URL(location.href)
  if (url.searchParams.has('gallery')) url.searchParams.delete('gallery')
  // The bare URL opens the gallery. Keep the arcade reloadable after closing it.
  if (!tab && !url.searchParams.has('game')) url.searchParams.set('demo', 'arcade')
  if (url.href !== location.href) history.replaceState(history.state, '', url)
  syncVisibility()
})
if (!githubPages) window.addEventListener('hashchange', receive)
let savedAt = 0,
  gameFrame = 0
function schedulePlayer() {
  if (session && visible() && !gameFrame) gameFrame = requestAnimationFrame(loop)
}
function loop(now) {
  gameFrame = 0
  if (!visible()) return
  schedulePlayer()
  const elapsed = last ? Math.max(0, (now - last) / 1000) : 0
  last = now
  if (panel.open || menu.open) return
  input.poll()
  if (paused) return
  const drawn = session.advance(elapsed, input.sample)
  if (view === 'library' && (drawn || previewDirty)) {
    libraryDisplay.drawImage(canvas, 0, 0, library.canvas.width, library.canvas.height)
    previewDirty = false
  }
  if (view === 'play' && now - savedAt > 4000) {
    session.save()
    savedAt = now
  }
}
translatePage()
// A catalogue link selects the cartridge without starting its clock or
// overriding a saved run. A one-time transfer always takes precedence.
if (location.hash.startsWith('#join=')) {
  if (!githubPages) receive()
} else {
  const letter = location.hash.startsWith('#letter=')
  const galleryHome = !startParams.has('demo') && !startParams.has('game')
  if (startParams.has('demo')) go(startParams.get('demo'))
  else if (galleryHome && letter) go('post')
  if (!letter && (startParams.has('gallery') || galleryHome)) act('gallery')
}
if (!tab && !showcase.open) syncSurface()
