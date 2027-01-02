import { useEffect, useRef } from "react";
import type { MotionValue } from "motion/react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { markPath } from "./Opening";

const smooth = T.MathUtils.smootherstep;
const mix = T.MathUtils.lerp;
export const metal = (color: string, roughness = 0.32, metalness = 0.7) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export function canvas(width: number, height: number) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  return { ctx: image.getContext("2d")!, texture };
}
// Long studio softboxes reflected in the bevels and along the hinge.
export function studio() {
  const { ctx, texture } = canvas(512, 256);
  ctx.fillStyle = "#152343";
  ctx.fillRect(0, 0, 512, 256);
  for (const [x, y, w, h, color] of [
    [5, 68, 139, 26, "#dceeff"],
    [167, 103, 13, 98, "#7bb3ff"],
    [255, 30, 102, 55, "#f6fbff"],
    [411, 75, 65, 92, "#3563f3"],
    [402, 86, 5, 86, "#fff5e5"],
  ] as const) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}
export function box(
  parent: T.Object3D,
  dims: [number, number, number],
  position: [number, number, number],
  radius: number,
  mat: T.Material,
) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(...dims, 3, radius), mat);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}
function keyboard(scene: T.Scene) {
  const cap = metal("#101522", 0.58, 0.2);
  const keys = new T.InstancedMesh(new RoundedBoxGeometry(0.34, 0.044, 0.287, 2, 0.025), cap, 90);
  const { ctx, texture } = canvas(1400, 540);
  ctx.font = "500 21px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#d8e8ff";
  let n = 0;
  const rows = [
    "esc 1 2 3 4 5 6 7 8 9 10 11 12 •",
    "` 1 2 3 4 5 6 7 8 9 0 - = delete",
    "tab Q W E R T Y U I O P [ ] \\",
    "caps A S D F G H J K L ; ' return",
    "shift Z X C V B N M , . / shift",
    "fn ctrl alt cmd _ cmd alt ◀ ▲ ▶",
  ];
  rows.forEach((line, r) => {
    const items = line.split(" "),
      unit = (t: string) => (t === "_" ? 5.5 : t.length > 1 && r > 0 ? 1.58 : 1);
    const pitch = 5.68 / items.reduce((a, t) => a + unit(t), 0);
    let left = -2.84;
    items.forEach((t) => {
      const width = pitch * unit(t),
        x = left + width / 2,
        z = 0.425 + r * 0.353;
      const matrix = new T.Matrix4().makeScale((width - 0.042) / 0.34, 1, r === 0 ? 0.78 : 1);
      matrix.setPosition(x, 0.236, z);
      keys.setMatrixAt(n++, matrix);
      if (t !== "_") ctx.fillText(t, (x / 5.68 + 0.5) * 1400, 45 + r * 90);
      left += width;
    });
  });
  keys.count = n;
  scene.add(keys);
  const legends = new T.Mesh(
    new T.PlaneGeometry(5.68, 2.118),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  legends.rotation.x = -Math.PI / 2;
  legends.position.set(0, 0.259, 1.3075);
  scene.add(legends);
  return { texture, legends };
}
function display() {
  const { ctx, texture } = canvas(1200, 750);
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const wallpaper = new Image();
  wallpaper.src = `${import.meta.env.BASE_URL}walls/backwaters.webp`;
  const logo = new Path2D(markPath);
  let last = -1;
  function draw(t: number) {
    const power = smooth(t, 0.29, 0.43),
      reveal = smooth(t, 0.69, 0.84),
      loading = smooth(t, 0.4, 0.72);
    const frame = Math.floor((power + reveal + loading) * 100);
    if (last === frame) return;
    last = frame;
    ctx.fillStyle = "#030610";
    ctx.fillRect(0, 0, 1200, 750);
    ctx.globalAlpha = power;
    const gradient = ctx.createRadialGradient(600, 825, 0, 600, 825, 885);
    gradient.addColorStop(0, "#2968ed");
    gradient.addColorStop(0.46, "#0b255b");
    gradient.addColorStop(1, "#030711");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 750);
    ctx.save();
    ctx.translate(537, 258);
    ctx.scale(2.06, 2.06);
    ctx.fillStyle = "white";
    ctx.shadowColor = "#85c6ff";
    ctx.shadowBlur = 26;
    ctx.fill(logo, "evenodd");
    ctx.restore();
    ctx.textAlign = "center";
    ctx.font = "600 45px Inter, sans-serif";
    ctx.fillStyle = "white";
    ctx.fillText("AllenOS", 600, 410);
    ctx.fillStyle = "#ffffff36";
    ctx.fillRect(448, 485, 304, 5);
    ctx.fillStyle = "#fff";
    ctx.fillRect(448, 485, loading * 304, 5);
    if (wallpaper.naturalWidth) {
      ctx.globalAlpha = reveal;
      ctx.drawImage(wallpaper, 0, 0, 1200, 750);
    }
    ctx.globalAlpha = 1;
    texture.needsUpdate = true;
  }
  wallpaper.onload = () => {
    last = -1;
  };
  return { texture, draw };
}
export function build(scene: T.Scene) {
  const env = studio();
  scene.environment = env;
  scene.environmentIntensity = 1.35;
  const alloy = metal("#8292aa"),
    trim = metal("#292f3c"),
    glass = metal("#060913", 0.2, 0.25);
  box(scene, [6.4, 0.22, 4.05], [0, 0.122, 2], 0.103, alloy);
  box(scene, [6.24, 0.055, 3.9], [0, 0.028, 2], 0.026, trim);
  box(scene, [5.81, 0.019, 2.22], [0, 0.231, 1.31], 0.009, glass);
  box(scene, [2.48, 0.01, 1.36], [0, 0.231, 3.2], 0.005, trim);
  box(scene, [2.448, 0.011, 1.33], [0, 0.233, 3.2], 0.005, alloy);
  box(scene, [1.07, 0.053, 0.05], [0, 0.176, 4.017], 0.022, trim);
  for (const x of [-3.2, 3.2])
    for (const z of [0.48, 0.84]) box(scene, [0.016, 0.067, 0.197], [x, 0.123, z], 0.007, glass);
  const { texture, legends } = keyboard(scene);
  const lid = new T.Group();
  lid.position.y = 0.315;
  scene.add(lid);
  box(lid, [6.4, 4.05, 0.095], [0, 2.025, 0], 0.047, alloy);
  box(lid, [6.355, 4.016, 0.024], [0, 2.025, 0.049], 0.012, glass);
  box(lid, [0.65, 0.086, 0.01], [0, 3.956, 0.065], 0.004, glass);
  const panel = display();
  const screen = new T.Mesh(
    new T.PlaneGeometry(6.14, 3.8375),
    new T.MeshBasicMaterial({ map: panel.texture, toneMapped: false }),
  );
  screen.position.set(0, 2.02, 0.064);
  lid.add(screen);
  const hinge = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 5.66, 24), trim);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.235, 0.06);
  scene.add(hinge);
  const key = new T.DirectionalLight("#edf6ff", 2.35);
  key.position.set(-6, 7, 3);
  scene.add(key);
  const edge = new T.DirectionalLight("#5693ff", 1.85);
  edge.position.set(2, 2, -6);
  scene.add(edge);
  const glow = new T.PointLight("#2b76ff", 0, 9, 1.5);
  glow.position.set(0, 1.85, 0.92);
  scene.add(glow);
  const desk = new T.Mesh(
    new T.PlaneGeometry(180, 180),
    new T.ShaderMaterial({
      uniforms: { power: { value: 0 } },
      vertexShader: `varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `varying vec3 world; uniform float power;
 void main(){
 vec2 p=world.xz;float grain=fract(sin(dot(floor(p*450.),vec2(12.9898,78.233)))*43758.545);
 float bloom=exp(-length((p-vec2(0.,-.3))*vec2(.28,.33)));
 float strip=exp(-abs(p.y+3.)*.58-abs(p.x)*.22);
 vec3 color=vec3(.003,.005,.013)+vec3(.027,.07,.19)*bloom+vec3(.018,.055,.18)*strip;
 color+=vec3(.018,.058,.26)*power*exp(-length((p-vec2(0.,3.))*vec2(.39,.66)));
 vec2 dist=max(abs(p-vec2(0.,2.))-vec2(3.12,1.99),0.);
 color*=.09+.91*smoothstep(0.,1.12,length(dist));
 gl_FragColor=vec4(color*(.94+.12*grain),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  desk.rotation.x = -Math.PI / 2;
  const pool = desk.material.uniforms.power;
  scene.add(desk);
  return {
    screen,
    textures: [env, texture, panel.texture],
    update(t: number, camera: T.PerspectiveCamera, reverse: boolean) {
      const open = smooth(t, 0.045, 0.405),
        swing = smooth(t, 0, 0.61),
        push = smooth(t, 0.645, 1),
        power = smooth(t, 0.29, 0.48);
      lid.rotation.x = mix(Math.PI / 2, -0.115, open) + 0.115 * smooth(t, 0.62, 0.92);
      const distance = Math.max(10.25, 9.6 / camera.aspect);
      const angle = mix(-0.73, 0, swing),
        radius = mix(distance * 0.9, distance, swing) - 0.84 * smooth(t, 0.42, 0.72);
      const finalDistance = Math.min(4.44, 7 / camera.aspect);
      camera.position.set(
        Math.sin(angle) * radius,
        mix(4.35, 2.335, swing),
        mix(Math.cos(angle) * radius + 1.55 * (1 - swing), finalDistance, push),
      );
      camera.lookAt(0, mix(0.215, reverse ? 1.35 : 1.89, swing) + 0.445 * push, 1.9 * (1 - swing));
      glow.intensity = power * 6;
      pool.value = power;
      legends.material.opacity = 0.18 + 0.82 * power;
      panel.draw(t);
    },
  };
}
export default function Scene({
  progress,
  onReady,
  onFail,
  reverse,
}: {
  progress: MotionValue<number>;
  onReady: () => void;
  onFail: () => void;
  reverse: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!,
      scene = new T.Scene(),
      camera = new T.PerspectiveCamera(42, 1, 0.05, 180);
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
    } catch {
      onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const model = build(scene);
    function render() {
      model.update(progress.get(), camera, reverse);
      renderer.render(scene, camera);
    }
    function size() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      render();
    }
    el.addEventListener("webglcontextlost", onFail);
    const resize = new ResizeObserver(size);
    resize.observe(el);
    size();
    onReady();
    const stop = progress.on("change", render);
    return () => {
      stop();
      resize.disconnect();
      el.removeEventListener("webglcontextlost", onFail);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      model.textures.forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, [progress, onReady, onFail, reverse]);
  return <canvas aria-hidden="true" ref={ref} />;
}
