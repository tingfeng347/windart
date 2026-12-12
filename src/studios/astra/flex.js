import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, finish, instances, mesh, PI, point, texture } from './materials.js'
import { frame, strips, stripSamples, patternSheet } from './pattern.js'

const offsetX = 98,
  offsetY = 42,
  filmWidth = 256,
  filmHeight = 92

function artwork() {
  return texture(4096, 1472, (ctx, w, h) => {
    ctx.setTransform(w / filmWidth, 0, 0, -h / filmHeight, offsetX * 16, h - offsetY * 16)
    const base = ctx.createLinearGradient(-95, -30, 143, 35)
    for (const [t, c] of [
      [0, '#c7691a'],
      [0.28, '#f29a28'],
      [0.52, '#d77c1d'],
      [0.83, '#f0a035'],
      [1, '#d37723'],
    ])
      base.addColorStop(t, c)
    ctx.fillStyle = base
    ctx.fillRect(-offsetX, -offsetY, filmWidth, filmHeight)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    function path(p, width, color) {
      ctx.beginPath()
      for (const xy of p) ctx.lineTo(...xy)
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    }
    function trace(p, scale = 1) {
      path(p, 0.29 * scale, '#9b4b15')
      path(p, 0.155 * scale, '#ffcb6c')
    }
    for (let i = 0; i < 12; i++) {
      const y = (i - 5.5) * 0.54
      const sy = (i - 5.5) * 0.34
      const guide = i < 6 ? -1 : 1
      const route = [
        [-94, -8 + sy],
        [-85, -8 + sy],
        [-82, -8 + y],
        [-52 - y * 0.32, -8 + y],
        [-44 - y * 0.32, y],
        [-40, y],
        [99, y],
        [109 + y * 0.34, y],
        [125 + y * 0.34, -16 + y],
        [137, -16 + y],
        [140, -16 + sy],
        [152, -16 + sy],
      ]
      if (i < 4)
        route.splice(
          7,
          0,
          ...Array.from({ length: 9 }, (_, k) => [24 + k * 1.25, y + (k % 2) * guide * 0.78]),
        )
      trace(route, 1.25)
    }
    for (let i = 0; i < 6; i++) {
      const x = -25.5 + i
      const y = -1.6 + i * 0.52
      trace([
        [x, 41],
        [x, 5],
        [x + 5 - y, y],
        [-9, y],
      ])
      const u = -3.04 + i * 0.55
      trace([
        [-12, -2.96 + i * 0.51],
        [u - 4, -2.96 + i * 0.51],
        [u, -6.96 + i * 0.51],
        [u, -34],
      ])
      trace([
        [11, -2.96 + i * 0.51],
        [-u + 4, -2.96 + i * 0.51],
        [-u, -6.96 + i * 0.51],
        [-u, -34],
      ])
    }
    for (const [cx, cy] of [
      [-31, 0.84],
      [7, -1],
      [52, 1],
      [134, -16],
    ]) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.arc(cx + i * 1.22, cy, 0.41, 0, 2 * PI)
        ctx.fillStyle = '#f9c35d'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(cx + i * 1.22, cy, 0.19, 0, 2 * PI)
        ctx.fillStyle = '#7b431c'
        ctx.fill()
      }
    }
    ctx.fillStyle = '#833f17a8'
    ctx.fillRect(-27.7, 39, 9.4, 7.4)
    ctx.fillRect(-4, -36.2, 8, 6.45)
    ctx.fillRect(-95, -11.45, 3.55, 6.9)
    ctx.fillRect(149.8, -19.45, 3.5, 6.9)
    ctx.scale(1, -1)
    ctx.fillStyle = '#fff0bf'
    ctx.font = '600 1.9px monospace'
    ctx.fillText('F248  REV. A', 8.7, -0.1)
    ctx.fillText('J1', -90.5, 8.56)
    ctx.fillText('U1', -24.3, -37.1)
  })
}

function ribbon(parent, strip, laminate, edges) {
  const rows = stripSamples(strip)
  const pos = new Float32Array(rows.length * 12)
  const uv = new Float32Array(rows.length * 8)
  const tint = new Float32Array(pos.length)
  const faces = [],
    sides = []
  rows.forEach((row, i) => {
    for (let j = 0; j < 4; j++) {
      const [x, y] = row.edges[j % 2]
      uv.set([(x + offsetX) / filmWidth, (y + offsetY) / filmHeight], i * 8 + j * 2)
    }
    if (i === 0) return
    const a = (i - 1) * 4,
      b = i * 4
    faces.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2)
    sides.push(a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3)
  })
  const geo = new T.BufferGeometry()
  const geoSide = new T.BufferGeometry()
  const positions = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(tint, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', positions)
  geo.setAttribute('color', colors)
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geoSide.setAttribute('position', positions)
  geo.setIndex(faces)
  geoSide.setIndex(sides)
  const film = mesh(parent, geo, laminate)
  const rim = mesh(parent, geoSide, edges)
  film.frustumCulled = rim.frustumCulled = false
  const corners = []
  return {
    corners,
    bend(flat, highlight) {
      corners.length = 0
      rows.forEach(({ edges, limb, zone }, i) => {
        for (let j = 0; j < 2; j++) {
          const { pos: p, normal } = frame(...edges[j], limb, flat)
          corners.push(p)
          const upper = p.clone().addScaledVector(normal, 0.122)
          const lower = p.clone().addScaledVector(normal, -0.122)
          const color = zone && highlight ? [1.28, 1.54, 2.5] : [1, 1, 1]
          const at = (i * 4 + j) * 3
          pos.set(upper.toArray(), at)
          pos.set(lower.toArray(), at + 6)
          tint.set(color, at)
          tint.set(color, at + 6)
        }
      })
      colors.needsUpdate = positions.needsUpdate = true
      geo.computeVertexNormals()
      geoSide.computeVertexNormals()
    },
  }
}

function connectors(parent) {
  const gold = finish(0xffc15b, 0.82, 0.24),
    resin = finish(0x1d1c20, 0.14, 0.47)
  const steel = finish(0xc8c2b7, 0.71, 0.34),
    graphite = finish(0x36373b, 0.4, 0.43)
  const polymer = finish(0x4c3428, 0.38, 0.4)
  const mounts = []
  function mount(x, y, limb) {
    const g = new T.Group()
    parent.add(g)
    mounts.push({ g, x, y, limb })
    return g
  }
  for (const [x, y, key] of [
    [-93.33, -8, 'left'],
    [151.58, -16, 'right'],
  ]) {
    const g = mount(x, y, key)
    box(g, steel, 0, 0, -0.28, 3.22, 6.66, 0.31, 0.12)
    box(g, polymer, 0, 0, -0.139, 3.13, 6.52, 0.19, 0.06)
    const factor = key === 'left' ? 1 : -1
    const jack = new T.Group()
    g.add(jack)
    if (factor < 0) jack.rotation.y = PI
    jack.position.z = factor > 0 ? 0.13 : -0.45
    box(jack, resin, 0, 0, 0.44, 2.18, 5.43, 0.85, 0.16)
    box(jack, graphite, 0, 0, 0.84, 1.55, 4.48, 0.28, 0.09)
    box(jack, resin, 0, 0, 0.94, 0.79, 4.46, 0.19, 0.06)
    const pins = []
    for (const side of [-1, 1]) {
      box(jack, steel, 0, side * 2.61, 0.45, 2.25, 0.43, 0.9, 0.075)
      for (let i = 0; i < 11; i++) {
        const y = (i - 5) * 0.397
        pins.push([side * 0.82, y, 0.976, 0.63, 0.184, 0.18])
        pins.push([side * 1.1, y, 0.59, 0.148, 0.194, 0.87])
        pins.push([side * 1.32, y, 0.19, 0.49, 0.18, 0.15])
      }
    }
    instances(jack, new RoundedBoxGeometry(1, 1, 1, 1, 0.14), gold, pins)
  }
  const sensor = mount(-23, 42.9, 'sensor')
  box(sensor, graphite, 0, 0, -0.36, 8.8, 6.1, 0.48, 0.2)
  box(sensor, gold, 0, 0, 0.17, 3.96, 3.19, 0.14, 0.06)
  box(sensor, resin, 0, 0, 0.7, 3.6, 2.8, 1.1, 0.12)
  box(sensor, graphite, 0, 0, 1.28, 3.41, 2.62, 0.17, 0.07)
  const window = mesh(sensor, new T.CylinderGeometry(0.83, 0.88, 0.13, 36), resin, 0, 0, 1.4)
  window.rotation.x = PI / 2
  mesh(sensor, new T.RingGeometry(0.64, 0.735, 44), gold, 0, 0, 1.47)
  const lens = mesh(sensor, new T.SphereGeometry(0.64, 32, 12), finish(0x163e43, 0.6, 0.09), 0, 0, 1.465)
  lens.scale.z = 0.35
  for (const x of [-3.24, 3.24]) mesh(sensor, new T.RingGeometry(0.39, 0.73, 30), gold, x, 0, 0.15)
  const end = mount(0, -33.8, 'tail')
  box(end, polymer, 0, 0, -0.25, 7.38, 5.8, 0.22, 0.06)
  for (let i = 0; i < 12; i++) box(end, gold, (i - 5.5) * 0.562, 0, 0.155, 0.427, 4.12, 0.072, 0.03)
  return (flat) => {
    for (const { g, x, y, limb } of mounts) {
      const { pos, rot } = frame(x, y, limb, flat)
      g.position.copy(pos)
      g.rotation.set(...rot)
    }
  }
}

export function createFlex() {
  const root = new T.Group(),
    part = new T.Group()
  root.add(part)
  const lam = new T.MeshPhysicalMaterial({
    color: 0xfff9ed,
    metalness: 0.29,
    roughness: 0.5,
    specularIntensity: 0.45,
    map: artwork(),
    vertexColors: true,
  })
  const edge = finish(0x8a4d17, 0.34, 0.4, { side: T.DoubleSide })
  const strips3D = strips.map((s) => ribbon(part, s, lam, edge))
  const place = connectors(part)
  const drawing = patternSheet()
  const file = { name: 'flex-pattern.svg', text: drawing, label: 'SVG 展开图' }
  let prev,
    prevMode,
    flat = 0
  const at = (x, y, limb) => frame(x, y, limb, flat).pos.add(part.position).multiplyScalar(root.scale.x)
  return {
    root,
    lighting: [0.59, 1.5, 1.05, 0.57],
    title: 'Flex Circuit',
    views: [
      {
        name: '立体装配',
        glyph: 'cube',
        kicker: 'FLEXIBLE CIRCUIT',
        pitch: -44,
        yaw: -16,
        roll: 24,
        span: 200,
        shadow: 0.14,
        arc: 28,
        file,
      },
      {
        name: '弯折展开',
        glyph: 'bend',
        kicker: '8 BEND AREAS',
        arc: 21,
        pitch: -9,
        yaw: 1,
        roll: 0,
        span: 201,
        shadow: 0.09,
        bent: { pitch: -44, yaw: -16, roll: 24 },
        duration: 1650,
        setting: { label: '展开程度', initial: 1, format: (v) => Math.round(v * 100) + '%' },
        file,
      },
      {
        name: '展开图',
        glyph: 'flat',
        kicker: 'FLAT PATTERN',
        pitch: 0,
        yaw: 0,
        span: 187,
        paper: drawing,
        file,
      },
    ],
    update({ mode, mix }) {
      flat = mix
      if (prev === mix && prevMode === mode) return
      prev = mix
      prevMode = mode
      for (const strip of strips3D) strip.bend(flat, mode === 1)
      place(flat)
      const bounds = new T.Box3()
      for (const strip of strips3D) for (const p of strip.corners) bounds.expandByPoint(p)
      const center = bounds.getCenter(point(0, 0, 0))
      part.position.copy(center).negate()
      root.scale.setScalar(166 / (bounds.max.x - bounds.min.x))
    },
    notes() {
      return [
        {
          at: at(-23, 42.9, 'sensor'),
          label: 'U1 传感器',
          zoom: 10,
          angle: [-19, -17, 5],
          rise: -0.095,
          side: 1,
        },
        {
          at: at(86, 0, 'right'),
          label: '180° 回折',
          zoom: 4.6,
          angle: [-50, -25, 24],
          rise: -0.084,
          side: -1,
        },
        {
          at: at(-93.3, -8, 'left'),
          label: 'J1 · 22 针',
          zoom: 12,
          angle: [-23, 19, -14],
          rise: 0.085,
          side: 1,
        },
        {
          at: at(0, -33.8, 'tail'),
          label: '12 个触点',
          zoom: 10,
          angle: [-28, 10, -12],
          rise: 0.083,
          side: 1,
        },
      ]
    },
  }
}
