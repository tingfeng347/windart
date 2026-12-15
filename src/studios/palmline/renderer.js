import { Geometry, camera, screenPoint, stride, transform, unit } from './geometry.js'
import { SignAtlas, loadArt } from './textures.js'
import {
  captureFragment,
  depthFragment,
  meshFragment,
  meshVertex,
  postFragment,
  quadVertex,
  skyFragment,
} from './shaders.js'

const identity = transform(0, 0, 0)
const cubeFaces = [
  [
    [1, 0, 0],
    [0, -1, 0],
  ],
  [
    [-1, 0, 0],
    [0, -1, 0],
  ],
  [
    [0, 1, 0],
    [0, 0, 1],
  ],
  [
    [0, -1, 0],
    [0, 0, -1],
  ],
  [
    [0, 0, 1],
    [0, -1, 0],
  ],
  [
    [0, 0, -1],
    [0, -1, 0],
  ],
]
const textureNames = [
  'sunset',
  'daylight',
  'asphalt',
  'roadNormal',
  'roughness',
  'sand',
  'bark',
  'leaf',
  'signs',
  'shadows',
  'city',
  'image',
  'depthMap',
]

function compile(gl, vertex, fragment) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(
      gl
        .getAttachedShaders(program)
        .map((shader) => gl.getShaderInfoLog(shader))
        .join('\n') + gl.getProgramInfoLog(program),
    )
  }
  gl.useProgram(program)
  const uniforms = {}
  for (let index = 0; index < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); index++) {
    const { name } = gl.getActiveUniform(program, index)
    uniforms[name] = gl.getUniformLocation(program, name)
    if (textureNames.includes(name)) gl.uniform1i(uniforms[name], textureNames.indexOf(name))
  }
  return { program, ...uniforms }
}

function visible(group, view) {
  for (const { px, py, pz, offset } of view.planes) {
    if (
      px * (px > 0 ? group.maxX : group.minX) +
        py * (py > 0 ? group.maxY : group.minY) +
        pz * (pz > 0 ? group.maxZ : group.minZ) +
        offset <
      -0.25
    )
      return false
  }
  return true
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      depth: false,
    })
    if (!gl) throw new Error('需要 WebGL 2。请开启浏览器硬件加速，或使用支持 WebGL 2 的浏览器。')
    this.canvas = canvas
    this.gl = gl
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const name = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ''
    this.software = /SwiftShader|llvmpipe|Software/i.test(name)
    this.discrete = /GeForce|Radeon RX|Intel.*Arc\b/i.test(name)
    this.quality = 'auto'
    this.scale = 1
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic')
    this.shadowSize = this.software ? 1024 : this.discrete ? 4096 : 2048
    this.cubeSize = this.software ? 64 : this.discrete ? 256 : 128
    this.atlas = new SignAtlas()
    this.instances = []
    this.static = []
    this.face = 0
    this.probe = null
    this.shadowAnchor = null
    this.frames = 0
  }

  async init() {
    const gl = this.gl
    const art = loadArt()
    this.scene = compile(gl, meshVertex, meshFragment)
    this.depth = compile(gl, meshVertex, depthFragment)
    this.sky = compile(gl, quadVertex, skyFragment)
    this.post = compile(gl, quadVertex, postFragment)
    this.capture = compile(gl, meshVertex, captureFragment)
    const images = await art
    images.forEach((image, index) => this.uploadTexture(index, image))
    this.shadowFbo = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo)
    this.attachment(9, this.shadowSize, this.shadowSize, true, true)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    this.cubeFbo = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cubeFbo)
    const depthBuffer = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.cubeSize, this.cubeSize)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuffer)
    gl.activeTexture(gl.TEXTURE10)
    this.cubemap = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.cubemap)
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1 + Math.log2(this.cubeSize), gl.RGBA8, this.cubeSize, this.cubeSize)
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    this.screen = gl.createFramebuffer()
    this.multisample = gl.createFramebuffer()
    this.multicolor = gl.createRenderbuffer()
    this.multidepth = gl.createRenderbuffer()
    const samples = (format) => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)
    this.supportsMSAA = samples(gl.RGBA8).includes(4) && samples(gl.DEPTH_COMPONENT24).includes(4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.depthFunc(gl.LEQUAL)
    this.resize()
  }

  uploadTexture(index, image) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (index === 7 || index === 8) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
    if (this.aniso && !this.software && index >= 2) {
      gl.texParameterf(
        gl.TEXTURE_2D,
        this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(4, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      )
    }
  }

  attachment(slot, width, height, depth, compare = false) {
    const gl = this.gl
    const texture = gl.createTexture()
    const filter = depth && !compare ? gl.NEAREST : gl.LINEAR
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, depth ? gl.DEPTH_COMPONENT24 : gl.RGBA8, width, height)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (compare) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    )
    return texture
  }

  resize() {
    const { clientWidth: innerWidth, clientHeight: innerHeight } = this.canvas
    if (!innerWidth || !innerHeight) return
    const msaa =
      this.supportsMSAA &&
      !this.software &&
      (this.quality === 'high' || (this.quality === 'auto' && this.discrete && this.scale > 0.88))
    const scale = this.quality === 'high' ? (msaa ? 1.12 : 1.25) : this.quality === 'low' ? 0.65 : this.scale
    const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(2400000 / (innerWidth * innerHeight))) * scale
    const width = Math.max(1, Math.round(innerWidth * ratio)),
      height = Math.max(1, Math.round(innerHeight * ratio))
    if (this.image && width === this.canvas.width && height === this.canvas.height && this.msaa === msaa)
      return
    this.msaa = msaa
    this.canvas.width = width
    this.canvas.height = height
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.screen)
    if (this.image) {
      gl.deleteTexture(this.image)
      gl.deleteTexture(this.depthMap)
    }
    this.image = this.attachment(11, width, height, false)
    this.depthMap = this.attachment(12, width, height, true)
    if (msaa) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.multisample)
      for (const [buffer, format, attachment] of [
        [this.multicolor, gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [this.multidepth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
      ]) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, width, height)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer)
      }
      this.msaa = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  mesh(generate) {
    const gl = this.gl
    const geometry = new Geometry(this.atlas)
    generate(geometry)
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, geometry.bytes.subarray(0, geometry.count * stride), gl.STATIC_DRAW)
    const attributes = [
      [3, gl.FLOAT, false, 0],
      [3, gl.BYTE, true, 12],
      [4, gl.UNSIGNED_BYTE, false, 16],
      [2, gl.FLOAT, false, 20],
    ]
    attributes.forEach(([size, type, normalize, offset], index) => {
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, size, type, normalize, stride, offset)
    })
    gl.bindVertexArray(null)
    return { vao, count: geometry.count, groups: geometry.groups.filter((group) => group.count) }
  }

  scenery(builder, world, casts = true) {
    const mesh = this.mesh((geometry) => builder(geometry, world))
    this.static.push({ ...mesh, casts })
  }

  submit(mesh, matrix, brake = 0, casts = true) {
    this.instances.push({ mesh, matrix, brake, casts })
  }

  skyPass(view) {
    const gl = this.gl,
      shader = this.sky
    gl.disable(gl.DEPTH_TEST)
    gl.useProgram(shader.program)
    gl.uniform4fv(shader.clock, this.clock)
    gl.uniform3fv(shader.sun, this.sun)
    gl.uniformMatrix3fv(shader.basis, false, [
      ...view.right.map((value) => value * view.aspect * view.tangent),
      ...view.vertical.map((value) => value * view.tangent),
      ...view.forward,
    ])
    gl.bindVertexArray(null)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  drawWorld(shader, view, shadow = false, capture = false) {
    const gl = this.gl
    gl.enable(gl.DEPTH_TEST)
    gl.useProgram(shader.program)
    gl.uniformMatrix4fv(shader.viewProj, false, view.matrix)
    gl.uniformMatrix4fv(shader.model, false, identity)
    gl.uniform4fv(shader.clock, this.clock)
    if (!shadow) {
      gl.uniform3fv(shader.eye, view.position)
      gl.uniform3fv(shader.sun, this.sun)
    }
    if (!shadow && !capture) {
      gl.uniformMatrix4fv(shader.lightProj, false, this.lightView.matrix)
      gl.uniform1f(shader.shadowPixel, 1 / this.shadowSize)
      gl.uniform4fv(shader.vehicle, this.vehicle)
      gl.uniform4f(shader.effects, 0, 0, 0, 0)
    }
    const [eyeX, , eyeZ] = this.center
    for (const mesh of this.static) {
      if (shadow && !mesh.casts) continue
      gl.bindVertexArray(mesh.vao)
      for (const group of mesh.groups) {
        const distSq = (group.x - eyeX) ** 2 + (group.z - eyeZ) ** 2
        const range =
          group.range === Infinity
            ? Infinity
            : capture
              ? 145
              : shadow
                ? 220
                : group.range * (this.quality === 'low' ? 0.77 : 1)
        if (distSq <= range * range && visible(group, view))
          gl.drawArrays(gl.TRIANGLES, group.first, group.count)
      }
    }
    if (capture) return
    if (!shadow) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    }
    for (const { mesh, matrix, brake, casts } of this.instances) {
      if (shadow && !casts) continue
      if (shadow && (Math.abs(eyeX - matrix[12]) > 90 || Math.abs(eyeZ - matrix[14]) > 100)) continue
      if (
        view.planes.some(
          ({ px, py, pz, offset }) => px * matrix[12] + py * matrix[13] + pz * matrix[14] + offset < -4,
        )
      )
        continue
      gl.bindVertexArray(mesh.vao)
      gl.uniformMatrix4fv(shader.model, false, matrix)
      if (!shadow) gl.uniform4f(shader.effects, brake, 0, 0, 0)
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count)
    }
    gl.disable(gl.BLEND)
  }

  renderShadows() {
    const gl = this.gl
    const [x, , z] = this.center
    const anchor = [Math.round(x / 8) * 8, 0, Math.round(z / 8) * 8]
    if (this.clock[2] > 0.985 && this.lightView) return
    if (
      this.software &&
      this.frames % 3 &&
      this.lightView &&
      this.shadowAnchor[0] === anchor[0] &&
      this.shadowAnchor[2] === anchor[2]
    )
      return
    this.shadowAnchor = anchor
    this.lightView = camera(
      anchor.map((value, index) => value + this.sun[index] * 280),
      this.sun.map((value) => -value),
      1,
      1,
      [0, 1, 0],
      76,
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo)
    gl.viewport(0, 0, this.shadowSize, this.shadowSize)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.15, 1)
    this.drawWorld(this.depth, this.lightView, true)
    gl.disable(gl.POLYGON_OFFSET_FILL)
  }

  updateReflection() {
    const gl = this.gl
    const [x, y, z] = this.center
    const initial = !this.probe
    if (
      !initial &&
      !this.face &&
      Math.hypot(this.probe[0] - x, this.probe[2] - z) < (this.software ? 15 : 6) &&
      Math.abs(this.probe[3] - this.clock[1] + this.clock[2]) < 0.13
    )
      return
    if (this.face === 0) this.probe = [x, y + 1.3, z, this.clock[1] - this.clock[2]]
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cubeFbo)
    gl.viewport(0, 0, this.cubeSize, this.cubeSize)
    do {
      const [direction, up] = cubeFaces[this.face]
      const view = camera(this.probe.slice(0, 3), direction, Math.PI / 2, 1, up)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + this.face,
        this.cubemap,
        0,
      )
      gl.clear(gl.DEPTH_BUFFER_BIT)
      this.skyPass(view)
      this.drawWorld(this.capture, view, false, true)
      this.face = (this.face + 1) % 6
    } while (initial && this.face)
    if (!this.face) {
      gl.activeTexture(gl.TEXTURE10)
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
    }
  }

  render(view, state) {
    const gl = this.gl,
      { width, height } = this.canvas
    const { car, time, day, night, green, player } = state
    this.center = [player.x, player.y, player.z]
    this.clock = [time, day, night, Number(green)]
    this.sun = unit([0.48 + day * 0.18, 0.32 + day * 1.15, -1])
    this.vehicle = [car.x, car.z, Math.cos(car.yaw), Math.sin(car.yaw)]
    this.renderShadows()
    this.updateReflection()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa ? this.multisample : this.screen)
    gl.viewport(0, 0, width, height)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    this.skyPass(view)
    this.drawWorld(this.scene, view)
    if (this.msaa) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.multisample)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.screen)
      gl.blitFramebuffer(
        0,
        0,
        width,
        height,
        0,
        0,
        width,
        height,
        gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
        gl.NEAREST,
      )
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
    const shader = this.post
    gl.useProgram(shader.program)
    const screen = screenPoint(view, ...view.position.map((value, index) => value + this.sun[index] * 800))
    const visibleSun = screen.depth > 1 && Math.abs(screen.x - 0.5) < 0.5 && Math.abs(screen.y - 0.5) < 0.5
    gl.uniform4f(shader.flare, screen.x, 1 - screen.y, visibleSun ? 1 - night : 0, width / height)
    gl.uniform2f(shader.pixel, 1 / width, 1 / height)
    gl.uniform1f(shader.night, night)
    gl.uniform1f(
      shader.quality,
      this.quality === 'low' || (this.scale < 0.8 && this.quality === 'auto') ? 0 : 1,
    )
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.instances.length = 0
    this.frames++
  }
}
