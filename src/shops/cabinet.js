import {
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { bays, finishes } from './shelves.js'
import { clamp } from './sheet.js'

function painted(w, h, paint) {
  const art = document.createElement('canvas')
  art.width = w
  art.height = h
  paint(art.getContext('2d'), w, h)
  const map = new CanvasTexture(art)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
const contactMap = () =>
  painted(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, '#000b')
    g.addColorStop(0.5, '#0008')
    g.addColorStop(0.8, '#0002')
    g.addColorStop(1, '#0000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
const backMap = () =>
  painted(256, 256, (ctx, w, h) => {
    const x = ctx.createLinearGradient(0, 0, w, 0)
    for (const [at, v] of [
      [0, '#646464'],
      [0.06, '#acacac'],
      [0.24, '#dfdfdf'],
      [0.62, '#f0f0f0'],
      [0.94, '#bcbcbc'],
      [1, '#747474'],
    ])
      x.addColorStop(at, v)
    ctx.fillStyle = x
    ctx.fillRect(0, 0, w, h)
    const y = ctx.createLinearGradient(0, 0, 0, h)
    y.addColorStop(0, '#000a')
    y.addColorStop(0.36, '#0001')
    y.addColorStop(0.82, '#0001')
    y.addColorStop(1, '#0007')
    ctx.fillStyle = y
    ctx.fillRect(0, 0, w, h)
  })
function makeCabinet(c, view) {
  const furniture = new Group()
  const accessories = new Group()
  furniture.add(accessories)
  const doors = [],
    lampTargets = []
  const color = new Color(finishes[c.c].hex).multiplyScalar(c.c === 0 ? 0.7 : 0.92)
  const mat = (color, opts = {}) => new MeshStandardMaterial({ color, roughness: 0.48, ...opts })
  const panel = mat(color, { metalness: 0.11, roughness: 0.45 })
  const recess = mat(color.clone().multiplyScalar(0.68), {
    map: backMap(),
    roughness: 0.93,
    envMapIntensity: 0.24,
  })
  const pin = mat('#c7ae8d', { metalness: 0.72, roughness: 0.24 })
  const dark = mat('#131213', { roughness: 0.72, envMapIntensity: 0.35 })
  const softShade = new MeshBasicMaterial({
    transparent: true,
    map: contactMap(),
    depthWrite: false,
    toneMapped: false,
  })
  const books = ['FIELD NOTES', 'Grafica 67', 'Studio Forms', 'ABITARE', 'The archive', 'Atlante']
  const spines = ['#f2e6c9', '#e06e36', '#d7d3c7', '#2c3843', '#f6eed5', '#dbccb7']
  const t = 1.65
  const d = c.d
  // Local coordinates run along the bottom front edge of the unit.
  furniture.position.set(-c.w / 2, -c.h / 2, 0)
  function add(group, geometry, material, x, y, z) {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const box = (group, w, h, depth, x, y, z, material = panel, r = 0.24) =>
    add(group, new RoundedBoxGeometry(w, h, depth, 1, r), material, x, y, z)
  const cylinder = (group, upper, lower, h, x, y, z, m) =>
    add(group, new CylinderGeometry(upper, lower, h, 48), m, x, y, z)
  function soft(group, x, y, z, w, depth, material = softShade) {
    const shape = add(group, new PlaneGeometry(w, depth), material, x, y, z)
    shape.rotation.x = -Math.PI / 2
    shape.castShadow = shape.receiveShadow = false
    return shape
  }
  function booksAt(x, y, first = 0) {
    soft(accessories, x, y + 0.08, 2, 63, d)
    for (let j = 0; j < 3; j++) {
      const id = (first + j) % books.length
      const w = 43 + Math.sin(first + j) * 5
      const base = y + 2 + j * 4
      const book = new Group()
      book.position.set(x + (j === 1 ? 1.75 : -1.4), base, 2.2)
      book.rotation.y = Math.sin(j * 12 + first) * 0.13
      accessories.add(book)
      box(book, w, 3.95, 21, 0, 0, 0, mat(spines[id]), 0.32)
      const label = painted(512, 48, (ctx, width, height) => {
        ctx.fillStyle = spines[id]
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = id === 3 ? '#e7e5d2' : '#241f1d'
        ctx.font = 'bold 28px Georgia,serif'
        ctx.textAlign = 'center'
        ctx.fillText(books[id], 256, 34)
        ctx.fillRect(30, 8, 3, 32)
        ctx.font = '16px sans-serif'
        ctx.fillText('vol. ' + (id + 1), 449, 32)
      })
      add(book, new PlaneGeometry(w - 0.45, 3.4), mat('#ffffff', { map: label }), 0, 0, 10.52)
    }
  }
  function speaker(x, y, scale) {
    const cabinet = new Group()
    cabinet.position.set(x, y, 2)
    cabinet.scale.setScalar(scale)
    accessories.add(cabinet)
    soft(cabinet, 0, 0.1, 0, 37, 30)
    const grain = painted(256, 256, (ctx, width, height) => {
      for (let j = 0; j < width; j++) {
        ctx.fillStyle = 'hsl(19 36% ' + (35 + Math.sin(j * 0.2) * 2 + Math.sin(j * 34) * 4) + '%)'
        ctx.fillRect(j, 0, 1, height)
      }
    })
    box(cabinet, 19, 32, 21, 0, 16, 0, mat('#eee2d8', { map: grain }), 0.42)
    for (const [height, r] of [
      [10.7, 7.55],
      [24, 3.75],
    ]) {
      for (const [radius, z, m] of [
        [r, 10.99, dark],
        [r * 0.92, 11.45, mat('#464041')],
        [r * 0.74, 11.7, mat('#242123')],
        [r * 0.35, 11.98, mat('#121015')],
      ]) {
        cylinder(cabinet, radius, radius * 0.98, 0.55, 0, height, z, m).rotation.x = Math.PI / 2
      }
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          add(cabinet, new CircleGeometry(0.24, 9), pin, dx * r * 0.75, height + dy * r * 0.75, 10.58)
        }
    }
  }
  function addLamp(x, y, s) {
    const lamp = new Group()
    lamp.position.set(x, y, 0)
    lamp.scale.setScalar(s)
    accessories.add(lamp)
    const brass = mat('#cb902d', { metalness: 0.5, roughness: 0.32 })
    const cap = mat('#ffbf39', {
      metalness: 0.16,
      emissive: '#fd9f1d',
      emissiveIntensity: view.lit ? 0.24 : 0,
      side: DoubleSide,
    })
    soft(lamp, 0, 0.07, 0, 40, 27)
    cylinder(lamp, 8.5, 10, 1.8, 0, 0.92, 0, brass)
    cylinder(lamp, 0.88, 1.15, 22, 0, 12, 0, brass)
    const profile = [
      [0, 30.5],
      [3, 30],
      [6, 29.4],
      [9, 27.5],
      [11.6, 24.8],
      [13, 22],
      [13.5, 20],
      [13, 19.6],
      [12.6, 20.4],
      [5, 25],
      [0, 25],
    ]
    add(
      lamp,
      new LatheGeometry(
        profile.map((p) => new Vector2(...p)),
        64,
      ),
      cap,
      0,
      0,
      0,
    )
    cylinder(lamp, 1.7, 1.7, 1.7, 0, 30.7, 0, brass)
    cylinder(
      lamp,
      12.8,
      12.8,
      0.66,
      0,
      19.8,
      0,
      new MeshBasicMaterial({ color: view.lit ? '#fff6be' : '#996321' }),
    )
    const light = new PointLight(0xffca63, view.lit ? 1150 : 0, 65, 1.75)
    light.position.set(0, 17, 2)
    lamp.add(light)
    lampTargets.push(lamp)
  }
  function vase(x, y, scale) {
    const shape = [
      [0, 0],
      [11, 0],
      [13, 1],
      [14.5, 5],
      [15, 16],
      [14, 18],
      [12, 20],
      [6.5, 21.5],
      [6.5, 27],
      [5.5, 27],
      [5.5, 21],
      [0, 18],
    ]
    const pot = add(
      accessories,
      new LatheGeometry(
        shape.map((p) => new Vector2(...p)),
        56,
      ),
      mat('#56423b', { metalness: 0.36, roughness: 0.12, side: DoubleSide }),
      x,
      y,
      0,
    )
    pot.scale.setScalar(scale)
    soft(accessories, x, y + 0.07, 0, 41 * scale, 36 * scale)
  }
  function records(x, y, w, h) {
    for (let i = 0; i < Math.min(w / 2, 21); i++) {
      const shade = spines[i % 6]
      box(
        accessories,
        1.46,
        h - (i % 4) * 0.51,
        Math.min(d - 6, 27),
        x - w * 0.35 + i * 1.57,
        y + (h - (i % 4) * 0.51) * 0.5,
        0,
        mat(shade),
        0.08,
      )
    }
  }
  const plan = bays(c)
  for (const [i, { width: w, left: x, height: h, levels, door }] of plan.entries()) {
    const center = x + w / 2
    const bottom = levels[0]
    const top = levels.at(-1)
    const start = c.id === 3 || c.id === 1 ? bottom : 0
    const sideH = i > 0 ? plan[i - 1].height : h
    box(furniture, t, sideH - start, d, x - t * 0.5, (sideH + start) * 0.5, 0)
    if (i === plan.length - 1) box(furniture, t, h - start, d, x + w + t * 0.5, (h + start) * 0.5, 0)
    if (start > 0)
      for (const j of [-1, 1]) {
        for (const k of [-1, 1])
          box(furniture, 2, start, 2, center + j * (w / 2 - 3), start * 0.5, k * (d / 2 - 4), dark)
      }
    box(furniture, w, h - bottom, 1.25, center, (h + bottom) / 2, -d / 2 + 0.65)
    for (const [idx, level] of levels.entries()) {
      box(furniture, w, t, d, center, level + t * 0.5, 0)
      const gap = levels[idx + 1] - level - t
      if (gap > 0) {
        box(furniture, w, gap, 1, center, level + t + gap * 0.5, -d / 2 + 1.02, recess, 0.04)
      }
    }
    if (door) {
      const high = c.id === 3 ? top : levels[1]
      const gap = high - bottom - t - 0.55
      const pivot = new Group()
      pivot.position.set(x + 0.28, bottom + t + 0.27, d / 2 - 0.9)
      pivot.rotation.y = view.open ? -1.78 : 0
      doors.push(pivot)
      furniture.add(pivot)
      box(pivot, w - 0.62, gap, t, (w - 0.62) * 0.5, gap / 2, 0)
      cylinder(pivot, 1.2, 1.2, 1.8, w - 4, gap * 0.48, 1.45, pin).rotation.x = Math.PI / 2
    }
    const base = (j) => levels[j] + t
    if (c.id === 0) {
      if (!i) {
        const s = Math.min(1, (levels[4] - base(3) - 2) / 32)
        speaker(center - 12 * s, base(3), s)
        speaker(center + 12 * s, base(3), s)
        booksAt(center - 1, base(2), 3)
      } else if (i === plan.length - 1) {
        vase(center, base(2), Math.min(0.98, (levels[3] - base(2) - 2) / 27))
      } else {
        if (i === 1) addLamp(center, base(3), Math.min(1.03, (top - base(3) - 2) / 32))
        else vase(center, base(3), 0.78)
        booksAt(center + 2, base(0))
      }
    } else if (c.id === 1) {
      if (i % 2 === 0) records(center, base(0), w, 33)
      else booksAt(center, base(0), 2)
    } else if (c.id === 2) {
      for (let j = 1; j < levels.length - 1; j++) {
        if ((i + j) % 4 === 1) vase(center, base(j), 0.78)
        else if ((i + j) % 3 === 1) records(center, base(j), w, Math.min(27, levels[j + 1] - base(j) - 2))
        else if ((i + j) % 3) booksAt(center, base(j), j % 4)
      }
    } else if (!door) booksAt(center, base(1))
    else if (i === 0) vase(center, base(2), 0.66)
  }
  accessories.visible = view.decor
  soft(furniture, c.w / 2, 0.12, 3, c.w * 1.5, d * 2.45)
  function dispose() {
    const materials = new Set()
    furniture.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose()
        materials.add(obj.material)
      }
    })
    for (const material of materials) {
      material.map?.dispose()
      material.dispose()
    }
  }
  return { furniture, accessories, doors, lampTargets, dispose, plan }
}

export function createCabinet(canvas, onBounds, onToggle) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  const studio = new RoomEnvironment()
  const pmrem = new PMREMGenerator(renderer)
  const environment = pmrem.fromScene(studio, 0.045)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.31
  studio.dispose()
  pmrem.dispose()
  scene.add(new AmbientLight(0xe5ebff, 0.21))
  const key = new DirectionalLight(0xfff9ef, 2.02)
  key.position.set(140, 300, 216)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -280, right: 280, top: 245, bottom: -245, near: 2, far: 825 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.00025
  key.shadow.normalBias = 0.15
  key.shadow.radius = 2.6
  scene.add(key)
  const rim = new DirectionalLight(0xb8ccff, 0.55)
  rim.position.set(-220, 100, -80)
  scene.add(rim)
  const floor = new Mesh(new PlaneGeometry(1200, 1200), new ShadowMaterial({ opacity: 0.035 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  const perspective = new PerspectiveCamera(24, 1, 0.5, 5000)
  const front = new OrthographicCamera(-150, 150, 150, -150, 0.5, 5000)
  let model,
    c,
    view,
    camera,
    frame = 0
  let W = 0,
    H = 0
  const point = new Vector3()
  const caster = new Raycaster()
  const project = (x, y, z) => {
    point.set(x, y, z).project(camera)
    return [((point.x + 1) * W) / 2, ((1 - point.y) * H) / 2]
  }
  function draw() {
    frame = 0
    if (!model || !canvas.clientWidth || !canvas.clientHeight) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (w !== W || h !== H) {
      W = w
      H = h
      const dpr = Math.min(2.5, devicePixelRatio || 1, Math.sqrt(4200000 / (W * H)))
      renderer.setDrawingBufferSize(w, h, dpr)
    }
    const narrow = W < 565 || H < 385
    // Reserve room for the projected width guide above the bottom toolbar.
    const reserve = narrow ? 102 : 112 + H * 0.08
    const scale = Math.min((W * (narrow ? 0.73 : 0.8)) / (c.w + 0.22 * c.d), (H - reserve) / c.h) * view.zoom
    const span = H / Math.max(0.04, scale)
    const shift = (narrow ? 17 : 27) / scale
    const { yaw, pitch } = view
    if (view.front) {
      camera = front
      front.left = -W / scale / 2
      front.right = W / scale / 2
      front.top = span / 2
      front.bottom = -span / 2
      front.position.set(0, -shift, 950)
    } else {
      camera = perspective
      const radius = span / (2 * Math.tan((Math.PI / 360) * camera.fov))
      camera.position.set(
        Math.sin(yaw) * radius * Math.cos(pitch),
        Math.sin(pitch) * radius - shift,
        Math.cos(yaw) * radius * Math.cos(pitch),
      )
      camera.aspect = W / H
    }
    camera.lookAt(0, -shift, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    renderer.render(scene, camera)
    const top = project(-c.w / 2, c.h / 2, c.d / 2)
    const left = project(-c.w / 2, -c.h / 2, c.d / 2)
    const right = project(c.w / 2, -c.h / 2, c.d / 2)
    const corner = project(c.w / 2, model.plan.at(-1).height - c.h / 2, c.d / 2)
    const back = project(-c.w / 2, -c.h / 2, -c.d / 2)
    onBounds({ top, left, right, corner, back, W, H })
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function update(config, state, rebuild = true) {
    c = config
    view = state
    if (rebuild || !model) {
      if (model) {
        scene.remove(model.furniture)
        model.dispose()
      }
      model = makeCabinet(c, view)
      scene.add(model.furniture)
      if (!camera) renderer.compile(scene, perspective)
      floor.position.y = -c.h / 2 - 0.05
    }
    model.accessories.visible = view.decor
    for (const door of model.doors) door.rotation.y = view.open ? -1.78 : 0
    request()
  }
  function hit(x, y) {
    if (!camera) return
    caster.setFromCamera(new Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera)
    const groups = [...model.doors, ...(view.decor ? model.lampTargets : [])]
    const first = caster.intersectObjects(groups, true)[0]
    if (!first) return
    onToggle(model.doors.includes(first.object.parent) ? 'open' : 'lit')
  }
  canvas.addEventListener('webglcontextrestored', request)
  const watch = new ResizeObserver(() => {
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) request()
  })
  watch.observe(canvas)
  return {
    update,
    hit,
    request,
    dispose() {
      watch.disconnect()
      cancelAnimationFrame(frame)
      model?.dispose()
      floor.geometry.dispose()
      floor.material.dispose()
      key.shadow.dispose()
      environment.dispose()
      renderer.dispose()
    },
  }
}
