import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'
import { makeCanvas } from './common.js'
import { clamp, TAU } from './math.js'
import { illustrate } from './flowers.js'
import { glazes, profile } from './pottery.js'
import { graphics, disposeShapes } from './art-surface.js'
import { gardenFrame, sunAt } from './garden-state.js'
import { mountains, bank } from './scroll.js'
import { canopy, lilyPads } from './garden-foliage.js'
import { gardenShader } from './pond.js'
import { arrangement, teaSet, fretwork, writingSet } from './tea.js'

const uniform = (value) => ({ value })
function sheet(canvas) {
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  return texture
}

export function courtyard(canvas) {
  const renderer = graphics(canvas)
  let garden,
    tree,
    pads,
    season = -1,
    flowers,
    previousFlower,
    previousVessel
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  camera.position.set(0, 4, 16)
  camera.lookAt(0, 0, 0)
  const U = {
    clock: uniform(0),
    day: uniform(1),
    gold: uniform(0),
    pan: uniform(new Vector2()),
    frame: uniform(new Vector2()),
    sun: uniform(new Vector2()),
    storm: uniform(1),
    winter: uniform(0),
    summer: uniform(0),
    autumn: uniform(0),
    props: uniform(new Vector3()),
    touchPoint: uniform(new Vector2(0.5, 0.75)),
    age: uniform(100),
    flowerLight: uniform(new Vector3()),
    hills: uniform(null),
    bank: uniform(null),
    branch: uniform(null),
    lotus: uniform(null),
  }
  let table,
    slip,
    light,
    room,
    touch = -100,
    now = 0
  if (renderer) {
    const wash = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: U,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 uv0;void main(){uv0=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: gardenShader,
      }),
    )
    wash.frustumCulled = false
    wash.renderOrder = -1
    light = new DirectionalLight(0xfff2dc, 2.5)
    light.position.set(4, 5, 3)
    room = new AmbientLight(0xfff8e7, 1.25)
    table = teaSet(U)
    slip = writingSet()
    // The desk colour is in the room shader. Its physical top still needs to
    // obscure the lower part of the casement, including the brass inlays.
    const desk = new Mesh(new PlaneGeometry(36, 18), new MeshBasicMaterial({ colorWrite: false }))
    desk.renderOrder = -0.5
    desk.rotation.x = -Math.PI / 2
    desk.position.set(0, -1.734, 9)
    scene.add(wash, desk, fretwork(U), table, slip.group, light, room)
    // Start linking the room materials while the CPU paints the landscape.
    renderer.compile(scene, camera)
  }
  const sky = mountains()
  if (renderer) U.hills.value = sheet(sky)

  function seasonChange(n) {
    season = n
    garden = bank(n)
    renderer?.getContext().flush()
    tree = canopy(n)
    if (n === 1 && !pads) {
      pads = lilyPads()
      U.lotus.value = sheet(pads)
    }
    for (const [key, painting] of [
      ['bank', garden],
      ['branch', tree],
    ]) {
      U[key].value?.dispose()
      U[key].value = sheet(painting)
    }
    U.summer.value = +(n === 1)
    U.autumn.value = +(n === 2)
    U.winter.value = +(n === 3)
  }
  function draw(width, height, time, state, print = false) {
    if (state.season !== season) seasonChange(state.season)
    const frame = gardenFrame(width, height)
    const { w, h, vase, tea, scale } = frame
    const { day, gold, x, y } = sunAt(state.minute)
    if (!renderer) return paperView(canvas, frame, state, sky, garden, tree, pads)
    if (previousFlower !== state.flower || previousVessel !== state.vessel) {
      if (flowers) {
        disposeShapes(flowers)
        flowers.removeFromParent()
      }
      flowers = arrangement(state, U)
      previousFlower = state.flower
      previousVessel = state.vessel
      scene.add(flowers)
    }
    camera.left = -w / 2
    camera.right = w / 2
    camera.top = h / 2
    camera.bottom = -h / 2
    camera.updateProjectionMatrix()
    if (!print) now = time
    U.clock.value = time
    U.age.value = print ? 100 : Math.max(0, time - touch)
    U.day.value = day
    U.gold.value = gold
    U.flowerLight.value.set(
      0.61 + 0.32 * day + 0.04 * gold,
      0.47 + 0.46 * day,
      0.44 + 0.46 * day - 0.1 * gold,
    )
    U.storm.value = +state.weather
    U.frame.value.set(w, h)
    U.sun.value.set(x, y)
    U.pan.value.set(state.pan / 100, state.rise / 100)
    const shift = state.pan * 0.00086
    U.props.value.set(vase + shift, tea + shift, scale)
    flowers.position.set(vase + shift, -1.73, 1.28)
    flowers.scale.setScalar(scale)
    flowers.rotation.y = state.pan * 0.003
    table.position.set(tea + shift, -1.73, 1.56)
    table.rotation.y = -0.05 + state.pan * 0.002
    table.scale.setScalar(scale)
    slip.group.position.set(-0.16 + shift, -1.73, 2.12)
    slip.group.rotation.y = -0.2
    slip.group.scale.setScalar(scale * 0.91)
    slip.group.visible = w > 6.2
    slip.paper.material.color.setScalar(0.21 + day * 0.77)
    room.intensity = 0.74 + day * 0.6
    light.intensity = 1.2 + day * 1.46
    light.position.x = 5 - state.minute / 110
    renderer.render(scene, camera)
  }
  function ripple(x, y) {
    const { w, h } = gardenFrame(canvas.clientWidth, canvas.clientHeight)
    U.touchPoint.value.set(
      0.5 + ((x - 0.5) * w) / 8.6,
      clamp(0.5 + (0.45 + (y - 0.5) * h) / 5.676, 0.656, 0.835),
    )
    touch = now
  }
  function dispose() {
    for (const key of ['hills', 'branch', 'bank', 'lotus']) U[key].value?.dispose()
    slip?.paper.material.map.dispose()
    disposeShapes(scene)
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
  return { renderer, draw, ripple, dispose }
}

// A received letter can be opened directly without ever visiting the garden.
// Render its frozen composition once, then release the offscreen GL context.
export function gardenPrint(state) {
  const canvas = makeCanvas(3000, 1800)
  const view = courtyard(canvas)
  try {
    view.renderer?.setSize(canvas.width, canvas.height, false)
    view.draw(canvas.width, canvas.height, 0, state, true)
    const copy = makeCanvas(canvas.width, canvas.height)
    copy.getContext('2d').drawImage(canvas, 0, 0)
    return copy
  } finally {
    view.dispose()
  }
}

function paperView(canvas, frame, state, sky, opposite, first, pads) {
  const { w, h, vase, tea, scale } = frame
  const c = canvas.getContext('2d'),
    k = canvas.height / h
  const { day, x, y } = sunAt(state.minute)
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2)
  c.fillStyle = '#463228'
  c.fillRect(-w / 2, -h / 2, w, h)
  for (let i = 0; i < w; i += 0.52) {
    c.fillStyle = '#8c7254'
    c.fillRect(i - w / 2, -h / 2, 0.47, h)
  }
  c.save()
  c.beginPath()
  c.arc(0, -0.45, 2.8, 0, TAU)
  c.strokeStyle = '#39241d'
  c.lineWidth = 0.29
  c.stroke()
  c.clip()
  c.fillStyle = '#dce5d8'
  c.fillRect(-3, -3.3, 6, 6)
  c.fillStyle = '#ffefc2'
  c.beginPath()
  c.arc((x - 0.5) * 8.6, (y - 0.5) * 5.68 - 0.45, 0.24, 0, TAU)
  c.fill()
  const sheet = (image, amount) =>
    c.drawImage(image, -4.3 - (state.pan * amount) / 100, -3.29 - state.rise * 0.0018, 8.6, 5.68)
  sheet(sky, 0.25)
  sheet(opposite, 0.82)
  c.fillStyle = '#678e82'
  c.fillRect(-3, 0.12, 6, 3)
  c.save()
  c.translate(0, 0.24)
  c.scale(1, -1)
  c.globalAlpha = 0.46
  sheet(opposite, 0.82)
  c.restore()
  if (state.season === 1 && pads) c.drawImage(pads, -4.3, 0.1, 8.6, 1.85)
  sheet(first, 1.1)
  c.fillStyle = 'rgba(12,32,62,' + 0.68 * (1 - day) + ')'
  c.fillRect(-3, -3.3, 6, 6)
  c.restore()
  c.fillStyle = '#493023'
  c.fillRect(-w / 2, 1.68, w, h)
  c.save()
  c.translate(vase, 2)
  c.scale(scale, scale)
  const glaze = glazes[state.vessel.glaze]
  const path = profile(state.vessel)
  const size = Math.min(0.58, 1.28 / Math.max(...path.map((a) => a.y)))
  const g = c.createLinearGradient(-0.52, 0, 0.52, 0)
  ;[glaze.deep, glaze.base, glaze.light, glaze.base].forEach((v, i) => g.addColorStop(i / 3, v))
  c.fillStyle = g
  c.beginPath()
  const outer = path.slice(0, 93)
  for (const a of outer) c.lineTo(-size * a.radius, -size * a.y)
  for (const a of outer.reverse()) c.lineTo(size * a.radius, -size * a.y)
  c.fill()
  c.strokeStyle = '#435333'
  c.lineWidth = 0.024
  c.beginPath()
  c.moveTo(0, -size * path[90].y)
  c.lineTo(0.21, -size * path[90].y - 1)
  c.stroke()
  illustrate(c, state.flower, 0.21, -size * path[90].y - 1, 0.45)
  c.restore()
  c.fillStyle = '#dcccc0'
  c.beginPath()
  c.ellipse(tea, 2, 0.49 * scale, 0.15 * scale, 0, 0, TAU)
  c.fill()
  c.setTransform(1, 0, 0, 1, 0, 0)
}
