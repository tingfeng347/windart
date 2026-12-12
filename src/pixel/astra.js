import { range, clamp, mod, white, aqua, gold } from './ink.js'

const pilot = [
  '..........ooo.......................',
  '.......ooowww.......................',
  '.......oyyyyyyo.....................',
  '......yykkwwkyyo....................',
  '.....owwbbwwbkwwo...................',
  '....oywwbbwwbkbwwo..................',
  '.....kkwwwwwwkyyyyo.................',
  '....ywykkkkkkywwwoooo...............',
  '...owwwyyywwwkyywywwwwyo............',
  '...yywyyyywwykywybkkkyyoooo.........',
  '..owkkwkkyyyykwwybccbyyyyyywwwwwyo..',
  'wwwwywwwwwwwwwwwybbbbwwwwwwwwwwwyyyy',
  'yyyyyyyyyyyyyyyyyyyyyyyyyyywwwwyyo..',
  '..oykkwkkoyyykwwyykkkyyyyyyo........',
  '...ywwyyyowwykywywwwwwyo............',
  '...oywwyyoowwkyywwyyo...............',
  '....yyykkkoooywwyyo.................',
  '......ywykyyyoowwo..................',
  '.......ywkyyyyo.....................',
  '.......yyoooo.......................',
  '.......oww..........................',
  '........yo..........................',
]
const hull = { w: white, y: '#ffe579', o: '#b88541', k: '#03142a', b: '#25628a', c: aqua }

function asteroid({ rand }, size, blue) {
  // Irregular horizontal slices and little pits keep the rock faces legible
  // even when the portrait console is viewed from a shallow angle.
  const light = blue
    ? ['#05296c', '#135cbc', '#12aff1', '#acecff']
    : ['#11283f', '#203c55', '#395c73', '#6a8da1']
  const pixels = []
  for (let j = -size; j <= size; j++) {
    const width = Math.sqrt(size * size - j * j)
    for (let i = -Math.ceil(size * 1.7); i <= size * 1.7; i++) {
      if (Math.abs(i + j * 0.45) > width * (1.42 + rand() * 0.42)) continue
      const l = 0.39 - (0.31 * j + 0.09 * i) / size + rand() * 0.26
      const pit = Math.hypot(i + size * 0.4, j + size * 0.27) < size * 0.38
      const tone = clamp(Math.floor(l * 3 + (rand() < 0.08 ? 0.9 : 0) - (pit ? 0.8 : 0)), 0, 3)
      pixels.push([i, j, light[tone]])
    }
  }
  return pixels
}

// Moving the planet under a fixed light yields bands of advancing shadow.
// Draw four rows per world unit to keep the rim clean on a large monitor.
function drawPlanet(s, x, y) {
  const { rect, halo } = s
  const pigments = ['#fdcc78', '#f5b554', '#e69236', '#c56a32', '#ffdd91', '#fff2b2']
  halo(x, y, 18, '#ffbd533a')
  const radius = 10.35
  for (let j = -41; j <= 41; j++) {
    const dy = j / 4,
      w = Math.sqrt(radius ** 2 - dy ** 2),
      north = (dy + radius) / radius
    const stripe = mod(dy + 13 + 0.53 * Math.sin(dy * 0.7), 6.25)
    const col =
      stripe < 0.6 ? 5 : stripe < 1.9 ? 4 : stripe < 3.1 ? 1 : stripe < 3.8 ? 2 : stripe < 4.6 ? 3 : 0
    const sunset = w * (0.65 - north * 0.42)
    rect(x - w, y + dy, w * 2, 0.25, pigments[col])
    rect(x + sunset, y + dy, w - sunset, 0.25, '#9b34203d')
    rect(x + w * 0.62, y + dy, w * 0.38, 0.25, '#6f293a5e')
    rect(x + w * 0.81, y + dy, w * 0.19, 0.25, '#642b4d73')
    if (j < 12) rect(x - w, y + dy, Math.min(1, w * 0.25), 0.25, '#fff3bea3')
    if (j === -8 || j === -6 || j === 18) rect(x - w * 0.7, y + dy, w * 1.5, 0.25, '#ffedb766')
  }
  for (let i = 0; i < 26; i++) {
    const v = Math.sin(i * 14.1) * 8
    rect(
      x + Math.sin(3 * i + s.t * 0.08) * Math.sqrt(84 - v * v) - 0.5,
      y + v,
      1 + (i % 4) * 0.5,
      0.25,
      i % 3 ? '#ffefacaa' : '#8f381f68',
    )
  }
  rect(x - 7.5, y - 5.75, 3.5, 0.5, '#ffffcc')
}

function paintShip(s, x, y) {
  const { sprite, line, rect, halo, t } = s
  halo(x - 16, y, 9, '#008cde80')
  for (const j of [-3, 1, 5]) {
    const plume = 6 + Math.sin(j + t * 28) * 1.6
    rect(x - 14 - plume, y + j, plume, 2.5, '#083e92')
    rect(x - 15 - plume, y + j + 0.5, plume + 1.25, 1.5, '#0c8ad4')
    rect(x - 13 - plume, y + j + 1, plume, 0.5, aqua)
    rect(x - 18, y + j + 1, 3, 0.5, white)
    for (let i = 0; i < 4; i++)
      rect(x - 20 - mod(t * 34 + i * 13 + j * 3, 7), y + j + (i % 3) * 0.75, 0.75, 0.25, '#58dfffcb')
  }
  sprite(x - 17, y - 11, pilot, hull)
  // Hand-painted panel seams, canopy reflections and navigation lights.
  for (const side of [-1, 1]) {
    const yy = (d) => y + side * d
    line(x - 9, yy(4), x - 9, yy(8), '#713722', 0.5)
    line(x - 8, yy(9), x - 6, yy(9), '#fffcc4', 0.75)
    line(x - 8, yy(8), x - 5, yy(8), '#cf8336', 0.25)
    line(x - 5, yy(6.25), x - 3, yy(4.25), '#713722', 0.5)
    line(x + 5, yy(2.25), x + 9, yy(2.25), '#a05839', 0.5)
    line(x + 9, yy(2.25), x + 11, yy(1.25), '#a05839', 0.5)
    for (let i = 0; i < 5; i++) rect(x - 14.5 + i, yy(1.5), 0.5, 0.5, '#be6c32')
    rect(x - 9.25, yy(9.5), 1, 0.5, side === -1 ? '#fc6145' : aqua)
  }
  rect(x - 7, y - 1, 3, 0.5, '#0b4166')
  rect(x - 4, y - 1, 1, 0.5, '#ff6854')
  rect(x + 3, y - 1, 10, 0.5, white)
  rect(x + 3, y + 0.5, 9, 0.5, '#b17137')
  rect(x + 14, y - 0.5, 3, 0.5, '#fffbc8')
  rect(x - 1, y - 2.25, 3.5, 2.5, '#103457')
  rect(x - 0.75, y - 2, 2.75, 1.25, '#2786ac')
  line(x - 0.5, y - 1, x + 0.5, y - 2, '#c9ffff', 0.5)
  rect(x + 2, y - 1.75, 0.5, 1, white)
}

export function astra(s) {
  const { rect, disc, spark, sprite, text, rand } = s
  const stars = range(47, () => [rand() * 160, rand() * 144, 2 + rand() * 9])
  const rocks = [
    [99, 88, 12],
    [138, 40, 3],
    [31, 122, 4],
    [124, 122, 3],
    [182, 58, 6],
  ].map(([x, y, r]) => ({ x, y, r, speed: 22 + rand() * 24, pixels: asteroid(s, r, false) }))
  const moon = asteroid(s, 5, true)
  let x = 39,
    y = 83,
    cooldown = 0,
    barrier = 0,
    rounds = [],
    elapsed = 0,
    nextUfo = 315
  s.lives = 5
  s.score = s.demo ? 2 : 0
  function respawn(rock) {
    rock.x = 187 + rand() * 36
    rock.y = 22 + rand() * 110
    rock.speed = Math.min(78, elapsed * 0.95 + 25 + rand() * 20)
  }
  function backdrop(t, demo) {
    s.sky('#030b21', '#04152b', '#010a18')
    s.halo(60, 96, 86, '#13346240')
    for (let i = 0; i < 112; i++) {
      const a = mod(i * 39.37 - t * 1.9, 160),
        b = mod(i * i * 2.73, 144)
      if (i % 13 === 0) s.halo(a, b, 2.5, '#55caff35')
      rect(a, b, 0.25 + (i % 4 === 0 ? 0.25 : 0), 0.25, i % 3 ? '#678fac99' : '#cfffff99')
    }
    for (const [sx, sy, v] of stars) {
      const px = mod(sx - t * v, 160)
      if (v > 10.25) spark(px, sy, aqua, 1)
      else rect(px, sy, 1, 1, v > 6 ? '#abeaff' : '#3d759f')
    }
    const planetX = demo ? 106 - Math.sin(t * 0.24) * 4 : 106 - mod(t * 2 + 66, 196) + 66
    drawPlanet(s, planetX, 34)
    const mx = 33 + Math.sin(t * 0.51) * 6,
      my = 38 + Math.cos(t) * 2
    s.halo(mx, my, 10, '#0b55da8c')
    for (const [i, j, c] of moon) rect(mx + i, my + j, 1, 1, c)
    s.line(mx - 11, my + 3.25, mx + 2, my - 0.75, '#b6ffff', 0.5)
    s.line(mx + 7, my - 2, mx + 11, my - 3.25, '#60e7ff', 0.5)
    for (let i = -11; i <= 11; i++) {
      if (i < 0 || i >= 8) rect(mx + i, my - i * 0.31, 1, 1, i % 2 ? aqua : white)
    }
  }
  return (dt) => {
    const { t, demo } = s
    if (!s.fastForward) backdrop(t, demo)
    if (demo) {
      x = 39 + Math.sin(t * 0.7) * 3
      y = 83 + Math.sin(t * 1.23) * 6
      rounds = [0, 1].map((i) => ({ x: 64 + mod(48 + i * 54 + t * 62, 108), y: y - 6 + i * 6 }))
    } else {
      elapsed += dt
      barrier = Math.max(0, barrier - dt)
      if (s.tap('b') && !barrier) {
        barrier = 7
        s.sound(832, 0.24, 'sine')
      }
      s.charge = 1 - barrier / 7
      x = clamp(x + s.dx * dt * 70, 20, 139)
      y = clamp(y + s.dy * dt * 70, 25, 133)
      cooldown -= dt
      if (s.down('a') && cooldown <= 0) {
        rounds.push({ x: x + 17, y })
        cooldown = 0.19
        s.sound(330, 0.05, 'triangle')
      }
      for (const shot of rounds) shot.x += dt * 150
    }
    for (const rock of rocks) {
      if (!demo) rock.x -= dt * rock.speed
      const rx = demo ? rock.x - Math.sin(t * 0.65) * 4 : rock.x
      const ry = rock.y + Math.sin(t * 1.4 + rock.r) * 2
      if (rock.x < -21) respawn(rock)
      if (!s.fastForward) {
        for (const [i, j, c] of rock.pixels) {
          rect(rx + i, ry + j, 1, 1, c)
          if ((i * 3 + j * 7) % 5 === 0) rect(rx + i, ry + j, 0.75, 0.25, '#9dd2ef4f')
          if ((i + j * 3) % 4 === 0) rect(rx + i + 0.5, ry + j + 0.25, 0.5, 0.75, '#03091b4d')
        }
        if (rock.r >= 6)
          for (const [dx, dy, sz] of [
            [0.5, 0.24, 2],
            [0.84, -0.34, 1],
            [-0.35, -0.35, 2.5],
            [-1, 0.12, 1.5],
          ]) {
            const cx = rx + dx * rock.r,
              cy = ry + dy * rock.r
            disc(cx, cy + 0.5, sz, '#8ab3cd67')
            disc(cx, cy, sz, '#081c32bc')
            disc(cx - 0.25, cy - 0.5, sz * 0.6, '#07132a92')
          }
      }
      if (demo) continue
      const touches = (px, py, r) => Math.hypot((px - rx) / 1.53, py - ry) < r + rock.r
      const hit = rounds.find((shot) => !shot.hit && touches(shot.x, shot.y, 1))
      if (hit) {
        hit.hit = true
        s.gain(10 + rock.r, rx, ry)
        respawn(rock)
      } else if (touches(x, y, 7)) {
        if (barrier > 5) s.burst(rx, ry, aqua)
        else s.hit(x, y)
        respawn(rock)
      }
    }
    rounds = rounds.filter((shot) => shot.x < 164 && !shot.hit)
    for (const shot of rounds) {
      rect(shot.x - 4, shot.y, 5, 1, '#1bc1ff')
      rect(shot.x - 1, shot.y, 2, 1, white)
    }
    if (s.visible && !s.fastForward) paintShip(s, x, y)
    if (barrier > 5 && !s.fastForward) {
      for (let j = 0; j < 90; j++) {
        const a = t * 1.8 + (j * Math.PI) / 45
        const dx = 20 * Math.cos(a),
          dy = 14 * Math.sin(a)
        rect(x + dx, y + dy, 0.75, 0.75, j % 7 === 0 ? white : aqua)
      }
      s.halo(x, y, 19, '#38f8ff55')
    }
    const approaching = s.score < nextUfo
    const countdown = demo ? 315 : Math.max(0, nextUfo - s.score)
    if (s.lang === 'zh' && !demo)
      s.caption(
        approaching ? '飞碟还差 ' + countdown + ' 分' : '飞碟出现',
        approaching ? 34 : 20,
        14,
        white,
        6,
      )
    else text(approaching ? 'UFO IN ' + countdown : 'UFO', 6, 11, white, 1, false, 2)
    if (!demo && !approaching) {
      const ux = 124 + Math.cos(elapsed) * 16,
        uy = 72 + Math.sin(elapsed * 2) * 46
      disc(ux, uy - 4, 5, aqua)
      rect(ux - 12, uy, 25, 4, gold)
      for (let i = -8; i <= 8; i += 4) rect(ux + i, uy + 2, 2, 2, white)
      if (rounds.some((shot) => Math.hypot(shot.x - ux, shot.y - uy) < 10)) {
        s.gain(50, ux, uy)
        s.lives = Math.min(5, s.lives + 1)
        nextUfo = s.score + 315
      } else if (barrier <= 5 && Math.hypot(x - ux, y - uy) < 17) s.hit(x, y)
    }
  }
}
