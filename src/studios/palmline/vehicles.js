const PI = Math.PI
const sides = [-1, 1]
const halfLength = 2.325
const axleHeight = .355
const floorHalfWidth = .43
const tracks = [
  [.846, .863, -1.43, 1.37],
  [.818, .82, -1.371, 1.343],
  [.844, .844, -1.403, 1.387]
]

const paint = 1, glass = 2, metal = 3, glow = 4, tail = 5, rubber = 6, head = 7
const voidBlack = '#09090b', carbon = '#18181b', graphite = '#27272a', alloy = '#71717a'
const silver = '#d4d4d8', windowTint = '#17232c', red = '#ff1321', white = '#f2fbff'

export function wheelPositions(variant = 0) {
  const [front, rear, nose, stern] = tracks[variant] || tracks[0]
  return [[-front, axleHeight, nose], [front, axleHeight, nose],
    [-rear, axleHeight, stern], [rear, axleHeight, stern]]
}

const mix = (from, to, amount) => from + (to - from) * amount
const clamp = value => Math.min(1, Math.max(0, value))
const steps = (count, start = 0, end = 1) => Array.from({ length: count + 1 },
  (_, index) => mix(start, end, index / count))
const unique = values => values.sort((first, second) => first - second)
  .filter((value, index) => !index || value - values[index - 1] > 1e-7)
const difference = (first, second) => first.map((value, index) => value - second[index])
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
const unit = vector => {
  const length = Math.hypot(...vector)
  return vector.map(value => value / length)
}

function tangent(points, index) {
  if (index === 0) return difference(points[1], points[0])
  if (index === points.length - 1) return difference(points[index], points[index - 1])
  const before = unit(difference(points[index], points[index - 1]))
  const after = unit(difference(points[index + 1], points[index]))
  return before.map((value, axis) => value + after[axis])
}

function surface(g, rows, columns, point, color, material, facing = 1) {
  const grid = rows.map(row => columns.map(column => point(row, column)))
  const across = columns.map((_, column) => grid.map(row => row[column]))
  const normals = grid.map((row, index) => row.map((_, column) => {
    const normal = unit(cross(tangent(across[column], index), tangent(row, column)))
    return facing < 0 ? normal.map(value => -value) : normal
  }))
  for (let row = 1; row < rows.length; row++) {
    for (let column = 1; column < columns.length; column++) {
      const first = grid[row - 1][column - 1], second = grid[row][column - 1]
      const third = grid[row][column], fourth = grid[row - 1][column]
      const na = normals[row - 1][column - 1], nb = normals[row][column - 1]
      const nc = normals[row][column], nd = normals[row - 1][column]
      if (facing > 0) {
        g.smooth(first, second, third, na, nb, nc, color, material)
        g.smooth(first, third, fourth, na, nc, nd, color, material)
      } else {
        g.smooth(first, fourth, third, na, nd, nc, color, material)
        g.smooth(first, third, second, na, nc, nb, color, material)
      }
    }
  }
}

function profiles(records) {
  const slopes = records.slice(1).map((row, index) => row.slice(1).map((value, column) =>
    (value - records[index][column + 1]) / (row[0] - records[index][0])))
  const derivatives = records.map((_, index) => {
    if (!index) return slopes[0]
    if (index === slopes.length) return slopes[index - 1]
    return slopes[index].map((right, column) => {
      const left = slopes[index - 1][column]
      return left * right > 0 ? 2 * left * right / (left + right) : 0
    })
  })
  const cache = new Map()
  return position => {
    if (cache.has(position)) return cache.get(position)
    let index = 0
    while (index + 2 < records.length && position > records[index + 1][0]) index++
    const first = records[index], second = records[index + 1]
    const span = second[0] - first[0], amount = clamp((position - first[0]) / span)
    const result = first.slice(1).map((value, column) => {
      const slope = mix(derivatives[index][column], -derivatives[index + 1][column], amount)
      return mix(value, second[column + 1], amount * amount * (3 - 2 * amount)) +
        slope * span * amount * (1 - amount)
    })
    cache.set(position, result)
    return result
  }
}

const bodyLines = [
  [
    [-2.325, .886, .515, .544, .466], [-2.16, .941, .552, .625, .551],
    [-1.89, .993, .608, .739, .728], [-1.43, 1.014, .672, .815, .811],
    [-1.01, .982, .729, .80, .761], [-.43, .941, .78, .764, .709],
    [.22, .935, .81, .782, .727], [.84, .998, .86, .848, .801],
    [1.37, 1.03, .924, .891, .854], [1.84, 1.012, .863, .865, .817],
    [2.14, .981, .829, .846, .774], [2.325, .929, .865, .864, .766]
  ], [
    [-2.325, .85, .725, .727, .637], [-1.91, .932, .815, .835, .773],
    [-1.371, .97, .889, .885, .833], [-1.012, .953, .935, .902, .847],
    [.2, .931, .951, .93, .863], [1.343, .973, .997, .989, .917],
    [1.88, .962, .999, .992, .918], [2.325, .879, .964, .956, .853]
  ], [
    [-2.325, .907, .895, .886, .802], [-1.92, .97, .97, .966, .914],
    [-1.403, 1, 1.029, 1.014, .946], [-.965, .984, 1.053, 1.026, .951],
    [.5, .969, 1.06, 1.052, .982], [1.387, 1.012, 1.091, 1.088, 1.019],
    [2.05, .991, 1.106, 1.098, 1.026], [2.325, .931, 1.069, 1.065, .962]
  ]
]

const roofLines = [
  [
    [-1.01, .729, .786, -.165], [-.86, .827, .756, -.155], [-.32, 1.153, .623, -.084],
    [-.237, 1.185, .606, -.074], [.055, 1.232, .59, -.028], [.45, 1.213, .595, .048],
    [.59, 1.177, .611, .058], [.985, 1.007, .689, .089], [1.37, .924, .824, .08]
  ], [
    [-1.012, .935, .762, -.117], [-.85, 1.071, .726, -.105], [-.36, 1.422, .636, -.054],
    [-.25, 1.46, .623, -.044], [.34, 1.489, .617, .018], [.873, 1.441, .636, .062],
    [1.013, 1.378, .65, .079], [1.52, 1.073, .733, .108], [1.74, .998, .777, .094]
  ], [
    [-.965, 1.053, .787, -.104], [-.81, 1.258, .758, -.098], [-.437, 1.635, .696, -.044],
    [-.329, 1.674, .686, -.03], [.25, 1.694, .685, 0], [1.676, 1.672, .69, .04],
    [1.783, 1.629, .698, .047], [2.034, 1.268, .756, .058], [2.15, 1.091, .783, .042]
  ]
]

function bodyModel(variant, detailed) {
  const section = profiles(bodyLines[variant]), roof = profiles(roofLines[variant])
  const bottom = [.121, .156, .214][variant]
  const corner = detailed ? .26 : .55
  const [, , front, rear] = tracks[variant]
  const cabin = roofLines[variant].map(row => row[0])
  const start = cabin[0], end = cabin[8]
  const bend = (width, height, position) => {
    const amount = clamp((Math.abs(position) - 1.91) / (halfLength - 1.91))
    const [outer, , , shoulder] = section(position)
    const fraction = Math.abs(width) / outer
    const lower = .055 * clamp(1 - (height - bottom) / ((shoulder - bottom) * corner))
    const turn = amount * amount * (2 - amount) * ((.143 + lower) * fraction ** 3 +
      (height === bottom ? .071 * (1 - fraction ** 4) : 0))
    return [width, height, position - Math.sign(position) * turn]
  }
  const deck = (position, fraction, lift = 0) => {
    const [width, center, belt] = section(position)
    const bow = position <= start ? roof(start)[2] * clamp((position + 1.91) / (start + 1.91))
      : roof(end)[2] * clamp((halfLength - position) / (halfLength - end))
    const point = bend(.8 * width * fraction, mix(center, belt, fraction ** 2) + lift, position)
    point[2] += bow * (1 - fraction ** 2)
    return point
  }
  const fender = (position, fraction, lift = 0) => {
    const [width, , belt, shoulder] = section(position)
    const angle = Math.abs(fraction) * PI / 2
    const height = mix(belt, shoulder + .07, Math.sin(angle)) - .07 * (1 - Math.cos(angle))
    return bend(Math.sign(fraction || 1) * width * (.8 + .2 * Math.sin(angle)), height + lift, position)
  }
  const flank = (position, height, side, offset = 0) => {
    const [width, , , shoulder] = section(position)
    const amount = clamp((shoulder - height) / (shoulder - bottom))
    const waist = clamp((position - front - .35) * 2) * clamp((rear - .32 - position) * 2)
    const taper = clamp((halfLength - Math.abs(position)) * 3)
    const inset = taper * (.052 * amount ** 2 + waist * (variant ? .019 : .084) * Math.sin(PI * amount) ** 2)
    return bend(side * (width - inset + offset), height, position)
  }
  const canopy = (position, fraction, lift = 0) => {
    const [height, width, bow] = roof(position)
    const [base, center, belt] = section(position)
    const fade = Math.min(clamp((position - start) / (cabin[1] - start)), clamp((end - position) / (end - cabin[7])))
    const crown = mix(center, height, fade), edge = mix(belt, Math.max(belt + .042, height - .051), fade)
    const point = bend(mix(.8 * base, width, fade) * fraction, mix(crown, edge, fraction ** 2) + lift, position)
    point[2] += bow * (1 - fraction ** 2)
    return point
  }
  const pane = (position, amount, side, offset = 0) => {
    const [width, , belt] = section(position)
    const [edge, height] = canopy(position, 1)
    const bulge = .016 * Math.sin(PI * amount) * clamp((height - belt) * 5)
    return bend(side * (mix(.8 * width, edge, amount) + bulge + offset), mix(belt, height, amount), position)
  }
  return { variant, detailed, bottom, corner, front, rear, cabin, section, deck, fender, flank, canopy, pane, bend }
}

function wheelArch(model, center) {
  const { bottom, detailed, variant } = model
  const inner = variant === 2 ? .415 : .398, outer = detailed ? .437 : inner
  const arch = steps(detailed ? 24 : 8, 0, PI).map(angle => ({
    position: center - outer * Math.cos(angle), height: axleHeight + outer * Math.sin(angle),
    cut: center - inner * Math.cos(angle), edge: axleHeight + inner * Math.sin(angle)
  }))
  for (const side of sides) {
    const toe = { position: center + side * (outer + .014), height: bottom,
      cut: center + side * (inner + .014), edge: bottom }
    if (side < 0) arch.unshift(toe)
    else arch.push(toe)
  }
  return arch
}

function wheelWell(g, model, color, arch, side) {
  const { detailed, bottom, flank, section } = model
  const edge = (row, amount) => {
    const position = mix(row.position, row.cut, amount), height = mix(row.height, row.edge, amount)
    const point = flank(position, height, side)
    const depth = section(position)[0] - Math.abs(point[0])
    point[0] += side * (Math.min(.021, depth) * amount - .004 * amount ** 6)
    return point
  }
  if (detailed) surface(g, arch, [0, .38, .81, 1], edge, color, paint, side)
  const outside = row => detailed ? edge(row, 1) : flank(row.cut, row.edge, side)
  const inside = row => [side * floorHalfWidth, row.edge, row.cut]
  const origin = [side * floorHalfWidth, bottom, arch[Math.floor(arch.length / 2)].cut]
  for (let index = 1; index < arch.length; index++) {
    const first = arch[index - 1], last = arch[index]
    const [from, to] = side > 0 ? [first, last] : [last, first]
    g.quad(outside(from), outside(to), inside(to), inside(from), voidBlack, rubber)
    g.tri(inside(from), inside(to), origin, carbon, rubber)
  }
}

function shell(g, model, color) {
  const { detailed, bottom, front, rear, cabin, section, deck, flank, fender, bend } = model
  const arches = [wheelArch(model, front), wheelArch(model, rear)]
  const extra = detailed ? [...steps(14, -halfLength, -1.9), ...steps(25, -.95, .89),
    ...steps(16, 1.85, halfLength)] : [-halfLength, -2.095, -.53, .19, .78, 2.057, halfLength]
  const flats = unique([...extra, cabin[0], cabin[8]]).filter(position => arches.every(arch =>
    position < arch[0].position || position > arch.at(-1).position))
  const rows = [...flats.map(position => ({ position, height: bottom })), ...arches.flat()]
    .sort((first, second) => first.position - second.position)
  const positions = rows.map(row => row.position)
  const hood = unique([...positions.filter(position => position < cabin[0]), cabin[0]])
  const trunk = unique([cabin[8], ...positions.filter(position => position > cabin[8])])
  const fractions = steps(detailed ? 9 : 2)
  for (const side of sides) {
    surface(g, rows, detailed ? [0, .13, model.corner, .45, .65, .8, .92, 1] : [0, model.corner, 1],
      (row, amount) => flank(row.position, mix(row.height, section(row.position)[3], amount), side),
      color, paint, -side)
    surface(g, positions, detailed ? steps(6) : [0, .56, 1], (position, fraction) => {
      const point = fender(position, fraction)
      point[0] *= side
      return point
    }, color, paint, side)
    for (const ends of [hood, trunk]) {
      surface(g, ends, fractions, (position, fraction) => deck(position, side * fraction), color, paint, side)
    }
    for (const arch of arches) wheelWell(g, model, color, arch, side)
    const lower = [rows[0], ...arches.flatMap(arch => [arch[0], arch.at(-1)]), rows.at(-1)]
    for (let index = 0; index < lower.length; index += 2) {
      const start = lower[index].position, end = lower[index + 1].position
      const bounds = detailed ? positions.filter(position => position >= start && position <= end) : [start, end]
      surface(g, bounds, [0, 1], (position, amount) => {
        const edge = flank(position, bottom, side)
        return bend(mix(floorHalfWidth * side, edge[0], amount), bottom, position)
      }, carbon, rubber, -side)
    }
  }
  surface(g, [-halfLength, -1.91, 1.91, halfLength], steps(detailed ? 10 : 1, -floorHalfWidth, floorHalfWidth),
    (position, width) => bend(width, bottom, position), carbon, rubber, -1)
}

function glazing(g, model, color) {
  const { detailed, cabin, pane, canopy, variant } = model
  const [start, front, header, roofStart, center, roofEnd, rear, last, end] = cabin
  const jamb = variant ? .185 : .56
  const stop = variant ? last - (variant === 1 ? .17 : .077) : .944
  const opening = front + (variant === 2 ? .016 : .084)
  const joints = [opening, stop, jamb, jamb + .072]
  const sections = [
    [start, front, 4, variant ? windowTint : carbon, variant ? glass : rubber], [front, header, 10, windowTint, glass],
    [header, roofStart, 3, color, paint], [roofStart, roofEnd, 10, color, paint],
    [roofEnd, rear, 3, color, paint], [rear, last, 9, windowTint, glass],
    [last, end, 6, color, paint]
  ]
  const across = steps(detailed ? 9 : 2)
  const lengths = []
  for (const [from, to, count, shade, material] of sections) {
    const samples = detailed ? steps(count, from, to) : from === roofStart ? [from, center, to] : [from, to]
    const rows = unique([...samples, ...joints.filter(position => position > from && position < to)])
    lengths.push(...rows)
    for (const side of sides) {
      surface(g, rows, across, (position, fraction) => canopy(position, side * fraction), shade, material, side)
    }
  }
  const stations = unique(lengths)
  for (const side of sides) {
    for (const [from, to, shade, material] of [
      [start, opening, color, paint], [opening, jamb, windowTint, glass],
      [jamb, jamb + .072, carbon, rubber], [jamb + .072, stop, windowTint, glass],
      [stop, end, color, paint]
    ]) {
      const rows = stations.filter(position => position >= from && position <= to)
      const middle = rows.slice(1, -1)
      const lower = position => pane(position, 0, side)
      const upper = position => pane(position, 1, side)
      if (from === start || to === end) {
        const tip = from === start ? start : end, edge = from === start ? rows[1] : rows.at(-2)
        const pair = side === (from === start ? 1 : -1) ? [upper(edge), lower(edge)] : [lower(edge), upper(edge)]
        g.tri(lower(tip), ...pair, color, paint)
        if (!middle.length) continue
        if (from === start) rows.shift()
        else rows.pop()
      }
      surface(g, rows, detailed ? [0, .37, .7, 1] : [0, 1],
        (position, amount) => pane(position, amount, side), shade, material, -side)
    }
    const windows = stations.filter(position => position >= opening && position <= stop)
    surface(g, windows, [0, 1], (position, amount) => {
      const point = pane(position, 0, side, .004 - amount * .006)
      point[1] += amount * .018
      return point
    }, detailed ? alloy : carbon, metal, -side)
    if (detailed) {
      surface(g, windows, [0, 1], (position, amount) => {
        const point = pane(position, 1, side, .013 - amount * .011)
        point[1] += (amount - 1) * .023
        return point
      }, carbon, rubber, -side)
      surface(g, stations, [.962, .988, 1], (position, fraction) =>
        canopy(position, side * fraction, .006), color, paint, side)
      for (const position of [opening, stop]) {
        surface(g, [position - .014, position + .014], steps(4),
          (depth, amount) => pane(depth, amount, side, .005), carbon, rubber, -side)
      }
    }
  }
}

function fascia(g, model, color, direction) {
  const { detailed, section, bottom, deck, fender } = model
  const position = direction * halfLength
  const [width, crown] = section(position)
  const point = (fraction, height, offset = 0) => {
    const distance = Math.abs(fraction), amount = (height - bottom) / (crown - bottom)
    const top = distance <= .8 ? deck(position, distance / .8) :
      fender(position, Math.asin(clamp((distance - .8) * 5)) * 2 / PI)
    const level = mix(bottom, top[1], amount)
    const depth = .071 * clamp((1 - amount) / .2)
    const lower = .055 * clamp(1 - amount / model.corner)
    const setback = Math.max(0, (.143 + lower) * distance ** 3 + depth * (1 - distance ** 4) - offset)
    return [fraction * width, level, direction * (halfLength - setback)]
  }
  const half = detailed ? [...steps(9, 0, .8), ...steps(6, 0, PI / 2).slice(1).map(angle => .8 + .2 * Math.sin(angle))]
    : [0, .4, .8, .954, 1]
  const span = [...half.slice(1).reverse().map(value => -value), ...half]
  const levels = detailed ? [0, .13, model.corner, .45, .65, .8, .92, 1] : [0, model.corner, .8, 1]
  surface(g, span, levels, (fraction, amount) => point(fraction, mix(bottom, crown, amount)), color, paint, direction)
  const strip = (side, profile, shade, material, offset = .012, divisions = 1) => {
    const rows = [profile[0]]
    for (let index = 1; index < profile.length; index++) {
      const previous = profile[index - 1], next = profile[index]
      const count = Math.max(1, Math.ceil(Math.abs(next[0] - previous[0]) * (detailed ? 16 : 3)))
      for (let step = 1; step <= count; step++) {
        rows.push(next.map((value, axis) => mix(previous[axis], value, step / count)))
      }
    }
    surface(g, rows, steps(detailed ? divisions : 1), ([fraction, low, high], amount) =>
      point(side * fraction, mix(low, high, amount), offset), shade, material, direction * side)
  }
  return { point, strip, crown }
}

const plateGlyphs = {
  P: [[0, 0, 0, 10, 5, 10, 6, 9, 6, 6, 5, 5, 0, 5]],
  A: [[0, 0, 2.5, 10, 3.5, 10, 6, 0], [1, 4, 5, 4]],
  L: [[0, 10, 0, 0, 6, 0]],
  M: [[0, 0, 0, 10, 3, 5, 6, 10, 6, 0]],
  0: [[1, 0, 0, 1, 0, 9, 1, 10, 5, 10, 6, 9, 6, 1, 5, 0, 1, 0]],
  1: [[.5, 8, 3, 10, 3, 0], [0, 0, 6, 0]]
}

function licensePlate(g, detailed) {
  if (detailed) g.box(0, .443, 2.267, .497, .163, .035, carbon, rubber)
  const thickness = detailed ? .009 : .045
  g.box(0, .443, 2.2905 - thickness / 2, .47, .141, thickness, '#f5f5f4', 0)
  if (detailed) g.box(0, .501, 2.291, .469, .012, .003, '#f97316', 0)
  const stroke = (startX, startY, endX, endY) => {
    const length = Math.hypot(endX - startX, endY - startY)
    const along = (endX - startX) / length, up = (endY - startY) / length
    const corner = (width, height, amount, side) => [width + .003 * amount * along - .005 * side * up,
      height + .003 * amount * up + .005 * side * along, 2.294]
    g.quad(corner(startX, startY, -1, -1), corner(endX, endY, 1, -1),
      corner(endX, endY, 1, 1), corner(startX, startY, -1, 1), voidBlack)
  }
  let origin = -.19
  for (const letter of 'PALM 01') {
    if (letter === ' ') {
      origin += .032
      continue
    }
    for (const path of plateGlyphs[letter]) {
      for (let step = 2; step < path.length; step += 2) {
        stroke(origin + path[step - 2] * .0072, .399 + path[step - 1] * .0076,
          origin + path[step] * .0072, .399 + path[step + 1] * .0076)
      }
    }
    origin += .061
  }
  if (!detailed) return
  for (const side of sides) {
    g.tube([side * .216, .443, 2.289], [side * .216, .443, 2.296], .007, .006, alloy, metal, 6)
  }
}

function exhaust(g, side) {
  const point = (angle, [scale, depth]) => {
    const width = Math.cos(angle), height = Math.sin(angle)
    return [side * .577 + width * scale * .106, .272 + height * scale * .058,
      depth - side * width * .012 + height * .007]
  }
  const angles = steps(24, 0, PI * 2)
  surface(g, angles, [[1.13, 2.19], [1.08, 2.278], [1, 2.291]], point, alloy, metal)
  surface(g, angles, [[1, 2.291], [.91, 2.291], [.86, 2.283]], point, silver, metal)
  surface(g, angles, [[.86, 2.283], [.81, 2.243]], point, carbon, metal)
  for (let index = 1; index < angles.length; index++) {
    g.tri([side * .577, .272, 2.243], point(angles[index - 1], [.81, 2.243]),
      point(angles[index], [.81, 2.243]), voidBlack)
  }
}

function diffuser(g, model, rear) {
  const { strip } = rear
  const { detailed, bottom } = model
  for (const side of sides) {
    strip(side, [[0, bottom, .337], [.44, bottom, .33], [.75, bottom, .36], [.962, bottom, .286]],
      graphite, rubber, .007, 6)
    strip(side, [[0, .158, .298], [.39, .141, .272], [.52, .135, .18]], voidBlack, rubber, .017, 4)
    if (!detailed) continue
    strip(side, [[.444, .225, .283], [.504, .192, .34], [.751, .196, .356], [.879, .239, .319]],
      voidBlack, rubber, .019, 3)
    strip(side, [[.76, .329, .351], [.895, .306, .325]], '#b91c1c', 0, .024)
    exhaust(g, side)
    for (const offset of [.112, .266, .398, .807]) {
      const reach = offset > .6 ? 2.236 : 2.321 - offset * .04
      const height = offset > .6 ? .227 : .303 - offset * .089
      const blade = (width, level, depth) => [side * offset + width, level, depth]
      const edge = width => [blade(width, .112, 1.85), blade(width, .086, reach - .028),
        blade(width, height, reach), blade(width, height, 2.1)]
      const left = edge(-.009), right = edge(.009)
      g.quad(...left, carbon, rubber)
      g.quad(...right.slice().reverse(), carbon, rubber)
      for (let index = 0; index < 3; index++) {
        g.quad(left[index], right[index], right[index + 1], left[index + 1], index === 1 ? alloy : graphite, metal)
      }
    }
  }
}

function sportTail(g, model, rear) {
  const { strip } = rear
  const lens = model.detailed ? .026 : .045
  const surround = [[0, .56, .764], [.54, .565, .766], [.853, .549, .78], [.977, .633, .756]]
  for (const side of sides) {
    strip(side, surround, voidBlack, glass, .012, 3)
    strip(side, [[.086, .667, .698], [.37, .661, .697], [.867, .705, .741], [.93, .69, .727]], red, tail, lens)
    strip(side, [[.718, .602, .618], [.841, .608, .644], [.93, .687, .724]], red, tail, lens + .001)
    if (!model.detailed) continue
    for (let index = 1; index < surround.length; index++) {
      const from = surround[index - 1], to = surround[index]
      for (const edge of [1, 2]) {
        surface(g, steps(Math.ceil((to[0] - from[0]) * 16)), [-.002, .012], (amount, lift) =>
          rear.point(side * mix(from[0], to[0], amount), mix(from[edge], to[edge], amount), lift),
        graphite, metal, edge === 1 ? side : -side)
      }
    }
    surface(g, steps(3, .633, .756), [-.002, .012], (level, lift) =>
      rear.point(.977 * side, level, lift), carbon, rubber, side)
    strip(side, [[0, .752, .767], [.54, .757, .771], [.87, .767, .783], [.977, .747, .759]],
      graphite, metal, .02)
    strip(side, [[.09, .646, .665], [.36, .64, .657], [.715, .655, .686]], '#7f1d1d', glass, .017)
    strip(side, [[.119, .685, .692], [.374, .68, .689], [.867, .722, .732]], '#ff6355', glow, .031)
    for (let index = 0; index < 5; index++) {
      const base = .357 + index * .067, height = .621 + index * .005
      strip(side, [[base, .6, .608], [base + .024, .6, height], [base + .052, height, height + .007]], red, tail, .026)
    }
    strip(side, [[.304, .384, .507], [.793, .391, .537], [.917, .452, .524]], carbon, rubber, .011, 2)
    for (let index = 0; index < 4; index++) {
      const level = .4 + index * .026
      strip(side, [[.325, level, level + .011], [.781, level + .012, level + .022],
        [.805 + index * .028, level + .024, level + .031]], graphite, metal, .019)
    }
    for (let index = 0; index < 10; index++) {
      const offset = .343 + index * .045
      strip(side, [[offset, .397, .419], [offset + .024, .456, .48], [offset + .035, .482, .495]], voidBlack, rubber, .016)
    }
    strip(side, [[0, .79, .804], [.159, .792, .804]], red, tail, .013)
  }
  diffuser(g, model, rear)
  licensePlate(g, model.detailed)
}

function sportNose(g, model, nose) {
  const { strip } = nose
  for (const side of sides) {
    strip(side, [[0, .159, .346], [.394, .155, .335], [.54, .174, .242]], voidBlack, rubber)
    strip(side, [[.602, .192, .306], [.878, .163, .356], [.953, .205, .352]], carbon, rubber, .018, 4)
    strip(side, [[.477, .413, .462], [.799, .368, .47], [.947, .423, .463]], voidBlack, glass, .017)
    strip(side, [[.517, .431, .447], [.803, .418, .446], [.925, .435, .454]], white, head, .033)
    strip(side, [[0, .121, .164], [.527, .121, .166], [.97, .121, .18]], graphite, rubber, .027, 2)
    if (!model.detailed) continue
    for (const level of [.195, .232, .269, .306]) {
      strip(side, [[0, level, level + .009], [.43 - (level - .26), level - .013, level]], graphite, metal, .023)
    }
    for (let index = 0; index < 3; index++) {
      const offset = .669 + index * .086
      strip(side, [[offset, .197, .215], [offset + .055, .296, .319]], alloy, metal, .026)
    }
    strip(side, [[.637, .397, .411], [.795, .378, .393], [.849, .397, .41]], white, head, .029)
    strip(side, [[.886, .402, .413], [.931, .42, .432]], '#f59e0b', glow, .026)
  }
}

function lightReturns(g, model) {
  const { flank, fender, section } = model
  for (const side of sides) {
    const marker = (from, to, lower, upper, offset, shade, material) => {
      surface(g, steps(11, from, to), [0, 1], (position, amount) => {
        const taper = (position - from) / (to - from)
        const height = section(position)[3] - mix(mix(...lower, taper), mix(...upper, taper), amount)
        return flank(position, height, side, offset)
      }, shade, material, -side)
    }
    marker(2.013, 2.325, [.077, .16], [.062, .072], .004, voidBlack, glass)
    marker(2.054, 2.319, [.084, .115], [.075, .094], .009, red, tail)
    marker(-2.325, -2.065, [.084, .069], [.029, .06], .004, carbon, glass)
    marker(-2.306, -2.142, [.071, .068], [.052, .06], .009, '#f59e0b', glow)
    const sweep = (start, end, inner, outer, lift, shade, material) => {
      surface(g, steps(12, start, end), steps(4), (position, amount) => {
        const taper = (position - start) / (end - start)
        const fraction = mix(mix(...inner, taper), mix(...outer, taper), amount)
        return fender(position, side * fraction, lift)
      }, shade, material, side)
    }
    sweep(-2.322, -2.111, [.092, .633], [.784, .679], .005, carbon, glass)
    sweep(-2.302, -2.152, [.453, .611], [.598, .658], .01, white, head)
    surface(g, steps(14, 1.987, 2.303), [0, 1], (position, amount) => {
      const depth = (position - 1.987) / .316
      return flank(position, .279 + .092 * depth + amount * .008, side, .006)
    }, graphite, rubber, -side)
  }
}

function trafficEnds(g, model, nose, rear) {
  const { bottom, variant } = model
  const suv = variant === 2
  const level = nose.crown - .18, high = rear.crown - .112
  for (const side of sides) {
    nose.strip(side, [[0, bottom, bottom + .092], [.99, bottom, bottom + .089]], graphite, rubber)
    nose.strip(side, [[0, level - .207, level + .079], [.425, level - .184, level + .075],
      [.51, level - .139, level + .061]], carbon, rubber)
    for (const offset of [-.103, -.047, .009]) {
      nose.strip(side, [[0, level + offset, level + offset + .014], [.467, level + offset - .005, level + offset + .009]],
        offset > 0 ? alloy : graphite, metal, .044)
    }
    nose.strip(side, [[.506, level - .035, level + .07], [.91, level - .061, level + .094],
      [.974, level, level + .078]], voidBlack, glass, .019)
    nose.strip(side, [[.536, level + .014, level + .052], [.924, level + .009, level + .072]], white, head, .035)
    rear.strip(side, [[0, bottom, bottom + .14], [.928, bottom, bottom + .11]], graphite, rubber)
    rear.strip(side, [[.614, bottom + .066, bottom + .082], [.859, bottom + .077, bottom + .106]], '#b91c1c', 0, .024)
    rear.strip(side, [[suv ? .449 : .265, high - .105, high - .024], [.85, high - .126, high],
      [.981, high - .094, high - .019]], '#7f1d1d', glass, .015)
    rear.strip(side, [[suv ? .48 : .3, high - .058, high - .036], [.924, high - .058, high - .015]], red, tail, .028)
    if (suv) rear.strip(side, [[.802, high - .279, high - .056], [.928, high - .309, high - .045]], red, tail, .025)
    else rear.strip(side, [[.573, high - .102, high - .083], [.871, high - .101, high - .079]], red, tail, .026)
    rear.strip(side, [[0, high - .133, high - .112], [.541, high - .147, high - .124]], alloy, metal, .031)
  }
  g.box(0, high - .272, 2.257, .466, .165, .031, carbon, rubber)
  g.box(0, high - .272, 2.262, .422, .129, .032, silver)
  if (suv) {
    for (const side of sides) {
      g.box(.595 * side, 1.694, .733, .042, .043, 1.791, graphite, metal)
      for (const position of [-.079, 1.549]) g.box(.595 * side, 1.65, position, .057, .097, .154, carbon, rubber)
    }
  }
}

function mirrors(g, model, color) {
  const { detailed, variant, pane } = model
  const height = [.89, 1.044, 1.184][variant], position = variant === 2 ? -.657 : -.589
  for (const side of sides) {
    if (!detailed) {
      g.box(.813 * side, height - .04, position, .206, .039, .065, carbon, rubber)
      const lens = [[-.091, -.045], [.091, -.039], [.102, .028], [.071, .056], [-.084, .039]]
        .map(([width, rise]) => [side * (.928 + width), height + rise, position + .054 - .26 * width])
      if (side < 0) lens.reverse()
      const nose = [side * .943, height, position - .118]
      for (let index = 0; index < lens.length; index++) {
        g.tri(nose, lens[(index + 1) % lens.length], lens[index], color, paint)
        if (index >= 2) g.tri(lens[0], lens[index - 1], lens[index], alloy, glass)
      }
      continue
    }
    g.tube(pane(position - .076, .18, side, -.015), [.885 * side, height - .026, position],
      .033, .021, carbon, rubber, 8)
    const point = (angle, [radius, depth]) => {
      const horizontal = Math.cos(angle) * radius, vertical = Math.sin(angle) * radius
      return [.921 * side + .109 * horizontal, height + .055 * vertical + .01 * horizontal * side,
        position + depth - .034 * horizontal * side]
    }
    const angles = steps(20, 0, 2 * PI)
    const housing = [[.1, -.099], [.68, -.077], [.953, -.037], [1, .014], [.95, .041]]
    surface(g, angles.slice(0, 11), housing, point, color, paint)
    surface(g, angles.slice(10), housing, point, graphite, rubber)
    surface(g, angles, [[.95, .041], [.855, .047], [.8, .041]], point, carbon, rubber)
    for (let index = 1; index < angles.length; index++) {
      g.tri(point(0, [0, .043]), point(angles[index - 1], [.8, .041]), point(angles[index], [.8, .041]), silver, glass)
      g.tri(point(0, [0, -.1]), point(angles[index], housing[0]), point(angles[index - 1], housing[0]), color, paint)
    }
  }
}

function flanks(g, model, color) {
  const { detailed, bottom, front, rear, flank, section, variant } = model
  const start = front + .465, end = rear - .47
  const stations = steps(detailed ? 24 : 5, start, end)
  for (const side of sides) {
    const panel = (rows, shade, material, offset, divisions = 1) => {
      surface(g, rows, steps(detailed ? divisions : 1), ([position, low, high], amount) =>
        flank(position, mix(low, high, amount), side, offset), shade, material, -side)
    }
    surface(g, stations, [[0, -.01], [.011, .063], [.063, .025]], (position, [rise, depth]) =>
      flank(position, bottom + rise, side, depth), graphite, rubber, -side)
    if (variant) {
      const level = variant === 1 ? .81 : .904
      for (const position of [.016, .773]) {
        panel([[position - .078, level, level + .018], [position + .077, level, level + .026]], alloy, metal, .012)
      }
      for (const position of [start + .061, .221, end - .05]) {
        const upper = section(position)[3]
        surface(g, [position, position + .008], [bottom + .065, level - .225, upper],
          (depth, height) => flank(depth, height, side, .012), graphite, rubber, -side)
      }
      continue
    }
    const inlet = [[-.302, .259, .273], [.049, .267, .366], [.309, .28, .51], [.577, .312, .643],
      [.754, .363, .674], [.833, .523, .659]]
    panel(inlet, voidBlack, rubber, detailed ? .014 : .035, 7)
    panel([[.183, .668, .692], [.329, .67, .695], [.373, .677, .692]], graphite, metal, .011)
    if (!detailed) continue
    panel([[.195, .676, .685], [.315, .678, .687]], silver, metal, .014)
    const sweep = profiles(inlet)
    surface(g, steps(30, -.302, .833), [[-.005, .02], [.014, .043], [.038, .032], [.068, -.006]],
      (position, [rise, offset]) => {
        const amount = clamp((position + .31) * 2.2) * clamp((.84 - position) * 8)
        return flank(position, sweep(position)[1] + rise * amount, side, offset * amount)
      }, color, paint, -side)
    for (let index = 0; index < 4; index++) {
      const position = .478 + .074 * index
      panel([[position, .362 + index * .016, .391 + index * .016],
        [position + .106, .561 + index * .021, .585 + index * .021]], graphite, metal, .028, 2)
    }
    const seam = [[-.854, .729], [-.819, .566], [-.78, .341], [-.695, .235],
      [-.462, .212], [.038, .213], [.267, .229], [.425, .28], [.548, .51], [.612, .751]]
    surface(g, seam, [0, 1], ([position, height], amount) => {
      const vertical = height < .3
      return flank(position + (vertical ? 0 : .006 * amount), height + (vertical ? .006 * amount : 0), side, .006)
    }, carbon, rubber, -side)
    surface(g, stations, [0, 1], (position, amount) =>
      flank(position, bottom + .062 + .018 * amount, side, .026 - amount * .014), color, paint, -side)
  }
}

function powerCover(g, model, color) {
  const { canopy, deck, fender, detailed, cabin } = model
  const panel = (position, fraction, lift = 0) => position < cabin[8]
    ? canopy(position, fraction, lift) : deck(position, fraction, lift)
  const width = position => .774 - .122 * clamp((position - .81) / .64)
  const across = steps(detailed ? 14 : 4, -1, 1)
  const length = unique([...steps(detailed ? 26 : 5, .843, 2.086), cabin[8]])
  const gap = detailed ? 0 : .029
  surface(g, length, across, (position, fraction) =>
    panel(position, fraction * width(position), .008 + gap), voidBlack, glass)
  for (let index = 0; index < 9; index++) {
    const start = .872 + index * .133
    const blade = detailed ? [[0, .016], [.014, .028], [.08, .052], [.097, .054]] : [[0, .018], [.097, .054]]
    const sample = ([depth, lift], fraction) => {
      const position = start + depth - .02 * fraction ** 2
      return panel(position, width(position) * fraction, lift + gap - .005 * fraction ** 2)
    }
    surface(g, blade, across, sample, graphite, metal)
    if (detailed) {
      surface(g, [[.097, .054], [.099, .044]], across, sample, alloy, metal)
      surface(g, [[.099, .044], [.089, .016]], across, sample, carbon, rubber)
    } else surface(g, [[.097, .054], [.089, .016]], [-1, 0, 1], sample, carbon, rubber)
  }
  if (!detailed) return
  for (const side of sides) {
    surface(g, length, [[0, .013], [.017, .03], [.08, .034], [.131, .014], [.169, -.003]],
      (position, [offset, lift]) => panel(position, side * (width(position) + offset),
        lift * (.16 + .84 * Math.sin((position - .843) * PI / 1.243))), color, paint, side)
    surface(g, steps(21, -2.087, -1.071), [0, 1], (position, amount) => {
      const fraction = .63 + .277 * (position + 2.087) + .009 * amount
      return deck(position, side * fraction, .003)
    }, graphite, rubber, side)
    for (let index = 0; index < 3; index++) {
      const start = -1.449 + index * .074
      surface(g, [start, start + .037], steps(5, .771, .966), (position, fraction) =>
        deck(position - .216 * (fraction - .771), side * fraction, .006), carbon, rubber, side)
    }
  }
  surface(g, [[2.239, .003], [2.281, .024], [2.319, .033], [2.324, .007]], steps(36, -1, 1),
    ([position, lift], fraction) => {
      const distance = Math.abs(fraction) * .95
      const point = distance <= .8 ? deck(position, distance / .8) : fender(position, Math.asin((distance - .8) * 5) * 2 / PI)
      point[0] *= Math.sign(fraction)
      point[1] += lift * (1 - .86 * fraction ** 6)
      return point
    }, graphite, metal)
}

function cockpit(g, color) {
  g.box(0, .653, -.686, 1.426, .145, .327, graphite, rubber)
  g.box(0, .384, .024, .193, .254, 1.266, carbon, rubber)
  g.box(0, .536, .04, .154, .051, .457, graphite, metal)
  g.box(0, .635, -.517, .248, .114, .021, windowTint, glass)
  g.box(0, .556, .746, 1.314, .772, .052, carbon, rubber)
  for (const side of sides) {
    const center = side * .378
    g.box(center, .328, .096, .478, .124, .576, carbon, rubber)
    const back = [[.312, .254, .353], [.442, .242, .419], [.67, .201, .457],
      [.818, .241, .502], [.883, .144, .531], [1.014, .125, .562], [1.05, .098, .567]]
    const seat = ([height, width, depth], angle) => [center + width * Math.cos(angle), height,
      depth + .094 * Math.sin(angle) - .12 * Math.cos(angle) ** 4 * clamp((.944 - height) * 7)]
    surface(g, back, steps(20, 0, 2 * PI), seat, graphite, rubber)
    for (let index = 0; index < 20; index++) {
      g.tri([center, 1.054, .567], seat(back.at(-1), (index + 1) * PI / 10),
        seat(back.at(-1), index * PI / 10), graphite, rubber)
    }
    for (const edge of sides) {
      const angle = edge === 1 ? -.51 : PI + .51
      surface(g, back, [angle, angle + .079], (row, phase) => {
        const point = seat(row, phase)
        point[2] -= .006
        return point
      }, color, 0)
    }
    g.box(center, .782, .377, .162, .038, .059, voidBlack, rubber)
  }
  const hub = [-.378, .674, -.384]
  const rim = angle => [hub[0] + .156 * Math.cos(angle), hub[1] + .147 * Math.sin(angle), hub[2] - .042 * Math.sin(angle)]
  const angles = steps(20, 0, PI * 2)
  for (let index = 1; index < angles.length; index++) {
    g.tube(rim(angles[index - 1]), rim(angles[index]), .016, .016, carbon, rubber, 6)
  }
  for (const angle of [0, PI, PI * 1.5]) g.tube(hub, rim(angle), .031, .018, alloy, metal, 6)
  g.tube([hub[0], hub[1] - .05, -.573], hub, .037, .068, graphite, rubber, 12)
}

export function buildCar(g, color = '#ff5325', variant = 0, detail = true) {
  const kind = variant === 1 || variant === 2 ? variant : 0
  const model = bodyModel(kind, detail && kind === 0)
  shell(g, model, color)
  glazing(g, model, color)
  const nose = fascia(g, model, color, -1), rear = fascia(g, model, color, 1)
  mirrors(g, model, color)
  flanks(g, model, color)
  if (kind) {
    trafficEnds(g, model, nose, rear)
  } else {
    sportNose(g, model, nose)
    sportTail(g, model, rear)
    powerCover(g, model, color)
    if (model.detailed) {
      lightReturns(g, model)
      cockpit(g, color)
    }
  }
}

const radial = (width, radius, angle) => [width, radius * Math.cos(angle), radius * Math.sin(angle)]

function revolve(g, segments, path, color, material, side = 1) {
  const slopes = path.map((_, index) => unit(tangent(path, index)))
  const ring = angle => path.map(([width, radius], index) => ({
    point: radial(width * side, radius, angle), normal: radial(-side * slopes[index][1], slopes[index][0], angle)
  }))
  let previous = ring(0)
  for (let index = 1; index <= segments; index++) {
    const next = ring(2 * PI * index / segments)
    const [from, to] = side > 0 ? [previous, next] : [next, previous]
    for (let step = 1; step < path.length; step++) {
      const first = from[step - 1], second = to[step - 1], third = to[step], fourth = from[step]
      g.smooth(first.point, second.point, third.point, first.normal, second.normal, third.normal, color, material)
      g.smooth(first.point, third.point, fourth.point, first.normal, third.normal, fourth.normal, color, material)
    }
    previous = next
  }
}

function wheelDisc(g, side, segments, width, radius, color, center = [0, 0, 0]) {
  const point = angle => [side * width, center[1] + radius * Math.cos(angle), center[2] + radius * Math.sin(angle)]
  for (let index = 0; index < segments; index++) {
    g.tri([side * width, center[1], center[2]], point(side * 2 * PI * index / segments),
      point(side * 2 * PI * (index + 1) / segments), color, metal)
  }
}

function wheelSpokes(g, side) {
  const spoke = (from, to) => {
    const edge = ([radius, angle, spread, depth], sign, inset = 0) =>
      radial(side * (depth - inset), radius, angle + sign * side * spread)
    const foot = edge(from, -1), tip = edge(to, -1), far = edge(to, 1), heel = edge(from, 1)
    const mid = edge(from, -.44), end = edge(to, -.44)
    g.quad(foot, tip, end, mid, silver, metal)
    g.quad(mid, end, far, heel, alloy, metal)
    g.quad(foot, edge(from, -1, .023), edge(to, -1, .023), tip, graphite, metal)
    g.quad(heel, far, edge(to, 1, .023), edge(from, 1, .023), graphite, metal)
  }
  for (let index = 0; index < 6; index++) {
    const angle = index * PI / 3
    spoke([.054, angle, .467, .126], [.133, angle + .084, .168, .136])
    for (const branch of sides) {
      spoke([.133, angle + .084 + branch * .084, .084, .136],
        [.245, angle + .097 + branch * .223, .057, .151])
    }
    wheelDisc(g, side, 6, .146, .009, carbon, radial(0, .046, angle))
    for (let hole = 0; hole < 4; hole++) {
      const phase = angle + .357 + hole * .116, radius = .186 - hole * .011
      const dot = (depth, turn) => radial(side * .09, radius + depth, phase + side * turn)
      g.quad(dot(-.004, -.024), dot(.004, -.024), dot(.004, .024), dot(-.004, .024), graphite, metal)
    }
  }
}

export function buildWheel(g, detail = true) {
  if (!detail) {
    revolve(g, 16, [[-.152, .242], [-.143, axleHeight], [.143, axleHeight], [.152, .242]], graphite, rubber)
    for (const side of sides) {
      wheelDisc(g, side, 16, .152, .242, carbon)
      for (let index = 0; index < 5; index++) {
        const angle = index * PI * .4
        const corner = (radius, offset) => radial(side * .153, radius, angle + side * offset)
        g.quad(corner(.04, -.5), corner(.242, -.061), corner(.242, .207), corner(.04, .5), silver, metal)
      }
      wheelDisc(g, side, 5, .154, .057, alloy)
    }
    return
  }
  const shoulder = [[.143, .258], [.153, .272], [.154, .31], [.147, .332], [.132, .348],
    [.109, axleHeight], [.046, axleHeight], [.04, .352], [.034, axleHeight]]
  const tire = [...shoulder.map(([width, radius]) => [-width, radius]), ...shoulder.slice().reverse()]
  revolve(g, 32, tire, graphite, rubber)
  for (const side of sides) {
    revolve(g, 32, [[.143, .258], [.153, .251], [.15, .238]], silver, metal, side)
    revolve(g, 32, [[.15, .238], [.084, .226]], graphite, metal, side)
    wheelDisc(g, side, 32, .084, .226, voidBlack)
    revolve(g, 32, [[.087, .207], [.087, .119]], alloy, metal, side)
    wheelSpokes(g, side)
    revolve(g, 16, [[.118, .074], [.142, .061]], graphite, metal, side)
    wheelDisc(g, side, 16, .142, .061, alloy)
    wheelDisc(g, side, 12, .147, .029, carbon)
    for (let index = 0; index < 32; index++) {
      const angle = index * PI / 16
      const tread = (width, offset) => radial(side * width, .355, angle + side * offset)
      g.quad(tread(.051, .016), tread(.051, .042), tread(.107, .115), tread(.107, .087), carbon, rubber)
    }
  }
}
