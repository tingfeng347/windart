import { decodeTexture, textureSource } from './texture.js'
import { loadCad } from './cad.js'

const CAD_FILE = './hardware/engineering.bin'
const PRINT_FILE = './hardware/engraving.webp'

function compile(gl, vs, fs) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)) ?? []
    const error = [...logs, gl.getProgramInfoLog(program)].join('\n')
    gl.deleteProgram(program)
    throw new Error(error)
  }
  return program
}

// Expand each stroke once into the same two triangles as a four-vertex
// strip. A single indexed mesh avoids tens of thousands of tiny instances.
function strokeMesh(lines) {
  const records = new Uint32Array(lines.buffer, lines.byteOffset, lines.byteLength / 4)
  const vertices = new Uint32Array(records.length * 4)
  const indices = new Uint32Array((records.length / 4) * 6)
  for (let i = 0, k = 0; i < records.length; i += 4) {
    for (let corner = 0; corner < 4; corner++) {
      const offset = (i + corner) * 4
      for (let j = 0; j < 4; j++) vertices[offset + j] = records[i + j]
    }
    indices[k++] = i
    indices[k++] = i + 1
    indices[k++] = i + 2
    indices[k++] = i + 2
    indices[k++] = i + 1
    indices[k++] = i + 3
  }
  return { vertices, indices }
}

function uploadModel(gl, { vertices, indices, lines, metadata }, shaders) {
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

  function attribute(location, size, type, offset) {
    gl.enableVertexAttribArray(location)
    if (type === gl.UNSIGNED_BYTE) gl.vertexAttribIPointer(location, size, type, 16, offset)
    else gl.vertexAttribPointer(location, size, type, false, 16, offset)
  }

  function dispose() {
    for (const release of cleanup) release()
    cleanup.length = 0
  }

  let faces, edges
  try {
    faces = setup(shaders.surfaceVertex, shaders.surfaceFragment)
    buffer(vertices)
    buffer(indices, gl.ELEMENT_ARRAY_BUFFER)
    attribute(0, 3, gl.SHORT, 0)
    attribute(1, 2, gl.UNSIGNED_SHORT, 6)
    attribute(2, 3, gl.BYTE, 10)
    attribute(3, 3, gl.UNSIGNED_BYTE, 13)

    edges = setup(shaders.strokeVertex, shaders.strokeFragment)
    const strokes = strokeMesh(lines)
    buffer(strokes.vertices)
    buffer(strokes.indices, gl.ELEMENT_ARRAY_BUFFER)
    attribute(1, 3, gl.SHORT, 0)
    attribute(2, 3, gl.SHORT, 6)
    attribute(3, 4, gl.UNSIGNED_BYTE, 12)
    gl.bindVertexArray(null)

    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  } catch (error) {
    dispose()
    throw error
  }

  function uploadPrint(print) {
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
    gl.drawElements(gl.TRIANGLES, metadata.ink * 6, gl.UNSIGNED_INT, 0)
    gl.depthMask(true)
    gl.bindVertexArray(null)
  }
  return { uploadPrint, draw, dispose }
}

// Start the full-size artwork in parallel with the console UI. A missing
// GPU should still let the game library and 2D projection load independently.
export function startHardware(root) {
  const start = performance.now()
  const ready = createRenderer(root.querySelector('#model')).catch(async (error) => {
    console.warn('Using the 2D blueprint projection', error)
    const { createFallback } = await import('./fallback.js')
    return createFallback(root.querySelector('#fallback'))
  })
  return { start, ready }
}

async function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) {
    throw new Error('WebGL 2 with 4096px textures is required for the CAD view')
  }
  let generation = 0
  // Keep CAD shaders out of the gallery bundle and fetch them alongside
  // the two larger assets only after confirming WebGL support.
  const shaders = import('./shaders.js')
  const source = textureSource(PRINT_FILE)
  const model = loadCad(CAD_FILE)
  async function prepare() {
    const token = generation
    // Link the shaders and send the mesh to the GPU while the larger
    // engraving is still downloading or decoding. Publish only a complete pair.
    const projection = Promise.all([model, shaders]).then(([cad, programs]) => {
      if (token === generation) return uploadModel(gl, cad, programs)
    })
    const texture = source.then((blob) => decodeTexture(blob, true))
    let ready = false
    try {
      const [view, print] = await Promise.all([projection, texture])
      if (token !== generation) return null
      view.uploadPrint(print)
      ready = true
      return view
    } finally {
      // Either request can fail before its sibling resolves. Also retire
      // work superseded by a second context loss or a disposal.
      if (!ready) projection.then((view) => view?.dispose(), () => {})
      texture.then(
        (print) => print.close?.(),
        () => {},
      )
    }
  }
  let gpu = await prepare()
  const cad = await model
  let lastFrame = null
  function draw(frame) {
    lastFrame = frame
    gpu?.draw(frame)
  }
  function lost(event) {
    event.preventDefault()
    generation++
    gpu = null
  }
  async function restored() {
    try {
      const next = await prepare()
      if (!next) return
      gpu = next
      if (lastFrame) draw(lastFrame)
    } catch (error) {
      console.warn('Could not restore the CAD view', error)
    }
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  function dispose() {
    generation++
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
    gpu?.dispose()
    gpu = null
    lastFrame = null
  }
  return { nodes: cad.metadata.nodes, draw, dispose }
}
