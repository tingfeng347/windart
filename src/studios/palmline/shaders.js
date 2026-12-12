export const quadVertex = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
  uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(uv * 2.0 - 1.0, 1.0, 1.0);
}`

export const meshVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 rgba;
layout(location=3) in vec2 texcoord;
uniform mat4 model, viewProj;
uniform vec4 clock;
out vec3 world, surface, albedo;
out vec2 uv;
flat out int kind;
void main(){
  vec4 pos = model * vec4(point, 1.0);
  kind = int(rgba.a + 0.5);
  if(kind == 11){
    float wind = clock.x * 1.7 + pos.x * .73 + pos.z * .29;
    pos.xz += vec2(.095, .045) * texcoord.y * (sin(wind) + .48*sin(wind*2.1));
    pos.y += .085 * texcoord.y * cos(wind * 1.3);
  }
  world = pos.xyz;
  surface = mat3(model) * normal;
  albedo = rgba.rgb / 255.0;
  uv = texcoord;
  gl_Position = viewProj * pos;
}`

export const depthFragment = `#version 300 es
precision highp float;
flat in int kind;
in vec2 uv;
uniform sampler2D leaf;
void main(){
  if(kind == 11 && texture(leaf, uv).a < .42) discard;
  if(kind == 14 || kind >= 24) discard;
}`

const sky = `
uniform sampler2D sunset, daylight;
uniform vec3 sun;
uniform vec4 clock;
float hash(vec2 key){
  vec3 seed = fract(vec3(key.xyx) * vec3(.1031,.1030,.0973));
  seed += dot(seed, seed.yzx + 33.33);
  return fract((seed.x + seed.y) * seed.z);
}
vec3 horizon(){
  return mix(mix(vec3(1.0,.77,.58),vec3(.73,.88,.96),clock.y), vec3(.17,.23,.29), clock.z);
}
vec3 skyLight(vec3 ray){
  float longitude = (atan(ray.x, -ray.z) - atan(sun.x, -sun.z)) * .15915494;
  float latitude = .5 - asin(clamp(ray.y,-1.,1.)) * .31830989;
  vec3 evening = texture(sunset,vec2(longitude + .608, latitude)).rgb;
  vec3 noon = texture(daylight,vec2(longitude + .593, latitude)).rgb;
  float facing = max(dot(ray, sun),0.);
  float edge = 1. - smoothstep(.0,.56,ray.y);
  vec3 dusk = evening * vec3(.79,1.06,1.25) + vec3(.00,.094,.125);
  dusk += vec3(.49,.107,-.008) * edge + vec3(.15,.046,-.04) * pow(facing, 9.);
  dusk = mix(dusk,vec3(1.,.63,.51),edge * .19);
  dusk = mix(dusk, noon * vec3(.66,1.16,1.24) + vec3(.06,.12,.15), .57 * smoothstep(.02,.45,ray.y) * (1.-pow(facing, 9.)));
  vec3 daytime = noon * vec3(.87,1.13,1.21) + vec3(.01,.05,.055);
  vec3 color = mix(dusk,daytime,clock.y);
  color += vec3(1.,.88,.57) * (.46 * pow(facing,320.) + 2. * smoothstep(.99978,.99985,facing));
  vec3 night = vec3(.026,.081,.124) + evening * vec3(.072,.082,.125);
  night += vec3(.19,.071,.03) * edge * edge;
  float stars = smoothstep(.9975,1.,hash(floor(vec2(longitude, latitude) * vec2(2000.,1200.))));
  night += smoothstep(.05,.42, ray.y) * stars * .52;
  float moon = max(0.,dot(ray, normalize(vec3(.32,.45,-.91))));
  night += vec3(.8,.95,1.) * (.18 * pow(moon, 290.) + 1.3 * smoothstep(.99976,.99979,moon));
  color = mix(color, night, clock.z);
  return mix(horizon(),color,smoothstep(-.045,.075,ray.y));
}`

export const skyFragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform mat3 basis;
${sky}
void main(){
  vec3 ray = normalize(basis * vec3(uv * 2.0 - 1.0, 1.0));
  result = vec4(skyLight(ray),1.0);
}`

export const meshFragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world, surface, albedo;
in vec2 uv;
flat in int kind;
out vec4 result;
uniform sampler2D asphalt, roadNormal, roughness, sand, bark, leaf, signs;
uniform sampler2DShadow shadows;
uniform samplerCube city;
uniform mat4 lightProj;
uniform vec3 eye;
uniform vec4 vehicle, effects;
uniform float shadowPixel;
${sky}

float visibility(vec3 normal){
  vec3 depth = (lightProj * vec4(world + normal * .035, 1.)).xyz * .5 + .5;
  float limit = max(abs(depth.x-.5),abs(depth.y-.5));
  if(limit >= .5 || clock.z > .985) return 1.;
  depth.z -= .00008 + .00013 * (1.0 - max(0.,dot(normal,sun)));
  vec2 texel = vec2(shadowPixel * .69, 0.);
  float lit = texture(shadows,depth + texel.xyy) + texture(shadows,depth - texel.xyy);
  lit += texture(shadows,depth + texel.yxy) + texture(shadows,depth - texel.yxy);
  return mix(.25 * lit,1.,smoothstep(.4,.5,limit));
}

vec3 water(vec3 ray, float distanceToEye){
  vec2 ripple = world.xz * vec2(.26,.48);
  vec2 swell = vec2(clock.x * .22, .12 * sin(world.z*.24 + clock.x));
  vec2 wave = texture(roadNormal, ripple * .084 + swell * .17).rg;
  wave += texture(roadNormal, ripple.yx * .164 - swell * .28).gr;
  wave = (wave-1.) * .39 + vec2(.045*cos(ripple.x*3.1+clock.x*2.), .02*cos(ripple.y));
  vec3 normal = normalize(vec3(wave.x,1.,wave.y));
  vec3 bounce = reflect(ray,normal);
  float glint = pow(max(dot(bounce,sun),0.), 425.);
  float fresnel = pow(1.-abs(ray.y),5.0);
  float shore = world.x - 68. + sin(world.z*.85 + clock.x) * .35 + sin(world.z*.21 - clock.x*.85) * .65;
  float foam = smoothstep(.59,1.,texture(sand,world.xz / 6. + swell*.2).r + .35) * (1.-smoothstep(.0,3.,shore));
  foam += .37 * smoothstep(.85,1.,cos(shore*2.3 + clock.x*1.9 + wave.x*10.)) * (1.-smoothstep(1.,9.,shore));
  vec3 sea = mix(vec3(.11,.82,.77),vec3(.018,.35,.49),smoothstep(0.,45.,shore));
  sea = mix(sea,skyLight(bounce),.12 + .49*fresnel) + glint * vec3(1.,.82,.58) + foam * .58;
  return mix(sea * (1.-.76*clock.z), horizon(), smoothstep(90.,780.,distanceToEye));
}

void main(){
  float distanceToEye = length(world-eye);
  vec3 ray = (world-eye) / distanceToEye;
  vec3 normal = normalize(surface);
  if(dot(ray,normal)>0.) normal = -normal;
  vec3 base = albedo;
  float gloss = 0.;
  float variation = 0.;
  float lightAmount = 0.;
  bool pavement = kind == 20 || kind == 24 || kind == 25;
  bool window = kind == 8 || kind == 10;
  vec2 facade = vec2(abs(normal.x) > .5 ? world.z : world.x,world.y);
  if(kind == 27 || kind == 28){
    float weight = 1. - smoothstep(.38,1.,length(uv*2.-1.));
    result = vec4(albedo,kind == 27 ? weight * .63 : .55);
    return;
  }
  if(kind == 23){
    result = vec4(water(ray,distanceToEye),1.);
    return;
  }
  if(kind == 11){
    vec4 frond = texture(leaf,uv);
    if(frond.a < .48) discard;
    base *= frond.rgb * 1.2;
  } else if(kind == 13){
    base *= texture(bark,facade * vec2(.96,.55)).rgb * 1.83;
  } else if(kind == 14){
    vec4 sign = texture(signs,uv);
    if(sign.a < .38) discard;
    base = sign.rgb;
    lightAmount = .23 + .8 * clock.z;
  } else if(kind == 9){
    base *= .89 + .30 * texture(asphalt,facade * .42).r;
  } else if(window){
    vec2 frame = facade / vec2(2.4,3.4);
    variation = hash(floor(frame));
    if(kind == 10){
      vec2 border = abs(fract(frame) - .5);
      float divider = smoothstep(.466,.49,border.x) + smoothstep(.427,.465,border.y);
      if(divider > .5){
        window = false;
        base *= 1.23;
      }
    }
  } else if(pavement){
    vec2 coord = mat2(.978,.208,-.208,.978) * world.xz / 6.9;
    vec3 detail = texture(asphalt,coord).rgb;
    vec3 bump = texture(roadNormal,coord).rgb * 2.-1.;
    float patches = texture(asphalt,world.zx * .054).r;
    normal = normalize(vec3(bump.x * .25,1.,bump.y * .25));
    if(kind == 20){
      base *= (.73 * detail + .27 * patches) * vec3(.87,.94,1.01);
      gloss = max(0.,1.-texture(roughness,coord).r) * .44;
      float lane = min(abs(world.x),abs(mod(world.x + 175.,110.)-55.));
      float track = smoothstep(.23,.65,abs(mod(lane,4.2)-2.1));
      base *= mix(1.,.94+.06*track,1.-smoothstep(6.,11.,abs(world.x)));
    } else {
      base *= .73 + .63*detail.r;
    }
  } else if(kind == 21){
    vec2 coord = world.xz * .65;
    vec2 groove = abs(fract(coord) - .5);
    float seam = smoothstep(.486,.5,max(groove.x,groove.y));
    base *= .81 + .33 * texture(asphalt,world.xz*.64).r + .09 * hash(floor(coord)) - .25 * seam;
  } else if(kind == 22){
    base *= .57 + .93 * texture(sand,world.xz / 12.).r;
    base *= 1. - .3*smoothstep(61.,68.,world.x + .6*cos(world.z + clock.x));
  }
  float shade = visibility(normal);
  float intensity = max(0.,dot(normal,sun));
  if(kind == 11 || kind == 12) intensity = .36 + .64*abs(dot(normal,sun));
  vec3 fill = mix(vec3(.43,.355,.33),vec3(.57,.68,.80),normal.y*.5+.5);
  fill += .065 * clock.y;
  vec3 key = mix(vec3(1.07,.69,.39),vec3(.65,.62,.53),clock.y);
  vec3 illumination = fill + key * intensity * shade;
  illumination = mix(illumination,vec3(.255,.308,.39)+max(0.,normal.y)*.07,clock.z);
  if(clock.z>.02){
    float lightPole = length(vec2(abs(world.x)-9.75,mod(world.z+7.,27.5)-13.75));
    float hotSpot = 1. - smoothstep(2.,11.,lightPole);
    illumination += vec3(.45,.35,.17)*clock.z*hotSpot*(1.-smoothstep(4.,12.,world.y));
    float storefront = 1.-smoothstep(1.,9.,abs(world.x+15.));
    illumination += mix(vec3(.09,.38,.31),vec3(.49,.08,.025),.5+.5*sin(world.z*.39))*clock.z*storefront*(1.-smoothstep(3.,9.,world.y));
  }
  vec3 bounce = reflect(ray,normal);
  float rim = 1. - max(0.,dot(-ray,normal));
  float spec = max(0.,dot(bounce,sun));
  vec3 glint = vec3(1.,.85,.67) * shade * (1.-clock.z);
  vec3 color = base * illumination;
  if(kind == 1 || kind == 2 || kind == 3){
    vec3 surroundings = textureLod(city,bounce,kind == 3 ? 1.8 : .35).rgb;
    if(kind == 1){
      color *= 1.19 + .19 * pow(rim,2.);
      color = mix(color,surroundings,.085 + .56 * pow(rim,3.));
      color += surroundings * surroundings * (.09 + .28 * rim) + glint * (1.3 * pow(spec,210.) + .29 * pow(spec,24.));
    } else if(kind == 2){
      color = color*.46 + surroundings * (.34 + .52*pow(rim,2.3)) + glint * pow(spec,370.);
    } else {
      color = color*.66 + surroundings * (.23 + .19 * rim) + glint * .7 * pow(spec,70.);
    }
  } else if(window){
    vec3 skyColor = skyLight(normalize(bounce + vec3(0.,.055,0.)));
    color = mix(color,skyColor * vec3(.65,.84,.91),.27 + .34*rim) * (.83+.23*variation);
    color += .3 * glint * pow(spec,42.);
    if(variation > .72) color += vec3(1.,.76,.43) * clock.z * (.37 + .49*variation);
  } else if(pavement || kind == 21){
    vec2 relative = world.xz-vehicle.xy;
    vec2 local = vec2(dot(relative,vehicle.zw), dot(relative,vec2(vehicle.w,-vehicle.z)));
    float underCar = length(vec2(local.x * .78,local.y * .4));
    color *= .28 + .72 * smoothstep(.47,1.35,underCar);
    color += glint * gloss * (.4*pow(spec,9.) + .84*pow(spec,82.));
    if(clock.z > .01){
      float beam = 1.-smoothstep(.38,1.,abs(local.x)/max(1.,1.3+local.y*.28));
      color += vec3(.91,.88,.72) * clock.z * beam * smoothstep(1.25,2.4,local.y) * (1.-smoothstep(3.,21.,local.y)) * .58;
      float lamp = length(vec2(abs(world.x)-9.75,mod(world.z+7.,27.5)-13.75));
      color += vec3(.12,.095,.046) * clock.z * (1.-smoothstep(0.,11.,lamp));
      vec2 tail = vec2((abs(local.x)-.71)*1.43,local.y+2.35);
      color += vec3(.39,.012,.007)*clock.z*exp(-dot(tail,tail)*1.36);
    }
  } else if(kind == 4 || kind == 7 || kind == 15){
    lightAmount = kind == 4 ? 1.14 : .15 + 1.25 * clock.z;
  } else if(kind == 5){
    color = base * vec3(1.18,1.14,1.) + vec3(.18,.009,.005) + vec3(.61,.16,.08) * effects.x;
  } else if(kind >= 16 && kind <= 19){
    bool lit = (kind == 16 || kind == 19) == (clock.w > .5);
    color = lit ? base*1.44 : base*.13;
  } else if(kind == 26){
    color = base * 1.23;
  }
  color = mix(color,base * 1.12,lightAmount);
  float fog = 1.-exp(-distanceToEye*(.00135+.00077*clock.z)*(.74+.26*max(0.,dot(ray,sun))));
  fog = max(fog,smoothstep(465.,860.,distanceToEye));
  color = mix(color,horizon(),fog);
  result = vec4(color,1.);
}`

export const captureFragment = `#version 300 es
precision highp float;
in vec3 world, surface, albedo;
in vec2 uv;
flat in int kind;
out vec4 result;
uniform vec3 eye, sun;
uniform vec4 clock;
uniform sampler2D leaf, signs;
void main(){
  vec3 base = albedo;
  if(kind == 11 && texture(leaf,uv).a < .4) discard;
  if(kind == 14){
    vec4 sign = texture(signs,uv);
    if(sign.a < .4) discard;
    base = sign.rgb;
  }
  if(kind == 20) base = vec3(.29,.29,.3);
  if(kind == 23) base = vec3(.1,.6,.71);
  vec3 normal = normalize(surface);
  if(dot(normal,world-eye) > 0.) normal = -normal;
  vec3 color = base * (.48 + vec3(1.,.81,.54) * max(0.,dot(normal,sun)));
  if(kind == 4 || kind == 14 || kind == 15) color = base;
  else color *= 1.-.63*clock.z;
  result = vec4(color,1.);
}`

export const postFragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform sampler2D image;
uniform highp sampler2D depthMap;
uniform vec2 pixel;
uniform vec4 flare;
uniform float quality,night;
float lum(vec3 sampleColor){return dot(sampleColor,vec3(.299,.587,.114));}
float linearDepth(vec2 coord){return .18/(1.000144-texture(depthMap,coord).r);}
float occlusion(vec2 offset,float depth){
  float left = linearDepth(uv + offset);
  float right = linearDepth(uv - offset);
  float slope = .024 * depth;
  float close = max(depth - left,depth - right);
  float curvature = abs(left + right - 2. * depth);
  return smoothstep(.015*slope,.38*slope,min(close,curvature)) * (1.-smoothstep(.38,1.5,close));
}
vec3 antialias(vec3 center){
  vec3 north = texture(image,uv+vec2(0.,pixel.y)).rgb;
  vec3 south = texture(image,uv-vec2(0.,pixel.y)).rgb;
  vec3 west = texture(image,uv-vec2(pixel.x,0.)).rgb;
  vec3 east = texture(image,uv+vec2(pixel.x,0.)).rgb;
  float middle = lum(center);
  vec2 edge = vec2(lum(north)-lum(south),lum(west)-lum(east));
  float amount = max(abs(edge.x),abs(edge.y));
  if(amount < .07) return center;
  vec2 stepUV = pixel * edge / (amount + .03);
  vec3 along = .5 * (texture(image,uv+stepUV*.64).rgb + texture(image,uv-stepUV*.64).rgb);
  float weight = smoothstep(.07,.24,amount) * (1.-smoothstep(.12,.38,abs(middle-lum(along))));
  return mix(center,along,.64*weight);
}
vec3 bright(vec2 offset){
  vec3 glow = texture(image,uv+offset*pixel).rgb;
  return glow * smoothstep(.67,.97,max(glow.r,max(glow.g,glow.b)));
}
void main(){
  vec3 color = texture(image,uv).rgb;
  float depth = linearDepth(uv);
  if(quality > .5){
    color = antialias(color);
    if(night > .05){
      vec3 glow = vec3(0.);
      for(int tap=0;tap<12;tap++){
        float angle = float(tap)*2.39996;
        vec2 dir = vec2(cos(angle),sin(angle));
        glow += bright(dir*(1.55+float(tap)*.43)) + .56*bright(dir*11.);
      }
      color += glow * night * .033;
    }
    if(depth < 54.){
      vec2 delta = pixel * clamp(62./depth,2.,11.);
      float ao = occlusion(delta*vec2(.88,.32),depth) + occlusion(delta*vec2(-.34,.91),depth);
      ao += occlusion(delta*vec2(.35,.31),depth) + occlusion(delta*vec2(-.27,.28),depth);
      color *= 1.-ao*.066;
    }
  }
  vec2 center = uv-.5;
  vec2 sunPos = flare.xy;
  if(flare.z > .001){
    vec2 toSun = (uv-sunPos) * vec2(flare.w,1.);
    float strength = flare.z * smoothstep(.9998,1.,texture(depthMap,sunPos).r);
    float distanceToSun = length(toSun);
    color += vec3(1.,.49,.16)*strength*(.16*exp(-3.8*distanceToSun) + .18*exp(-18.*distanceToSun));
    vec2 ghost = (center + (sunPos-.5)*.58) * vec2(flare.w,1.);
    color += vec3(.047,.076,.039) * strength * (1.-smoothstep(.043,.052,length(ghost)));
    color += vec3(.075,.039,.023)*strength*exp(-18.*length(ghost+(sunPos-.5)*.56));
  }
  color = (color-.47)*1.064+.47;
  color = mix(vec3(lum(color)),color,1.105);
  color *= 1.025-.39*dot(center,center);
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
  result = vec4(color + (grain-.5)*.009,1.);
}`
