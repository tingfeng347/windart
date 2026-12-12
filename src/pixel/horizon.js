import { clamp, mod, range, distance, white, ink, gold, aqua } from './ink.js'

const rider = [
  '......kkkkk..',
  '.....krrrrrk.',
  '.....kwwwwww.',
  '.....kppkp...',
  '.......pp....',
  '.....rrrrr...',
  '.ppprrrrrrppp',
  '.....rrrrr...',
  '.....bbbbb...',
  '....bbb..bb..',
  '...bb.....b..',
  '..kkk.....kkk',
]
const riderInk = { k: ink, r: '#fd5048', w: white, p: '#f3b782', b: '#154593' }

export function sunset(s) {
  const { sky, rect, sprite, spark, line, disc } = s
  let y = 104,
    vy = 0,
    x = 110,
    earned = false,
    star = true
  return (dt) => {
    const { t } = s
    sky('#623689', '#ff6775', '#ffce6c', '#df617b')
    s.halo(93, 65, 62, '#ffec89a3')
    disc(93, 65, 28, '#fff5c9')
    for (let j = 0; j < 42; j++) {
      const w = Math.sqrt(28 * 28 - (j - 13) ** 2)
      rect(93 - w, 52 + j, w * 2, 1, j < 15 ? '#ffe493' : '#ffcf72')
    }
    for (let i = 0; i < 34; i++) {
      const px = mod(i * 13 + t * 6, 189) - 20,
        py = 18 + ((i * 9) % 39)
      rect(px, py, 1.5 + (i % 9), 0.5, '#ffeba16b')
    }
    for (let i = 0; i < 5; i++) rect(62, 66 + i * 4, 62, 1 + i / 3, '#ff9773')
    for (let i = 0; i < 8; i++) {
      const px = mod(35 * i - t * 5, 206) - 30
      rect(px, 25 + i * 6, 26, 2, '#fff4a84d')
      rect(px + 7, 22 + i * 6, 12, 3, '#fff4a84d')
    }
    for (let i = 0; i < 160; i++) {
      const hill = Math.abs(i - 90) * 0.29 + Math.sin(i * 0.16) * 2 + Math.sin(i * 0.4)
      rect(i, 91 - hill, 1, hill, '#713974')
    }
    disc(20, 81, 12, '#563562')
    for (let j = 0; j < 7; j++) {
      disc(4 + j * 5, 82 - Math.sin(j * 0.43) * 7, 4, '#593564')
      rect(2 + j * 5, 81 - Math.sin(j * 0.43) * 7, 5, 0.75, '#e58a6f')
    }
    rect(18, 52, 7, 25, white)
    rect(18, 60, 7, 4, '#f34f48')
    rect(18, 68, 7, 4, '#f34f48')
    rect(16, 48, 11, 5, ink)
    rect(19, 49, 5, 3, gold)
    rect(17, 46, 9, 2, '#df4162')
    rect(18, 53, 2.25, 23, '#93528388')
    rect(23, 53, 0.75, 23, '#ffaa80a6')
    rect(20, 55, 1.5, 2.5, ink)
    rect(20, 65, 1.5, 2.5, ink)
    rect(20, 73, 2, 4, ink)
    rect(16.5, 47, 10, 0.5, white)
    for (let a = 18; a < 25; a += 2) rect(a, 48, 0.5, 4, ink)
    s.halo(21, 50, 9, '#ffde7799')
    line(21, 43, 21, 45, ink)
    for (let i = 0; i < 3; i++) {
      const a = mod(113 + i * 13 - t * 9, 180)
      const b = 30 - i * 4 + Math.sin(t * 1.5 + i) * 2
      line(a - 3, b - 1, a, b + 1, ink)
      line(a, b + 1, a + 3, b - 1, ink)
    }
    s.gradient(0, 88, 160, 56, ['#fc9987', '#4797ad', '#05688b', '#123c6c'])
    for (let i = 0; i < 130; i++) {
      const py = mod(i * 3.87, 56),
        px = mod(i * 37.62 - t * (py + 12), 187) - 20
      rect(px, 88 + py, 2 + mod(i, 11), 0.5, i % 3 ? '#def9ff62' : '#261d5b68')
      if (i % 3 === 0)
        rect(92 + Math.sin(i * 13 + t * 2) * 10, 88 + py, 2 + (i % 6), 0.5, py < 24 ? '#ffe08e' : '#ffd27b79')
    }
    for (let i = 0; i < 64; i++) {
      const j = i % 55
      rect(mod(i * 53 - t * (j + 5), 184) - 18, j + 88, 6 + j / 6, 1, i % 3 ? '#93eddb' : '#5bd7e1')
      if (j < 19) rect(84 + Math.sin(i * 7 + t) * 7, 88 + j, 6, 1, '#ffdc8c')
    }
    x -= (67 + Math.min(43, s.score / 12)) * dt
    if (x < -10) {
      x = 171 + s.rand() * 32
      earned = false
      star = true
    }
    if ((s.demo ? x > 57 && x < 72 : s.tap('a') || s.tap('up')) && y >= 104) {
      vy = -192
      s.sound(406, 0.08, 'triangle')
    }
    vy += 425 * dt
    y = Math.min(104, y + vy * dt)
    if (y >= 104) vy = 0
    if (Math.abs(x - 37) < 10 && y > 93 && !earned) {
      s.hit(37, y)
      earned = true
    }
    if (x < 26 && !earned) {
      s.score += 10
      earned = true
    }
    if (star && Math.abs(x - 37) < 9 && y < 80) {
      s.gain(25, x, 63)
      star = false
    }
    if (star) {
      disc(x, 63, 4, '#ee8533')
      disc(x, 62, 3, gold)
      spark(x, 62, white, 1)
    }
    rect(x - 2, 92, 5, 9, '#f03c45')
    rect(x - 4, 97, 9, 7, '#ed3759')
    rect(x - 4, 99, 9, 2, white)
    rect(x - 5, 104, 11, 2, ink)
    rect(x - 3.75, 98, 1, 6, '#61335875')
    rect(x + 1, 92, 0.75, 5, '#ffd89e')
    rect(x - 7, 106, 16, 0.75, '#06295790')
    s.halo(x, 91, 5, '#ffcc519c')
    spark(x, 91, gold, 1)
    if (s.visible) {
      sprite(26, y - 25, rider, riderInk, 2)
      rect(38.5, y - 20, 8.75, 0.75, '#ffe9b2')
      rect(41, y - 18, 9, 1, '#30326a')
      rect(42, y - 17, 2, 1.5, aqua)
      rect(46, y - 17, 1.5, 1.5, aqua)
      rect(42, y - 13, 2.5, 0.5, white)
      rect(37, y - 10, 9, 0.75, '#ffc250')
      rect(37, y - 8, 9, 0.75, '#91384a')
      line(38, y - 9, 36, y - 6, white, 0.5)
      line(43, y - 8, 45, y - 6, white, 0.5)
      rect(23, y, 29, 3, gold)
      rect(25, y + 0.5, 23, 0.5, white)
      rect(28, y + 2, 9, 0.75, '#fa5c68')
      rect(26, y + 3, 21, 1, ink)
      rect(51, y - 2, 4, 3, white)
      for (let j = 0; j < 14; j++)
        rect(21 - mod(j * 19 + t * 80, 33), y + 1 - Math.sin(t * 14 + j) * 4, 3, 1, white)
    }
  }
}

const moth = ['ww....ww', 'wyw..wyw', 'wgyyyygw', '.wgyygw.', '..ykky..', '.ygyygy.', 'wy....yw']

export function grove(s) {
  const { rect, sky, spark, sprite, disc, rand } = s
  const trees = range(17, (i) => ({ x: i * 11, w: 3 + rand() * 8, y: rand() * 60 }))
  const lights = range(25, () => [rand() * 160, rand() * 144])
  const motes = range(4, (i) => ({ x: 30 + rand() * 105, y: 25 + rand() * 90, phase: i }))
  let x = 80,
    y = 74,
    remaining = 11,
    target = 0
  return (dt) => {
    const { t } = s
    sky('#080d31', '#174058', '#34a675')
    s.halo(118, 36, 43, '#9ed6a673')
    disc(118, 36, 19, '#e9f4bc')
    disc(111, 33, 18, '#2c5260')
    trees.forEach(({ x, w, y }, i) => {
      const color = i % 2 ? '#102940' : '#204053'
      rect(x, 0, w * 0.53, 144, color)
      rect(x + w * 0.53 - 1, 0, 0.5, 136, '#76b8a944')
      for (let j = 0; j < 6; j++) {
        const yy = mod(x * 9 + j * 29, 132)
        rect(x + 0.5, yy, 0.5, 3 + j, '#060c3272')
        s.line(x + 1, yy + 1, x - 6, yy - 5, color, 1)
        rect(x - 7, yy - 6, 2, 0.75, '#43918d')
        rect(x - 6, yy - 5.25, 0.5, 3, '#28595c')
      }
      disc(x, y * 0.45, Math.ceil(w + 2), color)
      rect(x - 6, y + 21, 9, 2, color)
      rect(x - 6, y + 18, 2, 3, color)
      disc(x, 142, 18 - (i % 6), '#1a5552')
      disc(x - 5, 145, 14 - (i % 6), '#0d2739')
      rect(x + 1, 133 + (i % 5), 1, 8, '#79c988')
      rect(x - 1, 132 + (i % 5), 5, 2, i % 2 ? gold : '#ff88a2')
    })
    for (let j = 0; j < 60; j++) {
      const xx = j * 2.8,
        ground = 138 - 3 * Math.sin(j * 2.1)
      s.line(xx, ground, xx - 2 + Math.sin(t + j), ground - (j % 9), '#279578', 0.5)
      rect(xx - 1, ground - (j % 9), 0.75, 0.5, '#75f8b9')
    }
    for (const [a, b] of lights) rect(a + Math.sin(t + a) * 5, mod(b - t * 3, 144), 1, 1, '#b3de9e')
    const mx = motes[target].x - x,
      my = motes[target].y - y
    const speed = Math.min(1, (66 * dt) / (Math.hypot(mx, my) || 1))
    x = clamp(x + (s.demo ? mx * speed : s.dx * dt * 67), 7, 152)
    y = clamp(y + (s.demo ? my * speed : s.dy * dt * 67), 20, 135)
    for (const [i, m] of motes.entries()) {
      m.x += Math.sin(t * 2 + m.phase) * dt * 10
      m.y += Math.cos(t * 2 + m.phase) * dt * 10
      s.halo(m.x, m.y, 15, '#e2ff5389')
      s.halo(m.x, m.y, 6, '#fff785b4')
      disc(m.x, m.y, 1.75, '#ffe978')
      const angle = Math.sin(t * 21 + m.phase) * 1.5
      for (const side of [-1, 1]) s.line(m.x, m.y - 0.5, m.x + side * 2.75, m.y - 1.75 - angle, white, 0.5)
      spark(m.x, m.y, gold, 3)
      if (distance(x, y, m) < 10) {
        s.gain(10, m.x, m.y)
        m.x = 20 + rand() * 119
        m.y = 28 + rand() * 93
        if (i === target) target = (target + 1) % 4
        remaining = Math.min(11, remaining + Math.max(0.8, 2.45 - s.score / 480))
      }
    }
    const bob = y - 6 + Math.sin(t * 10) * 2
    s.halo(x, y, 14, '#92ffdb50')
    sprite(x - 8, bob, moth, { w: white, y: gold, g: '#fa8f5a', k: ink }, 2)
    for (const side of [-1, 1]) {
      s.line(x, bob + 4, x + side * 2.5, bob + 0.25, white, 0.5)
      s.line(x + 2 * side, bob + 7, x + side * 7, bob + 2, '#d4654a', 0.5)
      disc(x + side * 5, bob + 3, 1.5, '#9f5542')
      disc(x + side * 5, bob + 3, 0.75, '#93ecff')
      disc(x + side * 6, bob + 10, 1, '#fe9d45')
    }
    rect(x - 0.75, bob + 5, 1.5, 6, ink)
    rect(x - 0.75, bob + 6, 1.5, 0.75, white)
    remaining -= dt
    if (remaining <= 0 && !s.demo) {
      s.hit(x, y)
      remaining = 11
    }
    s.timer = remaining / 11
  }
}

const coupe = [
  '....rrrrrrrrrr....',
  '...rwwwwwwwwwdr...',
  '..rbccccbbbbbbrd..',
  '..rbbbbbbbbbkbbr..',
  '.rrrrrrrrrrrrrrrr.',
  'rrrrrrrrrrrrrrrrrr',
  'rwwwwrrrrrrrrwwwwr',
  'rggggkkkkkkkkggggr',
  'dddddddwwwwddddddd',
  '.kkk..........kkk.',
]

export function drive(s) {
  const { rect, sky, spark, disc, sprite, rand } = s
  const buildings = range(24, (i) => [i * 7 - 3, 23 + Math.floor(rand() * 26), 5 + Math.floor(rand() * 7)])
  let lane = 1
  const traffic = [
    { lane: 0, z: 0.65 },
    { lane: 2, z: 0.07 },
    { lane: 1, z: -0.51 },
  ]
  const paint = (x, y, size, c) => {
    const at = (i, j, w, h, tint) => rect(x + (i - 9) * size, y + j * size, w * size, h * size, tint)
    at(-1, 9, 20, 1.5, '#140c2fa6')
    sprite(
      x - size * 9,
      y,
      coupe,
      { r: c, d: '#642550', k: ink, g: '#ffa234', w: white, b: '#362971', c: aqua },
      size,
    )
    at(5, 1.25, 6, 0.25, '#ffefff')
    at(3.25, 3.5, 11.5, 0.5, '#22174b')
    at(6.25, 5.5, 5.5, 0.5, '#5d2059')
    at(6.75, 6.05, 4.5, 0.25, '#d94a8f')
    at(4.75, 8, 8.5, 0.25, '#fdc3ed')
    at(8.25, 8, 2.5, 0.5, '#665caa')
    for (const side of [1, 13]) {
      at(side, 6.5, 4, 0.5, '#ff372e')
      at(side, 7.25, 4, 0.5, '#fbe3a7')
      at(side + 1.75, 6, 0.25, 2, '#672152')
      s.halo(x + (side - 7) * size, y + 7 * size, 4 * size, '#ff668068')
    }
  }
  return (dt) => {
    const { t } = s
    sky('#130939', '#ae2996', '#ff754e')
    s.halo(80, 46, 50, '#ff674ac4')
    disc(80, 46, 23, '#ffac32')
    for (let j = 0; j < 43; j++) rect(mod(j * j * 7.65, 160), 11 + mod(j * 17.2, 35), 0.5, 0.5, '#febefb9c')
    for (let i = 0; i < 5; i++) rect(56, 43 + i * 4, 48, 1 + i / 3, '#a83076')
    for (const [x, top, width] of buildings) {
      const h = top + 22 - Math.abs(x - 80) * 0.35
      rect(x, h, width, 72 - h, '#160e40')
      rect(x, h, width, 0.75, '#fb4fc1')
      rect(x + width - 0.75, h, 0.75, 72 - h, '#622689')
      rect(x + 2, h - 3, 0.5, 3, ink)
      rect(x + 2, h - 3, 0.5, 0.5, '#fc82fb')
      for (let y = h + 2; y < 62; y += 3) rect(x + width - 2.5, y, 0.75, 1.5, '#6747a0')
      for (let k = 0; k < 4; k++) if (h + k * 5 < 64) rect(x + 2, h + 3 + k * 5, 2, 2, k % 2 ? aqua : gold)
    }
    for (let j = 0; j < 81; j++) {
      const w = 14 + j * 1.1
      const stripe = mod(140 / (j + 3) + t * 4, 2) > 1
      rect(0, 63 + j, 160, 1, stripe ? '#612363' : '#431954')
      rect(80 - w, 63 + j, 2 * w, 1, stripe ? white : '#ff4396')
      rect(83 - w + j * 0.04, 63 + j, 2 * w - 6 - j * 0.08, 1, '#251444')
      if (stripe) for (const sign of [-1, 1]) rect(80 + sign * w * 0.3, 63 + j, 1 + j / 45, 1, '#ffa0eb')
    }
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const zz = mod(t * 0.42 + j / 8, 1),
          z = zz ** 2
        const px = 80 + sign * (17 + 85 * z),
          py = 63 + z * 78
        rect(px, py - 13 * z, 0.5 + z, 13 * z, '#0b1648')
        rect(px, py - 14 * z, 0.5 + z, 6 * z, aqua)
        s.halo(px, py - 14 * z, 1 + z * 6, '#27cafcaf')
      }
    }
    if (s.demo) lane = 1 + Math.sin(t * 1.65) * 0.87
    else lane = clamp(lane + s.dx * dt * 2.48, 0, 2)
    for (const [i, v] of traffic.entries()) {
      v.z += dt * (0.44 + Math.min(0.44, s.score / 690))
      if (v.z > 1.14) {
        v.z = -0.54
        v.lane = Math.floor(rand() * 3)
        if (!v.hit) s.score += 10
        v.hit = false
      }
      if (v.z < 0) continue
      const y = 65 + v.z * v.z * 62
      const x = 80 + (v.lane - 1) * (10 + (y - 63) * 0.74)
      if (y > 102 && y < 132 && Math.abs(lane - v.lane) < 0.62 && !v.hit) {
        s.hit(x, y)
        v.hit = true
      }
      if (!v.hit || s.demo) paint(x, y, v.z > 0.8 ? 2 : 1, [aqua, gold, '#ace760'][i])
    }
    const x = 80 + 48 * (lane - 1)
    if (s.visible) {
      paint(x, 111, 2, '#ff3567')
      spark(x + 12, 125, white, 2)
      for (const side of [-1, 1]) rect(x + side * 10, 131, 2, 4 + Math.sin(t * 24) * 3, aqua)
    }
  }
}
