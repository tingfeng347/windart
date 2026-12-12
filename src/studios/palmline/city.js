import { clamp, randomSource } from './geometry.js'

export const streets = ['日落大道', '集市街', '珊瑚大道', '滨港大道', '棕榈大道']
export const avenues = ['北岬路', '比斯坎街', '海洋公园路', '远景大道', '索拉纳街', '海湾街', '花园街', '嘉年华街', '南岬路']
export const xs = [-438, -332, -228, -120, 0]
export const zs = [-420, -310, -200, -90, 20, 130, 240, 350, 460]
const nearest = (list, value) => list.reduce((best, item) => Math.abs(item - value) < Math.abs(best - value) ? item : best)
export const streetX = x => nearest(xs, x)
export const streetZ = z => nearest(zs, z)
export const roadRadius = center => center === 0 ? 11 : 8

export function locationName({x,z}) {
  if (x > 26) return '白金沙滩'
  const ax = streetX(x), az = streetZ(z)
  return Math.abs(ax - x) <= Math.abs(az - z) || x > 11 ? streets[xs.indexOf(ax)] : avenues[zs.indexOf(az)]
}

export function elevation(x, z) {
  if (x > 26) return .08 - clamp((x - 55) / 13, 0, 1) * .41
  if (x > 11 || x < -446 || z < -428 || z > 468) return .16
  const center = streetX(x)
  return Math.abs(x - center) < roadRadius(center) || Math.abs(z - streetZ(z)) < 8 ? 0 : .16
}

export function makeWorld() {
  const solids = [], cells = new Map()
  const cell = number => Math.floor(number / 16)
  function solid(x, z, width, depth, height) {
    const box = {x,z,width,depth,height, left:x-width/2,right:x+width/2,north:z-depth/2,south:z+depth/2}
    solids.push(box)
    for (let col = cell(box.left-4); col <= cell(box.right+4); col++) {
      for (let row = cell(box.north-4); row <= cell(box.south+4); row++) {
        const key = col * 1000 + row
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(box)
      }
    }
  }
  const near = (x,z) => cells.get(cell(x)*1000+cell(z)) || []
  return {xs,zs,solid,solids,near,random:randomSource(6182)}
}

function flat(geo, x, z, width, depth, height, color, material) {
  const left = x-width/2, right = x+width/2, top = z-depth/2, bottom = z+depth/2
  geo.quad([left,height,bottom],[right,height,bottom],[right,height,top],[left,height,top],color,material)
}

const white = '#f5efda', yellow = '#ffc02a'
function roadSection(geo, northbound, center, start, end, radius, coast) {
  const middle = (start+end)/2, length = end-start
  const point = (side, along, height = .012) => northbound ? [center+side,height,along] : [along,height,center-side]
  function line(side, along, width, depth, color = white, height = .012) {
    const [x,,z] = point(side, along)
    flat(geo,x,z,northbound ? width : depth,northbound ? depth : width,height,color,24)
  }
  const [x,,z] = point(0,middle)
  geo.group(x,z,290)
  for (const sign of [-1,1]) {
    line(sign*.16,middle,.125,length,yellow)
    line(sign*(radius - (coast ? 2.45 : 1.05)),middle,.129,length)
    if (coast) {
      for (let dash = start+7; dash < end-5; dash += 9.5) line(sign*4.3,dash,.145,3.35)
      for (let bay = start+11; bay < end-7; bay += 7.25) {
        line(sign*9.16,bay,1.08,.096)
        line(sign*10.7,bay,.57,.096)
      }
    } else {
      for (let dash = start+7; dash < end-6; dash += 9.5) line(sign*3.6,dash,.125,3.15)
    }
    for (let dash = start+5; dash < end-2; dash += 6) {
      const [px,,pz] = point(sign*.27,dash)
      geo.box(px,.022,pz,.085,.044,.11,'#ffbe36',3)
    }
    const edge = sign > 0 ? start : end
    line(sign*(radius/2-.12),edge+sign*4.9,radius-.38,.4)
    for (let stripe = -radius+1; stripe < radius-.65; stripe += 1.16) line(stripe,edge+sign*2.26,.53,2.72)
    if (coast || center === -120 || center === 20) {
      const base = edge + sign * 14, pos = (coast ? 2.18 : 1.84) * sign
      line(pos,base,.22,3.6)
      geo.tri(point(pos-.77,base-sign*1.12),point(pos+.77,base-sign*1.12),point(pos,base-sign*3.05),white,24)
    }
    for (const along of [start+7,end-7]) {
      const side = sign * (radius-.33)
      line(side,along,.56,.97,'#343736')
      for (let slot = -4; slot <= 4; slot++) line(side,along+slot*.10,.57,.034,'#83827b',.019)
    }
  }
  const [mx,,mz] = point(-1.48,middle+4)
  geo.tube([mx,.001,mz],[mx,.013,mz],.38,.38,'#3d4143',3,20)
  geo.tube([mx,.013,mz],[mx,.018,mz],.33,.33,'#54504b',0,20)
  for (let slot = -2; slot <= 2; slot++) line(-1.48,middle+4+slot*.082,.4,.031,'#313334',.023)
}

function sidewalk(geo, west, east, north, south) {
  const x = (east+west)/2, z = (north+south)/2
  const width = east-west, depth = south-north
  geo.box(x,.065,z,width,.19,depth,'#d8c9b6',21)
  for (const edge of [west,east]) geo.box(edge,.085,z,.28,.194,depth,'#e8deca')
  for (const edge of [north,south]) geo.box(x,.085,edge,width,.194,.28,'#e8deca')
  if (west < -446 || east > 11 || north < -428 || south > 468) return
  for (const edge of [west+.62,east-.62]) {
    for (const end of [north+2.35,south-2.35]) flat(geo,edge,end,.8,2.25,.17,'#e2a646',21)
  }
}

export function buildStreets(geo,world) {
  flat(geo,-218,20,458,898,0,'#ffffff',20)
  flat(geo,-470,20,300,1400,-.16,'#b9ae8e',21)
  flat(geo,-210,-540,500,226,.01,'#d9b88c',21)
  flat(geo,-210,580,500,226,.01,'#d9b88c',21)
  sidewalk(geo,11,26,-690,720)
  sidewalk(geo,-466,-446,-450,485)
  sidewalk(geo,-446,11,-451,-428)
  sidewalk(geo,-446,11,468,485)
  for (const edge of [15.3,20.7,25.65]) flat(geo,edge,18,.26,1130,.174,'#c78769',21)
  flat(geo,40.5,10,29,1390,.08,'#ffe8bf',22)
  geo.quad([55,.08,705],[68,-.33,705],[68,-.33,-685],[55,.08,-685],'#ffe8bf',22)
  flat(geo,633,0,1130,2200,-.33,'#49bdbc',23)
  for (let col = 0; col < xs.length; col++) {
    const road = xs[col]
    for (let row = 0; row < zs.length; row++) {
      const avenue = zs[row]
      if (col > 0 && row > 0) sidewalk(geo,xs[col-1]+8,road-roadRadius(road),zs[row-1]+8,avenue-8)
      if (row > 0) roadSection(geo,true,road,zs[row-1]+8,avenue-8,roadRadius(road),road === 0)
      if (col > 0) roadSection(geo,false,avenue,xs[col-1]+8,road-roadRadius(road),8,false)
    }
  }
  geo.group(0,0,Infinity)
  for (const edge of [-431,471]) {
    geo.box(-210,.72,edge,470,1.24,.58,'#dfc2a0')
    geo.box(-210,1.38,edge,470,.14,.69,'#f6e1c1')
    world.solid(-210,edge,470,.6,1.46)
  }
  geo.box(-449,1.23,20,.7,2.4,900,'#cfbb9d')
  world.solid(-449,20,.7,900,2.44)
}
