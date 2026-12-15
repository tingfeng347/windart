import {
  choice,
  demoButton,
  icon,
  button,
  within,
  label,
  makeCanvas,
  exportImage,
  addNotice,
  onCommand,
  closeOnBackdrop,
} from './common.js'
import { clamp, mix, smooth } from './math.js'
import { initialPrint, validPrint, inks, maxYaw, poems } from './folds.js'
import { drawFace, showFold, drawSheet } from './poster.js'
import { storage } from '../session.js'
import './press.css'

const emblem = `<svg class="fp-logo" viewBox="0 0 52 44" aria-hidden="true"><path fill="currentColor" d="M0 10 13 0v34L0 44zm26 0L39 0v34L26 44z"/><path fill="#ff5435" d="m13 0 13 10v34L13 34zm26 0 13 10v34L39 34z"/></svg>`
export function createPress(host, language) {
  host.className = 'studio press'
  host.innerHTML = `<div class="shop-page fp-room">
    <header class="fp-title"></header>
    <div class="fp-stage">
      <div class="fp-surface"><canvas></canvas></div>
      <div class="fp-slider"></div>
    </div>
    <aside class="fp-desk"></aside>
    <dialog class="fp-dialog"><header></header><div class="fp-plan"></div><p></p><footer></footer></dialog>
  </div>`
  let tr = choice(language)
  const get = within(host),
    canvas = get('.fp-surface canvas'),
    dialog = get('dialog'),
    notice = addNotice(host)
  const faces = [makeCanvas(1664), makeCanvas(1664)]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const stored = storage.get('press')
  let data = validPrint(stored) ? stored : initialPrint(language)
  let active = false,
    auto = !reduced.matches,
    turn = -0.82,
    direction = 1,
    frame = 0,
    last = 0,
    hold = 1.65,
    tween = null
  let artworkReady = false,
    request = 0,
    drag = null
  const save = () => storage.set('press', data)
  function refresh() {
    drawFace(faces[0], data, 0)
    drawFace(faces[1], data, 1)
    artworkReady = true
  }
  function paint() {
    if (!active || !canvas.width) return
    if (!artworkReady) refresh()
    showFold(canvas, faces, data.ridges, turn)
    const angle = Math.round(turn * maxYaw)
    get('.fp-angle').textContent = (angle > 0 ? '+' : '') + angle + '°'
    get('[type=range]').value = Math.round(turn * 100)
    get('[type=range]').setAttribute('aria-valuetext', angle + '°')
    for (const [i, el] of [...host.querySelectorAll('.fp-side')].entries())
      el.setAttribute('aria-pressed', String(i === 0 ? turn < -0.05 : turn > 0.05))
  }
  function resize(onlyIfChanged = false) {
    if (!active || !canvas.clientWidth || !canvas.clientHeight) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const ratio = Math.min(Math.max(1.3, devicePixelRatio || 1), 2.5, Math.sqrt(3300000 / (w * h)))
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    } else if (onlyIfChanged) return
    paint()
  }
  function tick(now) {
    frame = 0
    if (!active || dialog.open) return
    const dt = last ? Math.min((now - last) / 1000, 0.073) : 0
    last = now
    if (tween) {
      tween.t += dt / 0.57
      turn = mix(tween.a, tween.b, smooth(tween.t))
      if (tween.t >= 1) tween = null
      paint()
    } else if (auto) {
      if (hold > 0) hold -= dt
      else {
        turn = clamp(turn + dt * direction * 0.86, -0.945, 0.945)
        if (Math.abs(turn) >= 0.944) {
          direction = -Math.sign(turn)
          hold = 1.5
        }
        paint()
      }
    }
    schedule()
  }
  function schedule() {
    if (!frame && active && !dialog.open && (auto || tween)) frame = requestAnimationFrame(tick)
  }
  function transport() {
    const play = get('[data-control=play]')
    play.innerHTML = icon(auto ? 'pause' : 'play')
    label(play, auto ? tr('暂停转动', 'Pause rotation') : tr('自动转动', 'Animate folds'))
  }
  function stop() {
    auto = false
    tween = null
    last = 0
    cancelAnimationFrame(frame)
    frame = 0
    transport()
  }
  function reveal(side) {
    stop()
    const target = side ? 1 : -1
    if (reduced.matches) {
      turn = target
      paint()
    } else {
      tween = { a: turn, b: target, t: 0 }
      schedule()
    }
  }
  function update() {
    get('.fp-qty output').textContent = data.ridges
    get('[data-control=minus]').disabled = data.ridges <= 5
    get('[data-control=plus]').disabled = data.ridges >= 16
    for (const [i, el] of [...host.querySelectorAll('.fp-color')].entries())
      el.setAttribute('aria-pressed', String(i === data.ink))
    const current = inks[data.ink]
    for (let i = 0; i < 2; i++) {
      const input = get('[data-word="' + i + '"]')
      if (input.value !== data.words[i]) input.value = data.words[i]
      const base = get('.fp-word-' + i)
      const [a, b] = current[i === 0 ? 'a' : 'b']
      base.style.setProperty('--paper', a)
      base.style.setProperty('--face', b)
    }
    transport()
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    if (!data.custom) data = { ...data, words: poems[data.id][lang].slice() }
    get('.fp-title').innerHTML = `
      <div class="fp-id">${emblem}<h1>Fold Type</h1>${demoButton(lang)}</div>
      <div class="fp-mode"><i></i>${tr('双面活字印刷室', 'AGAMOGRAPH STUDIO')}</div>
      <div class="fp-outputs">${button('export', 'camera', tr('保存当前视角 PNG', 'Save current view'), tr('存图', 'Save PNG'))}
      ${button('sheet', 'fold', tr('查看折纸纸样', 'View folding sheet'), tr('折纸纸样', 'Print sheet'))}</div>`
    get('.fp-desk').innerHTML = `
      <div class="fp-head"><h2>${tr('两句话，一张纸', 'Two sides. One print.')}</h2>
      ${button('shuffle', 'random', tr('换一组字画', 'New artwork'))}</div>
      <div class="fp-words">
        ${['A', 'B']
          .map(
            (t, i) => `<div class="fp-word fp-word-${i}">
        <button type="button" class="fp-side" data-control="side-${i}" aria-label="${tr('转到', 'View ') + t + tr(' 面', ' side')}">${t}</button>
        <input type="text" data-word="${i}" maxlength="24" spellcheck="false" aria-label="${tr('画面', 'Side ') + t + tr(' 文字', ' text')}" placeholder="${t}">
        ${button('to-' + i, 'edit', tr('编辑', 'Edit ') + t)}</div>`,
          )
          .join('')}
      </div>
      <div class="fp-colors"><h3>${tr('套色', 'Ink pairs')}</h3>
      <div>${inks.map((m, i) => `<button type="button" class="fp-color" aria-label="${m.name[lang === 'zh' ? 0 : 1]}" title="${m.name[lang === 'zh' ? 0 : 1]}" style="--a:${m.a[0]};--b:${m.b[0]}" data-control="color-${i}"></button>`).join('')}</div></div>
      <div class="fp-qty"><h3>${tr('折峰数', 'Pleats')}</h3>
        <div>${button('minus', 'minus', tr('少一折', 'Fewer pleats'))}<output></output>${button('plus', 'plus', tr('多一折', 'More pleats'))}</div>
      </div>
      <div class="fp-captions">${icon('flip')}<span>${tr('横向拖动画面，或点 A、B 看另一面。', 'Drag the paper sideways or tap A and B to see each side.')}</span></div>`
    get('.fp-slider').innerHTML = `
      ${button('play', 'play', '')}
      <span>A</span>
      <input aria-label="${tr('折纸角度', 'Viewing angle')}" type="range" min="-100" max="100" step="1">
      <span>B</span><output class="fp-angle"></output>`
    get('.fp-dialog header').innerHTML =
      '<h2>' + tr('折纸纸样', 'Folding sheet') + '</h2>' + button('close', 'close', tr('关闭', 'Close'))
    get('.fp-dialog p').textContent = tr(
      '横向打印，彩面朝上。实线向外折，虚线向内折，折好后展开成锯齿形，从左右两侧看。',
      'Print in landscape with the artwork face up. Fold solid marks towards you and dashed marks away. Open to a zigzag and look from each side.',
    )
    get('.fp-dialog footer').innerHTML =
      button('flat', 'download', tr('下载纸样', 'Save sheet'), tr('下载 PNG', 'Save PNG')) +
      button('print', 'fold', tr('打印纸样', 'Print sheet'), tr('打印', 'Print'))
    artworkReady = false
    update()
    resize()
  }
  function makePlan() {
    if (!artworkReady) refresh()
    const sheet = makeCanvas(3360, 2376)
    sheet.className = 'fp-print'
    drawSheet(sheet, faces, data.ridges, host.lang)
    get('.fp-plan').replaceChildren(sheet)
    return sheet
  }
  function sendToPrinter() {
    const img = get('.fp-plan canvas')
    const page = makeCanvas(img.width, img.height)
    page.className = 'fp-print-only'
    page.getContext('2d').drawImage(img, 0, 0)
    document.body.append(page)
    document.body.classList.add('fp-printing')
    const reset = () => {
      page.remove()
      document.body.classList.remove('fp-printing')
      window.removeEventListener('afterprint', reset)
    }
    window.addEventListener('afterprint', reset)
    try {
      window.print()
    } catch {
      reset()
      notice(tr('请下载纸样后打印', 'Save the sheet to print it'))
    }
  }
  function png(image, name) {
    exportImage(image, name).catch(() => notice(tr('导出失败', 'Export failed')))
  }
  closeOnBackdrop(dialog)
  dialog.addEventListener('close', () => {
    get('.fp-plan').replaceChildren()
    last = 0
    schedule()
  })
  host.addEventListener('focusin', (e) => {
    if (e.target.hasAttribute('data-word')) reveal(+e.target.dataset.word)
  })
  host.addEventListener('input', (e) => {
    const input = e.target
    if (input.type === 'range') {
      stop()
      turn = input.valueAsNumber / 100
      paint()
    } else if (input.hasAttribute('data-word')) {
      const i = +input.dataset.word
      data.custom = true
      data.words[i] = input.value
      save()
      cancelAnimationFrame(request)
      request = requestAnimationFrame(() => {
        artworkReady = false
        paint()
      })
    }
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    stop()
    drag = { id: e.pointerId, x: e.clientX, start: turn }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    turn = clamp(
      drag.start + ((e.clientX - drag.x) * 3.22) / Math.min(canvas.clientWidth, canvas.clientHeight * 1.24),
      -1,
      1,
    )
    paint()
  })
  canvas.addEventListener('lostpointercapture', () => (drag = null))
  onCommand(host, (command) => {
    const [key, num] = command.split('-'),
      id = Number(num)
    if (key === 'play') {
      if (auto) stop()
      else {
        auto = true
        tween = null
        direction = turn > 0 ? -1 : 1
        hold = 0
        last = 0
        transport()
        schedule()
      }
      return
    }
    if (key === 'side') {
      reveal(id)
      return
    }
    if (key === 'to') {
      const field = get('[data-word="' + id + '"]')
      field.focus()
      field.select()
      return
    }
    if (key === 'sheet') {
      makePlan()
      dialog.showModal()
      return
    }
    if (key === 'flat') {
      png(get('.fp-plan canvas'), 'Fold-Type-' + data.ridges + '-sheet')
      return
    }
    if (key === 'print') {
      sendToPrinter()
      return
    }
    if (key === 'close') {
      dialog.close()
      return
    }
    if (key === 'export') {
      const picture = makeCanvas(2628, 2286),
        front = makeCanvas(2628, 2286)
      const c = picture.getContext('2d')
      c.fillStyle = '#e8e6e0'
      c.fillRect(0, 0, picture.width, picture.height)
      showFold(front, faces, data.ridges, turn)
      c.drawImage(front, 0, 0)
      png(picture, 'Fold-Type-art')
      return
    }
    if (key === 'shuffle')
      data = { ...initialPrint(host.lang, (data.id + 1) % poems.length), ridges: data.ridges }
    if (key === 'color') data.ink = id
    if (key === 'plus' || key === 'minus') data.ridges = clamp(data.ridges + (key === 'plus' ? 1 : -1), 5, 16)
    artworkReady = false
    update()
    save()
    paint()
  })
  setLanguage(language)
  Promise.all([
    document.fonts.load('900 340px "Studio Sans"'),
    document.fonts.load('500 20px "Studio Mono"'),
  ]).then(() => {
    artworkReady = false
    paint()
  })
  new ResizeObserver(() => resize(true)).observe(get('.fp-surface'))
  return {
    setLanguage,
    setActive(on) {
      active = on
      last = 0
      if (!on) {
        cancelAnimationFrame(frame)
        frame = 0
        drag = null
        if (dialog.open && host.hidden) dialog.close()
      } else {
        resize()
        schedule()
      }
    },
  }
}
