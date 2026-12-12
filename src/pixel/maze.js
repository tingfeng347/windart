import { distance, white, ink, gold, aqua } from './ink.js'

// Rooms share the same coordinate system. Only paths, never diagonal corners,
// can be traversed. The marks at the corners are rechargeable power cells.
export const rooms = [
  [
    '#################',
    '#*....#...#....*#',
    '#.###.#.#.#.###.#',
    '#...#...#...#...#',
    '###.###.#.###.###',
    '#...#.......#...#',
    '#.#.#.##.##.#.#.#',
    '#.#.....@.....#.#',
    '#.###.#.#.#.###.#',
    '#.....#...#.....#',
    '###.#.#####.#.###',
    '#...#...#...#...#',
    '#.#####.#.#####.#',
    '#*.............*#',
    '#################',
  ],
  [
    '#################',
    '#...#.......#...#',
    '#.#.###.#.###.#.#',
    '#.#.....#.....#.#',
    '#.###.#####.###.#',
    '#*..#...#...#..*#',
    '#.#.###.#.###.#.#',
    '#.#.....@.....#.#',
    '#.###.#####.###.#',
    '#...#...#...#...#',
    '###.#.#.#.#.#.###',
    '#.....#...#.....#',
    '#.###.#####.###.#',
    '#..*.........*..#',
    '#################',
  ],
  [
    '#################',
    '#*......#......*#',
    '###.###.#.###.###',
    '#...#.......#...#',
    '#.###.#####.###.#',
    '#...#...#...#...#',
    '#.#.#.#.#.#.#.#.#',
    '#.#...#.@.#...#.#',
    '#.###.#.#.#.###.#',
    '#.....#.#.#.....#',
    '#.#####.#.#####.#',
    '#...#.......#...#',
    '###.#.#####.#.###',
    '#*......#......*#',
    '#################',
  ],
]
const themes = [
  ['#063164', '#1877bc', '#38e0ff'],
  ['#431762', '#923eaa', '#ff8eda'],
  ['#671f38', '#ce4741', '#ffb443'],
]
const moves = { left: -1, right: 1, up: -17, down: 17 }
const exits = Object.values(moves)
const col = (i) => i % 17
const row = (i) => Math.floor(i / 17)
const px = (i) => 8 + col(i) * 9
const py = (i) => 19 + row(i) * 8
const initial = (i) => ({ from: i, to: i, dir: 0, phase: 0, x: px(i), y: py(i) })
const drone = [
  '.......ww.......',
  '......wccw......',
  '.......bb.......',
  '...wwwwwwwww....',
  '..wcccccccccw...',
  '.wbbbbbbbbbbbw..',
  'cbkkkkkkkkkkkbc.',
  'cbkkwwkkkwwkkbc.',
  'cbkkwckkkwckkbc.',
  'cbkkcckkkcckkbc.',
  '.cbkkkkkkkkkbc..',
  '..cbbbbbbbbbc...',
  '...ccccccccc....',
  '....bb...bb.....',
]
const guards = [
  [
    '...r.......r....',
    '...wr.....rw....',
    '..rrrwwwwwrrr...',
    '.rrrdddddddrrr..',
    '.rrdkkkkkkkdrr..',
    'rrdkwwkkkwwkdrr.',
    'rrdkrwkkkwrkdrr.',
    'rrdkkkkkkkkkdrr.',
    'rrrdddddddddrrr.',
    'r.rrrrwwwrrrr.r.',
    'r.rrrdddddrrr.r.',
    '..rr..rrr..rr...',
    '..dd.......dd...',
    '..d.........d...',
  ],
  [
    '.w...........w..',
    '.r..r.....r..r..',
    '.rd.rwwwwwr.dr..',
    '.rrrdddddddrrr..',
    'wrrdkkkkkkkdrrw.',
    '.rrkwrkkkrwkrr..',
    '..rkwwkkkwwkr...',
    '..rdkkkkkkkdr...',
    '...rrdddddrr....',
    '...drrrrrrrd....',
    '..rrr..r..rrr...',
    '..rd...d...dr...',
    '.dd.........dd..',
    'w.............w.',
  ],
  [
    '......www.......',
    '....wwrrrww.....',
    '...wrrrrrrrw....',
    '..wrrdddddrrr...',
    '..rrdkkkkkdrr...',
    '.rrdkwwwwwkdrr..',
    '.rrdkwwkwwkdrr..',
    '.rrdkwwwwwkdrr..',
    '..rrdkkkkkdrr...',
    '..drrdddddrdd...',
    '..rrrrrrrrrrr...',
    '.rrdddddddddrr..',
    '.r..dd...dd..r..',
    'd..dd.....dd..d.',
  ],
]
function paintWalls(s, cells, level) {
  const { rect, line } = s
  const [base, mid, light] = themes[level % 3]
  rect(0, 0, 160, 144, '#020921')
  rect(3.5, 14.5, 154, 121, '#031230')
  for (let i = 0; i < cells.length; i++) {
    const x = px(i) - 4,
      y = py(i) - 4
    if (cells[i] !== '#') {
      rect(x, y, 9, 8, '#050d23')
      if ((row(i) + col(i)) % 2) rect(x, y, 9, 8, '#101f3b40')
      rect(x + 4, y, 0.25, 8, '#1c477055')
      rect(x, y + 4, 9, 0.25, '#1c477055')
      continue
    }
    rect(x, y, 9, 8, base)
    // Trace both sides of the face plate. Only external edges are lit.
    if (cells[i - 17] !== '#') {
      rect(x, y, 9, 2.25, mid)
      rect(x, y + 0.25, 9, 0.5, light)
      rect(x, y + 0.25, 9, 0.25, '#ffffff77')
      rect(x, y + 1, 9, 0.75, base)
    }
    if (cells[i + 17] !== '#') {
      rect(x, y + 6, 9, 2, mid)
      rect(x, y + 6.25, 9, 1, base)
      rect(x, y + 7.25, 9, 0.25, light)
    }
    if (col(i) === 0 || cells[i - 1] !== '#') {
      rect(x, y, 2, 8, mid)
      rect(x + 0.25, y, 0.5, 8, light)
      rect(x + 0.25, y, 0.25, 8, '#ffffff55')
      rect(x + 1, y, 0.75, 8, base)
    }
    if (col(i) === 16 || cells[i + 1] !== '#') {
      rect(x + 7, y, 2, 8, mid)
      rect(x + 7.25, y, 1, 8, base)
      rect(x + 8.25, y, 0.25, 8, light)
    }
    if (i % 3 === 0) {
      for (let k = 0; k < 3; k++) line(x + 2.75 + k * 1.25, y + 4.75, x + 3.5 + k * 1.25, y + 3, mid, 0.5)
    } else {
      const w = (i % 4) * 0.5
      rect(x + 2.5, y + 4, 4, 0.25, mid)
      rect(x + 3 + w, y + 3.25, 1.5, 1.5, '#011431')
      rect(x + 3.25 + w, y + 3.5, 1, 1, mid)
      rect(x + 3.25 + w, y + 3.5, 0.5, 0.5, light)
    }
  }
}
function paintCell(s, x, y, power) {
  const { rect, halo, disc, spark } = s
  if (power) {
    const radius = 2 + Math.sin(s.t * 5) * 0.4
    halo(x, y, 7, '#d420b69c')
    disc(x, y, radius + 0.75, '#e746bb')
    disc(x, y, radius, '#691862')
    disc(x, y, radius - 0.5, '#ffa2d4')
    spark(x, y, white, 2.65)
    rect(x - 1, y - 1, 0.5, 0.5, white)
  } else {
    rect(x - 1.25, y - 1, 2.5, 2, '#aa6626')
    rect(x - 1, y - 1.25, 2, 2.25, '#f8ba38')
    rect(x - 0.75, y - 0.75, 1.5, 1.5, gold)
    rect(x - 0.75, y - 0.75, 1, 0.75, white)
    rect(x - 0.75, y - 0.75, 0.5, 1.5, white)
  }
}
export function maze(s) {
  const { rect, sprite, halo, rand } = s
  let level = 0,
    cells,
    edges,
    hero,
    enemies,
    buffered,
    power,
    count,
    ready,
    combo,
    dash
  const start = 7 * 17 + 8
  function spawn() {
    hero = initial(start)
    enemies = [20, 13 * 17 + 13, 1 * 17 + 13].map((n, i) => ({
      ...initial(n),
      home: n,
      wait: 0.65 + i * 1.1,
    }))
    dash = 0
    power = 0
    combo = 0
    ready = 0.6
    buffered = 0
  }
  function openRoom() {
    cells = [...rooms[level % 3].join('')]
    count = cells.filter((ch) => ch === '.' || ch === '*').length
    edges = cells.map((ch, i) => (ch === '#' ? [] : exits.filter((d) => cells[i + d] !== '#')))
    spawn()
  }
  openRoom()

  function distances(target) {
    const dist = Array(cells.length).fill(999)
    const queue = [target]
    dist[target] = 0
    for (const pos of queue)
      for (const d of edges[pos]) {
        const next = pos + d
        if (dist[next] === 999) {
          dist[next] = dist[pos] + 1
          queue.push(next)
        }
      }
    return dist
  }
  function choose(current, quality) {
    const choices = edges[current.from]
    const valid = choices.length > 1 ? choices.filter((d) => d !== -current.dir) : choices
    let best = -Infinity,
      result = 0
    for (const d of valid) {
      const value = quality(current.from + d)
      if (value > best) {
        result = d
        best = value
      }
    }
    return result
  }
  function playerTurn() {
    if (s.demo) {
      return choose(hero, (next) => {
        const near = Math.min(...enemies.map((e) => distance(px(next), py(next), e)))
        return (
          (cells[next] === '.' ? 5 : cells[next] === '*' ? 10 : 0) +
          rand() * 2 +
          (power ? 0 : Math.min(0, near - 26))
        )
      })
    }
    if (edges[hero.from].includes(buffered)) {
      const dir = buffered
      buffered = 0
      return dir
    }
    return edges[hero.from].includes(hero.dir) ? hero.dir : 0
  }
  function guardTurn(g, i) {
    // Coral follows the player, Violet intercepts, Lime roams independently.
    let target = hero.to
    if (i === 1 && hero.dir)
      for (let k = 0; k < 3; k++) {
        if (edges[target].includes(hero.dir)) target += hero.dir
      }
    const dist = distances(target)
    return choose(g, (n) => (power ? dist[n] + rand() : i === 2 ? rand() : -dist[n] + rand() * 1.65))
  }
  function advance(obj, speed, turn) {
    if (obj.from === obj.to) {
      obj.dir = turn()
      if (!obj.dir) return
      obj.to += obj.dir
    }
    obj.phase += speed
    if (obj.phase >= 1) {
      obj.from = obj.to
      obj.phase -= 1
      obj.x = px(obj.from)
      obj.y = py(obj.from)
    } else {
      obj.x = px(obj.from) + (px(obj.to) - px(obj.from)) * obj.phase
      obj.y = py(obj.from) + (py(obj.to) - py(obj.from)) * obj.phase
    }
  }
  function eat() {
    const tile = cells[hero.from]
    if (tile !== '.' && tile !== '*') return
    cells[hero.from] = ' '
    count--
    s.score += 5
    if (tile === '*') {
      power = 5.5
      combo = 0
      s.gain(20, hero.x, hero.y)
    } else s.sound(count % 2 ? 515 : 672, 0.032, 'triangle')
    if (!count) {
      s.gain(250, hero.x, hero.y)
      s.lives = Math.min(5, s.lives + 1)
      level++
      openRoom()
    }
  }
  return (dt) => {
    const { t } = s
    power = Math.max(0, power - dt)
    ready = Math.max(0, ready - dt)
    for (const key in moves) if (s.tap(key)) buffered = moves[key]
    if (!buffered) for (const key in moves) if (s.down(key)) buffered = moves[key]
    if (!s.demo && buffered && buffered === -hero.dir && hero.from !== hero.to) {
      const temp = hero.from
      hero.from = hero.to
      hero.to = temp
      hero.phase = 1 - hero.phase
      hero.dir = buffered
      buffered = 0
    }
    dash = Math.max(0, dash - dt)
    if (s.demo || ready === 0) {
      if (!s.demo && (s.tap('a') || s.tap('b')) && dash === 0) {
        dash = 3.5
        s.sound(798, 0.1, 'triangle')
      }
      advance(hero, dt * (dash > 3.15 ? 14 : 6.9), playerTurn)
      eat()
      for (const [i, g] of enemies.entries()) {
        g.wait = Math.max(0, g.wait - dt)
        if (g.wait) continue
        advance(g, dt * (power ? 3.25 : 4.25 - i * 0.2 + Math.min(level * 0.27, 1.7)), () => guardTurn(g, i))
        if (distance(hero.x, hero.y, g) < 6) {
          if (power) {
            s.gain(50 * ++combo, g.x, g.y)
            Object.assign(g, initial(g.home), { wait: 2.8 })
          } else if (!s.demo && !s.shield && dash <= 3.15) {
            s.hit(hero.x, hero.y)
            if (!s.over) spawn()
            break
          }
        }
      }
    }
    s.timer = power > 0 ? power / 5.5 : null
    s.readout =
      power > 0
        ? ''
        : dash > 0
          ? (s.lang === 'zh' ? '冲刺冷却 ' : 'DASH ') + Math.ceil(dash)
          : (s.lang === 'zh' ? '关卡 ' : 'LV ') + (1 + level)
    if (s.fastForward) return
    paintWalls(s, cells, level)
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === '.' || cells[i] === '*') paintCell(s, px(i) + 0.5, py(i), cells[i] === '*')
    }
    const active = power && (power > 1 || Math.floor(t * 9) % 2)
    for (const [i, g] of enemies.entries()) {
      if (g.wait && g.wait < 2.7 && Math.floor(t * 6) % 2) continue
      const tint = active ? '#488cff' : ['#ff4265', '#dc7dff', '#acfb42'][i]
      const shade = active ? '#243980' : ['#8b123e', '#782789', '#398648'][i]
      const h = g.y + Math.sin(7 * t + i) * 0.42
      halo(g.x, g.y, 6.5, tint + '69')
      sprite(g.x - 3.5, h - 3.25, guards[i], { r: tint, d: shade, w: white, k: ink }, 0.5, g.dir < 0)
      if (active) rect(g.x - 1, h + 2.75, 2, 0.5, white)
    }
    if (s.visible) {
      const cx = hero.x + 0.5
      const light = power ? '#ff73dd' : dash > 3.15 ? gold : aqua
      halo(cx, hero.y, power ? 9 : 6, light + '88')
      if (hero.dir) {
        const dx = hero.dir === 1 ? -1 : hero.dir === -1 ? 1 : 0,
          dy = hero.dir === 17 ? -1 : hero.dir === -17 ? 1 : 0
        for (let j = 0; j < 3; j++)
          rect(
            cx + dx * (3 + j) - 0.25,
            hero.y + dy * (3 + j) - 0.25,
            0.75,
            0.75,
            light + ['bd', '78', '46'][j],
          )
      }
      sprite(cx - 3.75, hero.y - 3.5, drone, { c: light, k: ink, w: white, b: '#106abb' }, 0.5)
      rect(cx - 0.5, hero.y - 3.75, 1, 1, Math.floor(t * 8) % 2 ? gold : white)
      rect(cx - 2, hero.y + 3.5, 1, 0.5, light)
      rect(cx + 1, hero.y + 3.5, 1, 0.5, light)
    }
  }
}
