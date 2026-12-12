import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const { sin, cos, PI } = Math
export const rad = T.MathUtils.degToRad
export const clamp = T.MathUtils.clamp
export const point = (x, y, z) => new T.Vector3(x, y, z)
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material)
  part.position.set(x, y, z)
  parent.add(part)
  return part
}
export function finish(color, metalness, roughness, options) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...options })
}
export function box(parent, mat, x, y, z, w, h, depth, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(w, h, depth, 2, radius) : new T.BoxGeometry(w, h, depth)
  return mesh(parent, geometry, mat, x, y, z)
}

// Batch repeating packages, terminals and pads while retaining the rounded metal edges.
export function instances(parent, geometry, material, placements) {
  if (!placements.length) return
  const group = new T.InstancedMesh(geometry, material, placements.length)
  const transform = new T.Object3D()
  placements.forEach(([x, y, z, sx = 1, sy = 1, sz = 1, angle = 0], i) => {
    transform.position.set(x, y, z)
    transform.rotation.z = angle
    transform.scale.set(sx, sy, sz)
    transform.updateMatrix()
    group.setMatrixAt(i, transform.matrix)
  })
  parent.add(group)
  return group
}

export function texture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// A small HDR studio with rectangular softboxes. Use it for reflections only.
export function lightStudio(renderer, scene) {
  const w = 512,
    h = w / 2
  const data = new Uint16Array(w * h * 4)
  const boxes = [
    [-0.74, 0.55, 0.3, 0.98, 0.47, 4.4],
    [0.75, 0.37, -0.6, 0.75, 0.11, 6.8],
    [-0.32, 0.93, -0.48, 1.15, 0.43, 3.6],
    [0.52, -0.6, 0.8, 1.8, 0.13, 2.3],
    [0.87, 0.1, 0.2, 0.08, 0.96, 4.2],
    [-0.75, -0.38, -0.8, 0.94, 0.18, 2.6],
  ].map(([x, y, z, w, h, strength]) => {
    const dir = point(x, y, z).normalize()
    const right = point(-z, 0, x).normalize()
    return { dir, right, up: dir.clone().cross(right), w, h, strength }
  })
  const v = new T.Vector3()
  const half = T.DataUtils.toHalfFloat
  for (let y = 0; y < h; y++) {
    const a = (y / h - 0.5) * PI
    for (let x = 0; x < w; x++) {
      const b = (x / w - 0.5) * 2 * PI
      v.set(cos(a) * cos(b), sin(a), cos(a) * sin(b))
      let light = 0.14 + 0.37 * Math.max(0, v.y) + 0.06 * Math.max(0, -v.y)
      for (const box of boxes) {
        const d = v.dot(box.dir)
        if (d <= 0) continue
        const edge = Math.max(Math.abs(v.dot(box.right)) / box.w, Math.abs(v.dot(box.up)) / box.h) / d
        if (edge < 1.1) light += box.strength * clamp((1.1 - edge) * 6, 0, 1)
      }
      const i = (y * w + x) * 4
      data[i] = half(light * 0.92)
      data[i + 1] = half(light)
      data[i + 2] = half(light * 1.09)
      data[i + 3] = half(1)
    }
  }
  const hdr = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  hdr.mapping = T.EquirectangularReflectionMapping
  hdr.needsUpdate = true
  const generator = new T.PMREMGenerator(renderer)
  const env = generator.fromEquirectangular(hdr)
  generator.dispose()
  hdr.dispose()
  scene.environment = env.texture
  const key = new T.DirectionalLight(0xfffcf6, 1.45)
  const rim = new T.DirectionalLight(0xd6ebff, 1.65)
  key.position.set(-3.8, 4, 1.35)
  rim.position.set(2.8, 2.4, -3)
  const fill = new T.HemisphereLight(0xffffff, 0xabb6c2, 0.45)
  scene.add(key, rim, fill)
  return (level, main, edge, ambient) => {
    scene.environmentIntensity = level
    key.intensity = main
    rim.intensity = edge
    fill.intensity = ambient
  }
}

export function roundedPath(x, y, w, h, r) {
  const s = new T.Shape()
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}
