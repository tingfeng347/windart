import { storage } from '../session.js'
import { choice, demoButton, button, download, onCommand, icon, within, addNotice, label } from './common.js'
import { newSeed, clamp } from './math.js'
import { validBeat, grooves, preset, shuffle, canHear, tracks, isOn, waveFile, audible } from './beats.js'
import { transport } from './transport.js'
import { cellAt, vinyl, needle } from './record.js'
import './groove.css'

const two = (x) => String(x).padStart(2, '0')
export function createGroove(host, language, go) {
  const saved = storage.get('groove.score')
  let beat = validBeat(saved) ? saved : preset()
  let active = false,
    step = 0,
    fraction = 0,
    hover = null,
    drag = null,
    adjusting = false
  let tr = choice(language)
  const history = []
  const get = within(host)
  host.className = 'studio groove'
  host.innerHTML = `<div class="shop-page deck">
    <section class="turntable">
      <header class="gr-logo"></header>
      <div class="platter">
        <canvas class="gr-record" tabindex="0" role="application"></canvas>
        <canvas class="gr-needle" aria-hidden="true"></canvas>
        <button data-control="hub"></button>
      </div>
      <div class="gr-tip"></div>
      <div class="gr-readout" aria-live="polite"></div>
    </section>
    <section class="gr-mixer">
      <header class="gr-top"></header>
      <div class="gr-presets"></div>
      <div class="gr-panel">
        <div class="gr-lcd"><div><small>BPM</small><output class="gr-tempo"></output></div>
          <canvas width="570" height="150" aria-hidden="true"></canvas>
          <div><small>STEP</small><output class="gr-step"></output></div>
        </div>
        <div class="gr-faders"></div>
      </div>
      <div class="gr-channels"></div>
      <footer class="gr-transport"></footer>
    </section>
  </div>`
  const message = addNotice(host)
  const record = get('.gr-record'),
    sweep = get('.gr-needle')
  const meter = get('.gr-lcd canvas'),
    m = meter.getContext('2d')
  const clock = transport(
    () => beat,
    showStep,
    () => {
      message(tr('浏览器未能启动声音', 'Audio could not start'))
      buttons()
    },
  )
  function analyser(levels) {
    const w = meter.width,
      h = meter.height
    m.clearRect(0, 0, w, h)
    const n = 32
    for (let i = 0; i < n; i++) {
      const x = (i * w) / n + 1
      const bin = Math.floor(1 + Math.pow(i / n, 1.9) * 82)
      const v = levels ? levels[bin] / 255 : 0
      const high = levels
        ? Math.round(v * 14)
        : tracks.reduce((sum, _, j) => sum + (audible(beat, j, i >> 1) ? (j < 2 ? 2.65 : 1.85) : 0), 0) *
          (i % 2 ? 0.75 : 1)
      for (let y = 0; y < 14; y++) {
        m.fillStyle = y < high ? (y > 11 ? '#ff6235' : y > 8 ? '#fec264' : '#dffd97') : '#343932'
        m.fillRect(x, h - 10.4 * y - 11, w / n - 4, 7)
      }
    }
  }
  function showStep(beatIndex, progress, levels) {
    step = beatIndex
    fraction = progress
    if (!active) return
    const start = step % 16
    get('.gr-step').textContent = two(start + 1)
    needle(sweep, beat, step, fraction, hover, clock.playing)
    analyser(levels)
    for (const [i, el] of host.querySelectorAll('.gr-channels button').entries())
      el.classList.toggle('sounding', Boolean(levels) && audible(beat, i, start) && fraction < 0.65)
  }
  function store() {
    storage.set('groove.score', beat)
  }
  function snapshot() {
    history.push({ ...beat, lanes: [...beat.lanes] })
    if (history.length > 64) history.shift()
    get('[data-control=undo]').disabled = false
  }
  let recordWidth = 0
  function draw() {
    if (!active || !record.clientWidth) return
    recordWidth = record.clientWidth
    vinyl(record, beat)
    showStep(step, fraction, null)
  }
  function buttons() {
    const playing = clock.playing
    const playLabel = playing ? tr('暂停', 'Pause') : tr('播放', 'Play')
    const start = get('[data-control=play]')
    if (!start) return
    start.innerHTML = icon(playing ? 'pause' : 'play') + '<span>' + playLabel + '</span>'
    label(start, playLabel)
    label(get('[data-control=hub]'), playLabel)
    start.classList.toggle('gr-on', playing)
    get('[data-control=undo]').disabled = !history.length
    get('[data-control=wave]').disabled = !canHear(beat)
  }
  function channels() {
    get('.gr-channels').innerHTML = tracks
      .map(({ ink, zh, en }, i) => {
        const off = Boolean(beat.muted & (1 << i))
        const title = tr(zh, en)
        return `<button data-control="mute-${i}" aria-label="${off ? tr('开启 ', 'Enable ') : tr('静音 ', 'Mute ')}${title}" title="${off ? tr('开启 ', 'Enable ') : tr('静音 ', 'Mute ')}${title}" style="--led:${ink}" aria-pressed="${!off}"><i></i><span>${title}</span><div>${Array.from({ length: 16 }, (_, k) => '<b' + (isOn(beat, i, k) ? ' class="hit"' : '') + '></b>').join('')}</div></button>`
      })
      .join('')
  }
  function display() {
    get('.gr-tempo').textContent = beat.bpm
    get('[data-slider=bpm]').value = beat.bpm
    get('[data-slider=swing]').value = beat.swing
    get('.gr-swing').textContent = beat.swing + '%'
    get('.gr-presets h1').textContent = grooves[beat.kit][host.lang]
    get('.gr-presets small').textContent =
      tr('唱片', 'CUT') + ' ' + two(beat.kit + 1) + ' / ' + two(grooves.length)
    channels()
    buttons()
    draw()
  }
  function info() {
    get('.gr-readout').textContent = hover
      ? tracks[hover.track][host.lang] + '  /  ' + two(hover.step + 1)
      : 'S–16    •    5 TRK'
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    get('.gr-logo').innerHTML =
      `<svg aria-hidden="true" viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-width="3.2">${[4, 9, 14, 19].map((r) => `<circle cx="21" cy="21" r="${r}"/>`).join('')}</svg><strong>Groove</strong>${demoButton(lang)}`
    get('.gr-tip').textContent = tr(
      '点击或划过音轨写入节拍',
      'Tap or drag across the grooves to write a beat',
    )
    record.setAttribute(
      'aria-label',
      tr(
        '环形编曲。方向键移动，回车写入节拍，空格播放',
        'Ring sequencer. Arrows to navigate, Enter to toggle a note, Space to play.',
      ),
    )
    info()
    get('.gr-top').innerHTML =
      `<strong>${tr('环形唱机', 'SEQUENCER')}</strong>${button('mail', 'postcard', tr('配到明信片', 'Make a postcard'), tr('做配乐', 'Postcard'))}${button('wave', 'download', tr('导出 WAV', 'Export WAV'), 'WAV')}`
    get('.gr-presets').innerHTML =
      `<div><small></small><h1 aria-live="polite"></h1></div><div>${button('prev', 'left', tr('上一张唱片', 'Previous cut'))}${button('next', 'right', tr('下一张唱片', 'Next cut'))}</div>`
    get('.gr-faders').innerHTML =
      `<label><span>${tr('速度', 'Tempo')}</span><input type="range" data-slider="bpm" min="60" max="160" value="${beat.bpm}"></label>
      <label><span>${tr('摇摆', 'Swing')} <output class="gr-swing"></output></span><input type="range" data-slider="swing" min="0" max="48" value="${beat.swing}"></label>`
    get('.gr-transport').innerHTML =
      button('play', 'play', tr('播放', 'Play')) +
      button('restart', 'back', tr('回到开头', 'Rewind')) +
      button('shuffle', 'random', tr('即兴变奏', 'Improvise')) +
      button('undo', 'undo', tr('撤销', 'Undo')) +
      button('clear', 'close', tr('清空节拍', 'Clear pattern'))
    display()
  }
  function apply(next) {
    beat = next
    store()
    display()
  }
  function play() {
    if (clock.playing) clock.stop()
    else if (canHear(beat)) clock.play()
    else message(tr('点亮音符，或开启一条音轨', 'Light a note or unmute a track'))
    buttons()
  }
  onCommand(host, (key) => {
    if (key.startsWith('mute-')) {
      const i = +key.slice(5)
      snapshot()
      beat.muted ^= 1 << i
      store()
      channels()
      buttons()
      draw()
      return
    }
    switch (key) {
      case 'hub':
      case 'play':
        play()
        break
      case 'restart':
        clock.stop(true)
        buttons()
        break
      case 'prev':
      case 'next': {
        snapshot()
        const isPlaying = clock.playing
        clock.stop(true)
        apply(preset((beat.kit + grooves.length + (key === 'next' ? 1 : -1)) % grooves.length))
        if (isPlaying) play()
        break
      }
      case 'shuffle':
        snapshot()
        apply(shuffle(beat, newSeed()))
        break
      case 'clear':
        snapshot()
        clock.stop(true)
        apply({ ...beat, lanes: tracks.map(() => 0), muted: 0 })
        break
      case 'undo':
        if (history.length) apply(history.pop())
        break
      case 'wave':
        download(
          new Blob([waveFile(beat)], { type: 'audio/wav' }),
          'Groove-' + two(beat.kit + 1) + '-' + beat.bpm + 'bpm.wav',
        )
        break
      case 'mail':
        if (canHear(beat)) go('post', { beat: { ...beat, lanes: [...beat.lanes] } })
        else message(tr('先给唱片加点声音', 'Add a few notes first'))
        break
    }
  })
  function point(e) {
    const rect = record.getBoundingClientRect()
    return cellAt((e.clientX - rect.left) / rect.width - 0.5, (e.clientY - rect.top) / rect.height - 0.5)
  }
  function previewCell(c) {
    hover = c
    info()
    if (!clock.playing) needle(sweep, beat, step, 0, hover, false)
  }
  function paint(c, add) {
    const { track, step: s } = c
    if (isOn(beat, track, s) === add) return
    beat.lanes[track] ^= 1 << s
    if (add) {
      beat.muted &= ~(1 << track)
      clock.preview(track, s)
    }
    store()
    channels()
    buttons()
    draw()
  }
  record.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    const c = point(e)
    if (!c) return
    record.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, add: !isOn(beat, c.track, c.step) }
    snapshot()
    paint(c, drag.add)
    previewCell(c)
  })
  record.addEventListener('pointermove', (e) => {
    const c = point(e)
    if (c && drag?.id === e.pointerId) paint(c, drag.add)
    if (hover?.track !== c?.track || hover?.step !== c?.step) previewCell(c)
  })
  record.addEventListener('lostpointercapture', () => {
    drag = null
    previewCell(null)
  })
  record.addEventListener('pointerleave', () => previewCell(null))
  record.addEventListener('blur', () => previewCell(null))
  record.addEventListener('keydown', (e) => {
    const c = hover || { track: 0, step: 0 }
    let { track, step: s } = c
    if (e.key === 'ArrowRight') s = (s + 1) % 16
    else if (e.key === 'ArrowLeft') s = (s + 15) % 16
    else if (e.key === 'ArrowUp') track = clamp(track - 1, 0, 4)
    else if (e.key === 'ArrowDown') track = clamp(track + 1, 0, 4)
    else if (e.key === 'Enter') {
      snapshot()
      paint(c, !isOn(beat, track, s))
    } else return
    e.preventDefault()
    previewCell({ track, step: s })
  })
  window.addEventListener('keydown', (e) => {
    if (!active || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Space' && !e.target.matches('button:focus-visible')) {
      e.preventDefault()
      if (!e.repeat) play()
    }
  })
  host.addEventListener('input', (e) => {
    const type = e.target.dataset.slider
    if (!['bpm', 'swing'].includes(type)) return
    if (!adjusting) snapshot()
    adjusting = true
    beat[type] = e.target.valueAsNumber
    get('.gr-tempo').textContent = beat.bpm
    get('.gr-swing').textContent = beat.swing + '%'
    store()
  })
  host.addEventListener('change', () => (adjusting = false))
  setLanguage(language)
  new ResizeObserver(() => {
    if (record.clientWidth !== recordWidth) draw()
  }).observe(record)
  document.fonts.ready.then(draw)
  return {
    setLanguage,
    setActive(on) {
      active = on
      if (on) display()
      else {
        clock.stop()
        drag = null
        hover = null
      }
    },
  }
}
