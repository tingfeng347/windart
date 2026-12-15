import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three'
import { makeCanvas } from './common.js'
import { random } from './math.js'
import { agreement, facets, sculpture, silhouette, exhibits } from './silhouette.js'
import { disposeShapes, graphics } from './art-surface.js'

export function inkDrawing(c, ink) {
  c.lineWidth = 14
  c.lineCap = c.lineJoin = 'round'
  for (const line of ink) {
    c.beginPath()
    c.moveTo(...line.slice(0, 2))
    c.lineTo(line[0] + 0.01, line[1])
    for (let j = 2; j < line.length; j += 2) c.lineTo(line[j], line[j + 1])
    c.stroke()
  }
}
function cutout(item, ink) {
  const c = makeCanvas(256).getContext('2d', { willReadFrequently: true })
  if (item < exhibits.length) c.fill(new Path2D(exhibits[item].path), 'evenodd')
  else if (Array.isArray(ink)) inkDrawing(c, ink)
  else {
    c.font = 'bold 212px "Songti SC", "Noto Serif CJK SC", serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(ink, 128, 141, 226)
  }
  const bytes = c.getImageData(0, 0, 256, 256).data
  return facets(
    bytes.filter((_, i) => i % 4 === 3),
    256,
    (item + 11) * 107,
  )
}
const maskSpan = 5.6
function castMask(c, shapes) {
  const size = c.canvas.width
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, size, size)
  c.setTransform(size / maskSpan, 0, 0, -size / maskSpan, size / 2, size / 2)
  c.fillStyle = '#fff'
  c.beginPath()
  for (const shape of shapes) {
    c.moveTo(...shape[0])
    for (let j = 1; j < shape.length; j++) c.lineTo(...shape[j])
    c.closePath()
  }
  c.fill()
}

function solid(pieces) {
  const positions = [],
    tones = [],
    wires = []
  for (const { rings, tone } of pieces) {
    function triangle(a, b, c) {
      positions.push(...a, ...b, ...c)
      tones.push(tone, tone, tone)
    }
    for (const j of [0, 3]) {
      const face = rings[j]
      for (let i = 2; i < face.length; i++) triangle(face[0], face[i - 1], face[i])
    }
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1],
        b = rings[j]
      for (let i = 0; i < a.length; i++) {
        const k = (i + 1) % a.length
        triangle(a[i], a[k], b[k])
        triangle(b[k], b[i], a[i])
      }
    }
    if (tone > 0.8) {
      const p = rings[1].reduce((a, b) => (b[1] > a[1] ? b : a))
      wires.push(...p, ...p)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('tone', new Float32BufferAttribute(tones, 1))
  geo.computeVertexNormals()
  const wire = new BufferGeometry()
  wire.setAttribute('position', new Float32BufferAttribute(wires, 3))
  return { geo, wire }
}
const noise = `
float hash(vec2 p){
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float value(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
`

function mineral(finish) {
  return new ShaderMaterial({
    uniforms: { finish },
    side: DoubleSide,
    vertexShader: `
      varying vec3 N,P;
      varying float t;
      attribute float tone;
      void main(){
        N=normalMatrix*normal;
        t=tone; P=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 N,P;
      varying float t;
      uniform int finish;
      ${noise}
      float strip(float v,float width){return 1.-smoothstep(0.,width,abs(v));}
      void main(){
        vec3 n=normalize(N);
        if(n.z<0.)n=-n;
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        vec3 L=normalize(vec3(.78,.57,.48));
        float grain=value(P.xy*vec2(21.,970.)+t*66.);
        float edge=pow(1.-n.z,3.);
        float diffuse=max(0.,dot(n,L));
        float lamp=strip(r.y-.37+.29*r.x,.39)+.52*strip(r.y+.56,.22)+.68*strip(r.x-.63,.18);
        float spec=pow(max(0.,dot(r,L)),15.)+.24*pow(1.-abs(r.z),4.);
        vec3 col;
        if(finish==0){
          vec3 brass=mix(vec3(.76,.41,.13),vec3(1.,.83,.45),t);
          float room=.26+.20*r.y+.37*diffuse+.09*sin(r.x*6.+r.y*2.);
          col=brass*(room+.82*lamp+.12*grain)+vec3(1.,.94,.71)*(spec+.44*edge+.21*lamp);
        }else if(finish==1){
          float streak=value(vec2(P.x*36.+sin(4.*P.y+t*7.),P.y*4.));
          float lines=value(vec2(P.x*310.+streak*5.,P.y*11.));
          vec3 base=mix(vec3(.12,.055,.034),vec3(.66,.32,.137),.24*t+.52*streak+.24*lines);
          col=base*(.51+diffuse)+.18*spec+.13*lamp+.15*edge;
        }else{
          float light=value(P.xy*7.+r.xy);
          vec3 base=mix(vec3(.055,.32,.37),vec3(.68,.86,.76),.7*t+.36*light);
          col=base*(.63+.42*diffuse+.32*lamp)+vec3(.78,1.,1.)*(edge*.53+spec*.62+.12*grain);
        }
        float ao=clamp(.9+.19*P.z+.1*P.y,.53,1.);
        gl_FragColor=vec4(col*ao+.026*(hash(gl_FragCoord.xy)-.5),1.);
      }`,
  })
}

function roomMaterial(uniforms) {
  return new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 uv0;void main(){uv0=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 uv0;
      uniform vec2 frame, wall, plinth, ray;
      uniform sampler2D umbraMap;
      uniform float floorY, dark, upright, glass;
      ${noise}
      float ramp(float a,float b,float v){return smoothstep(a,b,v);}
      float glow(vec2 p){return exp(-dot(p,p));}
      void main(){
        vec2 p=uv0*frame*.5;
        float floorDist=floorY-p.y;
        float isFloor=ramp(-.008,.002,floorDist);
        vec2 f=p;
        f.y+=max(0.,floorDist)*3.8;
        float plaster=value(f*2.2)*.032+value(f*16.)*.021+value(f*135.)*.041;
        float fleck=(hash(gl_FragCoord.xy)-.5)*.065;
        // Warm, high window light breaks into long diagonal bands across limewash.
        float d=p.x-p.y*.69-max(0.,floorDist)*1.35;
        float daylight=ramp(-2.6,-2.4,d)*(1.-ramp(1.96,2.14,d));
        daylight+=.95*ramp(2.25,2.45,d)*(1.-ramp(4.3,4.7,d));
        float light=glow((p-wall)*vec2(.48,.51));
        float occlusion=.074*exp(-abs(floorDist)*10.);
        vec3 base=mix(vec3(.725,.692,.637),vec3(.175,.183,.196),dark);
        base+=vec3(.12,.101,.062)*daylight*(1.-dark*.66);
        base+=vec3(1.,.94,.79)*(light*(.23+.39*dark));
        base-=.082*dot(uv0,uv0)+occlusion;
        base+=plaster-.035+fleck;
        vec2 hit=p;
        if(floorDist>0. && upright<.5) hit=vec2(p.x,floorY)-ray*floorDist;
        vec2 q=(hit-wall)/vec2(5.6,5.6*.9838)+.5;
        float shade=0.;
        if(max(abs(q.x-.5),abs(q.y-.5))<.496){
          for (int i=0;i<13;++i) {
            float a=float(i)*2.4;
            vec2 o=vec2(cos(a),sin(a))*.00069*sqrt(float(i));
            shade+=texture2D(umbraMap,q+o,1.05).a/13.;
          }
        }
        vec3 shadow=mix(vec3(.13,.101,.075),vec3(.045,.049,.06),dark);
        shadow=mix(shadow,vec3(.1,.38,.39),glass*.88);
        vec2 g=p-plinth;
        float ao=glow(g*vec2(.96,5.6))+.45*glow((g+vec2(.76,.032))*vec2(.83,4.7));
        vec3 ground=mix(vec3(.61,.573,.52),vec3(.18,.173,.168),dark);
        ground+=plaster+fleck+.13*daylight+.085*light-.14*floorDist;
        ground-=occlusion+.32*ao+.039*abs(p.x);
        base=mix(base,ground,isFloor*(1.-upright));
        gl_FragColor=vec4(mix(base,shadow+fleck+.022*light,shade*(.89-.13*glass)),1.);
      }`,
  })
}
function stand() {
  const group = new Group()
  for (const [r, h, y, color] of [
    [1.02, 0.052, 0.026, 0x433429],
    [0.98, 0.225, 0.163, 0xc7ba9e],
    [0.985, 0.018, 0.284, 0x77583a],
    [1.03, 0.055, 0.32, 0xe0d6bd],
  ]) {
    const material = new ShaderMaterial({
      uniforms: { base: { value: [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255] } },
      vertexShader: `varying vec3 N;void main(){N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 N;uniform vec3 base;${noise}
        void main(){gl_FragColor=vec4(base*(.71+.35*N.y-.25*N.x+.03*N.z)+.042*hash(gl_FragCoord.xy),1.);}`,
    })
    const mesh = new Mesh(new CylinderGeometry(r, r, h, 96), material)
    mesh.position.y = y
    group.add(mesh)
  }
  return group
}

function motes() {
  const rand = random(3543)
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      Array.from({ length: 1050 }, () => rand()),
      3,
    ),
  )
  const cloud = new Points(
    geometry,
    new ShaderMaterial({
      uniforms: { t: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float t;varying float a;
      void main(){a=.18+.16*sin(57.*position.z+t*.55);
        vec3 p=position*vec3(7.,6.,3.)-vec3(3.5,3.,1.5);
        p.xy+=.12*vec2(sin(position.x*65.+t*.36),cos(position.y*47.+t*.4));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=1.+2.5*position.z;
      }`,
      fragmentShader: `varying float a;void main(){gl_FragColor=vec4(1.,.98,.82,a*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`,
    }),
  )
  cloud.frustumCulled = false
  return cloud
}

const lean = 0.18,
  cos = Math.cos(lean),
  sin = Math.sin(lean)
export function exhibition(canvas, state) {
  const renderer = graphics(canvas)
  const cast = makeCanvas(1024).getContext('2d')
  const compare = makeCanvas(160).getContext('2d', { willReadFrequently: true })
  const map = new CanvasTexture(cast.canvas)
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 40)
  camera.position.set(0, 10 * sin, 10 * cos)
  camera.lookAt(0, 0, 0)
  const frame = new Vector2(),
    wall = new Vector2(),
    base = new Vector2()
  const uniform = (value) => ({ value })
  const U = {
    frame: uniform(frame),
    wall: uniform(wall),
    plinth: uniform(base),
    ray: uniform(new Vector2()),
    dark: uniform(0),
    floorY: uniform(0),
    upright: uniform(0),
    glass: uniform(0),
    umbraMap: uniform(map),
  }
  const room = new Mesh(new PlaneGeometry(2, 2), roomMaterial(U))
  room.frustumCulled = false
  room.renderOrder = -1
  const art = new Group(),
    plinth = stand(),
    dust = motes()
  const finish = uniform(0)
  scene.add(room, art, plinth, dust)
  renderer?.compile(scene, camera)
  let upright, pieces, target, shards, light, score
  let lastYaw = NaN,
    lastTilt = NaN
  function select(item, ink) {
    const next = cutout(item, ink)
    if (!next.length) return false
    shards = next
    upright = undefined
    return true
  }
  function layout(vertical) {
    upright = vertical
    U.upright.value = Number(vertical)
    const x = vertical ? 0.18 : 1.55,
      y = vertical ? 1.22 : 0.21
    art.position.set(x, y / cos, 0)
    wall.set(-x, vertical ? -1.22 : 0.29)
    const floor = -1.62
    U.floorY.value = floor * cos + 3 * sin
    plinth.visible = !vertical
    plinth.position.set(x, floor, 0)
    base.set(x, floor * cos)
    light = [(2 * x) / 3, (y - wall.y + 3 * sin) / (3 * cos)]
    U.ray.value.set(light[0] / sin, (light[1] * cos) / sin)
    pieces = sculpture(shards, light)
    disposeShapes(art)
    const { geo, wire } = solid(pieces)
    art.add(
      new Mesh(geo, mineral(finish)),
      new LineSegments(
        wire,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader:
            'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);if(gl_VertexID%2==1)gl_Position.y=1.1;}',
          fragmentShader: 'void main(){gl_FragColor=vec4(.39,.31,.24,.22);}',
        }),
      ),
    )
    castMask(compare, silhouette(pieces, light, 0, 0))
    target = compare.getImageData(0, 0, 160, 160).data
    lastYaw = NaN
  }
  function project() {
    if (lastYaw === state.yaw && lastTilt === state.tilt) return
    lastYaw = state.yaw
    lastTilt = state.tilt
    art.rotation.set(state.tilt, state.yaw, 0, 'YXZ')
    const projected = silhouette(pieces, light, state.yaw, state.tilt)
    castMask(cast, projected)
    map.needsUpdate = true
    castMask(compare, projected)
    score = agreement(target, compare.getImageData(0, 0, 160, 160).data)
  }
  function draw(width, height, time) {
    const ratio = width / height,
      vertical = ratio < 0.94
    if (vertical !== upright) layout(vertical)
    project()
    const span = vertical ? Math.max(6.98, 3.68 / ratio) : Math.max(4.79, 7.25 / ratio)
    frame.set(span * ratio, span)
    if (!renderer) {
      drawFlat(canvas, frame, wall, cast.canvas, pieces, art, state)
      return score
    }
    U.dark.value = +state.dark
    U.glass.value = +(state.finish === 2)
    finish.value = state.finish
    camera.left = -frame.x / 2
    camera.right = frame.x / 2
    camera.top = frame.y / 2
    camera.bottom = -frame.y / 2
    camera.updateProjectionMatrix()
    dust.material.uniforms.t.value = time
    renderer.render(scene, camera)
    return score
  }
  return { renderer, select, draw }
}

function drawFlat(canvas, frame, wall, cast, pieces, art, state) {
  const c = canvas.getContext('2d'),
    { width: w, height: h } = canvas
  const k = w / frame.x
  c.setTransform(1, 0, 0, 1, 0, 0)
  const glow = c.createRadialGradient(
    w / 2 + wall.x * k,
    h / 2 - wall.y * k,
    0,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.76,
  )
  glow.addColorStop(0, state.dark ? '#d1b8a0' : '#fff7da')
  glow.addColorStop(1, state.dark ? '#1f2330' : '#ab9984')
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  c.save()
  c.translate(w / 2 + wall.x * k, h / 2 - wall.y * k)
  c.globalAlpha = 0.82
  c.filter = 'brightness(0.15) blur(1px)'
  c.drawImage(cast, (-maskSpan * k) / 2, (-maskSpan * k) / 2, maskSpan * k, maskSpan * k)
  c.restore()
  c.translate(w / 2 + art.position.x * k, h / 2 - art.position.y * k * cos)
  c.scale(k, -k * cos)
  const visual = silhouette(pieces, [0, Math.tan(lean)], state.yaw, state.tilt)
  for (const [i, shape] of visual.entries()) {
    c.beginPath()
    c.moveTo(...shape[0])
    for (const point of shape.slice(1)) c.lineTo(...point)
    c.closePath()
    const t = pieces[i].tone
    c.fillStyle = 'hsl(' + [38, 22, 183][state.finish] + ' 52% ' + (25 + 49 * t) + '%)'
    c.fill()
    c.strokeStyle = '#fff7ce'
    c.lineWidth = 0.005
    c.stroke()
  }
}
