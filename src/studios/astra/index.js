import { addNotice, choice, demoButton, icon, label, within } from '../common.js'
import { translate } from '../../i18n.js'
import { parts, readView, viewHash } from './state.js'
import { makeControls } from './controls.js'
import './style.css'

const motion = matchMedia('(prefers-reduced-motion: reduce)')
const mark = `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3">
  <path d="M3 9 16 2l13 7-13 7zM3 16l13 7 13-7M3 23l13 7 13-7"/>
</svg>`

async function binary(name, retry = false) {
  try {
    const response = await fetch('./astra/' + name + '.bin' + (retry ? '?retry=1' : ''))
    if (!response.ok) throw new Error('Bracket mesh: ' + response.status)
    return new Uint8Array(await response.arrayBuffer())
  } catch (error) {
    if (retry) throw error
    return binary(name, true)
  }
}

export function createAstra(host, language) {
  host.className = 'studio astra'
  const $ = within(host)
  let tr = choice(language)
  let state = readView(location.hash)
  let active = false,
    started = false,
    pending = false
  let viewer,
    engine,
    version = 0,
    resumeFilm = false

  host.innerHTML = `<div class="shop-page as-page">
    <header class="as-head">
      <div class="as-brand">${mark}Astra${demoButton(language)}</div>
      <nav role="tablist">${parts.map(({ id }) => `<button role="tab" id="as-${id}" data-part="${id}" aria-controls="as-panel"></button>`).join('')}</nav>
      <div class="as-actions">
        <button class="as-switch"></button>
        <button data-action="full"></button>
      </div>
    </header>
    <div id="as-panel" role="tabpanel">
      <section class="as-model"></section>
      <section class="as-film" hidden>
        <video playsinline muted controls preload="none"></video>
        <footer>
          <select>${[0.5, 1, 1.5, 2].map((rate) => `<option value="${rate}" ${rate === 1 ? 'selected' : ''}>${rate}×</option>`).join('')}</select>
          <button class="as-copy">${icon('copy')}<span></span></button>
          <a class="as-movie-file">${icon('download')}<span></span></a>
        </footer>
      </section>
      <div class="as-status" role="status" hidden><span></span><button></button></div>
    </div>
  </div>`
  const model = $('.as-model'),
    film = $('.as-film'),
    video = $('video')
  const tabs = [...host.querySelectorAll('[data-part]')]
  const variant = $('.as-switch'),
    full = $('[data-action=full]')
  const rate = $('.as-film select')
  const notice = addNotice(host)

  function save() {
    if (!active || new URLSearchParams(location.search).get('demo') !== 'astra') return
    const url = new URL(location.href)
    url.hash = viewHash(state)
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }

  function refresh() {
    const { part, video: watching } = state
    host.dataset.part = part.id
    const selected = tabs[parts.indexOf(part)]
    for (const tab of tabs) {
      tab.ariaSelected = String(tab === selected)
      tab.tabIndex = tab === selected ? 0 : -1
    }
    $('#as-panel').setAttribute('aria-labelledby', selected.id)
    $('.as-status span').textContent = watching
      ? tr('视频加载失败', 'Unable to load the video')
      : tr('模型加载失败', 'Unable to load the model')
    const switchLabel = watching ? tr('交互模型', '3D model') : tr('原版演示', 'Watch video')
    label(variant, switchLabel)
    variant.innerHTML = (watching ? mark : icon('play')) + '<span>' + switchLabel + '</span>'
    video.ariaLabel = tr(...part.name) + tr('演示视频', ' video')
    model.hidden = watching
    film.hidden = !watching
  }

  function setLanguage(value) {
    language = value
    host.lang = value
    tr = choice(value)
    label($('.demo-toggle'), translate(value, 'demos'))
    const isFull = !!document.fullscreenElement
    label(full, translate(value, isFull ? 'exitFull' : 'full'))
    full.innerHTML = icon(isFull ? 'exitFull' : 'full')
    full.hidden = !document.fullscreenEnabled
    $('nav').ariaLabel = tr('工程示例', 'Engineering examples')
    tabs.forEach((tab, i) => (tab.textContent = tr(...parts[i].name)))
    label(rate, tr('播放速度', 'Playback speed'))
    $('.as-copy span').textContent = tr('复制片段链接', 'Copy link')
    label($('.as-copy'), tr('复制当前时刻的链接', 'Copy link at current time'))
    $('.as-movie-file span').textContent = tr('下载视频', 'Download video')
    $('.as-status button').textContent = tr('重试', 'Retry')
    viewer?.setLanguage(value)
    refresh()
  }

  function play() {
    if (!active || !state.video) return
    // If autoplay is blocked, the native play control stays available.
    video.play().catch(() => {})
  }

  function showFilm() {
    const src = './astra/' + state.part.asset
    video.poster = src + '.webp'
    video.src = src + '.mp4'
    video.preload = 'metadata'
    $('.as-movie-file').href = video.src
    $('.as-movie-file').download = state.part.asset + '.mp4'
    if (state.time) video.currentTime = state.time
    else if (!motion.matches && !navigator.connection?.saveData) play()
    host.dataset.renderer = 'video'
  }

  function rendererChanged(name) {
    if (!state.video && !pending && host.dataset.renderer !== 'error') host.dataset.renderer = name
  }

  const models = new Map()
  function load(asset) {
    if (!engine) {
      const ui = makeControls(model)
      engine = import('./viewer.js').then(({ createViewer, factories }) => {
        viewer = createViewer(ui, language, rendererChanged, (options) => {
          Object.assign(state, options)
          save()
        })
        return factories
      })
      engine.catch(() => {
        engine = null
      })
    }
    if (!models.has(asset)) {
      // Fetch the selected mesh while Three.js loads. Reuse in-flight work
      // when a visitor changes tabs and comes back before it finishes.
      const mesh = asset === 'technical-drawing' ? Promise.all([binary('bracket'), binary('edges')]) : null
      const pending = Promise.all([engine, mesh]).then(([factories, data]) => factories[asset](data))
      models.set(asset, pending)
      pending.catch(() => models.delete(asset))
    }
    return models.get(asset)
  }

  async function present() {
    const token = ++version
    viewer?.setActive(false)
    video.pause()
    resumeFilm = false
    pending = false
    $('.as-status').hidden = true
    refresh()
    if (state.video) {
      showFilm()
      return
    }
    if (video.hasAttribute('src')) {
      video.removeAttribute('src')
      video.removeAttribute('poster')
      video.load()
    }
    const { asset } = state.part
    pending = true
    delete host.dataset.renderer
    model.inert = true
    model.dataset.loading = 'true'
    try {
      const next = await load(asset)
      if (version !== token) return
      viewer.show(asset, next, state)
      pending = false
      model.inert = false
      delete model.dataset.loading
      viewer.setActive(active)
      host.dataset.renderer = viewer.renderer
    } catch (error) {
      if (version !== token) return
      console.warn('Astra', error)
      pending = false
      host.dataset.renderer = 'error'
      $('.as-status').hidden = false
    }
  }

  function select(i) {
    if (state.part === parts[i]) return
    state = { part: parts[i], view: 0, layer: -1, video: state.video }
    save()
    present()
  }
  for (const [i, tab] of tabs.entries()) {
    tab.onclick = () => select(i)
    tab.onkeydown = (e) => {
      const n = parts.length
      const next = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key]
      if (next == null) return
      e.preventDefault()
      tabs[next].focus()
      select(next)
    }
  }
  variant.onclick = () => {
    state.video = !state.video
    state.time = 0
    save()
    present()
  }
  $('.as-copy').onclick = async () => {
    const url = new URL(location.href)
    url.hash = viewHash(state, video.currentTime)
    try {
      await navigator.clipboard.writeText(url.href)
      notice(tr('已复制片段链接', 'Video link copied'))
    } catch {
      window.prompt(tr('复制片段链接', 'Copy video link'), url.href)
    }
  }
  rate.onchange = () => (video.defaultPlaybackRate = video.playbackRate = Number(rate.value))
  video.onratechange = () => {
    if (![...rate.options].some((option) => Number(option.value) === video.playbackRate))
      rate.add(new Option(video.playbackRate + '×', video.playbackRate))
    rate.value = String(video.playbackRate)
  }
  video.onerror = () => {
    if (state.video) $('.as-status').hidden = false
  }
  $('.as-status button').onclick = () => {
    if (!state.video) return present()
    $('.as-status').hidden = true
    video.load()
    play()
  }
  film.onkeydown = (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.target !== video) return
    if (e.code === 'KeyK') {
      e.preventDefault()
      if (video.paused) play()
      else video.pause()
    } else if (['ArrowLeft', 'ArrowRight'].includes(e.key) && Number.isFinite(video.duration)) {
      e.preventDefault()
      const dt = (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 5 : 1)
      video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + dt))
    }
  }

  // Opening a shared view in the same tab can change only the fragment.
  // Internal selections use replaceState, which does not fire hashchange.
  window.addEventListener('hashchange', () => {
    if (host.hidden || (location.hash && !location.hash.startsWith('#model='))) return
    state = readView(location.hash)
    if (started) present()
  })
  setLanguage(language)
  return {
    setLanguage,
    setActive(on) {
      if (on === active) return
      active = on
      host.toggleAttribute('data-running', active)
      if (!started && active) {
        started = true
        present()
        return
      }
      if (active) save()
      if (state.video) {
        if (!active) {
          resumeFilm = !video.paused
          video.pause()
        } else if (resumeFilm) play()
      } else viewer?.setActive(active && !pending && host.dataset.renderer !== 'error')
    },
  }
}
