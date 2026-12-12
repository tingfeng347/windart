import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, clamp, finish, instances, mesh, PI, point, roundedPath, texture } from './materials.js'
import { boardTexture, layerSheet, HEIGHT, mounts, signalLine, WIDTH } from './routing.js'

function substrate() {
  const shape = roundedPath(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT, 2.65)
  for (const [x, y] of mounts) {
    const hole = new T.Path()
    hole.absarc(x, y, 1.65, 0, PI * 2, true)
    shape.holes.push(hole)
  }
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.155,
    bevelThickness: 0.027,
    bevelSize: 0.023,
    bevelSegments: 2,
    curveSegments: 32,
  })
  geo.translate(0, 0, -0.0775)
  const pos = geo.getAttribute('position')
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / WIDTH, 0.5 + pos.getY(i) / HEIGHT)
  return geo
}

function chip(parent, materials, x, y, w, h, lines, angle = 0) {
  const pkg = new T.Group()
  parent.add(pkg)
  pkg.position.set(x, y, 0.11)
  pkg.rotation.z = angle
  const high = w > 9 ? 1.35 : 0.92
  const { black, pins } = materials
  box(pkg, black, 0, 0, 0.12, w - 0.45, h - 0.45, 0.24, 0.08)
  box(pkg, materials.silicon, 0, 0, 0.1 + high / 2, w, h, high, 0.23)
  // Metallic solder joints just beneath the four sides of the package.
  for (const sign of [-1, 1]) {
    for (let i = 0.58; i < w - 0.32; i += 0.66)
      pins.push([x - w / 2 + i, y + sign * (h / 2 + 0.03), 0.22, 0.31, 0.58, 0.26])
    const edge = x + sign * (w / 2 + 0.03)
    if ((x === 0 && sign === -1) || (x === -18 && sign === 1)) {
      // Land each highlighted trace on its own contact on both packages.
      const rows = Array.from({ length: 24 }, (_, i) => signalLine(i).at(x === 0 ? 0 : -1)[1])
      for (const row of rows) pins.push([edge, row, 0.22, 0.58, 0.235, 0.26])
      for (const s of [-1, 1])
        for (let dy = y - rows[0] + 0.56; dy < h / 2 - 0.22; dy += 0.56)
          pins.push([edge, y + s * dy, 0.22, 0.58, 0.28, 0.26])
    } else {
      for (let i = 0.58; i < h - 0.32; i += 0.66) pins.push([edge, y - h / 2 + i, 0.22, 0.58, 0.31, 0.26])
    }
  }
  const map = texture(512, Math.round((h / w) * 512), (ctx, cw, ch) => {
    ctx.fillStyle = '#323436'
    ctx.fillRect(0, 0, cw, ch)
    const pixels = ctx.getImageData(0, 0, cw, ch)
    let seed = 37
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      const n = Math.floor((seed / 2147483647) * 13) - 6
      for (let j = 0; j < 3; j++) pixels.data[i + j] += n
    }
    ctx.putImageData(pixels, 0, 0)
    ctx.fillStyle = '#b2b6b5'
    ctx.beginPath()
    ctx.arc(23, 24, 7, 0, PI * 2)
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let yy = ch / 2 - (lines.length - 1) * 29
    lines.forEach((text, i) => {
      const size = text === 'NXP' ? 67 : i === 0 ? 49 : i === 1 && lines.length > 3 ? 50 : 33
      ctx.font = (text === 'NXP' ? 'bold ' : '') + size + 'px monospace'
      ctx.fillStyle = i <= 1 ? '#dde1dc' : '#b7bcb9'
      ctx.fillText(text, cw / 2, yy, cw * 0.92)
      yy += i === 0 ? 72 : i === 1 ? 61 : 42
    })
  })
  map.anisotropy = 8
  mesh(
    pkg,
    new T.PlaneGeometry(w - 0.38, h - 0.38),
    finish(0xffffff, 0.13, 0.76, { map }),
    0,
    0,
    high + 0.108,
  )
}

function componentSet(top, bottom, gold) {
  const black = finish(0x131a1c, 0.18, 0.74)
  const silicon = finish(0x272a2b, 0.22, 0.69)
  const alum = finish(0xc9d4d4, 0.69, 0.3)
  const ceramic = finish(0xc49761, 0.24, 0.54)
  const pads = [],
    pins = [],
    metal = [],
    blackBlocks = [],
    bodies = [],
    strips = []
  const parts = { black, silicon, pins }
  chip(top, parts, 0, 5, 15, 15, ['NXP', 'i.MX 8M MINI', 'MIMX8MM6', 'DVTLZAA'])
  chip(top, parts, -18, 5, 10.9, 16.4, ['LPDDR4', 'MT53E', '512M32D2NP', '-046 WT:F'], PI)
  chip(top, parts, 17, 8.4, 11.05, 12.4, ['iNAND 7250', 'SDINBDG4', '32G-11'])
  chip(top, parts, 16.1, -2.1, 4.55, 6.25, ['MT250U', '1256A8', '6L18'])
  chip(top, parts, -11, -16.6, 7.35, 7.1, ['PCA9450AA', 'HW'])
  function cap(x, y, w = 0.84, h = 1.64, horizontal = false, dark = false) {
    const r = horizontal ? PI / 2 : 0,
      a = h * 0.375
    const dx = horizontal ? a : 0,
      dy = horizontal ? 0 : a
    for (const s of [-1, 1]) {
      pads.push([x + s * dx, y + s * dy, 0.132, w + 0.18, h * 0.46, 0.05, r])
      metal.push([x + s * dx, y + s * dy, 0.44, w, h * 0.265, 0.54, r])
    }
    ;(dark ? blackBlocks : bodies).push([x, y, dark ? 0.66 : 0.43, w * 0.97, h * 0.53, dark ? 1.03 : 0.55, r])
  }
  for (let i = 0; i < 8; i++) {
    cap(-19.7 + i * 1.35, -10.4, 0.85, 1.52, false, i === 4 || i === 6)
    cap(-19.7 + i * 1.42, -22.65, 0.9, 1.65)
    cap(7.8 + i * 0.94, 21.8, 0.58, 1.19)
    cap(5.3 + i * 1.15, -5.5, 0.6, 1.16, true, i % 3 === 0)
    cap(-20.5 + i * 1.14, -6.55, 0.72, 1.55)
  }
  for (let i = 0; i < 4; i++) {
    cap(-5.25, -13.5 - i * 2.6, 1.75, 3.1, true, true)
    cap(-16.8, -13.6 - i * 1.6, 0.8, 1.4, true)
    cap(-1.7 + i * 2.02, -18.25, 1.38, 2.6)
    cap(4.3 + i * 1.2, -22.25, 0.79, 1.51)
    cap(-8.8 + i * 1.13, 19.8, 0.63, 1.4)
    cap(-21 + i * 1.5, 18.75, 0.85, 1.7, true)
    cap(21.4, -0.45 - i * 1.72, 0.85, 1.65, true)
    for (let j = 0; j < 2; j++) pads.push([12 + i * 1.13, -24.6 - j * 1.14, 0.135, 0.67, 0.67, 0.065])
  }
  for (let i = 0; i < 12; i++) {
    cap(-6.1 + i * 1.09, 14.9, 0.56, 1.3)
    cap(-6.3 + i * 1.06, -4.05, 0.63, 1.35)
    for (const x of [21.7, 25.3]) strips.push([x, -9.7 - i * 0.64, 0.14, 0.92, 0.28, 0.06])
  }
  for (let i = 0; i < 5; i++) {
    cap(9.09, 10.75 - i * 2.7, 1.17, 2.26, true, true)
    cap(15.58 + i * 1.21, 17.0, 0.65, 1.44)
    cap(-16.88 + i * 1.32, 24.76, 0.85, 1.72)
    cap(-9 + i * 1.33, 25.26, 0.8, 1.65)
    cap(-19.13, -12.55 - i * 1.42, 0.7, 1.4, true)
  }
  box(top, alum, -20.3, -18.44, 0.67, 2.02, 3.8, 1.13, 0.2)
  box(top, alum, -9.72, 12.56, 0.56, 1.6, 2.42, 0.9, 0.19)
  box(top, black, 6.6, -14.8, 0.5, 6.1, 3.06, 0.68, 0.08)
  for (let i = 0; i < 6; i++) {
    box(top, gold, 4.35 + i * 0.9, -14.8, 0.84, 0.46, 1.95, 0.2, 0.05)
  }
  const led = new T.MeshBasicMaterial({ color: 0x86f7cc })
  for (let i = 0; i < 3; i++) {
    box(top, black, 2.6 + i * 1.35, -26.38, 0.42, 0.89, 1.78, 0.61, 0.06)
    box(top, i === 0 ? led : ceramic, 2.6 + i * 1.35, -26.38, 0.78, 0.72, 0.97, 0.29, 0.05)
  }
  const unit = new RoundedBoxGeometry(1, 1, 1, 1, 0.09)
  instances(top, unit, gold, [...pins, ...pads, ...strips])
  instances(top, unit, alum, metal)
  instances(top, unit, black, blackBlocks)
  instances(top, unit, ceramic, bodies)
  const contacts = [],
    backPads = [],
    backCaps = []
  for (const side of [-1, 1]) {
    const y = side * 25
    box(bottom, black, 0, y, -0.8, 23.4, 3.8, 1.44, 0.14)
    box(bottom, alum, 0, y, -1.1, 22.6, 2.6, 0.92, 0.09)
    box(bottom, silicon, 0, y, -1.47, 21.9, 1.76, 0.48, 0.1)
    for (let i = 0; i < 38; i++) {
      const x = -10.36 + i * 0.56
      for (const s of [-1, 1]) {
        contacts.push([x, y + s * 1.13, -1.653, 0.26, 0.82, 0.18])
        contacts.push([x, y + s * 1.87, -0.38, 0.25, 0.74, 0.3])
      }
    }
    for (let y0 = 0; y0 < 6; y0++)
      for (let x0 = 0; x0 < 10; x0++) {
        const x = x0 * 1.55 - 7 + (side === 1 ? 0 : 12)
        const y = side * (y0 * 2.3 + 1.85)
        backCaps.push([x, y, -0.36, 0.77, 1.11, 0.5])
        for (const s of [-1, 1]) backPads.push([x, y + s * 0.59, -0.36, 0.78, 0.33, 0.55])
      }
  }
  instances(bottom, unit, gold, contacts)
  instances(bottom, unit, alum, backPads)
  instances(bottom, unit, ceramic, backCaps)
}

function makeSignals(host) {
  const g = new T.Group()
  host.add(g)
  const paths = []
  const lit = new T.MeshBasicMaterial({ color: 0xffca69, toneMapped: false })
  const secondary = new T.MeshBasicMaterial({ color: 0x7de6d5, toneMapped: false })
  const outer = new T.MeshBasicMaterial({
    color: 0xffae35,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (let i = 0; i < 24; i++) {
    const line = new T.CurvePath()
    const points = signalLine(i).map(([x, y]) => point(x, y, 0.215))
    for (let k = 1; k < points.length; k++) line.add(new T.LineCurve3(points[k - 1], points[k]))
    paths.push(
      `<path d="M${signalLine(i).join('L')}" pathLength="1" style="animation-delay:-${(i * 0.292) % 1.95}s"/>`,
    )
    mesh(g, new T.TubeGeometry(line, 26, 0.071, 5, false), i % 4 < 2 ? lit : secondary)
    mesh(g, new T.TubeGeometry(line, 26, 0.162, 5, false), outer)
  }
  // The pulse paths share the exact coordinates of the copper tracks. Move the
  // highlights in the SVG compositor so a static PCB needs no WebGL redraws.
  return {
    traces: g,
    markup: `<defs><clipPath id="signal-window"><rect y="-4" height="18"/></clipPath></defs>
      <g clip-path="url(#signal-window)">${paths.join('')}</g>`,
    project(svg, pivot, height) {
      const m = pivot.matrixWorld.elements
      const front = m[10] / pivot.scale.x
      svg.style.visibility = front > 0.38 ? 'visible' : 'hidden'
      if (front <= 0.38) return
      const loc = layersAtSignal()
      const sx = height * loc[0],
        sy = height * loc[1]
      const transform = [m[0] * height, -m[1] * height, m[4] * height, -m[5] * height, sx, sy]
      svg.lastElementChild.setAttribute('transform', 'matrix(' + transform.join(' ') + ')')
      // Occlude the ends under the two packages, including oblique viewpoints.
      const edgeShift = (1.4 * m[2]) / m[10]
      const clip = svg.querySelector('rect')
      clip.setAttribute('x', -12.2 - Math.min(0, edgeShift))
      clip.setAttribute('width', Math.max(0, 4.36 - Math.abs(edgeShift)))
      function layersAtSignal() {
        const z = host.position.z + 0.215
        return [svg.clientWidth / height / 2 + m[12] + m[8] * z, 0.5 - m[13] - m[9] * z]
      }
    },
  }
}

export function createBoard() {
  const root = new T.Group()
  const board = substrate(),
    gold = finish(0xffd18a, 0.8, 0.29)
  const sides = finish(0x96692d, 0.54, 0.43)
  const laminate = (map, gloss, specular) =>
    new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: gloss,
      metalness: 0.04,
      specularIntensity: specular,
      map,
    })
  const outer = [0, 7].map((index) => laminate(boardTexture(index, true), 0.61, 0.21))
  const mask = laminate(boardTexture(0, true, true), 0.55, 0.19)
  const layers = [],
    exposed = []
  const top = new T.Group(),
    bottom = new T.Group()
  // In the assembled position six complete hidden boards can be represented
  // by just the laminate edge and plated walls of the mounting holes.
  const core = new T.Group()
  root.add(core)
  mesh(core, board, [new T.MeshBasicMaterial({ visible: false }), sides])
  const ring = new T.RingGeometry(1.645, 2.76, 64)
  const lining = new T.CylinderGeometry(1.647, 1.647, 0.202, 64, 1, true)
  lining.rotateX(PI / 2)
  const plating = gold.clone()
  plating.side = T.DoubleSide
  for (const [x, y] of mounts) mesh(core, lining, plating, x, y, 0)
  const seats = []
  for (let i = 0; i < 8; i++) {
    const layer = new T.Group()
    root.add(layer)
    layers.push(layer)
    const film = laminate(boardTexture(i), 0.76, 0.088)
    exposed.push(film)
    const pcb = mesh(layer, board, [film, sides])
    seats.push(pcb)
    for (const [x, y] of mounts) {
      mesh(layer, lining, plating, x, y, 0)
      mesh(layer, ring, gold, x, y, 0.109)
      mesh(layer, ring, gold, x, y, -0.109).rotation.x = PI
    }
  }
  layers[0].add(top)
  layers[7].add(bottom)
  componentSet(top, bottom, gold)
  const low = new T.BoxGeometry(1, 1, 1)
  const batches = []
  for (const group of [top, bottom])
    group.traverse((item) => {
      if (item.isInstancedMesh) batches.push([item, item.geometry])
    })
  const signals = makeSignals(layers[0])
  let expansion = 0
  const labels = [
    '顶层信号',
    '参考地层',
    '内层信号',
    '电源层',
    '内层信号',
    '内层信号',
    '参考地层',
    '底层信号',
  ]
  const stackFile = layerSheet(-1)
  const locate = (i, x, y, z = 0.109) => point(x, y, z + layers[i].position.z)
  return {
    root,
    lighting: [0.61, 1.32, 1.13, 0.51],
    title: 'PCB Layout',
    views: [
      {
        name: '整板',
        glyph: 'cube',
        kicker: '8-LAYER PCB',
        arc: 30,
        pitch: -21,
        yaw: -20,
        roll: 10,
        span: 98,
        file: stackFile,
      },
      {
        name: '分层',
        glyph: 'stack',
        kicker: 'LAYER STACK',
        arc: 23,
        pitch: -69,
        yaw: 3,
        roll: -31,
        span: 113,
        duration: 1100,
        setting: { label: '层间展开', initial: 0.89, format: (v) => Math.round(v * 100) + '%' },
        layers: labels,
        shadow: 0.5,
        file: stackFile,
        layerFile: layerSheet,
      },
      {
        name: '信号',
        glyph: 'trace',
        pulses: signals.markup,
        kicker: 'LPDDR4 ROUTING',
        arc: 20,
        pitch: -14,
        yaw: -7,
        roll: 7,
        span: 91,
        notes: true,
        file: layerSheet(0),
      },
    ],
    flow: signals.project,
    update({ mode, mix, layer, facing, zoom, inMotion }) {
      expansion = mix
      const separate = mode === 1 && layer >= 0
      const topOn = !separate && expansion < 0.012
      top.visible = topOn && facing > -0.55
      bottom.visible = topOn && facing < 0.55
      for (const [batch, high] of batches) batch.geometry = inMotion && zoom < 1.65 ? low : high
      const amount = 3.5 * (0.211 + expansion * 8.5)
      core.visible = topOn
      core.scale.z = (2 * amount - 0.184) / 0.202
      for (let i = 0; i < 8; i++) {
        layers[i].visible = separate ? layer === i : !topOn || i === 0 || i === 7
        layers[i].position.z = separate ? 0 : (amount * (3.5 - i)) / 3.5
        const mat =
          topOn && i === 0 ? (mode === 2 ? mask : outer[0]) : topOn && i === 7 ? outer[1] : exposed[i]
        seats[i].material[0] = mat
      }
      signals.traces.visible = mode === 2
    },
    notes(mode, mix, layer) {
      if (mode === 1) {
        if (layer >= 0)
          return [
            { at: locate(layer, -17, 26), label: 'L' + (layer + 1) + ' ' + labels[layer], rise: -0.078 },
          ]
        return [0, 3, 7].map((i) => ({
          at: locate(i, 18, 24),
          label: 'L' + (i + 1) + ' ' + labels[i],
          side: 1,
          rise: -0.04,
        }))
      }
      return [
        {
          at: locate(0, -18, 5, 1.7),
          label: 'LPDDR4',
          zoom: 3.4,
          angle: [-13, -9, 180],
          side: -1,
          rise: -0.064,
        },
        {
          at: locate(0, 0, 5, 1.7),
          label: 'i.MX 8M Mini',
          zoom: 3.5,
          angle: [-13, -9, 0],
          side: 1,
          rise: -0.195,
        },
        mode === 2
          ? { at: locate(0, -10, 5), label: '数据走线', zoom: 5.2, angle: [-19, -1, 0], side: -1, rise: 0.15 }
          : {
              at: locate(0, -10, -16, 1.2),
              label: '电源管理',
              zoom: 5,
              angle: [-15, 12, 0],
              side: -1,
              rise: 0.055,
            },
      ]
    },
  }
}
