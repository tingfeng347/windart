// Model space is measured in 5 µm steps. The layer bands keep the front
// shell ahead of the LCD while preserving the depth of screws and buttons.
const header = `#version 300 es
precision highp float;
precision highp int;

uniform vec4 viewport; // CSS size, backing scale, depth scale
uniform float progress;
uniform vec4 visibility;
uniform int hovered;
uniform bool engraving;
`

const vertex =
  header +
  `
uniform mat4 pose[58];
flat out int layer;
flat out int part;

// Every triangle and both ends of a stroke belong to one layer. Clip
// invisible layers before rasterizing the internal parts of a closed case.
bool hiddenLayer() {
  return visibility[layer] <= .001 || (progress < 1. && progress * 1.4 < .1 * float(layer));
}

vec4 project(vec3 point) {
  vec2 ndc = (point.xy / viewport.xy - 0.5) * vec2(2., -2.);
  float depth = 0.42 * (1.5 - float(layer)) - point.z * viewport.w;
  return vec4(ndc, depth, 1.);
}
`

const fragment =
  header +
  `
flat in int layer;
flat in int part;
out vec4 color;
uniform bool paper;
const vec3 carbon = vec3(.125, .085, .065);
const vec3 gold = vec3(1., .866, .665);
const vec3 black = vec3(.052, .019, .014);
const vec3 ivory = vec3(1., .944, .832);

// Sweep a diagonal plotting head over each plate on entry.
void finish(vec4 ink) {
  if (visibility[layer] <= 0.001) discard;
  float glow = 0.;
  if (progress < 1.) {
    vec2 xy = gl_FragCoord.xy / (viewport.xy * viewport.z);
    float edge = progress * 1.4 - (1. - xy.y) - .1 * float(layer) - .1 * (1. - xy.x);
    if (edge < 0.) discard;
    glow = 1. - smoothstep(0., .052, edge);
  }
  bool selected = part == hovered || (hovered == 5 && part >= 54);
  if (engraving) {
    vec3 target = paper ? vec3(.93, .205, .024) : gold;
    float highlight = selected ? (paper ? .13 : .16) : 0.;
    color = vec4(mix(ink.rgb, target * ink.a, max(glow, highlight)), ink.a) * visibility[layer];
    return;
  }
  if (paper) {
    // Remap the premultiplied CAD ink before blending, preserving hairlines,
    // translucent glass and etched labels. The game has its own canvas.
    float density = clamp(dot(ink.rgb, vec3(.22,.68,.1)) - .07 * ink.a, 0., .87 * ink.a);
    vec3 plate = selected ? vec3(.64,.89,1.) : vec3(.935,.97,1.);
    vec3 drawing = plate * ink.a + (vec3(.015,.16,.43) - plate) * (density / .87);
    color = vec4(mix(drawing, vec3(.04,.48,.92) * ink.a, glow), ink.a) * visibility[layer];
    return;
  }
  vec3 light = glow * vec3(.5, .7, .8);
  if (selected) light += vec3(.05, .14, .18);
  color = vec4(min(vec3(ink.a), ink.rgb + ink.a * light), ink.a) * visibility[layer];
}
`

export const surfaceVertex =
  vertex +
  `
layout(location=0) in vec3 position;
layout(location=1) in vec2 atlas;
layout(location=2) in vec3 normal;
layout(location=3) in uvec3 codes;
out vec3 local;
out vec3 direction;
out vec2 uv;
flat out int finishType;

void main() {
  part = int(codes.x);
  finishType = int(codes.y);
  layer = int(codes.z);
  if (hiddenLayer()) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  local = position / 200.;
  uv = atlas / 32768.;
  direction = mat3(pose[part]) * normal;
  gl_Position = project((pose[part] * vec4(local, 1.)).xyz);
}
`

export const surfaceFragment =
  fragment +
  `
in vec3 local;
in vec3 direction;
in vec2 uv;
flat in int finishType;
uniform sampler2D printAtlas;

const vec3 cobalt = vec3(.018, .123, .371);
const vec3 ice = vec3(.63, .83, 1.);
const vec3 white = vec3(.966, .987, 1.);

// Analytic antialiasing for the diagonal scores on the edge of the mould.
// Fade toward the mean ink coverage once the grooves become subpixel.
float score(float coordinate) {
  float footprint = max(fwidth(coordinate), .001);
  float line = abs(fract(coordinate + .5) - .5);
  float stripe = 1. - smoothstep(-.5, .5, (line - .064) / footprint);
  return mix(stripe, .124, smoothstep(.3, .99, footprint));
}

// The front shell shares one print with the black bezel and the colour bar.
// Measure the inset in housing millimetres so it stays fixed on rotation.
float bezelEdge(vec2 p) {
  float r = p.x > 38.5 && p.y > 36.3 ? 9.65 : 1.78;
  vec2 q = abs(p - vec2(38.5, 36.3)) - vec2(32.52, 30.34) + r;
  return length(max(q, 0.)) - r;
}

vec4 engrave(vec4 atlas, float light, float grazing) {
  int id = finishType;
  vec3 stock = paper ? ivory : black;
  vec3 line = paper ? carbon : gold;
  // The diagonal cuts live in part space. Wider cuts describe the moulded
  // edges, finer ones pick out the key tops, cartridge and printed faces.
  float cut = score(dot(local, vec3(.86, .88, .9)));
  float fine = score(dot(local, vec3(1.13, 1.41, 1.29)));
  float grain = cut * (paper ? .15 : .59) + .064 * fine;
  float shade = clamp(.019 - .052 * light + .23 * grazing, 0., .36);
  vec3 lacquer = (paper ? vec3(.96, .216, .022) : vec3(.71, .066, .012))
                 * (.97 + .16 * light - .24 * grazing - .22 * fine);
  if (id >= 15) {
    float shine = (id == 15 ? .65 : .45) + .31 * light + .18 * cut;
    if (id == 17) shine = .025 + .095 * cut;
    if (id == 18) shine = .28 + .55 * cut;
    return vec4(mix(black, paper ? ivory : gold, clamp(shine, 0., 1.)), 1.);
  }
  if (id == 2 || id == 3 || id == 5 || id == 6 || id == 10 || id == 12) {
    vec3 wall = mix(stock, line, min(1., shade + cut * (paper ? .6 : .84)));
    if (paper && part == 1) wall = mix(carbon, lacquer, .54 + .42 * cut);
    return vec4(wall, 1.) * (id == 6 ? .53 : 1.);
  }
  bool solid = id == 4 || id == 13 || id == 14;
  if (!solid && atlas.a < .018) discard;

  // Separate the original white lettering and traces from their blue ground
  // before applying the spot colours. Do not invert translucent glass.
  float value = atlas.g / max(atlas.a, .001);
  float ink = clamp((value - .166) * 1.56, 0., 1.) * atlas.a;
  float alpha = solid ? 1. : atlas.a;
  vec3 base = mix(stock, line, min(1., shade + grain));
  if (id == 9) {
    // Solder mask with pale copper traces. ICs and connectors are separate.
    base = paper ? vec3(.929, .216, .043) * (1. - .1 * fine) : mix(black, gold, .43 * cut);
    line = paper ? ivory : gold;
    ink = clamp((value - .154) * 1.96, 0., 1.) * alpha;
  } else if (layer == 1 && (part == 19 || part == 20 || (part >= 22 && part <= 31))) {
    base = mix(black, gold, (paper ? .09 : .02) + .11 * fine);
    line = paper ? ivory : gold;
  } else if (part == 3 && (id == 4 || id == 1) && local.z > -1.8) {
    float edge = bezelEdge(local.xy);
    if (edge < 0.) {
      base = mix(black, gold, (paper ? .088 : .004) + .094 * cut + .18 * max(0., value - .1));
      line = paper ? ivory : gold;
      ink = clamp((value - .125) * 1.42, 0., 1.) * atlas.a;
    } else if (paper && local.x > 30.7 && local.x < 71.32 && local.y > 63.5
               && local.y < 71.1 && edge > 1.42) {
      line = vec3(.91, .19, .018);
    }
  } else if (id == 13) {
    if (part == 50 || part == 51) {
      float rim = length(local.xy - 5.5);
      base = lacquer + vec3(.12, .058, .026) * smoothstep(3.6, 4.6, rim);
      ink = 0.;
    } else if (part == 49) {
      base = mix(black, gold, (paper ? .09 : .01) + .14 * fine);
      line = gold;
    }
  } else if (id == 8) {
    bool band = local.x < 4.45 || (paper && local.x > 45.95);
    float knurl = score((local.x + local.y) * 1.14);
    float density = (paper ? .23 : .69) * knurl + shade + .085 * (1. - light);
    base = band ? lacquer : mix(stock, line, min(1., density));
    if (band) ink = 0.;
  } else if (id == 11 || id == 7 || part == 37) {
    base = mix(stock, line, .33 * cut + shade);
    ink = clamp((value - .12) * 1.5, 0., 1.) * alpha;
  }
  return vec4(base * alpha + (line - base) * ink, alpha);
}

void main() {
  int id = finishType;
  vec3 n = normalize(direction);
  float grazing = pow(max(0., 1. - abs(n.z)), 3.);
  float light = dot(n, normalize(vec3(-.55, -.74, .61)));
  vec4 paint = texture(printAtlas, uv, -.45);

  // Decals are readable from their printed side only.
  if ((id == 1 || id == 7 || id == 9 || id == 11) && n.z < 0.) discard;
  if (engraving) {
    finish(engrave(paint, light, grazing));
    return;
  }

  float hatch = score(dot(local, vec3(1.3, 1.3, 1.2)));
  float fine = score(dot(local, vec3(1.64, 2.16, 2.16)));
  if (id >= 15) {
    // Nickel, steel, socket interiors and knurled contacts.
    vec3 metal = mix(vec3(.228, .39, .65), white,
                     (id == 15 ? .53 : .39) + .24 * light + .19 * grazing);
    if (id == 17) metal = vec3(.006, .056, .19) * (.92 + .22 * light);
    if (id == 18) metal = mix(cobalt, ice, .43 + .28 * hatch);
    paint = vec4(metal, 1.);
  } else if (id == 4 || id == 13 || id == 14) {
    // Premultiplied screen printing over an opaque injection-moulded part.
    vec3 resin = mix(cobalt, ice, .02 + .12 * hatch + .08 * grazing);
    paint = vec4(paint.rgb + (1. - paint.a) * resin, 1.);
  } else if (id == 2 || id == 3 || id == 5 || id == 6 || id == 10 || id == 12) {
    float tint = id == 10 ? .012 + .11 * fine : .064 * max(light, 0.) + .14 * hatch;
    if (id == 3) tint += .09;
    if (id == 12) tint += .04;
    paint = vec4(mix(cobalt, ice, tint + .21 * grazing), 1.);
    if (id == 6) paint *= .53;
  } else if (id == 7) {
    paint += vec4(cobalt, 1.) * ((1. - paint.a) * .18);
  } else if (paint.a < .018) {
    discard;
  }

  paint.rgb += vec3(.106, .12, .127) * clamp(paint.g - .13 * paint.a, 0., .55);
  if (id == 4 || id == 5 || id == 8 || (id >= 12 && id <= 14)) {
    paint.rgb *= .955 + .094 * light;
    paint.rgb += vec3(.05, .08, .122) * grazing * paint.a;
  }
  if (id == 8 || id == 13) paint.rgb += .123 * ice * pow(max(light, 0.), 5.);
  if (id == 11 || id == 7) {
    vec2 pos = gl_FragCoord.xy / (viewport.xy * viewport.z);
    float band = abs(pos.x * .86 - pos.y * .48 - .19);
    paint.rgb += ice * paint.a * (.075 * (1. - smoothstep(.0, .113, band))
                 + .065 * (1. - smoothstep(.0, .006, band)));
  }
  finish(paint);
}
`

// Expand each CAD stroke to four corners in backing-pixel
// space rather than using GL_LINES, whose minimum width varies by device.
export const strokeVertex =
  vertex +
  `
layout(location=1) in vec3 endpointA;
layout(location=2) in vec3 endpointB;
layout(location=3) in uvec4 style;

out vec2 point;
flat out vec3 stroke; // length, radius and strength in backing pixels

void main() {
  vec2 corner = vec2((gl_VertexID >> 1) & 1, (gl_VertexID & 1) * 2 - 1);
  part = int(style.x);
  layer = int(style.y);
  if (hiddenLayer()) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  mat4 transform = pose[part];
  vec3 a = (transform * vec4(endpointA / 200., 1.)).xyz;
  vec3 b = (transform * vec4(endpointB / 200., 1.)).xyz;
  vec2 delta = b.xy - a.xy;
  float lengthPx = length(delta) * viewport.z;
  vec2 axis = lengthPx > .0001 ? normalize(delta) : vec2(1., 0.);
  float scale = length(transform[0].xyz);
  float diameter = float(style.w) * .005 * scale * viewport.z;
  float radius = engraving ? max(.54, .67 * diameter) : max(.29, .5 * diameter);
  float pad = min(radius, .66);
  float extension = mix(-pad, pad, corner.x);
  float sideways = (radius + .84) * corner.y;
  vec3 world = mix(a, b, corner.x);
  world.xy += (extension * axis + sideways * vec2(-axis.y, axis.x)) / viewport.z;
  world.z += .085 * scale;
  point = vec2(lengthPx * corner.x + extension, sideways);
  float strength = engraving ? min(1., float(style.z) / 194.) :
                              float(style.z) / 255. * min(1., .47 + .64 * diameter);
  stroke = vec3(lengthPx, radius, strength);
  gl_Position = project(world);
}
`

export const strokeFragment =
  fragment +
  `
in vec2 point;
flat in vec3 stroke;

void main() {
  vec2 closest = vec2(clamp(point.x, 0., stroke.x), 0.);
  float coverage = clamp(stroke.y + .5 - distance(point, closest), 0., 1.);
  vec3 tint = engraving ? (paper ? carbon : gold) : vec3(.92, .96, 1.);
  finish(vec4(tint, 1.) * (coverage * stroke.z));
}
`
