import { aqua, clamp, gold, ink, mod, white } from './ink.js'

// [left edge, top, width, features] in world pixels. B = seed block,
// S = patrolling slug, C = rest lantern (checkpoint). Platforms are one-way.
const trails = [
  [
    [0, 113, 145, 'BS'],
    [171, 96, 70],
    [268, 76, 58],
    [346, 110, 116, 'CS'],
    [494, 101, 70, 'B'],
    [586, 82, 54],
    [666, 107, 122, 'S'],
  ],
  [
    [0, 118, 89, 'B'],
    [114, 90, 58],
    [201, 65, 58],
    [286, 108, 96, 'S'],
    [421, 90, 66, 'C'],
    [518, 72, 64, 'S'],
    [600, 115, 80, 'B'],
    [721, 94, 102, 'S'],
  ],
  [
    [0, 116, 108, 'BS'],
    [152, 96, 48],
    [236, 68, 52],
    [328, 113, 70, 'S'],
    [439, 95, 70, 'CB'],
    [552, 68, 43],
    [645, 103, 69, 'S'],
    [765, 82, 45],
    [852, 106, 101, 'S'],
  ],
]

const biomes = [
  {
    sky: ['#47bde3', '#aaf1de', '#fffbb1'],
    sun: '#fff9c8',
    layers: ['#77c9b4', '#56b5a1', '#33898c', '#146072', '#153e54'],
    grass: ['#def87c', '#6dce61', '#259355'],
    soil: ['#875049', '#57354a', '#392a48'],
  },
  {
    sky: ['#d65d7d', '#ffb27a', '#ffe18d'],
    sun: '#fff4a3',
    layers: ['#f0a478', '#d57971', '#995275', '#703d69', '#412f60'],
    grass: ['#fff084', '#f8aa42', '#dc5e32'],
    soil: ['#964740', '#5e324c', '#392042'],
  },
  {
    sky: ['#282965', '#616ad3', '#f58fbf'],
    sun: '#fff9db',
    layers: ['#8f79bf', '#6963ab', '#3a4786', '#25306a', '#151c4a'],
    grass: ['#bcffff', '#54ced1', '#2980a3'],
    soil: ['#65559c', '#3e3e7f', '#231d56'],
  },
]

// Two pixels per logical unit for the squirrel, with extra highlights on
// the eyes and scarf. Collision dimensions remain the same in every view.
const squirrel = [
  '..................kk......kk....',
  '.................kokk....krk....',
  '................kkoookkkkrok....',
  '.......kkkk.....kowohoohhoork...',
  '.....kkwwwwk....kwhhhhhoooork...',
  '....kwwwwwwwk..khhhoooohooooork.',
  '...kwwwwhwwwk..khhooooohoooookk.',
  '...kwwwoohwwk..khooohoowwwookkk.',
  '..kwwhooookkk..kooohoowwkkwoook.',
  '..khooooohrk...kroohoowwkwowwkkk',
  '.khooooohrkk...krrooooowkkwwwwdk',
  '.khoorrrrkk.....krrooowwwwwwwkk.',
  '.koorrroork......krrrowwwwwwkk..',
  '.korrkoohok.......kkkwwwwwkk....',
  '.korrkrrhok.....kgggggggggkk....',
  '..korrkrrrk...kgggggggggllkk....',
  '..korrkkrrkk.kggkkllglllkrrkk...',
  '...korrkkrrk..kkroohwwwhkoook...',
  '...korrkkrrkk.kkroookwwrkkhhk...',
  '....korrkrrrokkrooooorkwwkkk....',
  '.....korrroooorroooookwwwk......',
  '......kkrrroorrrkkrrrwwwk.......',
  '........kkrrrkkroohkkwwk........',
  '..........kkkkkorrroook.........',
  '..............kkkkkkkkk.........',
]
const squirrelColors = {
  k: '#301936',
  o: '#f37528',
  r: '#bc392d',
  w: '#fff4d7',
  h: '#ffb653',
  g: '#acfa45',
  l: '#52b84b',
  d: '#511832',
}
const slug = [
  '.....kk..........kk.....',
  '....kllk........kllk....',
  '....kplk........kplk....',
  '.....kk..........kk.....',
  '.....k..kkkkkkkk..k.....',
  '.....kkklllllllkkk......',
  '....kplllpppppplllkk....',
  '...kplppwwwpppwwwpppk...',
  '...kplppwkkpppwkkpppk...',
  '..kpppppwkkpppwkkppppk..',
  '.kpppppppppppppppppppk..',
  'kppddppppppkkkpppddpppk.',
  'kuuuddddpppppppdddduuuuk',
  '.kddddduuuuuuuuuudddduk.',
  '..kkkkkkkkkkkkkkkkkkkk..',
]
const slugColors = { k: '#211334', p: '#dc4796', l: '#ff9ccd', w: white, u: '#662c73', d: '#962e80' }

// Scenery is indexed by world position rather than the gameplay RNG. This
// keeps every leaf stable while the camera scrolls and during fast replay.
const noise = (n) => mod(Math.sin(n * 17.223 + 2.7) * 732.49, 1)
function paintForest(s, biome, stage, camera) {
  const { rect, line, spark, disc, sky, halo, t } = s
  const [mist, ridge, far, near, shadow] = biome.layers
  sky(...biome.sky)
  const sun = 117 - camera * 0.041
  halo(sun, 39, 54, '#fff6b8a1')
  halo(sun, 39, 26, '#fff6b8a1')
  disc(sun, 39, 13, biome.sun)
  if (stage === 2) {
    for (let i = 0; i < 74; i++) {
      const x = mod(i * 43 - camera * 0.08, 160),
        y = 14 + ((i * 27) % 52)
      if (i % 8 === 0) spark(x, y, white, 1.2)
      else rect(x, y, 0.5, 0.5, white)
    }
    for (let i = 0; i < 8; i++)
      disc(sun - 5 + noise(i) * 11, 32 + noise(i + 27) * 14, noise(i + 3) * 2, '#ccbbd586')
  }
  for (let i = 0; i < 8; i++) {
    const x = mod(i * 87 - camera * 0.13 - t * 1.5, 222) - 50,
      y = 25 + ((i * 17) % 38)
    for (let k = 0; k < 5; k++) {
      const a = noise(k + 7 * i) * 11
      rect(x + a, y - k * 1.25, 24 + a - k * 4, 1.25, k === 4 ? '#fffdea9f' : '#fff7dd73')
    }
    rect(x - 4, y + 2.5, 22, 0.5, '#fcf9e1a5')
    rect(x + 37, y, 5, 0.75, '#fcf9e1a5')
  }
  // Distant peaks and a pair of forested ridges.
  for (let x = 0; x < 160; x += 0.5) {
    const u = x + camera * 0.11
    const peak =
      46 + Math.abs(mod(u, 64) - 33) * 0.6 + Math.sin(u * 0.51) * 1.5 + noise(Math.floor(u * 2)) * 0.7
    rect(x, peak, 0.5, 50, '#e8ffec4b')
    rect(x, peak + 1.5, 0.5, 50, '#86c6c345')
  }
  for (let i = 0; i < 2; i++) {
    const offset = Math.round(camera * (0.15 + i * 0.1) * 2) / 2
    for (let j = 0; j < 160; j += 0.5) {
      const d = j + offset + 43 * i
      const hill = Math.sin(d * 0.059) * 10 + Math.sin(d * 0.15) * 4 + Math.sin(d * 1.62) * 0.5
      const y = 63 + i * 18 + hill - noise(d) * 2
      rect(j, y, 0.5, 144 - y, i ? ridge : mist)
      if (d % 2 === 0) {
        const ht = noise(d + 3) * 4.5
        rect(j, y - ht, 0.5, ht + 1, i ? ridge : mist)
        rect(j - 0.5, y - ht * 0.6, 1.5, ht * 0.5, i ? ridge : mist)
      }
    }
    s.gradient(0, 60 + i * 19, 160, 27, ['#fff1aa00', '#ffebaa29', '#ffebaa00'])
  }
  // Layered cedars. Branches hang over their own shadows.
  for (let k = 0; k < 2; k++) {
    const gap = k ? 31 : 18,
      scroll = Math.round(camera * (k ? 0.55 : 0.33) * 4) / 4
    const bark = k ? near : far
    for (let j = Math.floor(scroll / gap) - 1; j * gap - scroll < 184; j++) {
      const x = j * gap - scroll,
        y = 49 + mod(j * 17, 27) + k * 12
      const lean = noise(j) * 1.4
      rect(x - 1, y, 2.25, 144 - y, bark)
      rect(x - 0.75, y + 20, 0.5, 63, '#ffed991a')
      for (let branch = 0; branch < 6; branch++) {
        const w = 2.5 + branch * 1.45 + k * 1.8
        const h = y + branch * 5.5
        const cx = x + lean - branch * 0.16
        for (let d = 0; d < w; d += 0.75) {
          const a = noise(j * 13 + branch * 23 + d)
          const drop = d * 1.28 + a * 2
          rect(cx - d, h + drop, d * 2 + 1, 3.5, bark)
          rect(cx - d, h + drop, 0.5, 1.25, '#d4ffac2e')
          if (d > w * 0.6) {
            rect(cx - d + 0.75, h + drop + 2, 0.5, 2 + a * 2, bark)
            rect(cx + d, h + drop + 2, 1, 1 + a * 3, bark)
          }
        }
        line(cx - 1, h + w * 1.3 + 1, cx + w * 0.8, h + w * 1.36 + 2, '#092a423d', 0.5)
      }
    }
  }
  // Thin diagonal light shafts fall between the two tree layers.
  for (let i = 0; i < 5; i++) {
    const x = mod(i * 57 - camera * 0.21, 205)
    for (let y = 18; y < 115; y += 1) {
      rect(x - y * 0.47, y, i % 2 ? 4 : 10, 1, '#fffdaf10')
      rect(x - y * 0.47 + 13, y, 1, 1, '#fffdaf0c')
    }
  }
  rect(0, 120, 160, 24, near)
  for (let j = 0; j < 11; j++) {
    const x = mod(j * 21 - camera * 0.67, 210) - 22,
      y = 123 + Math.sin(j * 45) * 7
    disc(x, y, 11, shadow)
    for (let n = 0; n < 12; n++) {
      const a = ((n + 1) * Math.PI) / 13
      const dx = x + Math.cos(a) * 10,
        dy = y - Math.sin(a) * 11
      disc(dx, dy, 1 + noise(j + n) * 2, shadow)
      rect(dx, dy - 1, 1, 0.5, '#a6eec558')
    }
  }
  rect(0, 126, 160, 18, shadow)
  for (let n = 0; n < 2; n++) {
    const x = mod(n * 99 - camera * 0.63, 198) - 15
    rect(x, 0, 4.5, 27, near)
    line(x + 1, 25, x + 16, 13, near, 2)
    for (let j = 0; j < 6; j++) {
      const h = 10 + Math.abs(Math.sin(n + j)) * 8
      const dx = x + j * 8 - 14
      disc(dx, h - 6, 9, shadow)
      for (let q = 0; q < 7; q++) {
        const xx = dx + q * 1.5 - 3.5,
          end = h + noise(q + 9 * j) * 5
        rect(xx, h - 4, 1.75, end - h + 4, shadow)
        rect(xx, end, 1, 0.75, near)
      }
      const vine = h + noise(j * 2 + n) * 13
      rect(dx + 3, h, 0.5, vine - h, near)
      for (let l = h + 2; l < vine; l += 2.5) rect(dx + 2.75 + Math.sin(l) * 0.8, l, 1.5, 0.75, far)
    }
  }
  for (let i = 0; i < 32; i++) {
    const x = mod(i * 43 - camera * 0.75 + 4 * Math.sin(t + i), 160)
    const y = 40 + mod(i * 21 - t * 4, 77)
    if (Math.sin(t * 4 + i) > 0.9) {
      halo(x, y, 3, '#fff59f7a')
      spark(x, y, biome.grass[0], 1.5)
    } else rect(x, y, 0.5, 0.5, biome.grass[0])
  }
}

export function mossbound(s) {
  const { rect, sprite, spark, text, disc, line } = s
  let stage, platforms, pods, slugs, coins, flag, goal, checkpoint
  let x, y, vx, vy, facing, coyote, grace, buffered, jumps, camera
  let standing, clearTime, bonus, doubledAt, time
  function spawn() {
    x = checkpoint.x
    standing = checkpoint.land
    y = standing.y
    vx = vy = buffered = jumps = 0
    facing = 1
    grace = 0.2
    coyote = 0.09
    doubledAt = -1
    camera = clamp(x - 50, 0, goal - 125)
  }
  function start(number) {
    stage = number
    s.level = number + 1
    clearTime = time = 0
    bonus = null
    platforms = trails[stage].map(([x, y, w, features = '']) => ({ x, y, w, features }))
    goal = platforms.at(-1).x + platforms.at(-1).w - 35
    checkpoint = { x: 24, land: platforms[0] }
    coins = []
    pods = []
    slugs = []
    for (const [i, p] of platforms.entries()) {
      const mid = p.x + p.w / 2
      if (p.features.includes('B')) {
        pods.push({ x: Math.round(mid) - 6, y: p.y - 35, w: 12, used: false, bump: 0 })
      }
      if (p.features.includes('S')) {
        const home = mid + (p.features.includes('B') ? p.w * 0.27 : 0)
        slugs.push({ home, x: home, y: p.y, radius: Math.min(17, p.w * 0.13) })
      }
      if (p.features.includes('C')) flag = { x: p.x + 10, land: p }
      if (i === 0) coins.push({ x: 45, y: p.y - 12 })
      const next = platforms[i + 1]
      if (!next) continue
      const edge = p.x + p.w
      for (let j = 0; j < 5; j++) {
        const u = j / 4
        coins.push({
          x: edge - 10 + (next.x - edge + 20) * u,
          y: p.y + (next.y - p.y) * u - 13 - Math.sin(u * Math.PI) * 22,
        })
      }
    }
    spawn()
  }
  start(0)

  function leap() {
    const double = jumps === 1
    vy = double ? -175 : -187
    if (double) {
      doubledAt = time
      s.burst(x - camera, y, aqua)
    }
    s.sound(double ? 610 : 432, 0.07, 'triangle')
    jumps++
    standing = null
    coyote = buffered = 0
  }

  function demoJump() {
    if (standing) {
      if (standing.x + standing.w - x < 9) return true
      if (pods.some((p) => !p.used && p.x - x > 3 && p.x - x < 7 && p.y < y)) return true
      return slugs.some((m) => !m.dead && m.y === y && m.x > x && m.x - x < 22)
    }
    if (jumps !== 1 || vy <= 18) return false
    return !platforms.some((p) => x + 9 >= p.x && x + 29 < p.x + p.w && p.y >= y)
  }

  function physics(dt) {
    time += dt
    const steer = s.demo ? 1 : s.dx
    if (steer) facing = steer
    // A short input queue and ledge grace make jumps forgiving on touch.
    if (standing) coyote = 0.09
    else coyote -= dt
    if (coyote <= 0 && !jumps) jumps = 1
    if (s.demo && demoJump()) buffered = 0.1
    if (buffered > 0 && jumps < 2) leap()
    buffered -= dt
    grace -= dt
    const pace = !s.demo && s.down('b') ? 106 : 76
    vx += clamp(steer * pace - vx, -dt * 650, dt * 650)
    if (!s.demo && !s.down('a') && !s.down('up') && vy < -111) vy = -111
    x = clamp(x + vx * dt, 5, goal + 7)
    const prior = y
    vy = Math.min(vy + dt * 480, 238)
    y += vy * dt
    if (y < 27) {
      y = 27
      vy = 0
    }
    standing = null
    for (const land of platforms.concat(pods)) {
      if (x < land.x - 3 || x > land.x + land.w + 3) continue
      if (vy >= 0 && prior <= land.y && y >= land.y) {
        standing = land
        y = land.y
        jumps = vy = 0
      } else if (land.used != null && vy < 0 && prior - 12 >= land.y + 12 && y - 12 < land.y + 12) {
        y = land.y + 24
        vy = 38
        land.bump = 0.17
        if (!land.used) {
          land.used = true
          bonus = { x: land.x + 6, y: land.y, t: time }
          s.gain(50, land.x + 6 - camera, land.y)
        }
      }
    }
    for (const m of slugs) {
      if (m.dead) continue
      m.x = m.home + Math.sin(time * (1.6 + stage * 0.3) + m.home) * m.radius
      if (Math.abs(x - m.x) > 8 || y < m.y - 8 || y > m.y + 10) continue
      if (vy > 0 && prior <= m.y - 7) {
        m.dead = true
        vy = -143
        jumps = 1
        s.gain(100, m.x - camera, m.y - 5)
      } else if (!s.demo && s.shield === 0 && grace < 0) {
        s.hit(x - camera, y - 7)
        vx = x > m.x ? 62 : -62
        vy = -122
        jumps = 1
      }
    }
    if (y > 158) {
      s.hit(x - camera, 139)
      if (!s.over) spawn()
    }
    const target = clamp(x - 54, 0, goal - 125)
    camera += (target - camera) * (1 - Math.exp(-dt * 12))
    if (checkpoint !== flag && x >= flag.x && standing === flag.land) {
      checkpoint = flag
      s.sound(960, 0.14, 'triangle')
      s.burst(flag.x - camera, flag.land.y - 23, aqua)
    }
    for (const coin of coins) {
      if (coin.taken || Math.abs(coin.x - x) > 7 || Math.abs(coin.y - y + 7) > 10) continue
      coin.taken = true
      s.gain(10, coin.x - camera, coin.y)
    }
    if (x >= goal - 3 && standing === platforms.at(-1)) {
      clearTime = 0.001
      s.gain(250 * (stage + 1), goal - camera, y - 12)
    }
  }

  function drawLand(land, biome, scroll) {
    const left = land.x - scroll,
      right = left + land.w,
      top = land.y
    if (left > 160 || right < 0) return
    const [sunlit, moss, fronds] = biome.grass
    const [clay, soil, stone] = biome.soil
    rect(left, top, land.w, 144 - top, stone)
    rect(left + 1, top, land.w - 2, 144 - top, soil)
    for (let i = left + 1; i < right - 5; i += 7) {
      if (i < -7 || i > 159) continue
      const tile = i + scroll
      const hash = mod(tile * tile + tile * 3, 37) % 13
      const depth = hash % 4
      rect(i, top + 5, 6, 5 + depth, clay)
      for (let j = top + 12 + (hash % 9); j < 144; j += 11 + (hash % 5)) {
        rect(i, j, 4, 3, stone)
        rect(i + 2, j + 2, 4, 3, stone)
        rect(i + 3, j + 5, 2, 1, clay)
      }
      rect(i, top + 4, 5, 3 + depth, fronds)
      rect(i, top + 2, 2, 5 + depth, moss)
      if (hash % 3 === 0) {
        rect(i + 2, top - 3, 2, 4, moss)
        rect(i + 1, top - 4, 1, 2, sunlit)
        rect(i + 4, top - 2, 1, 2, sunlit)
      }
      if (hash === 5) {
        rect(i + 3, top - 6, 1, 6, moss)
        disc(i + 3, top - 6, 2, '#fc6586')
        rect(i + 3, top - 7, 1, 2, gold)
      }
    }
    rect(left - 1, top + 1, land.w + 2, 4, fronds)
    rect(left - 1, top + 1, land.w + 2, 3, moss)
    rect(left, top, land.w, 2, sunlit)
    for (let col = 1; col < land.w - 1; col += 1.5) {
      const xx = left + col
      if (xx < -1 || xx > 161) continue
      const f = noise(col + land.x)
      rect(xx, top + 0.25, 1, 0.5, '#f2ffbe')
      rect(xx, top + 1.25 + f * 2, 1 + f, 0.5, fronds)
      if (f > 0.31) {
        line(xx, top - 1.2 - f * 1.6, xx + 0.75, top, moss, 0.5)
        rect(xx - 0.25, top - 1.7 - f * 1.6, 0.75, 0.75, sunlit)
      }
      if (f > 0.79) {
        rect(xx, top + 3, 0.75, f * 7, fronds)
        rect(xx - 0.5, top + 6, 1.75, 1, moss)
      }
      for (let y = top + 8 + f * 5; y < 144; y += 7.5) {
        const a = noise(col + y)
        rect(xx, y, 1 + a * 1.5, 0.75, a > 0.52 ? '#ef9b613a' : '#1c193654')
        if (a > 0.65) rect(xx, y + 0.75, 1, 0.75, '#ffa3754a')
      }
    }
    if (land.w >= 80) {
      sprite(
        left + 6,
        top - 7,
        ['..rrr....', '.rwwrr...', 'rrrwrwr..', 'rrrrrrr..', '..ww..rrr', '..ww.rwrr', '..ww..ww.'],
        { r: '#ff715a', w: white },
      )
    }
  }

  function coinAt(cx, cy) {
    const w = Math.round(Math.abs(Math.cos(time * 5 + cx * 0.03)) * 2)
    rect(cx - w - 1, cy - 3, w * 2 + 3, 7, '#8c4b16')
    rect(cx - w, cy - 4, w * 2 + 1, 8, '#e9871c')
    rect(cx - w, cy - 3, w * 2 + 1, 6, gold)
    rect(cx - w, cy - 3, 1, 4, white)
    rect(cx - w, cy - 3, w * 2 + 0.5, 0.5, '#ffffc2')
    if (w > 1) {
      rect(cx - 0.25, cy - 2, 1.5, 4, '#e88e21')
      rect(cx - 0.25, cy - 1.75, 0.75, 3.25, '#fff1a0')
      rect(cx + w, cy - 2.5, 0.75, 5, '#f9af22')
      spark(cx - w, cy - 2, white, 1.25)
    }
  }

  function drawMarkers(scroll) {
    const gx = goal - scroll,
      gy = platforms.at(-1).y
    const fx = flag.x - scroll,
      fy = flag.land.y
    if (fx >= -6 && fx < 166) {
      rect(fx - 1, fy - 20, 3, 20, ink)
      const active = checkpoint === flag
      if (active) disc(fx, fy - 21, 9, '#87f3fc57')
      disc(fx, fy - 21, 5, ink)
      disc(fx, fy - 21, 3, active ? aqua : '#83a6b6')
      if (active) spark(fx, fy - 21, white, 2)
    }
    if (gx > 179) return
    // A glowing arch grown from two trees marks the end of a trail.
    disc(gx, gy - 22, 14, ink)
    rect(gx - 14, gy - 22, 29, 22, ink)
    disc(gx, gy - 22, 11, '#4ee6c1')
    rect(gx - 11, gy - 22, 23, 22, '#4ee6c1')
    disc(gx, gy - 22, 9, '#117a7f')
    rect(gx - 9, gy - 22, 19, 22, '#117a7f')
    for (let i = 0; i < 6; i++) {
      disc(gx - 13 + i * 5, gy - 31 - Math.sin(i * 0.64) * 5, 4, biomes[stage].grass[1])
      spark(gx - 7 + i * 3, gy - 3 - mod(time * 13 + i * 7, 23), white, 1)
    }
    spark(gx, gy - 35, gold, 3)
  }

  function drawScene() {
    const biome = biomes[stage],
      scroll = Math.round(camera * 4) / 4
    paintForest(s, biome, stage, scroll)
    for (const p of platforms) drawLand(p, biome, scroll)
    drawMarkers(scroll)
    for (const p of pods) {
      const left = p.x - scroll,
        top = p.y - Math.sin((p.bump / 0.17) * Math.PI) * 3
      if (left < -12 || left > 160) continue
      rect(left, top, 12, 12, ink)
      rect(left + 1, top + 1, 10, 10, p.used ? '#775054' : '#f57925')
      rect(left + 1, top + 1, 10, 2, p.used ? '#a86d59' : gold)
      rect(left + 1.25, top + 1.25, 9.5, 0.5, '#fff0ad')
      rect(left + 1, top + 2, 0.5, 8, '#ffe270')
      rect(left + 2, top + 10, 9, 0.75, '#743433')
      for (const dx of [2, 9]) for (const dy of [2, 9]) rect(left + dx, top + dy, 1, 1, '#4c2132')
      if (!p.used) {
        sprite(left + 3, top + 3, ['....gg', '..ggg.', '.ggg..', '..w...', '.www..', 'wwwww.', '.www..'], {
          g: '#c9ff4c',
          w: white,
        })
      } else rect(left + 5, top + 5, 2, 2, ink)
    }
    for (const c of coins) {
      if (!c.taken && c.x > scroll - 5 && c.x < scroll + 165) {
        coinAt(c.x - scroll, c.y + Math.sin(time * 4 + c.x) * 1.5)
      }
    }
    if (bonus && time - bonus.t < 0.55) {
      const phase = (time - bonus.t) / 0.55
      coinAt(bonus.x - scroll, bonus.y - 6 - 16 * Math.sin(phase * Math.PI))
      text('+50', bonus.x - scroll, bonus.y - 18 - phase * 12, white, 1, true)
    }
    for (const m of slugs) {
      if (m.dead || m.x < scroll - 6 || m.x > scroll + 166) continue
      const wiggle = Math.sin(time * 11 + m.home) > 0
      sprite(
        m.x - scroll - 6,
        m.y - 8 - (wiggle ? 1 : 0),
        slug,
        slugColors,
        0.5,
        Math.cos(time * 1.6 + m.home) < 0,
      )
      rect(m.x - scroll - 5, m.y - 1, 10, 1, '#63134f')
    }
    if (s.visible) {
      const cx = Math.round((x - scroll) * 4) / 4,
        cy = Math.round(y * 4) / 4,
        run = Math.abs(vx) > 12
      const stride = standing && run ? Math.round(Math.sin(time * 25) * 2) : 0
      const hop = !standing ? (vy < 0 ? 1 : 0) : Math.abs(stride) === 2 ? 1 : 0
      if (time - doubledAt < 0.18) {
        const spread = (time - doubledAt) * 32
        rect(cx - 8 - spread, cy + spread, 6, 1, aqua)
        rect(cx + 2 + spread, cy + spread, 6, 1, aqua)
      }
      if (Math.abs(vx) > 84) {
        for (let j = 0; j < 5; j++) {
          const off = 9 + mod(time * 67 + j * 5.5, 13)
          rect(cx - facing * off, cy - 2 - j * 2, 1.5 + j * 0.5, 0.5, '#ebffe9c2')
        }
      }
      sprite(cx - 8, cy - 14 - hop, squirrel, squirrelColors, 0.5, facing < 0)
      rect(cx - 3 - stride, cy - 2 - hop, 3, 2, ink)
      rect(cx + 1 + stride, cy - 2, 3, 2, ink)
      if (run) rect(cx - (facing > 0 ? 7 : -3), cy - 6 + Math.sin(time * 17), 5, 2, '#b1f959')
    }
  }

  function celebrate() {
    const final = stage === trails.length - 1
    rect(25, 47, 110, 42, ink)
    rect(26, 48, 108, 40, biomes[stage].grass[0])
    rect(27, 49, 106, 38, ink)
    if (s.lang === 'zh') s.caption(final ? '通关' : '过关', 80, 61, gold, 14)
    else text(final ? 'YOU WIN' : 'CLEAR', 80, 56, gold, 2, true, 2)
    if (!final) text('+' + (stage + 1) * 250, 80, 76, white, 1, true)
    else if (s.lang === 'zh') s.caption('按 A 键重玩', 80, 78, white, 10)
    else text('A  /  REPLAY', 80, 76, white, 1, true)
  }

  return (dt) => {
    if (clearTime > 0) {
      const note = Math.floor(clearTime / 0.14)
      clearTime += dt
      if (note < 3 && Math.floor(clearTime / 0.14) > note) s.sound([740, 880, 1100][note], 0.12, 'triangle')
      if (stage < trails.length - 1 && clearTime > 1.45) start(stage + 1)
      else if (stage === trails.length - 1 && (s.demo ? clearTime > 1.7 : clearTime > 0.4 && s.tap('a'))) {
        s.lives = 3
        s.score = s.shield = 0
        start(0)
      }
    } else {
      if (!s.demo && (s.tap('a') || s.tap('up'))) buffered = 0.13
      // Substep to avoid missing a 1px edge or a stomp at low frame rates.
      const steps = Math.max(1, Math.ceil(dt * 120))
      for (let i = 0; i < steps && !s.over && !clearTime; i++) physics(dt / steps)
      for (const pod of pods) pod.bump = Math.max(0, pod.bump - dt)
    }
    if (s.fastForward) return
    drawScene()
    if (clearTime) celebrate()
  }
}
