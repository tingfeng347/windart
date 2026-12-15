import {
  AmbientLight,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { clamp, mix, random, TAU } from './math.js'
import { petals, phenotype } from './flowers.js'

// A continuous surface per petal, with two states for each vertex. The
// outer whorl opens first. Corrugation, longitudinal fibres and curled
// margins stay attached to the surface in petal space as it moves.
export function corolla(p, reveal, cols = 23, rows = 32, illumination = { value: new Vector3(1, 1, 1) }) {
  const points = [],
    buds = [],
    uv = [],
    info = [],
    indices = []
  for (const petal of petals(p)) {
    const { k, length, width, twist, lift, angle, phase, shift, tone } = petal
    const offset = points.length / 3
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const a = angle + shift * t * t
      const co = Math.cos(a),
        si = Math.sin(a)
      const curve = Math.max(0.0001, Math.sin(Math.PI * t ** 1.35)) ** (0.53 * p.taper)
      const first = p.size * (0.42 + k * 0.16)
      const r = t * length
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1
        const edge = Math.abs(u)
        const x = u * width * curve * (1 + 0.046 * Math.sin(t * 17 + phase + u * 2) * p.edge)
        const folds =
          (0.006 * Math.cos(u * 17 + phase + t * 1.3) + 0.008 * Math.sin(u * 7 + phase + t)) * curve
        const flutter =
          (Math.sin(phase + t * 10 + u * 8) * 0.021 + Math.sin(phase + t * 27 - u * 15) * 0.009) * p.edge
        const height = folds + flutter * edge * t + 0.24 * x * u * (0.3 + t) + x * twist * (0.35 + 0.68 * t)
        const radial =
          first + r * (1 - 0.115 * k) + (0.01 * p.edge * Math.sin(u * 12 + phase) - 0.005 * edge) * t * t
        const z =
          0.026 * k +
          t * length * lift +
          height -
          Math.pow(t, 3.4) * (0.16 + 0.08 * twist) * length +
          Math.sin(t * Math.PI) * 0.048
        const closedRadial =
          first + 0.036 + r * 0.16 + Math.sin(Math.PI * t) * (0.16 - k * 0.085) + height * 0.42
        const closedZ = 0.026 * k + r * (0.91 + 0.17 * k)
        points.push(radial * co - x * si, radial * si + x * co, z)
        buds.push(closedRadial * co - x * si * 0.6, closedRadial * si + x * co * 0.6, closedZ)
        uv.push(u, t)
        info.push(k, tone, phase)
        if (i && j) {
          const b = offset + j * (cols + 1) + i
          indices.push(b - cols - 2, b - 1, b, b - cols - 2, b, b - cols - 1)
        }
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('bud', new Float32BufferAttribute(buds, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('layers', new Float32BufferAttribute(info, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const palette = (key) => ({ value: new Color(p[key]).convertLinearToSRGB() })
  return new Mesh(
    geometry,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: {
        opening: reveal,
        illumination,
        tip: palette('tip'),
        mid: palette('mid'),
        heart: palette('heart'),
      },
      vertexShader: `
      attribute vec3 bud, layers;
      uniform float opening;
      varying vec2 vUv;
      varying vec3 vNormal, vPos, vLayer;
      varying float opened;
      void main() {
        opened = smoothstep(layers.x*.29, .75+layers.x*.25,opening);
        vec3 pos=mix(bud,position,opened);
        // Push from inside the bud rather than simply scaling it.
        pos.xy *= 1.+.10*sin(opened*3.141593)*uv.y;
        vUv=uv; vNormal=normalMatrix*normal; vLayer=layers;
        vec4 eye=modelViewMatrix*vec4(pos,1.);
        vPos=eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormal, vPos, vLayer;
      varying float opened;
      uniform vec3 tip, mid, heart, illumination;
      float h(vec2 pos) {return fract(52.982*fract(dot(pos,vec2(.06711056,.00583715))));}
      void main() {
        float x=vUv.x, t=vUv.y, layer=vLayer.x, tint=vLayer.y, phase=vLayer.z;
        vec3 flatN=normalize(cross(dFdx(vPos),dFdy(vPos)));
        vec3 n=normalize(mix(flatN,normalize(vNormal)*sign(vNormal.z),opened*.92));
        float u=x*(.88+.12*t)+.037*sin(4.*x+t*5.+phase)+.011*sin(13.*x+t*4.);
        float vein = sin(u*37.+t*3.+phase)*.024+sin(u*115.+t*7.)*.019+sin(u*169.-phase)*.013;
        float line = pow(max(0.,cos(u*23.+phase)),14.)*.08;
        float ripples=sin(x*12.+phase)*.025+sin(7.*x+t*3.)*.024;
        float grain=h(gl_FragCoord.xy)-.5;
        float gradient=t+vein+line+ripples+.075*tint;
        vec3 c=mix(heart,mid,smoothstep(.03,.72,gradient));
        c=mix(c,tip,smoothstep(.64,1.18,gradient)*(.68+.3*tint));
        float edge=smoothstep(.91,1.,abs(x));
        c=mix(c,tip,.18*edge);
        vec3 light=normalize(vec3(-.55,.71,.44));
        float shadow = mix(.48,1.,smoothstep(.07,.68,t-.12*sin(phase+x)));
        float shine=pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.)))),12.);
        float lum=dot(n,light)*.34+.87+vein*.8+ripples+.11*tint;
        c*=mix(.71,1.,shadow)*lum;
        c+=vec3(1.,.9,.75)*(.10*shine+.12*edge*t+.044*line);
        c+=grain*.04;
        gl_FragColor=vec4(c*illumination,1.);
      }`,
    }),
  )
}
export function florets(p, count = Math.floor(640 + p.size * 3200)) {
  const rng = random(p.seed + 179)
  const material = new MeshStandardMaterial({ roughness: 0.79 })
  const dots = new InstancedMesh(new SphereGeometry(1, 7, 5), material, count)
  const instance = new Object3D()
  const dark = new Color(p.eye),
    pollen = new Color(p.pollen)
  const root = new Group()
  for (let i = 0; i < count; i++) {
    const d = Math.sqrt(i / count),
      a = i * 2.399963 + 0.017 * rng()
    const stamen = i > count * 0.8
    const r = p.size * d * (stamen ? 1.06 + rng() * 0.31 : 1.12)
    const z = 0.126 + p.size * Math.sqrt(1 - d * d) * 0.48 + (stamen ? rng() * 0.071 : 0.014 * rng())
    const scale = p.size * (stamen ? 0.026 + rng() * 0.024 : 0.036 + rng() * 0.013)
    instance.position.set(r * Math.cos(a), r * Math.sin(a), z)
    instance.rotation.set(Math.sin(a) * d, -Math.cos(a) * d, a)
    instance.scale.set(scale, scale * 0.84, scale * (stamen ? 2.8 : 1.54))
    instance.updateMatrix()
    dots.setMatrixAt(i, instance.matrix)
    const color = dark
      .clone()
      .lerp(pollen, stamen ? 0.58 + 0.42 * rng() : clamp(0.42 * d ** 4 + 0.048 * rng() - 0.035))
    if (stamen && rng() > 0.77) color.lerp(new Color('#fff6ac'), 0.53)
    dots.setColorAt(i, color)
  }
  const base = new Mesh(
    new SphereGeometry(p.size * 1.05, 42, 20),
    new MeshStandardMaterial({ color: p.eye, roughness: 0.9 }),
  )
  base.position.z = 0.114
  base.scale.z = 0.49
  root.add(base, dots)
  return root
}
export function leaf(p, base, direction, length, width, roll) {
  const pts = [],
    indices = [],
    colors = []
  const n = 34,
    m = 24,
    dark = new Color(p.leaf).multiplyScalar(0.41),
    bright = new Color(p.leaf).lerp(new Color('#99ad44'), 0.36)
  for (let j = 0; j <= n; j++) {
    const t = j / n
    for (let i = 0; i <= m; i++) {
      const u = (i / m) * 2 - 1
      const span = Math.sin(t * Math.PI) ** 0.8
      const rib = Math.sin(62 * t - 10 * Math.abs(u))
      const x = direction * (t * length * 0.87 + 0.14 * span + u * width * span * 0.18)
      const y = t * length * 0.46 + Math.sin(t * 3.7) * length * 0.23 + u * width * span * roll
      const z = (u * 0.71 + 0.26 * u * u + 0.023 * rib) * span * width + Math.sin(t * 5) * 0.09
      pts.push(x, y, z)
      const c = dark.clone().lerp(bright, clamp(0.25 + 0.41 * t + 0.18 * u + rib * 0.048))
      if (i === m / 2) c.lerp(new Color('#a8b34d'), 0.48)
      colors.push(c.r, c.g, c.b)
      if (i && j) {
        const b = j * (m + 1) + i
        indices.push(b - m - 2, b - 1, b, b - m - 2, b, b - m - 1)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pts, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new Mesh(
    geo,
    new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.72 }),
  )
  mesh.position.copy(base)
  return mesh
}
function greenery(p) {
  const stemPath = new CatmullRomCurve3([
    new Vector3(0, 0, -0.07),
    new Vector3(0.085, -0.39, -0.105),
    new Vector3(0.05, -0.95, -0.18),
    new Vector3(-0.12, -1.76, -0.07),
    new Vector3(-0.03, -3.4, -0.31),
  ])
  const root = new Group()
  const tube = new Mesh(
    new TubeGeometry(stemPath, 84, 0.022, 18, false),
    new MeshStandardMaterial({ color: p.leaf, roughness: 0.83 }),
  )
  const cup = new Mesh(new SphereGeometry(0.185, 30, 18), new MeshStandardMaterial({ color: p.leaf }))
  cup.scale.set(1, 0.86, 0.7)
  cup.position.z = -0.016
  root.add(
    tube,
    cup,
    leaf(p, stemPath.getPointAt(0.388), 1, 1.02, 0.164, 0.76),
    leaf(p, stemPath.getPointAt(0.493), -1, 0.96, 0.19, -0.76),
    leaf(p, stemPath.getPointAt(0.595), 1, 0.7, 0.14, 0.8),
  )
  return root
}
function release(group) {
  group.traverse((node) => {
    node.geometry?.dispose()
    node.material?.dispose()
    if (node.isInstancedMesh) node.dispose()
  })
  group.removeFromParent()
}
export function createPlant(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1.2, 1.2, 1.2, -1.2, 0.1, 30)
  camera.position.set(0, 0, 6)
  const light = new DirectionalLight('#ffedca', 2.52)
  light.position.set(-3, 5, 4)
  const bounce = new DirectionalLight('#d6dbff', 1.26)
  bounce.position.set(4, -2, 2)
  scene.add(new AmbientLight('#fff8ea', 1.09), light, bounce)
  const reveal = { value: 1 }
  let plant, head, disk
  function setFlower(f) {
    if (plant) release(plant)
    const p = phenotype(f)
    plant = new Group()
    head = new Group()
    disk = florets(p)
    head.add(corolla(p, reveal), disk)
    plant.add(head, greenery(p))
    scene.add(plant)
    renderer.compile(scene, camera)
  }
  function resize(printWidth, printHeight) {
    const w = printWidth || canvas.clientWidth,
      h = printHeight || canvas.clientHeight
    if (!w || !h) return
    const dpr = printWidth ? 1 : Math.min(Math.max(1.35, devicePixelRatio), 2.5, Math.sqrt(4600000 / (w * h)))
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      renderer.setDrawingBufferSize(w, h, dpr)
    }
    // Keep the corolla clear of the viewport edges. The stalk can trail off the bottom.
    const span = Math.min(w * 0.437, h * 0.362)
    camera.left = (-w * 0.5) / span
    camera.right = (w * 0.5) / span
    camera.top = (h * 0.458) / span
    camera.bottom = (-h * 0.542) / span
    camera.updateProjectionMatrix()
  }
  function draw(phase, yaw, tilt) {
    if (!plant || !canvas.clientWidth) return
    reveal.value = phase
    disk.scale.setScalar(mix(0.32, 1, clamp(phase * 1.5)))
    head.rotation.set(tilt, yaw, -0.14, 'YXZ')
    renderer.render(scene, camera)
  }
  return { setFlower, resize, draw }
}
