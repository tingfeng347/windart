import { random, rgb } from './math.js'

export function drawUniverse(canvas) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width,
    h = canvas.height
  const rng = random(344)
  ctx.fillStyle = '#05070e'
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w * 0.5, h * 0.51, 0, w * 0.51, h * 0.51, w * 0.65)
  g.addColorStop(0, '#12142b')
  g.addColorStop(0.68, '#080c19')
  g.addColorStop(1, '#05070d')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < Math.min(8700, w * h * 0.0023); i++) {
    const x = rng() * w,
      y = rng() * h,
      v = rng() ** 4
    const r = (0.44 + v * 1.45) * Math.min(1, w / 1000)
    ctx.fillStyle = 'rgba(200,222,255,' + (0.13 + 0.64 * v) + ')'
    ctx.fillRect(x, y, r, r)
    if (rng() < 0.014) {
      const glow = (3 + 7 * rng()) * Math.min(w / 1040 + 0.14, 1.3)
      const star = ctx.createRadialGradient(x, y, 0, x, y, glow)
      star.addColorStop(0, '#f5faff9f')
      star.addColorStop(0.23, '#97baff29')
      star.addColorStop(1, '#7aa3ff00')
      ctx.fillStyle = star
      ctx.fillRect(x - glow, y - glow, glow * 2, glow * 2)
    }
  }
}
const vertex = `#version 300 es
in vec3 position;
in vec3 detail;
uniform vec2 scale;
uniform vec3 hues[3];
uniform float dpr;
uniform bool portrait;
out vec3 light;
void main(){
 vec2 pos=position.xy;
 if(portrait) pos=vec2(-pos.y,pos.x);
 gl_Position=vec4(pos*scale,0.,1.);
 float amp=detail.y;
 gl_PointSize=(2.45+amp*4.85+step(.978,detail.z)*4.6)*dpr;
 vec3 tint=hues[int(detail.x)];
 light=mix(tint,vec3(1.),pow(detail.z,5.)*.89)*(.30+amp*.63);
}`
const fragment = `#version 300 es
precision highp float;
in vec3 light;
out vec4 star;
void main(){
 vec2 d=2.*gl_PointCoord-1.;
 float r=dot(d,d);
 if(r>=1.)discard;
 float a=exp(-r*17.)+.105*exp(-r*3.8);
 star=vec4(light*a, a);
}`
function program(gl) {
  const program = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  return program
}
export function createStars(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const p = program(gl)
  const attr = (key, stride) => {
    const location = gl.getAttribLocation(p, key)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, stride, 0)
    return buffer
  }
  const coord = attr('position', 24),
    color = attr('detail', 12)
  const uniforms = Object.fromEntries(
    ['scale', 'hues', 'dpr', 'portrait'].map((k) => [k, gl.getUniformLocation(p, k)]),
  )
  let last
  return (state, field, view) => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (last !== state) {
      last = state
      gl.bindBuffer(gl.ARRAY_BUFFER, color)
      gl.bufferData(gl.ARRAY_BUFFER, state.detail, gl.STATIC_DRAW)
      const colors = Array.from({ length: 3 }, (_, i) =>
        rgb(field.hue[i] || field.hue[0]).map((x) => (x / 255) ** 1.78),
      )
      gl.uniform3fv(uniforms.hues, colors.flat())
    }
    gl.uniform2f(uniforms.scale, (2 * view.unit) / view.w, (2 * view.unit) / view.h)
    gl.uniform1f(uniforms.dpr, view.dpr * Math.min(1.46, Math.max(0.59, view.unit / 440)))
    gl.uniform1i(uniforms.portrait, +view.portrait)
    gl.bindBuffer(gl.ARRAY_BUFFER, coord)
    gl.bufferData(gl.ARRAY_BUFFER, state.points, gl.DYNAMIC_DRAW)
    gl.drawArrays(gl.POINTS, 0, state.points.length / 6)
  }
}
export function projected(point, { w, h, unit, portrait }) {
  const [x, y] = point
  return [w * 0.5 + unit * (portrait ? -y : x), h * 0.5 - unit * (portrait ? x : y)]
}
export function drawFallback(canvas, state, field, view) {
  const c = canvas.getContext('2d'),
    b = state.points
  c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  c.clearRect(0, 0, view.w, view.h)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < b.length; i += 6) {
    const [x, y] = projected([b[i], b[i + 1]], view)
    const k = 0.7 + state.detail[i / 2 + 1] * 1.7
    c.fillStyle = field.hue[state.detail[i / 2]] + '97'
    c.fillRect(x, y, k, k)
  }
}
export function shine(canvas, state, field, view, force, guide = true) {
  const g = canvas.getContext('2d'),
    r = Math.min(99, view.unit * 0.23)
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  g.clearRect(0, 0, view.w, view.h)
  g.globalCompositeOperation = 'lighter'
  const sources = force ? [...state.centers, force] : state.centers
  for (const [i, pos] of sources.entries()) {
    const color = field.hue[i] || (pos[2] < 0 ? '#ff6262' : '#98f9ff')
    const [x, y] = projected(pos, view)
    const halo = g.createRadialGradient(x, y, 0, x, y, r * 2.5)
    halo.addColorStop(0, '#ffffff')
    halo.addColorStop(0.026, '#fff6e8')
    halo.addColorStop(0.16, color + '58')
    halo.addColorStop(0.47, color + '15')
    halo.addColorStop(1, color + '00')
    g.fillStyle = halo
    g.fillRect(x - r * 2.5, y - r * 2.5, 5 * r, 5 * r)
    g.fillStyle = color + '99'
    g.fillRect(x - r * 0.44, y - 0.55, r * 0.88, 1.1)
    g.fillRect(x - 0.5, y - r * 0.32, 1, r * 0.64)
    if (guide) {
      g.beginPath()
      g.arc(x, y, Math.max(14, r * 0.22), 0, Math.PI * 2)
      g.strokeStyle = '#fff9'
      g.lineWidth = 0.9
      g.setLineDash([2.5, 4])
      g.stroke()
      g.setLineDash([])
    }
  }
}
