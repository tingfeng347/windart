import { storage } from '../session.js'
import { isDark } from '../theme.js'
import { phoneLink } from '../phone-link.js'
import {
  choice,
  demoButton,
  button,
  icon,
  onCommand,
  within,
  exportImage,
  makeCanvas,
  closeOnBackdrop,
  addNotice,
  label,
} from './common.js'
import { landscapeArt, life, palette } from './landscape.js'
import { landscape, places, lineTo, regenerate, sealLetter, unsealLetter, validLetter } from './letter.js'
import { origin, illustrate, flowerName, validFlower } from './flowers.js'
import { validBeat, preset, canHear, grooves } from './beats.js'
import { transport } from './transport.js'
import { seasons, validGarden } from './garden-state.js'
import { clamp, serial, TAU } from './math.js'
import './post.css'

function stamp(c, flower) {
  const g = c.getContext('2d')
  const size = c.width
  g.setTransform(size / 400, 0, 0, size / 400, 0, 0)
  g.clearRect(0, 0, 400, 480)
  g.fillStyle = '#fffcf0'
  g.fillRect(0, 0, 400, 480)
  g.save()
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i <= 480; i += 25) {
    for (const [x, y] of [
      [i, 0],
      [i, 480],
      [0, i],
      [400, i],
    ]) {
      g.beginPath()
      g.arc(x, y, 6.7, 0, TAU)
      g.fill()
    }
  }
  g.restore()
  g.fillStyle = '#e3e4ca'
  g.fillRect(23, 23, 354, 434)
  g.lineWidth = 3
  g.strokeStyle = '#293b2a'
  g.strokeRect(34, 34, 332, 412)
  illustrate(g, flower, 200, 217, 149)
  g.font = '500 27px "Studio Serif",serif'
  g.fillStyle = '#273b31'
  g.fillText(flowerName(flower, 'en'), 51, 411, 228)
  g.textAlign = 'right'
  g.fillText('80', 345, 411)
  g.textAlign = 'left'
}
function cancelMark(c, x, y, k) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.24)
  c.scale(k, k)
  c.strokeStyle = '#804430b8'
  c.fillStyle = '#804430b8'
  for (const r of [64, 71]) {
    c.beginPath()
    c.arc(0, 0, r, 0, TAU)
    c.lineWidth = 2
    c.stroke()
  }
  c.font = 'bold 18px "Studio Mono", monospace'
  c.textAlign = 'center'
  c.fillText('FARAWAY', 0, -18)
  c.fillText('POST', 0, 36)
  c.font = 'bold 12px "Studio Mono",monospace'
  c.fillText('—  AIR  —', 0, 8)
  for (let j = 0; j < 4; j++) {
    c.beginPath()
    c.moveTo(-185, j * 14 - 31)
    for (let i = 0; i <= 120; i++) c.lineTo(-185 + i, j * 14 - 31 + 5 * Math.sin(i / 15))
    c.stroke()
  }
  c.restore()
}
function wrapped(c, text, width) {
  const rows = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const char of paragraph) {
      if (c.measureText(line + char).width > width) {
        rows.push(line)
        line = ''
      }
      line += char
    }
    rows.push(line)
  }
  return rows
}
function viewName(world, lang) {
  return world.garden
    ? (lang === 'zh' ? '借景 · ' : 'Garden · ') + seasons[world.garden.season][lang]
    : places[world.place][lang]
}
function fillPhoto(canvas, photo) {
  const { width, height } = canvas
  const k = Math.max(width / photo.width, height / photo.height)
  const w = k * photo.width,
    h = k * photo.height
  const c = canvas.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h)
}
function frontArt(canvas, world, photo) {
  if (world.garden) {
    if (photo) fillPhoto(canvas, photo)
    return
  }
  landscapeArt(canvas, world)
  life(canvas, world, 0)
}
function backArt(c, letter, lang) {
  const g = c.getContext('2d'),
    { world, flower, message, from, beat } = letter
  const w = c.width,
    h = c.height
  g.fillStyle = '#faf3dc'
  g.fillRect(0, 0, w, h)
  g.save()
  g.scale(w / 1500, h / 900)
  g.strokeStyle = '#80765882'
  g.lineWidth = 1.7
  g.beginPath()
  g.moveTo(946, 85)
  g.lineTo(946, 816)
  g.stroke()
  const s = makeCanvas(400, 480)
  stamp(s, flower)
  g.drawImage(s, 1190, 65, 230, 276)
  cancelMark(g, 1180, 255, 1.24)
  g.fillStyle = '#223f43'
  g.font = 'italic 540 76px "Studio Serif",serif'
  g.fillText('Faraway', 81, 153)
  g.font = '500 22px "Studio Mono",monospace'
  g.fillText('NO. ' + serial(world.seed), 671, 135)
  const family = '"Studio Serif", "Songti SC", serif'
  let size = 44,
    lines = []
  for (; size > 17; size--) {
    g.font = size + 'px ' + family
    lines = wrapped(g, message, 770)
    if (lines.length * size * 1.52 < 465) break
  }
  for (let i = 0; i < lines.length; i++) g.fillText(lines[i], 84, 247 + i * size * 1.52, 770)
  if (from) g.fillText('— ' + from, 87, 794, 763)
  g.font = '500 27px "Studio Mono",monospace'
  g.fillText(viewName(world, lang), 1009, 498, 402)
  g.fillText('POLLEN / ' + serial(flower.seed), 1009, 612, 402)
  g.fillText(beat ? '♫  ' + grooves[beat.kit][lang] : 'PAR AVION', 1009, 727, 402)
  for (let i = 0; i < 3; i++) {
    g.beginPath()
    g.moveTo(1006, 518 + i * 114)
    g.lineTo(1408, 518 + i * 114)
    g.stroke()
  }
  g.restore()
}
function renderPrint(letter, lang, pair, photo) {
  const canvas = makeCanvas(3000, 1800)
  frontArt(canvas, letter.world, photo)
  if (!pair) return canvas
  const back = makeCanvas(3000, 1800)
  backArt(back, letter, lang)
  const both = makeCanvas(3160, 3840)
  const c = both.getContext('2d')
  c.fillStyle = '#e3dac6'
  c.fillRect(0, 0, both.width, both.height)
  c.drawImage(canvas, 80, 80)
  c.drawImage(back, 80, 1960)
  return both
}

export function createPost(host, language, go) {
  host.className = 'studio post'
  const get = within(host)
  const incoming = location.hash.startsWith('#letter=') ? unsealLetter(location.hash.slice(8)) : null
  const draft = storage.get('post.draft')
  const recentFlower = () => {
    const f = storage.get('flowers.last')
    return validFlower(f) ? f : origin()
  }
  const recentBeat = () => {
    const b = storage.get('groove.score')
    return validBeat(b) && canHear(b) ? b : preset()
  }
  const saved = incoming || (validLetter(draft) ? draft : null)
  let preview = !saved
  const letter = saved || {
    world: { ...landscape(), night: isDark() },
    flower: recentFlower(),
    message: '',
    from: '',
    beat: null,
  }
  const stack = []
  let gardenPhoto = null,
    photographed = null,
    developing = null
  let tr = choice(language),
    active = false,
    full = false,
    drawId = 0,
    lifeId = 0,
    time = 0,
    queued = null,
    gesture = null,
    stampIndex = 0
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  host.innerHTML = `<div class="shop-page far-page">
    <canvas class="far-art" tabindex="0" role="application"></canvas>
    <canvas class="far-life" aria-hidden="true"></canvas>
    <header class="far-header"></header>
    <footer class="far-foot"></footer>
    <div class="far-guide"></div>
    <dialog class="far-write"></dialog>
  </div>`
  const notice = addNotice(host)
  const art = get('.far-art'),
    motion = get('.far-life'),
    dialog = get('dialog')
  closeOnBackdrop(dialog)
  const audio = transport(
    () => letter.beat || preset(),
    () => {},
    () => {
      notice(tr('暂时无法播放', 'Audio unavailable'))
      refreshMusic()
    },
  )
  const save = () => {
    preview = false
    if (!incoming) storage.set('post.draft', letter)
  }
  // Load the garden renderer only for a restored draft or a received view.
  // A fresh handoff brings its print directly from the active WebGL canvas.
  async function preparePhoto() {
    const garden = letter.world.garden
    if (!garden || photographed === garden) return true
    if (developing?.garden === garden) return developing.result
    gardenPhoto = photographed = null
    const result = import('./courtyard.js')
      .then(({ gardenPrint }) => {
        if (letter.world.garden !== garden) return false
        gardenPhoto = gardenPrint(garden)
        photographed = garden
        update()
        return true
      })
      .catch(() => {
        notice(tr('窗景读取失败，请重试', 'Could not load the garden. Try again.'))
        return false
      })
      .finally(() => {
        if (developing?.garden === garden) developing = null
      })
    developing = { garden, result }
    return result
  }
  function resize(low = false) {
    if (!active || !art.clientWidth) return
    const { clientWidth: w, clientHeight: h } = art
    const dpr = low
      ? Math.min(1, 1050 / w)
      : Math.min(2, Math.max(1.15, devicePixelRatio), Math.sqrt(4900000 / (w * h)))
    const aw = Math.round(w * dpr),
      ah = Math.round(h * dpr)
    if (art.width !== aw || art.height !== ah) {
      art.width = aw
      art.height = ah
    }
    if (motion.width !== w || motion.height !== h) {
      motion.width = w
      motion.height = h
    }
    if (letter.world.garden) {
      motion.getContext('2d').clearRect(0, 0, w, h)
      if (photographed === letter.world.garden) fillPhoto(art, gardenPhoto)
      else preparePhoto()
      return
    }
    landscapeArt(art, letter.world)
    life(motion, letter.world, reduced.matches ? 0 : time * 0.001, true)
  }
  function update(low = false) {
    if (!active) return
    if (drawId) cancelAnimationFrame(drawId)
    drawId = requestAnimationFrame(() => {
      drawId = 0
      resize(low)
    })
  }
  function animate(now) {
    if (!active || reduced.matches || dialog.open || letter.world.garden) return
    if (now - time > 49) {
      time = now
      life(motion, letter.world, now * 0.001, true)
    }
    lifeId = requestAnimationFrame(animate)
  }
  function run() {
    cancelAnimationFrame(lifeId)
    if (active && !reduced.matches && !dialog.open && !letter.world.garden)
      lifeId = requestAnimationFrame(animate)
  }
  function remember() {
    preview = false
    stack.push(structuredClone(letter.world))
    if (stack.length > 32) stack.shift()
    get('[data-control=undo]').disabled = false
  }
  function refreshMusic() {
    const title = audio.playing ? tr('暂停配乐', 'Pause soundtrack') : tr('试听配乐', 'Play soundtrack')
    for (const el of host.querySelectorAll('[data-control=listen]')) {
      label(el, title)
      el.setAttribute('aria-pressed', String(audio.playing))
      el.innerHTML = icon(audio.playing ? 'pause' : 'music')
    }
    const btn = get('[data-control=attach]')
    if (btn) {
      btn.setAttribute('aria-pressed', String(!!letter.beat))
      btn.innerHTML =
        icon(letter.beat ? 'check' : 'plus') +
        '<span>' +
        (letter.beat ? grooves[letter.beat.kit][host.lang] : tr('加上配乐', 'Attach music')) +
        '</span>'
    }
  }
  function renderUI() {
    const w = letter.world
    const name = viewName(w, host.lang)
    host.classList.toggle('moonlit', !!w.garden || w.night)
    host.classList.toggle('far-garden', !!w.garden)
    const sun = tr('切到白天', 'Daylight'),
      night = tr('切到夜晚', 'Nightfall')
    const lighting = w.garden
      ? button('garden', 'garden', tr('回到借景', 'Open garden'))
      : button('night', w.night ? 'sun' : 'moon', w.night ? sun : night)
    const terrain = w.garden
      ? button('landscape', 'postcard', tr('返回原风景', 'Restore landscape'), tr('原风景', 'Landscape'))
      : button('regenerate', 'random', tr('换一幅', 'New terrain'), tr('换一幅', 'New terrain'))
    get('.far-header').innerHTML =
      `<div class="far-brand"><svg viewBox="0 0 44 36" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="1.4" y="1.4" width="41" height="33" rx="3"/><circle cx="30" cy="11" r="4"/><path d="M2 29 15 13l11 14 6-7 10 10M10 19l3 1 3-2 4 2"/></svg>Faraway${demoButton(host.lang)}</div>
      <nav>${lighting}
      ${button('listen', 'music', tr('试听配乐', 'Play soundtrack'))}
      ${button('download', 'download', tr('保存风景图', 'Save artwork'))}
      ${button('write', 'mail', tr('写明信片', 'Write a postcard'), tr('写明信片', 'Write a postcard'))}</nav>`
    get('.far-foot').innerHTML = `
      <div class="far-location">${button('prev', 'left', tr('上一站', 'Previous stop'))}<div>
      <small>${w.garden ? '04 / 04' : '0' + (w.place + 1) + ' / 03'}</small><h1>${name}</h1></div>${button('next', 'right', tr('下一站', 'Next stop'))}</div>
      <div class="far-edit">${button('undo', 'undo', tr('撤销', 'Undo'))}${terrain}</div>`
    get('[data-control=undo]').disabled = !stack.length
    const guide = w.garden
      ? tr('在借景中调整窗景', 'Reframe this view in the garden')
      : tr(
          '拖动' + (w.night ? '月亮' : '太阳') + '变换光线，横向画一笔重塑山脊',
          'Move the ' + (w.night ? 'moon' : 'sun') + ' for light. Draw a new skyline.',
        )
    get('.far-guide').innerHTML = w.garden
      ? button('garden', 'edit', guide, guide)
      : icon('edit') + '<span>' + guide + '</span>'
    art.tabIndex = w.garden ? -1 : 0
    art.setAttribute('role', w.garden ? 'img' : 'application')
    const keyboard = w.garden ? '' : ' · ' + tr('方向键调整位置', 'Use the arrow keys to change the light')
    art.setAttribute('aria-label', name + ' · ' + guide + keyboard)
    refreshMusic()
  }
  function updateStamp() {
    const name = flowerName(letter.flower, host.lang)
    stamp(get('.far-stamp'), letter.flower)
    get('.stamp-name').textContent = name + ' ↻'
    label(get('[data-control=stamp]'), tr('换一枚邮票', 'Change stamp'))
  }
  function card() {
    dialog.innerHTML = `<header><strong>Faraway</strong><small>POST № ${serial(letter.world.seed)}</small>
      ${button('flip', 'flip', tr('翻面', 'Flip card'), tr('翻面', 'Flip card'))}
      ${button('close', 'close', tr('关闭', 'Close'))}</header>
      <div class="far-faces">
        <div class="far-back">
          <div class="far-note">
            <textarea rows="5" aria-label="${tr('寄语', 'Message')}" maxlength="120" placeholder="${tr('把此刻的风景，寄给……', 'Wish you were here…')}"></textarea>
            <input autocomplete="off" aria-label="${tr('署名', 'Signature')}" maxlength="28" placeholder="${tr('你的署名', 'From')}" />
          </div>
          <div class="far-postage">
            <button data-control="stamp"><canvas width="400" height="480" class="far-stamp"></canvas><small class="stamp-name"></small></button>
            <canvas class="far-cancel" width="372" height="200" aria-hidden="true"></canvas>
            <strong>${viewName(letter.world, host.lang)}</strong>
            <div class="far-sound">${button('listen', 'music', tr('试听配乐', 'Listen'))}${button('attach', 'plus', tr('附上或取消配乐', 'Attach or remove music'))}</div>
          </div>
        </div>
        <canvas class="far-front" width="1500" height="900" hidden></canvas>
      </div>
      <footer>${button('export', 'download', tr('保存双面图', 'Save both sides'), tr('保存双面图', 'Save both sides'))}
        ${button('qr', 'qr', tr('手机扫码收明信片', 'Scan on phone'), tr('手机扫码', 'Scan'))}
        ${button('copy', 'copy', tr('复制作品链接', 'Copy postcard link'), tr('复制作品链接', 'Copy postcard link'))}</footer>
      <output class="far-copied" hidden></output>
      <input readonly hidden class="far-copy" aria-label="${tr('作品链接', 'Link')}" />`
    get('textarea').value = letter.message
    get('.far-note input').value = letter.from
    cancelMark(get('.far-cancel').getContext('2d'), 242, 95, 1.23)
    updateStamp()
    refreshMusic()
    const front = get('.far-front')
    frontArt(front, letter.world, gardenPhoto)
  }
  function flip() {
    const front = get('.far-front'),
      back = get('.far-back')
    const showFront = front.hidden
    front.hidden = !showFront
    back.hidden = showFront
    if (!reduced.matches)
      (showFront ? front : back).animate(
        [
          { transform: 'perspective(950px) rotateY(-72deg)', opacity: 0.35 },
          { transform: 'perspective(950px) rotateY(0)', opacity: 1 },
        ],
        { duration: 330, easing: 'ease-out' },
      )
  }
  async function open() {
    if (letter.world.garden && !(await preparePhoto())) return
    if (!active) return
    preview = false
    card()
    if (!dialog.open) dialog.showModal()
    get('[data-control=flip]').focus({ preventScroll: true })
    run()
  }
  function notification(text) {
    const el = get('.far-copied')
    el.textContent = text
    el.hidden = false
    clearTimeout(queued)
    queued = setTimeout(() => (el.hidden = true), 3000)
  }
  function permalink() {
    const link = new URL(location.href)
    link.search = ''
    link.searchParams.set('demo', 'post')
    link.searchParams.set('lang', host.lang)
    link.hash = 'letter=' + sealLetter(letter)
    return link
  }
  async function copy() {
    const link = permalink()
    try {
      await navigator.clipboard.writeText(link.href)
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(link.hostname)
      notification(
        local
          ? tr('已复制本机链接。跨设备请使用扫码。', 'Local link copied. Use the QR code for another device.')
          : tr('已复制。链接含留言和配乐设置。', 'Copied with your note and sound settings.'),
      )
    } catch {
      const input = get('.far-copy')
      input.value = link.href
      input.hidden = false
      input.focus()
      input.select()
      notification(tr('请复制选中的链接', 'Copy the selected link'))
    }
  }
  const worldUpdate = () => {
    if (!letter.world.garden) gardenPhoto = photographed = null
    save()
    renderUI()
    update()
    run()
  }
  function sunPoint(e) {
    const r = art.getBoundingClientRect()
    return [clamp((e.clientX - r.x) / r.width), clamp((e.clientY - r.y) / r.height)]
  }
  function inSun(a) {
    return (
      Math.hypot(
        (a[0] - letter.world.sun[0]) * art.clientWidth,
        (a[1] - letter.world.sun[1]) * art.clientHeight,
      ) <=
      Math.min(art.clientWidth * 0.151, art.clientHeight * 0.136) + 6
    )
  }
  art.addEventListener('pointerdown', (e) => {
    if (gesture || e.button !== 0 || letter.world.garden) return
    const a = sunPoint(e)
    art.setPointerCapture(e.pointerId)
    gesture = { id: e.pointerId, a, movingSun: inSun(a), changed: false }
  })
  art.addEventListener('pointermove', (e) => {
    if (letter.world.garden) return
    const a = sunPoint(e)
    if (!gesture) {
      art.style.cursor = inSun(a) ? 'grab' : 'crosshair'
      return
    }
    if (gesture.id !== e.pointerId) return
    if (!gesture.changed) {
      if (Math.hypot(a[0] - gesture.a[0], a[1] - gesture.a[1]) < 0.003) return
      remember()
      gesture.changed = true
    }
    const w = letter.world
    if (gesture.movingSun) {
      w.sun = [clamp(a[0], 0.11, 0.89), clamp(a[1], 0.135, 0.592)]
      art.style.cursor = 'grabbing'
    } else lineTo(w.ridge, gesture.a, a)
    gesture.a = a
    update(true)
  })
  art.addEventListener('lostpointercapture', () => {
    if (gesture?.changed) {
      save()
      update()
    }
    gesture = null
    art.style.cursor = 'crosshair'
  })
  art.addEventListener('keydown', (e) => {
    if (!e.key.startsWith('Arrow') || letter.world.garden) return
    e.preventDefault()
    if (!e.repeat) remember()
    const w = letter.world
    w.sun = [
      clamp(w.sun[0] + ({ ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key] || 0), 0.11, 0.89),
      clamp(w.sun[1] + ({ ArrowUp: -0.03, ArrowDown: 0.03 }[e.key] || 0), 0.135, 0.592),
    ]
    save()
    update()
  })
  dialog.addEventListener('input', (e) => {
    if (e.target.matches('textarea')) letter.message = e.target.value
    else if (e.target.matches('.far-note input')) letter.from = e.target.value
    get('.far-copy').hidden = true
    save()
  })
  dialog.addEventListener('close', () => {
    run()
    save()
  })
  onCommand(host, async (key, el) => {
    switch (key) {
      case 'garden':
        go('garden', { garden: letter.world.garden })
        break
      case 'landscape':
        remember()
        delete letter.world.garden
        worldUpdate()
        break
      case 'prev':
      case 'next':
        remember()
        letter.world = {
          ...landscape(
            letter.world.garden
              ? key === 'next'
                ? 0
                : 2
              : (letter.world.place + (key === 'next' ? 1 : 2)) % 3,
          ),
          night: letter.world.night,
        }
        worldUpdate()
        break
      case 'night':
        remember()
        letter.world.night = !letter.world.night
        worldUpdate()
        break
      case 'undo':
        if (stack.length) {
          letter.world = stack.pop()
          worldUpdate()
        }
        break
      case 'regenerate':
        remember()
        letter.world = regenerate(letter.world)
        worldUpdate()
        break
      case 'write':
        open()
        break
      case 'close':
        dialog.close()
        break
      case 'flip':
        flip()
        break
      case 'stamp': {
        const saved = storage.get('flowers.collection', [])
        const choices = [
          recentFlower(),
          ...(Array.isArray(saved) ? saved.filter(validFlower) : []),
          ...Array.from({ length: 5 }, (_, i) => origin(i)),
        ]
        do {
          stampIndex = (stampIndex + 1) % choices.length
        } while (choices[stampIndex].seed === letter.flower.seed)
        letter.flower = choices[stampIndex]
        updateStamp()
        save()
        get('.far-copy').hidden = true
        break
      }
      case 'listen':
        if (audio.playing) audio.stop()
        else {
          if (!letter.beat) {
            letter.beat = recentBeat()
            save()
          }
          audio.play()
        }
        refreshMusic()
        break
      case 'attach':
        audio.stop()
        letter.beat = letter.beat ? null : recentBeat()
        refreshMusic()
        save()
        get('.far-copy').hidden = true
        break
      case 'copy':
        await copy()
        break
      case 'qr':
        phoneLink(host.lang, permalink())
        break
      case 'download':
      case 'export':
        el.disabled = true
        try {
          if (letter.world.garden && !(await preparePhoto())) return
          await exportImage(
            renderPrint(letter, host.lang, key === 'export', gardenPhoto),
            'Faraway-' + serial(letter.world.seed),
          )
        } catch {
          const txt = tr('保存失败，请重试', 'Could not save. Try again.')
          if (dialog.open) notification(txt)
          else notice(txt)
        } finally {
          el.disabled = false
        }
        break
    }
  })
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    renderUI()
    if (dialog.open) card()
  }
  setLanguage(language)
  new ResizeObserver(() => {
    if (art.clientWidth !== motion.width || art.clientHeight !== motion.height) update()
  }).observe(host)
  if (incoming)
    requestAnimationFrame(() => {
      if (active) open()
    })
  else if (location.hash.startsWith('#letter='))
    notice(tr('明信片链接有误，已打开本地画稿', 'Invalid link. Opened your draft.'))
  return {
    setLanguage,
    // Only an untouched panorama follows the room lighting. Editing it,
    // receiving mail or starting a card locks its time of day.
    setTheme(dark) {
      if (!preview || letter.world.night === dark) return
      letter.world.night = dark
      renderUI()
      update()
    },
    setActive(value) {
      active = value
      if (active) {
        update()
        run()
      } else {
        audio.stop()
        refreshMusic()
        cancelAnimationFrame(drawId)
        cancelAnimationFrame(lifeId)
        if (dialog.open && host.hidden) dialog.close()
      }
    },
    accept(data) {
      if (validGarden(data.garden)) {
        remember()
        letter.world = { ...letter.world, garden: data.garden }
        gardenPhoto = data.photo
        photographed = gardenPhoto ? data.garden : null
        worldUpdate()
      }
      if (validFlower(data.flower)) letter.flower = data.flower
      if (validBeat(data.beat) && canHear(data.beat)) letter.beat = data.beat
      save()
      open()
    },
  }
}
