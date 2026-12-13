import { loadCad } from './cad.js'
import { surfaceVertex, surfaceFragment, strokeVertex, strokeFragment } from './shaders.js'

const CAD_FILE = './hardware/engineering.bin'
const PRINT_FILE = './hardware/engraving.webp'

async function loadPrint() {
  const image = new Image()
  image.src = PRINT_FILE
  await image.decode()
  return image
}

function compile(gl, vs, fs) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    const error = !gl.getShaderParameter(shader, gl.COMPILE_STATUS) && gl.getShaderInfoLog(shader)
    if (!error) gl.attachShader(program, shader)
    gl.deleteShader(shader)
    if (error) {
      gl.deleteProgram(program)
      throw new Error(error)
    }
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw new Error(error)
  }
  return program
}

// Two draw calls for the entire assembly: indexed faces followed by
// instanced strokes. Only the 58 transformation matrices change on drag.
function upload(gl, { vertices, indices, lines, metadata }, print) {
  const cleanup = []
  function setup(vertex, fragment) {
    const program = compile(gl, vertex, fragment)
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    cleanup.push(() => {
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
    })
    const uniform = (name) => gl.getUniformLocation(program, name)
    return {
      vao,
      program,
      pose: uniform('pose[0]'),
      viewport: uniform('viewport'),
      visibility: uniform('visibility'),
      hovered: uniform('hovered'),
      progress: uniform('progress'),
      paper: uniform('paper'),
      engraving: uniform('engraving'),
    }
  }

  function buffer(data, target = gl.ARRAY_BUFFER) {
    const vbo = gl.createBuffer()
    gl.bindBuffer(target, vbo)
    gl.bufferData(target, data, gl.STATIC_DRAW)
    cleanup.push(() => gl.deleteBuffer(vbo))
  }

  function attribute(location, size, type, offset, instanced = false) {
    gl.enableVertexAttribArray(location)
    if (type === gl.UNSIGNED_BYTE) gl.vertexAttribIPointer(location, size, type, 16, offset)
    else gl.vertexAttribPointer(location, size, type, false, type === gl.FLOAT ? 8 : 16, offset)
    if (instanced) gl.vertexAttribDivisor(location, 1)
  }

  function dispose() {
    for (const release of cleanup) release()
    cleanup.length = 0
  }

  let faces, edges
  try {
    faces = setup(surfaceVertex, surfaceFragment)
    buffer(vertices)
    buffer(indices, gl.ELEMENT_ARRAY_BUFFER)
    attribute(0, 3, gl.SHORT, 0)
    attribute(1, 2, gl.UNSIGNED_SHORT, 6)
    attribute(2, 3, gl.BYTE, 10)
    attribute(3, 3, gl.UNSIGNED_BYTE, 13)

    edges = setup(strokeVertex, strokeFragment)
    buffer(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]))
    attribute(0, 2, gl.FLOAT, 0)
    buffer(lines)
    attribute(1, 3, gl.SHORT, 0, true)
    attribute(2, 3, gl.SHORT, 6, true)
    attribute(3, 4, gl.UNSIGNED_BYTE, 12, true)
    gl.bindVertexArray(null)

    const texture = gl.createTexture()
    cleanup.push(() => gl.deleteTexture(texture))
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.generateMipmap(gl.TEXTURE_2D)
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
    if (anisotropy) {
      const available = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)
      gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, available))
    }
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  } catch (error) {
    dispose()
    throw error
  }

  const poses = new Float32Array(metadata.nodes.length * 16)
  function draw({
    matrices,
    width,
    height,
    dpr = 1,
    opacity = [1, 1, 1, 1],
    highlight = -1,
    scan = 1,
    paper,
    engraving,
  }) {
    if (width <= 0 || height <= 0) return
    const w = Math.max(1, Math.round(width * dpr))
    const h = Math.max(1, Math.round(height * dpr))
    if (gl.canvas.width !== w) gl.canvas.width = w
    if (gl.canvas.height !== h) gl.canvas.height = h
    gl.viewport(0, 0, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    for (let i = 0; i < matrices.length; i++) {
      poses.set(matrices[i].toFloat32Array(), i * 16)
    }

    function use(pass) {
      gl.useProgram(pass.program)
      gl.bindVertexArray(pass.vao)
      gl.uniformMatrix4fv(pass.pose, false, poses)
      gl.uniform4f(pass.viewport, width, height, dpr, 0.16 / Math.max(width, height))
      gl.uniform4fv(pass.visibility, opacity)
      gl.uniform1i(pass.hovered, highlight)
      gl.uniform1f(pass.progress, scan)
      gl.uniform1i(pass.paper, paper ? 1 : 0)
      gl.uniform1i(pass.engraving, engraving ? 1 : 0)
    }

    use(faces)
    gl.drawElements(gl.TRIANGLES, metadata.indices, gl.UNSIGNED_INT, 0)
    use(edges)
    gl.depthMask(false)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, metadata.ink)
    gl.depthMask(true)
    gl.bindVertexArray(null)
  }
  return { draw, dispose }
}

export async function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) {
    throw new Error('WebGL 2 with 4096px textures is required for the CAD view')
  }
  const [cad, print] = await Promise.all([loadCad(CAD_FILE), loadPrint()])
  let gpu = upload(gl, cad, print)
  let lastFrame = null
  function draw(frame) {
    lastFrame = frame
    gpu?.draw(frame)
  }
  function lost(event) {
    event.preventDefault()
    gpu = null
  }
  function restored() {
    gpu = upload(gl, cad, print)
    if (lastFrame) draw(lastFrame)
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  function dispose() {
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
    gpu?.dispose()
    gpu = null
    lastFrame = null
  }
  return { nodes: cad.metadata.nodes, draw, dispose }
}
