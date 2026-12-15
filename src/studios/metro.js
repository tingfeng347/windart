import {
  addNotice,
  button,
  choice,
  demoButton,
  exportImage,
  icon,
  label,
  makeCanvas,
  onCommand,
  within,
} from './common.js'
import { stations, routes, starter, railTown, validLines, extend } from './railway.js'
import { townTerrain, townFrame, townView } from './harbour.js'
import { storage } from '../session.js'
import { isDark } from '../theme.js'
import './metro.css'

export function createMetro(host, language) {
  host.className = 'studio metro'
  host.innerHTML = `<div class="shop-page rt-city">
    <div class="rt-map">
      <canvas aria-hidden="true"></canvas>
      <div class="rt-stops"></div>
      <div class="rt-hover" hidden></div>
    </div>
    <header class="rt-top"></header>
    <div class="rt-counts"></div>
    <footer class="rt-bottom">
      <div class="rt-railinfo"></div>
      <nav class="rt-console"></nav>
    </footer>
    <dialog class="rt-help"></dialog>
  </div>`
  const get = within(host),
    canvas = get('canvas'),
    terrain = makeCanvas(1),
    skyline = makeCanvas(1),
    map = get('.rt-map'),
    notice = addNotice(host)
  const previous = storage.get('metro')
  const town = railTown(validLines(previous?.lines) ? previous.lines : starter())
  let tr = choice(language),
    customTime = typeof previous?.night === 'boolean',
    night = customTime ? previous.night : isDark(),
    route = Number.isInteger(previous?.route) && routes[previous.route] ? previous.route : 2
  let active = false,
    playing = !matchMedia('(prefers-reduced-motion:reduce)').matches,
    frame = 0,
    last = 0,
    view,
    speed = 1,
    focus = -1
  let preview = null,
    drag = null,
    milestone = 0,
    latest = 0
  const history = []
  const dialog = get('dialog')
  const save = () => storage.set('metro', { lines: town.lines, night: customTime ? night : null, route })
  function paint() {
    if (!view || !active) return
    townFrame(canvas, terrain, skyline, view, town, route, night, preview, focus)
    if (latest !== town.served) {
      get('.rt-riders').textContent = town.served
      latest = town.served
      if (town.served >= milestone + 50) {
        milestone += 50
        notice(tr('已送达 ' + milestone + ' 位乘客', milestone + ' riders arrived'))
      }
    }
  }
  function loop(now) {
    frame = 0
    if (!active || !playing || dialog.open) return
    if (last) town.advance(Math.min(0.09, (now - last) / 1000) * speed)
    last = now
    paint()
    frame = requestAnimationFrame(loop)
  }
  function resume() {
    cancelAnimationFrame(frame)
    last = 0
    if (active && playing && !dialog.open) frame = requestAnimationFrame(loop)
  }
  function resize(onlyIfChanged = false) {
    if (!active || !map.clientWidth) return
    const w = map.clientWidth,
      h = map.clientHeight
    const ratio = Math.min(Math.max(1.3, devicePixelRatio || 1), 2.5, Math.sqrt(3950000 / (w * h)))
    const bounds = map.getBoundingClientRect()
    const top = get('.rt-top').getBoundingClientRect().bottom - bounds.top + 3
    const bottom = bounds.bottom - get('.rt-bottom').getBoundingClientRect().top + 3
    if (onlyIfChanged && view?.w === w && view.h === h && view.top === top && view.bottom === bottom) return
    view = townView(w, h, top, bottom)
    for (const layer of [canvas, terrain, skyline]) {
      layer.width = Math.round(w * ratio)
      layer.height = Math.round(h * ratio)
    }
    townTerrain(terrain, skyline, view, night)
    for (const [i, [x, y]] of view.nodes.entries()) {
      const node = get('[data-station="' + i + '"]')
      node.style.left = x + 'px'
      node.style.top = y + 'px'
      node.style.width = node.style.height = Math.min(62, Math.max(36, view.scale * 0.38)) + 'px'
    }
    paint()
  }
  function update() {
    const path = town.lines[route]
    const start = path[0],
      end = path.at(-1)
    const closed = path.length > 1 && start === end
    const title = routes[route][host.lang]
    get('.rt-hubs').textContent = town.coverage + ' / 9'
    get('.rt-city').classList.toggle('rt-night', night)
    const msg =
      path.length === 0
        ? tr('点一个站，再点下一站铺轨', 'Choose a stop, then tap the next to lay track')
        : closed
          ? tr('环线已通车', 'Loop in service')
          : tr(
              '从 ' + (end + 1) + ' 号站继续，点下一站铺轨',
              'Continue from stop ' + (end + 1) + ' by tapping a station',
            )
    get('.rt-railinfo').innerHTML = '<strong>' + title + '</strong><span>' + msg + '</span>'
    for (const [i, line] of routes.entries()) {
      const b = get('[data-control=line-' + i + ']')
      b.setAttribute('aria-pressed', String(i === route))
      b.style.setProperty('--track', line.color)
      b.style.setProperty('--edge', line.ink)
    }
    for (const [key, glyph, text] of [
      ['play', playing ? 'pause' : 'play', playing ? tr('暂停', 'Pause') : tr('开车', 'Run trains')],
      ['theme', night ? 'sun' : 'moon', night ? tr('白天', 'Day') : tr('夜晚', 'Night')],
      ['speed', '', tr('切换车速', 'Cycle speed')],
    ]) {
      const b = get('[data-control=' + key + ']')
      b.innerHTML = glyph ? icon(glyph) : speed + '×'
      label(b, text)
    }
    get('[data-control=undo]').disabled = !history.length
    get('[data-control=clear]').disabled = !path.length
    get('[data-control=reverse]').disabled = path.length < 2
    get('[data-control=reset]').disabled = town.lines.every((line, i) => line.join() === starter()[i].join())
  }
  function setLanguage(lang) {
    host.lang = lang
    tr = choice(lang)
    get('.rt-top').innerHTML =
      `<div class="rt-brand"><i>${icon('tram')}</i><h1>Rail Town</h1>${demoButton(lang)}</div>
      <nav>${button('help', 'help', tr('铺轨指南', 'How to play'))}${button('theme', 'moon', '')}
      ${button('photo', 'camera', tr('拍下小城', 'Save city portrait'))}</nav>`
    get('.rt-counts').innerHTML =
      `<div><span>${tr('互通车站', 'Linked stops')}</span><b class="rt-hubs"></b></div>
      <i></i><div><span>${tr('送达乘客', 'Arrivals')}</span><b class="rt-riders">${town.served}</b></div>`
    get('.rt-console').innerHTML = `
      <div class="rt-lines">${routes.map((r, i) => button('line-' + i, '', r[lang], String.fromCharCode(65 + i))).join('')}</div>
      <div class="rt-edit">${button('undo', 'undo', tr('撤销', 'Undo'))}
      ${button('reverse', 'flip', tr('调转线路起点', 'Reverse line'))}
      ${button('clear', 'close', tr('清空当前线路', 'Clear selected line'))}
      ${button('reset', 'reload', tr('恢复初始线路', 'Restore original routes'))}</div>
      <div class="rt-time">${button('play', 'play', '')}${button('speed', '', '', '1×')}</div>`
    get('.rt-stops').innerHTML = stations
      .map((s, i) => `<button type="button" data-station="${i}" aria-label="${i + 1} · ${s[lang]}"></button>`)
      .join('')
    dialog.innerHTML = `<header><strong>${tr('铺轨指南', 'Plan your lines')}</strong>${button('close', 'close', tr('关闭', 'Close'))}</header>
    <p>${tr('选一条彩色线路，依次点选或拖过车站。远处的站会自动沿街角接入。', 'Choose a coloured line and tap or drag across stops. The rails follow street corners automatically.')}</p>
    <p>${tr('试试用 C 线连接 7、4、1、2、3 号站，让全城互通。四站以上可点相邻的起点闭合成环。', 'Try connecting 7, 4, 1, 2 and 3 on line C to link the whole town. Return to a neighbouring starting stop after four stations to close a loop.')}</p>
    <p>${tr('车站旁的小点代表候车乘客。每列车有五个座位，乘客会按目的地换乘。改动线路时，该线列车从首站重新出发。', 'Dots above stops are waiting passengers. Each train has five seats. Riders transfer to get home. Edited lines restart at their first stop.')}</p>
    <p>${icon('flip')}${tr('调转方向，从另一端接着铺。', 'Reverse the route to build from the opposite end.')}</p>
    <p>${icon('close')}${tr('清空当前线路。', 'Clear the selected line.')}</p>
    <p>${icon('reload')}${tr('恢复初始线路。', 'Restore the starter network.')}</p>`
    update()
    resize()
  }
  function record() {
    history.push({ lines: town.lines, route })
    if (history.length > 42) history.shift()
  }
  function edit(next) {
    const covered = town.coverage
    town.update(next)
    if (covered < 9 && town.coverage === 9) notice(tr('九站全部连通！', 'All nine stations connected!'))
    save()
    update()
    paint()
  }
  function join(id) {
    const path = town.lines[route]
    const next = extend(path, id)
    if (path === next) {
      if (!drag && id !== path.at(-1))
        notice(tr('请调转方向、撤销，或换一条线路', 'Try reverse, undo or another line'))
      return
    }
    if (!drag || !drag.changed) record()
    if (drag) drag.changed = true
    edit(town.lines.map((s, i) => (i === route ? next : s)))
  }
  function point(e) {
    const r = map.getBoundingClientRect()
    return [e.clientX - r.x, e.clientY - r.y]
  }
  function hit([x, y]) {
    const limit = clampHit(view.scale)
    return view.nodes.findIndex(([u, v]) => Math.hypot(u - x, v - y) < limit)
  }
  function clampHit(s) {
    return Math.min(34, Math.max(20, s * 0.2))
  }
  function hover(id) {
    const box = get('.rt-hover')
    if (id === focus) return
    focus = id
    box.hidden = id < 0
    if (id >= 0) {
      const [x, y] = view.nodes[id]
      box.style.left = Math.max(50, Math.min(view.w - 50, x)) + 'px'
      box.style.top = y - Math.max(25, view.scale * 0.24) + 'px'
      box.textContent = id + 1 + ' · ' + stations[id][host.lang]
    }
    paint()
  }
  map.addEventListener('pointerdown', (e) => {
    if (e.button || drag) return
    const id = hit(point(e))
    if (id < 0) return
    e.preventDefault()
    drag = { id: e.pointerId, changed: false, station: id }
    map.setPointerCapture(e.pointerId)
    hover(-1)
    join(id)
  })
  map.addEventListener('pointermove', (e) => {
    const pt = point(e),
      id = hit(pt)
    if (!drag) {
      if (e.pointerType === 'mouse') hover(id)
      return
    }
    if (e.pointerId !== drag.id) return
    if (id !== drag.station && id >= 0) {
      drag.station = id
      join(id)
    }
    preview = id < 0 ? pt : null
    paint()
  })
  map.addEventListener('pointerleave', () => hover(-1))
  map.addEventListener('lostpointercapture', () => {
    if (drag && !drag.changed && town.lines[route].at(-1) !== drag.station)
      notice(tr('请调转方向、撤销，或换一条线路', 'Try reverse, undo or another line'))
    drag = preview = null
    paint()
  })
  map.addEventListener('click', (e) => {
    if (!e.detail && e.target.matches('[data-station]')) join(+e.target.dataset.station)
  })
  map.addEventListener('focusin', (e) => {
    if (e.target.matches('[data-station]')) hover(+e.target.dataset.station)
  })
  map.addEventListener('focusout', () => hover(-1))
  dialog.addEventListener('close', resume)
  onCommand(host, (key) => {
    if (key.startsWith('line-')) {
      route = Number(key.split('-')[1])
      save()
    } else if (key === 'play') {
      playing = !playing
      resume()
    } else if (key === 'speed') speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
    else if (key === 'theme') {
      night = !night
      customTime = night !== isDark()
      townTerrain(terrain, skyline, view, night)
      save()
    } else if (key === 'help') {
      dialog.showModal()
      resume()
    } else if (key === 'close') dialog.close()
    else if (key === 'undo' && history.length) {
      const old = history.pop()
      route = old.route
      edit(old.lines)
      return
    } else if (key === 'reset') {
      record()
      edit(starter())
      return
    } else if (key === 'reverse' || key === 'clear') {
      record()
      edit(town.lines.map((a, i) => (i !== route ? a : key === 'clear' ? [] : a.slice().reverse())))
      return
    } else if (key === 'photo') {
      const img = makeCanvas(2400, 1600),
        land = makeCanvas(2400, 1600),
        roofs = makeCanvas(2400, 1600)
      const wide = townView(1680, 1120, 76, 56)
      townTerrain(land, roofs, wide, night)
      townFrame(img, land, roofs, wide, town, route, night, null, -1)
      exportImage(img, 'Rail-Town').catch(() => notice(tr('保存失败', 'Export failed')))
    }
    update()
    paint()
  })
  setLanguage(language)
  const observer = new ResizeObserver(() => resize(true))
  for (const el of [host, get('.rt-top'), get('.rt-bottom')]) observer.observe(el)
  return {
    setLanguage,
    setTheme(dark) {
      if (customTime || night === dark) return
      night = dark
      update()
      resize()
    },
    setActive(on) {
      active = on
      if (on) resize()
      else {
        drag = preview = null
        hover(-1)
        if (dialog.open && host.hidden) dialog.close()
      }
      resume()
    },
  }
}
