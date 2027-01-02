import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { ident, type Ident } from "./ident";
import { conform, hidden, prepare, worlds, type Frame, type FilmSet } from "./sets";

// Shadow tint, highlight tint and saturation: the colour timing of each act.
const looks: [number[], number[], number][] = [
  [[-0.012, 0.0, 0.035], [1.0, 1.01, 1.06], 1.06],
  [[0.01, 0.0, 0.03], [1.03, 1.0, 0.95], 1.1],
  [[0.0, -0.005, 0.03], [1.02, 1.01, 1.0], 1.08],
  [[-0.01, 0.01, 0.04], [0.99, 1.01, 1.04], 1.1],
  [[0.01, -0.01, 0.045], [1.05, 0.98, 1.04], 1.12],
  [[-0.008, 0.004, 0.03], [1.0, 1.01, 1.05], 1.05],
  [[0.012, 0.0, 0.025], [1.04, 1.0, 0.94], 1.1],
  [[0.0, 0.006, 0.05], [1.07, 1.0, 0.9], 1.14],
  [[0.004, 0.0, 0.035], [1.06, 1.0, 0.94], 1.08],
];

// How much falls out of focus in each act, as a share of the picture's height.
const aperture = [0.0022, 0.003, 0.003, 0.0026, 0.0026, 0.003, 0.002, 0.009, 0.002];
// Where it rains in the thriller cut.
const weather = [0.55, 0, 0, 0, 0, 0.25, 0, 1, 0.5];

const vertexShader = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// Each act hands over to the next through its own cut, chosen by `mode`.
const cut = {
  uniforms: {
    tA: { value: null },
    tB: { value: null },
    t: { value: 0 },
    mode: { value: 0 },
    aspect: { value: 1 },
    span: { value: 1 },
  },
  vertexShader,
  fragmentShader: `
varying vec2 vUv; uniform sampler2D tA,tB; uniform float t,aspect,span; uniform int mode;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 A(vec2 p){ return texture2D(tA,clamp(p,.001,.998)*span).rgb; }
vec3 B(vec2 p){ return texture2D(tB,clamp(p,.001,.998)*span).rgb; }
// Distance to the nearest ice cell and that cell's id.
vec3 ice(vec2 p){
  vec2 n=floor(p),f=fract(p); float best=9.,second=9.; vec2 id=n;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y),o=vec2(hash(n+g),hash(n+g+17.3)); float d=length(g+o-f);
    if(d<best){ second=best; best=d; id=n+g; } else if(d<second) second=d;
  }
  return vec3(id,second-best);
}
void main(){
  vec2 uv=vUv, c=uv-.5, q=vec2(c.x*aspect,c.y); float d=length(q), swell=1.-abs(2.*t-1.);
  vec3 col;
  if(t<=0.){ col=A(uv); }
  else if(mode==0){ // through the glass
    float r=t*t*1.5; vec3 a=vec3(0.);
    for(int i=0;i<8;i++) a+=A(.5+c*(1.-.5*t-float(i)*.035*t));
    float edge=smoothstep(r-.16,r,d), rim=edge*(1.-smoothstep(r,r+.05,d));
    col=mix(B(.5+c*(1.+.35*(1.-t))-normalize(c+1e-4)*rim*.12*smoothstep(.0,.3,d)),a/8.,edge)+vec3(.35,.65,1.)*rim*1.3*swell;
  } else if(mode==1){ // ripple out from the face
    vec2 o=normalize(c+1e-4)*sin(d*34.-t*22.)*.035*swell;
    col=mix(A(uv+o),B(uv-o),smoothstep(.0,.35,t*1.5-d*.55-.1));
  } else if(mode==2){ // freeze over
    vec3 v=ice(q*11.); float on=hash(v.xy)*.35+(1.-uv.y)*.5; float k=smoothstep(on,on+.13,t);
    vec2 o=(vec2(hash(v.xy+3.),hash(v.xy+9.))-.5)*.14*sin(k*3.14159);
    col=mix(A(uv+o),B(uv+o),step(.5,k))+vec3(.55,.8,1.)*(1.-smoothstep(0.,.07,v.z))*sin(k*3.14159)*.9;
  } else if(mode==3){ // sliding doors
    float side=sign(c.x), open=t*t*(3.-2.*t)*.5, gap=abs(c.x)-open;
    col=gap>0.?A(vec2(uv.x-side*open,uv.y)):B(.5+c*(1.25-.25*t));
    col+=vec3(.35,.4,1.)*exp(-abs(gap)*70.)*2.*swell;
  } else if(mode==4){ // power cut
    float row=floor(uv.y*26.), beat=floor(t*16.), h=hash(vec2(row,beat));
    float o=(h-.5)*.35*swell*step(.45,hash(vec2(beat,row+4.)));
    col=h<t*1.15-.08?B(uv+vec2(o,0.)):A(uv+vec2(o,0.));
    col*=1.-.8*swell*step(.62,hash(vec2(beat,2.)));
  } else if(mode==5){ // key by key
    vec2 n=vec2(floor(9.*aspect/1.6),9.); vec2 id=floor(uv*n),f=fract(uv*n)-.5;
    float lag=(id.x/n.x+1.-id.y/n.y)*.3+hash(id)*.1; float k=clamp((t-lag)/.3,0.,1.);
    float s=abs(cos(k*3.14159)); vec2 b=abs(f); float inside=step(max(b.x,b.y),s*.5);
    vec2 p=(id+.5+f/max(s,.04))/n;
    col=mix(vec3(.012,.06,.5),k<.5?A(p):B(p),inside);
  } else if(mode==6){ // speed smear
    float row=hash(vec2(floor(uv.y*70.),1.)); vec3 a=vec3(0.),b=vec3(0.);
    for(int i=0;i<9;i++){ float o=float(i)/9.*swell*.42; a+=A(uv+vec2(o,0.)); b+=B(uv-vec2(o,0.)); }
    col=mix(a,b,smoothstep(0.,.22,t*1.5-(1.-uv.x)-row*.24))/9.;
  } else { // into the sun
    float k=smoothstep(.0,.5,t); vec3 sun=vec3(1.,.48,.16);
    col=t<.5?mix(A(.5+c*(1.-.25*k)),sun*1.1,smoothstep(0.,1.,k*1.9-d)):mix(B(uv),sun*1.1,1.-smoothstep(.5,.95,t));
  }
  gl_FragColor=vec4(col,1.);
}`,
};

// Only what is brighter than white glows. White glints glow less than the spark does.
const glowDown = {
  uniforms: { map: { value: null }, hop: { value: new T.Vector2() }, span: { value: 1 }, first: { value: 0 } },
  vertexShader,
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec2 hop; uniform float span,first;
vec3 tap(vec2 o){ vec3 c=texture2D(map,clamp(vUv+o*hop,.001,.998)*span).rgb; if(first<.5) return c;
  c=min(max(c,0.),60.); // max() also turns an undefined pixel into black, before it can spread.
  c*=1.1/max(1.1,min(c.r,min(c.g,c.b))); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(1.05,1.9,l)/(1.+l*.12); }
void main(){ gl_FragColor=vec4((tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25,1.); }`,
};
const glowUp = {
  uniforms: { map: { value: null }, hop: { value: new T.Vector2() }, power: { value: 1 } },
  vertexShader,
  blending: T.AdditiveBlending,
  transparent: true,
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec2 hop; uniform float power;
vec3 t(float x,float y){ return texture2D(map,vUv+vec2(x,y)*hop).rgb; }
void main(){ vec3 c=t(0.,0.)*4.+(t(1.,0.)+t(-1.,0.)+t(0.,1.)+t(0.,-1.))*2.+t(1.,1.)+t(-1.,1.)+t(1.,-1.)+t(-1.,-1.);
  gl_FragColor=vec4(c/16.*power,1.); }`,
};
// Where surfaces meet, less light gets in. Opposite pairs of samples cancel on flat ground, so no normals are needed.
const contact = {
  uniforms: { tDepth: { value: null }, span: { value: 1 }, aspect: { value: 1 }, lens: { value: 1 } },
  vertexShader,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDepth; uniform float span,aspect,lens;
float away(vec2 p){ float z=texture2D(tDepth,clamp(p,.001,.998)*span).r*2.-1.; return 26./(260.05-z*259.95); }
void main(){ float z=away(vUv), sum=0., turn=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
  float reach=min(.34*lens/z,.06);
  for(int i=0;i<5;i++){ float a=turn+float(i)*1.2566, r=reach*(.25+.75*fract(float(i)*.618+turn));
    vec2 o=vec2(cos(a)/aspect,sin(a))*r; float d=2.*z-away(vUv+o)-away(vUv-o);
    sum+=clamp(d*3.-.004*z*z,0.,1.)*smoothstep(1.4,.3,d); }
  gl_FragColor=vec4(vec3(1.-sum*.15*smoothstep(26.,13.,z)),1.); }`,
};

const grade = {
  uniforms: {
    tDiffuse: { value: null },
    tGlow: { value: null },
    tContact: { value: null },
    span: { value: 1 },
    pixel: { value: new T.Vector2() },
    shaded: { value: 1 },
    speed: { value: 0 },
    time: { value: 0 },
    shade: { value: new T.Vector3() },
    shine: { value: new T.Vector3(1, 1, 1) },
    rich: { value: 1 },
    tDepth: { value: null },
    focus: { value: 10 },
    blur: { value: 0 },
    aspect: { value: 1 },
    noir: { value: 0 },
    torch: { value: new T.Vector2() },
    flash: { value: 0 },
    rain: { value: 0 },
  },
  vertexShader,
  fragmentShader: `
varying vec2 vUv; uniform sampler2D tDiffuse,tDepth,tGlow,tContact; uniform vec2 pixel; uniform float span,shaded,speed,time,rich,focus,blur,aspect,noir,flash,rain; uniform vec3 shade,shine; uniform vec2 torch;
float hash(float n){ return fract(sin(n*91.345)*47453.545); }
float away(vec2 p){ float z=texture2D(tDepth,clamp(p,.001,.998)*span).r*2.-1.; return 26./(260.05-z*259.95); }
vec3 see(vec2 p){ return min(max(texture2D(tDiffuse,clamp(p,.0005,.9985)*span).rgb,0.),40.); }
// Thin lens: how wide a point at this distance smears when the focus is elsewhere.
float smear(float z){ return min(abs(z-focus)/z,1.5)*blur; }
void main(){
  vec2 c=vUv-.5; vec3 col=see(vUv);
  // Sharpen within the range of the neighbours: detail comes back without halos.
  vec3 n=see(vUv+vec2(0.,pixel.y)), s=see(vUv-vec2(0.,pixel.y)), e=see(vUv+vec2(pixel.x,0.)), w=see(vUv-vec2(pixel.x,0.));
  vec3 lo=min(col,min(min(n,s),min(e,w))), hi=max(col,max(max(n,s),max(e,w)));
  col=clamp(col+(col-(n+s+e+w)*.25)*.55,lo,hi);
  if(speed>.02){ vec2 o=c*dot(c,c)*speed*.045; col.r=see(vUv-o).r; col.b=see(vUv+o).b; }
  float z=away(vUv), wide=blur>0.?smear(z):0., edge=0.;
  if(wide>.0008){
    vec3 sum=col; float total=1., deep=z, turn=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)*.9;
    for(int i=0;i<11;i++){
      float a=float(i)*2.39996+turn, k=sqrt((float(i)+.5)/11.)*wide;
      vec2 at=vUv+vec2(cos(a)/aspect,sin(a))*k; vec3 tap=see(at); float far=away(at);
      // Sharp things in front must not bleed into the blur behind them.
      float much=clamp(max(smear(far),edge)/k,.02,1.)*(1.+min(max(tap.r,tap.b),4.)*.7);
      sum+=tap*much; deep+=far*much; total+=much;
    }
    col=sum/total; z=deep/total; // the torch below must light the blur at the distance it came from
  }
  if(shaded>.5){ vec2 q=pixel*2.2; col*=(texture2D(tContact,vUv+q).r+texture2D(tContact,vUv-q).r+texture2D(tContact,vUv+vec2(q.x,-q.y)).r+texture2D(tContact,vUv+vec2(-q.x,q.y)).r)*.25; }
  col+=texture2D(tGlow,vUv).rgb*.62;
  if(noir>0.){
    // One torch in the dark. Everything loses its colour except the spark.
    vec2 q=c*vec2(aspect,1.)-torch*vec2(aspect,1.); float d=length(q);
    float cone=smoothstep(.58,.0,d); cone=cone*cone*.7+smoothstep(.33,.2,d)*.42;
    float lit=.2+cone*2.3/(1.+z*z/900.)+flash;
    float top=max(col.r,max(col.g,col.b)), hot=smoothstep(.86,.97,(col.r-col.b)/max(top,.001))*smoothstep(.02,.12,top);
    vec3 dark=mix(vec3(dot(col,vec3(.3,.55,.15))),col,.2)*vec3(.84,1.,1.1)*lit;
    vec3 red=vec3(1.1,.05,.025)*top*max(.5,min(lit,1.15));
    float mist=.5+.5*sin(q.x*7.+time*.3+sin(q.y*9.-time*.2)*1.4);
    dark+=vec3(.012,.018,.022)*cone*(.5+mist);
    if(rain>0.){ for(int i=0;i<2;i++){ float f=float(i), n=70.+f*60., x=(vUv.x+vUv.y*.05)*n*aspect, col1=floor(x);
      float fall=fract(vUv.y*(1.1+f*.5)+time*(1.9+f*.7+hash(col1+f)*.8)+hash(col1*1.7+f)*7.);
      dark+=vec3(.5,.62,.7)*step(.72,hash(col1*3.1+f*7.))*smoothstep(.5,.1,abs(fract(x)-.5))*smoothstep(.86,1.,fall)*(.05+cone*.22+flash*.5)*rain; } }
    col=mix(col,mix(dark,red,hot),noir);
  }
  col*=1.-dot(c,c)*(.62+noir*.5);
  col=mix(col,.8+.2*(1.-exp(-(col-.8)*3.)),step(.8,col));
  col=mix(col*12.92,1.055*pow(max(col,0.),vec3(1./2.4))-.055,step(.0031308,col));
  float l=dot(col,vec3(.299,.587,.114));
  col=mix(vec3(l),col,rich)*mix(vec3(1.),shine,l)+shade*(1.-l)*(1.-l);
  col=mix(col,col*col*(3.-2.*col),.16);
  col+=(fract(sin(dot(gl_FragCoord.xy+mod(time,9.)*61.,vec2(12.9898,78.233)))*43758.545)-.5)*(.014+noir*.026);
  gl_FragColor=vec4(col,1.);
}`,
};

/** What a world looked like before the lights went out. */
type Normal = { air: T.Color | null; fog: T.Color | null; room: number; lamps: [T.Light, number][] };
const NIGHT = new T.Color("#020407");
// Worlds that must be ready before the film starts. The rest follow while it plays.
const FIRST = 2;
const HOLD = 1.3,
  LEAVE = 1.15;
const DEPTHS = 5;

export type Shot = { act: number; p: number; cut: number; speed: number; intro: number; enter: number };

export class Stage {
  private renderer: T.WebGLRenderer;
  private a: T.WebGLRenderTarget;
  private b: T.WebGLRenderTarget;
  /** The blend of two acts, used only during a cut. */
  private both: T.WebGLRenderTarget;
  private halo: T.WebGLRenderTarget[] = [];
  private creases: T.WebGLRenderTarget;
  private cut = new T.ShaderMaterial({ ...cut, depthTest: false, depthWrite: false });
  private grade = new T.ShaderMaterial({ ...grade, depthTest: false, depthWrite: false });
  private down = new T.ShaderMaterial({ ...glowDown, depthTest: false, depthWrite: false });
  private up = new T.ShaderMaterial({ ...glowUp, depthTest: false, depthWrite: false });
  private contact = new T.ShaderMaterial({ ...contact, depthTest: false, depthWrite: false });
  private quad = new FullScreenQuad();
  private sets: FilmSet[] = [];
  private normal: Normal[] = [];
  private open: Ident | null = null;
  /** On slow graphics the lens blur, bloom size and shadow rate give way before the motion does. */
  private lite = false;
  private retried = false;
  private loaded = 0;
  /** Frames since the last scroll, and the act on screen. */
  private resting = 0;
  private at = 0;
  private focus = 10;
  private pull = 1;
  private noir = 0;
  private storm = 6;
  private flash = 0;
  /** The thriller cut: the same story by torchlight. */
  dark = false;
  /** Called when the studio lights come on, and when the film proper begins. */
  cue: (moment: "strike" | "begin") => void = () => {};
  private stars: T.Mesh[] = [];
  private drift = new T.Euler();
  private tint = [new T.Vector3(), new T.Vector3()];
  private wanted: ((canvas: HTMLCanvasElement) => void) | null = null;
  private fov: number[] = [];
  tap = 0;
  private ratio = Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 2 : 1.5);
  /** Share of full resolution used while things move. Anything at rest is always drawn in full. */
  private level = 1;
  private span = 1;
  /** Integrated graphics share the computer's own memory, so modest machines get fewer samples. */
  private samples = (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ? 2 : 4;
  /** One shadow map serves every act. Each needs it only while it is on screen. */
  private shadow: T.DirectionalLight["shadow"]["map"] = null;
  private calm = 0;
  private slow = 0;
  private counted = 0;
  private frames = 0;
  private width = 1;
  private height = 1;
  private point = new T.Vector3();
  private shake = new T.Quaternion();
  private speed = 0;
  pointer = { x: 0, y: 0 };
  private look = { x: 0, y: 0 };

  constructor(private canvas: HTMLCanvasElement) {
    // The picture is anti-aliased off screen, so the canvas itself needs no depth and no samples.
    this.renderer = new T.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    // Asking for each shader's error log stalls the page until the driver answers.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    // Packed floats: the same light range in half the memory traffic.
    const packed = this.renderer.extensions.has("EXT_color_buffer_float"),
      light: T.RenderTargetOptions = packed
        ? { type: T.UnsignedInt101111Type, format: T.RGBFormat, generateMipmaps: false }
        : { type: T.HalfFloatType };
    const target = () => new T.WebGLRenderTarget(2, 2, { ...light, samples: this.samples, depthTexture: new T.DepthTexture(2, 2) });
    // Shadows refresh on alternate frames: half the work, and no eye can tell.
    this.renderer.shadowMap.autoUpdate = false;
    this.a = target();
    this.b = target();
    this.both = new T.WebGLRenderTarget(2, 2, { ...light, depthBuffer: false });
    this.creases = new T.WebGLRenderTarget(2, 2, { depthBuffer: false });
    for (let i = 0; i < DEPTHS; i++) this.halo.push(new T.WebGLRenderTarget(2, 2, { ...light, depthBuffer: false }));
    this.cut.uniforms.tA.value = this.a.texture;
    this.cut.uniforms.tB.value = this.b.texture;
  }
  /** Resolves once the opening can play. `rest` then builds the nine worlds behind it. */
  async begin() {
    await prepare(this.renderer);
    this.open = ident();
    conform(this.open.scene);
    this.size();
    this.open.update(0, this.frame({ act: 0, p: 0, cut: 0, speed: 0, intro: 0, enter: 0 }, 0));
    await this.ready(this.open.scene, this.open.camera);
  }
  /** Shaders compile in the background. Some drivers never say when they are done, so the wait has a limit. */
  private ready(scene: T.Scene, camera: T.Camera) {
    // Shaders depend on where they draw. Without this they are built for the canvas, then again for the real buffer.
    this.renderer.setRenderTarget(this.a);
    const compiled = this.renderer.compileAsync(scene, camera);
    this.renderer.setRenderTarget(null);
    return Promise.race([compiled, new Promise((done) => setTimeout(done, 5000))]);
  }
  async rest(alive: () => boolean) {
    const breathe = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 24)));
    let built = 0;
    const points = new T.Shape();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 0.1 : 0.34,
        a = (i / 8) * Math.PI * 2;
      points[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    for (const make of worlds) {
      await breathe();
      // Past the opening, build only while the visitor is reading, unless they are about to need it.
      while (built >= FIRST && alive() && !this.open && !(this.resting > 12 || this.at >= built - 1)) await breathe();
      if (!alive()) return;
      const made = await make();
      if (!alive()) return;
      for (const [act, set] of made) {
        this.sets[act] = set;
        this.fov[act] = set.camera.fov;
        hidden.forEach(([home, at], i) => {
          if (home !== act) return;
          const star = new T.Mesh(
            new T.ExtrudeGeometry(points, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.04 }),
            new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.75, 0.12) }),
          );
          star.position.set(...at);
          set.scene.add(star);
          this.stars[i] = star;
        });
        conform(set.scene);
        const lamps: [T.Light, number][] = [];
        set.scene.traverse((o) => o instanceof T.Light && lamps.push([o, o.intensity]));
        this.normal[act] = {
          air: set.scene.background instanceof T.Color ? set.scene.background.clone() : null,
          fog: set.scene.fog ? set.scene.fog.color.clone() : null,
          room: set.scene.environmentIntensity,
          lamps,
        };
        set.update(0, this.frame({ act, p: 0, cut: 0, speed: 0, intro: 0, enter: 0 }, 0));
      }
      await breathe();
      const { scene, camera } = made[0][1];
      await this.ready(scene, camera);
      if (!alive()) return;
      // One small hidden frame uploads the textures, so the first scroll has nothing left to fetch.
      const warm = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType });
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.setRenderTarget(warm);
      this.draw(scene, camera);
      this.casting = -1;
      this.renderer.setRenderTarget(null);
      warm.dispose();
      this.loaded = Math.min(1, ++built / FIRST);
    }
  }
  get opening() {
    return !!this.open;
  }
  /** Jump to the end of the opening, as soon as there is somewhere to go. */
  skip() {
    if (!this.open) return;
    this.hurry = true;
  }
  private hurry = false;
  size() {
    const w = (this.width = this.canvas.clientWidth),
      h = (this.height = this.canvas.clientHeight);
    if (!w || !h) return;
    const size = [w, h, this.ratio, this.lite].join();
    // Phones fire resize whenever the address bar slides; nothing here has changed then.
    if (size === this.sized) return;
    this.sized = size;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    const W = Math.round(w * this.ratio),
      H = Math.round(h * this.ratio);
    for (const t of [this.a, this.b]) {
      t.samples = this.lite ? 0 : this.samples;
      t.setSize(W, H);
    }
    this.both.setSize(W, H);
    this.creases.setSize(W >> 1, H >> 1);
    this.halo.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 2)), Math.max(2, H >> (i + 2))));
  }
  private sized = "";
  /** Draws one full-screen step. Without a target it goes to the canvas. */
  private pass(material: T.ShaderMaterial, target: T.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }
  /** Uses only a corner of a buffer, so changing resolution costs nothing. */
  private use(target: T.WebGLRenderTarget) {
    const w = Math.round(target.width * this.span),
      h = Math.round(target.height * this.span);
    target.viewport.set(0, 0, w, h);
    target.scissor.set(0, 0, w, h);
    target.scissorTest = true;
    return target;
  }
  private frame(shot: Shot, time: number): Frame {
    return {
      time,
      aspect: this.width / this.height,
      w: this.width,
      h: this.height,
      mx: this.look.x,
      my: this.look.y,
      intro: shot.intro,
      enter: shot.enter,
      tap: this.tap,
    };
  }
  private shoot(index: number, s: number, frame: Frame, target: T.WebGLRenderTarget) {
    const set = this.sets[index],
      camera = set.camera;
    camera.aspect = frame.aspect;
    camera.clearViewOffset();
    camera.fov = this.fov[index] * (1 + this.speed * 0.13);
    const was = this.normal[index],
      { scene } = set,
      k = this.noir;
    if (was.air) (scene.background as T.Color).copy(was.air);
    if (was.fog) scene.fog!.color.copy(was.fog);
    was.lamps.forEach(([lamp, level]) => (lamp.intensity = level));
    set.update(s, frame);
    scene.environmentIntensity = was.room * (1 - k * 0.5);
    if (k) {
      if (was.air) (scene.background as T.Color).lerp(NIGHT, k * 0.985);
      if (was.fog) scene.fog!.color.lerp(NIGHT, k * 0.985);
      was.lamps.forEach(([lamp]) => lamp instanceof T.DirectionalLight && (lamp.intensity *= 1 - k * 0.35));
    }
    // A breath of handheld movement keeps the camera human.
    const hold = 0.0035 * (1 - frame.enter);
    camera.quaternion.multiply(this.shake.setFromEuler(this.drift.set(Math.sin(frame.time * 0.71) * hold, Math.sin(frame.time * 0.53 + 2) * hold, Math.sin(frame.time * 0.37) * hold * 1.4)));
    const [x, y] = set.shift(frame, s);
    camera.setViewOffset(frame.w, frame.h, -x * frame.w, y * frame.h, frame.w, frame.h);
    // Two acts on screen take turns with the one shadow map, so both must redraw it.
    const fresh = this.casting !== index;
    this.casting = index;
    this.renderer.shadowMap.needsUpdate = fresh || this.frames % (this.lite ? 4 : 2) === 0;
    this.renderer.setRenderTarget(this.use(target));
    this.draw(set.scene, camera);
  }
  private casting = -1;
  private draw(scene: T.Scene, camera: T.Camera) {
    const sun = scene.userData.sun as T.DirectionalLight;
    if (this.shadow) sun.shadow.map = this.shadow;
    this.renderer.render(scene, camera);
    this.shadow ??= sun.shadow.map;
  }
  private opener(shot: Shot, frame: Frame, delta: number) {
    const set = this.open!,
      dt = Math.min(0.05, delta / 1000);
    set.delta = dt;
    // The torch never outruns the loading, and never rushes: it is the progress bar.
    const pace = (this.hurry ? 1.8 : 0.5) * dt,
      ready = 0.14 + this.loaded * 0.86;
    set.weld += this.loaded >= 1 ? pace : Math.min(pace, Math.max(0, ready - set.weld) * 0.09 + dt * 0.004);
    set.weld = Math.min(set.weld, this.loaded >= 1 ? 1 : 0.97);
    if (set.weld >= 0.999) {
      set.weld = 1;
      if (!set.lit) this.cue("strike");
      set.lit += dt;
      if (this.hurry) set.lit = Math.max(set.lit, HOLD);
    }
    set.go = Math.min(1, Math.max(0, (set.lit - HOLD) / LEAVE));
    set.camera.aspect = frame.aspect;
    set.camera.clearViewOffset();
    set.camera.updateProjectionMatrix();
    set.update(0, frame);
    this.renderer.setRenderTarget(this.use(this.a));
    this.casting = -1;
    this.renderer.shadowMap.needsUpdate = true;
    this.draw(set.scene, set.camera);
    const cut = Math.max(0, (set.go - 0.3) / 0.7);
    if (cut > 0) this.shoot(0, 0, { ...frame, intro: 0 }, this.b);
    this.finish({ ...shot, act: 0, cut }, frame, set.camera.userData.focus, 0.005);
    if (set.go < 1) return;
    set.dispose();
    this.open = null;
    this.cue("begin");
  }
  render(shot: Shot, now: number, delta: number) {
    this.resting = shot.speed < 0.01 && !this.open ? this.resting + 1 : 0;
    this.at = shot.act;
    // A world that is still being built: hold the last picture until it arrives.
    if (!this.open && (!this.sets[shot.act] || (shot.cut > 0 && !this.sets[shot.act + 1]))) return;
    this.frames++;
    const still = !this.open && this.resting > 6;
    // A slower machine shows a resting scene sharp and at half rate, rather than soft and at full rate.
    if (still && this.level < 0.9 && this.frames % 2 && !this.wanted && this.noir === (this.dark ? 1 : 0)) return;
    this.span = still || this.wanted ? 1 : this.level;
    // Easing goes by the clock, not the frame, so a slow machine settles just as soon.
    const ease = 1 - Math.exp(-delta / 270);
    this.pull = 1 - Math.exp(-delta / 96);
    this.look.x += (this.pointer.x - this.look.x) * ease;
    this.look.y += (this.pointer.y - this.look.y) * ease;
    // A saved still deserves full resolution, whatever the live picture runs at.
    const usual = this.ratio,
      taking = this.wanted;
    if (taking) {
      this.ratio = Math.max(1.5, usual);
      this.size();
    }
    const frame = this.frame(shot, now / 1000);
    this.speed = shot.speed;
    // Power cut: the picture stutters into the dark, and eases back out of it.
    const goal = this.dark ? 1 : 0;
    if (this.noir !== goal) {
      const step = delta / (goal ? 900 : 700);
      this.noir = goal ? Math.min(1, this.noir + step) : Math.max(0, this.noir - step);
    }
    // Lightning is rare and soft: a single swell every ten seconds or so, never a strobe.
    this.storm -= delta / 1000;
    if (this.storm < 0) {
      this.storm = 9 + Math.random() * 8;
      this.flash = weather[shot.act] * 0.55;
    }
    this.flash *= Math.exp(-delta / 260);
    if (this.open) this.opener(shot, frame, delta);
    else {
      this.stars.forEach((star) => star.rotation.set(0, frame.time * 1.6, frame.time * 0.5));
      this.shoot(shot.act, shot.p + shot.cut, frame, this.a);
      if (shot.cut > 0) this.shoot(shot.act + 1, shot.cut - 1, frame, this.b);
      const main = shot.cut > 0.5 ? shot.act + 1 : shot.act;
      this.finish(shot, frame, this.sets[main].camera.userData.focus ?? 10, aperture[main]);
    }
    // The drawing buffer only survives until this frame ends.
    if (taking) {
      taking(this.canvas);
      this.wanted = null;
      this.ratio = usual;
      this.size();
    }
    // Trade resolution for frame rate while things move. Hidden tabs and hitches from loading do not count.
    if (still || delta > 250) return;
    this.counted++;
    if (delta > 23) this.slow++;
    if (this.counted < 24) return;
    if (this.slow > 12) {
      this.calm = 0;
      if (this.level > 0.62) this.level = Math.max(0.6, this.level * 0.86);
      else if (!this.lite) {
        this.lite = true;
        this.size();
      }
    } else if (this.slow < 3 && ++this.calm >= 3) {
      this.level = Math.min(1, this.level * 1.12);
      this.calm = 0;
    }
    this.counted = this.slow = 0;
  }
  /** Cut, bloom, lens and colour: everything after the cameras. */
  private finish(shot: Shot, frame: Frame, focus: number, blur: number) {
    const u = this.cut.uniforms,
      g = this.grade.uniforms,
      swell = shot.cut > 0 ? 1 - Math.abs(2 * shot.cut - 1) : 0;
    u.t.value = shot.cut;
    u.mode.value = shot.act;
    u.aspect.value = g.aspect.value = frame.aspect;
    const from = looks[shot.act],
      to = looks[Math.min(shot.act + 1, looks.length - 1)];
    g.shade.value.fromArray(from[0]).lerp(this.tint[0].fromArray(to[0]), shot.cut);
    g.shine.value.fromArray(from[1]).lerp(this.tint[1].fromArray(to[1]), shot.cut);
    g.rich.value = from[2] + (to[2] - from[2]) * shot.cut;
    g.speed.value = shot.speed;
    g.time.value = frame.time % 600;
    g.tDepth.value = (shot.cut > 0.5 ? this.b : this.a).depthTexture;
    // The focus puller takes a moment to find the subject.
    this.focus += (focus - this.focus) * this.pull;
    g.focus.value = this.focus;
    g.blur.value = this.lite ? 0 : blur * (1 - swell) ** 2;
    const flicker = this.noir > 0 && this.noir < 1 && this.dark ? (Math.sin(this.noir * 19) > -0.2 ? 1 : 0.35) : 1;
    g.noir.value = this.open ? 0 : this.noir * flicker;
    g.torch.value.set(this.look.x / 2, this.look.y / 2);
    g.flash.value = this.flash * this.noir;
    g.rain.value = weather[shot.act] * (1 - shot.cut) + weather[Math.min(shot.act + 1, 8)] * shot.cut;
    const source = shot.cut > 0 ? this.both : this.a,
      seen = shot.cut > 0.5 ? this.b : this.a;
    u.span.value = g.span.value = this.span;
    if (shot.cut > 0) this.pass(this.cut, this.use(this.both));
    // Glow: shrink the bright parts step by step, then add each size back into the one above.
    const d = this.down.uniforms,
      up = this.up.uniforms;
    this.halo.forEach((t, i) => {
      const from = i ? this.halo[i - 1] : source;
      d.map.value = from.texture;
      d.first.value = i ? 0 : 1;
      d.span.value = i ? 1 : this.span;
      d.hop.value.set((i ? 0.5 : 1) / (from.width * d.span.value), (i ? 0.5 : 1) / (from.height * d.span.value));
      this.pass(this.down, t);
    });
    this.renderer.autoClear = false;
    for (let i = DEPTHS - 1; i > 0; i--) {
      up.map.value = this.halo[i].texture;
      up.hop.value.set(1 / this.halo[i].width, 1 / this.halo[i].height);
      up.power.value = 0.8;
      this.pass(this.up, this.halo[i - 1]);
    }
    this.renderer.autoClear = true;
    const shaded = !this.lite && swell < 0.5 && !this.open;
    if (shaded) {
      const k = this.contact.uniforms;
      k.tDepth.value = seen.depthTexture;
      k.span.value = this.span;
      k.aspect.value = frame.aspect;
      k.lens.value = 0.5 / Math.tan(T.MathUtils.degToRad(this.fov[shot.cut > 0.5 ? shot.act + 1 : shot.act] / 2));
      this.pass(this.contact, this.creases);
    }
    g.shaded.value = shaded ? 1 : 0;
    g.tDiffuse.value = source.texture;
    g.tGlow.value = this.halo[0].texture;
    g.tContact.value = this.creases.texture;
    g.pixel.value.set(1 / (source.width * this.span), 1 / (source.height * this.span));
    this.pass(this.grade, null);
  }
  /** Hands the next finished frame to `use`. */
  still(use: (canvas: HTMLCanvasElement) => void) {
    this.wanted = use;
  }
  /** Screen position of hidden spark i while it can be found, and removes it once it is. */
  glimpse(i: number, act: number, p: number) {
    const [home, , from, to] = hidden[i];
    if (this.open || !this.stars[i]) return null;
    if (home !== act || p < from || p > to || !this.stars[i].visible) return null;
    this.point.copy(this.stars[i].position).project(this.sets[home].camera);
    const { x, y, z } = this.point;
    if (z > 1 || Math.abs(x) > 0.96 || Math.abs(y) > 0.86) return null;
    return [(x / 2 + 0.5) * this.width, (0.5 - y / 2) * this.height];
  }
  take(i: number) {
    this.stars[i].visible = false;
  }
  /** Screen position of a named point in a set, for labels pinned to the 3D. */
  locate(act: number, name: string) {
    const set = this.sets[act],
      at = set?.anchors?.[name];
    if (!at) return null;
    this.point.copy(at).project(set.camera);
    return [(this.point.x / 2 + 0.5) * this.width, (0.5 - this.point.y / 2) * this.height];
  }
  dispose() {
    const seen = new Set<T.Scene>();
    this.open?.dispose();
    for (const { scene } of this.sets.filter(Boolean)) {
      if (seen.has(scene)) continue;
      seen.add(scene);
      scene.environment?.dispose();
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat()) {
          m.map?.dispose();
          m.dispose();
        }
      });
    }
    this.a.depthTexture?.dispose();
    this.b.depthTexture?.dispose();
    this.a.dispose();
    this.b.dispose();
    for (const t of [this.both, this.creases, ...this.halo]) t.dispose();
    for (const m of [this.cut, this.grade, this.down, this.up, this.contact]) m.dispose();
    this.quad.dispose();
    this.renderer.dispose();
  }
}
