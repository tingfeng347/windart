import { clamp, random } from './math.js'

export const stations = [
  ['山顶', 'Summit'],
  ['学园', 'Campus'],
  ['灯塔', 'Beacon'],
  ['风车', 'Windmill'],
  ['中央', 'Central'],
  ['港湾', 'Harbour'],
  ['果园', 'Orchard'],
  ['花町', 'Blossom'],
  ['码头', 'Pier'],
].map(([zh, en], i) => ({ zh, en, x: i % 3, y: Math.floor(i / 3) }))
export const routes = [
  { zh: '珊瑚线', en: 'Coral line', color: '#e94136', ink: '#a32221' },
  { zh: '海风线', en: 'Ocean line', color: '#2369dc', ink: '#204998' },
  { zh: '日光线', en: 'Sunny line', color: '#ffb017', ink: '#af5400' },
]
export const starter = () => [[0, 1, 4, 7], [3, 4, 5, 8], []]
const adjacent = (a, b) =>
  Math.abs(stations[a].x - stations[b].x) + Math.abs(stations[a].y - stations[b].y) === 1
const links = stations.map((_, i) => stations.flatMap((_, j) => (adjacent(i, j) ? [j] : [])))
const closed = (path) => path.length >= 4 && path[0] === path.at(-1)
export function validLines(lines) {
  return (
    Array.isArray(lines) &&
    lines.length === 3 &&
    lines.every((path) => {
      if (!Array.isArray(path) || path.length > 10) return false
      const nodes = closed(path) ? path.slice(0, -1) : path
      return (
        nodes.length === new Set(nodes).size &&
        path.every((id, i) => Number.isInteger(id) && !!stations[id] && (!i || adjacent(id, path[i - 1])))
      )
    })
  )
}
// Fill in intermediate blocks without crossing a station twice on one line.
export function extend(path, id) {
  if (!stations[id] || closed(path)) return path
  if (!path.length) return [id]
  if (id === path.at(-1)) return path
  if (id === path[0] && path.length > 3 && adjacent(id, path.at(-1))) return [...path, id]
  if (path.includes(id)) return path
  const used = new Set(path),
    queue = [path]
  while (queue.length) {
    const head = queue.shift()
    for (const n of links[head.at(-1)]) {
      if (n === id) return [...head, n]
      if (!used.has(n)) {
        used.add(n)
        queue.push([...head, n])
      }
    }
  }
  return path
}
export function network(lines) {
  const graph = stations.map(() => new Set())
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      graph[line[i - 1]].add(line[i])
      graph[line[i]].add(line[i - 1])
    }
  const distances = stations.map((_, i) => {
    const d = stations.map(() => Infinity)
    const q = [i]
    d[i] = 0
    while (q.length) {
      const u = q.shift()
      for (const v of graph[u]) {
        if (d[v] !== Infinity) continue
        d[v] = d[u] + 1
        q.push(v)
      }
    }
    return d
  })
  return {
    distances,
    coverage: Math.max(0, ...distances.map((a) => a.filter(Number.isFinite).length).filter((n) => n > 1)),
  }
}
export function railTown(initial = starter()) {
  const rng = random(7744)
  let lines = initial,
    graph = network(lines),
    seconds = 0,
    served = 0,
    spawn = 0.9
  const waiting = stations.map((_, i) => [(i + 4) % 9, (i + 1) % 9])
  const trains = lines.map((_, i) => train(i))
  function train(i) {
    return { line: i, index: 0, dir: 1, t: 0, idle: 0.09 + i * 0.19, cargo: [], ready: false }
  }
  function update(next) {
    if (!validLines(next)) return false
    for (let k = 0; k < 3; k++) {
      if (lines[k].join() === next[k].join()) continue
      const old = trains[k],
        stop = lines[k][old.index]
      if (stop !== undefined) waiting[stop].push(...old.cargo)
      trains[k] = train(k)
    }
    lines = next
    graph = network(lines)
    return true
  }
  function step(dt) {
    seconds += dt
    spawn -= dt
    if (spawn < 0) {
      spawn += 1.13
      const s = Math.floor(rng() * 9)
      if (waiting[s].length < 5) waiting[s].push((1 + s + Math.floor(rng() * 8)) % 9)
    }
    for (const vehicle of trains) {
      const path = lines[vehicle.line]
      if (path.length < 2) continue
      if (vehicle.idle > 0) {
        vehicle.idle -= dt
        continue
      }
      const a = path[vehicle.index],
        b = path[vehicle.index + vehicle.dir]
      const closer = (target) => graph.distances[b][target] < graph.distances[a][target]
      if (!vehicle.ready) {
        // A passenger transfers when another outgoing track is a shorter way home.
        const staying = []
        for (const dest of vehicle.cargo) {
          if (closer(dest)) staying.push(dest)
          else waiting[a].push(dest)
        }
        vehicle.cargo = staying
        waiting[a] = waiting[a].filter((dest) => {
          if (vehicle.cargo.length < 5 && closer(dest)) {
            vehicle.cargo.push(dest)
            return false
          }
          return true
        })
        vehicle.ready = true
      }
      vehicle.t += dt / 1.55
      if (vehicle.t >= 1) {
        vehicle.cargo = vehicle.cargo.filter((dest) => {
          if (dest === b) {
            served++
            return false
          }
          return true
        })
        vehicle.index += vehicle.dir
        if (closed(path) && vehicle.index === path.length - 1) vehicle.index = 0
        else if (!vehicle.index || vehicle.index === path.length - 1) vehicle.dir *= -1
        vehicle.t = 0
        vehicle.idle = 0.56
        vehicle.ready = false
      }
    }
  }
  function advance(duration) {
    let dt = clamp(duration, 0, 60)
    while (dt > 1e-8) {
      const v = Math.min(dt, 1 / 30)
      step(v)
      dt -= v
    }
  }
  return {
    trains,
    waiting,
    update,
    advance,
    get lines() {
      return lines
    },
    get coverage() {
      return graph.coverage
    },
    get seconds() {
      return seconds
    },
    get served() {
      return served
    },
  }
}
