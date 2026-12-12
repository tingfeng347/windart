const ground = 0.16
const peach = '#F8C8A8'
const aqua = '#9FD8CB'
const sand = '#F4E9D4'
const rose = '#FFB7C5'
const jade = '#82CBB2'
const gold = '#F1DA7A'
const ivory = '#FFFAF0'
const teal = '#00555A'
const south = 0, east = 1, north = 2, west = 3
const axes = [[1, 0], [0, -1], [-1, 0], [0, 1]]

function mix(start, end, fraction) {
  return '#' + [1, 3, 5].map(index => {
    const from = parseInt(start.slice(index, index + 2), 16)
    const to = parseInt(end.slice(index, index + 2), 16)
    return Math.round(from + (to - from) * fraction).toString(16).padStart(2, '0')
  }).join('')
}

const metal = mix(teal, ivory, 0.65)
const shadow = mix(teal, sand, 0.37)
const bronze = mix(teal, peach, 0.69)
const glass = [0.22, 0.38, 0.5, 0.67].map(light => mix(teal, aqua, light))
const themes = [
  [peach, ivory, jade], [aqua, ivory, rose], [ivory, peach, teal], [rose, sand, teal],
  [sand, jade, peach], [jade, ivory, gold], [ivory, aqua, rose], [sand, ivory, teal]
]
const promenade = [
  [['Marla', 3, 0, 3], ['Coral', 6, 2, 2], ['Baya', 0, 3, 5]],
  [['Nilo', 5, 1, 4], ['Siroco', 2, 0, 3], ['Riva', 3, 2, 2]],
  [['Isola', 4, 3, 5], ['Pearl', 1, 0, 3], ['Dalia', 0, 1, 3]],
  [['Cielo', 6, 2, 2], ['Miramar', 3, 3, 5], ['Sol', 5, 0, 4]],
  [['Marea', 0, 0, 4, -0.466], ['Luma', 1, 1, 3, 0.268], ['Brisa', 2, 2, 2]],
  [['Laguna', 3, 3, 4], ['Lido', 4, 1, 2], ['Nacre', 6, 0, 3]],
  [['Duna', 5, 2, 2], ['Alba', 0, 0, 4], ['Rosa', 3, 1, 3]],
  [['Solea', 6, 1, 3], ['Vela', 4, 3, 5], ['Rio', 1, 0, 3]]
]
const shops = ['GELATO', 'BAKERY', 'OYSTER BAR', 'CAFE', 'SURF CLUB', 'MARKET', 'BISTRO', 'JUICE', 'GALLERY', 'RECORDS']

function facade(g, lot, side) {
  const [alongX, alongZ] = axes[side]
  const width = side % 2 ? lot.depth : lot.width
  const depth = side % 2 ? lot.width : lot.depth
  const yaw = -side * Math.PI / 2
  const frontX = lot.x - alongZ * depth / 2
  const frontZ = lot.z + alongX * depth / 2
  function point(across, height, out) {
    return [frontX + alongX * across - alongZ * out, ground + height, frontZ + alongZ * across + alongX * out]
  }
  function box(across, bottom, out, span, height, reach, color, mat = 0) {
    g.box(...point(across, bottom + height / 2, out), span, height, reach, color, mat, yaw)
  }
  function panel(across, bottom, out, span, height, color, mat = 0) {
    const left = across - span / 2, right = across + span / 2
    g.quad(point(left, bottom, out), point(right, bottom, out),
      point(right, bottom + height, out), point(left, bottom + height, out), color, mat)
  }
  function sign(across, center, out, span, height, text, ink, paper, font = 'bold') {
    g.sign(...point(across, center, out), span, height, yaw, text, ink, paper, font)
  }
  return { point, box, panel, sign, width, depth }
}

function building(g, world, lot, height, color, baseHeight = height) {
  const { x, z, width, depth } = lot
  g.box(x, ground + baseHeight / 2, z, width, baseHeight, depth, color, 9)
  world.solid(x, z, width, depth, height)
}

function awning(g, face, center, span, top, reach, color, stripes, domed = false) {
  const { point } = face
  const left = center - span / 2
  const slope = reach * 0.28
  for (let stripe = 0; stripe < stripes; stripe++) {
    const start = left + span * stripe / stripes, end = left + span * (stripe + 1) / stripes
    const fabric = stripe % 2 ? ivory : color
    const outerLeft = point(start, top - slope, reach), outerRight = point(end, top - slope, reach)
    if (domed) {
      const ridgeLeft = point(start, top - 0.08, reach * 0.7), ridgeRight = point(end, top - 0.08, reach * 0.7)
      g.quad(point(start, top, 0.04), ridgeLeft, ridgeRight, point(end, top, 0.04), fabric)
      g.quad(ridgeLeft, outerLeft, outerRight, ridgeRight, fabric)
      g.tri(point(start, top - slope - 0.23, reach), point(end, top - slope - 0.23, reach), point((start + end) / 2, top - slope - 0.37, reach), fabric)
    } else {
      g.quad(point(start, top, 0.04), outerLeft, outerRight, point(end, top, 0.04), fabric)
    }
    g.quad(outerLeft, point(start, top - slope - 0.23, reach), point(end, top - slope - 0.23, reach), outerRight, fabric)
    if (stripe === 0 || stripe === stripes - 1) {
      const edge = stripe ? end : start
      g.tri(point(edge, top, 0.04), point(edge, top - slope, 0.04), point(edge, top - slope, reach), color)
      if (domed) g.tri(point(edge, top, 0.04), point(edge, top - slope, reach), point(edge, top - 0.08, reach * 0.7), color)
    }
  }
}

function storefront(g, face, accent, label, detailed, style = 0) {
  const { box, panel, sign, width } = face
  const bays = width < 29 ? 5 : 7
  const step = (width - 0.9) / bays
  const middle = (bays - 1) / 2
  panel(0, 0.08, 0.025, width - 0.74, 3.38, teal)
  for (let bay = -middle; bay <= middle; bay++) {
    const center = bay * step
    const bottom = bay === 0 ? 0.04 : 0.36
    panel(center, bottom, 0.05, step - 0.29, 3.32 - bottom, glass[(bay + bays) % 3], 2)
    panel(center, bottom, 0.08, 0.08, 3.32 - bottom, metal, 3)
    if (detailed) {
      panel(center, 2.5, 0.09, step - 0.26, 0.08, metal, 3)
      box(center - step / 2, 0, 0.09, 0.25, 3.5, 0.22, ivory, 9)
      if (bay !== 0) {
        box(center, 0.16, 0.13, step - 0.24, 0.21, 0.29, sand)
        panel(center, 2.36, 0.11, step - 0.44, 0.046, gold, 4)
        for (const direction of [-1, 1]) panel(center + step * 0.24 * direction, 2.57, 0.105, step * 0.46 - 0.14, 0.72, glass[1], 8)
      }
    }
  }
  for (const direction of [-1, 1]) {
    box(direction * step * 0.39, 0, 0.1, 0.11, 2.72, 0.16, bronze, 3)
    if (detailed) {
      box(direction * 0.18, 0.82, 0.16, 0.05, 0.83, 0.08, gold, 3)
      const jamb = direction * step * 0.5
      box(jamb, 0.04, 0.16, 0.43, 3.21, 0.38, ivory, 9)
      box(jamb, 1.44, 0.39, 0.26, 1.12, 0.14, teal, 3)
      box(jamb, 1.57, 0.48, 0.15, 0.86, 0.08, gold, 4)
      const display = direction * step * (middle - 0.25)
      if (direction < 0) {
        panel(display, 1.39, 0.12, 1.38, 0.68, teal)
        sign(display, 1.73, 0.15, 1.29, 0.53, 'OPEN', rose, 'transparent', 'condensed')
        for (const height of [1.44, 1.99]) panel(display, height, 0.155, 1.21, 0.035, rose, 4)
      } else {
        panel(display, 0.62, 0.13, 1.31, 1.58, ivory)
        panel(display, 0.7, 0.14, 1.15, 1.42, accent)
        sunburst(g, face, 1.4, 0.53, 0.16, teal, display)
        for (let band = 0; band < 4; band++) panel(display, 0.85 + band * 0.14, 0.16, 0.84 - band * 0.11, 0.053, ivory)
      }
    }
    if (accent) awning(g, face, direction * (middle + 1) * step / 2, middle * step - 0.26, 3.46,
      detailed ? 2.18 : 1.24, accent, detailed ? (style === 3 ? 11 : 17) : 9, style === 2)
  }
  if (label) sign(0, 3.92, 0.12, Math.min(width * 0.58, label.length * 0.81 + 1), 0.84, label, teal, 'transparent', 'condensed')
}

function blade(g, face, across, name, style) {
  const base = 5.05, height = 2.2 + name.length * 1.18
  const color = style === 1 ? rose : style === 3 ? aqua : gold
  const { box, point } = face
  for (const level of [base + 0.72, base + height - 1.1]) {
    box(across, level, 0.52, 0.16, 0.18, 1.14, bronze, 3)
  }
  box(across, base, 1.7, 0.4, height, 2.22, color)
  box(across, base + 0.12, 1.7, 0.45, height - 0.24, 2, teal, 3)
  const top = base + height
  if (style === 1) {
    g.tube(point(across - 0.21, top - 0.07, 1.7), point(across + 0.21, top - 0.07, 1.7), 1.11, 1.11, rose, 4, 20)
    g.tube(point(across - 0.23, top - 0.07, 1.7), point(across + 0.23, top - 0.07, 1.7), 0.97, 0.97, teal, 0, 20)
  } else {
    for (let step = 0; step < 3; step++) {
      box(across, top + step * 0.24, 1.7, 0.41, 0.24, 1.74 - step * 0.48, step === 1 ? teal : color, step === 1 ? 0 : 4)
    }
  }
  for (const direction of [-1, 1]) {
    const side = direction * 0.24
    for (const edge of [0.82, 2.58]) box(side + across, base + 0.3, edge, 0.045, height - 0.6, 0.055, color, 4)
    if (style === 1) {
      const star = point(side + across, top + 0.18, 1.7)
      function tip(index) {
        const angle = index * Math.PI / 8, radius = index % 2 ? 0.16 : index % 4 ? 0.39 : 0.61
        return point(side + across, top + 0.18 + Math.cos(angle) * radius, 1.7 + Math.sin(angle) * radius)
      }
      for (let ray = 0; ray < 16; ray++) g.tri(star, tip(ray), tip(ray + 1), gold, 4)
    }
    g.sign(...point(across + direction * 0.266, base + height / 2, 1.7), 1.59, height - 0.83,
      direction < 0 ? 0 : Math.PI, name.toUpperCase(), style === 1 ? rose : ivory, 'transparent', 'bold', true)
  }
  for (let line = 0; line < 3; line++) box(across, base + 0.18 + 0.15 * line, 1.69, 0.51, 0.06, 2.34, color, 4)
}

function terrace(g, face, center, span, level, reach, trim, curved) {
  const { point } = face
  const radius = curved ? Math.min(1.46, reach - 0.1) : 0
  const left = center - span / 2, right = center + span / 2
  const path = [[left, 0.01]]
  const segments = curved ? 5 : 0
  for (const direction of [-1, 1]) {
    for (let step = 0; step <= segments; step++) {
      const angle = segments ? Math.PI / 2 * (direction < 0 ? step / segments : 1 - step / segments) : 0
      path.push([center + direction * (span / 2 - radius + Math.cos(angle) * radius), reach - radius + Math.sin(angle) * radius])
    }
  }
  path.push([right, 0.01])
  const bands = [[0, 0.22, trim, 0], [0.22, 0.31, teal, 3], [0.31, 1.03, glass[3], 2], [1.03, 1.1, ivory, 3]]
  for (let index = 1; index < path.length; index++) {
    const [from, start] = path[index - 1], [to, end] = path[index]
    for (const [low, high, color, mat] of bands) {
      g.quad(point(from, level + low, start), point(to, level + low, end),
        point(to, level + high, end), point(from, level + high, start), color, mat)
    }
    for (const offset of [0, 0.22]) {
      g.tri(point(center, level + offset, 0), point(from, level + offset, start), point(to, level + offset, end), trim)
    }
  }
  const posts = Math.ceil((span - 2 * radius) / 2.4)
  for (let index = 1; index < posts; index++) {
    face.panel(left + radius + (span - radius * 2) * index / posts, level + 0.23, reach + 0.024, 0.065, 0.83, metal, 3)
  }
}

function sunburst(g, face, base, radius, out, accent, offset = 0) {
  const { point } = face
  const center = point(offset, base, out)
  function ray(index, length) {
    const angle = index * Math.PI / 20
    return point(offset + length * Math.cos(angle), base + length * Math.sin(angle), out)
  }
  for (let index = 0; index < 20; index++) {
    const inner = ray(index, radius * 0.43), next = ray(index + 1, radius * 0.43)
    g.tri(center, inner, next, gold, 4)
    g.quad(inner, ray(index, radius), ray(index + 1, radius), next, index % 2 ? ivory : accent)
  }
}

function arch(g, face, center, base, span, rise, trim) {
  const { panel, point } = face
  const shoulder = base + rise - span / 2
  panel(center, base, 0.06, span, shoulder - base, glass[1], 8)
  panel(center, base, 0.09, 0.08, shoulder - base, ivory)
  for (const direction of [-1, 1]) panel(center + direction * (span / 2 + 0.12), base, 0.07, 0.24, shoulder - base, trim)
  const origin = point(center, shoulder, 0.06)
  function curve(index, radius) {
    const angle = Math.PI * index / 10
    return point(center + radius * Math.cos(angle), shoulder + radius * Math.sin(angle), 0.06)
  }
  for (let index = 0; index < 10; index++) {
    const start = curve(index, span / 2), end = curve(index + 1, span / 2)
    g.tri(origin, start, end, glass[0], 2)
    g.quad(start, curve(index, span / 2 + 0.24), curve(index + 1, span / 2 + 0.24), end, trim)
  }
}

function windows(face, level, count, seed, detailed, offset = 0, width = face.width) {
  const { panel } = face
  const pitch = (width - 1.6) / count
  const span = Math.min(pitch - 0.62, 3.6)
  for (let index = 0; index < count; index++) {
    const center = offset + (index - (count - 1) / 2) * pitch
    if (detailed) panel(center, level + 0.49, 0.024, span + 0.24, 2.37, ivory)
    panel(center, level + 0.61, 0.054, span, 2.08, glass[(index + seed) % 4], 8)
    if (detailed) {
      panel(center, level + 0.61, 0.083, 0.085, 2.08, metal, 3)
      panel(center, level + 2.23, 0.086, span, 0.075, ivory)
    }
  }
}

function decoCrown(g, face, roof, trim, accent) {
  const { box, panel } = face
  const height = roof - 4.5
  box(0, 4.5, 0.24, 6.36, height + 2.36, 0.58, trim, 9)
  box(0, roof + 2.33, -0.88, 4.96, 0.47, 2.82, trim, 9)
  box(0, roof + 2.8, -0.88, 3.64, 0.4, 2.82, accent, 9)
  panel(0, 4.6, 0.55, 4.3, height - 0.15, teal, 2)
  for (let level = 4.5; level < roof - 1; level += 3.32) {
    panel(0, level + 0.56, 0.58, 4.2, 2.24, glass[2], 8)
    box(0, level + 0.21, 0.69, 4.9, 0.14, 0.34, accent)
  }
  for (const direction of [-1, 1]) {
    box(direction * 0.81, 4.5, 0.73, 0.24, height, 0.47, trim, 9)
    box(direction * 2.38, 4.5, 0.62, 0.43, height + 1.67, 0.72, trim, 9)
    box(direction * 2.38, 4.67, 1.01, 0.105, height + 1.26, 0.08, gold, 4)
    box(direction * 2.88, 4.5, 0.53, 0.16, height + 1.05, 0.38, accent)
  }
  sunburst(g, face, roof + 0.09, 2.09, 0.59, accent)
}

function roofDeck(face, roof, trim, accent, pergola) {
  const { box, width, depth } = face
  box(0, roof, -depth / 2, width + 0.48, 0.25, depth + 0.48, trim)
  box(0, roof + 0.25, -depth * 0.64, width * 0.36, 2.12, depth * 0.33, trim, 9)
  box(0, roof + 2.37, -depth * 0.64, width * 0.36 + 0.46, 0.19, depth * 0.33 + 0.46, accent)
  for (const direction of [-1, 1]) {
    box(0, roof + 0.25, -depth / 2 + direction * (depth / 2 - 0.15), width, 0.52, 0.29, trim, 9)
    box(direction * (width / 2 - 0.15), roof + 0.25, -depth / 2, 0.29, 0.52, depth - 0.6, trim, 9)
  }
  if (!pergola) return
  const center = -width * 0.19
  for (const direction of [-1, 1]) {
    for (const out of [-1.3, -5.3]) box(center + direction * 4.4, roof + 0.25, out, 0.22, 2.6, 0.22, ivory)
    box(center, roof + 2.85, -3.3 + direction * 2, 9.65, 0.23, 0.26, accent)
  }
  for (let beam = -5; beam <= 5; beam++) box(center + beam * 0.91, roof + 3.08, -3.3, 0.32, 0.14, 5.4, ivory)
}

function marquee(g, face, name, style, trim) {
  const { box, panel, point, sign } = face
  const light = [gold, rose, aqua, peach][style]
  const half = style === 1 ? 2.67 : 3.18
  box(0, 3.27, 1.39, half * 2 + 0.22, 0.24, 2.87, trim)
  box(0, 3.51, 2.62, half * 2, 1.17, 0.35, teal)
  for (const base of [3.54, 4.57]) box(0, base, 2.82, half * 2 + 0.05, 0.058, 0.08, light, 4)
  sign(0, 4.09, 2.835, half * 1.86, 1.01, name, ivory, 'transparent', 'script')
  if (style === 1) {
    for (const direction of [-1, 1]) {
      const center = direction * half
      for (const [level, height, radius, color, mat] of [[3.27, 1.4, 0.71, teal, 0], [3.54, 0.07, 0.76, rose, 4], [4.56, 0.07, 0.76, rose, 4]]) {
        g.tube(point(center, level, 2.09), point(center, level + height, 2.09), radius, radius, color, mat, 16)
      }
    }
  } else if (style === 0) {
    for (let tier = 0; tier < 3; tier++) box(0, 4.68 + tier * 0.18, 2.52, 4.76 - tier * 1.28, 0.18, 0.61, tier === 1 ? teal : trim)
  } else {
    for (let bulb = -10; bulb <= 10; bulb++) panel(bulb * 0.29, 3.36, 2.85, 0.11, 0.09, gold, 4)
  }
}

function hotel(g, world, lot, spec, position, index) {
  const [name, scheme, style, floors, bladeOffset = [-0.29, 0.31, 0, 0][style]] = spec
  const [wall, trim, accent] = themes[scheme]
  const roof = 4.5 + 3.32 * floors
  const front = facade(g, lot, east)
  const { box, panel, width, sign } = front
  building(g, world, lot, roof, wall)
  storefront(g, front, accent, null, true, style)
  box(0, 4.36, 0.21, width + 0.36, 0.29, 0.66, trim)
  marquee(g, front, name, style, trim)
  for (const direction of [-1, 1]) {
    const center = direction * (width * 0.25 + 1.6)
    sign(center, 3.91, 0.08, 6.24, 0.69, shops[(index + (direction < 0 ? 0 : 3)) % shops.length], teal, 'transparent', 'condensed')
    box(direction * (width / 2 - 0.26), 0, 0.12, 0.52, 4.36, 0.34, trim, 9)
  }
  const back = facade(g, lot, west)
  const sides = [facade(g, lot, south), facade(g, lot, north)]
  for (let floorIndex = 0; floorIndex < floors; floorIndex++) {
    const level = 4.5 + floorIndex * 3.32
    const seed = index + floorIndex
    windows(back, level, 6, seed, false)
    for (let end = 0; end < 2; end++) {
      const exposed = position === (end ? 0 : 2)
      const side = sides[end]
      windows(side, level, 6, seed, exposed)
      if (exposed) side.box(0, level + 2.87, 0.27, side.width + 0.38, 0.16, 0.68, trim)
    }
    if (style === 0) {
      for (const direction of [-1, 1]) windows(front, level, 3, seed, true, direction * (width / 4 + 1.6), width / 2 - 3.2)
      for (const offset of [2.84, 3.12]) box(0, level + offset, 0.26, width + 0.58, 0.13, 0.63, trim)
      panel(0, level + 2.98, 0.31, width, 0.12, accent)
    } else if (style === 1) {
      windows(front, level, 5, seed, true, -width * 0.145, width * 0.71)
      terrace(g, front, -width * 0.145, width * 0.71, level, 2.49, trim, true)
      const porthole = width * 0.405 + 0.86
      g.tube(front.point(porthole, level + 1.6, 0), front.point(porthole, level + 1.6, 0.28), 1.06, 1.06, trim, 0, 18)
      g.tube(front.point(porthole, level + 1.6, 0.27), front.point(porthole, level + 1.6, 0.32), 0.83, 0.83, glass[0], 8, 18)
      box(0, level + 2.97, 0.29, width + 0.56, 0.2, 0.72, trim)
    } else if (style === 2) {
      for (let bay = -2; bay <= 2; bay++) arch(g, front, bay * width / 5, level + 0.23, 2.64, 2.68, trim)
      terrace(g, front, 0, width - 0.9, level, 1.46, trim, false)
    } else {
      for (const direction of [-1, 1]) {
        windows(front, level, 3, seed, true, direction * width * 0.31, width * 0.38)
        terrace(g, front, direction * width * 0.305, width * 0.34, level, 1.87, trim, false)
      }
    }
  }
  roofDeck(front, roof, trim, accent, style === 1 || style === 2)
  if (style === 0) {
    decoCrown(g, front, roof, trim, accent)
  } else if (style === 1) {
    box(width * 0.31, 4.5, 0.22, 3.54, roof - 3.16, 0.56, trim, 9)
    for (let rib = -2; rib <= 2; rib++) box(width * 0.31 + rib * 0.43, 4.5, 0.51, 0.14, roof - 3.45, 0.18, accent)
    box(-width * 0.145, roof + 0.72, -0.19, 9.4, 1.78, 0.42, teal)
    sign(-width * 0.145, roof + 1.58, 0.06, 9.14, 1.63, name, ivory, 'transparent', 'script')
  } else if (style === 2) {
    box(0, roof + 0.75, -0.24, 8.38, 1.91, 0.62, teal, 9)
    sign(0, roof + 1.68, 0.12, 7.89, 1.46, name, ivory, 'transparent', 'script')
  } else {
    panel(0, 4.52, 0.11, width * 0.18, roof - 4.54, glass[1], 2)
    for (const direction of [-1, 1]) {
      for (let rib = 0; rib < 3; rib++) box(direction * (width * 0.09 + rib * 0.48), 4.5, 0.38, 0.22, roof - 2.12 - rib * 0.51, 0.83, trim, 9)
    }
  }
  const bladeText = name.length <= 5 ? name : 'Hotel'
  if (style !== 2) blade(g, front, width * bladeOffset, bladeText, style)
  if (position !== 1) {
    const side = sides[position === 0 ? 1 : 0]
    storefront(g, side, accent, shops[(index + 5) % shops.length], false)
    side.box(0, 4.37, 0.22, side.width + 0.46, 0.23, 0.73, trim)
    for (const direction of [-1, 1]) {
      const across = direction * (side.width / 2 - 0.46)
      side.box(across, 4.5, 0.27, 0.79, roof - 3.22, 0.63, trim, 9)
      side.panel(across, 4.82, 0.61, 0.26, roof - 4.05, accent)
    }
    side.box(0, roof + 0.48, -0.26, 11.4, 1.94, 0.68, teal)
    side.sign(0, roof + 1.46, 0.13, 8.56, 1.73, name, ivory, 'transparent', 'script')
    for (const direction of [-1, 1]) {
      for (let stripe = 0; stripe < 3; stripe++) side.panel(direction * 4.22, roof + 1.1 + stripe * 0.28, 0.12, 2.37 - stripe * 0.38, 0.097, gold, 4)
    }
  }
  storefront(g, back, null, null, false)
}

function streetLevel(g, lot, main, corner, theme, index) {
  const [, trim, accent] = theme
  const front = facade(g, lot, main)
  storefront(g, front, index % 3 ? accent : null, shops[index % shops.length], false)
  front.box(0, 4.37, 0.39, front.width + 0.46, 0.22, 1.06, trim)
  if (index % 3 === 0) front.box(0, 3.22, 0.72, front.width - 0.74, 0.19, 1.51, accent, 3)
  const flank = facade(g, lot, corner)
  const span = (flank.width - 1.7) / 5
  for (let bay = -2; bay <= 2; bay++) {
    flank.panel(bay * span, 0.34, 0.05, span - 0.44, 2.96, glass[(index + bay + 4) % 3], 2)
    flank.panel(bay * span, 0.34, 0.08, 0.1, 2.96, metal, 3)
  }
  flank.box(0, 3.31, 0.57, flank.width - 0.75, 0.22, 1.26, trim)
  for (const side of [(corner + 2) % 4, (main + 2) % 4]) {
    const rear = facade(g, lot, side)
    rear.panel(0, 0.025, 0.055, 3.32, 3.16, shadow, 3)
    rear.panel(0, 0.025, 0.085, 0.08, 3.16, metal, 3)
    for (const direction of [-1, 1]) rear.panel(direction * rear.width * 0.28, 1.17, 0.045, rear.width * 0.27, 1.38, glass[0], 8)
  }
}

function midrise(g, world, lot, main, corner, theme, index, floors) {
  const [wall, trim, accent] = theme
  const roof = 4.5 + floors * 3.32
  building(g, world, lot, roof, wall)
  streetLevel(g, lot, main, corner, theme, index)
  const style = index % 4
  for (let side = 0; side < 4; side++) {
    const face = facade(g, lot, side)
    const exposed = side === main || side === corner
    const bays = Math.max(4, Math.floor((face.width - 1) / (style === 2 ? 3.55 : 4.55)))
    for (let floorIndex = 0; floorIndex < floors; floorIndex++) {
      const level = 4.5 + floorIndex * 3.32
      if (style === 1 && exposed) {
        face.panel(0, level + 0.38, 0.035, face.width - 1.2, 2.36, teal)
        const pitch = (face.width - 1.23) / (bays * 2)
        for (let pane = 0; pane < bays * 2; pane++) {
          face.panel((pane - bays + 0.5) * pitch, level + 0.47, 0.065, pitch - 0.12, 2.17, glass[(pane + floorIndex) % 4], 8)
        }
      } else {
        windows(face, level, bays, index + floorIndex, exposed)
      }
      if (exposed && style !== 2) face.box(0, level + 2.86, 0.23, face.width + 0.45, 0.19, 0.62, trim)
      if (side === main && style === 3) terrace(g, face, 0, face.width - 1.84, level, 1.38, trim, false)
    }
    if (style === 2 && exposed) {
      for (let pier = 0; pier <= bays; pier++) {
        const across = (pier / bays - 0.5) * (face.width - 1.6)
        face.box(across, 4.55, 0.28, 0.31, roof - 4.11, 0.66, trim, 9)
      }
    }
  }
  const front = facade(g, lot, main)
  const { width, depth, box } = front
  box(0, roof, -depth / 2, width + 0.95, 0.32, depth + 0.95, trim)
  box(0, roof + 0.32, -depth / 2, width - 0.25, 0.24, depth - 0.25, accent)
  box(-width * 0.16, roof + 0.56, -depth * 0.56, width * 0.38, 1.72, depth * 0.34, trim, 9)
  for (let vent = 0; vent < 3; vent++) {
    box(width * 0.24, roof + 0.56, -depth / 2 + vent * 2.55, 3.51, 1.13, 1.81, metal, 3)
    box(width * 0.24, roof + 1.69, -depth / 2 + vent * 2.55, 2.97, 0.08, 1.5, shadow, 3)
  }
}

function tower(g, world, lot, main, corner, theme, index, floors) {
  const [wall, trim, accent] = theme
  const lobby = 7.9, roof = lobby + floors * 3.4
  const style = index % 4
  const residential = style === 0 || style === 3
  building(g, world, lot, roof, wall, lobby)
  streetLevel(g, lot, main, corner, theme, index)
  for (let side = 0; side < 4; side++) {
    const face = facade(g, lot, side)
    windows(face, 4.49, Math.floor(face.width / 3.82), index + side, side === main || side === corner)
  }
  g.box(lot.x, ground + lobby, lot.z, lot.width + 0.98, 0.44, lot.depth + 0.98, trim)
  const shaft = {
    x: lot.x + (index % 3 - 1) * 1.16, z: lot.z + (index % 5 - 2) * 0.56,
    width: lot.width * (style === 2 ? 0.66 : 0.76), depth: lot.depth * (style === 1 ? 0.78 : 0.69)
  }
  const { x, z, width, depth } = shaft
  const rise = roof - lobby
  g.box(x, ground + lobby + rise / 2, z, width, rise, depth, glass[1 + index % 3], 10)
  const front = facade(g, shaft, main)
  if (residential) {
    const flank = facade(g, shaft, corner)
    for (let floorIndex = 0; floorIndex < floors; floorIndex++) {
      const level = lobby + floorIndex * 3.4 + 0.22
      const reach = style === 3 && floorIndex % 2 ? 0.62 : 1.48
      g.box(x, ground + level, z, width + reach * 2, 0.25, depth + reach * 2, trim)
      for (const face of [front, flank]) {
        face.panel(0, level + 0.12, reach, face.width + reach * 2, 0.94, glass[3], 2)
        face.panel(0, level + 1.06, reach, face.width + reach * 2, 0.082, ivory, 3)
      }
    }
    const spine = (style ? -1 : 1) * (front.width * 0.5 - 2.2)
    front.box(spine, lobby, 0.71, 4.07, rise + 2.81, 2.04, wall, 9)
    front.panel(spine, lobby + 1.04, 1.76, 2.25, rise, glass[0], 10)
    flank.box(-flank.width * 0.27, lobby, 0.78, 1.06, rise + 1.25, 1.81, ivory, 9)
  } else {
    for (let side = 0; side < 4; side++) {
      const face = facade(g, shaft, side)
      const fins = style === 2 ? 3 : 5
      for (let fin = 0; fin <= fins; fin++) {
        const across = (fin / fins - 0.5) * (face.width - 0.68)
        face.box(across, lobby, 0.26, fin === 0 || fin === fins ? 0.72 : 0.31, rise + 0.8, 0.67, style === 2 ? trim : metal, 3)
      }
    }
    for (let floorIndex = 4; floorIndex < floors; floorIndex += style === 2 ? 7 : 5) {
      g.box(x, ground + lobby + 3.4 * floorIndex, z, width + 1.43, 0.6, depth + 1.43, trim)
    }
    front.box(front.width * 0.29, lobby, -0.29, front.width * 0.23, rise + 3.4, 3.08, glass[0], 10)
  }
  g.box(x, ground + roof, z, width + 2.37, 0.49, depth + 2.37, trim)
  const crown = style === 2 ? 3 : 1
  for (let step = 0; step < crown; step++) {
    const scale = 0.65 - step * 0.16
    const level = ground + roof + step * 3.4
    g.box(x, level + 1.7, z, width * scale, 3.4, depth * scale, residential ? wall : glass[2], residential ? 9 : 10)
    g.box(x, level + 3.4, z, width * scale + 1, 0.28, depth * scale + 1, accent, 3)
  }
  if (floors >= 22) {
    const top = ground + roof + crown * 3.4
    g.tube([x, top, z], [x, top + 12.8, z], 0.38, 0.1, metal, 3, 6)
    g.box(x, top + 12.8, z, 0.44, 0.64, 0.44, gold, 4)
  }
}

function paving(g, x, z, width, depth, elevation, color, mat = 0) {
  const left = x - width / 2, right = x + width / 2
  const near = z + depth / 2, far = z - depth / 2
  const height = ground + elevation
  g.quad([left, height, near], [right, height, near], [right, height, far], [left, height, far], color, mat)
}

function cafe(g, world, lot, trim) {
  const front = facade(g, lot, east)
  for (const direction of [-1, 1]) {
    const center = direction * front.width * 0.285
    const [x, , z] = front.point(center, 0, 1.56)
    front.box(center, 0, 1.56, 4.88, 0.14, 2.51, sand)
    front.box(center, 0.14, 2.73, 4.88, 0.52, 0.18, trim, 9)
    front.box(center, 0.66, 2.73, 4.92, 0.08, 0.22, ivory)
    for (const seat of [-1, 1]) {
      const across = center + seat * 1.17
      front.box(across, 0.14, 1.54, 0.19, 0.73, 0.19, teal, 3)
      front.box(across, 0.87, 1.54, 1.07, 0.09, 1.13, ivory)
      for (const offset of [-0.78, 0.78]) {
        front.box(across + offset, 0.14, 1.54, 0.44, 0.46, 0.57, bronze)
        front.box(across + offset * 1.22, 0.6, 1.54, 0.09, 0.53, 0.57, trim)
      }
    }
    world.solid(x, z, 2.56, 4.92, 1.13)
  }
}

function poolCourt(g, world, x, z, accent) {
  paving(g, x, z, 21.7, 53, 0.02, sand)
  paving(g, x, z, 19.8, 51.1, 0.035, ivory)
  g.box(x, ground + 0.13, z, 10.6, 0.26, 29.1, aqua)
  paving(g, x, z, 10, 28.5, 0.275, glass[3], 2)
  world.solid(x, z, 10.6, 29.1, 0.26)
  for (const direction of [-1, 1]) {
    g.box(x + direction * 5.14, ground + 0.27, z, 0.49, 0.12, 29.4, sand)
    g.box(x, ground + 0.27, z + direction * 14.46, 9.8, 0.12, 0.48, sand)
    for (let row = -1; row <= 1; row++) {
      const centerX = x + direction * 8.33, centerZ = z + row * 10.7
      g.tube([centerX, ground, centerZ], [centerX, ground + 2.65, centerZ], 0.061, 0.049, bronze, 3, 6)
      const tip = [centerX, ground + 3.03, centerZ]
      function rim(step) {
        const angle = step * Math.PI / 6
        return [centerX + Math.cos(angle) * 2.15, ground + 2.39, centerZ + Math.sin(angle) * 2.15]
      }
      for (let wedge = 0; wedge < 12; wedge++) g.tri(tip, rim(wedge + 1), rim(wedge), wedge % 2 ? ivory : accent)
      for (const offset of [-1.03, 1.03]) {
        g.box(centerX - direction * 0.34, ground + 0.24, centerZ + offset, 2.75, 0.41, 0.93, bronze)
        g.box(centerX - direction * 0.34, ground + 0.51, centerZ + offset, 2.79, 0.17, 0.97, accent)
        g.box(centerX + direction * 0.59, ground + 0.69, centerZ + offset, 0.78, 0.2, 0.88, ivory)
      }
      world.solid(centerX - direction * 0.34, centerZ, 2.79, 3.03, 0.8)
    }
    for (let step = 0; step < 3; step++) {
      g.box(x, ground + 0.2 - step * 0.06, z + direction * (15.04 + 0.59 * step), 5.3, 0.15, 0.6, aqua)
    }
  }
}

function square(g, world, x, z, index) {
  paving(g, x, z, 10.9, 32.6, 0.02, sand)
  paving(g, x, z, 30.6, 10.9, 0.022, sand)
  paving(g, x, z, 9.6, 9.6, 0.04, ivory)
  if (index % 2 === 0) {
    g.tube([x, ground, z], [x, ground + 0.56, z], 3.46, 3.46, ivory, 0, 16)
    g.tube([x, ground + 0.56, z], [x, ground + 0.62, z], 3.1, 3.1, aqua, 2, 16)
    g.tube([x, ground + 0.62, z], [x, ground + 1.88, z], 0.73, 0.38, sand, 0, 10)
    g.tube([x, ground + 1.88, z], [x, ground + 2.27, z], 0.52, 1.62, jade, 3, 12)
    world.solid(x, z, 6.92, 6.92, 2.27)
  } else {
    const color = themes[index % themes.length][0]
    g.box(x, ground + 1.54, z, 5.4, 3.08, 4.36, color, 9)
    g.box(x, ground + 3.09, z, 7.46, 0.28, 6.08, ivory)
    for (const direction of [-1, 1]) {
      g.box(x, ground + 1.93, z + direction * 2.19, 4.77, 1.54, 0.08, glass[0], 2)
      g.box(x, ground + 1.13, z + direction * 2.42, 5.01, 0.11, 0.63, teal, 3)
    }
    world.solid(x, z, 5.4, 5.47, 3.23)
  }
  for (const direction of [-1, 1]) {
    for (const offset of [-1, 1]) {
      const seatX = x + 3.84 * direction, seatZ = z + offset * 8.28
      g.box(seatX, ground + 0.29, seatZ, 0.92, 0.51, 4.12, sand, 9)
      g.box(seatX, ground + 0.58, seatZ, 1.01, 0.12, 4.21, bronze)
      world.solid(seatX, seatZ, 1.01, 4.21, 0.64)
    }
  }
}

const peaks = [
  [12, 22, 16], [17, 31, 24], [10, 25, 18], [7, 14, 15],
  [5, 9, 11], [9, 13, 6], [6, 8, 13], [11, 6, 9]
]

function inlandBlock(g, world, column, row) {
  const block = row * 3 + column
  const peak = peaks[row][column]
  const centerX = (world.xs[column] + world.xs[column + 1]) / 2 + (world.random() - 0.5) * 7
  const centerZ = (world.zs[row] + world.zs[row + 1]) / 2 + (world.random() - 0.5) * 8
  const lead = Math.floor(world.random() * 4)
  const order = [lead, lead ^ 3, lead ^ (block % 2 ? 1 : 2), lead ^ (block % 2 ? 2 : 1)]
  const count = peak > 22 ? 3 : peak >= 13 ? 2 : peak >= 8 ? 1 : 0
  for (let rank = 0; rank < 4; rank++) {
    const atEast = order[rank] % 2, atSouth = order[rank] >> 1
    const outerX = world.xs[column + atEast] + (atEast ? -1 : 1) * (14.83 + world.random() * 1.6)
    const outerZ = world.zs[row + atSouth] + (atSouth ? -1 : 1) * (14.84 + world.random() * 1.7)
    const innerX = centerX + (atEast ? 1 : -1) * (5.74 + world.random() * 3.23)
    const innerZ = centerZ + (atSouth ? 1 : -1) * (5.74 + world.random() * 3.45)
    const lot = { x: (outerX + innerX) / 2, z: (outerZ + innerZ) / 2, width: Math.abs(outerX - innerX), depth: Math.abs(outerZ - innerZ) }
    const faces = [atEast ? east : west, atSouth ? south : north]
    if ((block + rank) % 2) faces.reverse()
    const theme = themes[(block * 3 + rank * 5 + Math.floor(world.random() * 3)) % themes.length]
    const index = block * 12 + rank * 4 + (peak === 31 && !rank ? 2 : Math.floor(world.random() * 4))
    if (rank < count) {
      tower(g, world, lot, ...faces, theme, index, Math.round(peak * [1, 0.68, 0.44][rank]))
    } else {
      midrise(g, world, lot, ...faces, theme, index, 1 + Math.floor(world.random() * (peak >= 8 ? 5 : 3)))
    }
  }
  square(g, world, centerX, centerZ, block)
}

function beachBlock(g, world, column, row) {
  const left = world.xs[column], right = world.xs[column + 1]
  const start = world.zs[row], end = world.zs[row + 1], center = (start + end) / 2
  const gap = 1.85, span = end - start - 29.2 - 2 * gap
  const lengths = row === 4 ? [0.42, 0.33, 0.25] : [[0.34, 0.33, 0.33], [0.38, 0.33, 0.29], [0.31, 0.3, 0.39]][row % 3]
  let edge = start + 14.6
  for (let position = 0; position < 3; position++) {
    const spec = promenade[row][position]
    const depth = lengths[position] * span, width = 20.4 + world.random() * 5.1
    const lot = { x: right - 18.88 - width / 2, z: edge + depth / 2, width, depth }
    hotel(g, world, lot, spec, position, row * 3 + position)
    cafe(g, world, lot, themes[spec[1]][2])
    edge += gap + depth
  }
  poolCourt(g, world, right - 56.6, center, [peach, jade, rose, gold][row % 4])
  const heights = [14, 17, 22, 12, 8, 11, 9, 13]
  for (let half = 0; half < 2; half++) {
    const width = 31.4 + world.random() * 3.6, depth = 34.2 + world.random() * 2.5
    const lot = { x: left + 14.85 + width / 2, z: half ? end - 14.85 - depth / 2 : start + 14.85 + depth / 2, width, depth }
    const theme = themes[(row + half * 3) % themes.length]
    const corner = half ? south : north
    if (half === row % 2) tower(g, world, lot, west, corner, theme, 12 * row + (row % 3 ? 0 : 3), heights[row])
    else midrise(g, world, lot, west, corner, theme, row * 5 + 1, 2 + row % 3)
  }
}

function horizonTower(g, world, x, z, floors, index) {
  const width = 21 + world.random() * 11, depth = 23 + world.random() * 12
  const height = 3.4 * floors
  const style = index % 3
  const trim = [ivory, sand, aqua, peach][index % 4]
  const pane = glass[1 + Math.floor(world.random() * 3)]
  world.solid(x, z, width, depth, height)
  g.box(x, ground + height / 2, z, width, height, depth, pane, 10)
  for (let floorIndex = 2; floorIndex <= floors; floorIndex += [2, 6, 9][style]) {
    g.box(x, ground + floorIndex * 3.4, z, width + 1.73, 0.49, depth + 1.73, trim)
  }
  for (const direction of [-1, 1]) {
    g.box(x + direction * (width * 0.5 - 1.35), ground + height / 2, z, 1.54, height, depth + 1.18, trim, 9)
  }
  for (let step = 0; step <= style; step++) {
    const scale = 0.78 - step * 0.21, level = ground + height + step * 5.1
    g.box(x, level + 2.55, z, width * scale, 5.1, depth * scale, pane, 10)
    g.box(x, level + 5.1, z, width * scale + 0.89, 0.45, depth * scale + 0.89, trim)
  }
  if (style === 2 && floors >= 24) {
    g.tube([x, ground + height + 15.3, z], [x, ground + height + 32, z], 0.52, 0.14, metal, 3, 6)
  }
}

function skyline(g, world) {
  const northHeights = [16, 23, 13, 28, 18, 12, 21, 16, 22, 11, 18]
  for (let row = 0; row < 2; row++) {
    const z = -481 - row * 91
    for (let index = 0; index < northHeights.length; index++) {
      const x = 6 - index * 43 - row * 19
      if (index % 3 === 0) g.group(x - 43, z, 1280)
      const floors = row ? 13 + Math.floor(world.random() * 20) : northHeights[index]
      horizonTower(g, world, x, z - world.random() * 32, floors, index + row * 4)
    }
  }
  for (let index = 0; index < 20; index++) {
    const z = -430 + 48 * index
    if (index % 4 === 0) g.group(-517, z + 72, 1090)
    horizonTower(g, world, -496 - world.random() * 55, z, 8 + Math.floor(world.random() * 16), index)
  }
}

export function buildArchitecture(g, world) {
  const { xs, zs } = world
  for (let row = 0; row < zs.length - 1; row++) {
    for (let column = 0; column < xs.length - 1; column++) {
      g.group((xs[column] + xs[column + 1]) / 2, (zs[row] + zs[row + 1]) / 2, 380)
      if (column === xs.length - 2) beachBlock(g, world, column, row)
      else inlandBlock(g, world, column, row)
    }
  }
  skyline(g, world)
}
