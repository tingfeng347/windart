import { angleDelta, approach, camera, clamp, TAU, unit } from './geometry.js'
import { elevation, streetX, streetZ } from './city.js'
import { moveTraffic, population, vehicle, vehicleNames } from './traffic.js'
import { loadProgress, saveProgress, Trip } from './missions.js'

const distance = (first, second) => Math.hypot(first.x - second.x, first.z - second.z)
const damping = (value, amount) => Math.sign(value) * Math.max(0, Math.abs(value) - amount)
const rotate = (angle, target, rate, dt) => angle + angleDelta(angle, target) * (1 - Math.exp(-rate * dt))
const daylightHours = [18.4, 21.5, 8.5, 13.25]
export const weatherNames = ['日落', '夜晚', '清晨', '午后']

function overlap(x, z, box, radius) {
  const dx = x - clamp(x, box.left, box.right),
    dz = z - clamp(z, box.north, box.south)
  const squared = dx * dx + dz * dz
  if (squared >= radius * radius) return null
  if (squared < 0.000001) {
    const gap = Math.min(x - box.left, box.right - x, z - box.north, box.south - z)
    if (gap === x - box.left) return [-gap - radius, 0]
    if (gap === box.right - x) return [gap + radius, 0]
    if (gap === z - box.north) return [0, -gap - radius]
    return [0, gap + radius]
  }
  const push = radius / Math.sqrt(squared) - 1
  return [dx * push, dz * push]
}

function resolve(player, world, vehicles, driving) {
  const radius = driving ? 0.99 : 0.305
  const dirX = Math.sin(player.yaw),
    dirZ = -Math.cos(player.yaw)
  let pushX = 0,
    pushZ = 0
  function shift(dx, dz) {
    player.x += dx
    player.z += dz
    pushX += dx
    pushZ += dz
  }
  for (const along of driving ? [1.31, -1.31, 0] : [0]) {
    const offsetX = along * dirX,
      offsetZ = along * dirZ
    for (const box of world.near(player.x + offsetX, player.z + offsetZ)) {
      if (!driving && player.y > box.height + 0.15) continue
      const contact = overlap(player.x + offsetX, player.z + offsetZ, box, radius)
      if (contact) shift(...contact)
    }
    for (const other of vehicles) {
      if (other === player || Math.abs(other.x - player.x) > 5 || Math.abs(other.z - player.z) > 5) continue
      const forwardX = Math.sin(other.yaw),
        forwardZ = -Math.cos(other.yaw)
      const dx = player.x + offsetX - other.x,
        dz = player.z + offsetZ - other.z
      const near = clamp(dx * forwardX + dz * forwardZ, -1.35, 1.35)
      const normalX = dx - near * forwardX,
        normalZ = dz - near * forwardZ
      const span = Math.hypot(normalX, normalZ)
      if (span < radius + 0.98 && span > 0.0001) {
        const force = (radius + 0.98) / span - 1
        shift(normalX * force, normalZ * force)
        if (other.route) other.speed *= 0.52
      }
    }
    const px = player.x + offsetX,
      pz = player.z + offsetZ
    shift(clamp(px, -448 + radius, driving ? 61 : 67.75) - px, clamp(pz, -430 + radius, 470 - radius) - pz)
  }
  if (!driving) return
  const length = Math.hypot(pushX, pushZ)
  if (length < 0.0001) return 0
  const forward = (pushX * dirX + pushZ * dirZ) / length
  const side = (pushZ * dirX - pushX * dirZ) / length
  const impact = -(forward * player.speed + side * player.side)
  if (impact <= 0) return 0
  player.speed += forward * impact * 1.16
  player.side += side * impact * 1.16
  player.speed *= 0.91
  return impact
}

export class Game {
  constructor(world, audio) {
    this.world = world
    this.t = (text) => text
    this.lang = 'zh'
    this.audio = audio
    Object.assign(this, loadProgress(), population())
    this.original = vehicle(2.6, 89, 0, this.paint, 0)
    this.car = this.original
    this.inCar = true
    this.actor = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, phase: 0, vertical: 0, air: false }
    this.time = 0
    this.hour = daylightHours[0]
    this.weather = 0
    this.green = true
    this.trip = new Trip(Object.keys(this.records).length ? -1 : 0)
    this.cameraYaw = 0.195
    this.cameraTilt = 0
    this.cameraDistance = 6.3
    this.cameraMode = 0
    this.cameraY = 0
    this.lookTime = 0
    this.moved = false
    this.shake = 0
    this.impactTime = -1
    this.drift = 0
    this.throttle = 0
    this.paused = false
    this.radio = false
    this.muted = false
    this.hud = true
    this.tracks = []
    this.trackLast = null
    this.controls = new Set()
  }

  get player() {
    return this.inCar ? this.car : this.actor
  }
  get day() {
    const sunHeight = 1 - Math.abs(this.hour - 12) / 6.6
    return clamp(sunHeight * 1.75, 0, 1)
  }
  get night() {
    return clamp((12 + Math.abs(this.hour - 12) - 18.6) * 0.77, 0, 1)
  }
  get nearCar() {
    let closest = this.car
    for (const other of this.parked)
      if (distance(other, this.actor) < distance(closest, this.actor)) closest = other
    return distance(closest, this.actor) <= 3.75 ? closest : null
  }

  notify(text, duration = 2.4) {
    this.message = { text: this.t(text), until: this.time + duration }
  }

  interact() {
    if (this.inCar) {
      if (Math.abs(this.car.speed) > 4) return this.notify('先刹车减速，再下车')
      const car = this.car
      const vehicles = [...this.parked, ...this.traffic, car]
      for (const side of [-1, 1]) {
        const x = car.x + Math.cos(car.yaw) * 1.92 * side,
          z = car.z + Math.sin(car.yaw) * 1.92 * side
        const test = { x, z, y: elevation(x, z), yaw: car.yaw }
        resolve(test, this.world, vehicles, false)
        if (Math.hypot(test.x - x, test.z - z) > 0.35) continue
        Object.assign(this.actor, test, { speed: 0, vertical: 0, air: false })
        Object.assign(car, { speed: 0, side: 0, brake: 0, steer: 0, roll: 0, pitch: 0 })
        this.inCar = false
        this.drift = this.throttle = 0
        this.audio.play('door')
        this.cameraMode = 0
        this.cameraYaw = car.yaw - 0.34 * side
        this.cameraDistance = 4.35
        this.cameraTilt = 0
        this.lookTime = 0
        return
      }
      this.notify('两侧空间不足，换个位置停车')
    } else {
      const next = this.nearCar
      if (!next) return this.notify('靠近停放的车辆即可上车')
      if (next !== this.car) {
        this.parked.splice(this.parked.indexOf(next), 1, this.car)
        this.car = next
      }
      this.audio.play('door')
      this.inCar = true
      this.cameraYaw = next.yaw
      this.cameraMode = 0
      this.cameraTilt = 0
      this.cameraDistance = 6.3
      this.notify(vehicleNames[next.variant], 1.6)
    }
  }

  reset() {
    const x = streetX(this.player.x),
      z = streetZ(this.player.z)
    const posZ = z > 400 ? z - 25 : z + 26
    let posX = x + 2.16
    if (this.traffic.some((car) => Math.abs(car.x - posX) < 2 && Math.abs(car.z - posZ) < 5)) posX = x - 2.16
    Object.assign(this.car, vehicle(posX, posZ, posX < x ? Math.PI : 0, this.car.color, this.car.variant))
    this.inCar = true
    this.cameraMode = 0
    this.cameraYaw = this.car.yaw
    this.cameraDistance = 6.3
    this.cameraTilt = this.shake = this.drift = this.lookTime = 0
    this.notify('已返回附近道路')
  }

  setWeather(index, manual = true) {
    this.weather = index
    this.hour = daylightHours[index]
    if (manual) {
      this.lightingChosen = true
      this.notify(this.lang === 'zh' ? `切换至${weatherNames[index]}` : this.t(weatherNames[index]))
    }
  }

  repaint(color) {
    if (!this.owned.includes(color)) {
      if (this.cash < 650) return false
      this.cash -= 650
      this.owned.push(color)
    }
    this.paint = this.original.color = color
    saveProgress(this)
    return true
  }

  look(dx, dy) {
    this.cameraYaw += dx * 0.005
    this.cameraTilt = clamp(this.cameraTilt + dy * 0.0035, -0.16, 0.73)
    this.lookTime = 1.6
  }

  action(key) {
    if (key === 'KeyF') this.interact()
    if (key === 'KeyR') this.reset()
    if (key === 'KeyV') this.hud = !this.hud
    if (key === 'KeyT') this.setWeather((this.weather + 1) % daylightHours.length)
    if (key === 'KeyH' && this.inCar) this.audio.play('horn')
    if (key === 'KeyC') {
      this.cameraMode = (this.cameraMode + 1) % (this.inCar ? 3 : 2)
      this.cameraYaw = this.player.yaw
      this.cameraTilt = this.lookTime = 0
    }
    if (key === 'KeyB') {
      this.radio = !this.radio
      this.audio.setRadio(this.radio)
      this.notify(this.radio ? '已调至 98.6 FM · 海岸电台' : '电台已关闭')
    }
    if (key === 'KeyN') {
      this.muted = !this.muted
      this.audio.setMuted(this.muted)
      this.notify(this.muted ? '已静音' : '声音已开启')
    }
    if (key === 'Space' && !this.inCar && !this.actor.air) {
      this.actor.vertical = 5.35
      this.actor.air = true
      this.audio.play('jump')
    }
  }

  drive(dt, gas, steer, handbrake) {
    const car = this.car
    const speed = Math.abs(car.speed)
    const sand = car.x > 26
    const braking = gas * car.speed < -0.2
    this.throttle = braking ? 0 : Math.abs(gas)
    car.brake = Number(braking || handbrake)
    car.steer = approach(car.steer, steer, steer ? 6.9 : 10.7, dt)
    const power = [11.2, 8.5, 7.7][car.variant]
    const acceleration = gas * (braking ? 26 : gas < 0 ? 6.9 : power) * (sand ? 0.58 : 1)
    car.speed += acceleration * dt
    car.speed = damping(
      car.speed,
      dt * ((handbrake ? 11.5 : 0) + (gas ? 0.25 : 1.76) + (sand ? 0.036 : 0.0037) * speed * speed),
    )
    car.speed = Math.max(-12.3, car.speed)
    const drift = handbrake && speed > 4
    const yawRate =
      car.steer * clamp(car.speed / 6.4, -1, 1) * (1.58 / (1 + speed * 0.025)) * (drift ? 1.38 : 1)
    const yawChange = yawRate * dt
    car.yaw += yawChange
    car.side -= yawChange * car.speed
    car.side *= Math.exp(-dt * (drift ? 1.7 : sand ? 5.2 : 10.8))
    car.side = clamp(car.side, -14, 14)
    this.drift = clamp((Math.abs(car.side) - 2) / 6 + (drift ? 0.48 : 0), 0, 1)
    const forwardX = Math.sin(car.yaw),
      forwardZ = -Math.cos(car.yaw)
    car.x += (car.speed * forwardX - car.side * forwardZ) * dt
    car.z += (car.speed * forwardZ + car.side * forwardX) * dt
    car.roll = approach(car.roll, clamp(yawRate * car.speed * 0.0019, -0.045, 0.045), 9, dt)
    car.pitch = approach(car.pitch, clamp(acceleration * 0.0014, -0.041, 0.021), 6, dt)
    car.y = approach(car.y, elevation(car.x, car.z), 21, dt)
    car.wheel -= (car.speed * dt) / 0.355
    const impact = resolve(car, this.world, [...this.parked, ...this.traffic], true)
    if (impact > 2.8 && this.time - this.impactTime > 0.42) {
      this.impactTime = this.time
      this.shake = Math.min(0.23, impact * 0.009)
      this.audio.play('crash')
      if (this.trip.task?.cargo && this.trip.step > 0) {
        this.trip.integrity = Math.max(10, this.trip.integrity - Math.round(impact * 1.6))
        this.notify((this.lang === 'zh' ? '货物完好度 ' : 'Cargo integrity ') + this.trip.integrity + '%')
      }
    }
    if (this.drift > 0.3 && !sand && speed > 4 && car.y < 0.035) {
      if (!this.trackLast || distance(this.trackLast, car) > 0.54) {
        this.tracks.push({ x: car.x, z: car.z, yaw: car.yaw, time: this.time })
        this.trackLast = this.tracks.at(-1)
      }
    } else this.trackLast = null
  }

  walk(dt, forward, right, running) {
    const actor = this.actor
    const factor = Math.min(1, Math.hypot(forward, right))
    const target = this.cameraYaw + Math.atan2(right, forward)
    if (factor) actor.yaw = rotate(actor.yaw, target, 15, dt)
    actor.speed = approach(actor.speed, (running ? 6.7 : 2.65) * factor, actor.air ? 2 : 13, dt)
    actor.x += Math.sin(actor.yaw) * actor.speed * dt
    actor.z -= Math.cos(actor.yaw) * actor.speed * dt
    actor.phase = (actor.phase + dt * actor.speed * (actor.speed > 3.6 ? 2.06 : 3.47)) % TAU
    actor.vertical -= 13.6 * dt
    actor.y += actor.vertical * dt
    resolve(actor, this.world, [this.car, ...this.parked, ...this.traffic], false)
    const ground = elevation(actor.x, actor.z)
    if (actor.y <= ground) {
      actor.y = ground
      actor.vertical = 0
      actor.air = false
    }
  }

  update(dt) {
    const down = (key) => this.controls.has(key)
    const forward = Number(down('KeyW') || down('ArrowUp')) - Number(down('KeyS') || down('ArrowDown'))
    const steer = Number(down('KeyD') || down('ArrowRight')) - Number(down('KeyA') || down('ArrowLeft'))
    if (forward || steer) this.moved = true
    this.time += dt
    if (this.moved) this.hour = (this.hour + dt / 300) % 24
    this.green = this.time % 26 < 14
    this.lookTime -= dt
    this.shake *= Math.exp(-dt * 6)
    if (down('KeyQ') || down('KeyE')) this.look((Number(down('KeyE')) - Number(down('KeyQ'))) * dt * 355, 0)
    if (this.inCar) {
      this.drive(dt, forward, steer, down('Space'))
      if (Math.abs(this.car.speed) > 0.4 && this.lookTime <= 0) {
        this.cameraYaw = rotate(this.cameraYaw, this.car.yaw, 5.4, dt)
        this.cameraTilt = approach(this.cameraTilt, 0, 3.5, dt)
      }
    } else this.walk(dt, forward, steer, down('ShiftLeft') || down('ShiftRight'))
    this.trip.update(this, dt)
    while (this.tracks.length > 68 || this.tracks[0]?.time < this.time - 10) this.tracks.shift()
    const distance = this.inCar ? [6.3, 9.5, 0][this.cameraMode] : this.cameraMode ? 0 : 4.35
    this.cameraDistance = approach(this.cameraDistance, distance, 7, dt)
    this.cameraY = approach(this.cameraY, this.player.y * (this.actor.air && !this.inCar ? 0.65 : 1), 13, dt)
  }

  tick(delta) {
    if (!this.paused) {
      moveTraffic(this, delta)
      const steps = Math.max(1, Math.ceil(delta * 90))
      for (let step = 0; step < steps; step++) this.update(delta / steps)
    }
    this.audio.update({
      speed: Math.abs(this.car.speed),
      throttle: this.throttle,
      drift: this.drift,
      inCar: this.inCar,
      nearSea: clamp((this.player.x + 16) / 64, 0, 1),
      walking: this.inCar || this.actor.air ? 0 : this.actor.speed / 6.7,
      paused: this.paused,
    })
  }

  view(aspect) {
    const player = this.player
    const lookingBack = this.controls.has('KeyX')
    const yaw = this.cameraYaw + (lookingBack ? Math.PI : 0)
    const speed = this.inCar ? Math.abs(player.speed) : 0
    const cockpit = this.inCar ? this.cameraMode === 2 : this.cameraMode === 1
    const far = this.inCar && this.cameraMode === 1
    const portrait = clamp(1.3 / aspect - 1, 0, 1.55)
    const distance = cockpit ? 0 : this.cameraDistance + (this.inCar ? 2.24 : 1.15) * portrait
    const height = cockpit ? (this.inCar ? 1.47 : 1.665) : this.inCar ? (far ? 3.75 : 2.08) : 1.93
    const basePitch = cockpit ? 0.066 : this.inCar ? (far ? 0.21 : 0.087) : 0.122
    const tilt = this.cameraTilt + (this.inCar && !cockpit ? 0.0013 * speed : 0)
    const shake = this.shake * Math.sin(this.time * 91)
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw)
    const raised = height + distance * Math.sin(tilt) + shake + portrait * 0.46
    const follow = distance * Math.cos(tilt)
    let position = [player.x - dx * follow, this.cameraY + raised, player.z - dz * follow]
    if (cockpit) position = [player.x, player.y + height, player.z]
    else {
      const origin = [player.x, player.y + 1.26, player.z]
      for (let step = 0.22; step <= 1.02; step += 0.033) {
        const sample = origin.map((value, index) => value + (position[index] - value) * step)
        if (
          this.world
            .near(sample[0], sample[2])
            .some(
              (box) =>
                box.height + 0.28 > sample[1] &&
                box.width + box.depth > 2 &&
                overlap(sample[0], sample[2], box, 0.24),
            )
        ) {
          position = origin.map((value, index) => value + (position[index] - value) * (step - 0.052))
          break
        }
      }
    }
    const fov = (cockpit ? 1.1 : 0.957) + Math.min(0.178, speed * 0.0046) + portrait * 0.16
    return camera(
      position,
      unit([dx, -Math.tan(basePitch + tilt) + shake * 0.07, -Math.cos(yaw)]),
      fov,
      aspect,
    )
  }
}
