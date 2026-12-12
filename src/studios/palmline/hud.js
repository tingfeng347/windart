import { clamp } from './geometry.js'
import { MapDisplay } from './map.js'
import { locationName } from './city.js'
import { missions } from './missions.js'
import { vehicleNames } from './traffic.js'

import { translateGame } from './language.js'
const cash = (value) => `$${value.toLocaleString('en-US')}`
const pad = (number) => String(Math.floor(number)).padStart(2, '0')
const paints = [
  ['熔岩橘', '#ff5325'],
  ['薄荷绿', '#82cbb2'],
  ['珊瑚红', '#dc3042'],
  ['奶油白', '#fffaf0'],
  ['海湾青', '#00555a'],
  ['日光黄', '#ffc139'],
  ['石墨黑', '#253033'],
]
const commands = [
  ['WASD', '驾驶或步行'],
  ['↑ ↓ ← →', '驾驶或步行'],
  ['空格', '手刹或跳跃'],
  ['Shift', '奔跑'],
  ['F', '上下车'],
  ['H', '鸣笛'],
  ['鼠标拖动', '环顾四周'],
  ['Q / E', '左右环顾'],
  ['X', '向后看'],
  ['C', '切换视角'],
  ['R', '返回道路'],
  ['T', '切换时段'],
  ['B', '车载电台'],
  ['N', '静音'],
  ['V', '隐藏界面'],
  ['M', '城市地图'],
  ['Esc', '暂停或继续'],
  ['P', '暂停或继续'],
]

function dialPoint(step, radius) {
  const angle = ((-205 + 230 * step) * Math.PI) / 180
  return `${120 + Math.cos(angle) * radius} ${122 + Math.sin(angle) * radius}`
}

function createDial(element) {
  const ticks = []
  for (let index = 0; index <= 50; index++) {
    const major = index % 5 === 0
    const start = dialPoint(index / 50, major ? 89 : 95),
      end = dialPoint(index / 50, 104)
    const tone = index >= 43 ? '#ff674f' : major ? '#fffcf5' : '#fffaf0a6'
    ticks.push(`<path d="M${start} L${end}" stroke="${tone}" stroke-width="${major ? 3.4 : 1.65}"/>`)
  }
  ticks.push(
    `<path d="M${dialPoint(0, 111)} A111 111 0 1 1 ${dialPoint(1, 111)}" fill="none" stroke="#fffaf066" stroke-width="3"/>`,
  )
  element('ticks').innerHTML = ticks.join('')
}

export class Hud {
  constructor(host, game, renderer, activity) {
    this.host = host
    this.activity = activity
    const refs = new Map([...host.querySelectorAll('[id^="palm-"]')].map((el) => [el.id.slice(5), el]))
    const element = (this.element = (id) => refs.get(id))
    this.bindText = (id, value) => {
      const node = element(id)
      const text = game.t(value)
      if (node.textContent !== text) node.textContent = text
    }
    this.game = game
    this.renderer = renderer
    this.map = new MapDisplay(game.world, element)
    this.lastMap = -10
    this.lastHint = null
    this.menu = element('menu')
    this.menu.addEventListener('cancel', (event) => {
      event.preventDefault()
      this.close()
    })
    this.menu.addEventListener('click', (event) => {
      if (event.target === this.menu) this.close()
    })
    createDial(element)
    this.buildMenu()
    element('hud').hidden = false
  }

  setLanguage(lang) {
    const { game } = this
    game.lang = lang
    const t = (game.t = translateGame(lang))
    game.message = null
    this.lastHint = null
    this.host.querySelector('.keymap').innerHTML = commands
      .map(([key, name]) => `<div><kbd>${t(key)}</kbd>${t(name)}</div>`)
      .join('')
    if (game.paused) this.switchTab(this.tab)
    else this.update()
  }

  open(tab = 'options') {
    const { element } = this
    const { game } = this
    game.controls.clear()
    game.paused = true
    this.activity()
    element('hud').hidden = true
    if (!this.menu.open) this.menu.showModal()
    this.switchTab(tab)
  }

  close() {
    const { element } = this
    if (!this.menu.open) return
    this.menu.close()
    this.game.paused = false
    this.game.controls.clear()
    this.activity()
    this.game.audio.unlock()
    element('hud').hidden = !this.game.hud
    element('city').focus()
  }

  switchTab(tab) {
    const { element, bindText } = this
    const { t, lang } = this.game
    const zh = lang === 'zh'
    this.tab = tab
    for (const button of this.menu.querySelectorAll('[data-panel]')) {
      const chosen = button.dataset.panel === tab
      button.setAttribute('aria-pressed', chosen)
      element(button.dataset.panel).hidden = !chosen
    }
    const game = this.game
    const { trip } = game
    bindText('menuTitle', { map: '城市地图', trips: '选择任务', garage: '车库', options: '游戏暂停' }[tab])
    bindText('balance', cash(game.cash))
    if (tab === 'map') {
      this.map.draw(game, true)
      const target = trip.target
      bindText('district', locationName(game.player))
      bindText('routeInfo', target ? `${t(trip.task?.name || '导航')} · ${t(target.name)}` : '自由漫游')
      element('freeRoam').disabled = !target
    }
    if (tab === 'options') {
      element('lighting').value = game.weather
      element('quality').value = this.renderer.quality
      bindText('soundToggle', game.muted ? '声音 · 关' : '声音 · 开')
      bindText('radioToggle', game.radio ? '电台 · 开' : '电台 · 关')
    }
    if (tab === 'trips') {
      const list = element('taskList')
      list.replaceChildren()
      missions.forEach((task, index) => {
        const button = document.createElement('button')
        const active = index === trip.index
        button.className = `trip${active ? ' active' : ''}`
        const best = game.records[index]
        const text = active
          ? `${t('继续任务')} · ${trip.step} / ${task.stops.length}`
          : best
            ? zh
              ? `再次挑战 · 最佳 ${best.toFixed(1)} 秒`
              : `Retry · Best ${best.toFixed(1)}s`
            : t('开始任务')
        button.innerHTML = `<small>${task.label}<span class="reward">${cash(task.reward)}</span></small><b>${t(task.name)}</b><p>${t(task.description)}</p><span>${text}　→</span>`
        button.onclick = () => {
          if (!active) {
            trip.start(index)
            game.notify(task.description, 4)
          }
          this.close()
        }
        list.append(button)
      })
    }
    if (tab === 'garage') {
      const colors = element('colors')
      colors.replaceChildren()
      bindText(
        'paintStatus',
        `${zh ? '当前车漆' : 'Current'} · ${t(paints.find(([, color]) => color === game.paint)?.[0] || '自定义')}　${zh ? '新色' : 'New paint'} $650`,
      )
      for (const [name, color] of paints) {
        const button = document.createElement('button')
        const owned = game.owned.includes(color)
        button.style.setProperty('--paint', color)
        button.title = `${t(name)} · ${owned ? t('已拥有') : '$650'}`
        button.setAttribute('aria-label', button.title)
        button.classList.toggle('selected', game.paint === color)
        button.ariaPressed = String(game.paint === color)
        button.onclick = () => {
          if (game.repaint(color)) this.switchTab('garage')
          else bindText('paintStatus', '余额不足，完成任务可以赚取酬金。')
        }
        colors.append(button)
      }
    }
    this.menu.querySelector('.content').scrollTop = 0
  }

  buildMenu() {
    const { game, element } = this
    for (const button of this.menu.querySelectorAll('[data-panel]'))
      button.onclick = () => this.switchTab(button.dataset.panel)
    element('pause').onclick = () => this.open()
    element('close').onclick = element('resume').onclick = () => this.close()
    element('radar').onclick = () => this.open('map')
    element('task').onclick = () => this.open('trips')
    element('sound').onclick = () => game.action('KeyN')
    element('radio').onclick = () => game.action('KeyB')
    element('radioToggle').onclick = () => {
      game.action('KeyB')
      this.switchTab('options')
    }
    element('soundToggle').onclick = () => {
      game.action('KeyN')
      this.switchTab('options')
    }
    element('enter').onclick = () => game.interact()
    element('lighting').onchange = (event) => game.setWeather(Number(event.target.value))
    element('quality').onchange = (event) => {
      this.renderer.quality = event.target.value
      this.renderer.resize()
    }
    element('cancelTask').onclick = element('freeRoam').onclick = () => {
      game.trip.start(-1)
      this.close()
      game.notify('自由漫游')
    }
    element('atlas').onclick = (event) => {
      game.trip.mark(...this.map.point(event))
      this.switchTab('map')
    }
    element('resetCar').onclick = () => {
      game.reset()
      this.close()
    }
  }

  update() {
    const { game, element, bindText } = this
    const { t, lang } = game
    const zh = lang === 'zh'
    if (game.paused) return
    element('hud').hidden = !game.hud
    if (!game.hud) return
    const { player, car, inCar, hour, time, trip, message } = game
    if (time - this.lastMap > 0.05 || this.lastMap < 0) {
      this.map.draw(game)
      this.lastMap = time
    }
    bindText('street', locationName(player))
    bindText('clockText', `${pad(hour)}:${pad((hour * 60) % 60)}`)
    bindText('cash', cash(game.cash))
    element('skyIcon').setAttribute('href', game.night > 0.45 ? '#palm-moonIcon' : '#palm-sunIcon')
    element('speaker').setAttribute('href', game.muted ? '#palm-muteIcon' : '#palm-soundIcon')
    const sound = t(game.muted ? '取消静音' : '静音')
    element('sound').ariaLabel = sound
    element('sound').title = sound + ' · N'
    element('sound').ariaPressed = String(game.muted)
    element('radio').hidden = !game.radio || !inCar
    element('event').hidden = !message || message.until < time
    if (message) bindText('event', message.text)
    const goal = trip.target
    bindText('taskName', trip.task?.name || (goal ? '导航' : '自由漫游'))
    if (goal) {
      const distance = Math.hypot(goal.x - player.x, goal.z - player.z)
      const next = trip.task?.stops[trip.step + 1]
      const dest = t(goal.name)
      let instruction = (zh ? '前往' : 'Go to ') + dest
      if (trip.task?.limit && trip.step)
        instruction = `${zh ? '剩余 ' : ''}${Math.ceil(trip.remaining)}${zh ? ' 秒' : 's left'} · ${dest}`
      if (trip.task?.cargo && trip.step) instruction = `${trip.integrity}% · ${dest}`
      if (next && distance < 70 && inCar && !goal.foot) {
        const bearing = Math.atan2(next[0] - goal.x, goal.z - next[1]) - player.yaw
        const turn = Math.atan2(Math.sin(bearing), Math.cos(bearing))
        const direction =
          Math.abs(turn) < 0.51 ? '直行' : Math.abs(turn) > 2.63 ? '掉头' : turn > 0 ? '右转' : '左转'
        instruction = `${dest} · ${t(direction)}`
      }
      if (inCar && goal.foot) instruction = (zh ? '下车步行至' : 'Walk to ') + dest
      if (!inCar && trip.task && !goal.foot) instruction = '驾驶车辆前往目标'
      bindText('instruction', instruction)
      bindText('goalRange', `${Math.round(distance)} M`)
    } else {
      bindText('instruction', '选择城市任务')
      bindText('goalRange', '')
    }
    element('cluster').hidden = !inCar
    if (inCar) {
      const kph = Math.round(Math.abs(car.speed) * 3.6)
      const gear = kph === 0 ? 'N' : car.speed < 0 ? 'R' : String(Math.min(6, 1 + Math.floor(kph / 34)))
      if (this.lastSpeed !== kph) {
        element('speed').innerHTML = `<i>${'0'.repeat(Math.max(0, 3 - String(kph).length))}</i>${kph}`
        this.lastSpeed = kph
      }
      bindText('gear', gear)
      bindText('vehicleName', vehicleNames[car.variant])
      const rpm = clamp(0.065 + (kph % 34) * 0.019 + game.throttle * 0.15 + (kph > 34 ? 0.15 : 0), 0.065, 1)
      element('needle').setAttribute(
        'd',
        `M${dialPoint(0, 111)} A111 111 0 ${rpm * 230 > 180 ? 1 : 0} 1 ${dialPoint(rpm, 111)}`,
      )
    }
    if (this.lastHint !== inCar) {
      const hints = inCar
        ? [
            ['WASD', '驾驶'],
            ['空格', '手刹'],
            ['F', '下车'],
            ['C', '视角'],
            ['M', '地图'],
          ]
        : [
            ['WASD', '移动'],
            ['Shift', '奔跑'],
            ['空格', '跳跃'],
            ['F', '上车'],
            ['M', '地图'],
          ]
      element('hint').innerHTML = hints
        .map(([key, name]) => `<span><kbd>${t(key)}</kbd>${t(name)}</span>`)
        .join('')
      this.lastHint = inCar
      bindText('handbrake', inCar ? '手刹' : '跳跃')
      element('sprint').hidden = inCar
    }
    const nearby = !inCar && game.nearCar
    element('enter').hidden = !nearby
    if (nearby)
      element('enter').querySelector('span').textContent = `${t('驾驶')} ${vehicleNames[nearby.variant]}`
    element('hint').style.opacity = inCar && Math.abs(car.speed) > 3 ? '0' : '1'
  }
}
