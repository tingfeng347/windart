import { buildCar, buildWheel, wheelPositions } from './vehicles.js'
import { buildPerson } from './people.js'
import { transform, multiply, TAU } from './geometry.js'

function waypoint(geometry, foot) {
  const radius = foot ? 1.5 : 4.6
  for (let index = 0; index < 72; index++) {
    const vertex = (step,rise) => [radius*Math.cos(step/72*TAU),rise,radius*Math.sin(step/72*TAU)]
    geometry.quad(vertex(index,0),vertex(index+1,0),vertex(index+1,.18),vertex(index,.18),'#ffcd3f',26)
    if (index%3) continue
    geometry.quad(vertex(index,.35),vertex(index+1,.35),vertex(index+1,.39),vertex(index,.39),'#fff2be',26)
  }
}

function arrow(geometry) {
  for (const side of [-1,1]) {
    geometry.quad([0,0,0],[.94*side,.58,0],[.94*side,.89,0],[0,.32,0],'#ffcc34',26)
    geometry.quad([0,.38,0],[.94*side,.96,0],[.94*side,1.05,0],[0,.47,0],'#fff7cf',26)
  }
}

function medallion(geometry) {
  geometry.tube([0,0,-.048],[0,0,.048],.405,.405,'#ffb327',26,36)
  for (const side of [-1,1]) {
    const surface = side*.06
    geometry.tube([0,0,side*.048],[0,0,surface],.347,.347,'#b8620c',3,36)
    const tips = Array.from({length:10},(_,index) => {
      const length = index%2 ? .14 : .306
      return [length*Math.sin(index*TAU/10),length*Math.cos(index*TAU/10),surface*1.04]
    })
    tips.forEach((tip,index) => geometry.tri(tip,tips[(index+1)%10],[0,0,surface*1.5],index%2 ? '#fff5af' : '#ffd45f',26))
  }
}

function gull(geometry,pose) {
  const lift = Math.sin(pose)*.255
  for (const side of [-1,1]) {
    const joint = [.31*side,.143+lift*.51,.04]
    geometry.tri([0,0,-.09],[0,0,.09],joint,'#fff9ef')
    geometry.tri([0,0,-.09],[.31*side,.165+lift*.51,-.08],joint,'#fff9ef')
    geometry.tri([.31*side,.165+lift*.51,-.08],joint,[.73*side,lift,.11],'#dedfdf')
    geometry.tri([.58*side,lift+.054,.04],[.73*side,lift,.11],[.9*side,lift-.05,.17],'#53545c')
  }
  geometry.tube([0,0,-.21],[0,0,.18],.047,.051,'#eeeee9',0,5)
}

function groundSpot(geometry,width,depth,material) {
  geometry.quad([-width,0,-depth],[width,0,-depth],[width,0,depth],[-width,0,depth],'#100d11',material)
}

export class Actors {
  constructor(renderer) {
    this.renderer = renderer
    this.cache = new Map()
    this.wheels = [0,1,2].map(wheelPositions)
    this.highWheel = renderer.mesh(geometry => buildWheel(geometry,true))
    this.lowWheel = renderer.mesh(geometry => buildWheel(geometry,false))
    this.arrow = renderer.mesh(arrow)
    this.medallion = renderer.mesh(medallion)
    this.marker = renderer.mesh(geometry => waypoint(geometry,false))
    this.treasure = renderer.mesh(geometry => waypoint(geometry,true))
    this.skid = renderer.mesh(geometry => {
      for (const edge of [-.86,.86]) {
        geometry.quad([edge-.135,0,-.54],[edge+.135,0,-.54],[edge+.135,0,.54],[edge-.135,0,.54],'#201c20',28)
      }
    })
    this.shadow = renderer.mesh(geometry => groundSpot(geometry,1.52,2.9,27))
    this.footShadow = renderer.mesh(geometry => groundSpot(geometry,.49,.42,27))
  }

  model(key,generate) {
    if (!this.cache.has(key)) this.cache.set(key,this.renderer.mesh(generate))
    return this.cache.get(key)
  }

  vehicle(car, main, distance) {
    const {variant,color,yaw,x,y,z} = car
    const detail = main || distance < 12
    const body = this.model(`car${variant}${color}${detail}`,geometry => buildCar(geometry,color,variant,detail))
    const matrix = transform(x,y+.014,z,yaw,car.pitch,car.roll)
    this.renderer.submit(body,matrix,car.brake)
    const chassis = transform(x,y+.014,z,yaw)
    for (const [dx,dy,dz] of this.wheels[variant]) {
      const relative = transform(dx,dy,dz,dz < 0 ? car.steer*.355 : 0,car.wheel)
      this.renderer.submit(detail ? this.highWheel : this.lowWheel,multiply(chassis,relative))
    }
    if (!main && distance < 68) this.renderer.submit(this.shadow,transform(x,y+.028,z,yaw),0,false)
  }

  person(actor, style, hero) {
    const pace = actor.speed < .14 ? 0 : actor.speed < 3.6 ? 1 : 2
    const count = hero ? 24 : 10
    const phase = actor.air || !pace ? 0 : Math.floor(actor.phase/TAU*count)
    const body = this.model(`person/${style}/${phase}/${pace}/${!!actor.air}`,geometry => buildPerson(geometry,style,phase*TAU/count,pace,actor.air))
    this.renderer.submit(body,transform(actor.x,actor.y,actor.z,actor.yaw))
    if (!actor.air) this.renderer.submit(this.footShadow,transform(actor.x,actor.y+.026,actor.z,actor.yaw),0,false)
  }

  draw(state,view) {
    const {renderer} = this
    const {player,car,inCar,time} = state
    const range = renderer.software && renderer.scale<.8 ? .7 : 1
    const near = object => Math.hypot(player.x-object.x,player.z-object.z)
    if (!(inCar && state.cameraMode === 2) && near(car) < 206) this.vehicle(car,true,near(car))
    for (const list of [state.traffic,state.parked]) {
      for (const other of list) {
        const distance = near(other)
        if (distance < 148*range) this.vehicle(other,false,distance)
      }
    }
    if (!inCar && state.cameraMode !== 1) this.person(state.actor,0,true)
    for (const person of state.walkers) {
      if (near(person)<76*range) this.person(person,person.style,false)
    }
    for (let index = 0; index < 12; index++) {
      const angle = time*.142+index*1.72
      const z = -204 + (index%4)*111 + Math.cos(angle)*24
      const x = 36 + Math.sin(angle)*29
      if (Math.hypot(x-player.x,z-player.z)>175) continue
      const flap = Math.floor(time*9+index*2.41)%10
      const bird = this.model('bird'+flap,geometry => gull(geometry,flap*.628))
      renderer.submit(bird,transform(x,10+index*.75+Math.sin(angle*2)*2,z,Math.PI/2-angle,0,.27),0,false)
    }
    for (const track of state.tracks) renderer.submit(this.skid,transform(track.x,.024,track.z,track.yaw),0,false)
    const target = state.trip.target
    if (state.hud && target && near(target)<110) {
      const {x,y,z,foot} = target
      renderer.submit(foot ? this.treasure : this.marker,transform(x,y+.034,z),0,false)
      if (foot) renderer.submit(this.medallion,transform(x,y+1.12+Math.sin(time*3)*.13,z,time*2.05),0,false)
      else renderer.submit(this.arrow,transform(x,y+2.1+Math.sin(time*3)*.17,z,Math.atan2(x-view.position[0],view.position[2]-z),0,0,1.4),0,false)
    }
  }
}
