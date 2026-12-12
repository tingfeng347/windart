import { approach, clamp, randomSource, TAU } from './geometry.js'
import { elevation, xs, zs } from './city.js'

const trafficColors = ['#f6e6cb','#237974','#ffc139','#657982','#e44132','#e8f7ef','#263946','#7fccc7','#c15539','#4c5961']
export const vehicleNames = ['Corsa GT', 'Aster S', 'Sierra X']

export function vehicle(x,z,yaw,color,variant) {
  return {x,y:elevation(x,z),z,yaw,color,variant,speed:0,side:0,steer:0,roll:0,pitch:0,brake:0,wheel:0}
}

function loop(left, right, north, south, reverse, lane) {
  const width = reverse ? -lane : lane
  const corners = [[right+width,north-width],[left-width,north-width],[left-width,south+width],[right+width,south+width]]
  if (reverse) corners.reverse()
  const segments = []
  let length = 0
  let last
  const add = point => {
    if (last) {
      const [x,z] = last
      const dx = point[0]-x, dz = point[1]-z, span = Math.hypot(dx,dz)
      segments.push({x,z,span,offset:length,dx:dx/span,dz:dz/span,yaw:Math.atan2(dx,-dz)})
      length += span
    }
    last = point
  }
  for (let index = 0; index <= 4; index++) {
    const before = corners[(index+3)%4], corner = corners[index%4], after = corners[(index+1)%4]
    const entry = corner.map((value,axis) => Math.sign(before[axis]-value)*9)
    const exit = corner.map((value,axis) => Math.sign(after[axis]-value)*9)
    for (let step = 0; step <= (index === 4 ? 0 : 14); step++) {
      const progress = step/14
      add(corner.map((value,axis) => value + entry[axis]*(1-progress)**2 + exit[axis]*progress**2))
    }
  }
  return {segments,length}
}

function locate(car) {
  const {segments,length} = car.route
  car.offset %= length
  if (car.offset < segments[car.segment].offset) car.segment = 0
  while (car.segment+1 < segments.length && segments[car.segment+1].offset <= car.offset) car.segment++
  const part = segments[car.segment]
  car.x = part.x + part.dx * (car.offset-part.offset)
  car.z = part.z + part.dz * (car.offset-part.offset)
  car.yaw = part.yaw
}

export function population() {
  const random = randomSource(2136)
  const traffic = [], parked = [], walkers = []
  const routes = [
    [-120,0,-310,350,false,6.4],[-228,0,-420,460,true,2.12],[-438,0,-200,240,false,2.16],
    [-332,0,-90,130,true,6.3],[-438,-120,-310,350,true,2.04],[-332,-228,-420,460,false,2.14],
    [-438,-120,-200,20,false,5.41],[-332,-120,130,460,true,5.44],[-438,-228,-90,350,true,5.23]
  ]
  let serial = 0
  for (const routeSpec of routes) {
    const route = loop(...routeSpec)
    const count = Math.ceil(route.length/139)
    const phase = random()
    for (let slot = 0; slot < count; slot++) {
      const car = vehicle(0,0,0,trafficColors[serial % trafficColors.length],serial%3)
      Object.assign(car, {route,offset:route.length*(slot+phase)/count, segment:0, cruise:8.4+random()*5.3,speed:8,wait:0})
      serial++
      locate(car)
      if (Math.hypot(car.x-2.6,car.z-89) > 26 && !traffic.some(other => Math.hypot(car.x-other.x,car.z-other.z)<6)) traffic.push(car)
    }
  }
  for (const start of zs.slice(0,-1)) {
    for (const [side,offset] of [[-1,23],[-1,45],[1,31],[1,74]]) {
      const color = trafficColors[Math.floor(random()*trafficColors.length)]
      parked.push(vehicle(side*9.71,start+offset,side>0 ? 0 : Math.PI,color,Math.floor(random()*3)))
    }
    for (const road of xs) {
      const paths = road === 0 ? [-14.1,-13.8,16.6,17.3,18.6,19.4,27.6,54.7,59.8] : [-11.2,11.25,11.7]
      for (const offset of paths) {
        const x = road+offset, z = start+12+random()*86
        const direction = random() < .5 ? -1 : 1
        const walking = random() < .87
        walkers.push({x,y:elevation(x,z),z,style:1+Math.floor(random()*6),yaw:walking ? direction>0 ? Math.PI : 0 : random()*TAU,
          direction,phase:random()*TAU,speed:walking ? 1.02+random()*.55 : 0, north:start+10,south:start+100})
      }
    }
  }
  return {traffic,parked,walkers}
}

function signalDistance(car, green) {
  const vertical = Math.abs(Math.cos(car.yaw)) > .98
  if (vertical === green) return Infinity
  if (!vertical && Math.abs(Math.sin(car.yaw)) < .98) return Infinity
  const direction = Math.sign(vertical ? -Math.cos(car.yaw) : Math.sin(car.yaw))
  let distance = Infinity
  for (const crossing of vertical ? zs : xs) {
    const ahead = direction*(crossing-(vertical ? car.z : car.x))
    const stop = crossing === 0 ? 18 : 15
    if (ahead > stop-.4 && ahead < stop+30) distance = Math.min(distance,ahead-stop)
  }
  return distance
}

export function moveTraffic(state,dt) {
  const {traffic,green,player,parked,car:current} = state
  const neighbors = [...traffic, ...parked, current]
  for (const car of traffic) {
    const dirX = Math.sin(car.yaw), dirZ = -Math.cos(car.yaw)
    let distance = signalDistance(car, green)
    let maxSpeed = car.route.segments[car.segment].span < 4 ? 6.5 : car.cruise
    for (const other of neighbors) {
      if (other === car) continue
      const dx = other.x-car.x, dz = other.z-car.z
      if (Math.abs(dx)>22 || Math.abs(dz)>22) continue
      const ahead = dx*dirX+dz*dirZ
      if (ahead > 0 && Math.abs(dx*dirZ-dz*dirX)<2.08) {
        if (other === current) maxSpeed = Math.min(maxSpeed, Math.max(0,ahead-5)*.92)
        else distance = Math.min(distance,ahead-5.8)
      }
    }
    const nearPlayer = Math.hypot(car.x-player.x, car.z-player.z) < 7
    if (!state.inCar && nearPlayer) maxSpeed = 0
    car.wait = car.speed < .25 ? car.wait + dt : 0
    if (distance < 25 && car.wait < 15) maxSpeed = Math.min(maxSpeed, Math.max(0,distance)*.84)
    if (car.wait > 15 && nearPlayer) maxSpeed = 0
    car.brake = Number(car.speed > maxSpeed + .4 || maxSpeed < .4)
    car.speed = clamp(maxSpeed,car.speed-8*dt,car.speed+2.5*dt)
    car.offset += car.speed*dt
    car.wheel -= car.speed*dt/.355
    locate(car)
  }
  for (const person of state.walkers) {
    if (!person.speed) continue
    const avoidance = Math.hypot(person.x-player.x,person.z-player.z)<3 ? 2.15 : 1
    const step = dt*person.speed*avoidance
    person.z += person.direction*step
    person.phase = (person.phase+step*4.2)%TAU
    if (person.z < person.north || person.z > person.south) {
      person.z = clamp(person.z,person.north,person.south)
      person.direction *= -1
    }
    person.yaw = approach(person.yaw,person.direction>0 ? Math.PI : 0,9,dt)
  }
}
