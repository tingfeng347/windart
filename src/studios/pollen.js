import { storage } from '../session.js'
import {
  button,
  choice,
  demoButton,
  icon,
  onCommand,
  within,
  makeCanvas,
  exportImage,
  closeOnBackdrop,
  addNotice,
} from './common.js'
import { clamp, newSeed, serial, smooth } from './math.js'
import { illustrate, origin, phenotype, cross, validFlower, flowerName, species, petals } from './flowers.js'
import './pollen.css'

function paintFlat(canvas, f, phase, turn, tilt) {
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  const p = phenotype(f)
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.translate(w / 2, h * 0.437)
  const k = Math.min(w * 0.443, h * 0.383)
  ctx.scale(k, k)
  ctx.strokeStyle = p.leaf
  ctx.fillStyle = p.leaf
  ctx.lineWidth = 0.038
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(0.28, 0.58, -0.33, 1.46, 0.1, 3.2)
  ctx.stroke()
  for (const d of [1, -1]) {
    ctx.save()
    ctx.translate(-0.055, d === 1 ? 1.16 : 1.43)
    ctx.scale(d, 1)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(0.2, -0.43, 0.53, -0.67, 0.93, -0.56)
    ctx.quadraticCurveTo(0.46, -0.07, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  ctx.rotate(turn * 0.18)
  ctx.scale(Math.cos(turn), Math.cos(tilt))
  illustrate(ctx, f, 0, 0, 1, phase)
  ctx.restore()
}

export function createPollen(host, language, go) {
  host.className = 'studio pollen'
  const get = within(host)
  const saved = storage.get('flowers.collection', [])
  const collection = Array.isArray(saved) ? saved.filter(validFlower).slice(0, 30) : []
  const last = storage.get('flowers.last')
  const history = []
  let flower = validFlower(last) ? last : origin(),
    donor = 2,
    tr = choice(language)
  let plant,
    flat = false,
    active = false,
    frame = 0,
    time = 0,
    animation = null,
    tilt = -0.31,
    yaw = -0.21,
    phase = 1
  let pointer = null
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  host.innerHTML = `<div class="shop-page bloom-page">
    <div class="bloom-fibre"></div>
    <canvas class="bloom-art" tabindex="0" role="img"></canvas>
    <header class="bloom-top"></header>
    <section class="bloom-story"></section>
    <div class="bloom-season"></div>
    <section class="bloom-lab"></section>
    <div class="bloom-caption"></div>
    <dialog class="bloom-archive"></dialog>
  </div>`
  const notice = addNotice(host)
  let canvas = get('canvas')
  const archive = get('dialog')
  closeOnBackdrop(archive)
  const archiveIndex = () => collection.findIndex((f) => f.seed === flower.seed)
  const dot = (key, kind, title) => button(key, kind, title)
  const bloomName = () => flowerName(flower, host.lang)
  const donorName = () => species[donor][host.lang]
  const thumbnail = (c, f) => {
    c.width = 180
    c.height = 180
    illustrate(c.getContext('2d'), f, 90, 90, 82)
  }
  function header() {
    const saved = archiveIndex() >= 0
    get('.bloom-top').innerHTML = `
     <div class="bloom-brand"><svg viewBox="0 0 50 50" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<ellipse cx="25" cy="14" rx="5.4" ry="12.5" fill="currentColor" transform="rotate(${i * 36} 25 25)"/>`).join('')}<circle cx="25" cy="25" r="4.6" fill="var(--paper)"/></svg>Pollen${demoButton(host.lang)}</div>
     <nav>${button('collection', 'layers', tr('我的花册', 'My collection'), tr('花册', 'Collection') + ' ' + collection.length)}
       ${dot('save', 'heart', saved ? tr('取消收藏', 'Remove from collection') : tr('收藏花种', 'Save specimen'))}
       ${dot('export', 'download', tr('下载标本图', 'Download print'))}
       ${button('garden', 'vase', tr('带到借景插花', 'Arrange in the garden'), tr('去插花', 'Garden'))}
       ${button('stamp', 'postcard', tr('做成邮票', 'Make a stamp'), tr('做成邮票', 'Make a stamp'))}</nav>`
    get('[data-control=save]').setAttribute('aria-pressed', String(saved))
  }
  function story() {
    const p = phenotype(flower)
    host.style.setProperty('--paper', p.paper)
    host.style.setProperty('--accent', p.mid)
    host.style.setProperty('--deep', p.heart)
    const variety = flowerName(flower, 'en').split(' ')
    const name = host.lang === 'zh' ? bloomName() : variety[0] + '<br><em>' + variety[1] + '</em>'
    const series = String(flower.generation).padStart(2, '0')
    get('.bloom-story').innerHTML = `
       <div class="bloom-id"><i></i>${tr('第 ' + series + ' 代', 'GEN. ' + series)} <span></span> № ${serial(flower.seed)}</div>
       <h1 aria-live="polite">${name}</h1>
       <div class="bloom-stats">${host.lang === 'zh' ? '<em>' + variety.join(' ') + '</em> · ' : ''}${tr(p.rings + ' 层，' + petals(p).length + ' 枚花瓣', p.rings + ' whorls · ' + petals(p).length + ' petals')}</div>
       <div class="bloom-swatches" aria-hidden="true">${[p.heart, p.mid, p.tip, p.pollen, p.leaf].map((c) => '<i style="background:' + c + '"></i>').join('')}</div>
    `
    canvas.setAttribute(
      'aria-label',
      bloomName() +
        ' · ' +
        tr('拖动或用方向键转动花朵，双击回正', 'Drag or use arrow keys to rotate. Double-click to reset.'),
    )
    get('.bloom-caption').innerHTML = icon('flip') + ' ' + tr('拖动花朵旋转', 'Drag the flower to turn')
  }
  // The parent portraits are independent of language and the current cross.
  const portraits = []
  function lab() {
    get('.bloom-lab').innerHTML = `
      <div class="bloom-label">${tr('选择花粉', 'Choose pollen')} <span></span>${button('parent', '', tr('查看所选原种', 'View selected parent'), tr('查看原种', 'View parent'))}</div>
      <div class="bloom-parents">${species.map((s, i) => `<button data-control="donor-${i}" aria-pressed="${donor === i}" aria-label="${s[host.lang]}" title="${s[host.lang]}"></button>`).join('')}</div>
      <div class="bloom-buttons">${button('breed', 'flower', tr('与' + donorName() + '杂交', 'Cross with ' + donorName()), tr('与' + donorName() + '杂交', 'Cross with ' + donorName()))}${dot('undo', 'undo', tr('退回上一朵', 'Previous specimen'))}</div>`
    get('[data-control=undo]').disabled = !history.length
    get('.bloom-parents').querySelectorAll('button').forEach((el, i) => {
      if (!portraits[i]) {
        portraits[i] = document.createElement('canvas')
        thumbnail(portraits[i], origin(i))
      }
      el.append(portraits[i])
    })
  }
  function season() {
    get('.bloom-season').innerHTML = `
      ${dot('bloom', 'flower', tr('重放花开', 'Replay bloom'))}
      <input type="range" min="0" max="100" value="${Math.round(phase * 100)}" aria-label="${tr('花开程度', 'Bloom progress')}"/>
      <output></output><small>${tr('花期', 'Bloom')}</small>`
    progress()
  }
  function progress() {
    const number = Math.round(phase * 100)
    get('.bloom-season input').value = number
    get('.bloom-season output').textContent = number + '%'
  }
  function draw(now) {
    frame = 0
    if (!active || (!flat && !plant)) return
    if (animation) {
      const t = clamp((now - time) / animation.duration)
      phase = animation.from + (1 - animation.from) * smooth(t)
      progress()
      if (t === 1) animation = null
      else request()
    }
    if (plant) plant.draw(phase, yaw, tilt)
    else paintFlat(canvas, flower, phase, yaw, tilt)
  }
  function request() {
    if (active && !frame) frame = requestAnimationFrame(draw)
  }
  function resize() {
    if (!active || !canvas.clientWidth) return
    if (plant) plant.resize()
    if (flat) {
      const ratio = Math.min(devicePixelRatio || 1, 2)
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
    }
    request()
  }
  function bloom(force = false) {
    if (reduced.matches && !force) {
      phase = 1
      animation = null
      progress()
    } else {
      phase = 0.025
      time = performance.now()
      animation = { from: phase, duration: force ? 2200 : 1350 }
    }
    request()
  }
  function choose(f, remember = true) {
    if (remember) {
      history.push(flower)
      if (history.length > 50) history.shift()
    }
    flower = f
    storage.set('flowers.last', flower)
    if (plant) plant.setFlower(f)
    header()
    story()
    lab()
    bloom()
  }
  function showCollection() {
    archive.innerHTML = `<header><h2>${tr('我的花册', 'Collection')}</h2>${dot('close', 'close', tr('关闭', 'Close'))}</header>
    ${
      collection.length
        ? '<div class="bloom-book">' +
          collection
            .map(
              (f, i) =>
                `<button data-control="open-${i}" style="background:${phenotype(f).paper}"><canvas></canvas><strong>${flowerName(f, host.lang)}</strong><small>№ ${serial(f.seed)}</small></button>`,
            )
            .join('') +
          '</div>'
        : '<p>' +
          tr('花册还是空的。点爱心，留住喜欢的花种。', 'Tap the heart to keep a flower here.') +
          '</p>'
    }`
    archive.querySelectorAll('canvas').forEach((c, i) => thumbnail(c, collection[i]))
    if (!archive.open) archive.showModal()
  }
  function copyToPrint() {
    const c = makeCanvas(1800, 2250),
      ctx = c.getContext('2d')
    const p = phenotype(flower)
    ctx.fillStyle = p.paper
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = '#1f2f20'
    ctx.font = '600 65px "Studio Serif",Georgia'
    ctx.fillText('Pollen', 98, 142)
    ctx.font = '36px "Studio Mono", monospace'
    ctx.textAlign = 'right'
    ctx.fillText('№ ' + serial(flower.seed), 1700, 138)
    ctx.fillRect(100, 195, 1600, 3)
    // Render the specimen itself at print size, even from a small phone.
    const art = makeCanvas(1660, 1570)
    if (plant) {
      plant.resize(art.width, art.height)
      plant.draw(phase, yaw, tilt)
      art.getContext('2d').drawImage(canvas, 0, 0)
      plant.resize()
      plant.draw(phase, yaw, tilt)
    } else paintFlat(art, flower, phase, yaw, tilt)
    ctx.drawImage(art, 70, 244)
    ctx.fillRect(100, 1814, 1600, 3)
    ctx.textAlign = 'left'
    ctx.font = 'italic 500 148px "Studio Serif","Songti SC",Georgia,serif'
    ctx.fillText(bloomName(), 92, 2010, 1580)
    ctx.font = '42px "Studio Mono",monospace'
    ctx.fillText(
      'GEN. ' + String(flower.generation).padStart(2, '0') + '    /    ' + petals(p).length + ' PETALS',
      104,
      2125,
    )
    for (const [i, color] of [p.heart, p.mid, p.tip, p.pollen, p.leaf].entries()) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(1390 + 68 * i, 2105, 26, 0, Math.PI * 2)
      ctx.fill()
    }
    return exportImage(c, 'Pollen-' + serial(flower.seed))
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    header()
    story()
    lab()
    season()
    if (archive.open) showCollection()
  }
  function resetView() {
    tilt = -0.31
    yaw = -0.21
    request()
  }
  onCommand(host, (key) => {
    if (key.startsWith('donor-')) {
      donor = Number(key.split('-')[1])
      lab()
    } else if (key.startsWith('open-')) {
      archive.close()
      choose(collection[Number(key.split('-')[1])])
    } else
      switch (key) {
        case 'parent':
          choose(origin(donor))
          break
        case 'breed':
          choose(cross(flower, origin(donor), newSeed()))
          break
        case 'undo':
          if (history.length) choose(history.pop(), false)
          break
        case 'bloom':
          bloom(true)
          break
        case 'export':
          if (!plant && !flat) return
          cancelAnimationFrame(frame)
          draw(performance.now())
          copyToPrint().catch(() => notice(tr('图片生成失败', 'Could not create image')))
          break
        case 'garden':
          go('garden', { flower })
          break
        case 'stamp':
          go('post', { flower })
          break
        case 'close':
          archive.close()
          break
        case 'collection':
          showCollection()
          break
        case 'save': {
          const i = archiveIndex()
          if (i >= 0) collection.splice(i, 1)
          else if (collection.length < 30) collection.unshift(flower)
          else {
            notice(tr('花册已满，最多可收藏 30 朵', 'Your collection holds 30 flowers'))
            break
          }
          storage.set('flowers.collection', collection)
          header()
          notice(
            i < 0 ? tr('已收入花册', 'Saved to collection') : tr('已移出花册', 'Removed from collection'),
          )
          break
        }
      }
  })
  host.addEventListener('input', (e) => {
    if (!e.target.matches('.bloom-season input')) return
    animation = null
    phase = e.target.valueAsNumber / 100
    progress()
    request()
  })
  function attach() {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || pointer) return
      canvas.setPointerCapture(e.pointerId)
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, tilt }
    })
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointer?.id) return
      const k = 3.85 / Math.min(canvas.clientHeight, canvas.clientWidth)
      yaw = clamp(pointer.yaw + (e.clientX - pointer.x) * k, -1.37, 1.37)
      tilt = clamp(pointer.tilt + (e.clientY - pointer.y) * k, -1.49, 0.52)
      request()
    })
    canvas.addEventListener('lostpointercapture', () => (pointer = null))
    canvas.addEventListener('dblclick', resetView)
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'Home') resetView()
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      tilt = clamp(tilt + ({ ArrowUp: -0.1, ArrowDown: 0.1 }[e.key] || 0), -1.49, 0.52)
      yaw = clamp(yaw + ({ ArrowRight: 0.1, ArrowLeft: -0.1 }[e.key] || 0), -1.37, 1.37)
      request()
    })
  }
  const observe = new ResizeObserver(resize)
  function fallback() {
    const replacement = canvas.cloneNode(false)
    canvas.replaceWith(replacement)
    canvas = replacement
    plant = null
    flat = true
    host.dataset.renderer = 'fallback'
    attach()
    resize()
  }
  async function startPlant() {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!gl) return fallback()
    const { createPlant } = await import('./botanical.js')
    plant = createPlant(canvas)
    plant.setFlower(flower)
    host.dataset.renderer = 'webgl2'
    canvas.addEventListener('webglcontextlost', fallback, { once: true })
    attach()
    resize()
    bloom()
  }
  // Start loading the plant before drawing the illustrated parent buttons.
  startPlant().catch((e) => {
    console.warn('Using the illustrated specimen', e)
    fallback()
  })
  setLanguage(language)
  observe.observe(host)
  return {
    setLanguage,
    setActive(value) {
      active = value
      if (!active) {
        cancelAnimationFrame(frame)
        frame = 0
      } else resize()
    },
  }
}
