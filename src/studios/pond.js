// The pond samples the same bank as the view above it. Reflection rays are
// perturbed by capillary waves, falling rain and the visitor's last touch.
export const grainNoise = `
float hash(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float washNoise(vec2 a){
  vec2 f=fract(a), i=floor(a);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float sq(float v){return v*v;}
float pool(vec2 p){return exp(-dot(p,p));}
float band(float w,float v){return 1.-smoothstep(0.,w,abs(v));}
`

export const gardenShader = `
varying vec2 uv0;
uniform vec2 frame, pan, sun, touchPoint;
uniform vec3 props;
uniform float clock, day, gold, storm, age, winter, summer, autumn;
uniform sampler2D hills, bank, branch, lotus;
${grainNoise}
vec3 illumination(vec3 ink) {
  float value=dot(ink,vec3(.24,.61,.15));
  vec3 evening=vec3(.023,.052,.11)+value*vec3(.25,.41,.56)+ink*vec3(.02,.04,.10);
  vec3 warm=ink*vec3(1.14,.88,.66)+vec3(.06,.015,.0);
  return mix(evening,mix(ink,warm,gold*.88),day);
}
vec3 sheet(vec3 c,vec4 lay) {return mix(c,lay.rgb,lay.a);}
vec3 world(vec2 st){
  vec2 at=st+pan*vec2(.032,.012);
  float mist=smoothstep(.025,.5,at.y);
  vec3 sky=mix(mix(vec3(.44,.68,.71),vec3(.63,.69,.72),winter),vec3(.99,.96,.82),mist);
  float f=washNoise(at*vec2(6.,13.))+.37*washNoise(at*vec2(12.,68.))+.13*washNoise(at*vec2(29.,244.));
  sky=mix(sky,vec3(1.,.99,.91),.45*smoothstep(.54,1.07,f));
  vec2 sunOffset=(at-sun)*vec2(1.515,1.);
  float disk=1.-smoothstep(.043,.045,length(sunOffset));
  vec3 skyLight=illumination(sky);
  skyLight+=pool(sunOffset*6.)*mix(vec3(.13,.15,.21),vec3(.35,.21,.08),day);
  skyLight=mix(skyLight,mix(vec3(1.,.97,.84),vec3(1.,.32,.09),gold*.43),disk*day);
  // Moonrise behind the western branches. The bank and the pond sample
  // this same sky, including the reflected halo.
  vec2 moonOffset=(at-vec2(.342,.218))*vec2(1.515,1.);
  float moon=1.-smoothstep(.036,.038,length(moonOffset));
  skyLight+=(1.-day)*vec3(.31,.35,.33)*pool(moonOffset*8.);
  skyLight=mix(skyLight,vec3(1.,.96,.79),moon*(1.-day));
  vec4 ridge=texture2D(hills,at);
  ridge.rgb=illumination(ridge.rgb);
  skyLight=sheet(skyLight,ridge);
  float fog=pool(vec2((at.y-.46)*19.,0.))*(.21+.31*f);
  skyLight=mix(skyLight,illumination(vec3(.97,.98,.94)),fog);
  vec4 garden=texture2D(bank,st+pan*vec2(.095,.033));
  garden.rgb=illumination(garden.rgb);
  skyLight=sheet(skyLight,garden);
  vec2 lantern=vec2(.645,.495)-pan*vec2(.095,.033);
  vec2 offset=vec2(abs(st.x-lantern.x)-.0433,st.y-lantern.y);
  skyLight+=vec3(1.,.48,.11)*(.06+.94*(1.-day))*
    (.57*pool(offset*vec2(53.,34.))+1.83*pool(offset*vec2(219.,111.)));
  return skyLight;
}
float ripple(vec2 p,float t){
  float d=length(p);
  return cos((d-.12*t)*300.)*band(.028,d-.12*t)*exp(-1.65*t);
}
float drops(vec2 q,float t){
  vec2 p=q*vec2(14.,31.);
  vec2 id=floor(p);
  float seed=hash(id);
  vec2 center=.35+.3*vec2(seed,hash(id+.4));
  float a=fract(t*.94+seed);
  float r=length(fract(p)-center);
  return band(.035,r-.36*a)*(1.-a)*smoothstep(.05,.18,a);
}
float fishShape(vec2 v) {
  float x=v.x,y=abs(v.y);
  float body=length(vec2((x-.02)*1.32,y*(5.5-2.9*x)));
  float fin=length(vec2((x+.84+1.15*y)*6.9,(y-.092)*8.));
  float tail=length(vec2((x+.65)*5.7,y*14.));
  float fins=length(vec2((x-.39+1.44*y)*6.,(y-.227)*10.4));
  float scale=1.-smoothstep(.94,1.08,min(body,tail));
  return max(scale,.78*(1.-smoothstep(.84,1.13,min(fin,fins))));
}
vec3 carp(vec2 q,vec3 water,float i) {
  float t=clock*(.22+i*.053)+i*1.87+.6;
  vec2 center=vec2(.51+.126*sin(t),.749+.042*cos(t*1.34+i));
  vec2 tap=clamp(touchPoint,vec2(.27,.652),vec2(.73,.851));
  float lure=smoothstep(0.,1.8,age)*(1.-smoothstep(3.,7.,age));
  center=mix(center,tap+vec2(sin(i*2.),cos(i*2.))*.031,lure*.84);
  vec2 axis=normalize(vec2(cos(t),-.657*sin(t*1.34+i))+.0001);
  vec2 d=(q-center)*vec2(1.,1.47)*mix(26.,33.,i*.39);
  if(dot(d,d)>2.)return water;
  vec2 v=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
  v.y+=sin(clock*3.+v.x*3.+i)*.24*sq(clamp(.27-v.x,0.,1.));
  float a=fishShape(v);
  float mottled=washNoise(v*3.7+i);
  vec3 koi=mix(vec3(.97,.25,.049),vec3(1.,.95,.74),smoothstep(.48,.55,mottled));
  if(i>1.5)koi=mix(vec3(.94,.55,.11),vec3(1.,.88,.41),mottled);
  koi*=1.-.44*smoothstep(.052,.23,abs(v.y));
  koi+=vec3(.14,.11,.076)*pool(vec2((v.x-.25)*2.,v.y*16.));
  koi*=1.-.83*pool(vec2(v.x-.51,abs(v.y)-.12)*23.);
  water*=1.-.36*fishShape(v-vec2(.01,-.13));
  return mix(water,illumination(koi),a*.86);
}
vec3 pond(vec2 q,float shore){
  float d=q.y-shore;
  float rain=storm*(1.-winter)*(1.-autumn)*(1.-summer);
  float ageWave=ripple((q-touchPoint)*vec2(1.,1.75),age);
  float speckle=drops(q,clock)+drops(q+.537,clock*.91);
  float roughness=washNoise(vec2(q.x*109.+clock*.36,q.y*693.+clock*.88))-.5;
  float wake=sin(490.*d+9.*sin(q.x*59.)-clock*1.9)*.0025+roughness*.019;
  wake+=.016*ageWave;
  float shift=wake*(.21+smoothstep(0.,.24,d));
  vec2 ray=vec2(q.x+shift*.31,shore-d+shift);
  vec3 reflection=world(ray);
  float depth=smoothstep(0.,.22,d);
  vec3 bottom=illumination(mix(vec3(.35,.56,.51),vec3(.048,.248,.222),depth));
  vec3 color=mix(reflection,bottom,.34+depth*.37);
  color=carp(q+shift*.11,color,0.);
  color=carp(q+shift*.1,color,1.);
  color=carp(q+shift*.12,color,2.);
  color+=vec3(.58,.85,.92)*(.13*ageWave+.29*rain*speckle+.053*roughness);
  color+=pow(max(0.,roughness*2.),9.)*.6*pool(vec2(18.*(q.x-sun.x),0.))*vec3(1.,.81,.57);
  if(summer>.5){
    vec4 pads=texture2D(lotus,vec2(q.x+sin(clock*.7)*.0017,d*3.02));
    pads.rgb=illumination(pads.rgb);
    color=sheet(color,pads);
  }
  return color;
}
vec3 weather(vec2 q, vec3 c) {
  if(storm<.5)return c;
  if(winter>.5 || autumn>.5 || summer>.5) {
    for(int j=0;j<3;j++) {
      float layer=float(j);
      vec2 p=q*vec2(19.,11.)/(1.+layer*.3);
      p.y-=clock*(.48+.19*layer)*(1.-1.3*summer);
      p.x+=clock*.22+.3*sin(p.y+clock*.64);
      vec2 id=floor(p);
      float k=hash(id);
      vec2 uv=fract(p)-.15-.7*vec2(k,hash(id+.67));
      if(summer>.5) {
        float glow=pool(uv*22.)+.18*pool(uv*8.);
        c+=vec3(.97,1.,.31)*glow*sq(sin(19.*k+clock))*(1.-.68*day)*step(.42,k);
      } else if(autumn>.5) {
        uv.x+=sin(84.*k+clock)*uv.y;
        c=mix(c,vec3(.97,.46,.14),.87*pool(uv*vec2(26.,15.))*step(.72,k));
      } else {
        c+=vec3(.84,.96,1.)*pool(uv*(36.-layer*7.))*(.32+k*.67);
      }
    }
  } else {
    vec2 p=vec2(q.x+.094*q.y,q.y)*vec2(73.,9.);
    for(int j=0;j<2;j++){
      vec2 pos=p+vec2(3.1,clock*(-6.-float(j)*2.5));
      float k=hash(floor(pos));
      c+=vec3(.88,.95,1.)*band(.056,fract(pos.x)-k)*band(.24,fract(pos.y)-.5)*.31*k;
      p*=1.36;
    }
  }
  return c;
}
vec3 desk(vec2 p){
  vec2 g=vec2(p.x,(-p.y-1.68)*4.1);
  float warp=washNoise(g*vec2(.44,4.1));
  float grain=washNoise(vec2(g.x*1.4,g.y*69.+warp*13.));
  float vein=.5+.5*sin(g.y*51.+warp*11.+washNoise(g)*17.);
  float plank=smoothstep(.975,1.,fract(g.y*.83));
  vec3 wood=mix(vec3(.12,.055,.033),vec3(.42,.225,.117),.27*warp+.46*grain+.27*vein);
  wood*=.68+.32*day;
  wood+=(.12+.31*day)*vec3(.94,.83,.69)*pool(g*vec2(.39,.36))*smoothstep(0.,.55,g.y)*(.24+grain*.89);
  wood-=.062*plank+.072*exp(-g.y*2.8);
  vec2 a=g-vec2(props.x,1.28);
  vec2 b=g-vec2(props.y,1.56);
  float shadow=pool((a-vec2(-.25,.28))/vec2(.77,.66));
  shadow+=pool((b+vec2(.13,-.15))/vec2(1.12,.45));
  shadow+=1.35*pool(a/vec2(.33,.29));
  wood*=clamp(1.-.65*shadow,.24,1.);
  return wood;
}
void main() {
  vec2 p=uv0*frame*.5;
  vec2 framePos=vec2(p.x,p.y/.97014-.45);
  float r=length(framePos);
  vec3 c;
  if(p.y< -1.68) {
    c=desk(p);
  } else if(r<2.82) {
    vec2 q=vec2(.5+p.x/8.6,.5+(.45-p.y)/5.676);
    float shoreline=.60-pan.y*.033;
    c=q.y>shoreline?pond(q,shoreline):world(q);
    vec2 swaying=q+pan*vec2(.135,.046)+vec2(sin(clock*.59+q.y*10.),cos(clock*.47+q.x*7.))*.0018;
    vec4 bough=texture2D(branch,swaying);
    bough.rgb=illumination(bough.rgb);
    c=weather(q,sheet(c,bough));
    c*=1.-.17*smoothstep(2.49,2.84,r);
  } else {
    float m=texture2D(branch,uv0*vec2(.61,-.43)+.5,3.).a;
    float fib=washNoise(p*vec2(120.,73.));
    vec3 tint=mix(vec3(.62,.361,.168),vec3(.83,.743,.58),day);
    c=tint*(.72+.07*fib-.31*m-.22*abs(uv0.y));
    c*=.6+.4*smoothstep(2.78,3.27,r);
    c*=1.-.34*smoothstep(.48,1.,abs(uv0.x));
  }
  c*=1.-.31*smoothstep(.72,1.37,length(uv0));
  c+=.038*(hash(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(c,1.);
}
`
