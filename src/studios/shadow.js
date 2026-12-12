import { storage } from '../session.js'
import { isDark } from '../theme.js'
import {
  addNotice,
  button,
  choice,
  closeOnBackdrop,
  demoButton,
  exportImage,
  onCommand,
  within,
} from './common.js'
import { clamp } from './math.js'
import { surface, printSize } from './art-surface.js'
import { exhibits, finishes, validInk } from './silhouette.js'
import { exhibition, inkDrawing } from './exhibition.js'
import './shadow.css'

export function createShadow(host, language) {
  host.className = 'studio shadow'
  const get = within(host)
  let tr = choice(language)
  const saved = storage.get('shadow')
  const state = { item: 0, yaw: -0.064, tilt: 0.035, finish: 0, dark: isDark() }
  let ink = validInk(saved?.ink) ? saved.ink : null
  const length = () => exhibits.length + Number(!!ink)
  if (Number.isInteger(saved?.finish) && finishes[saved.finish]) state.finish = saved.finish
  if (Number.isInteger(saved?.item) && saved.item >= 0 && saved.item < length()) state.item = saved.item
  const save = () => storage.set('shadow', { item: state.item, finish: state.finish, ink })
  host.innerHTML = `<div class="shop-page sh-page">
    <canvas class="sh-world" role="application" tabindex="0"></canvas>
    <header class="sh-head"></header>
    <div class="sh-caption"></div><div class="sh-task"></div>
    <footer class="sh-foot"></footer>
    <dialog class="sh-editor"></dialog>
  </div>`
  const notice = addNotice(host)
  const canvas = get('.sh-world'),
    editor = get('dialog')
  const show = exhibition(canvas, state)
  let dragging = null,
    matched = false,
    score = 0,
    easing = null
  const stage = surface(
    canvas,
    show.renderer,
    (w, h, time, dt, print, reduced) => {
      if (easing && !print) {
        const k = reduced ? 1 : 1 - Math.exp(-dt * 12)
        state.yaw += (easing.yaw - state.yaw) * k
        state.tilt += (easing.tilt - state.tilt) * k
        if (Math.abs(state.yaw - easing.yaw) + Math.abs(state.tilt - easing.tilt) < 0.0015) {
          Object.assign(state, easing)
          easing = null
        }
      }
      const overlap = show.draw(w, h, time)
      if (!print) {
        score = overlap
        if (!dragging && !easing && score >= 0.89 && !matched) {
          matched = true
          easing = { yaw: 0, tilt: 0 }
        }
        progress()
        if (!host.dataset.renderer) host.dataset.renderer = show.renderer ? 'webgl' : 'fallback'
      }
      return !!easing || (!reduced && !!show.renderer && !editor.open)
    },
    { fps: 24, pixels: 3200000 },
  )
  function progress() {
    const n = Math.round(score * 100)
    const label = matched && !easing ? tr('已对齐', 'Aligned') : tr('吻合度', 'Alignment')
    const text = label + ' ' + n + '%'
    const output = get('.sh-score')
    if (output.textContent !== text) {
      output.textContent = text
      host.style.setProperty('--sh-level', n + '%')
    }
    const hint = get('[data-control=hint]')
    if (hint.disabled !== matched) hint.disabled = matched
    const guide = matched
      ? tr('影子已定格。可以保存，或继续转动雕塑。', 'In focus. Save the image or turn the sculpture again.')
      : tr('拖动雕塑，拼合墙上的影子', 'Turn the sculpture to align its shadow')
    const tip = get('.sh-guide')
    if (tip.textContent !== guide) tip.textContent = guide
  }
  function labels() {
    const { item, finish } = state
    get('.sh-index').textContent = String(item + 1).padStart(2, '0') + ' / 0' + length()
    get('.sh-title').textContent =
      exhibits[item]?.[host.lang] || (typeof ink === 'string' ? ink : tr('手绘', 'Sketch'))
    for (const [i, material] of finishes.entries()) {
      const b = get('[data-control="finish-' + i + '"]')
      b.setAttribute('aria-pressed', String(finish === i))
      if (finish === i) get('.sh-material').textContent = material[host.lang]
    }
    progress()
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    const edit = tr('自制雕塑', 'Create sculpture')
    get('.sh-head').innerHTML =
      `<div class="sh-logo"><svg viewBox="0 0 44 41" fill="currentColor" aria-hidden="true"><path d="M2 38 22 2h6L8 38zm11 0L33 2h5L18 38zm10 0L41 6l-1 32Z"/></svg>Shadow${demoButton(lang)}</div>
      <nav>${button('edit', 'edit', edit, edit)}${button('export', 'camera', tr('保存展厅图片', 'Save gallery view'), tr('保存', 'Save'))}</nav>`
    get('.sh-caption').innerHTML = `<div class="sh-index"></div><h1 class="sh-title"></h1>`
    get('.sh-task').innerHTML = `<div class="sh-score"></div><div class="sh-meter"></div>`
    get('.sh-foot').innerHTML =
      `<div class="sh-nav">${button('prev', 'left', tr('上一件', 'Previous'))}${button('next', 'right', tr('下一件', 'Next'))}</div>
      <div class="sh-help"><span class="sh-guide"></span>
      ${button('hint', 'help', tr('提示', 'Hint'), tr('提示', 'Hint'))}
      ${button('shuffle', 'random', tr('打乱角度', 'Shuffle angle'))}</div>
      <div class="sh-materials"><span class="sh-material"></span>
      ${finishes.map((m, i) => button('finish-' + i, '', m[lang])).join('')}</div>`
    canvas.setAttribute(
      'aria-label',
      tr(
        '拖动或按方向键转动雕塑，按住 Shift 微调。空格键提示。',
        'Drag or press arrows to rotate. Shift for fine control. Space for a hint.',
      ),
    )
    labels()
  }
  function change(item, custom = ink) {
    if (!show.select(item, custom)) return false
    state.item = item
    ink = custom
    matched = false
    score = 0
    easing = null
    state.yaw = item === exhibits.length ? -0.085 : 0.32 * Math.cos(item * 3.42)
    state.tilt = item === exhibits.length ? 0.066 : 0.19 * Math.sin(item * 7.3 + 0.6)
    labels()
    save()
    stage.redraw()
    return true
  }
  function move(yaw, tilt) {
    easing = null
    matched = false
    state.yaw = clamp(yaw, -Math.PI, Math.PI)
    state.tilt = clamp(tilt, -1.55, 1.55)
    stage.redraw()
  }
  function hint() {
    if (matched) return
    const horizontal = Math.abs(state.yaw) >= Math.abs(state.tilt)
    const side = horizontal
      ? state.yaw > 0
        ? tr('左', 'left')
        : tr('右', 'right')
      : state.tilt > 0
        ? tr('上', 'up')
        : tr('下', 'down')
    notice(tr('向' + side + '微调，留意影子的边缘', 'Nudge ' + side + ' and watch the edges.'))
    easing = { yaw: state.yaw * 0.42, tilt: state.tilt * 0.42 }
    stage.redraw()
  }
  if (!show.select(state.item, ink)) {
    state.item = 0
    ink = null
    show.select(0)
  }
  canvas.onpointerdown = (e) => {
    if (e.button || dragging) return
    canvas.setPointerCapture(e.pointerId)
    easing = null
    dragging = e
  }
  canvas.onpointermove = (e) => {
    if (dragging?.pointerId !== e.pointerId) return
    const k = (e.shiftKey ? 0.35 : 2.55) / Math.min(canvas.clientWidth, canvas.clientHeight)
    move(state.yaw + (e.clientX - dragging.clientX) * k, state.tilt + (e.clientY - dragging.clientY) * k)
    dragging = e
  }
  canvas.onlostpointercapture = () => {
    dragging = null
    stage.redraw()
  }
  canvas.onkeydown = (e) => {
    const k = ((e.shiftKey ? 0.35 : 2) * Math.PI) / 180
    const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0,
      y = { ArrowUp: -1, ArrowDown: 1 }[e.key] || 0
    if (x || y) move(state.yaw + x * k, state.tilt + y * k)
    else if (e.key === ' ') hint()
    else return
    e.preventDefault()
  }

  closeOnBackdrop(editor)
  editor.onclose = () => stage.redraw()
  function design() {
    const lines = Array.isArray(ink) ? structuredClone(ink) : []
    let writing = !Array.isArray(ink),
      pointer = null
    const pen = tr('手绘轮廓', 'Draw a shape'),
      type = tr('输入一个字', 'Type a character')
    editor.innerHTML = `<header><h2>${tr('自制雕塑', 'Create sculpture')}</h2>
      ${button('close', 'close', tr('关闭', 'Close'))}</header>
      <nav>${button('type', '', type, type)}${button('draw', '', pen, pen)}</nav>
      <input type="text" autocomplete="off" maxlength="12" spellcheck="false" aria-label="${type}" />
      <canvas width="512" height="512" aria-label="${pen}"></canvas>
      <div class="sh-edit-tools">${button('undo', 'undo', tr('撤销一笔', 'Undo stroke'))}
        ${button('clear', '', tr('清空', 'Clear'), tr('清空', 'Clear'))}
        ${button('apply', 'shadow', tr('生成雕塑', 'Make sculpture'), tr('生成雕塑', 'Make sculpture'))}</div>
      <output role="status"></output>`
    const pad = editor.querySelector('canvas'),
      input = editor.querySelector('input')
    const c = pad.getContext('2d')
    const error = editor.querySelector('output')
    input.value = typeof ink === 'string' ? ink : '风'
    function refresh() {
      pad.hidden = writing
      input.hidden = !writing
      get('[data-control=undo]').hidden = writing
      get('[data-control=clear]').hidden = writing
      get('[data-control=undo]').disabled = !lines.length
      get('[data-control=type]').setAttribute('aria-pressed', String(writing))
      get('[data-control=draw]').setAttribute('aria-pressed', String(!writing))
      c.setTransform(2, 0, 0, 2, 0, 0)
      c.clearRect(0, 0, 256, 256)
      c.strokeStyle = '#312822'
      inkDrawing(c, lines)
      error.textContent = ''
    }
    function mark(e) {
      const r = pad.getBoundingClientRect()
      const line = lines.at(-1)
      const x = Math.round(clamp((e.clientX - r.left) / r.width) * 256)
      const y = Math.round(clamp((e.clientY - r.top) / r.height) * 256)
      if (line.length >= 1024 || (line.length && Math.hypot(line.at(-2) - x, line.at(-1) - y) < 1.5)) return
      line.push(x, y)
      refresh()
    }
    pad.onpointerdown = (e) => {
      if (pointer !== null || lines.length >= 96) return
      pad.setPointerCapture(e.pointerId)
      pointer = e.pointerId
      lines.push([])
      mark(e)
    }
    pad.onpointermove = (e) => {
      if (pointer === e.pointerId) mark(e)
    }
    pad.onlostpointercapture = () => {
      pointer = null
    }
    input.onfocus = () => input.select()
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) get('[data-control=apply]').click()
    }
    editor.onclick = (e) => {
      const key = e.target.closest('button')?.dataset.control
      if (!key) return
      if (key === 'close') return editor.close()
      if (key === 'apply') {
        const draft = writing ? input.value.trim() : lines
        if (validInk(draft) && change(exhibits.length, draft)) editor.close()
        else
          error.textContent = writing
            ? tr('请输入一个可见的字', 'Enter a single visible character')
            : tr('先画一笔，再生成雕塑', 'Draw a stroke first')
        return
      }
      if (key === 'undo') lines.pop()
      if (key === 'clear') lines.length = 0
      if (key === 'type' || key === 'draw') writing = key === 'type'
      refresh()
      if (writing) input.focus()
    }
    refresh()
    editor.showModal()
    if (writing) input.focus()
  }
  onCommand(host, async (key, el) => {
    if (el.closest('dialog')) return
    if (key === 'edit') design()
    if (key === 'prev' || key === 'next')
      change((state.item + (key === 'next' ? 1 : -1) + length()) % length())
    if (key === 'shuffle')
      move((Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.8), Math.random() - 0.5)
    if (key === 'hint') hint()
    if (key.startsWith('finish-')) {
      state.finish = +key.slice(-1)
      labels()
      stage.redraw()
      save()
    }
    if (key === 'export') {
      el.disabled = true
      try {
        await exportImage(
          stage.capture(...printSize(canvas.clientWidth / canvas.clientHeight)),
          'Shadow-' + (state.item + 1),
        )
      } catch {
        notice(tr('导出失败，请重试', 'Export failed. Please try again.'))
      } finally {
        el.disabled = false
      }
    }
  })
  setLanguage(language)
  return {
    setLanguage,
    setActive: stage.setActive,
    setTheme(dark) {
      state.dark = dark
      stage.redraw()
    },
  }
}
