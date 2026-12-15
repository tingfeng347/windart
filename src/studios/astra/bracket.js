import * as T from 'three'
import { finish, mesh, point, texture } from './materials.js'
import { bracketSheet } from './drawing.js'

function readGeometry(data) {
  const header = new Uint32Array(data.buffer, data.byteOffset, 2)
  const n = header[0],
    faces = header[1]
  const packed = new Int16Array(data.buffer, data.byteOffset + 8, n * 6)
  const positions = new Float32Array(n * 3),
    normals = new Int16Array(n * 3)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      positions[i * 3 + j] = packed[i * 6 + j] / 1000
      normals[i * 3 + j] = packed[i * 6 + j + 3]
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3, true))
  geo.setAttribute(
    'visibility',
    new T.BufferAttribute(new Uint8Array(data.buffer, data.byteOffset + 8 + n * 12 + faces * 6, n), 1, true),
  )
  geo.setIndex(
    new T.BufferAttribute(new Uint16Array(data.buffer, data.byteOffset + 8 + n * 12, faces * 3), 1),
  )
  return geo
}

function aluminum(plane) {
  const mat = finish(0xe1e3e5, 0.78, 0.315, { clippingPlanes: [plane] })
  // Ambient occlusion follows the radii of the stepped bore and the three small openings.
  mat.onBeforeCompile = (shader) => {
    const stock = 'varying vec3 localPoint; varying vec3 stockNormal; varying float localVisibility;\n'
    shader.vertexShader =
      'attribute float visibility;\n' +
      stock +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n localPoint=position; stockNormal=normal; localVisibility=visibility;',
      )
    shader.fragmentShader =
      stock +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p = localPoint;
      float radius = length(p.xy);
      float ao = localVisibility * (0.25 + 0.75*localVisibility);
      // Local contact shading on the shoulder. Flat side walls receive a
      // broad gradient from the studio sweep, while internal surfaces are occluded.
      float rho = dot(p.xy,stockNormal.xy);
      if (radius < 10.54 && p.z > .045 && (p.z < 10.5 || (radius < 8.05 && p.z < 19.85))) {
        float entry = min(p.z, 19.9-p.z);
        float through = rho < -2. ? .39 : .72;
        ao *= mix(.78, through, smoothstep(-.1, 4.5, entry));
        ao *= 1.-.27 * exp(-2.6 * abs(p.z-15.30));
        ao *= 1.-.28 * exp(-2.6 * abs(p.z-4.45));
        ao *= mix(.6,1.,smoothstep(-4.,4.,-p.y));
      }
      if (p.z >= 10.79 && radius > 9.70) {
        ao *= 1.-.31*exp(-1.24*length(vec2(radius-9.75,p.z-10.85)));
      }
      float top = length(p.yz-vec2(23.60,5.0));
      float lower = length(p.yz-vec2(-20.,6.4));
      float slot = length(vec2(max(abs(p.x)-3.25,0.), p.y+14.4));
      if (top<2.05) ao *= .66-.57*smoothstep(-.1,1.85,min(p.x-.9,6.76-p.x));
      if (lower<2.07) ao *= .59-.50*smoothstep(-.12,2.2,8.86-abs(p.x));
      if (slot<1.84) ao *= .57-.51*smoothstep(-.1,2.35,min(p.z,10.85-p.z));
      if (stockNormal.z>.96) {
        float sweep = 1.0 - smoothstep(0., 14., abs(p.y+1.));
        ao *= .82 - .36*sweep + .28*smoothstep(9., 28., abs(p.y));
        if (p.z<11.3) ao *= .81;
      }
      ao *= .99 + .12*sin(p.y*.2-p.x*.13);
      ao *= 1. + .22*smoothstep(.65,.99,-stockNormal.x);
      float machining = (abs(stockNormal.z)>.99 ? radius : p.z) * 82.;
      float lines = sin(machining) * (1.0-smoothstep(1.,4.,fwidth(machining)));
      float grain = fract(sin(dot(floor(p*320.), vec3(12.989,78.233,37.719))) * 43758.54);
      outgoingLight *= ao*(1. + .036*lines + .028*(grain-.5))*vec3(.95,1.,1.045);
      #include <opaque_fragment>`,
      )
  }
  return mat
}

// Count back and front faces behind a moving plane. Non-zero winding fills solid
// metal only, keeping the tapered bore, bolt holes and slot genuinely clear.
function sectionCap(group, geometry, plane, edges) {
  const parts = []
  for (const [side, op] of [
    [T.BackSide, T.IncrementWrapStencilOp],
    [T.FrontSide, T.DecrementWrapStencilOp],
  ]) {
    const material = new T.MeshBasicMaterial({
      side,
      depthWrite: false,
      depthTest: false,
      colorWrite: false,
      stencilWrite: true,
      stencilFunc: T.AlwaysStencilFunc,
      stencilFail: op,
      stencilZFail: op,
      stencilZPass: op,
      clippingPlanes: [plane],
    })
    const proxy = mesh(group, geometry, material)
    proxy.renderOrder = 1
    parts.push(proxy)
  }
  const hatch = texture(64, 64, (ctx) => {
    ctx.fillStyle = '#f7c785'
    ctx.fillRect(0, 0, 64, 64)
    ctx.strokeStyle = '#ac611f'
    ctx.lineWidth = 6
    ctx.beginPath()
    for (const n of [-64, 0, 64]) {
      ctx.moveTo(n, 64)
      ctx.lineTo(n + 64, 0)
    }
    ctx.stroke()
  })
  hatch.wrapS = hatch.wrapT = T.RepeatWrapping
  hatch.repeat.set(46, 46)
  const cap = mesh(
    group,
    new T.PlaneGeometry(60, 60),
    new T.MeshBasicMaterial({
      map: hatch,
      toneMapped: false,
      side: T.DoubleSide,
      stencilWrite: true,
      stencilRef: 0,
      stencilFunc: T.NotEqualStencilFunc,
      stencilFail: T.ReplaceStencilOp,
      stencilZFail: T.ReplaceStencilOp,
      stencilZPass: T.ReplaceStencilOp,
    }),
    0,
    0,
    9.95,
  )
  cap.rotation.y = -Math.PI / 2
  cap.renderOrder = 2
  parts.push(cap)
  // The original CAD edges show the extent of the cut-away volume. Reveal the
  // outline near the far end so the last fraction of travel keeps its context.
  const opposite = new T.Plane()
  const packed = new Int16Array(edges.buffer, edges.byteOffset, edges.byteLength / 2)
  const lines = new T.BufferGeometry()
  lines.setAttribute(
    'position',
    new T.BufferAttribute(
      Float32Array.from(packed, (x) => x / 1000),
      3,
    ),
  )
  const wire = new T.LineSegments(
    lines,
    new T.LineBasicMaterial({
      color: 0xb4e3ff,
      clippingPlanes: [opposite],
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  group.add(wire)
  const ghost = mesh(
    group,
    geometry,
    new T.MeshBasicMaterial({
      color: 0x83d1ff,
      clippingPlanes: [opposite],
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  return (x) => {
    for (const part of parts) part.visible = x > -12.31
    cap.position.x = x
    plane.setComponents(1, 0, 0, -x).applyMatrix4(group.matrixWorld)
    opposite.copy(plane).negate()
    const reveal = T.MathUtils.smoothstep(x, 4, 12.31)
    ghost.visible = wire.visible = reveal > 0
    wire.material.opacity = 0.66 * reveal
    ghost.material.opacity = 0.072 * reveal
  }
}

async function binary(name, retry = false) {
  try {
    const response = await fetch('./astra/' + name + '.bin' + (retry ? '?retry=1' : ''))
    if (!response.ok) throw new Error('Bracket mesh: ' + response.status)
    return new Uint8Array(await response.arrayBuffer())
  } catch (error) {
    if (retry) throw error
    return binary(name, true)
  }
}

export async function createBracket() {
  const [data, edges] = await Promise.all([binary('bracket'), binary('edges')])
  const root = new T.Group()
  const part = new T.Group()
  part.position.set(0, -1.89, -9.95)
  root.add(part)
  const geometry = readGeometry(data)
  const plane = new T.Plane(point(1, 0, 0), 15)
  const body = mesh(part, geometry, aluminum(plane))
  body.renderOrder = 3
  const slice = sectionCap(part, geometry, plane, edges)
  const drawing = bracketSheet()
  const step = { name: 'rear-bracket.step', url: './astra/rear-bracket.step', label: 'STEP' }
  const at = (x, y, z) => point(x, y - 1.89, z - 9.95)
  return {
    root,
    lighting: [0.59, 1.42, 1.85, 0.29],
    title: 'Rear Bracket',
    views: [
      {
        name: '实体模型',
        glyph: 'cube',
        kicker: '3D INPUT',
        rpm: -0.88,
        pitch: 18.4,
        yaw: 47.5,
        span: 70,
        file: step,
      },
      {
        name: '动态剖切',
        glyph: 'cut',
        kicker: 'SECTION VIEW',
        pitch: 13,
        yaw: 66,
        span: 71,
        notes: true,
        setting: { label: '剖切位置', initial: 0.5, format: (v) => ((v - 0.5) * 24.62).toFixed(2) + ' mm' },
        file: step,
      },
      {
        name: '工程图',
        glyph: 'sheet',
        kicker: '2D DRAWING',
        pitch: 0,
        yaw: 0,
        span: 66,
        paper: drawing,
        file: { text: drawing, name: 'rear-bracket.svg', label: 'SVG 图纸' },
      },
    ],
    clip(mix) {
      slice((mix - 0.5) * 24.62 - (mix === 0 ? 0.1 : 0))
    },
    notes(mode, mix) {
      if (!mode)
        return [
          { at: at(0.9, 23.6, 5), label: 'Ø 4.00', zoom: 4.1, angle: [13, 68], side: -1, rise: -0.04 },
          {
            at: at(5.9, 6.78, 19.9),
            center: at(0, 0, 16),
            label: 'Ø 19.50',
            zoom: 2.6,
            angle: [17, 28],
            side: 1,
            rise: -0.065,
          },
          {
            at: at(-3.25, -14.4, 10.85),
            center: at(0, -14.4, 9),
            label: '槽宽 3.60',
            zoom: 4.4,
            angle: [-10, 21],
            side: -1,
            rise: 0.03,
          },
        ]
      const x = (mix - 0.5) * 24.62
      const y = (r) => Math.sqrt(Math.max(0, r * r - x * x))
      const list = [{ at: at(x, y(12.31), 2.2), label: 'R 12.31', side: -1, rise: -0.06 }]
      if (Math.abs(x) < 7.16) list.push({ at: at(x, y(7.16), 13.4), label: 'Ø 14.32', side: 1, rise: -0.045 })
      if (Math.abs(x) < 8.009)
        list.push({ at: at(x, -y(8.009), 18.6), label: 'Ø 16.018', side: 1, rise: 0.057 })
      if (Math.abs(x) < 8.86)
        list.push({ at: at(x, -20, 6.4), label: 'Ø 4.046', zoom: 4, angle: [12, 72], side: -1, rise: 0.02 })
      return list
    },
  }
}
