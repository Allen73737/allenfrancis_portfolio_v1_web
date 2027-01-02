import { useEffect, useRef, useState } from "react";

/** The studio where the robot stands, a living view of Kerala, and frames from the film. Each has a night version. */
export const wallpapers = ["Studio", "Backwaters", "Forge", "Relay", "Access", "Podium"];
const backwaters = 1;
/** Unlocked by finding every spark, or by winning the arcade. */
export const podium = 5;
export const wallImage = (i: number, dark: boolean) =>
  `${import.meta.env.BASE_URL}walls/${wallpapers[i].toLowerCase()}${dark ? "-night" : ""}.webp`;

const W = 1536,
  H = 768;
/** Paints one silhouette layer and returns its brightness, one byte per pixel. */
function layer(ctx: CanvasRenderingContext2D, paint: () => void) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineCap = "round";
  paint();
  return ctx.getImageData(0, 0, W, H).data;
}
function silhouettes() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // A frond is a drooping spine with leaflets hanging off both sides.
  function frond(x: number, y: number, angle: number, length: number, thin = 1) {
    let px = x,
      py = y;
    const droop = 0.9 + rand() * 0.7,
      n = Math.max(12, Math.round(length / (3.2 * thin)));
    for (let i = 1; i <= n; i++) {
      const k = i / n,
        a = angle + Math.cos(angle) * droop * k * k * 1.25,
        nx = px + (Math.cos(a) * length) / n,
        ny = py + (Math.sin(a) * length) / n;
      ctx.lineWidth = Math.max(0.7, length * 0.018 * (1 - k));
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      const leaf = length * 0.3 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.12)) * (0.8 + rand() * 0.4);
      ctx.lineWidth = Math.max(0.6, (length * 0.011) / thin);
      for (const side of [-1, 1]) {
        const b = a + side * (1.0 - k * 0.45),
          ex = nx + Math.cos(b) * leaf,
          ey = ny + Math.sin(b) * leaf + leaf * 0.35;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.quadraticCurveTo(nx + Math.cos(b) * leaf * 0.6, ny + Math.sin(b) * leaf * 0.5, ex, ey);
        ctx.stroke();
      }
      px = nx;
      py = ny;
    }
  }
  function palm(x: number, base: number, height: number, lean: number) {
    const tx = x + lean,
      ty = base - height;
    for (let i = 0; i < 40; i++) {
      const k = i / 39;
      ctx.beginPath();
      ctx.arc(x + lean * k ** 1.8, base - height * k, height * (0.022 - 0.011 * k) * (i % 3 ? 1 : 1.12), 0, 7);
      ctx.fill();
    }
    const crown = 11 + Math.floor(rand() * 4);
    for (let i = 0; i < crown; i++) frond(tx, ty, -Math.PI * 1.12 + (i / (crown - 1)) * Math.PI * 1.24, height * (0.4 + rand() * 0.14));
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(tx + (i - 2) * height * 0.018, ty + height * 0.035, height * 0.018, 0, 7);
      ctx.fill();
    }
  }
  function bank(base: number, rough: number, from = 0, to = W) {
    ctx.beginPath();
    ctx.moveTo(from, H);
    for (let x = from; x <= to; x += 6) {
      const edge = Math.min(1, (x - from) / 160 + (from ? 0 : 1), (to - x) / 160 + (to < W ? 0 : 1));
      ctx.lineTo(x, base - Math.max(0, edge) * rough * (0.5 + 0.3 * Math.sin(x * 0.021) + 0.2 * Math.sin(x * 0.067 + 2) + rand() * 0.35));
    }
    ctx.lineTo(to, H);
    ctx.fill();
  }
  const far = layer(ctx, () => {
    bank(H - 6, 44);
    for (let i = 0; i < 46; i++) palm((i / 46) * W + rand() * 26, H - 20, 60 + rand() * 62, (rand() - 0.5) * 34);
  });
  const mid = layer(ctx, () => {
    bank(H - 2, 46, 0, 560);
    bank(H - 2, 34, 1080, W);
    for (const [x, h, l] of [[40, 300, 40], [130, 370, -46], [235, 285, 62], [330, 220, -28], [430, 170, 40], [1190, 190, -44], [1290, 270, 36], [1390, 330, -52], [1490, 250, 30]]) palm(x, H - 24, h, l);
  });
  const near = layer(ctx, () => {
    // Fronds hanging into the frame from a tree the viewer is standing under.
    for (const [x, y, a, l] of [[-30, 30, 0.5, 400], [-40, -30, 0.12, 500], [90, -50, 0.9, 300], [-50, 190, 0.7, 250], [W + 30, -40, 2.85, 430], [W + 40, 40, 2.5, 300]]) frond(x, y, a, l, 2.3);
  });
  const boat = layer(ctx, () => {
    // A kettuvallam: long upturned hull and a woven, rounded roof.
    ctx.translate(W / 2, H * 0.62);
    ctx.scale(1.5, 1.5);
    ctx.beginPath();
    ctx.moveTo(-420, -58);
    ctx.quadraticCurveTo(-330, 22, -180, 30);
    ctx.lineTo(210, 30);
    ctx.quadraticCurveTo(350, 20, 440, -74);
    ctx.quadraticCurveTo(330, -8, 200, -6);
    ctx.lineTo(-200, -6);
    ctx.quadraticCurveTo(-330, -8, -420, -58);
    ctx.fill();
    ctx.fillRect(-250, -40, 6, 40);
    for (let x = -235; x <= 236; x += 42) ctx.fillRect(x, -62, 5, 60);
    ctx.fillRect(-240, -26, 480, 4);
    ctx.beginPath();
    ctx.moveTo(-276, -56);
    ctx.bezierCurveTo(-250, -142, -150, -150, -40, -150);
    ctx.bezierCurveTo(80, -150, 210, -146, 276, -50);
    ctx.quadraticCurveTo(0, -76, -276, -56);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-120, -146, 52, 22, 0, Math.PI, 0);
    ctx.fill();
  });
  const out = new Uint8Array(W * H * 4);
  // Upside down, because texture rows start at the bottom.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4,
        o = ((H - 1 - y) * W + x) * 4;
      out[o] = far[i];
      out[o + 1] = mid[i];
      out[o + 2] = near[i];
      out[o + 3] = boat[i];
    }
  return out;
}

const vertex = `attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const fragment = `precision highp float;
varying vec2 v; uniform sampler2D map; uniform float time,sun,aspect; uniform vec2 look;
const float SEA=.36;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.; a*=.5; } return s; }
// Three palettes: deep night, low sun, full day. 'sun' is its height, -1 to 1.
vec3 pick(vec3 n,vec3 l,vec3 d){ return sun<.12?mix(n,l,smoothstep(-.3,.04,sun)):mix(l,d,smoothstep(.12,.6,sun)); }
vec3 sunAt(){ return vec3(.63*aspect+look.x*.006,SEA+.02+max(sun,-.02)*.62,1.); }
vec3 sky(vec2 q){
  float h=clamp((q.y-SEA)/(1.-SEA),0.,1.);
  vec3 low=pick(vec3(.07,.14,.33),vec3(1.,.42,.12),vec3(.68,.86,.95)), mid=pick(vec3(.03,.06,.2),vec3(.66,.2,.34),vec3(.24,.56,.9)), top=pick(vec3(.012,.02,.09),vec3(.06,.07,.36),vec3(.04,.24,.74));
  vec3 c=mix(mix(low,mid,smoothstep(0.,.42,h)),top,smoothstep(.3,1.,h));
  vec2 s=q-sunAt().xy; float d=length(s), up=smoothstep(-.14,.0,sun);
  c+=up*(pick(vec3(.3),vec3(1.,.45,.12),vec3(.5,.5,.4))*exp(-d*3.4)*.7);
  float cloud=smoothstep(.5,.86,fbm(vec2(q.x*1.5+time*.006,q.y*6.5-time*.002))+.12*(1.-h))*smoothstep(.02,.2,h);
  c=mix(c,pick(vec3(.05,.07,.17),vec3(1.,.5,.36),vec3(1.))*(.65+.6*exp(-d*2.)),cloud*.62);
  c=mix(c,pick(vec3(1.),vec3(1.5,1.02,.55),vec3(1.5,1.45,1.3)),up*smoothstep(.052,.049,d)*(1.-cloud*.5));
  // Night: a small moon and stars that hold still.
  float dark=1.-smoothstep(-.3,-.02,sun);
  if(dark>0.){ vec2 g=q*90.,id=floor(g); float r=hash(id); vec2 o=fract(g)-.5-.6*(vec2(hash(id+3.),hash(id+9.))-.5);
    c+=dark*(1.-cloud)*step(.955,r)*smoothstep(.1,.0,length(o))*(.5+.5*sin(time*(.6+r)+r*80.))*h*vec3(.9,.95,1.1);
    float m=length(q-vec2(.66*aspect,.8)); c+=dark*(smoothstep(.03,.028,m)*vec3(.95,.97,1.)*.95+exp(-m*9.)*vec3(.12,.18,.34)); }
  return c; }
float mask(vec2 p,int ch){ vec4 t=texture2D(map,p); return ch==0?t.r:ch==1?t.g:t.b; }
vec2 boatAt(){ float x=mod(time*.0042+.34,1.5)-.25; return vec2(x*aspect,SEA-.045+sin(time*.5)*.0014); }
// Smaller on a tall phone, so the whole boat fits.
float fleet(){ return mix(.6,1.,smoothstep(.5,1.4,aspect)); }
vec3 world(vec2 q){
  vec3 c=sky(q), haze=pick(vec3(.03,.06,.16),vec3(.92,.38,.2),vec3(.55,.74,.84)), ink=pick(vec3(.004,.008,.028),vec3(.05,.025,.09),vec3(.02,.13,.14));
  float y=q.y-SEA+.012;
  vec2 f=vec2((q.x+look.x*.01)/(2.*aspect/1.78)+.02,y/.5); if(f.y>0.&&f.y<1.) c=mix(c,mix(ink,haze,.52),mask(f,0));
  vec2 m=vec2((q.x/aspect-.5)*min(1.,aspect/1.5)+.5+look.x*.006,y/.72); if(m.y>0.&&m.y<1.) c=mix(c,mix(ink,haze,.16),mask(m,1));
  return c; }
vec3 boat(vec3 c,vec2 q,float a){
  vec3 ink=pick(vec3(.006,.011,.03),vec3(.045,.018,.06),vec3(.03,.075,.085)); vec2 p=(q-boatAt())/fleet(), b=p/vec2(.6,.3)+vec2(.5,.35);
  if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.) c=mix(c,ink+(1.-step(.5,b.y))*.006,texture2D(map,b).a*a);
  float l=length(p-vec2(.085,.042)), on=1.-smoothstep(.1,.45,sun)*.8;
  return c+a*on*(vec3(1.,.42,.08)*(exp(-l*26.)*.75+smoothstep(.0062,.0045,l)*2.6)); }
void main(){
  vec2 q=vec2(v.x*aspect,v.y); vec3 c;
  if(q.y>SEA) c=world(q);
  else {
    // Ripples grow longer towards the viewer, and bend the reflection with them.
    float d=(SEA-q.y)/SEA, z=1./(d+.045);
    vec2 w=vec2(q.x*z*1.1,z*7.); float n=noise(w*vec2(1.,1.)+vec2(time*.16,time*.9))-.5, n2=noise(w*vec2(2.3,2.1)-vec2(time*.2,-time*1.3))-.5;
    vec2 r=vec2(q.x+(n*.03+n2*.016)*(.25+d),SEA+(SEA-q.y)*.92+(n+n2*.6)*.05*(.12+d)); r.y=max(r.y,SEA+.0006);
    c=world(r)*mix(.86,.4,d)+pick(vec3(.0,.006,.03),vec3(.03,.02,.09),vec3(.0,.05,.1))*d;
    float x=abs(q.x-sunAt().x), path=exp(-x*(5.-d*2.))*smoothstep(-.14,.02,sun);
    c+=path*smoothstep(.24,.42,n+n2*.5)*pick(vec3(0.),vec3(1.3,.62,.2),vec3(.7))*(1.-d*.5);
    float line=boatAt().y-.03; if(q.y<line) c=boat(c,vec2(q.x+(n*.02+n2*.012),2.*line-q.y+(n+n2)*.012),.75);
  }
  // Mist along the far bank.
  c=mix(c,pick(vec3(.05,.09,.2),vec3(1.,.5,.3),vec3(.8,.92,.97)),exp(-abs(q.y-SEA-.01)*34.)*(.2+.3*fbm(vec2(q.x*2.+time*.02,time*.03))));
  c=boat(c,q,1.);
  vec2 k=vec2((v.x-.5)*min(1.,aspect/1.4)+.5-look.x*.012+sin(time*.5+v.y*3.)*.0016,1.-(1.-v.y)/.94-look.y*.01);
  if(aspect<1.) k.x=v.x*.62; 
  c=mix(c,pick(vec3(.002,.004,.016),vec3(.035,.014,.05),vec3(.01,.07,.06)),texture2D(map,k).b*.97);
  // Fireflies under the trees once it is dark.
  float dark=1.-smoothstep(-.3,-.05,sun);
  if(dark>0.&&q.y<.66){ vec2 g=vec2(q.x*9.+sin(time*.2),q.y*9.+time*.05),id=floor(g); float r=hash(id+.5); vec2 o=fract(g)-.5+.3*vec2(sin(time*.7+r*40.),cos(time*.5+r*70.));
    c+=dark*step(.72,r)*vec3(1.,.62,.12)*exp(-length(o)*26.)*(.5+.5*sin(time*1.3+r*90.))*smoothstep(.2,.42,abs(v.x-.5)); }
  vec2 e=v-.5; c*=1.-dot(e,e)*.5;
  c+=(hash(gl_FragCoord.xy+fract(time))-.5)*.012;
  gl_FragColor=vec4(pow(max(c,0.),vec3(.88)),1.); }`;

/** Height of the sun in Kerala right now, -1 to 1. */
function sunNow() {
  const now = new Date(),
    hour = (now.getUTCHours() + now.getUTCMinutes() / 60 + 5.5) % 24;
  // Near the equator the sun rises around 6:20 and sets around 18:20 all year.
  return Math.sin(((hour - 6.3) / 12) * Math.PI);
}
function start(canvas: HTMLCanvasElement, night: () => boolean, still: boolean) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Live wallpaper unavailable", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(program, "p"));
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, silhouettes());
  for (const [k, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, value);
  const at = (name: string) => gl.getUniformLocation(program, name),
    spot = { time: at("time"), sun: at("sun"), aspect: at("aspect"), look: at("look") };
  let frame = 0,
    last = -1e9,
    sun = night() ? -0.6 : sunNow();
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  function draw(now: number) {
    const goal = night() ? -0.6 : sunNow();
    sun += (goal - sun) * (still ? 1 : 0.06);
    look.x += (look.tx - look.x) * 0.08;
    look.y += (look.ty - look.y) * 0.08;
    gl!.uniform1f(spot.time, still ? 40 : now / 1000 + 40);
    gl!.uniform1f(spot.sun, sun);
    gl!.uniform1f(spot.aspect, canvas.width / canvas.height);
    gl!.uniform2f(spot.look, look.x, look.y);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  function size() {
    const k = Math.min(devicePixelRatio, 1.25);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * k));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * k));
    gl!.viewport(0, 0, canvas.width, canvas.height);
    draw(performance.now());
  }
  // Water this calm needs no more than 24 frames a second, and none at all behind a full-screen window.
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (now - last < 40 || document.querySelector(".window.max.front:not([hidden]), .phone .window:not([hidden])")) return;
    last = now;
    draw(now);
  }
  const point = (e: globalThis.PointerEvent) => {
    look.tx = (e.clientX / innerWidth) * 2 - 1;
    look.ty = 1 - (e.clientY / innerHeight) * 2;
  };
  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  if (!still) {
    frame = requestAnimationFrame(tick);
    window.addEventListener("pointermove", point, { passive: true });
  }
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    window.removeEventListener("pointermove", point);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}

export default function Wallpaper({ wall, dark, still }: { wall: number; dark: boolean; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    night = useRef(dark);
  const [alive, live] = useState(false);
  night.current = dark;
  useEffect(() => {
    live(false);
    if (wall !== backwaters) return;
    const stop = start(canvas.current!, () => night.current, still);
    live(!!stop);
    return () => stop?.();
    // A still picture has to be drawn again when the light changes.
  }, [wall, still, still && dark]);
  return (
    <div className={`wall backdrop ${alive ? "alive" : ""}`} style={{ backgroundImage: `url(${wallImage(wall, dark)})` }}>
      {wall === backwaters && <canvas ref={canvas} aria-hidden="true" />}
    </div>
  );
}
