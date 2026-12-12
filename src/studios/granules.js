import {
  AdditiveBlending,
  BufferAttribute,
  Camera,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three'
import { clamp, TAU } from './math.js'
import { makeCanvas } from './common.js'
import { gridSize, develop } from './emulsion.js'
import { graphics, disposeShapes } from './art-surface.js'

function particleShape(mode) {
  const geometry = new InstancedBufferGeometry()
  const p = [],
    normal = [],
    indices = []
  const strip = (i, d) => indices.push(i, i + 1, i + d, i + d, i + 1, i + d + 1)
  if (mode === 1) {
    // The cap is slightly wider than the stem, with a turned edge.
    const sides = 8
    const rings = [
      [0.67, 0, 0],
      [0.67, 0.98, 0],
      [0.96, 0.985, 0.2],
      [0.94, 0.996, 0.45],
      [0.8, 1, 1],
      [0, 1, 1],
    ]
    for (const [j, [r, z, nz]] of rings.entries()) {
      for (let i = 0; i <= sides; i++) {
        const a = (i * TAU) / sides,
          x = Math.cos(a),
          y = Math.sin(a)
        p.push(r * x, r * y, z)
        normal.push(x * (1 - nz), y * (1 - nz), nz)
        if (j && i) strip((j - 1) * (sides + 1) + i - 1, sides + 1)
      }
    }
  } else {
    const segments = mode === 3 ? 6 : 1
    for (let j = 0; j <= segments; j++) {
      for (const y of [-1, 1]) p.push((j * 2) / segments - 1, y, 0)
      if (j) strip(j * 2 - 2, 2)
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(p, 3))
  if (normal.length) geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setIndex(new BufferAttribute(new Uint16Array(indices), 1))
  return geometry
}

const vertexShader = `
attribute vec3 center;
attribute vec4 ink;
uniform float pitch, relief, zoom, brush, wind, clock;
uniform vec2 angles, scale, cursor, texel;
varying vec2 coord, sourceUV;
varying vec4 tint;
varying vec3 n;
varying float seed, nearBrush, blur;
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 x){vec3 p=fract(vec3(x.xyx)*.1031); p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec3 turn(vec3 p){
  p.xz=rotate(-angles.x)*p.xz;
  p.yz=rotate(angles.y)*p.yz;
  return p;
}
void main(){
  coord=position.xy;
  sourceUV=.5+center.xy*texel/pitch;
  tint=ink;
  vec3 rnd=vec3(hash(center.xy+0.18),hash(center.yx+0.24),hash(center.xy+0.84));
  seed=rnd.x;
  float l=sqrt(ink.w);
  float hull=max(0.,.24-dot(center.xy,center.xy));
  float z=(.68*(l-.46)+hull*.52+(.5-rnd.x)*.043)*relief;
  vec3 c=vec3(center.xy,z);
  #if MODE == 0
    c.xy+=(rnd.yz-.5)*pitch*.94;
    c.z+=relief*(seed-.5)*.115;
    c+=pow(seed,13.)*.063*(rnd.zxy-.5);
  #endif
  vec3 eye=turn(c);
  float f=zoom*1.95/(1.95-eye.z);
  vec2 delta=eye.xy*f-cursor;
  float falloff=1.-smoothstep(0.,.125,length(delta));
  nearBrush=falloff*brush;
  float push=wind+nearBrush;
  #if MODE == 1
    float base=-.32*relief-.024;
    c.z=mix(base,max(base+.003,c.z-push*.12),position.z);
    c.xy+=position.xy*pitch*.485;
    eye=turn(c)+vec3(rnd-.5)*.51*wind;
    n=turn(normal);
  #else
    eye.xy+=normalize(delta+vec2(.0001))*.085*nearBrush;
    eye+=vec3(rnd-.5)*(.065*nearBrush+.62*wind);
    eye.xz=rotate(wind*(seed-.5)*2.)*eye.xz;
    #if MODE == 0
      float size=(.55+.65*l)*(1.+.32*seed);
      eye.xy+=position.xy*pitch*size;
      tint.rgb*=.9+.3*rnd.y+.06*sin(clock*1.8+seed*51.);
    #elif MODE == 2
      blur=smoothstep(.075,.44,abs(eye.z-.038));
      eye.xy+=position.xy*pitch*(.39+.135*l+.1*blur);
    #else
      float t=position.x;
      float flutter=sin(clock*1.7+center.x*34.+seed*6.);
      vec2 thread=vec2(t*(2.8+rnd.y*2.4),t*t*(seed-.5)*1.42+
        (1.-t*t)*flutter*.38 + position.y*(.04+.19*sqrt(1.-t*t)));
      vec2 offset=rotate(center.z+.08*flutter+nearBrush)*thread;
      eye+=turn(vec3((offset+(rnd.zy-.5)*.7)*pitch,0.));
    #endif
  #endif
  float perspective=1.95-eye.z;
  gl_Position=vec4(eye.xy*zoom*scale*1.95,-eye.z,perspective);
}
`
const fragmentShader = `
uniform float light;
uniform sampler2D negative;
uniform vec2 texel;
varying vec2 coord, sourceUV;
varying vec4 tint;
varying vec3 n;
varying float seed, nearBrush, blur;
void main(){
  vec3 L=normalize(vec3(cos(light),sin(light),.75));
  float beam=dot(L.xy,sourceUV-.5);
  float r=length(coord);
  vec3 color=tint.rgb;
  #if MODE == 0
    if (r>1.) discard;
    float core=1.-smoothstep(.18,.65,r);
    float haze=exp(-3.4*r*r);
    float shine=pow(seed,18.)*.67;
    color=pow(color,vec3(.82))*(.87+.57*beam+.28*dot(L.xy,coord))+
      (shine+.32*nearBrush)*sqrt(tint.w)*vec3(.9,.94,1.);
    gl_FragColor=vec4(color,core*.95+.27*haze);
  #elif MODE == 1
    vec3 N=normalize(n);
    float diffuse=max(0.,dot(N,L));
    vec3 R=reflect(-L,N);
    float band=.5+.5*cos(atan(N.y,N.x+.00001)*6.+light);
    float spec=pow(max(R.z,0.),13.);
    color=color*(.27+.88*diffuse+.25*N.z)+
      vec3(1.,.94,.84)*(.4*spec+.24*band*(1.-abs(N.z))+.22*nearBrush);
    gl_FragColor=vec4(color,1.);
  #elif MODE == 2
    if (r>=1.) discard;
    vec3 N=vec3(coord,sqrt(max(0.,1.-r*r)));
    float rim=pow(1.-N.z,1.4);
    // Refract a second sample from the neighbouring image cells. The
    // surface normal of each bead changes the image under its curved rim.
    vec3 ray=refract(vec3(0.,0.,-1.),N,.67);
    vec4 through=texture2D(negative,sourceUV+texel*(.5*coord+ray.xy*3.8));
    color=mix(color,through.rgb*through.a,.65);
    float spot=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),52.-blur*42.);
    float caustic=pow(max(0.,dot(N.xy,-L.xy)*1.34),4.);
    float lens=.6+.49*N.z+.46*caustic;
    color=pow(color,vec3(.82))*lens+vec3(.64,.85,1.)*(.42*rim+.16*caustic)+
      vec3(.93,.97,1.)*(spot*.82+.26*nearBrush);
    color=mix(color,tint.rgb*.7+.09,blur*.5);
    gl_FragColor=vec4(color,1.-smoothstep(.95-.33*blur,1.,r));
  #else
    float velvet=(1.-abs(coord.x)*.62)*(1.08-abs(coord.y)*.69);
    float spec=pow(.5+.5*cos(6.*coord.x+light+seed*12.),9.);
    color=pow(color,vec3(.87))*(.81+.44*seed+.49*beam)+(.36*spec+.44*nearBrush)*tint.w;
    gl_FragColor=vec4(color,velvet*.54);
  #endif
}
`
export function granules(canvas) {
  const renderer = graphics(canvas, false)
  const scene = new Scene(),
    camera = new Camera()
  renderer?.setClearColor(0x080a0e)
  const U = { negative: { value: null } }
  for (const name of ['pitch', 'relief', 'zoom', 'brush', 'wind', 'clock', 'light']) U[name] = { value: 0 }
  for (const name of ['angles', 'scale', 'cursor', 'texel']) U[name] = { value: new Vector2() }
  let sample
  function load(image, state) {
    const { mode } = state
    const [w, h] = gridSize(image.width / image.height, state)
    const reader = makeCanvas(w, h).getContext('2d', { willReadFrequently: true })
    reader.imageSmoothingQuality = 'high'
    reader.drawImage(image, 0, 0, w, h)
    const exposed = develop(reader.getImageData(0, 0, w, h))
    if (!exposed.count) return 0
    sample = { ...exposed, w, h }
    if (!renderer) return sample.count
    disposeShapes(scene)
    U.texel.value.set(1 / w, 1 / h)
    U.negative.value?.dispose()
    U.negative.value = null
    if (mode === 2) {
      const tex = new CanvasTexture(reader.canvas)
      tex.minFilter = LinearFilter
      tex.generateMipmaps = false
      U.negative.value = tex
    }
    const geometry = particleShape(mode)
    geometry.setAttribute('center', new InstancedBufferAttribute(sample.centers, 3))
    geometry.setAttribute('ink', new InstancedBufferAttribute(sample.ink, 4))
    geometry.instanceCount = sample.count
    U.pitch.value = sample.pitch
    const additive = mode === 0 || mode === 3
    const material = new ShaderMaterial({
      uniforms: U,
      defines: { MODE: mode },
      side: DoubleSide,
      vertexShader,
      fragmentShader,
      transparent: mode !== 1,
      depthTest: !additive,
      depthWrite: !additive,
    })
    if (additive) material.blending = AdditiveBlending
    material.forceSinglePass = true
    const particles = new Mesh(geometry, material)
    particles.frustumCulled = false
    scene.add(particles)
    return sample.count
  }
  function draw(w, h, time, state, view, print) {
    if (!sample) return
    const span = (Math.min(w / sample.w, h / sample.h) / sample.pitch) * (print ? 0.95 : 0.88)
    const scale = span * view.zoom
    const depth = state.depth * 0.009
    const light = ((100 - state.light) * TAU) / 100 + Math.PI * 1.5
    if (!renderer) {
      paintFlat(canvas, sample, state.mode, view, depth, scale, span, light)
      return
    }
    U.zoom.value = view.zoom
    U.light.value = light
    U.relief.value = depth
    U.angles.value.set(view.yaw, view.tilt)
    U.scale.value.set((2 * span) / w, (2 * span) / h)
    U.cursor.value.set((view.x * w) / span, (view.y * h) / span)
    U.brush.value = print ? 0 : view.brush
    U.wind.value = view.wind
    U.clock.value = time
    renderer.render(scene, camera)
  }
  return { renderer, load, draw }
}

function paintFlat(canvas, { centers, ink, pitch, count }, mode, view, depth, scale, span, light) {
  const c = canvas.getContext('2d')
  const { width: w, height: h } = canvas
  c.fillStyle = '#080a0e'
  c.fillRect(0, 0, w, h)
  const stride = Math.max(1, Math.ceil(count / 42000))
  const radius = pitch * scale * 0.5 * Math.sqrt(stride)
  for (let i = 0; i < count; i += stride) {
    const z = (Math.sqrt(ink[i * 4 + 3]) - 0.46) * depth * 0.52
    let x = (centers[i * 3] * Math.cos(view.yaw) + z * Math.sin(view.yaw)) * scale
    let y = -(centers[i * 3 + 1] * Math.cos(view.tilt) - z * Math.sin(view.tilt)) * scale
    const dx = x - view.x * w,
      dy = y + view.y * h
    const push = view.brush * clamp(1 - Math.hypot(dx, dy) / (0.16 * span)) + view.wind
    x += dx * push + w * 0.5
    y += dy * push + h * 0.5
    const k = 265 + 44 * Math.cos(light + centers[i * 3 + 2])
    const color = 'rgb(' + [0, 1, 2].map((j) => Math.round(ink[i * 4 + j] * k)).join(',') + ')'
    c.fillStyle = c.strokeStyle = color
    if (mode === 1) c.fillRect(x, y, radius * 1.8, radius * 1.8)
    else if (mode === 3) {
      const a = centers[i * 3 + 2]
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + radius * 5 * Math.cos(a), y - radius * 5 * Math.sin(a))
      c.lineWidth = Math.max(0.7, radius * 0.53)
      c.stroke()
    } else {
      c.beginPath()
      c.arc(x, y, radius * (mode ? 0.98 : 0.78), 0, TAU)
      c.fill()
      if (mode === 2) {
        c.fillStyle = '#ffffff95'
        c.fillRect(x + radius * 0.2, y - radius * 0.6, radius * 0.38, radius * 0.32)
      }
    }
  }
}
