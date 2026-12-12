import {
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { glazes, potteryMesh } from './pottery.js'
import { phenotype } from './flowers.js'
import { corolla, florets, leaf } from './botanical.js'
import { makeCanvas } from './common.js'
import { grainNoise } from './pond.js'

const vector = (v) => new Vector3(...v)
const color = (hex) => new Color(hex).convertLinearToSRGB()
function piece(group, shape, material, x = 0, y = 0, z = 0) {
  const obj = new Mesh(shape, material)
  obj.position.set(x, y, z)
  group.add(obj)
  return obj
}
function turn(group, points, material, ...pos) {
  return piece(
    group,
    new LatheGeometry(
      points.map((p) => new Vector2(...p)),
      96,
    ),
    material,
    ...pos,
  )
}
const itemVertex = `
varying vec3 N,P;
void main(){
  N=normalMatrix*normal;P=position;
  #ifdef USE_INSTANCING
    P=(instanceMatrix*vec4(position,1.)).xyz;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
}`

export function fretwork(U) {
  const group = new Group()
  const wood = new ShaderMaterial({
    uniforms: { day: U.day },
    vertexShader: itemVertex,
    fragmentShader: `
      varying vec3 P,N;
      uniform float day;
      ${grainNoise}
      void main(){
        vec2 p=P.xy;
        float r=length(p);
        vec2 g=vec2(atan(p.y,p.x)*3.,r);
        if(r>3.03)g=abs(N.x)>.8? p.yx:p.xy;
        float grain=washNoise(g*vec2(3.,94.)+washNoise(g*vec2(1.,11.))*5.);
        float k=.38*grain+.52*washNoise(g*vec2(.51,18.));
        vec3 col=mix(vec3(.126,.066,.049),vec3(.46,.23,.14),k);
        float v=dot(normalize(N),normalize(vec3(.2,.68,.71)));
        col*=.62+.35*day+.34*v;
        col+=vec3(.65,.43,.31)*pow(max(v,0.),16.)*.28;
        col+=.024*(hash(gl_FragCoord.xy)-.5);
        gl_FragColor=vec4(col,1.);
      }`,
  })
  const boxes = []
  function rail(x, y, w, h, z = -0.06, depth = 0.12) {
    boxes.push([x, y, w, h, z, depth])
  }
  // Join each fret to the outside of the circular opening. Behind the ring
  // the slats stop, so the view never has to be cut out with a flat decal.
  for (const d of [-1, 1]) {
    for (let i = 0; i < 20; i++) {
      const x = 2.96 + i * 0.67
      rail(x * d, 1.33, 0.093, 7.4, -0.055, 0.22)
      rail((x + 0.055) * d, 1.33, 0.022, 7.4, 0.014, 0.12)
      for (let j = 0; j < 7; j++) {
        const y = -1.84 + j * 1.11
        rail((x + 0.335) * d, y, 0.67, 0.074)
        rail((x + 0.335) * d, y + 0.12, 0.47, 0.044)
        rail((x + 0.335) * d, y + 0.24, 0.26, 0.04)
        rail((x + 0.335) * d, y + 0.99, 0.47, 0.044)
        rail((x + 0.335) * d, y + 0.87, 0.26, 0.04)
        for (const sign of [-1, 1]) {
          rail((x + 0.335 + sign * 0.217) * d, y + 0.55, 0.043, 0.888)
          rail((x + 0.335 + sign * 0.108) * d, y + 0.175, 0.04, 0.14)
          rail((x + 0.335 + sign * 0.108) * d, y + 0.937, 0.04, 0.14)
        }
      }
    }
    for (let i = 0; i <= 8; i++) {
      const x = i * 0.34,
        y = Math.sqrt(2.96 ** 2 - x * x)
      rail(d * x, (y + 5.5) / 2, 0.054, 5.5 - y)
      if (y < 2.16) rail(d * x, -(y + 2.16) / 2, 0.054, 2.16 - y)
    }
    for (let i = -4; i < 7; i++) {
      const y = i * 0.48
      const x = Math.sqrt(2.96 ** 2 - y * y)
      rail((2.96 + x) * d * 0.5, y, 2.96 - x, 0.051, -0.035)
    }
  }
  for (const y of [-2.1, 3.05, 3.17, 3.9, 4.02]) rail(0, y, 20, 0.095, 0.016, 0.16)
  const slats = new InstancedMesh(new BoxGeometry(), wood, boxes.length)
  const obj = new Object3D()
  boxes.forEach(([x, y, w, h, z, d], i) => {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    slats.setMatrixAt(i, obj.matrix)
  })
  group.add(slats)
  const gilded = new MeshBasicMaterial({ color: 0xb68b52 })
  for (const [r, t, z] of [
    [2.805, 0.051, 0.045],
    [2.899, 0.103, 0.043],
    [2.977, 0.036, 0.092],
    [2.847, 0.008, 0.135],
    [2.954, 0.008, 0.137],
  ]) {
    piece(group, new TorusGeometry(r, t, 18, 240), t < 0.01 ? gilded : wood, 0, 0, z)
  }
  group.position.y = 0.45
  return group
}

function porcelain(U, hex, sheen = 0.75) {
  return new ShaderMaterial({
    uniforms: { day: U.day, gold: U.gold, base: { value: color(hex) }, gloss: { value: sheen } },
    side: DoubleSide,
    vertexShader: itemVertex,
    fragmentShader: `
      varying vec3 N,P;
      uniform vec3 base;
      uniform float day,gold,gloss;
      ${grainNoise}
      void main(){
        vec3 n=normalize(N);
        if(n.z<0.)n=-n;
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        float d=dot(n,normalize(vec3(.65,.56,.31)));
        float textureGrain=(washNoise(P.xy*92.)-.5)*.05;
        float iron=step(.965,washNoise(P.xy*174.))*.15;
        float fresnel=pow(1.-n.z,2.);
        float wash=washNoise(vec2(P.y*15.,atan(P.x,P.z)*2.4));
        vec3 albedo=base*(.91+.15*wash+textureGrain-iron);
        vec3 col=albedo*(.68+.38*d+.08*n.y);
        // A moon-window softbox and the narrow mullions are reflected in the glaze.
        float windowLight=pool((r.xy-vec2(.65,.41))*vec2(2.7,2.1));
        float frame=band(.018,r.x-.69)+band(.018,r.x-.48)+band(.018,r.y-.47);
        float slit=pow(max(dot(r,normalize(vec3(-1.,.65,.25))),0.),36.);
        col+=gloss*(vec3(.93,.98,1.)*windowLight*(.42-.21*frame)+.22*slit+
             vec3(1.,.94,.81)*(.31*fresnel+.4*pow(max(0.,d),34.)));
        col*=.76+.24*smoothstep(0.,.24,P.y);
        col*=mix(vec3(.81,.61,.43),vec3(1.06,1.045,1.02),day);
        col+=gold*vec3(.122,.047,.007);
        gl_FragColor=vec4(col,1.);
      }`,
  })
}

export function arrangement(state, U) {
  const group = new Group(),
    { vessel, flower } = state
  const { positions, indices, height } = potteryMesh(vessel)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  const glaze = glazes[vessel.glaze]
  const body = piece(group, geometry, porcelain(U, glaze.base, 0.93))
  const s = Math.min(1.32 / height, 0.61 / Math.max(...vessel.radii), 0.64)
  body.scale.setScalar(s)
  const h = s * height
  piece(
    group,
    new TorusGeometry((vessel.radii.at(-1) - 0.027) * s, 0.009, 8, 96),
    porcelain(U, glaze.rim, 0.48),
    0,
    h - 0.003,
    0,
  ).rotation.x = Math.PI * 0.5
  const p = phenotype(flower)
  const foliage = porcelain(U, p.leaf, 0.13)
  const main = new Group()
  main.add(corolla(p, { value: 1 }, 15, 21, U.flowerLight), florets(p, 420))
  const start = [0, h - 0.09, 0]
  const stems = [
    [[0.05, h + 0.27, 0], [0.33, h + 0.73, 0.055], [0.29, h + 1.19, 0.08], 0.44, -0.1],
    [[-0.06, h + 0.14, 0], [-0.53, h + 0.45, -0.16], [-0.59, h + 0.85, -0.07], 0.263, -0.79],
    [[0.02, h + 0.24, 0], [0.33, h + 0.27, 0.05], [0.47, h + 0.57, 0.22], 0.216, 0.94],
  ]
  for (const [b, c, end, r, angle] of stems) {
    const curve = new CatmullRomCurve3([start, b, c, end].map(vector))
    piece(group, new TubeGeometry(curve, 30, 0.014, 9, false), foliage)
    const bloom = main.clone()
    bloom.position.set(...end)
    bloom.scale.setScalar(r)
    bloom.rotation.set(-0.23 - Math.abs(angle) * 0.42, angle, 0.17 + angle)
    group.add(bloom)
    for (const i of [-1, 1]) {
      const foliageLeaf = leaf(p, curve.getPointAt(i > 0 ? 0.42 : 0.63), i, 0.8, 0.14, i * 0.86)
      foliageLeaf.scale.setScalar(0.6 - Math.abs(angle) * 0.24)
      group.add(foliageLeaf)
    }
  }
  return group
}

function paperSlip() {
  const sheet = makeCanvas(768, 483)
  const c = sheet.getContext('2d')
  c.fillStyle = '#cead75'
  c.fillRect(0, 0, 768, 483)
  c.fillStyle = '#564031'
  c.font = '52px "Kaiti SC","KaiTi","Songti SC",serif'
  for (const [i, text] of ['一枝窗里春常在', '半盏茶中月未沉'].entries()) {
    let j = 0
    for (const letter of text) c.fillText(letter, 596 - i * 93, 79 + 56 * j++)
  }
  c.fillStyle = '#a34330'
  c.fillRect(382, 333, 49, 49)
  c.fillStyle = '#f6ebd3'
  c.font = '36px "Songti SC",serif'
  c.fillText('月', 388, 370)
  const map = new CanvasTexture(sheet)
  map.anisotropy = 4
  map.colorSpace = 'srgb'
  return new Mesh(new PlaneGeometry(1.8, 1.14), new MeshBasicMaterial({ map }))
}
export function teaSet(U) {
  const group = new Group(),
    clay = porcelain(U, '#a45230', 0.38),
    porcelainWhite = porcelain(U, '#f4e7cb')
  const rim = porcelain(U, '#5e3521', 0.24)
  const tray = porcelain(U, '#5c3527', 0.32)
  const tea = porcelain(U, '#9f590d', 0.96)
  const pot = new Group()
  group.add(pot)
  turn(
    group,
    [
      [0, 0],
      [0.98, 0],
      [1.02, 0.042],
      [1.02, 0.078],
      [0.991, 0.084],
      [0.975, 0.066],
      [0, 0.066],
    ],
    tray,
  )
  turn(
    pot,
    [
      [0, 0],
      [0.23, 0],
      [0.25, 0.03],
      [0.246, 0.068],
      [0.323, 0.09],
      [0.405, 0.19],
      [0.42, 0.27],
      [0.397, 0.334],
      [0.339, 0.389],
      [0.23, 0.43],
      [0.208, 0.484],
      [0, 0.48],
    ],
    clay,
  )
  turn(
    pot,
    [
      [0, 0.486],
      [0.238, 0.486],
      [0.25, 0.503],
      [0.23, 0.523],
      [0.17, 0.57],
      [0.056, 0.588],
      [0, 0.61],
    ],
    clay,
  )
  piece(pot, new SphereGeometry(0.062, 32, 18), clay, 0, 0.631, 0)
  const tube = new CatmullRomCurve3(
    [
      [0.34, 0.166, 0],
      [0.52, 0.239, 0],
      [0.69, 0.472, 0],
      [0.755, 0.49, 0],
    ].map(vector),
  )
  const spout = new TubeGeometry(tube, 32, 0.083, 24, false)
  const p = spout.getAttribute('position')
  for (let j = 0; j <= 32; j++) {
    const center = tube.getPointAt(j / 32)
    for (let k = 0; k <= 24; k++) {
      const i = j * 25 + k
      const v = new Vector3()
        .fromBufferAttribute(p, i)
        .sub(center)
        .multiplyScalar(1.44 - (0.82 * j) / 32)
        .add(center)
      p.setXYZ(i, v.x, v.y, v.z)
    }
  }
  spout.computeVertexNormals()
  piece(pot, spout, clay)
  piece(pot, new SphereGeometry(0.047, 24, 12), rim, 0.736, 0.49, 0)
  const handle = new CatmullRomCurve3(
    [
      [-0.29, 0.36, 0],
      [-0.52, 0.441, 0],
      [-0.65, 0.3, 0],
      [-0.52, 0.137, 0],
      [-0.3, 0.127, 0],
    ].map(vector),
  )
  piece(pot, new TubeGeometry(handle, 48, 0.047, 12, false), clay)
  pot.position.set(0.26, 0.068, -0.23)
  pot.rotation.y = -0.37
  for (const [x, z] of [
    [-0.47, 0.23],
    [0.04, 0.62],
  ]) {
    turn(
      group,
      [
        [0, 0.071],
        [0.25, 0.071],
        [0.273, 0.096],
        [0.26, 0.111],
        [0.115, 0.1],
        [0.11, 0.114],
        [0.15, 0.135],
        [0.19, 0.22],
        [0.21, 0.289],
        [0.198, 0.289],
        [0.15, 0.17],
        [0, 0.127],
      ],
      porcelainWhite,
      x,
      0,
      z,
    )
    turn(
      group,
      [
        [0, 0.258],
        [0.186, 0.258],
      ],
      tea,
      x,
      0,
      z,
    )
    turn(
      group,
      [
        [0.202, 0.26],
        [0.204, 0.267],
      ],
      rim,
      x,
      0,
      z,
    )
  }
  return group
}
export function writingSet() {
  const group = new Group()
  const paper = paperSlip()
  paper.rotation.order = 'YXZ'
  paper.rotation.set(-Math.PI / 2, 0.22, 0)
  paper.position.set(0.2, 0.012, 0.16)
  group.add(paper)
  const pen = new Group()
  const black = new MeshBasicMaterial({ color: 0x281e19 })
  const caramel = new MeshBasicMaterial({ color: 0x996039 })
  turn(
    pen,
    [
      [0.026, 0],
      [0.029, 1.4],
    ],
    caramel,
  )
  turn(
    pen,
    [
      [0.033, -0.06],
      [0.033, 0.16],
    ],
    black,
  )
  turn(
    pen,
    [
      [0, -0.32],
      [0.036, -0.17],
      [0.031, -0.06],
    ],
    black,
  )
  pen.rotation.z = -Math.PI / 2
  pen.rotation.y = 0.54
  pen.position.set(-0.9, 0.05, 0.35)
  group.add(pen)
  return { group, paper }
}
