import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { clamp, colorMix, random, rgb, TAU } from './math.js'
import { glazes, profile, vessels } from './pottery.js'

export function wheelView(w, h, p) {
  const height = vessels[p.id].height
  const tilt = p.id === 2 ? 0.36 : 0.175
  const unit = Math.min(w / 3.66, h / (Math.max(1.88, height) + 0.79))
  const foot = h / 2 + unit * (height * Math.cos(tilt) - 0.24) * 0.5
  return { w, h, height, unit, foot, cx: w / 2, tilt, top: foot - unit * height * Math.cos(tilt) }
}
// All layers use the same orthographic projection, including the throwing bat and contact shadow.
export function drawWheel(canvas, p, view) {
  const ctx = canvas.getContext('2d')
  const { w, h, unit, cx, foot, tilt } = view
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.translate(cx, foot)
  ctx.scale(unit, unit)
  const flatten = Math.sin(tilt)
  function oval(r, y, col) {
    ctx.beginPath()
    ctx.ellipse(0, y, r, r * flatten, 0, 0, TAU)
    ctx.fillStyle = col
    ctx.fill()
  }
  function shade(x, y, r, s, depth) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r, s)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(45,20,6,' + depth + ')')
    g.addColorStop(0.7, 'rgba(65,34,15,' + depth * 0.64 + ')')
    g.addColorStop(1, '#4c2e1000')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  const radius = 1.49
  shade(0.085, 0.18, 1.75, flatten * 1.68 + 0.11, 0.39)
  shade(0.01, 0.15, 1.51, flatten * 1.52 + 0.046, 0.55)
  const side = ctx.createLinearGradient(-radius, 0, radius, 0)
  ;['#96795e', '#dfc4a5', '#efd8b9', '#ccb291', '#b59976', '#82644d', '#76553b', '#9c7651'].forEach(
    (v, i, a) => side.addColorStop(i / (a.length - 1), v),
  )
  for (let i = 0; i <= 34; i++) {
    const y = 0.152 - i * 0.0044
    oval(radius - (i < 5 ? 0.04 - i * 0.008 : 0), y, i === 7 ? '#503926' : i === 9 ? '#c2935d' : side)
  }
  oval(radius, 0.009, '#f9e8cc')
  const surface = ctx.createLinearGradient(-1, 0, 1, 0.1)
  surface.addColorStop(0, '#f7ead3')
  surface.addColorStop(0.55, '#e6d1b7')
  surface.addColorStop(1, '#cfb394')
  oval(radius, 0, surface)
  const rng = random(54941)
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(0, 0, radius, radius * flatten, 0, 0, TAU)
  ctx.clip()
  for (let i = 0; i < 8500; i++) {
    ctx.fillStyle = i % 2 ? '#51371a1c' : '#fffef97a'
    const r = rng() * 0.009
    ctx.fillRect(rng() * 3 - 1.5, (rng() * 3 - 1.5) * flatten, r, r * 0.7)
  }
  for (let i = 0; i < 12; i++) {
    const r = 0.4 + i * 0.092
    ctx.beginPath()
    ctx.ellipse(0, 0, r, r * flatten, 0, 0, TAU)
    ctx.strokeStyle = '#7761554f'
    ctx.lineWidth = 0.003
    ctx.stroke()
  }
  const footRadius = p.radii[0]
  shade(0.43, 0, 1.32, flatten * 1.24, 0.38)
  shade(0, 0, footRadius * 1.63, footRadius * flatten * 1.7, 0.54)
  shade(0, 0.008, footRadius * 1.11, footRadius * flatten * 1.1 + 0.02, 0.8)
  ctx.restore()
  ctx.restore()
}

const vertex = `
varying vec3 vLocal;
varying vec3 vNormal;
void main(){
  vLocal=position;
  vNormal=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragment = `
varying vec3 vLocal;
varying vec3 vNormal;
uniform vec3 base,deep,lightTone,rim;
uniform float heat,baked,height;
float rnd(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(
   mix(mix(rnd(i),rnd(i+vec3(1,0,0)),f.x),mix(rnd(i+vec3(0,1,0)),rnd(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(rnd(i+vec3(0,0,1)),rnd(i+vec3(1,0,1)),f.x),mix(rnd(i+vec3(0,1,1)),rnd(i+1.),f.x),f.y),f.z);
}
void main(){
  vec3 p=vLocal;
  float y=p.y/height;
  float fog=noise(p*6.)*.6+noise(p*18.)*.4;
  float grain=noise(p*230.);
  float grit=noise(p*116.);
  float marks=noise(p*vec3(36.,4.,36.));
  float drip=noise(p*vec3(12.,2.,12.))*.67+marks*.33;
  float rings=sin(p.y*200.+fog*4.);
  vec3 n=normalize(vNormal+vec3(grain-.5,(grit-.5)*.6+rings*.16,fog-.5)*mix(.053,.027,baked));
  vec3 look=vec3(0.,0.,1.);
  vec3 reflectDir=reflect(-look,n);
  float glint=pow(1.-max(n.z,0.),3.);
  float inner=1.-smoothstep(.035,.4,length(p.xz));
  float diff=dot(n,normalize(vec3(-.63,.66,.48)));
  float rimLight=dot(n,normalize(vec3(.72,.3,-.49)));
  float stain=drip*.26+(grit-.5)*.12+(fog-.5)*.36;
  float flow=clamp(1.8*y+stain-.48,0.,1.);
  vec3 glaze=mix(deep,base,.32+.68*flow);
  glaze=mix(glaze,lightTone,.12+stain*.6+smoothstep(.45,1.,y)*.54);
  float band=1.-smoothstep(.004,.027,abs(y-.62+stain*.25));
  glaze=mix(glaze,lightTone,baked*.32*band);
  glaze=mix(glaze,deep,baked*.68*(1.-smoothstep(.04,.062,abs(y-.27+drip*.12))));
  float belly=1.-smoothstep(.016,.025,abs(y-.48+drip*.06));
  glaze+=belly*.03;
  glaze=mix(glaze,deep,baked*.65*smoothstep(.84,.94,y));
  float lip=smoothstep(.978,.996,y+grit*.005);
  glaze=mix(glaze,rim,lip*.93);
  vec3 raw=vec3(.73,.468,.31)+.21*(fog-.5);
  float heel=smoothstep(.044,.052,p.y-.024*grain-.04*marks);
  vec3 surface=mix(raw,glaze,heel);
  surface+=.1*(grain-.51)+.036*(grit-.5)+.012*rings;
  surface=mix(surface,vec3(.18,.095,.048),smoothstep(.799,.912,grit)*(.4+fog*.5));
  surface=mix(surface,vec3(.97,.9,.82),smoothstep(.84,.95,grain)*.28);
  float ao=.53+.47*smoothstep(0.,.22,y);
  vec3 shade=vec3(.54,.51,.50)+max(0.,diff)*vec3(.64,.66,.68)+.18*max(0.,rimLight);
  shade+=.12*n.y;
  shade*=vec3(1.,.98,.96);
  float cavity=1.-smoothstep(.05,.2,dot(n,normalize(vec3(p.x,0.,p.z)+.00001)));
  shade*=1.-(1.-smoothstep(.18,1.,y))*.19*cavity-inner*.075;
  vec3 c=surface*ao*shade;
  vec2 uv=reflectDir.xy;
  float pane=(1.-smoothstep(.12,.21,abs(uv.x+.61)))*(1.-smoothstep(.31,.47,abs(uv.y-.30)))*smoothstep(.22,.62,reflectDir.z);
  float frame=(1.-smoothstep(.012,.035,abs(uv.x+.578)))+(1.-smoothstep(.01,.043,abs(uv.y-.256)));
  float strip=(1.-smoothstep(.042,.145,abs(uv.x-.94)))*(1.-smoothstep(.21,.42,abs(uv.y-.16)));
  float sun=pow(max(0.,dot(reflectDir,normalize(vec3(-.56,.72,.37)))),19.);
  float gloss=(.18+baked*.32)*heel;
  c+=gloss*(pane*(.92-clamp(frame,0.,1.)*.39)+strip*.45+sun*.82)*vec3(1.,.99,.93);
  c+=glint*vec3(.22,.203,.17)*(.68+baked*.48);
  c=mix(c,vec3(1.,.34+.32*y,.075)+.14*fog,heat*.87);
  gl_FragColor=vec4(c,1.);
}`

export function createCeramic(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setClearColor(0, 0)
  const scene = new Scene(),
    cam = new OrthographicCamera(-2, 2, 2, -2, 0.1, 40)
  const uniforms = {
    base: { value: new Vector3() },
    deep: { value: new Vector3() },
    lightTone: { value: new Vector3() },
    rim: { value: new Vector3() },
    baked: { value: 0 },
    heat: { value: 0 },
    height: { value: 1 },
  }
  const mat = new ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment })
  const vase = new Mesh(new BufferGeometry(), mat)
  let previous = null
  scene.add(vase)
  renderer.compile(scene, cam)
  return (p, mesh, view, angle, heat, baked) => {
    if (mesh !== previous) {
      const geo = new BufferGeometry()
      geo.setIndex(new BufferAttribute(mesh.indices, 1))
      geo.setAttribute('position', new BufferAttribute(mesh.positions, 3))
      geo.computeVertexNormals()
      vase.geometry.dispose()
      vase.geometry = geo
      previous = mesh
    }
    const { w, h, foot, cx, unit, tilt } = view
    if (canvas.width !== view.px || canvas.height !== view.py) renderer.setSize(view.px, view.py, false)
    cam.left = -cx / unit
    cam.right = (w - cx) / unit
    cam.top = foot / unit
    cam.bottom = (foot - h) / unit
    cam.position.set(0, 16 * Math.sin(tilt), 16 * Math.cos(tilt))
    cam.lookAt(0, 0, 0)
    cam.updateProjectionMatrix()
    vase.rotation.y = angle
    for (const [a, b] of [
      ['base', 'base'],
      ['deep', 'deep'],
      ['lightTone', 'light'],
      ['rim', 'rim'],
    ])
      uniforms[a].value.fromArray(rgb(glazes[p.glaze][b]).map((v) => v / 255))
    uniforms.baked.value = baked
    uniforms.heat.value = heat
    uniforms.height.value = mesh.height
    renderer.render(scene, cam)
  }
}

export function ceramicFallback(canvas, p, view, angle, heat, baked) {
  const c = canvas.getContext('2d'),
    m = glazes[p.glaze]
  const { w, h, foot, cx, unit, tilt } = view
  c.setTransform(view.px / w, 0, 0, view.py / h, 0, 0)
  c.clearRect(0, 0, w, h)
  c.save()
  c.translate(cx, foot)
  c.scale(unit, unit)
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt)
  const section = profile(p).slice(1, 96)
  c.beginPath()
  for (const row of section) c.lineTo(row.radius, -row.y * cos)
  const rim = section.at(-1)
  c.ellipse(0, -rim.y * cos, rim.radius, rim.radius * sin, 0, 0, Math.PI, true)
  for (const row of section.slice().reverse()) c.lineTo(-row.radius, -row.y * cos)
  c.ellipse(0, 0, p.radii[0], p.radii[0] * sin, 0, Math.PI, 0, true)
  c.closePath()
  const max = Math.max(...p.radii)
  const g = c.createLinearGradient(-max, 0, max, 0)
  ;[m.base, m.light, m.light, m.base, m.deep, m.deep, m.base].forEach((a, i) =>
    g.addColorStop(i / 6, colorMix(a, '#ff8136', heat)),
  )
  c.fillStyle = g
  c.fill()
  c.save()
  c.clip()
  for (let k = 0; k < 18; k++) {
    const a = (k * TAU) / 18 - angle
    if (Math.sin(a) < 0) continue
    c.beginPath()
    for (const r of section)
      c.lineTo(Math.cos(a + r.y * 0.03) * r.radius, -r.y * cos + Math.sin(a) * r.radius * sin)
    c.strokeStyle = 'rgba(20,10,0,' + p.ribs * 0.0014 + ')'
    c.lineWidth = 0.032
    c.stroke()
  }
  const rng = random(40)
  for (let i = 0; i < 5400; i++) {
    c.fillStyle = i % 3 ? '#fff2' : '#3c160933'
    c.fillRect((rng() * 2 - 1) * max, -rng() * view.height, 0.008, 0.008)
  }
  if (baked) {
    c.fillStyle = m.deep + '88'
    c.fillRect(-max, -view.height * 0.24, max * 2, 0.075)
  }
  c.restore()
  c.fillStyle = colorMix(m.deep, '#ff7030', heat)
  c.beginPath()
  c.ellipse(0, -view.height * cos, p.radii.at(-1) - 0.024, p.radii.at(-1) * sin, 0, 0, TAU)
  c.fill()
  c.lineWidth = 0.036
  c.strokeStyle = m.rim
  c.stroke()
  c.restore()
}
