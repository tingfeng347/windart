import { storage } from '../session.js'
import { icon } from '../icons.js'
import { clamp, demoButton, createSheet } from './sheet.js'
import { systems, finishes, initial, range, elevation, price, validConfig, bays } from './shelves.js'
import './bay.css'

const money = (v) => '$' + v.toLocaleString('en-US')
const amount = ({ w, h, d }) => w + ' × ' + h + ' × ' + d + ' cm'
const number = (i) => String(i + 1).padStart(2, '0')
const cameraHome = { yaw: -0.39, pitch: 0.018, zoom: 1, front: false }
const pen = {
  save: '<path d="M5 3h14v18l-7-5-7 5z"/>',
  bag: '<path d="M5 7h14l2 14H3zm4 2V5a3 3 0 0 1 6 0v4"/>',
  options:
    '<path d="M3 7h6m4 0h8M3 17h11m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
}
const mark = (id) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  pen[id] +
  '</svg>'
const list = (key) => {
  const values = storage.get('bay.' + key, [])
  return Array.isArray(values) ? values.filter(validConfig).slice(0, 50) : []
}
const btn = (action, label, title = '', disabled = false, css = '') =>
  '<button class="' +
  css +
  '" data-shop="' +
  action +
  '"' +
  (title ? ' title="' + title + '" aria-label="' + title + '"' : '') +
  (disabled ? ' disabled' : '') +
  '>' +
  label +
  '</button>'
const same = (a, b) => ['id', 'n', 'w', 'h', 'd', 'c'].every((k) => a[k] === b[k])
function pointerControls(canvas, view, redraw, click, zoom) {
  const pointers = new Map()
  let updated = false,
    distance = 0
  const span = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(b.x - a.x, b.y - a.y)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    updated = pointers.size > 1
    if (updated) distance = span()
  })
  canvas.addEventListener('pointermove', (e) => {
    const pos = pointers.get(e.pointerId)
    if (!pos) return
    const dx = e.clientX - pos.x,
      dy = e.clientY - pos.y
    if (!updated && Math.hypot(dx, dy) < 3) return
    updated = true
    pos.x = e.clientX
    pos.y = e.clientY
    if (pointers.size > 1) {
      const next = span()
      if (distance > 1) zoom(next / distance)
      distance = next
      return
    }
    if (view.front) {
      view.yaw = view.pitch = 0
      view.front = false
    }
    view.yaw -= dx * 0.008
    view.pitch = clamp(view.pitch + dy * 0.006, -0.03, 1.05)
    redraw()
  })
  canvas.addEventListener('pointerup', (e) => {
    pointers.delete(e.pointerId)
    if (!updated) {
      const rect = canvas.getBoundingClientRect()
      click(e.clientX - rect.x, e.clientY - rect.y)
    }
  })
  canvas.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId))
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return
      e.preventDefault()
      zoom(Math.exp(-0.0016 * e.deltaY))
    },
    { passive: false },
  )
}
export function createBay(host, language) {
  let lang = language
  const tr = (cn, en) => (lang === 'zh' ? cn : en)
  const system = ({ id }) => tr('组合 ', 'System ') + number(id)
  const c = initial(0)
  const view = { ...cameraHome, decor: true, open: false, lit: true, guides: true }
  const saved = list('saved'),
    bag = list('bag')
  let renderer,
    drawerName = '',
    options = false,
    editing = -1,
    failed = false
  const get = (s) => host.querySelector(s)
  host.className = 'bay'
  const page = document.createElement('div')
  page.className = 'shop-page'
  page.innerHTML = `
    <header class="bay-nav"></header>
    <div class="bay-body">
      <div class="bay-scene">
        <div class="bay-elevation"></div>
        <canvas class="bay-model" tabindex="0" hidden></canvas>
        <div class="bay-measure bay-height" aria-hidden="true"></div>
        <div class="bay-measure bay-width" aria-hidden="true"></div>
        <button class="bay-add" data-shop="addBay"></button>
        <div class="bay-tool"></div>
        <div class="bay-options" hidden></div>
      </div>
      <div class="bay-form"></div>
    </div>`
  host.append(page)
  const drawer = createSheet(host, page, () => (drawerName = ''))
  const canvas = get('.bay-model')
  const flat = get('.bay-elevation')
  const scene = get('.bay-scene')
  const col = get('.bay-add')
  const guideW = get('.bay-width'),
    guideH = get('.bay-height')
  const persist = () => {
    storage.set('bay.bag', bag)
    storage.set('bay.saved', saved)
  }
  function bounds({ top, left, right, corner, back, W, H }) {
    const small = W < 520 || H < 400
    const lineX = Math.min(left[0], back[0]) - (small ? 21 : 39)
    const lineY = Math.max(left[1], right[1]) + (small ? 16 : 22)
    const fit = view.front || (Math.abs(view.yaw) < 0.74 && view.pitch < 0.37)
    const show = fit && view.guides && view.zoom < 1.13
    guideW.hidden = !show || lineY > H - (small ? 52 : 53 + H * 0.03) || right[0] - left[0] < 61
    guideH.hidden = !show || lineX < 12 || left[1] - top[1] < 62
    Object.assign(guideH.style, { top: top[1] + 'px', left: lineX + 'px', height: left[1] - top[1] + 'px' })
    Object.assign(guideW.style, { top: lineY + 'px', left: left[0] + 'px', width: right[0] - left[0] + 'px' })
    col.hidden = c.n >= 5 || !fit || W - right[0] < 37 || view.zoom > 1.15
    Object.assign(col.style, {
      top: corner[1] + 'px',
      left: right[0] + 5 + 'px',
      width: Math.min(small ? 42 : 76, W - right[0] - 12) + 'px',
      height: Math.max(38, right[1] - corner[1]) + 'px',
    })
  }
  let flatWidth, flatHeight
  function drawFallback() {
    const W = scene.clientWidth,
      H = scene.clientHeight
    if (W < 1 || H < 1) return
    flatWidth = W
    flatHeight = H
    const scale = Math.min((W * 0.73) / c.w, (H - (H < 395 ? 75 : 120)) / c.h) * view.zoom
    const w = scale * c.w,
      h = scale * c.h,
      x = (W - w) / 2,
      y = (H - h) / 2 - 11
    Object.assign(flat.style, { width: w + 'px', height: h + 'px', top: y + 'px', left: x + 'px' })
    flat.innerHTML = elevation(c, view)
    bounds({
      top: [x, y],
      left: [x, y + h],
      back: [x, y + h],
      right: [x + w, y + h],
      corner: [x + w, y + h - bays(c).at(-1).height * scale],
      W,
      H,
    })
  }
  function redraw(rebuild = false) {
    if (renderer) renderer.update(c, view, rebuild)
    else drawFallback()
    for (const el of page.querySelectorAll('[data-shop="front"],[data-shop="three"]')) {
      const active = el.dataset.shop === 'front' ? view.front : !view.front
      el.setAttribute('aria-pressed', String(active))
    }
    const reset = get('[data-shop="reset"]')
    if (reset) reset.hidden = Object.keys(cameraHome).every((key) => view[key] === cameraHome[key])
  }
  function optionList() {
    const menu = get('.bay-options')
    menu.hidden = !options
    const hasLamp = c.id === 0 && c.n >= 3
    const hasDoor = bays(c).some((b) => b.door)
    menu.innerHTML = [
      ['guides', tr('尺寸标注', 'Dimensions'), true],
      ['decor', tr('展示摆件', 'Accessories'), true],
      ['open', tr('打开柜门', 'Open doors'), hasDoor],
      ['lit', tr('点亮台灯', 'Lamp on'), hasLamp && view.decor && !!renderer],
    ]
      .filter(([, , allowed]) => allowed)
      .map(([key, label]) => btn(key, label + '<span>' + (view[key] ? '✓' : '') + '</span>'))
      .join('')
  }
  function toggle(key) {
    view[key] = !view[key]
    optionList()
    redraw(key === 'lit')
  }
  function zoom(factor) {
    view.zoom = clamp(view.zoom * factor, 0.62, 2.5)
    redraw()
  }
  function section(key, label) {
    const [min, max] = range(c, key)
    return `<div class="bay-row"><label for="bay-${key}">${label}</label>
      <div class="bay-step">
        ${btn(key + 'Dec', mark('minus'), tr('减小', 'Decrease ') + label, c[key] <= min)}
        <input id="bay-${key}" inputmode="decimal" value="${c[key]} cm" data-dimension="${key}" aria-label="${label} (cm)">
        ${btn(key + 'Inc', mark('plus'), tr('增大', 'Increase ') + label, c[key] >= max)}
      </div></div>`
  }
  function render(rebuild = false) {
    host.lang = lang
    const sys = systems[c.id]
    const active = page.contains(document.activeElement) ? document.activeElement.dataset.shop : null
    const savedHere = saved.some((item) => same(item, c))
    const saveLabel = savedHere ? tr('已保存', 'Saved') : tr('保存', 'Save')
    const bagLabel = tr('购物袋', 'Bag')
    get('.bay-nav').innerHTML = `
      <div class="bay-brand"><img src="./shops/bay/mark.svg" alt="BAY">${demoButton(lang)}</div>
      ${btn('catalog', tr('货架系列', 'Shelf system'))}
      ${btn('configure', tr('配置', 'Configure'), '', false, 'bay-current')}
      ${btn('save', mark('save') + '<span>' + saveLabel + '</span>', saveLabel, false, 'bay-save' + (savedHere ? ' saved' : ''))}
      ${btn('bag', mark('bag') + '<span>' + bagLabel + '</span>' + (bag.length ? '<sup>' + bag.length + '</sup>' : ''), bagLabel)}
    `
    canvas.setAttribute(
      'aria-label',
      tr(
        '拖动旋转，滚轮缩放。按 F 切换正视图、O 开关柜门、L 开关台灯。',
        'Drag to orbit, scroll to zoom. F for front, O for doors, L for lamp.',
      ),
    )
    guideH.innerHTML = '<b>' + c.h + ' cm</b>'
    guideW.innerHTML = '<b>' + c.w + ' cm</b>'
    col.innerHTML = mark('plus') + '<span>' + tr('加一列', 'Add bay') + '</span>'
    col.setAttribute('aria-label', tr('加一列', 'Add bay'))
    get('.bay-tool').innerHTML = `
      <div class="bay-view">${btn('three', '3D', tr('三维视图', '3D view'), failed)}${btn('front', tr('正视图', 'Front'))}</div>
      ${btn('reset', icon('reload'), tr('还原视角', 'Reset view'))}
      <div class="bay-tools-right">
        ${btn('options', mark('options'), tr('显示选项', 'View options'))}
        ${btn('out', mark('minus'), tr('缩小', 'Zoom out'))}
        ${btn('in', mark('plus'), tr('放大', 'Zoom in'))}
      </div>
    `
    get('.bay-form').innerHTML = `
      <div class="bay-title">${btn('catalog', system(c) + icon('grid'), tr('选择货架', 'Choose a system'))}
        <div><span>${tr(...sys.type)}</span>
          <select id="bay-count" aria-label="${tr('列数', 'Bays')}">
            ${[1, 2, 3, 4, 5].map((n) => '<option value="' + n + '" ' + (c.n === n ? 'selected' : '') + '>' + n + tr(' 列', n === 1 ? ' bay' : ' bays') + '</option>').join('')}
          </select>
        </div>
      </div>
      <div class="bay-dimensions">
        ${section('w', tr('宽度', 'Width'))}
        ${section('h', tr('高度', 'Height'))}
        <div class="bay-row"><label for="bay-depth">${tr('深度', 'Depth')}</label>
          <select id="bay-depth">${sys.depths.map((d) => '<option value="' + d + '" ' + (c.d === d ? 'selected' : '') + '>' + d + ' cm</option>').join('')}</select>
        </div>
      </div>
      <div class="bay-finish"><b>${tr('饰面', 'Finish')}</b> <span>${tr(...finishes[c.c].name)}</span></div>
      <div class="bay-colors">${finishes.map(({ name, hex }, i) => '<button data-shop="paint-' + i + '" title="' + tr(...name) + '" aria-label="' + tr(...name) + '" aria-pressed="' + (c.c === i) + '" style="background:' + hex + '"></button>').join('')}</div>
      <div class="bay-buy">
        <div><b aria-live="polite">${money(price(c))}</b>${editing >= 0 ? btn('cancel', tr('取消编辑', 'Cancel edit')) : ''}</div>
        ${btn('buy', editing >= 0 ? tr('更新购物袋', 'Update bag') : tr('加入购物袋', 'Add to bag'), '', false, 'shop-solid')}
      </div>`
    if (active) page.querySelector('[data-shop="' + active + '"]')?.focus({ preventScroll: true })
    optionList()
    redraw(rebuild)
  }
  function modal(which) {
    drawerName = which
    const solid = (key, label) => btn(key, label, '', false, 'shop-solid')
    if (which === 'done') {
      return drawer.show(
        tr('配置已确认', 'Design confirmed'),
        '<p>' +
          tr(
            '方案已保留在本机。这是演示，没有生成真实订单。',
            'Your design is stored on this device. This preview has not placed an order.',
          ) +
          '</p>',
        solid('close', tr('返回配置', 'Back to configure')),
      )
    }
    const catalog = which === 'catalog'
    const inBag = which === 'bag' || which === 'review'
    const entries = catalog ? systems.map((_, id) => initial(id)) : inBag ? bag : saved
    const title = {
      catalog: tr('货架系列', 'Shelf systems'),
      bag: tr('购物袋', 'Bag'),
      save: tr('我的方案', 'Saved designs'),
      review: tr('配置预览', 'Review configuration'),
    }
    let body = entries
      .map((value, i) => {
        const image = '<span class="bay-card">' + elevation(value) + '</span>'
        const details =
          '<span><b>' +
          system(value) +
          '</b> · ' +
          tr(...systems[value.id].type) +
          '<small>' +
          amount(value) +
          '</small><small>' +
          tr(...finishes[value.c].name) +
          ' · ' +
          money(price(value)) +
          '</small></span>'
        if (which === 'review') return '<div class="shop-option">' + image + details + '</div>'
        return (
          '<div class="bay-item">' +
          btn('choose-' + i, image + details + icon('right'), '', false, 'shop-option') +
          (catalog ? '' : btn('remove-' + i, icon('close'), tr('删除', 'Remove') + ' ' + system(value))) +
          '</div>'
        )
      })
      .join('')
    let foot = solid('close', tr('继续配置', 'Keep configuring'))
    if (inBag) {
      if (!entries.length) body = '<p>' + tr('购物袋还是空的。', 'Your bag is empty.') + '</p>'
      else {
        foot =
          '<div class="shop-tally"><span>' +
          tr('合计', 'Total') +
          '</span><b>' +
          money(entries.reduce((v, item) => v + price(item), 0)) +
          '</b></div>'
        if (which === 'review') {
          body +=
            '<p class="small">' +
            tr('本地演示，无需支付。', 'Local demo. No payment is taken.') +
            '</p>' +
            btn('bag', tr('返回购物袋', 'Back to bag'), '', false, 'shop-under')
          foot += solid('done', tr('确认方案', 'Confirm design'))
        } else foot += solid('review', tr('预览配置', 'Review designs'))
      }
    } else if (!catalog && !entries.length)
      body = '<p>' + tr('还没有保存的方案。', 'No saved designs yet.') + '</p>'
    drawer.show(title[which], body, foot)
  }
  const baysCount = (n) => {
    if (n < 1 || n > 5) return
    c.w = Math.round(((c.w * n) / c.n) * 10) / 10
    c.n = n
    render(true)
  }
  function dimension(key, v) {
    if (Number.isFinite(v)) c[key] = clamp(Math.round(v * 10) / 10, ...range(c, key))
    render(true)
  }
  host.addEventListener('click', (e) => {
    const target = e.target.closest('[data-shop]')
    if (!target) {
      if (!e.target.closest('.bay-options')) {
        options = false
        optionList()
      }
      return
    }
    const [action, arg] = target.dataset.shop.split('-')
    const i = Number(arg)
    if (!['options', 'guides', 'decor', 'open', 'lit'].includes(action)) {
      options = false
      optionList()
    }
    switch (action) {
      case 'configure':
      case 'close':
        return drawer.close()
      case 'bag':
      case 'catalog':
      case 'review':
      case 'done':
        return modal(action)
      case 'save':
        if (!saved.some((item) => same(item, c))) saved.unshift({ ...c })
        persist()
        render()
        return modal('save')
      case 'buy':
        if (editing >= 0) bag[editing] = { ...c }
        else bag.push({ ...c })
        editing = -1
        persist()
        render()
        return modal('bag')
      case 'cancel':
        editing = -1
        return render()
      case 'choose': {
        const value = drawerName === 'catalog' ? initial(i) : (drawerName === 'bag' ? bag : saved)[i]
        editing = drawerName === 'bag' ? i : -1
        Object.assign(c, value)
        drawer.close()
        Object.assign(view, cameraHome, { open: false })
        if (failed) view.front = true
        return render(true)
      }
      case 'remove': {
        const list = drawerName === 'bag' ? bag : saved
        list.splice(i, 1)
        if (list === bag && editing >= i) editing = editing === i ? -1 : editing - 1
        persist()
        render()
        return modal(drawerName)
      }
      case 'paint':
        c.c = i
        return render(true)
      case 'wInc':
      case 'hInc':
      case 'wDec':
      case 'hDec': {
        const key = action[0]
        return dimension(key, c[key] + (action.endsWith('Inc') ? 1 : -1) * (key === 'w' ? 5 : 6))
      }
      case 'addBay':
        return baysCount(c.n + 1)
      case 'options':
        options = !options
        return optionList()
      case 'guides':
      case 'open':
      case 'lit':
      case 'decor':
        return toggle(action)
      case 'out':
      case 'in':
        return zoom(action === 'in' ? 1.12 : 1 / 1.12)
      case 'reset':
      case 'three':
        Object.assign(view, cameraHome)
        if (failed) view.front = true
        return redraw()
      case 'front':
        view.front = true
        view.zoom = 1
        return redraw()
    }
  })
  host.addEventListener('change', (e) => {
    if (e.target.id === 'bay-count') baysCount(+e.target.value)
    else if (e.target.id === 'bay-depth') {
      c.d = +e.target.value
      render(true)
    } else if (e.target.dataset.dimension) dimension(e.target.dataset.dimension, parseFloat(e.target.value))
  })
  host.addEventListener('focusin', (e) => {
    if (e.target.dataset.dimension) e.target.select()
  })
  page.addEventListener('keydown', (e) => {
    if (e.target.dataset.dimension) {
      if (e.key === 'Enter') e.target.blur()
      return
    }
    if (e.key === 'Escape') {
      options = false
      optionList()
      return
    }
    if (e.target !== canvas) return
    switch (e.key.toLowerCase()) {
      case 'f':
        view.front = !view.front
        break
      case '0':
        Object.assign(view, cameraHome)
        break
      case '+':
      case '=':
        zoom(1.12)
        break
      case '-':
        zoom(0.9)
        break
      case 'o':
        toggle('open')
        break
      case 'l':
        toggle('lit')
        break
      case 'arrowright':
      case 'arrowleft':
        view.front = false
        view.yaw += e.key === 'ArrowRight' ? 0.13 : -0.13
        break
      case 'arrowup':
      case 'arrowdown':
        view.front = false
        view.pitch = clamp(view.pitch + (e.key === 'ArrowUp' ? 0.1 : -0.1), -0.03, 1.05)
        break
      default:
        return
    }
    e.preventDefault()
    redraw()
  })
  pointerControls(
    canvas,
    view,
    () => redraw(),
    (x, y) => renderer?.hit(x, y),
    zoom,
  )
  const watch = new ResizeObserver(() => {
    if (scene.clientWidth !== flatWidth || scene.clientHeight !== flatHeight) drawFallback()
  })
  watch.observe(scene)
  async function startCabinet() {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!gl) throw new Error('WebGL 2 unavailable')
    const { createCabinet } = await import('./cabinet.js')
    renderer = createCabinet(canvas, bounds, toggle)
    canvas.hidden = false
    flat.hidden = true
    optionList()
    redraw(true)
    host.dataset.renderer = 'webgl2'
    watch.disconnect()
  }
  startCabinet().catch((error) => {
    console.warn('Falling back to a furniture elevation', error)
    renderer?.dispose()
    renderer = null
    failed = true
    view.front = true
    canvas.hidden = true
    flat.hidden = false
    host.dataset.renderer = 'fallback'
    render()
  })
  render()
  return {
    setLanguage(value) {
      lang = value
      render()
      if (drawerName) modal(drawerName)
    },
  }
}
