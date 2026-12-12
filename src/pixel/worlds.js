import { clamp, range, mod, distance, gold, white, aqua, ink } from './ink.js'

const bunny = [
  '...ppp.......ppp...',
  '..pwwwp.....pwwwp..',
  '..pwrwp.....pwrwp..',
  '..pwrwp.....pwrwp..',
  '..pwrwp.....pwrwp..',
  '..pwwwpppppppwwwp..',
  '.pwwwwwwwwwwwwwwwp.',
  '.pwwwwwwwwwwwwwwwp.',
  'pwwwwkkwwwwwkkwwwwp',
  'pwwwwkkwwwwwkkwwwwp',
  'pwwwwwwwkkkwwwwwwwp',
  'pwwooowwwkwwwooowwp',
  '.pdwwwwwwwwwwwwwdp.',
  '..pdddddddddddddp..',
  '..prrssrrrrrssrrp..',
  '...ppprrrrrrrppp...',
  '....pwwwdddwwwp....',
  '....pddp...pddp....',
  '.....pp.....pp.....',
]
function balloon(s, x, y) {
  s.line(x - 4, y + 1, x - 1.5, y + 8, '#92698c', 0.5)
  s.line(x + 4, y + 1, x + 1.5, y + 8, '#92698c', 0.5)
  s.rect(x - 1.5, y + 7, 3, 2.5, '#a85165')
  s.rect(x - 2, y + 7, 4, 0.75, '#ffe699')
  s.disc(x, y - 2, 5, '#ed8896')
  for (let i = -5; i < 6; i++) {
    const w = Math.min(Math.sqrt(36 - i * i), 8 - i) * 0.82
    s.rect(x - w, y - 1 + i, w * 2, 1, '#ee7d7a')
    s.rect(x - w * 0.68, y - 1 + i, w * 1.1, 1, '#fff5d1')
    s.rect(x - w * 0.39, y - 1 + i, w * 0.48, 1, '#fbae6c')
  }
}
export function cloud(s) {
  const { rect, disc, sky, sprite, rand } = s
  const clouds = range(6, (i) => ({ x: [80, 110, 62, 32, 76, 118][i], y: 130 - i * 25 }))
  let x = 80,
    y = 118,
    vy = 0,
    target = 0
  return (dt) => {
    const { t } = s
    sky('#3b69c2', '#89deeb', '#ffefb6')
    s.halo(42, 44, 37, '#fff6b8ae')
    disc(42, 44, 17, '#fbffd4')
    if (!s.fastForward)
      for (let i = 0; i < 16; i++) {
        const v = mod(i * 39 - t * 5, 196) - 19
        const h = 16 + ((i * 19) % 121)
        rect(v, h, 9 + (i % 6), 0.5, '#ffffff7d')
        rect(v - 3, h + 1, 6, 0.5, '#ffffff93')
        if (i % 3 === 0) s.spark(v, h - 4, '#fffccb', 1.5)
      }
    for (let j = 0; j < 9; j++) {
      const a = mod(55 * j - 7 * t, 203) - 24,
        b = 32 + j * 14
      for (let i = -2; i <= 2; i++) disc(a + i * 5, b + 2, 3.5 + ((i + j + 2) % 4), '#ffffff42')
      rect(a - 18, b + 1, 36, 3, '#ffffff55')
    }
    balloon(s, mod(137 - t * 3, 182) - 10, 40 + Math.sin(t) * 5)
    balloon(s, mod(35 - t * 2, 188) - 12, 117 + Math.sin(t + 1) * 6)
    if (s.demo) x += clamp(clouds[target].x - x, -dt * 120, dt * 120)
    else x = clamp(x + s.dx * dt * 113, 6, 154)
    const last = y
    vy += 419 * dt
    y += dt * vy
    for (const [i, c] of clouds.entries()) {
      if (vy > 0 && last <= c.y && y >= c.y && Math.abs(x - c.x) < 22) {
        y = c.y
        vy = -188
        s.sound(480, 0.05, 'triangle')
        target = (i + 1) % clouds.length
      }
    }
    if (y < 62) {
      const rise = 62 - y
      y = 62
      for (const [i, c] of clouds.entries()) {
        c.y += rise
        if (c.y > 152) {
          c.y -= 150
          const prev = clouds[(i + 5) % 6].x
          c.x = clamp(prev + (rand() > 0.5 ? 1 : -1) * (22 + rand() * 21), 20, 140)
          s.score += 10
        }
      }
    }
    if (y > 152) {
      s.hit(x, 137)
      const low = clouds.reduce((a, b) => (a.y > b.y ? a : b))
      x = low.x
      y = low.y - 22
      vy = 0
      target = clouds.indexOf(low)
    }
    for (const c of clouds) {
      const a = c.x,
        b = c.y
      for (let i = -2; i <= 2; i++) {
        const lift = 2 - Math.abs(i)
        const size = 4.25 + lift * 1.4
        disc(a + i * 7.25, b + 4 - lift * 0.5, size, '#748bcf')
        disc(a + i * 7.25, b + 2 - lift * 0.5, size, '#c5e1fd')
        disc(a + i * 7.25 - 0.5, b + 1 - lift * 0.5, size - 0.25, white)
        rect(a + i * 7.25 - 1.5, b + 4, 4, 1, '#d8f5ff')
      }
      rect(a - 15, b + 3, 30, 1.5, white)
      s.spark(a + 14, b - 3, '#fff378', 1.5)
      rect(a - 6, b + 5, 12, 0.5, '#a6d6f6')
    }
    if (s.visible) {
      for (let i = 0; i < 3; i++) {
        const u = mod(t * 19 + i * 3, 9)
        rect(x + 5 - s.dx * u, y - 8 + u, 1.25, 1.25, '#fffbd596')
      }
      sprite(
        x - 9,
        y - 20,
        bunny,
        { p: '#aa4276', o: '#ffc380', k: ink, w: white, r: '#e5356a', s: '#ff986d', d: '#ecd6ef' },
        1,
      )
    }
  }
}

export const temple = [
  '###############',
  '#....#........#',
  '#.##.#.#.####.#',
  '#..#...#.#....#',
  '##.#####.###.##',
  '#..#.....#....#',
  '#.##.###...##.#',
  '#....#...#.#..#',
  '#.##.#.###.##.#',
  '#..#...#......#',
  '###############',
]

export function vault(s) {
  const { rect, sprite, spark, rand } = s
  const options = []
  temple.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') options.push([i, j])
    }),
  )
  let x = 1,
    y = 1,
    time = 18,
    delay = 0,
    facing = false,
    gem = [12, 7]
  // A distance field lets the unattended explorer find the treasure too.
  function path() {
    const queue = [[...gem, 0]],
      dist = temple.map(() => Array(15).fill(999))
    for (const [i, j, d] of queue) {
      if (temple[j][i] === '#' || dist[j][i] <= d) continue
      dist[j][i] = d
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        queue.push([i + a, j + b, d + 1])
    }
    return dist
  }
  let route = path()
  return (dt) => {
    const { t } = s
    s.sky('#331530', '#492439', '#291634')
    if (!s.fastForward)
      for (let i = 0; i < 15; i++)
        for (let j = 0; j < 11; j++) {
          const px = 5 + i * 10,
            py = 22 + j * 10
          if (temple[j][i] === '#') {
            rect(px, py, 10, 10, '#963945')
            const n = (i * 19 + j * 11) % 7
            rect(px, py - 3, 10, 9.5, n < 2 ? '#e69449' : '#e8823f')
            rect(px, py - 3, 10, 1, '#ffcb77')
            rect(px, py - 2, 1, 8.5, '#b6523b')
            rect(px + 1, py - 2, 0.5, 7, '#f7ab59')
            rect(px + 9.5, py - 2, 0.5, 8.5, '#ba5739')
            rect(px + 1, py + 5.75, 8.5, 0.75, '#d16639')
            rect(px + 1, py + 7.25, 8.5, 1, '#c65342')
            rect(px + 2 + n, py + 0.5, 1, 0.75, '#bd6338')
            rect(px + 2 + n, py + 1.25, 1, 0.5, '#ffb15b')
            if (n === 2 || n === 4) {
              s.line(px + 6, py - 3, px + 4, py, '#af4c39', 0.5)
              s.line(px + 4, py, px + 5.5, py + 2, '#be5434', 0.5)
            }
          } else {
            if (temple[j - 1][i] === '#') rect(px, py, 10, 2, '#230e29')
            if (temple[j][i - 1] === '#') rect(px, py, 1.5, 7, '#230e2991')
            rect(px + 2, py + 1, 1, 0.5, '#73414c')
            if ((i * j) % 3 === 1) rect(px + 6, py + 4, 2, 0.75, '#9e5948')
          }
        }
    for (const [a, b] of [
      [10, 58],
      [150, 92],
      [60, 67],
      [110, 47],
      [80, 128],
    ]) {
      s.halo(a, b - 5, 13 + Math.sin(t * 9 + a), '#ff9d398e')
      rect(a - 1, b - 1, 2, 3, '#793c35')
      rect(a - 2, b - 2, 4, 1.5, '#452838')
      s.disc(a, b - 4, 2.2, '#ff5128')
      s.line(a - 1, b - 4, a + Math.sin(t * 10 + a), b - 8, '#ffaf28', 1.25)
      s.disc(a, b - 3.5, 1.25, white)
    }
    delay -= dt
    if (delay <= 0) {
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        if (s.demo ? route[y + b][x + a] >= route[y][x] : a * s.dx + b * s.dy !== 1) continue
        if (temple[y + b][x + a] === '#') continue
        x += a
        y += b
        if (a) facing = a < 0
        delay = s.demo ? 0.18 : 0.11
        break
      }
    }
    const px = 10 + x * 10,
      py = 27 + y * 10
    const gx = 10 + gem[0] * 10,
      gy = 27 + gem[1] * 10 + Math.sin(t * 4) * 2
    s.halo(gx, gy - 2, 12 + Math.sin(t) * 2, '#20dfffaa')
    sprite(gx - 4, gy - 5, ['..gggg..', '.gcwwcg.', 'gccccccg', '.gbccbg.', '..gbbg..', '...gg...'], {
      g: gold,
      c: aqua,
      b: '#406bdc',
      w: white,
    })
    spark(gx + 4, gy - 5, white, 1.5 + Math.sin(t * 4))
    s.halo(px, py - 4, 12, '#ffc73875')
    if (s.visible)
      sprite(
        px - 5,
        py - 9,
        [
          '..yyyyy...',
          '..yoooy...',
          'yyyyyyyyy.',
          '..kkkkp...',
          '..kwkwp...',
          '..ppppp..y',
          '.krrrrk..o',
          'ppyyyypp.o',
          '..b..b...o',
          '..k..k....',
        ],
        { y: gold, p: '#ffbb7a', k: ink, w: white, b: '#7050bd', r: '#ff584c', o: '#ad6b35' },
        1,
        facing,
      )
    if (x === gem[0] && y === gem[1]) {
      s.gain(25, px, py)
      const possible = options.filter(([i, j]) => route[j][i] > 7 && route[j][i] < 999)
      gem = possible[Math.floor(rand() * possible.length)]
      route = path()
      time = Math.min(18, time + Math.max(1.7, 5 - s.score / 145))
    }
    time -= dt
    if (time <= 0) {
      s.hit(px, py)
      time = 18
    }
    s.timer = time / 18
  }
}

export function reef(s) {
  const { rect, sky, disc, rand, line, sprite } = s
  const pearls = range(10, (i) => [rand() * 160, i * 15])
  const reefs = [
    { x: 116, y: 65 },
    { x: 212, y: 90 },
  ]
  let y = 74,
    vy = 0
  return (dt) => {
    const { t } = s
    sky('#45eed9', '#087ca2', '#032454')
    if (!s.fastForward) {
      for (let j = 0; j < 6; j++) {
        const x = 15 + j * 33 + Math.sin(0.9 * t + j) * 6
        for (let i = 0; i < 15; i++) {
          const a = x - i * 2.5
          rect(a, i * 8, 12, 8, '#e5fffc0c')
          rect(a + 3, i * 8, 2, 8, '#e5fffc0a')
        }
      }
      for (let j = 0; j < 74; j++) {
        const a = mod(43 * j - t * 13, 170) - 8,
          b = 14 + ((j * 13) % 28)
        rect(a, b, 3 + (j % 6), 0.5, '#bdfffd69')
      }
      for (let j = 0; j < 8; j++) {
        const a = mod(j * 21 - t * 17, 185) - 8,
          b = 54 + Math.sin(j + t) * 4 + j * 7
        disc(a, b, 1.75, '#0a63899e')
        rect(a - 2, b - 0.75, 6, 1.5, '#0a6389ad')
        line(a + 5, b - 1.25, a + 5, b + 1, '#0a6389ad', 0.75)
        rect(a - 1, b - 0.5, 0.5, 0.5, '#f6ffc9ae')
      }
    }
    for (let j = 0; j < 10; j++) {
      const x = mod((172 * j) / 9 - t * 9, 180) - 10
      line(x, 142, x + Math.sin(t + j) * 7, 121 + (j % 3) * 4, '#02737a', 4)
      line(x, 138, x + Math.cos(t + j) * 6, 127, '#088c86', 3)
      disc(x, 144, j % 2 ? 12 : 8, '#0d3c70')
    }
    for (const [a, b] of pearls) {
      const px = mod(a - t * 6, 160),
        py = mod(b - t * 14, 144)
      disc(px, py, 2, '#67f1ed80')
      disc(px, py, 1, '#086e98')
      rect(px - 1, py - 1, 1, 1, white)
    }
    const next = reefs.filter((r) => r.x >= 23).sort((a, b) => a.x - b.x)[0]
    const up = s.demo ? y + vy * 0.26 > (next?.y ?? 74) : s.down('a') || s.down('up')
    vy = clamp(vy + dt * (up ? -191 : 161), -88, 88)
    y = clamp(y + dt * vy, 20, 132)
    for (const rock of reefs) {
      rock.x -= dt * Math.min(72, 42 + s.score * 0.09)
      const gap = 29
      if (rock.x < -14) {
        rock.x += 192
        rock.y = 48 + rand() * 58
        rock.collected = false
      }
      for (const dir of [-1, 1]) {
        const base = rock.y + gap * dir
        const edge = dir < 0 ? 0 : 145
        rect(rock.x - 7, Math.min(edge, base), 15, Math.abs(base - edge), '#ae4163')
        for (let n = 0; n < 5; n++) {
          const z = rock.x - 6 + n * 2.75
          rect(z, Math.min(edge, base), 1.25, Math.abs(base - edge), n % 2 ? '#de535a' : '#892f5a')
          for (let k = 1; k < 6; k++) {
            const h = base + dir * (k * 15 + (n % 2) * 7)
            if (h < 0 || h > 144) continue
            disc(z, h, 1.5, '#fc7059')
            disc(z, h, 0.75, '#8c234e')
          }
        }
        for (let i = -1; i <= 1; i++) {
          const a = rock.x + i * 7
          line(a, base + dir * 16, a + i * 3, base + dir * Math.abs(i) * 6, '#f66672', 4)
          disc(a + i * 3, base + dir * Math.abs(i) * 6, 3, '#ffa66b')
          disc(a + i * 3, base + dir * Math.abs(i) * 6, 1.5, '#cd4558')
          line(a, base + dir * 12, a + i * 3, base + dir * (Math.abs(i) * 6 + 3), '#ffbc84', 0.75)
        }
      }
      if (!rock.collected) {
        s.halo(rock.x, rock.y, 14, '#78fff4ab')
        disc(rock.x, rock.y, 7, white)
        disc(rock.x, rock.y, 6, aqua)
        disc(rock.x, rock.y, 4, '#2787bc')
        disc(rock.x - 3, rock.y - 3, 2, white)
        s.spark(rock.x + 4, rock.y + 4, white, 1.5)
        if (distance(36, y, rock) < 13) {
          s.gain(15, rock.x, rock.y)
          rock.collected = true
        }
      }
      if (Math.abs(rock.x - 36) < 14 && Math.abs(y - rock.y) > gap - 8) s.hit(36, y)
    }
    if (s.visible) {
      for (let i = 0; i < 4; i++) {
        const a = mod(t * 31 + i * 6, 21)
        disc(25 - a, y + Math.sin(t * 3 + i) * 3 - a * 0.25, 1 + i * 0.25, '#cfeff872')
      }
      s.halo(36, y, 16, '#ffce6b5c')
      sprite(
        24,
        y - 8,
        [
          '...........ggggggg.......',
          '.........gggyyyywggg.....',
          '..gg....gyyyyyyyyyyyg....',
          '.gyg...gyywwwyyggggyyg...',
          '.gygg.gyywwwyygwccwgyyg..',
          '.goyggywwyyyygwccccwgyg..',
          '.goyggyyyyyyygwckkkwgyyg.',
          '..gyggyygggyygwckwkwgyyg.',
          '..gyggyyyooyygwckkkwgyyg.',
          '.goyggyyyyyyygwckkkwgyyg.',
          '.goyggoyyyyyygwccccwgyg..',
          '.gygg.goyyyyyygwccwgyyg..',
          '.gyg...gooooooyggggyyg...',
          '..g.....ggooooooyyygg....',
          '..........ggggggggg......',
        ],
        { y: gold, g: '#a5453d', w: white, k: ink, c: aqua, o: '#fc8831' },
        1,
      )
    }
  }
}
