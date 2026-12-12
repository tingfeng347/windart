import { storage } from '../../session.js'
import { streetX, streetZ, locationName, elevation } from './city.js'

export const missions = [
  {
    name: '落日巡游',
    label: 'COASTAL CRUISE',
    description: '穿过海滨和旧城的五个路标，回到海湾街。',
    reward: 1200,
    stops: [
      [2, -90, '远景大道'],
      [-120, -90, '滨港大道'],
      [-120, 20, '索拉纳街'],
      [-120, 130, '海湾街'],
      [0, 130, '海滨长廊'],
    ],
  },
  {
    name: '环城计时赛',
    label: 'CITY SPRINT',
    description: '抵达起点后限时 140 秒。105 秒内完赛另奖 $1,000。',
    limit: 140,
    bonusTime: 105,
    reward: 3500,
    stops: [
      [2, 20, '棕榈大道起点'],
      [2, -310, '比斯坎街'],
      [-228, -310, '珊瑚大道'],
      [-438, -310, '日落大道'],
      [-438, 20, '旧城广场'],
      [-438, 350, '嘉年华街'],
      [-228, 350, '珊瑚路口'],
      [0, 350, '南湾'],
      [2, 20, '终点'],
    ],
  },
  {
    name: '午夜速递',
    label: 'SPECIAL DELIVERY',
    description: '在北岬取件。保持货物完好，碰撞会扣减酬金。',
    cargo: true,
    reward: 2400,
    stops: [
      [2, -420, '北岬取件处'],
      [-332, -420, '集市街'],
      [-332, -200, '海洋公园'],
      [-120, -200, '滨港大道'],
      [-120, 240, '花园街收件处'],
    ],
  },
  {
    name: '沙滩寻宝',
    label: 'ON FOOT',
    description: '离开座驾，沿沙滩步行找到四枚金色徽章。',
    foot: true,
    reward: 1800,
    stops: [
      [28, 82, '木栈道'],
      [55, 49, '白金沙滩'],
      [61, 9, '浅滩'],
      [28, -39, '北侧步道'],
    ],
  },
]

function connections(x, z) {
  const col = streetX(x),
    row = streetZ(z)
  return Math.abs(x - col) <= Math.abs(z - row)
    ? [
        [col, z],
        [col, row],
      ]
    : [
        [x, row],
        [col, row],
      ]
}

export function navigation(player, target) {
  if (!target) return []
  const { x, z } = player,
    end = [target.x, target.z]
  const [start, first] = connections(x, z),
    [finish, last] = connections(...end)
  if ((target.foot && x > 10) || Math.hypot(x - end[0], z - end[1]) < 14) return [[x, z], end]
  const path = [[x, z], start]
  if (start[0] !== finish[0] && start[1] !== finish[1]) {
    const via = start[0] === first[0] ? [start[0], last[1]] : [last[0], start[1]]
    if (start[0] === first[0] && finish[1] === last[1]) via[1] = finish[1]
    if (start[1] === first[1] && finish[0] === last[0]) via[0] = finish[0]
    path.push(via)
    if (via[0] !== finish[0] && via[1] !== finish[1]) path.push(last)
  }
  return [...path, finish, end].filter(
    (point, index, list) => !index || point[0] !== list[index - 1][0] || point[1] !== list[index - 1][1],
  )
}

export function saveProgress(game) {
  storage.set('palmline', { cash: game.cash, records: game.records, paint: game.paint, owned: game.owned })
}

export function loadProgress() {
  const saved = storage.get('palmline')
  if (
    saved &&
    Number.isFinite(saved.cash) &&
    saved.cash >= 0 &&
    Array.isArray(saved.owned) &&
    saved.owned.includes(saved.paint) &&
    saved.owned.every((color) => typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color)) &&
    saved.records &&
    typeof saved.records === 'object' &&
    !Array.isArray(saved.records) &&
    Object.values(saved.records).every(Number.isFinite)
  ) {
    const { cash, records, paint, owned } = saved
    return { cash, records, paint, owned }
  }
  return { cash: 2500, records: {}, owned: ['#ff5325'], paint: '#ff5325' }
}

export class Trip {
  constructor(index = 0) {
    this.start(index)
  }

  start(index) {
    this.index = index
    this.task = missions[index]
    this.step = 0
    this.elapsed = 0
    this.integrity = 100
    this.pin = null
    this.failed = false
  }

  mark(x, z) {
    this.start(-1)
    this.pin = { x, z, name: locationName({ x, z }), y: elevation(x, z) }
  }

  get target() {
    if (!this.task) return this.pin
    const [x, z, name] = this.task.stops[this.step]
    return { x, z, name, y: elevation(x, z), foot: this.task.foot }
  }

  get remaining() {
    return this.task?.limit ? Math.max(0, this.task.limit - this.elapsed) : 0
  }

  update(game, dt) {
    const goal = this.target
    if (!goal) return
    const { task } = this
    const zh = game.lang === 'zh'
    if (this.step > 0 || (task && !task.limit && !task.cargo && game.moved)) this.elapsed += dt
    if (task?.limit && this.remaining <= 0) {
      this.start(this.index)
      this.failed = true
      game.notify('时间到 · 返回起点可再次挑战', 3)
      return
    }
    if (Math.hypot(game.player.x - goal.x, game.player.z - goal.z) > (goal.foot ? 2.3 : task ? 10.2 : 6))
      return
    if (task && Boolean(task.foot) === game.inCar) return
    if (!task) {
      game.notify((zh ? '已抵达' : 'Arrived at ') + game.t(goal.name))
      game.audio.play('checkpoint')
      this.pin = null
      return
    }
    this.step++
    if (this.step < task.stops.length) {
      game.audio.play('checkpoint')
      const message =
        task.cargo && this.step === 1
          ? '已取件 · 小心驾驶'
          : task.limit && this.step === 1
            ? '计时开始'
            : `${this.step} / ${task.stops.length}  ·  ${game.t(goal.name)}`
      game.notify(message, 1.8)
      return
    }
    const bonus = task.bonusTime && this.elapsed <= task.bonusTime ? 1000 : 0
    const payment = Math.round((task.reward * this.integrity) / 100) + bonus
    game.cash += payment
    const record = game.records[this.index]
    game.records[this.index] = Math.min(record || Infinity, this.elapsed)
    saveProgress(game)
    const summary = task.limit
      ? ' ' +
        this.elapsed.toFixed(1) +
        (zh ? ' 秒' : 's') +
        (bonus ? (zh ? ' · 极速奖' : ' · Speed bonus') : '')
      : zh
        ? '完成'
        : ' complete'
    game.notify(
      `${game.t(task.name)}${summary}  +$${payment.toLocaleString()}  ·  M ${game.t('选择任务')}`,
      5,
    )
    game.audio.play('finish')
    this.start(-1)
  }
}
