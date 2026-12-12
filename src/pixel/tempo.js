import { clamp, range, mod, gold, white, ink, aqua } from './ink.js'

const penguin = [
  '......kkkkkk.......',
  '....kkbbbcccbk.....',
  '...kbccbbbbbbkk....',
  '..kbcbbbwwwwwwk....',
  '..kbbbbwwwwkkwwk...',
  '..kbbbwwwwwkwwkk...',
  '.kbbbbwwppwwggggok.',
  '.kbbbbwwwwwwwooook.',
  '.krrrrrrrrrrrrrk...',
  'krrprrroorrrrrok...',
  'kbbbkkwwwwwwwdwkk..',
  'kccbbkwwwwwwwwdbk..',
  'kbbbkwwwwwwwwwdk...',
  '.kkkddwwwwwwwddk...',
  '..kbbddddddddbk....',
  '...kkkkkkkkkkk.....',
  '...koogk..koogk....',
  '..koooookkoooook...',
]

export function polar(s) {
  const { sky, rect, line, sprite, spark, rand } = s
  const flakes = range(45, () => [rand() * 160, rand() * 144])
  const tiles = range(20, () => 1)
  let cell = 10,
    goal = 9,
    time = 9,
    delay = 0,
    x = 24,
    y = 98
  function newGoal() {
    const choices = range(20, (i) => i).filter((i) => i !== cell && tiles[i] >= 0.8)
    goal = choices[Math.floor(rand() * choices.length)]
  }
  return (dt) => {
    const { t } = s
    sky('#201961', '#5793d7', '#172c65')
    if (!s.fastForward)
      for (let i = 0; i < 160; i += 0.75) {
        const h = 15 + Math.sin(i * 0.081 + t) * 8 + 2 * Math.sin(0.17 * i + t * 0.53)
        const high = h - 3 - ((i * 39) % 7)
        s.gradient(i, high, 0.75, h + 12 - high, ['#b783ff00', '#688be36a', '#54eddbda', '#93ffaa'])
        rect(i, h + 11, 0.75, 0.5, '#eaffe7')
        if (i % 3 === 0) rect(i, 13 + ((i * 17) % 19), 0.5, 0.5, white)
      }
    for (let j = 0; j < 7; j++) {
      const h = (j % 3) * 5
      for (let i = 0; i < 28; i++) {
        const ridge = j * 29 + Math.sin(i * 0.35 + j) * i * 0.32
        const snow = i < 7 + ((j * 7) % 4)
        rect(j * 29 - i, 18 + i + h, 2 * i, 1, snow ? white : '#798cc3')
        rect(ridge, 18 + i + h, j * 29 + i - ridge, 1, snow ? '#acdbfc' : '#4c5899')
        if (!snow) rect(j * 29 - i * 0.85, 18 + i + h, (i % 3) + 1, 0.75, '#b5d2f3')
      }
    }
    s.gradient(0, 46, 160, 98, ['#71c9ef', '#276bab', '#19295f'])
    for (let i = 0; i < 92; i++)
      rect(mod(i * 31 + Math.sin(t + i) * 3, 160), 46 + ((i * 7) % 98), 1 + (i % 6), 0.5, '#d8f8ff65')
    for (let i = 0; i < 20; i++) {
      tiles[i] = Math.min(1, tiles[i] + dt)
      const px = 24 + (i % 5) * 28,
        py = 54 + Math.floor(i / 5) * 24
      if (tiles[i] < 0.8) {
        rect(px - 7, py, 14, 2, '#3d91c6')
        continue
      }
      rect(px - 10, py + 10, 21, 2, '#0a3c7994')
      rect(px - 12, py - 7, 24, 18, '#63afe7')
      rect(px - 10, py - 9, 20, 18, white)
      s.gradient(px - 12, py - 7, 24, 13, ['#fbfeff', '#e3f7fc', '#cbedff'])
      rect(px - 10, py + 7, 20, 2, '#8fccef')
      for (let n = 0; n < 4; n++) {
        const a = px - 10 + ((i * 5 + n * 7) % 20)
        rect(a, py + 7, 1, 2 + ((n * i) % 3), '#c5ebff')
        line(a, py - 2 + n, a + 1.5, py - 3 + n, '#ffffff', 0.5)
      }
      line(px - 10, py + 1, px - 3, py - 6, '#ffffffb0', 1)
      line(px + 3, py + 4, px + 10, py - 3, '#ffffffb0', 0.5)
      if (i === goal) {
        const k = py - 5 + Math.sin(t * 6) * 2
        s.halo(px, k, 18, '#ffe99bd0')
        rect(px - 9, k - 6, 18, 13, '#862250')
        s.gradient(px - 8, k - 5, 16, 11, ['#ffae82', '#f7524c', '#c92151'])
        line(px - 8, k + 5, px - 2, k, '#ffab71', 0.75)
        line(px + 7, k + 5, px + 1, k, '#ffab71', 0.75)
        line(px - 8, k - 5, px, k + 1, white)
        line(px + 7, k - 5, px, k + 1, white)
        s.disc(px, k + 1, 2, '#a32942')
        s.disc(px, k + 0.5, 1.5, gold)
        spark(px + 9, k - 6, gold, 2.5)
      }
    }
    delay -= dt
    if (delay <= 0) {
      const dx = s.demo ? Math.sign((goal % 5) - (cell % 5)) : s.dx
      const dy = s.demo ? Math.sign(Math.floor(goal / 5) - Math.floor(cell / 5)) : s.dy
      const next = dx ? cell - (cell % 5) + clamp((cell % 5) + dx, 0, 4) : cell + dy * 5
      if (next !== cell && next >= 0 && next < 20 && tiles[next] >= 0.8) {
        tiles[cell] = 0
        cell = next
        delay = s.demo ? 0.39 : 0.19
        s.sound(200, 0.04, 'triangle')
        if (cell === goal) {
          s.gain(20, x, y)
          time = Math.min(9, time + Math.max(1.1, 3.7 - s.score * 0.005))
          newGoal()
        }
      }
    }
    x += (24 + (cell % 5) * 28 - x) * Math.min(1, dt * 17)
    y += (54 + Math.floor(cell / 5) * 24 - y) * Math.min(1, dt * 17)
    if (s.visible) {
      rect(x - 7, y + 3, 14, 2, '#276bab62')
      sprite(
        x - 10,
        y - 14 - Math.sin(Math.max(delay, 0) * 16) * 3,
        penguin,
        {
          w: white,
          b: '#323970',
          o: '#f38345',
          k: ink,
          g: gold,
          r: '#ec354a',
          p: '#ffac90',
          c: '#5277ac',
          d: '#b3d8ec',
        },
        1,
        goal % 5 < cell % 5,
      )
    }
    for (const [a, b] of flakes)
      rect(mod(a - t * 8, 160), mod(b + t * 19, 144), 0.5 + (a % 1), 0.75 + (a % 1), white)
    time -= dt
    if (time <= 0) {
      s.hit(x, y)
      time = 9
    }
    s.timer = time / 9
  }
}

export function lunar(s) {
  const { rect, disc, line, spark, rand, sky } = s
  const stars = range(67, () => [rand() * 160, rand() * 144])
  const craters = [
    [76, 70, 5],
    [90, 78, 4],
    [80, 88, 2],
    [70, 81, 3],
  ]
  let angle = 0,
    target = 0.45,
    radius = 72
  return (dt) => {
    const { t } = s
    sky('#111133', '#34225d', '#121535')
    s.halo(16, 112, 60, '#9a279c65')
    s.halo(129, 24, 54, '#5c52ff65')
    s.halo(80, 78, 43, '#ce7afdc4')
    if (!s.fastForward)
      for (let i = 0; i < 120; i++) {
        const x = (i * 37) % 160,
          y = mod(109 + 0.0009 * ((i * 3) % 170) ** 2 - 0.55 * x + Math.sin(i * 34) * 9, 144)
        rect(x, y, 0.5, 0.5, i % 3 ? '#baabff96' : '#ffa7b9b0')
      }
    for (const [x, y] of stars) rect(x, y, 1, 1, Math.sin(x + t) > 0.48 ? white : '#9369b0')
    for (const r of [30, 43, 58])
      for (let i = 0; i < 100; i++) {
        const a = (i * Math.PI) / 50 + t * (r === 30 ? -0.08 : 0.05)
        rect(80 + r * Math.cos(a), 78 + r * Math.sin(a), 0.65, 0.65, i % 10 ? '#896fbb' : '#deb8ff')
      }
    disc(80, 78, 22, '#654c99')
    disc(80, 78, 21, '#9a70ce')
    disc(78, 76, 19, '#dfcaff')
    disc(74, 74, 15, '#f2f2ff')
    for (let i = 0; i < 32; i++) {
      const a = i * 2.399,
        b = Math.sqrt(i) * 3.4
      const x = 79 + Math.cos(a) * b,
        y = 77 + Math.sin(a) * b
      disc(x, y, 0.5 + ((i * 7) % 6) * 0.2, '#9e78d562')
      rect(x, y + 1, 0.75, 0.25, '#ffffff9d')
    }
    for (const [x, y, r] of craters) {
      disc(x, y + 0.5, r + 0.5, '#ffffffa3')
      disc(x, y, r, '#c299e4')
      disc(x + 1, y + 1, r - 1, '#a77dce')
      disc(x + 1.5, y + 1.25, r - 1.75, '#bd95eb')
    }
    s.halo(69, 64, 17, '#fff5fad1')
    const delta = () => mod(target - angle + Math.PI, Math.PI * 2) - Math.PI
    angle += s.demo ? delta() * Math.min(1, 5 * dt) : s.dx * dt * 3.55
    radius -= dt * Math.min(53, 26 + s.score * 0.04)
    const px = (r) => 80 + Math.sin(target) * r,
      py = (r) => 78 - Math.cos(target) * r
    for (let i = 10; i >= 0; i--)
      disc(px(radius + i * 2), py(radius + i * 2), i > 6 ? 1 : 3, i > 6 ? '#ed369a' : '#f55866')
    s.halo(px(radius), py(radius), 16, '#ff6750da')
    disc(px(radius), py(radius), 4, gold)
    spark(px(radius), py(radius), white, 3)
    for (let i = -23; i <= 23; i++) {
      const a = angle + i / 43
      const x = 80 + Math.sin(a) * 43,
        y = 78 - Math.cos(a) * 43
      line(x, y, x + Math.sin(a) * 5, y - Math.cos(a) * 5, i % 6 ? '#2edcf6' : '#298adc', 2)
      rect(x + Math.sin(a) * 5, y - Math.cos(a) * 5, 1.25, 1.25, '#affdff')
      rect(x, y, 2, 2, white)
      if (i === -23 || i === 23 || i === 0) {
        s.halo(x, y, 9, '#53fff8bd')
        disc(x + 0.5, y + 0.5, 1.75, white)
      }
    }
    if (radius < 50 && radius > 37 && Math.abs(delta()) < 0.57) {
      s.gain(10, px(radius), py(radius))
      radius = 87
      target += (rand() > 0.5 ? 1 : -1) * (0.86 + rand() * 1.7)
    } else if (radius < 25) {
      s.hit(px(radius), py(radius))
      radius = 87
      target += 1.3
    }
  }
}

const keys = ['left', 'up', 'down', 'right']
const dishColors = ['#ff7e6f', '#78dfac', '#f9be4f', '#de87e1']

export function bento(s) {
  const { rect, disc, line, rand } = s
  const dishes = range(5, (i) => ({ lane: [1, 3, 0, 2, 0][i], y: 101 - i * 38 }))
  const flash = [0, 0, 0, 0]
  let combo = 0
  function arrow(i, y, c) {
    const x = 26 + i * 36,
      dx = [-1, 0, 0, 1][i],
      dy = [0, -1, 1, 0][i]
    line(x - 5 * dx, y - 5 * dy, x + 5 * dx, y + 5 * dy, c, 3)
    for (const j of [-1, 1]) line(x + 5 * dx, y + 5 * dy, x + j * 5 * dy, y + j * 5 * dx, c, 3)
  }
  return (dt) => {
    rect(0, 0, 160, 144, '#3c1831')
    rect(6, 12, 148, 127, '#e77951')
    rect(8, 12, 144, 125, '#fff0b4')
    for (let i = 0; i < 4; i++) {
      flash[i] = Math.max(0, flash[i] - dt)
      const x = 10 + i * 36
      s.gradient(
        x,
        14,
        32,
        121,
        flash[i] > 0 ? ['#533257', dishColors[i]] : ['#351a3d', '#613052', '#392145'],
      )
      for (let j = 0; j < 5; j++) {
        rect(x + 1, j * 23 + 15, 30, 0.75, '#f9a66d3a')
        for (const k of [2, 29]) rect(x + k, j * 23 + 16, 1, 18, '#ffca9e47')
      }
      for (let j = 0; j < 16; j++) rect(x + 4.5, j * 6 + 15, 23, 0.25, '#ffe8ce19')
      rect(x, 111, 32, 22, '#321b38')
      s.halo(x + 16, 120, 18, dishColors[i] + (flash[i] > 0 ? 'ef' : '63'))
      rect(x + 3, 131, 26, 1, dishColors[i])
      arrow(i, 120, dishColors[i])
    }
    rect(8, 109, 144, 2, white)
    for (const d of dishes) {
      d.y += dt * Math.min(106, 64 + s.score * 0.045)
      const x = 27 + d.lane * 36
      const dif = Math.abs(d.y - 110)
      if (!d.hit && dif < 13 && (s.demo ? dif < 2 : s.tap(keys[d.lane]))) {
        d.hit = true
        flash[d.lane] = 0.18
        combo++
        s.gain((dif < 6 ? 20 : 10) + Math.min(15, combo), x, 110)
        s.sound(270 + d.lane * 90, 0.09, 'sine')
      }
      if (d.y > 134) {
        if (!d.hit) {
          s.hit(x, 121)
          combo = 0
        }
        d.y -= 190
        d.hit = false
        d.lane = Math.floor(rand() * 4)
      }
      if (d.hit || d.y < 4) continue
      s.halo(x, d.y, 18, dishColors[d.lane] + '64')
      disc(x, d.y, 12, '#30162c')
      disc(x, d.y - 1, 11, white)
      disc(x, d.y - 1, 10, '#af6a6e')
      disc(x, d.y - 2, 9, dishColors[d.lane])
      for (let k = 0; k < 14; k++) {
        const a = (k * Math.PI) / 7
        const px = x + Math.cos(a) * 8,
          py = d.y - 2 + Math.sin(a) * 8
        rect(px, py, 0.5, 1, k % 2 ? white : '#55133877')
      }
      arrow(d.lane, d.y - 3, ink)
    }
    rect(0, 0, 160, 12, ink)
    s.readout = (s.lang === 'zh' ? '连击 ' : 'CHAIN ') + combo
  }
}
