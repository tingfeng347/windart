const turn = 2 * Math.PI
const spiral = Math.PI * (3 - Math.sqrt(5))
const sidewalk = 0.16
const sand = 0.08
const sea = -0.33
const ivory = '#fffaf0'
const mint = '#82cbb2'
const coral = '#f07660'
const gold = '#f6c651'
const sky = '#4abbd5'
const teal = '#00555a'
const teak = '#b77c4c'
const trim = [coral, mint, gold, sky]
const greens = ['#35633d', '#407840', '#478141', '#528d40', '#629841', '#709e35', '#82ac42', '#94ba41', '#a8c955']
const bark = ['#997353', '#a68160', '#b0906e', '#a8805f', '#b59575']

function radial(center, angle, radius, rise = 0) {
  return [center[0] + Math.cos(angle) * radius, center[1] + rise, center[2] + Math.sin(angle) * radius]
}

function frame(centerX, baseY, centerZ, yaw, size = 1) {
  const cosine = Math.cos(yaw) * size
  const sine = Math.sin(yaw) * size
  return (forward, up, right) => [centerX + forward * cosine - right * sine, baseY + up * size, centerZ + forward * sine + right * cosine]
}

function lerpPoint(start, end, fraction) {
  return start.map((value, axis) => value + (end[axis] - value) * fraction)
}

export function buildCoast(g, world) {
  const random = (low, high) => low + (high - low) * world.random()
  const pick = colors => colors[Math.floor(world.random() * colors.length)]

  function frond(root, azimuth, age, size, segments) {
    const pitch = 0.25 + 1.18 * age ** 0.72 + random(-0.17, 0.15)
    const drop = -1.91 + 2.46 * age ** 1.45 + random(-0.25, 0.24)
    const length = (4.05 + 1.41 * Math.sin(Math.PI * age) - age ** 4) * size * random(0.91, 1.1)
    const halfWidth = length * random(0.115, 0.151)
    const sweep = random(-0.33, 0.33)
    const bank = random(-0.29, 0.29)
    const twist = random(-0.73, 0.73)
    const color = greens[Math.floor(5.75 * age + random(0, 2.65))]
    let center = root
    let left, right
    for (let step = 0; step <= segments; step++) {
      const along = step / segments
      if (step) {
        const middle = (step - 0.5) / segments
        const tilt = pitch + (drop - pitch) * middle
        center = radial(center, azimuth + sweep * middle, length / segments * Math.cos(tilt), length / segments * Math.sin(tilt))
      }
      const angle = azimuth + sweep * along
      const elevation = pitch + (drop - pitch) * along
      const roll = bank + twist * along
      const cross = halfWidth * Math.cos(roll)
      const lift = halfWidth * Math.sin(roll)
      const edge = frame(...center, angle)
      const nextLeft = edge(lift * Math.sin(elevation), -lift * Math.cos(elevation), -cross)
      const nextRight = edge(-lift * Math.sin(elevation), lift * Math.cos(elevation), cross)
      if (step) {
        const prior = (step - 1) / segments
        g.uvQuad(left, right, nextRight, nextLeft, color, 11, [[0, prior], [1, prior], [1, along], [0, along]])
      }
      left = nextLeft
      right = nextRight
    }
  }

  function trunk(base, height, lean, heading, radius, detailed) {
    const sides = detailed ? 8 : 6
    const levels = detailed ? [0, 0.042, 0.15, 0.31, 0.49, 0.67, 0.83, 0.93, 0.975, 1] : [0, 0.065, 0.26, 0.53, 0.79, 0.93, 1]
    const phase = random(0, turn)
    const bend = random(-0.55, 0.55)
    let lower, axis
    for (const level of levels) {
      axis = radial(base, heading + bend * (level - 1), lean * level ** 1.45 * (1.85 - 0.85 * level), height * level)
      const collar = (level - 0.958) / 0.046
      const width = radius * (1 - 0.34 * level + 0.65 * Math.exp(-level * 29) + 0.42 * Math.exp(-collar * collar))
      const ring = []
      for (let side = 0; side < sides; side++) {
        const angle = phase + turn * side / sides
        const rise = level === 0 ? -0.02 : 0.032 * Math.sin(angle + 21 * level) + random(-0.016, 0.016)
        ring.push(radial(axis, angle, width * random(0.96, 1.04), rise))
      }
      if (lower) {
        const tone = level > 0.95 ? '#84723c' : level > 0.87 ? '#805435' : pick(bark)
        for (let side = 0; side < sides; side++) {
          const next = (side + 1) % sides
          g.quad(lower[side], ring[side], ring[next], lower[next], tone, 13)
        }
        const span = ring[0][1] - lower[0][1]
        const count = Math.max(1, Math.round(span / (detailed ? 0.36 : 0.72)))
        const start = Math.floor(random(0, sides))
        for (let scar = 0; scar < count; scar++) {
          const fraction = (scar + random(0.34, 0.66)) / count
          const stripe = pick(['#755337', '#886243', '#785239', '#c4a581'])
          const breadth = random(0.022, 0.048) / span
          const extent = detailed ? 4 : 2
          let previous, previousTop
          for (let part = 0; part <= extent; part++) {
            const side = (start + scar * 3 + part) % sides
            const angle = phase + side * turn / sides
            const offset = fraction + random(-0.014, 0.014) / span
            const foot = radial(lerpPoint(lower[side], ring[side], offset), angle, 0.005)
            const top = radial(lerpPoint(lower[side], ring[side], offset + breadth), angle, 0.005)
            if (part === 1) g.tri(previous, top, foot, stripe, 13)
            else if (part === extent) g.tri(previous, previousTop, foot, stripe, 13)
            else if (part) g.quad(previous, previousTop, top, foot, stripe, 13)
            previous = foot
            previousTop = top
          }
        }
      }
      lower = ring
    }
    const tip = radial(axis, phase, 0, 0.27)
    for (let side = 0; side < sides; side++) g.tri(lower[side], tip, lower[(side + 1) % sides], '#708334', 13)
    return axis
  }

  function palm(centerX, centerZ, height, detailed, heading = random(0, turn)) {
    const radius = random(0.205, 0.264) * (detailed ? 1 : 0.9)
    const lean = height * (detailed ? random(0.065, 0.225) : random(0.03, 0.108))
    const base = [centerX, sidewalk, centerZ]
    world.solid(centerX, centerZ, radius * 3, radius * 3, height)
    const crown = trunk(base, height, lean, heading, radius, detailed)
    const phase = random(0, turn)
    const size = Math.min(1.15, 0.53 + height * 0.054) * random(0.93, 1.06)
    const leaves = detailed ? 25 : 18
    for (let leaf = 0; leaf < leaves; leaf++) {
      const age = leaf / (leaves - 1)
      const angle = phase + leaf * spiral + random(-0.11, 0.11)
      const root = radial(crown, angle, 0.1, 0.39 * age - 0.2)
      const segments = detailed ? (age < 0.7 ? 5 : 4) : 3
      frond(root, angle, age, size, segments)
    }
    if (detailed) {
      for (let stub = 0; stub < 10; stub++) {
        const angle = phase + spiral * stub
        const foot = radial(crown, angle, 0.17, random(-0.9, -0.5))
        const heel = radial(crown, angle, random(0.32, 0.47), random(-0.35, -0.07))
        const color = pick(['#83522f', '#956338', '#bb8c49', '#a6763a'])
        for (const sign of [-1, 1]) g.tri(foot, heel, radial(crown, angle + sign * 0.65, 0.19, -0.18), color, 13)
      }
    }
    const middle = [centerX, sidewalk + 0.012, centerZ]
    const width = centerX > 20 ? 1.06 : 0.69
    const length = centerX > 20 ? 2.03 : centerX > 0 ? 1.24 : 0.78
    const rim = edge => [centerX + width * Math.cos(edge * turn / 10), middle[1], centerZ + length * Math.sin(edge * turn / 10)]
    for (let edge = 0; edge < 10; edge++) g.tri(middle, rim(edge + 1), rim(edge), '#886746')
  }

  function rosette(centerX, centerZ, size, flowering = false) {
    const phase = random(0, turn)
    const base = [centerX, sidewalk + 0.013, centerZ]
    for (let leaf = 0; leaf < 11; leaf++) {
      const angle = phase + leaf * spiral
      const point = frame(...base, angle, size * random(0.82, 1.14))
      const reach = 0.85 - leaf * 0.055
      const rise = 0.31 + 0.071 * leaf
      const width = random(0.065, 0.135)
      const ridge = point(reach * 0.48, rise * 0.75 + 0.1, 0)
      const end = point(reach, rise, random(-0.16, 0.16))
      const tone = Math.floor(leaf * 0.4 + random(0, 2))
      for (const sign of [-1, 1]) {
        const outer = point(reach * 0.58, rise * 0.7 + 0.04, sign * width)
        const color = greens[sign > 0 ? tone : tone + 1]
        g.tri(base, ridge, outer, color, 12)
        g.tri(outer, ridge, end, color, 12)
      }
    }
    if (!flowering) return
    if (centerX < 20 || size > 1.1) {
      for (let leaf = 0; leaf < 7; leaf++) {
        const angle = phase + leaf * spiral
        frond(radial(base, angle, 0.075, 0.22), angle, 0.61 + 0.06 * leaf, size * 0.26, 3)
      }
    }
    for (let bloom = 0; bloom < 3; bloom++) {
      const angle = phase + bloom * spiral
      const point = frame(...base, angle, size)
      const tip = point(0.38, random(1.04, 1.45), 0)
      g.tri(base, point(0, 0, 0.05), tip, '#548347', 12)
      g.tri(base, point(0.05, 0, 0), tip, '#548347', 12)
      g.tri(tip, radial(tip, angle, 0.26, 0.12), radial(tip, angle, 0.08, -0.05), '#e96436', 12)
      for (const sign of [-1, 1]) {
        g.tri(tip, radial(tip, angle + sign, 0.12, 0.24), radial(tip, angle, 0.13, 0.05), sign < 0 ? coral : gold, 12)
      }
    }
  }

  function bench(centerX, centerZ) {
    const point = frame(centerX, sidewalk, centerZ, 0)
    for (let slat = 0; slat < 4; slat++) {
      g.box(centerX - 0.21 + 0.14 * slat, sidewalk + 0.45, centerZ, 0.123, 0.048, 2.08, '#d89b5c')
    }
    for (let slat = 0; slat < 3; slat++) {
      g.box(centerX - 0.277 - 0.035 * slat, sidewalk + 0.62 + 0.134 * slat, centerZ, 0.046, 0.113, 2.08, slat === 2 ? mint : '#d89b5c')
    }
    for (const side of [-0.8, 0.8]) {
      g.tube(point(0.25, 0, side), point(-0.16, 0.43, side), 0.045, 0.038, teal, 3, 4)
      g.tube(point(-0.19, 0, side), point(0.23, 0.43, side), 0.045, 0.038, teal, 3, 4)
      g.tube(point(-0.16, 0.43, side), point(-0.41, 0.93, side), 0.036, 0.03, teal, 3, 4)
    }
    world.solid(centerX - 0.05, centerZ, 0.7, 2.08, 0.97)
  }

  function promenade(north, south) {
    g.group(6, (north + south) / 2, 270)
    for (let row = 0; row < 6; row++) {
      const westZ = north + 15 + 16 * row + random(-1.9, 1.9)
      const eastZ = north + 14 + 15.6 * row + random(-1.6, 1.6)
      const eastX = random(13.15, 14.7)
      palm(-12.5, westZ, random(8.1, 12.7), true, random(-1.55, 1.55))
      palm(eastX, eastZ, row % 2 ? random(8.1, 10.3) : random(10.4, 12.9), true)
      rosette(-12.5, westZ + 0.48, random(0.61, 0.85))
      for (const sign of [-1, 1]) rosette(eastX, eastZ + sign * 0.54, random(0.7, 1.1), sign > 0)
    }
    for (const offset of [18, 39, 67, 91]) {
      const treeX = random(21.45, 23.9)
      const treeZ = north + offset + random(-2.4, 2.4)
      palm(treeX, treeZ, random(6.1, 9.5), true, random(-1.1, 1.1))
      for (const sign of [-1, 1]) {
        rosette(treeX, treeZ + sign * 0.6, random(0.9, 1.27), true)
        rosette(treeX + sign * 0.6, treeZ + sign * 1.36, 0.62)
      }
    }
    for (const offset of [28, 53, 79]) bench(21.35, north + offset + random(-1.4, 1.4))
  }

  function sideStreet(road, start, end, vertical, sign) {
    const curb = road + sign * 9.5
    for (const fraction of [0.27, 0.73]) {
      const along = start + (end - start) * fraction + 5 * sign + random(-3, 3)
      const treeX = vertical ? curb : along
      const treeZ = vertical ? along : curb
      palm(treeX, treeZ, random(6.3, 10.7), false)
      rosette(treeX + (vertical ? 0 : 0.46), treeZ + (vertical ? 0.46 : 0), random(0.5, 0.84))
    }
  }

  function lounger(centerX, centerZ, yaw, color) {
    const point = frame(centerX, sand, centerZ, yaw)
    const recline = random(0.65, 1.1)
    const head = -0.39 - 0.76 * Math.cos(recline)
    const rise = 0.32 + 0.76 * Math.sin(recline)
    for (let strip = 0; strip < 7; strip++) {
      const left = (strip - 3.5) * 0.1
      const right = left + 0.1
      const cloth = strip % 2 ? color : ivory
      g.quad(point(head, rise, left), point(head, rise, right), point(-0.39, 0.32, right), point(-0.39, 0.32, left), cloth)
      g.quad(point(-0.39, 0.32, left), point(-0.39, 0.32, right), point(1, 0.32, right), point(1, 0.32, left), cloth)
    }
    for (const side of [-0.35, 0.35]) {
      const edge = (along, up) => point(along, up, side)
      g.quad(edge(head, rise), edge(head - 0.04, rise - 0.05), edge(-0.43, 0.26), edge(-0.39, 0.32), teak)
      g.quad(edge(-0.39, 0.32), edge(-0.43, 0.26), edge(1, 0.26), edge(1, 0.32), teak)
      for (const end of [-0.5, 0.83]) {
        const joint = end * 0.69
        g.quad(edge(end, 0), edge(end + 0.07, 0), edge(joint + 0.07, 0.28), edge(joint, 0.28), teak)
      }
    }
    for (const end of [-0.5, 0.83]) {
      const brace = end * 0.84 + 0.03
      g.quad(point(brace, 0.1, -0.35), point(brace, 0.1, 0.35), point(brace, 0.16, 0.35), point(brace, 0.16, -0.35), teak)
    }
    const cosine = Math.abs(Math.cos(yaw))
    const sine = Math.abs(Math.sin(yaw))
    world.solid(centerX, centerZ, 2 * cosine + 0.7 * sine, 0.7 * cosine + 2 * sine, rise)
  }

  function parasol(centerX, centerZ, color, paired) {
    const yaw = random(-0.27, 0.27)
    const point = frame(centerX, sand, centerZ, yaw)
    const radius = random(1.52, 1.98)
    const top = point(0, 2.79, 0)
    g.tube(point(0, 0, 0), point(0, 2.88, 0), 0.047, 0.035, '#e0b379', 0, 6)
    world.solid(centerX, centerZ, 0.14, 0.14, 2.86)
    const ribs = 20
    const seam = index => {
      const angle = turn * index / ribs + yaw
      const fold = index % 2
      return [radial(top, angle, radius * 0.56, -0.18 + fold * 0.037),
        radial(top, angle, radius * (1 - fold * 0.025), -0.69 + fold * 0.034),
        radial(top, angle, radius * (1 - fold * 0.025), -0.76 - fold * 0.09)]
    }
    let prior = seam(0)
    for (let rib = 1; rib <= ribs; rib++) {
      const next = seam(rib)
      const panel = (rib - 1) % 4 < 2 ? color : ivory
      g.tri(top, next[0], prior[0], panel)
      g.quad(prior[0], next[0], next[1], prior[1], panel)
      g.quad(prior[1], next[1], next[2], prior[2], panel)
      prior = next
    }
    for (const side of paired ? [-1, 1] : [1]) {
      const seat = point(random(0.32, 0.82), 0, 0.93 * side)
      lounger(seat[0], seat[2], yaw + side * 0.09, color)
    }
  }

  function pennant(origin, length, color) {
    const edge = along => radial(origin, 2.74 + 0.12 * Math.sin(along * turn), along * length, -0.09 * length * along)
    for (let fold = 0; fold < 4; fold++) {
      const left = edge(fold / 4)
      const right = edge((fold + 1) / 4)
      g.quad(left, right, radial(right, 0, 0, -length * (0.44 - 0.03 * fold)), radial(left, 0, 0, -length * (0.47 - 0.03 * fold)), color)
    }
  }

  function lifeguardTower(centerX, centerZ, color, accent) {
    const point = frame(centerX, sand, centerZ, 0)
    const beam = (from, to, thickness = 0.043, paint = ivory) => g.tube(point(...from), point(...to), thickness, thickness, paint, 0, 4)
    const slab = (along, up, right, length, height, depth, paint) => g.box(...point(along, up, right), length, height, depth, paint)
    world.solid(centerX, centerZ, 5.2, 4.6, 4.93)
    world.solid(centerX - 4.55, centerZ, 3.89, 1.56, 2.18)
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        beam([2 * end, 0, 1.94 * side], [1.66 * end, 2.12, 1.68 * side], 0.16, color)
        beam([1.94 * end, 0.39, 1.91 * side], [-1.68 * end, 1.95, 1.68 * side], 0.07)
      }
      beam([-2.13, 1.97, 1.68 * side], [2.31, 1.97, 1.68 * side], 0.13, teal)
      beam([-6.52, 0, side * 0.67], [-2.54, 2.1, side * 0.67], 0.107, color)
      beam([-6.52, 0.93, side * 0.67], [-2.54, 3.1, side * 0.67])
      beam([-6.43, 0, side * 0.67], [-6.43, 0.98, side * 0.67])
      beam([-2.54, 2.1, side * 0.67], [-2.54, 3.11, side * 0.67])
      for (const end of [-2.52, 0, 2.52]) beam([end, 2.14, side * 2.21], [end, 3.1, side * 2.21])
      for (const up of [2.65, 3.09]) {
        beam([-2.54, up, side * 2.21], [2.54, up, side * 2.21])
        beam([-2.54, up, side * 2.21], [-2.54, up, side * 0.67])
        beam([2.54, up, 0], [2.54, up, side * 2.21])
      }
    }
    beam([2.54, 2.14, 0], [2.54, 3.1, 0])
    for (let stair = 0; stair < 11; stair++) {
      slab(-6.31 + 0.353 * stair, 0.149 + 0.197 * stair, 0, 0.374, 0.088, 1.46, ivory)
    }
    slab(0, 2.1, 0, 5.2, 0.18, 4.6, color)
    slab(0, 2.195, 0, 5.16, 0.035, 4.56, '#eeca91')
    slab(-0.5, 2.78, 0, 2.78, 1.16, 2.98, color)
    slab(-0.5, 2.35, 0, 2.82, 0.16, 3.02, accent)
    slab(-0.5, 3.32, 0, 2.94, 0.1, 3.14, ivory)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    const profile = (length, depth, up, slope = 0, offset = -0.5) => corners.map(([end, side]) =>
      point(offset + end * length, up + end * slope, side * depth))
    const band = (lower, upper, paint, material = 0) => {
      for (let edge = 0; edge < 4; edge++) {
        const next = (edge + 1) % 4
        g.quad(lower[edge], upper[edge], upper[next], lower[next], paint, material)
      }
    }
    const sill = profile(1.38, 1.47, 3.36)
    const header = profile(1.62, 1.65, 4.57, 0.18)
    band(sill, header, '#317786', 2)
    for (let corner = 0; corner < 4; corner++) {
      const next = (corner + 1) % 4
      g.tube(sill[corner], header[corner], 0.065, 0.065, ivory, 0, 4)
      if (corner !== 3) g.tube(lerpPoint(sill[corner], sill[next], 0.5), lerpPoint(header[corner], header[next], 0.5), 0.03, 0.03, ivory, 0, 4)
    }
    const soffit = profile(2.56, 2.03, 4.59, 0.28, -0.1)
    const fascia = profile(2.56, 2.03, 4.75, 0.28, -0.1)
    const roof = profile(2.56, 2.03, 4.84, 0.28, -0.1)
    g.quad(...soffit, ivory)
    band(soffit, fascia, accent)
    band(fascia, roof, ivory)
    g.quad(roof[3], roof[2], roof[1], roof[0], color)
    slab(-1.94, 2.81, 0, 0.108, 1.18, 1.05, ivory)
    g.quad(point(-1.994, 3.4, -0.525), point(-2.19, 4.34, -0.525), point(-2.19, 4.34, 0.525), point(-1.994, 3.4, 0.525), ivory)
    g.quad(point(-2.02, 3.46, -0.434), point(-2.186, 4.26, -0.434), point(-2.186, 4.26, 0.434), point(-2.02, 3.46, 0.434), teal, 2)
    slab(-2.012, 3.13, 0.38, 0.06, 0.06, 0.18, teal, 3)
    for (const side of [-1, 1]) {
      slab(-0.53, 2.84, 1.51 * side, 0.83, 0.83, 0.046, ivory)
      slab(-0.53, 2.84, 1.54 * side, 0.61, 0.19, 0.023, '#e74534')
      slab(-0.53, 2.84, 1.54 * side, 0.19, 0.61, 0.026, '#e74534')
    }
    const ring = angle => point(1.61 + 0.34 * Math.cos(angle), 2.78 + 0.34 * Math.sin(angle), 2.29)
    for (let arc = 0; arc < 16; arc++) {
      g.tube(ring(turn * arc / 16), ring(turn * (arc + 1) / 16), 0.074, 0.074, arc % 4 ? '#f56038' : ivory, 0, 5)
    }
    beam([1.7, 4.93, -1.14], [1.7, 6.94, -1.14], 0.036)
    pennant(point(1.7, 6.9, -1.14), 1.48, accent)
  }

  function beach(north, south, block) {
    g.group(41, (north + south) / 2, 245)
    const tower = block % 2 === 1
    if (tower) {
      const style = (block - 1) / 2
      lifeguardTower(46.5, north + 17, trim[style], trim[(style + 1) % trim.length])
    }
    if (block === 1) parasol(45, -430, mint, true)
    if (block === world.zs.length - 1) parasol(35, 470, coral, true)
    for (let row = 0; row < 2; row++) {
      const palette = trim[(block + 2 * row) % trim.length]
      for (let seat = 0; seat < 5; seat++) {
        if (tower && seat === 0) continue
        const centerX = (row ? 47 : 34) + random(-3.9, 4.1)
        const centerZ = north + 10 + row * 7 + seat * 20 + random(-5.5, 5.5)
        parasol(centerX, centerZ, seat % 3 ? palette : pick(trim), world.random() < 0.77)
      }
    }
  }

  function hull(point, paint, yacht) {
    const stations = [[-5.05, 1.07, 1.03], [-4.34, 1.44, 0.98], [-2, 1.64, 0.94], [0.9, 1.63, 0.96],
      [3.15, 1.29, 1.14], [4.73, 0.73, 1.35], [6.03, 0.07, 1.64]]
    const sides = [-1, 1].map(sign => stations.map(([along, width, freeboard]) => {
      const height = freeboard * (yacht ? 1.28 : 0.93)
      const rake = along > 3 ? 0.81 : along < -4 ? -0.32 : 0
      return [point(along - rake, -0.38, sign * width * 0.64), point(along - rake * 0.51, 0.26, sign * width * 0.89),
        point(along - rake * 0.12, height - 0.2, sign * width * 0.978), point(along, height, sign * width)]
    }))
    const colors = yacht ? [teal, ivory, paint] : [teal, paint, ivory]
    const shell = (first, last) => {
      for (let layer = 0; layer < 3; layer++) {
        g.quad(first[layer], first[layer + 1], last[layer + 1], last[layer], colors[layer])
      }
    }
    const [port, starboard] = sides
    shell(starboard[0], port[0])
    for (let station = 1; station < stations.length; station++) {
      shell(port[station - 1], port[station])
      shell(starboard[station], starboard[station - 1])
      g.quad(port[station - 1][3], starboard[station - 1][3], starboard[station][3], port[station][3], '#efd8ac')
    }
    shell(port.at(-1), starboard.at(-1))
    return sides
  }

  function sail(point, foot, peak, extent, camber, color) {
    const row = fraction => {
      const reach = extent * (1 - fraction) * (1 + 0.17 * fraction)
      const up = foot + (peak - foot) * fraction
      return [point(0.55, up, 0), point(0.55 + reach * 0.47, up + 0.1 * (1 - fraction), camber * (1 - fraction)),
        point(0.55 + reach, up + 0.24 * (1 - fraction), 0.12 * (1 - fraction))]
    }
    let lower = row(0)
    for (const along of [0.07, 0.41, 0.55, 0.88]) {
      const upper = row(along)
      const cloth = along === 0.07 || along === 0.55 ? color : ivory
      for (let panel = 0; panel < 2; panel++) g.quad(lower[panel], upper[panel], upper[panel + 1], lower[panel + 1], cloth)
      lower = upper
    }
    for (let panel = 0; panel < 2; panel++) g.tri(lower[panel], point(0.55, peak, 0), lower[panel + 1], color)
  }

  function sailboat(point, scale, color) {
    hull(point, color, false)
    const mast = point(0.55, 12.7, 0)
    g.tube(point(0.55, 0.84, 0), mast, 0.087 * scale, 0.045 * scale, ivory, 3, 6)
    g.tube(point(-4.29, 2.26, 0.12), point(0.55, 2.03, 0), 0.065 * scale, 0.065 * scale, teak, 0, 4)
    for (const end of [-4.9, 5.91]) g.tube(point(end, end < 0 ? 0.93 : 1.5, 0), mast, 0.017 * scale, 0.017 * scale, teal, 3, 3)
    sail(point, 2.06, 12.24, -4.85, 0.82, color)
    sail(point, 1.48, 10.72, 4.95, 0.71, mint)
    pennant(mast, 1.04 * scale, coral)
  }

  function motorYacht(point, scale, color) {
    const sides = hull(point, color, true)
    const rail = (start, end, radius = 0.029) => g.tube(start, end, radius * scale, radius * scale, ivory, 3, 4)
    for (const side of sides) {
      let previous
      for (const station of side.slice(3)) {
        const base = station[3]
        const tip = radial(base, 0, 0, scale * 0.51)
        rail(base, tip)
        if (previous) rail(previous, tip)
        previous = tip
      }
    }
    const cabin = (up, rear, front, breadth, height) => {
      const outline = (inset, rise) => {
        const back = rear + inset * 0.26
        const bow = front - inset
        const width = breadth - rise * 0.15
        return [point(back, up + rise, -width), point(bow - 0.63, up + rise, -width), point(bow, up + rise, -width * 0.67),
          point(bow, up + rise, width * 0.67), point(bow - 0.63, up + rise, width), point(back, up + rise, width)]
      }
      const floor = outline(0, 0)
      const sill = outline(0.19, height * 0.34)
      const glass = outline(1.22, height * 0.88)
      const top = outline(1.03, height)
      for (let edge = 0; edge < 6; edge++) {
        const next = (edge + 1) % 6
        g.quad(floor[edge], sill[edge], sill[next], floor[next], ivory)
        g.quad(sill[edge], glass[edge], glass[next], sill[next], '#184554', 2)
        g.quad(glass[edge], top[edge], top[next], glass[next], ivory)
      }
      g.quad(top[0], top[5], top[4], top[1], ivory)
      g.quad(top[1], top[4], top[3], top[2], ivory)
    }
    cabin(1.16, -3.72, 3.26, 1.4, 1.48)
    cabin(2.63, -2.88, 1.42, 1.04, 1.14)
    rail(point(-1.64, 3.75, 0), point(-2.16, 5.07, 0), 0.092)
    rail(point(-2.07, 4.85, -0.61), point(-2.07, 4.85, 0.61), 0.083)
    rail(point(-1.27, 3.75, 0.42), point(-1.72, 5.42, 0.42))
    pennant(point(-2.16, 5.07, 0), scale, coral)
  }

  function offshore(centerZ) {
    g.group(155, centerZ, 440)
    for (let boat = 0; boat < 5; boat++) {
      const motor = boat === 1 || boat === 4
      const centerX = (boat % 2 ? 156 : 96) + random(0, 55)
      const along = centerZ + (boat - 2) * 43 + random(-9, 9)
      const yaw = Math.PI * (world.random() < 0.5 ? 0.5 : -0.5) + random(-0.65, 0.65)
      const scale = motor ? random(1.36, 2.04) : random(0.82, 1.34)
      const point = frame(centerX, sea, along, yaw, scale)
      if (motor) motorYacht(point, scale, pick([teal, sky, coral]))
      else sailboat(point, scale, pick(trim))
    }
  }

  const { xs, zs } = world
  for (let block = 1; block < zs.length; block++) {
    const north = zs[block - 1]
    const south = zs[block]
    promenade(north, south)
    beach(north, south, block)
    if (block % 2 === 0) offshore(north)
    for (let column = 1; column < xs.length; column++) {
      const west = xs[column - 1]
      const east = xs[column]
      g.group((west + east) / 2, (north + south) / 2, 245)
      sideStreet(west, north, south, true, 1)
      if (column === 1) sideStreet(west, north, south, true, -1)
      if (east !== 0) sideStreet(east, north, south, true, -1)
      sideStreet(north, west, east, false, 1)
      if (block === 1) sideStreet(north, west, east, false, -1)
      sideStreet(south, west, east, false, -1)
      if (block === zs.length - 1) sideStreet(south, west, east, false, 1)
    }
  }
}
