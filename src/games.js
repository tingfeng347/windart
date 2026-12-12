import { createInk, white, gold, aqua, ink } from './pixel/ink.js'
import { astra } from './pixel/astra.js'
import { mossbound } from './pixel/mossbound.js'
import { maze } from './pixel/maze.js'
import { sunset, grove, drive } from './pixel/horizon.js'
import { polar, lunar, bento } from './pixel/tempo.js'
import { cloud, vault, reef } from './pixel/worlds.js'

const cartridges = [
  {
    play: astra,
    color: '#ffd780',
    title: 'Astra Adventures',
    titleZh: '星际奇航',
    genre: 'Space',
    genreZh: '太空',
    hint: 'Arrows to move · A to fire · B for shield',
    hintZh: '方向键移动，A 射击，B 护盾',
  },
  {
    play: mossbound,
    color: '#b5ef73',
    title: 'Mossbound',
    titleZh: '苔原奇旅',
    genre: 'Platformer',
    genreZh: '平台跳跃',
    hint: '← → Move · A Jump twice · Hold B to run',
    hintZh: '左右移动，A 二段跳或踩怪，按住 B 奔跑',
  },
  {
    play: maze,
    color: '#5ff6ff',
    title: 'Neon Maze',
    titleZh: '霓虹迷宫',
    genre: 'Pursuit',
    genreZh: '迷宫追逐',
    hint: 'Arrows to turn · A to dash · Pink cells reverse the chase',
    hintZh: '方向键转弯，A 冲刺，吃粉色能量反追',
  },
  {
    play: sunset,
    color: '#ff9482',
    title: 'Sunset Skip',
    titleZh: '落日冲浪',
    genre: 'Surfing',
    genreZh: '冲浪',
    hint: 'A to jump over buoys',
    hintZh: '按 A 键跳过浮标，收集金币',
  },
  {
    play: grove,
    color: '#cbfc8b',
    title: 'Glow Grove',
    titleZh: '萤光森林',
    genre: 'Chase',
    genreZh: '追逐',
    hint: 'Use arrows to catch fireflies',
    hintZh: '用方向键追逐萤火虫',
  },
  {
    play: drive,
    color: '#ff82d8',
    title: 'Neon Drive',
    titleZh: '霓虹飞驰',
    genre: 'Racing',
    genreZh: '赛车',
    hint: 'Steer left or right to dodge',
    hintZh: '左右移动，避开前车',
  },
  {
    play: polar,
    color: '#88e1ff',
    title: 'Polar Post',
    titleZh: '极地邮差',
    genre: 'Delivery',
    genreZh: '速递',
    hint: 'Slide with arrows · Reach the mail',
    hintZh: '按方向键滑行，收集信件',
  },
  {
    play: lunar,
    color: '#c6a8ff',
    title: 'Lunar Guard',
    titleZh: '月球卫士',
    genre: 'Orbit',
    genreZh: '轨道',
    hint: 'Turn left or right to block comets',
    hintZh: '左右旋转护盾，拦截彗星',
  },
  {
    play: bento,
    color: '#ffaf72',
    title: 'Bento Beat',
    titleZh: '便当节拍',
    genre: 'Rhythm',
    genreZh: '节奏',
    hint: 'Tap the matching arrow on the line',
    hintZh: '音符到线时按对应方向键',
  },
  {
    play: cloud,
    color: '#99fbdb',
    title: 'Cloud Chaser',
    titleZh: '追云者',
    genre: 'Jump',
    genreZh: '跳跃',
    hint: 'Steer left or right onto clouds',
    hintZh: '左右移动，踩云朵向上跳',
  },
  {
    play: vault,
    color: '#ffce61',
    title: 'Sand Vault',
    titleZh: '黄沙宝库',
    genre: 'Maze',
    genreZh: '迷宫',
    hint: 'Use arrows to find the gem',
    hintZh: '在迷宫中用方向键寻找宝石',
  },
  {
    play: reef,
    color: '#63f4eb',
    title: 'Bubble Reef',
    titleZh: '泡泡珊瑚礁',
    genre: 'Diving',
    genreZh: '潜水',
    hint: 'Hold A to rise · Collect bubbles',
    hintZh: '长按 A 键上浮，收集气泡',
  },
]

export const games = cartridges.map(({ play, ...metadata }) => metadata)

export function createGame(canvas, index, beep = () => {}, lang = 'en') {
  const draw = createInk(canvas)
  const { rect, text, sprite } = draw
  let s, step, previous, seed, particles, mode
  function reset() {
    previous = new Set()
    seed = 73225 + index
    particles = []
    s = {
      ...draw,
      lang,
      t: 0,
      score: 0,
      lives: 3,
      shield: 0,
      demo: mode,
      over: false,
      rand() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4294967296
      },
      sound(...args) {
        if (!s.demo && !s.fastForward) beep(...args)
      },
      burst(x, y, color = gold) {
        for (let j = 0; j < 9; j++) {
          const a = (j * Math.PI * 2) / 9
          particles.push({ x, y, vx: Math.cos(a) * 36, vy: Math.sin(a) * 36, color, life: 0.34 })
        }
      },
      hit(x, y) {
        if (s.demo || s.shield > 0) return
        s.burst(x, y, '#ff594e')
        s.sound(94, 0.17, 'sawtooth')
        s.shield = 1.3
        if (--s.lives < 1) s.over = true
      },
      gain(points, x, y) {
        s.score += points
        s.burst(x, y)
        s.sound(690, 0.06)
      },
    }
    step = cartridges[index].play(s)
  }

  function hud() {
    const color = index ? games[index].color : '#24bee9'
    if (index !== 0) rect(0, 0, 160, 12, '#05132acc')
    text(String(s.score).padStart(6, '0'), 6, 3, white, 1, false, 3)
    if (s.level != null) text(s.level + ' / 3', 80, 3, white, 1, true, 2)
    if (s.readout) {
      if (s.lang === 'zh') draw.caption(s.readout, 80, 6, color, 6.5)
      else text(s.readout, 80, 3, color, 1, true, 2)
    }
    if (s.timer != null) {
      rect(52, 3, 56, 5, '#333659')
      rect(53, 4, 54 * Math.max(s.timer, 0), 3, s.timer < 0.22 ? '#fa5567' : color)
    }
    if (s.charge != null && !s.demo && !s.readout && s.timer == null) {
      const full = s.charge >= 1
      rect(82, 3, 25, 5.5, '#03112acc')
      rect(82.5, 3.5, 24, 4.5, '#315379')
      rect(83, 4, 23 * s.charge, 3.5, full ? aqua : '#3a8ec5')
      for (let i = 1; i < 5; i++) rect(83 + i * 4.6, 4, 0.25, 3.5, ink)
    }
    for (let i = 0; i < s.lives; i++)
      sprite(
        149 - i * 8,
        3,
        [
          '..xx...xx..',
          '.xwxx.xxxx.',
          'xwxxx.xxxxx',
          'xxxxxxxxxxx',
          'xxxxxxxxxxx',
          '.xxxxxxxxx.',
          '..xxxxxxx..',
          '...xxxxx...',
          '....xxx....',
          '.....x.....',
        ],
        { x: color, w: white },
        0.5,
      )
  }

  function resultPanel() {
    rect(22, 46, 116, 54, aqua)
    rect(23, 47, 114, 52, ink)
    if (s.lang === 'zh') {
      draw.caption('游戏结束', 80, 58, white, 14)
      draw.caption('得分 ' + s.score, 80, 74, gold, 10)
      draw.caption('按 A 键重玩', 80, 89, aqua, 10)
    } else {
      text('GAME OVER', 80, 55, white, 2, true, 3)
      text('SCORE ' + s.score, 80, 72, gold, 1, true, 2)
      text('A  /  RETRY', 80, 86, aqua, 1, true, 2)
    }
  }

  function tick(dt, buttons, demo = false, fastForward = false) {
    draw.skip(fastForward)
    if (!s || mode !== demo) {
      mode = demo
      reset()
    }
    if (s.over) {
      if (!buttons.has('a') || previous.has('a')) {
        if (!fastForward && !s.resultDrawn) {
          rect(0, 0, 160, 144, ink)
          resultPanel()
          s.resultDrawn = true
        }
        previous = new Set(buttons)
        return
      }
      reset()
    }
    s.fastForward = fastForward
    dt = Math.min(dt, 0.1)
    s.t += dt
    s.shield = Math.max(0, s.shield - dt)
    s.visible = Math.floor(s.shield * 14) % 2 === 0
    s.down = (key) => buttons.has(key)
    s.tap = (key) => buttons.has(key) && !previous.has(key)
    s.dx = Number(s.down('right')) - Number(s.down('left'))
    s.dy = Number(s.down('down')) - Number(s.down('up'))
    step(dt)
    for (const p of particles) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += dt * 42
      p.life -= dt
      rect(p.x, p.y, p.life > 0.24 ? 2 : 1, 1, p.life > 0.26 ? white : p.color)
    }
    particles = particles.filter((p) => p.life > 0)
    if (!fastForward) {
      hud()
      if (s.over) {
        rect(0, 0, 160, 144, '#03091c91')
        resultPanel()
        s.resultDrawn = true
      }
    }
    previous = new Set(buttons)
  }

  return {
    tick,
    reset,
    setLanguage(next) {
      lang = next
      if (!s) return
      s.lang = next
      if (s.over && s.resultDrawn) resultPanel()
    },
    get over() {
      return !!s?.over
    },
    get score() {
      return s?.score ?? 0
    },
  }
}
