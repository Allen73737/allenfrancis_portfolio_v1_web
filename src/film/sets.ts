import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, build, canvas } from "../Scenes";

export type Frame = {
  time: number;
  aspect: number;
  w: number;
  h: number;
  mx: number;
  my: number;
  intro: number;
  enter: number;
  tap: number;
};
// s runs -1..0 while the act cuts in, 0..1 while it is pinned, 1..2 while it cuts out.
export interface FilmSet {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  update(s: number, f: Frame): void;
  shift(f: Frame, s: number): [number, number];
  anchors?: Record<string, T.Vector3>;
}
/** Where the hidden sparks are, as act, position and the stretch of the act they can be found in. */
export const hidden: [number, [number, number, number], number, number][] = [
  [1, [3.1, 3.9, -2.2], 0.08, 0.72],
  [3, [0.95, 4.12, -0.1], 0.14, 0.38],
  [4, [-2.3, 3.1, -27], 0.36, 0.62],
  [5, [3.3, 1.9, -3], 0.5, 0.98],
  [8, [45, 4.4, -6], 0.42, 0.66],
];

const mix = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp,
  ramp = T.MathUtils.smoothstep;
const BLUE = "#1252ff",
  CREAM = "#f3ecdf",
  INK = "#081129";
const SPARK = new T.Color(3.6, 0.62, 0.05);
const ORANGE = "#ff6a1a";
const TAU = Math.PI * 2;
const rand = T.MathUtils.seededRandom;
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const camera = (fov = 42) => new T.PerspectiveCamera(fov, 1, 0.05, 260);
/** Photoscanned surfaces and objects from Poly Haven (CC0), fetched once and decoded off the main thread. */
const FILES = `${import.meta.env.BASE_URL}film/`;
/** The sharp part of a photographed place. */
const BIG = /^at-[a-z]+$/;
const tiles = new Map<string, T.Texture>(),
  fetched = new Map<string, Promise<unknown>>();
function tile(name: string) {
  let t = tiles.get(name);
  if (!t) {
    tiles.set(name, (t = new T.Texture()));
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    t.flipY = false;
  }
  return t;
}
const once = (name: string, load: () => Promise<unknown>) => {
  if (!fetched.has(name)) fetched.set(name, load());
  return fetched.get(name)!;
};
/** Waits for surfaces to arrive. */
export const need = (...names: string[]) =>
  Promise.all(
    names.map((name) =>
      once(name, async () => {
        const file = await fetch(`${FILES}${name}.webp`);
        if (!file.ok) throw new Error(`${name} is missing`);
        const t = tile(name),
          big = BIG.test(name);
        // A phone screen cannot show the whole picture's detail, so it keeps a quarter of it in memory.
        const fit: ImageBitmapOptions = big && matchMedia("(pointer: coarse)").matches ? { resizeWidth: 1536, resizeHeight: 768, resizeQuality: "high" } : {};
        t.image = await createImageBitmap(await file.blob(), { imageOrientation: "flipY", colorSpaceConversion: "none", ...fit });
        if (name.startsWith("at-") && !name.endsWith("-glow")) {
          t.colorSpace = T.SRGBColorSpace;
          t.generateMipmaps = false;
          t.minFilter = T.LinearFilter;
          t.anisotropy = 1;
        }
        // Once it is on the graphics card, the large copy in main memory goes. The next showing reads it from the browser's cache.
        if (big)
          t.onUpdate = () => {
            (t.image as ImageBitmap).close();
            tiles.delete(name);
            fetched.delete(name);
          };
        t.needsUpdate = true;
      }),
    ),
  );
const props = new Map<string, T.Object3D>();
const fetchProps = (...names: string[]) =>
  Promise.all(
    names.map((name) =>
      once(name + ".glb", async () => {
        const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${FILES}${name}.glb`);
        scene.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          const m = o.material as T.MeshStandardMaterial;
          for (const map of [m.map, m.normalMap, m.roughnessMap]) if (map) map.anisotropy = 8;
        });
        props.set(name, scene);
      }),
    ),
  );
/** A scanned object, centred and scaled so its widest side measures `size`. */
function scanned(name: string, size: number) {
  return settle(props.get(name)!.clone(), size);
}
function settle(model: T.Object3D, size: number) {
  model.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model),
    k = size / Math.max(...bounds.getSize(V(0, 0, 0)).toArray()),
    holder = new T.Group();
  model.position.sub(bounds.getCenter(V(0, 0, 0)));
  const scaled = new T.Group();
  scaled.scale.setScalar(k);
  scaled.add(model);
  holder.add(scaled);
  return holder;
}
const smudges = () => tile("smudge");
/** Surface detail that separates a material from a colour. */
type Grain = "plastic" | "peel" | "brushed" | "weave" | "rubber" | "knurl" | "drops" | "leather" | "floor";
const sources: Partial<Record<Grain, string>> = { rubber: "track_n", floor: "floor_n" };
const grains = new Map<string, T.Texture>();
function grain(kind: Grain, repeat: number) {
  const key = kind + repeat;
  if (!grains.has(key)) {
    const texture = tile(sources[kind] ?? kind).clone();
    texture.repeat.setScalar(repeat);
    texture.needsUpdate = true;
    grains.set(key, texture);
  }
  return grains.get(key)!;
}
/** Turns a painted height map into a normal map, so engraving catches light crisply. */
function relief(image: HTMLCanvasElement, depth: number) {
  const N = 512,
    { ctx, texture } = canvas(N, N);
  ctx.drawImage(image, 0, 0, N, N);
  const from = ctx.getImageData(0, 0, N, N),
    to = ctx.createImageData(N, N),
    at = (x: number, y: number) => from.data[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * depth,
        dy = (at(x, y + 1) - at(x, y - 1)) * depth,
        l = Math.hypot(dx, dy, 1),
        i = (y * N + x) * 4;
      to.data.set([(dx / l / 2 + 0.5) * 255, (dy / l / 2 + 0.5) * 255, (1 / l / 2 + 0.5) * 255, 255], i);
    }
  ctx.putImageData(to, 0, 0);
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
}
/** Gives a material a physical surface. */
export function surface<M extends T.MeshStandardMaterial>(material: M, kind: Grain, depth: number, repeat = 1) {
  material.normalMap = grain(kind, repeat);
  material.normalScale.setScalar(depth);
  material.roughnessMap ??= smudges();
  return material;
}
/** A worn tabletop, photographed. */
function timber(across: number, deep: number) {
  const [map, normalMap] = ["walnut", "walnut_n"].map((name) => {
    const t = tile(name).clone();
    t.repeat.set(across, deep);
    t.needsUpdate = true;
    return t;
  });
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map, normalMap, normalScale: new T.Vector2(1.4, 1.4), roughness: 0.72, roughnessMap: smudges() });
}
const gloss = (color: T.ColorRepresentation, roughness = 0.28, metalness = 0.02) =>
  surface(
    roughness < 0.36 && metalness < 0.5
      ? new T.MeshPhysicalMaterial({ color, roughness: roughness + 0.24, metalness, clearcoat: 0.8, clearcoatRoughness: 0.09 })
      : new T.MeshStandardMaterial({ color, roughness: roughness * 1.25, metalness }),
    "plastic", 0.5, 3,
  );
const glow = (r: number, g: number, b: number) =>
  new T.MeshBasicMaterial({ color: new T.Color(r, g, b) });
const portrait = (f: Frame) => f.aspect < 0.95;
// Pull back on narrow screens so the subject keeps its width.
const fit = (f: Frame, base = 1.45) => Math.max(1, base / f.aspect);

/** A lighting rig rendered to an HDR environment, so gloss and metal reflect real softboxes. */
type Panel = [number, number, number, number, number, string, number];
function rig(renderer: T.WebGLRenderer, real: string, power: number, room: string, panels: Panel[], turn = 0) {
  const set = new T.Scene();
  pmrem ??= new T.PMREMGenerator(renderer);
  // A photographed studio (or sky) surrounds the softboxes, so reflections have something true in them.
  const around = new T.Mesh(
    new T.SphereGeometry(60, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { map: { value: tile(real) }, turn: { value: turn }, tint: { value: new T.Color(room).multiplyScalar(power) } },
      vertexShader: `varying vec3 way; void main(){ way=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 way; uniform sampler2D map; uniform vec3 tint; uniform float turn; void main(){ vec3 d=normalize(way);
 vec3 c=textureLod(map,vec2(atan(d.z,d.x)/6.28318+.5+turn,asin(d.y)/3.14159+.5),0.).rgb; gl_FragColor=vec4(pow(c,vec3(4.))*48.*tint,1.); }`,
    }),
  );
  set.add(around);
  for (const [x, y, z, w, h, color, power] of panels) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    set.add(panel);
  }
  const { texture } = pmrem.fromScene(set, 0.015);
  set.traverse((o) => o instanceof T.Mesh && (o.geometry.dispose(), o.material.dispose()));
  return texture;
}
/** Three lit rooms to reflect, each rendered the first time a world asks for it. */
type Room = "day" | "night";
/** One generator for all three rooms: making a new one recompiles its shaders. */
let pmrem: T.PMREMGenerator | null = null;
let rooms: Partial<Record<Room, T.Texture>> = {},
  studio: T.WebGLRenderer;
export function room(name: Room) {
  return (rooms[name] ??= rig(studio, "room-" + name, ...plans[name]));
}
const plans: Record<Room, [number, string, Panel[]]> = {
  day: [0.9, "#b8c0d4", [
    [-5, 7, 4, 7, 4, "#fff4e4", 7], [7, 3, 3, 2, 7, "#dce8ff", 5], [0, 2, -8, 12, 3, "#ffffff", 2.4],
    [0, -6, 0, 14, 14, "#cfc4b0", 0.8], [-8, 1, -2, 1, 6, "#8fb0ff", 4],
  ]],
  night: [0.3, "#8a9ad8", [
    [-6, 5, 4, 8, 1.1, "#cfe0ff", 9], [7, 2, 2, 0.8, 8, "#5a7dff", 11], [0, 8, -3, 9, 2, "#ffffff", 4],
    [3, 1, -8, 10, 0.5, "#8c7bff", 9], [-7, -1, -4, 0.6, 5, "#ff7a2a", 5], [0, 4, 9, 9, 3, "#b9c8ff", 1.6],
  ]],
};
/**
 * Photographed places from Poly Haven (CC0). Each has a sharp picture of the part the camera looks at, a small one of
 * everything around it, and the light measured on the spot. `middle` is what stands straight ahead; x and y are the corner of the sharp part.
 */
const places = {
  den: { middle: 0.57, x: 0.3824, y: 0.3291 },
  loft: { middle: 0.3, x: 0.1124, y: 0.3569 },
  hill: { middle: 0.62, x: 0.4325, y: 0.29 },
  kitchen: { middle: 0.57, x: 0.3824, y: 0.3569 },
  city: { middle: 0.55, x: 0.3624, y: 0.2678 },
  plant: { middle: 0.5, x: 0.3125, y: 0.3125 },
  studio: { middle: 0.6, x: 0.4125, y: 0.4347 },
  stadium: { middle: 0.72, x: 0.5325, y: 0.2792 },
};
type Place = keyof typeof places;
const arrive = (name: Place) => need(`at-${name}`, `at-${name}-all`, `at-${name}-glow`);
/** Puts a set in a real place: the photograph around it, and that place's own light on everything in it. */
function visit(scene: T.Scene, name: Place, { light = 1, dim = 1, tint = "#ffffff", panels = [] as Panel[] } = {}) {
  const { middle, x, y } = places[name];
  scene.background = new T.Color("#000000");
  scene.environment = rig(studio, `at-${name}-glow`, 1, "#ffffff", panels, middle - 0.25);
  scene.environmentIntensity = light;
  const air = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      sharp: { value: tile(`at-${name}`) },
      all: { value: tile(`at-${name}-all`) },
      corner: { value: new T.Vector2(x, 1 - y - 0.375) },
      middle: { value: middle },
      tint: { value: new T.Color(tint).multiplyScalar(dim) },
    },
    vertexShader: `varying vec3 way; void main(){ way=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }`,
    fragmentShader: `varying vec3 way; uniform sampler2D sharp,all; uniform vec2 corner; uniform float middle; uniform vec3 tint;
void main(){ vec3 d=normalize(way); vec2 p=vec2(fract(atan(d.x,-d.z)/6.2831853+middle),asin(clamp(d.y,-1.,1.))/3.1415927+.5);
 vec2 q=vec2(fract(p.x-corner.x),p.y-corner.y)/.375, e=min(q,1.-q); float k=smoothstep(0.,.05,min(e.x,e.y));
 vec3 c=k<1.?textureLod(all,p,0.).rgb:vec3(0.); if(k>0.) c=mix(c,textureLod(sharp,clamp(q,.001,.999),0.).rgb,k);
 gl_FragColor=vec4(c*tint,1.); }`,
  });
  const around = new T.Mesh(new T.SphereGeometry(1, 32, 16), air);
  around.renderOrder = -10;
  around.frustumCulled = false;
  scene.add(around);
  return around;
}
export function radial(color: string) {
  const { ctx, texture } = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color + "70");
  g.addColorStop(1, color + "00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture;
}
function shade(size: number, opacity = 0.35) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({
      map: radial("#0a0705"),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
function lights(scene: T.Scene, key = 2.2, fill = "#7fa6ff") {
  const a = new T.DirectionalLight("#fff6ea", key);
  a.position.set(-5, 8, 7);
  const b = new T.DirectionalLight(fill, key * 0.6);
  b.position.set(6, 2, -5);
  scene.add(a, b);
  return a;
}
/** Joins the still parts of one object that share a look, so a detailed model costs a handful of draws. */
function fuse(node: T.Object3D, deep = false, keep: T.Object3D[] = []) {
  if (deep) [...node.children].forEach((child) => child.children.length && fuse(child, true, keep));
  const looks = new Map<string, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>();
  for (const child of node.children) {
    if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh || child instanceof T.SkinnedMesh || child.children.length || keep.includes(child)) continue;
    const m = child.material;
    if (!(m instanceof T.MeshStandardMaterial || m instanceof T.MeshBasicMaterial) || m.transparent) continue;
    const r = m as T.MeshPhysicalMaterial;
    const look = [m.type, m.color.toArray(), r.roughness, r.metalness, r.clearcoat, r.normalScale?.x, r.normalMap?.uuid, m.map?.uuid, m.side].join();
    looks.set(look, [...(looks.get(look) ?? []), child]);
  }
  for (const parts of looks.values()) {
    if (parts.length < 2) continue;
    const shapes = parts.map((part) => {
      part.updateMatrix();
      const shape = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      return shape.applyMatrix4(part.matrix);
    });
    const whole = mergeGeometries(shapes);
    shapes.forEach((shape) => shape.dispose());
    if (!whole) continue;
    node.remove(...parts);
    node.add(new T.Mesh(whole, parts[0].material));
  }
  return node;
}
/** Turns shadows on for a finished set; `floor` adds an invisible ground that only catches them. */
function shadows(scene: T.Scene, key: T.DirectionalLight, reach: number, floor?: number, parent: T.Object3D = scene) {
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 60 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
    o.receiveShadow = true;
    o.castShadow = !o.material.transparent;
  });
  if (floor === undefined) return;
  const ground = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShadowMaterial({ color: "#0a0705", opacity: 0.5 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = floor;
  ground.receiveShadow = true;
  parent.add(ground);
}
/** Every world carries the same number of lights and some fog, so they can all share the same compiled shaders. */
export function conform(scene: T.Scene) {
  scene.fog ??= new T.Fog("#000000", 900, 1000);
  const suns: T.DirectionalLight[] = [];
  let bulbs = 0;
  scene.traverse((o) => (o instanceof T.DirectionalLight ? suns.push(o) : o instanceof T.PointLight && bulbs++));
  const sun = suns.find((l) => l.castShadow) ?? suns[0];
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.userData.sun = sun;
  scene.traverse((o) => {
    if (o instanceof T.Mesh) for (const m of [o.material].flat() as T.Material[]) m.forceSinglePass = true;
  });
  if (!bulbs) scene.add(new T.PointLight("#ffffff", 0, 1));
}
/** Light you can see in the air: a soft cone that fades with distance. */
export function beam(from: T.Vector3, to: T.Vector3, near: number, far: number, color: string, power: number) {
  const length = from.distanceTo(to);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { color: { value: new T.Color(color) }, power: { value: power } },
    vertexShader: `varying float v; varying vec3 n,e; void main(){ v=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying float v; varying vec3 n,e; uniform vec3 color; uniform float power;
void main(){ float rim=pow(abs(dot(normalize(n),normalize(e))),2.2); gl_FragColor=vec4(color*power*rim*v*v*smoothstep(1.,.72,v),1.); }`,
  });
  const mesh = new T.Mesh(new T.CylinderGeometry(near, far, length, 32, 1, true), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(to).normalize());
  return mesh;
}
function label(text: string, width: number, color: string, size = 150, px = 1024, high = 256) {
  const { ctx, texture } = canvas(px, high);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fontStretch = "semi-condensed";
  ctx.font = `900 ${size * 1.12}px "Mona Sans", sans-serif`;
  ctx.fillText(text, px / 2, high * 0.523, px - 30);
  texture.anisotropy = 4;
  return new T.Mesh(
    new T.PlaneGeometry(width, (width * high) / px),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
}
function dust(count: number, spread: [number, number, number], color: T.ColorRepresentation, size: number) {
  const at = new Float32Array(count * 3);
  for (let i = 0; i < at.length; i++) at[i] = (rand() - 0.5) * spread[i % 3];
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(at, 3));
  return new T.Points(
    geometry,
    new T.PointsMaterial({ color, size, map: radial("#ffffff"), transparent: true, depthWrite: false }),
  );
}
/** The spark and the line it burns along: the one orange thing in every act. */
function signal(points: T.Vector3[], radius = 0.02, tail = 0.3, size = 1) {
  const curve = new T.CatmullRomCurve3(points, false, "centripetal");
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { head: { value: 0 }, tail: { value: tail }, color: { value: SPARK } },
    vertexShader: `varying float u; void main(){ u=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float u; uniform float head,tail; uniform vec3 color;
void main(){ float k=step(u,head)*smoothstep(head-tail,head,u); gl_FragColor=vec4(color*(.35+k),k*k*.95+step(u,head)*.07); }`,
  });
  const group = new T.Group(),
    line = new T.Mesh(new T.TubeGeometry(curve, 260, radius, 6), material);
  const head = spark(size);
  line.frustumCulled = false;
  group.add(line, head);
  const at = V(0, 0, 0);
  return {
    group,
    head,
    at,
    set(u: number) {
      const k = clamp(u, 0, 1);
      material.uniforms.head.value = u;
      curve.getPointAt(k, at);
      head.position.copy(at);
      head.visible = u > 0 && u < 1.02;
    },
  };
}
export function spark(size = 1) {
  const group = new T.Group();
  const halo = new T.Sprite(
    new T.SpriteMaterial({ map: radial("#ff7a22"), transparent: true, depthWrite: false }),
  );
  halo.scale.setScalar(size);
  const core = new T.Mesh(
    new T.SphereGeometry(0.075 * size, 16, 12),
    new T.MeshBasicMaterial({ color: SPARK }),
  );
  // Anamorphic flare: the wide streak old cinema lenses draw through a bright point.
  const streak = new T.Sprite(
    new T.SpriteMaterial({ map: radial("#ff9a4a"), transparent: true, opacity: 0.5, depthWrite: false }),
  );
  streak.scale.set(5.5 * size, 0.07 * size, 1);
  group.add(halo, core, streak);
  return group;
}
function capGeometry(w: number, h: number, d: number) {
  const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - 0.2 * (p.getY(i) / h + 0.5);
    // Real caps are dished so a fingertip finds the middle.
    const x = p.getX(i) / w, z = p.getZ(i) / d,
      dish = p.getY(i) > h * 0.48 ? Math.max(0, 1 - (x * x + z * z) * 5) * h * 0.05 : 0;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) - dish, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Stretches texture coordinates, so one tile keeps its real size on a long surface. */
function tileUp(geometry: T.BufferGeometry, x: number, y: number) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * x, uv.getY(i) * y);
}

/* ---------- Props ---------- */
export function makeBuddy() {
  const group = new T.Group(),
    head = new T.Group();
  // Moulded plastic from another decade: matte, finely grained and a little yellowed.
  const cream = gloss("#e9dcc0", 0.43),
    blue = gloss("#1a44d6", 0.4),
    rubber = gloss("#15161b", 0.7),
    steel = gloss("#dfe4ee", 0.14, 0.95);
  const leather = surface(new T.MeshStandardMaterial({ color: "#0d3ecb", roughness: 0.62 }), "leather", 1.9, 3);
  leather.color.set("#16255e");
  group.add(head);
  head.position.y = 2.05;
  box(head, [2.5, 2.2, 1.75], [0, 0, 0], 0.46, cream);
  box(head, [2.08, 1.72, 0.3], [0, 0.02, 0.82], 0.15, gloss("#d8cfbf", 0.4));
  box(head, [1.86, 1.5, 0.3], [0, 0.02, 0.88], 0.15, rubber);
  // The tube behind the glass: brighter in the middle, with faint scanlines.
  const tube = canvas(512, 420),
    shine = tube.ctx.createRadialGradient(256, 190, 20, 256, 210, 330);
  shine.addColorStop(0, "#3d7bff"); shine.addColorStop(0.55, "#1450f2"); shine.addColorStop(1, "#0a2fb4");
  tube.ctx.fillStyle = shine;
  tube.ctx.fillRect(0, 0, 512, 420);
  tube.ctx.fillStyle = "rgba(0,8,60,.16)";
  for (let y = 0; y < 420; y += 5) tube.ctx.fillRect(0, y, 512, 2);
  // A picture tube bulges, and its corners are round.
  const bulge = (w: number, h: number, depth: number) => {
    const shape = new T.PlaneGeometry(w, h, 28, 22),
      at = shape.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const u = (at.getX(i) / w) * 2, v = (at.getY(i) / h) * 2,
        k = Math.max(1, (Math.abs(u) ** 9 + Math.abs(v) ** 9) ** (1 / 9));
      at.setXYZ(i, ((u / k) * w) / 2, ((v / k) * h) / 2, depth * (1 - (u * u) / k / k * 0.5 - (v * v) / k / k * 0.5));
    }
    shape.computeVertexNormals();
    return shape;
  };
  const screen = new T.Mesh(
    bulge(1.68, 1.32, 0.012),
    new T.MeshStandardMaterial({ map: tube.texture, emissiveMap: tube.texture, emissive: "#ffffff", emissiveIntensity: 0.45, roughness: 0.6 }),
  );
  screen.position.set(0, 0.02, 1.031);
  // The glass in front only adds what it reflects: the window, the lamp, whoever is standing there.
  const glass = new T.Mesh(bulge(1.68, 1.32, 0.058), new T.MeshStandardMaterial({ color: "#000000", roughness: 0.07, envMap: room("day"), envMapIntensity: 1.5, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  glass.position.set(0, 0.02, 1.034);
  glass.renderOrder = 3;
  head.add(screen, glass);
  // Years of dust sit where the tube meets its frame, and shade gathers in the recess.
  const grime = canvas(512, 424);
  grime.ctx.filter = "blur(9px)";
  grime.ctx.strokeStyle = "rgba(28,18,8,.75)";
  grime.ctx.lineWidth = 15;
  grime.ctx.beginPath(); grime.ctx.roundRect(28, 30, 456, 364, 40); grime.ctx.stroke();
  const dirt = new T.Mesh(new T.PlaneGeometry(2.05, 1.7), new T.MeshBasicMaterial({ map: grime.texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  dirt.position.set(0, 0.02, 0.9715);
  head.add(dirt);
  // The maker's plate.
  const plate = label("AllenOS", 0.34, "#3a3226", 150);
  plate.position.set(-0.68, -0.797, 0.9745);
  const model = label("MODEL AF-01", 0.3, "#6b604c", 92);
  model.position.set(0.42, -0.797, 0.9745);
  head.add(plate, model);
  // Moulding seam, cooling slots, screws and a power light.
  const seam = box(head, [2.5, 2.2, 1.75], [0, 0, 0], 0.46, gloss("#a89f8d", 0.7));
  seam.scale.set(1.005, 1.005, 0.012);
  seam.position.z = -0.1;
  const slot = new T.InstancedMesh(new T.CapsuleGeometry(0.022, 0.5, 4, 8), new T.MeshStandardMaterial({ color: "#3b362d", roughness: 0.9 }), 18),
    spin = new T.Matrix4();
  for (let i = 0; i < 18; i++) slot.setMatrixAt(i, spin.makeRotationX(Math.PI / 2).setPosition((i % 9) * 0.14 - 0.56, 1.095, i < 9 ? -0.5 : 0.35));
  head.add(slot);
  for (const x of [-0.965, 0.965])
    for (const y of [-0.765, 0.805]) {
      const screw = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.02, 14), steel);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(x, y, 0.968);
      head.add(screw);
      for (const turn of [0.5, 0.5 + Math.PI / 2]) {
        const cross = new T.Mesh(new T.BoxGeometry(0.042, 0.009, 0.004), rubber);
        cross.position.set(x, y, 0.978);
        cross.rotation.z = turn + x;
        head.add(cross);
      }
    }
  const lamp = new T.Mesh(new T.SphereGeometry(0.028, 12, 8), new T.MeshBasicMaterial({ color: SPARK }));
  lamp.position.set(0.8, -0.79, 0.972);
  head.add(lamp);
  const face = new T.Group();
  face.position.set(0, 0.06, 1.045);
  head.add(face);
  const white = glow(1.6, 1.65, 1.75);
  const eyes = [-0.34, 0.34].map((x) => {
    const eye = new T.Mesh(new T.CapsuleGeometry(0.078, 0.25, 6, 14), white);
    eye.position.set(x, 0.1, 0);
    eye.scale.z = 0.3;
    face.add(eye);
    return eye;
  });
  const smile = new T.Mesh(new T.TorusGeometry(0.15, 0.036, 10, 28, Math.PI), white);
  smile.rotation.z = Math.PI;
  smile.position.y = -0.24;
  face.add(smile);
  // Spring steel under a stitched leather cushion, like a pair that has been worn for years.
  const strap = (radius: number, width: number, thick: number, from: number, to: number) => {
    const shape = new T.Shape();
    shape.absarc(0, 0, radius + thick / 2, from, to, false);
    shape.absarc(0, 0, radius - thick / 2, to, from, true);
    const g = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: thick * 0.35, bevelThickness: thick * 0.35, bevelSegments: 4, curveSegments: 56 });
    return g.translate(0, 0, -width / 2);
  };
  const steelBand = new T.Mesh(strap(1.45, 0.16, 0.03, 0.02, Math.PI - 0.02), steel),
    cushion = new T.Mesh(strap(1.41, 0.3, 0.12, 0.42, Math.PI - 0.42), leather);
  tileUp(cushion.geometry as T.ExtrudeGeometry, 1.4, 1.4);
  steelBand.position.y = cushion.position.y = 0.06;
  head.add(steelBand, cushion);
  const thread = new T.InstancedMesh(new T.CapsuleGeometry(0.008, 0.034, 3, 6), gloss("#e8dcc4", 0.6), 104);
  for (let i = 0; i < 104; i++) {
    const a = 0.47 + ((i % 52) / 51) * (Math.PI - 0.94);
    thread.setMatrixAt(i, new T.Matrix4().makeRotationZ(a).setPosition(Math.cos(a) * 1.512, Math.sin(a) * 1.512 + 0.06, i < 52 ? 0.125 : -0.125));
  }
  head.add(thread);
  // Fine holes over the drivers.
  const holes = canvas(256, 256);
  holes.ctx.fillStyle = "#fff"; holes.ctx.fillRect(0, 0, 256, 256);
  holes.ctx.fillStyle = "#101010";
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) {
    const px = x * 12 + (y % 2) * 6, py = y * 12;
    if (Math.hypot(px - 128, py - 128) < 104) { holes.ctx.beginPath(); holes.ctx.arc(px, py, 3.4, 0, TAU); holes.ctx.fill(); }
  }
  for (const side of [-1, 1]) {
    const turned = <M extends T.Mesh>(mesh: M, x: number) => {
      mesh.rotation.z = (Math.PI / 2) * -side;
      mesh.position.set(side * x, -0.05, 0);
      head.add(mesh);
      return mesh;
    };
    turned(new T.Mesh(new T.LatheGeometry([[0, 0], [0.58, 0], [0.655, 0.05], [0.67, 0.12], [0.67, 0.2], [0.655, 0.215], [0.655, 0.235], [0.67, 0.25], [0.66, 0.31], [0.62, 0.35], [0.46, 0.37], [0.44, 0.355], [0, 0.355]].map(([x, y]) => new T.Vector2(x, y)), 56), blue), 1.33);
    const pad = new T.Mesh(new T.TorusGeometry(0.5, 0.19, 18, 48), leather);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(side * 1.3, -0.05, 0);
    head.add(pad);
    turned(new T.Mesh(new T.TorusGeometry(0.44, 0.018, 10, 56), steel), 1.695).rotation.set(0, Math.PI / 2, 0);
    const grille = new T.Mesh(new T.CircleGeometry(0.43, 48), new T.MeshStandardMaterial({ map: holes.texture, color: "#b9bfcc", metalness: 0.9, roughness: 0.42 }));
    grille.rotation.y = (Math.PI / 2) * side;
    grille.position.set(side * 1.69, -0.05, 0);
    head.add(grille);
    // The steel arm that lets each cup slide on the band.
    const tilt = 0.33,
      out = (radius: number, along = 0) => V(side * (Math.cos(tilt) * radius - Math.sin(tilt) * along), Math.sin(tilt) * radius + Math.cos(tilt) * along + 0.06, 0);
    const arm = box(head, [0.035, 0.66, 0.15], [0, 0, 0], 0.014, steel);
    arm.position.copy(out(1.475));
    arm.rotation.z = side * tilt;
    for (const along of [-0.02, 0.22]) {
      const rivet = new T.Mesh(new T.SphereGeometry(0.03, 12, 8), steel);
      rivet.position.copy(out(1.488, along));
      head.add(rivet);
    }
  }
  const foot = new T.Mesh(new T.CylinderGeometry(0.42, 0.62, 0.3, 36), steel);
  foot.position.y = 0.82;
  const collar = new T.Mesh(new T.CylinderGeometry(0.44, 0.44, 0.07, 36), rubber),
    skirt = new T.Mesh(new T.CylinderGeometry(0.64, 0.66, 0.05, 48), rubber);
  collar.position.y = 0.985;
  skirt.position.y = 0.655;
  group.add(foot, collar, skirt);
  const board = new T.Group();
  board.position.set(0, 0.34, 1.35);
  board.rotation.x = 0.1;
  group.add(board);
  box(board, [3.5, 0.24, 1.35], [0, 0, 0], 0.11, cream);
  const keys = new T.InstancedMesh(capGeometry(0.23, 0.15, 0.23), gloss("#ffffff", 0.45), 52);
  const m = new T.Matrix4();
  for (let i = 0; i < 52; i++) {
    const c = i % 13,
      r = Math.floor(i / 13);
    keys.setMatrixAt(i, m.makeTranslation(-1.5 + c * 0.25, 0.18, -0.42 + r * 0.28));
    keys.setColorAt(i, new T.Color(c > 9 && r > 1 ? BLUE : i === 0 ? ORANGE : "#fffaf0"));
  }
  board.add(keys);
  // What is printed on the keys.
  const print = canvas(1664, 560);
  print.ctx.textAlign = "center"; print.ctx.textBaseline = "middle";
  "esc,1,2,3,4,5,6,7,8,9,0,-,del|tab,Q,W,E,R,T,Y,U,I,O,P,[,]|caps,A,S,D,F,G,H,J,K,L,;,',ret|shift,Z,X,C,V,B,N,M,?,↑,←,↓,→".split("|").forEach((row, r) =>
    row.split(",").forEach((name, c) => {
      print.ctx.font = `700 ${name.length > 1 ? 27 : 46}px "Mona Sans", sans-serif`;
      print.ctx.fillStyle = (c > 9 && r > 1) || !(c + r) ? "#ffffff" : "#4a4336";
      print.ctx.fillText(name, 64 + c * 128, 70 + r * 140);
    }),
  );
  print.texture.anisotropy = 8;
  const legends = new T.Mesh(new T.PlaneGeometry(13 * 0.25, 4 * 0.28), new T.MeshStandardMaterial({ map: print.texture, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  legends.rotation.x = -Math.PI / 2;
  legends.position.set(0, 0.259, 0);
  board.add(legends);
  const coil = new T.CatmullRomCurve3(
    Array.from({ length: 90 }, (_, i) => {
      const k = i / 89,
        a = k * TAU * 11;
      return V(1.75 + Math.sin(k * 3) * 0.75, 0.05 + Math.cos(a) * 0.11, -0.2 - k * 1.5 + Math.sin(a) * 0.11);
    }),
  );
  board.add(new T.Mesh(new T.TubeGeometry(coil, 420, 0.04, 6), blue));
  fuse(group, true, [...eyes, smile, glass]);
  return {
    group,
    head,
    look(x: number, y: number, time: number) {
      head.rotation.set(-y * 0.22, x * 0.42, -x * 0.05);
      face.position.x = x * 0.16;
      face.position.y = 0.06 + y * 0.1;
      const blink = time % 3.7 < 0.13 ? 0.1 : 1;
      eyes.forEach((e) => (e.scale.y = blink));
    },
  };
}
const leafGeometry = (() => {
  const g = new T.PlaneGeometry(1, 0.5, 10, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      w = Math.sin(u * Math.PI) ** 0.8,
      v = p.getY(i) * w;
    p.setXYZ(i, u, 0.1 * Math.sin(u * 2.4) + Math.abs(v) * 0.35, v);
  }
  g.computeVertexNormals();
  return g;
})();
const green = () => new T.MeshStandardMaterial({ color: "#2c7a3d", roughness: 0.55, side: T.DoubleSide });
function makeOrange(size = 0.5) {
  const group = new T.Group();
  const flesh = new T.SphereGeometry(size, 44, 32),
    p = flesh.attributes.position;
  // Flattened at the poles, with a dimple where the stem sits.
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / size,
      dimple = y > 0.9 ? (y - 0.9) * 0.9 : 0;
    p.setXYZ(i, p.getX(i) * 1.02, (y * 0.95 - dimple) * size, p.getZ(i));
  }
  flesh.computeVertexNormals();
  const fruit = new T.Mesh(
    flesh,
    surface(new T.MeshPhysicalMaterial({ color: "#f5720c", roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 }), "peel", 1.1, 2),
  );
  const mat = green(),
    leaf = new T.Mesh(leafGeometry, mat);
  leaf.scale.setScalar(size * 1.25);
  leaf.position.set(0, size * 0.9, 0);
  leaf.rotation.set(0.1, 0.5, 0.3);
  const stem = new T.Mesh(new T.CylinderGeometry(size * 0.04, size * 0.06, size * 0.26, 8), mat);
  stem.position.y = size * 0.95;
  group.add(fruit, leaf, stem);
  return fuse(group);
}
/** Struck silver: the picture is both colour and relief, so the light finds the edges. */
function makeMedal() {
  const group = new T.Group(),
    silver = surface(new T.MeshStandardMaterial({ color: "#bcc5d3", roughness: 0.3, metalness: 1 }), "brushed", 0.3, 2);
  const { ctx, texture } = canvas(1024, 1024);
  ctx.fillStyle = "#c9d2df";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.translate(512, 512);
  const ring = (radius: number, width: number, color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
  };
  ring(470, 20, "#ffffff"); ring(440, 8, "#3a4356"); ring(340, 6, "#3a4356");
  for (const side of [-1, 1])
    for (let i = 0; i < 13; i++) {
      const a = Math.PI / 2 + side * (0.22 + i * 0.185);
      ctx.save();
      ctx.rotate(a); ctx.translate(390, 0); ctx.rotate(side * 1.05);
      ctx.fillStyle = "#39425a"; ctx.beginPath(); ctx.ellipse(3, 4, 44, 15, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "#f4f8ff"; ctx.beginPath(); ctx.ellipse(0, 0, 41, 12, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fontStretch = "condensed";
  ctx.font = '900 250px "Mona Sans", sans-serif';
  ctx.fillStyle = "#ffffff"; ctx.fillText("4×100", -4, -4, 600);
  ctx.fillStyle = "#1a2136"; ctx.fillText("4×100", 3, 4, 600);
  ctx.font = '800 62px "Mona Sans", sans-serif';
  ctx.fillText("RELAY", 0, 168);
  ctx.fillText("CBSE", 0, -172);
  texture.anisotropy = 8;
  const face = new T.MeshStandardMaterial({ color: "#a9b2c2", map: texture, normalMap: relief(ctx.canvas, 4), roughnessMap: smudges(), roughness: 0.34, metalness: 0.95 });
  // Warm places would turn the silver to gold. Neutral reflections keep it silver.
  for (const metal of [silver, face]) Object.assign(metal, { envMap: room("day"), envMapIntensity: 0.8 });
  const disc = new T.Mesh(new T.CylinderGeometry(1, 1, 0.13, 72), silver);
  disc.rotation.x = Math.PI / 2;
  const rim = new T.Mesh(new T.TorusGeometry(0.985, 0.06, 14, 90), silver);
  group.add(disc, rim);
  const cloth = surface(new T.MeshStandardMaterial({ color: BLUE, roughness: 0.85 }), "weave", 1.2, 4);
  for (const side of [1, -1]) {
    const art = new T.Mesh(new T.CircleGeometry(0.95, 64), face);
    art.position.z = side * 0.068;
    if (side < 0) art.rotation.y = Math.PI;
    group.add(art);
    for (const x of [-1, 1]) {
      const strap = box(group, [0.34, 3.4, 0.03], [x * 0.5, 2.6, side * 0.02], 0.014, cloth);
      strap.rotation.z = -x * 0.3;
    }
  }
  const loop = new T.Mesh(new T.TorusGeometry(0.15, 0.035, 10, 28), silver);
  loop.position.y = 1.1;
  group.add(loop);
  return group;
}
/** A limb that swells where the muscle is and narrows at the joint. */
/**
 * A sprinter from one skinned body: real proportions, a cut singlet, and a skeleton of thirteen joints.
 * The body comes from MakeHuman's public-domain base mesh.
 */
const SKELETON: [string, string | null][] = [
  ["hips", null], ["torso", "hips"], ["head", "torso"], ["armL", "torso"], ["foreL", "armL"], ["armR", "torso"], ["foreR", "armR"],
  ["legL", "hips"], ["shinL", "legL"], ["footL", "shinL"], ["legR", "hips"], ["shinR", "legR"], ["footR", "shinR"],
];
/** What a runner is made of: each part has its own surface. */
const PARTS = { skin: ["skin"], kit: ["shirt", "shorts"], bib: ["bib", "back"], crop: ["crop"], swept: ["swept"], shoe: ["shoe"], brow: ["brow"], eye: ["eye"] };
type Part = { shape: T.BufferGeometry; sizes: [string, number][] };
type Body = Record<keyof typeof PARTS, Part> & { joints: Record<string, [number, number, number]> };
let body: Body | null = null;
function human(): Body {
  if (body) return body;
  const model = props.get("runner")!;
  model.updateMatrixWorld(true);
  const gather = (names: string[]): Part => {
    const list: T.BufferGeometry[] = [], sizes: [string, number][] = [];
    for (const name of names) {
      const mesh = model.getObjectByName(name) as T.Mesh,
        g = new T.BufferGeometry();
      // Packed integers become plain numbers, so the joints and the skin share one space.
      for (const [key, size] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2], ["skinIndex", 4], ["skinWeight", 4]] as const) {
        const from = mesh.geometry.getAttribute(key),
          data = new (key === "skinIndex" ? Uint16Array : Float32Array)(from.count * size);
        for (let i = 0; i < from.count; i++) for (let k = 0; k < size; k++) data[i * size + k] = from.getComponent(i, k);
        g.setAttribute(key, new T.BufferAttribute(data, size));
      }
      g.setIndex(mesh.geometry.index!.clone());
      g.applyMatrix4(mesh.matrixWorld);
      sizes.push([name, g.attributes.position.count]);
      list.push(g);
    }
    return { shape: mergeGeometries(list), sizes };
  };
  const made = { joints: model.userData.joints } as Body;
  for (const key in PARTS) made[key as keyof typeof PARTS] = gather(PARTS[key as keyof typeof PARTS]);
  return (body = made);
}
/** The average of the skin photograph. Dividing by it turns a wanted colour into a tint. */
const SKIN = [0.686, 0.332, 0.205];
/** The same part in someone's own colours. */
function dressed({ shape, sizes }: Part, tint: Record<string, T.Color>, sleeve?: T.Color) {
  const g = new T.BufferGeometry();
  for (const key in shape.attributes) g.setAttribute(key, key === "color" ? shape.attributes.color.clone() : shape.attributes[key]);
  g.setIndex(shape.index);
  let at = 0;
  const paint = g.attributes.color as T.BufferAttribute, { position, skinIndex } = shape.attributes;
  for (const [name, count] of sizes)
    for (const end = at + count; at < end; at++) {
      let c = tint[name];
      if (sleeve && name === "skin") {
        // Long sleeves and trousers: the cloth ends at the wrist and the ankle.
        const joint = SKELETON[skinIndex.getX(at)][0],
          y = position.getY(at);
        if (/leg|shin|foot|hips/.test(joint)) c = tint.trousers;
        else if ((/arm|fore/.test(joint) && y > 0.92) || (joint === "torso" && (y < 1.4 || (y < 1.5 && Math.abs(position.getZ(at)) > 0.085)))) c = sleeve;
      }
      paint.setXYZ(at, paint.getX(at) * c.r, paint.getY(at) * c.g, paint.getZ(at) * c.b);
    }
  return g;
}
const photo = (name: string) => {
  const t = tile(name);
  t.colorSpace = T.SRGBColorSpace;
  return t;
};
/** The kit laid flat: half way round the body across, hem to shoulder upwards. Plain for the office. */
function kitFor(cloth: T.Color, office?: boolean) {
  const { ctx, texture } = canvas(256, 512),
    base = cloth.getStyle(),
    light = cloth.r + cloth.g + cloth.b > 1.6,
    trim = light ? BLUE : "#f2f4fa",
    // Metres above the ground, as a row of the picture.
    row = (y: number) => 512 * (1 - (y - 0.7) / 0.85),
    fill = (color: string, x: number, top: number, w: number, bottom: number) => { ctx.fillStyle = color; ctx.fillRect(x, row(top), w, row(bottom) - row(top)); };
  fill(base, 0, 1.55, 256, 0.7);
  fill(office ? "#070810" : light ? "#16204a" : cloth.clone().multiplyScalar(0.3).getStyle(), 0, 1.078, 256, 0.7);
  if (!office) {
    fill(trim, 120, 1.36, 15, 0.7);
    fill(ORANGE, 135, 1.36, 5, 0.7);
    fill(trim, 0, 0.752, 256, 0.738);
    // The seam where the singlet is tucked in.
    fill("rgba(0,0,0,.35)", 0, 1.084, 256, 1.076);
  }
  texture.anisotropy = 8;
  texture.repeat.set(1 / 0.44, 1 / 0.85);
  texture.offset.set(0, -0.7 / 0.85);
  return texture;
}
let creases: T.Texture | null = null;
const folds = () => {
  if (creases) return creases;
  creases = tile("folds").clone();
  creases.repeat.set(2.6, 2.6);
  creases.needsUpdate = true;
  return creases;
};
/** A race number, pinned at the corners and creased by the chest under it. */
function bibFor(number: number) {
  const { ctx, texture } = canvas(512, 416);
  ctx.fillStyle = "#f4f3ee";
  ctx.fillRect(0, 0, 512, 416);
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, 512, 92);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fontStretch = "condensed";
  ctx.fillStyle = "#fff";
  ctx.font = '800 58px "Mona Sans", sans-serif';
  ctx.fillText("4×100 RELAY", 256, 50);
  ctx.fillStyle = "#11131c";
  ctx.font = '900 300px "Mona Sans", sans-serif';
  ctx.fillText(String(number), 256, 262, 470);
  for (const x of [22, 490]) for (const y of [20, 396]) {
    ctx.fillStyle = "#6d7078"; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = "#d9dbe0"; ctx.beginPath(); ctx.arc(x - 2, y - 2, 4, 0, TAU); ctx.fill();
  }
  texture.anisotropy = 8;
  return texture;
}
type Look = { shirt: string; shoe?: string; tone?: string; hair?: "crop" | "swept"; dye?: string; number?: number; office?: boolean };
function makeRunner({ shirt, shoe = ORANGE, tone = "#d89c7d", hair = "crop", dye = "#ffffff", number, office }: Look) {
  const parts = human(),
    { joints } = parts,
    group = new T.Group(),
    size = 1.14;
  const bones: Record<string, T.Bone> = {};
  for (const [name, parent] of SKELETON) {
    const bone = (bones[name] = new T.Bone()),
      from = parent ? joints[parent] : [0, 0, 0];
    bone.position.set(...(joints[name].map((v, i) => v - from[i]) as [number, number, number]));
    (parent ? bones[parent] : group).add(bone);
  }
  group.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(SKELETON.map(([name]) => bones[name]));
  const over = (c: T.ColorRepresentation) => {
    const k = new T.Color(c);
    return k.setRGB(k.r / SKIN[0], k.g / SKIN[1], k.b / SKIN[2]);
  };
  const plain = new T.Color("#ffffff"),
    cloth = new T.Color(shirt),
    navy = new T.Color(0.012, 0.014, 0.03);
  const strands = { roughness: 0.62, alphaTest: 0.4, alphaToCoverage: true, side: T.DoubleSide } as const;
  const wear = (key: keyof typeof PARTS, material: T.MeshStandardMaterial, tint: Record<string, T.Color>, sleeve?: T.Color) => {
    material.vertexColors = true;
    const mesh = new T.SkinnedMesh(dressed(parts[key], tint, sleeve), material);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = key !== "brow" && key !== "eye";
    group.add(mesh);
    mesh.bind(skeleton, new T.Matrix4());
  };
  wear("skin", new T.MeshStandardMaterial({ map: photo("skin"), normalMap: tile("skin_n"), roughness: 0.56 }), { skin: over(tone), trousers: over(navy) }, office ? over(shirt) : undefined);
  wear("kit", new T.MeshStandardMaterial({ map: kitFor(cloth, office), normalMap: folds(), normalScale: new T.Vector2(1.1, 1.1), roughness: 0.74, side: T.DoubleSide }), { shirt: plain, shorts: plain });
  wear("shoe", new T.MeshStandardMaterial({ map: photo("shoe"), roughness: 0.6 }), { shoe: new T.Color(shoe) });
  wear(hair, new T.MeshStandardMaterial({ map: photo(hair === "crop" ? "hair_a" : "hair_b"), ...strands }), { [hair]: new T.Color(dye).multiplyScalar(hair === "crop" ? 1 : 2.2) });
  wear("brow", new T.MeshStandardMaterial({ map: photo("brow"), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), { brow: new T.Color(dye).multiplyScalar(0.8) });
  wear("eye", new T.MeshStandardMaterial({ map: photo("iris"), roughness: 0.08 }), { eye: plain });
  if (number) wear("bib", new T.MeshStandardMaterial({ map: bibFor(number), roughness: 0.7, side: T.DoubleSide }), { bib: plain, back: plain });
  group.scale.setScalar(size);
  const hand = new T.Object3D();
  hand.position.set(...(joints.handR.map((v, i) => v - joints.foreR[i]) as [number, number, number]));
  bones.foreR.add(hand);
  const thighLong = joints.legL[1] - joints.shinL[1],
    shinLong = joints.shinL[1] - joints.footL[1],
    sole = joints.footL[1];
  return {
    group,
    hand,
    /** phase drives the stride, effort blends from waiting to sprinting, reach holds a hand back. */
    pose(phase: number, effort: number, reach = 0) {
      let stand = 0;
      (["L", "R"] as const).forEach((side, i) => {
        const a = phase + i * Math.PI,
          thigh = mix(i ? 0.3 : -0.22, Math.sin(a) * 0.96 + 0.26, effort),
          knee = mix(i ? 0.42 : 0.2, 0.3 + 1.3 * (0.5 + 0.5 * Math.cos(a)) ** 1.25, effort),
          push = Math.max(0, -Math.sin(a + 0.35)) * effort;
        bones["leg" + side].rotation.z = thigh;
        bones["shin" + side].rotation.z = -knee;
        // Up on the toes as the foot leaves the ground.
        bones["foot" + side].rotation.z = mix(knee - thigh, 0.12 - push * 0.75, effort);
        stand = Math.max(stand, thighLong * Math.cos(thigh) + shinLong * Math.cos(thigh - knee) + push * 0.07);
        // Arms answer the opposite leg, elbows at a right angle and a little inward.
        const b = phase + (1 - i) * Math.PI,
          back = i ? reach : 0,
          out = i ? 1 : -1;
        bones["arm" + side].rotation.set(-out * 0.1 * (1 - back), 0, mix(mix(0.1, Math.sin(b) * 0.95 - 0.12, effort), -1.3, back));
        bones["fore" + side].rotation.set(0, out * 0.32 * effort * (1 - back), mix(mix(0.35, 1.5 + Math.sin(b) * 0.25, effort), 0.06, back));
      });
      const lean = mix(0.07, 0.2, effort),
        turn = Math.sin(phase) * 0.2 * effort;
      bones.torso.rotation.set(0, turn, -lean);
      bones.hips.rotation.set(0, -turn * 0.5, 0);
      bones.head.rotation.set(0, -turn * 0.5, lean * 0.7);
      // The lower foot carries the weight, then both leave the ground at full stretch.
      bones.hips.position.y = stand + sole + Math.abs(Math.sin(phase)) ** 2 * 0.1 * effort;
    },
  };
}
function makeCap(text: string, color: string, ink: string) {
  const cap = new T.Mesh(capGeometry(1.5, 0.72, 1.2), gloss(color, 0.32));
  const top = label(text, 1.1, "#ffffff", text.length > 8 ? 79 : 106, 448, 180);
  (top.material as T.MeshBasicMaterial).color.set(ink);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.366;
  cap.add(top);
  return cap;
}

/* ---------- Acts ---------- */
function laptop(): [FilmSet, FilmSet, () => void] {
  const scene = new T.Scene(),
    lens = camera();
  const model = build(scene);
  const desk = scene.children.at(-1) as T.Mesh<T.PlaneGeometry, T.Material>;
  // The model was lit for a bare canvas; with bloom its highlights need less.
  const lamps = scene.children.filter((o) => o instanceof T.Light);
  scene.environment?.dispose();
  // A living room late at night: the fire is still going, and somebody left a light on.
  const den = visit(scene, "den", { light: 1.5, dim: 0.62, panels: [[-6, 5, 4, 7, 1, "#a9c4ff", 5], [0, 9, 2, 8, 3, "#9db8ff", 2]] });
  scene.traverse((o) => {
    // Bead-blasted aluminium rather than flat grey.
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial && o.material.color.getHexString() === "8292aa" && !o.material.normalMap) {
      surface(o.material, "plastic", 0.35, 6);
      o.material.metalness = 0.88;
    }
  });
  const levels = lamps.map((l, i) => l.intensity * (i ? 0.13 : 0.62));
  // A real walnut desk, lit by the machine standing on it.
  desk.material.dispose();
  const top = (desk.material = timber(2, 2.3));
  // The desk never hides the name standing behind the laptop.
  top.depthWrite = false;
  desk.renderOrder = -2;
  desk.geometry.dispose();
  // It runs on past the camera: a phone held upright sees far below the laptop.
  desk.geometry = new T.PlaneGeometry(27, 30);
  desk.position.z = 10.7;
  // The name stands on the desk behind the machine, lit by its screen.
  const names: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  const nameFor = (tall: number) => {
    const lines = tall ? ["ALLEN", "FRANCIS"] : ["ALLEN FRANCIS"];
    const { ctx, texture } = canvas(2048, tall ? 1180 : 400);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fontStretch = "condensed";
    ctx.font = `900 ${tall ? 660 : 372}px "Mona Sans", sans-serif`;
    lines.forEach((l, i) => ctx.fillText(l, 1024, tall ? 330 + i * 540 : 214, 2030));
    texture.anisotropy = 4;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(1, tall ? 1180 / 2048 : 400 / 2048),
      new T.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.03, fog: false }),
    );
    scene.add(mesh);
    return mesh;
  };
  const fuse = signal(
    [V(9, 0.06, 7), V(5.5, 0.06, 4.6), V(4.4, 0.06, 2.2), V(3.5, 0.12, 0.66), V(3.2, 0.14, 0.66)],
    0.018, 0.5, 0.8,
  );
  scene.add(fuse.group);

  // Everything picked up along the way ends up on this desk.
  const keepsakes = new T.Group();
  scene.add(keepsakes);
  const pal = makeBuddy();
  pal.group.scale.setScalar(0.62);
  pal.group.position.set(4.5, 0, 0.6);
  pal.group.rotation.y = -0.42;
  const fruit = makeOrange(0.42);
  fruit.position.set(-2.5, 0.4, 5);
  const medal = makeMedal();
  medal.scale.setScalar(0.55);
  medal.children.filter((c) => c.position.y > 2).forEach((c) => (c.visible = false));
  medal.position.set(2.9, 0.5, 4.9);
  medal.rotation.set(-0.22, -0.45, 0);
  const cap = makeCap("enter", ORANGE, "#fff");
  cap.scale.setScalar(0.55);
  cap.position.set(-1.1, 0.2, 5.2);
  cap.rotation.y = 0.45;
  const baton = new T.Mesh(new T.CapsuleGeometry(0.09, 1.1, 8, 20), new T.MeshBasicMaterial({ color: SPARK }));
  baton.rotation.set(0, 0.5, Math.PI / 2);
  baton.position.set(1.1, 0.1, 5.3);
  keepsakes.add(pal.group, fruit, medal, cap, baton);
  // A lamp and a plant arrive last, long before anyone scrolls this far.
  const dress = () => {
    const stand = (name: string, size: number, x: number, z: number, turn: number) => {
      const thing = scanned(name, size);
      thing.updateMatrixWorld(true);
      thing.position.set(x, -new T.Box3().setFromObject(thing).min.y, z);
      thing.rotation.y = turn;
      thing.traverse((o) => { if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true; });
      keepsakes.add(thing);
    };
    stand("lamp", 8.4, 7.4, -2.6, -2.2);
    stand("plant", 6.3, -1.8, -3.6, 0.4);
  };
  // The same lights serve both acts: screen glow at the start, a warm desk lamp at the end.
  const [front, , lamp] = lamps as [T.DirectionalLight, T.DirectionalLight, T.PointLight];
  const cool = front.color.clone(), blue = lamp.color.clone(), from = front.position.clone(), low = lamp.position.clone();
  const ray = beam(V(0, 2, 0.1), V(0, 1.2, 9), 2.2, 5.5, "#3f7dff", 0.1);
  const air = dust(140, [16, 8, 12], "#ffd9a8", 0.03);
  air.position.set(0, 3, 4);
  scene.add(ray, air);
  shadows(scene, front, 9);
  const boot = (model.screen.material as T.MeshBasicMaterial).map;
  const desktop = new T.TextureLoader().load(`${import.meta.env.BASE_URL}desktop.webp`);
  desktop.colorSpace = T.SRGBColorSpace;

  function stage(t: number, f: Frame, end: boolean) {
    keepsakes.visible = end;
    (model.screen.material as T.MeshBasicMaterial).map = end ? desktop : boot;
    model.update(t, lens, false);
    lamps.forEach((l, i) => (l.intensity = l instanceof T.PointLight ? l.intensity * 0.15 : levels[i]));
    front.color.set(end ? "#bcd2ff" : cool);
    front.position.copy(from);
    lamp.color.copy(blue);
    lamp.position.copy(low);
    lamp.distance = end ? 30 : 9;
    lamp.decay = end ? 1.3 : 1.5;
    if (end) {
      front.position.set(-3, 5, 9);
      front.intensity = 1.1;
      lamp.color.set("#ffb372");
      lamp.position.set(6.5, 6, 4);
      lamp.intensity = 34;
    }
    if (end) {
      lens.position.z += 3.4 * (1 - f.enter) * ramp(0.97 - t, 0, 0.3);
      lens.position.y += 0.9 * (1 - f.enter) * ramp(0.97 - t, 0, 0.3);
    }
    lens.position.x += f.mx * 0.35 * (1 - ramp(t, 0.64, 1));
    lens.position.y += f.my * 0.18 * (1 - ramp(t, 0.64, 1));
    lens.updateMatrixWorld();
    (den.material.uniforms.tint.value as T.Color).setRGB(1, end ? 0.97 : 0.94, end ? 0.9 : 0.86).multiplyScalar(end ? 1 : 0.8);
    // Only the layout on screen is painted; the other waits until the phone is turned.
    if (!end) names[+portrait(f)] ??= nameFor(+portrait(f));
    names.forEach((mesh, tall) => {
      mesh.visible = !end && (tall === 1) === portrait(f);
      if (!mesh.visible) return;
      const rise = ramp(f.intro, 0, 1),
        away = 17,
        half = away * Math.tan(T.MathUtils.degToRad(lens.fov / 2));
      // Framed like a title card, yet deep enough for the lid to rise in front of it.
      mesh.position.set(0, half * mix(0.1, tall ? 0.48 : 0.53, rise), -away).applyMatrix4(lens.matrixWorld);
      mesh.quaternion.copy(lens.quaternion);
      mesh.scale.setScalar(half * 2 * f.aspect * 0.95 * mix(1.5, 1, rise));
      mesh.material.opacity = rise * (1 - ramp(t, 0.6, 0.72));
    });
    ray.visible = t > 0.3 && t < 0.97;
    ray.material.uniforms.power.value = 0.1 * ramp(t, 0.3, 0.5) * (1 - ramp(t, 0.75, 0.95));
    air.position.y = 3 + Math.sin(f.time * 0.15) * 0.6;
    air.rotation.y = f.time * 0.02;
    fuse.group.visible = !end;
    fuse.set(end ? 0 : mix(0.12, 1.3, ramp(t, 0, 0.3)) * f.intro);
  }
  return [
    {
      scene,
      camera: lens,
      shift: (f, s) => (portrait(f) ? [0, -0.06 * (1 - ramp(s, 0.5, 1))] : [0, 0]),
      update: (s, f) => stage(s <= 1 ? s * 0.84 : mix(0.84, 1, s - 1), f, false),
    },
    {
      scene,
      camera: lens,
      shift: (f, s) => {
        const k = ramp(s, -0.4, 0.35) * (1 - f.enter);
        return portrait(f) ? [0, 0.17 * k] : [0.135 * k, 0.03 * k];
      },
      update(s, f) {
        stage(Math.max(mix(0.97, 0.625, ramp(s, -0.6, 0.5)), mix(0.625, 1, f.enter)), f, true);
        pal.look(f.mx, f.my, f.time);
      },
    },
    dress,
  ];
}

function buddy(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(36);
  visit(scene, "loft", { light: 0.85 });
  const key = lights(scene, 2.4, "#cfe0ff");
  key.color.set("#ffe2bd");
  key.position.set(7, 8, 6);
  const pal = makeBuddy();
  scene.add(pal.group);
  const floor = shade(5.4, 0.55);
  floor.position.y = 0.02;
  scene.add(floor);
  // The spark circles him twice, then goes in through the screen.
  const loop = signal(
    [
      ...Array.from({ length: 34 }, (_, i) => {
        const a = (i / 33) * TAU * 2.25 + 0.6;
        return V(Math.cos(a) * 2.9, 0.6 + (i / 33) * 2.7, Math.sin(a) * 2.9);
      }),
      V(0.9, 2.9, 4.4), V(0, 2.1, 3), V(0, 2.1, 1),
    ],
    0.03, 0.28, 1.1,
  );
  scene.add(loop.group);
  shadows(scene, key, 9, 0.03);
  return {
    scene,
    camera: lens,
    shift: (f, s) => {
      const k = ramp(s, -0.3, 0.1) * (1 - ramp(s, 0.78, 1));
      return portrait(f) ? [0, 0.15 * k] : [0.2 * k, 0];
    },
    update(s, f) {
      const land = ramp(s, -1, 0.05),
        dive = ramp(s, 0.78, 1.75);
      const far = mix(3.4, 9.6, land) * fit(f, 1.2);
      const turn = mix(1.5, -0.32, land) + ramp(s, 0.1, 0.78) * 0.5 - dive * 0.18;
      lens.position.set(
        mix(Math.sin(turn) * far, 0, dive),
        mix(2.6, 2.12, dive),
        mix(Math.cos(turn) * far, 1.12, dive),
      );
      lens.lookAt(0, mix(1.75, 2.1, dive), mix(0, 0.9, dive));
      pal.group.position.y = Math.sin(f.time * 1.4) * 0.05 * (1 - dive);
      const calm = 1 - dive;
      pal.look(f.mx * calm, f.my * calm, f.time);
      loop.set(ramp(s, -0.2, 0.02) * 0.1 + clamp(s, 0, 0.98) * 0.94);
    },
  };
}

/** Where stop i sits, in screen widths from the centre. Shared by the 3D and the copy. */
export const stops = 5;
export function stopAt(i: number, p: number, tall: boolean) {
  const gap = tall ? 1 : 0.6;
  return 0.95 + i * gap - p * (0.95 + (stops - 1) * gap + 0.12);
}
/** What was on the screen that summer. */
function listing() {
  const { ctx, texture } = canvas(1024, 768);
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, 1024, 768);
  ctx.font = '600 33px ui-monospace, Consolas, monospace';
  const ink: Record<string, string> = { k: "#ff9a5c", s: "#a5e075", f: "#7fb2ff", t: "#e8edfb" };
  const code = [
    "k:const |t:app = |f:express|t:()", "k:await |t:mongoose.|f:connect|t:(DB_URL)", "",
    "t:app.|f:get|t:(|s:\"/api/projects\"|t:,", "t:  auth, |k:async |t:(req, res) => {", "k:    const |t:list = |k:await |t:Project",
    "t:      .|f:find|t:({ owner: req.user.id })", "t:    res.|f:json|t:(list)", "t:})", "", "t:app.|f:listen|t:(|k:5000|t:)", "s:// Server running",
  ];
  code.forEach((row, i) => {
    let x = 60;
    for (const part of row.split("|").filter(Boolean)) {
      ctx.fillStyle = ink[part[0]];
      ctx.fillText(part.slice(2), x, 84 + i * 55);
      x += ctx.measureText(part.slice(2)).width;
    }
  });
  texture.anisotropy = 8;
  return texture;
}
function ribbon(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(40);
  // A long table on a hill at sunrise, and five things to remember each stop by.
  visit(scene, "hill", { light: 1.1, panels: [[-5, 6, 6, 8, 5, "#b9cdf5", 1.6]] });
  const key3 = lights(scene, 2.6, "#ffc27a");
  key3.position.set(5, 5, 4);
  key3.color.set("#ffd9a6");
  const TOP = -1.25;
  const table = new T.Mesh(
    new RoundedBoxGeometry(90, 0.5, 9.6, 3, 0.07),
    timber(7, 1),
  );
  table.position.set(0, TOP - 0.25, 2);
  scene.add(table);
  const felt = surface(new T.MeshStandardMaterial({ color: "#0b1530", roughness: 0.95 }), "weave", 1, 9),
    orange = gloss(ORANGE, 0.25);
  surface(felt, "weave", 1.2, 5);
  // Four scanned volumes, laid flat and a little untidy.
  const books = new T.Group(),
    shelf = props.get("books")!.children.flatMap((c) => (c instanceof T.Mesh || c.children.length ? [c] : []));
  let pile = -0.62;
  shelf.forEach((volume, i) => {
    const book = settle(volume.clone(), 2.35 - i * 0.16),
      size = new T.Box3().setFromObject(book).getSize(V(0, 0, 0));
    // Whatever way it was scanned, the thinnest side goes up.
    if (size.x <= size.y && size.x <= size.z) book.rotation.z = Math.PI / 2;
    else if (size.z <= size.y) book.rotation.x = Math.PI / 2;
    const flat = new T.Group();
    flat.add(book);
    flat.rotation.y = [0.1, -0.16, 0.24, -0.05][i] + Math.PI / 2;
    const tall = Math.min(size.x, size.y, size.z);
    flat.position.y = pile + tall / 2;
    pile += tall;
    books.add(flat);
  });
  const hat = new T.Group();
  const crown = new T.Mesh(new T.CylinderGeometry(0.66, 0.74, 0.56, 40), felt);
  crown.position.y = -0.3;
  hat.add(crown);
  box(hat, [2.3, 0.11, 2.3], [0, 0.05, 0], 0.05, felt).rotation.y = Math.PI / 4;
  const cord = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0.13, 0), V(0.8, 0.16, 0.25), V(1.35, 0.06, 0.4), V(1.42, -0.7, 0.42)]), 30, 0.032, 8),
    orange,
  );
  const tassel = new T.Mesh(new T.ConeGeometry(0.13, 0.5, 18), orange);
  tassel.position.set(1.42, -0.9, 0.42);
  hat.add(cord, tassel);
  const chip = new T.Group();
  const circuit = scanned("board", 2.6);
  chip.add(circuit);
  const lidHeight = new T.Box3().setFromObject(circuit).max.y;
  box(chip, [0.86, 0.1, 0.86], [0, lidHeight, 0], 0.03, gloss("#1a1d26", 0.45));
  const af = label("AF", 0.66, "#dfe6f5", 210, 512);
  af.rotation.x = -Math.PI / 2;
  af.position.y = lidHeight + 0.056;
  chip.add(af);
  // The internship: a scanned laptop with my own code on its screen.
  const notebook = new T.Group(),
    machine = scanned("notebook", 3);
  machine.position.y = new T.Box3().setFromObject(machine).getSize(V(0, 0, 0)).y / 2;
  notebook.add(machine);
  machine.traverse((o) => {
    if (!(o instanceof T.Mesh) || (o.material as T.Material).name !== "classic_laptop_screen") return;
    const shape = (o.geometry = o.geometry.clone()) as T.BufferGeometry,
      at = shape.attributes.position,
      { min, max } = (shape.computeBoundingBox(), shape.boundingBox!),
      uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) uv.set([(at.getX(i) - min.x) / (max.x - min.x), (at.getY(i) - min.y) / (max.y - min.y)], i * 2);
    shape.setAttribute("uv", new T.BufferAttribute(uv, 2));
    o.material = new T.MeshBasicMaterial({ map: listing() });
  });
  // The treasure hunt: a captain's compass.
  const compass = new T.Group(),
    brass = scanned("compass", 2.1);
  compass.add(brass);
  const exhibits = [books, hat, chip, notebook, compass];
  exhibits.forEach((p) => scene.add(p === hat ? fuse(p, true) : p));
  const tilt = [0, 0.16, 1.02, 0, 0];
  // Everything stands on the table, whatever way it leans.
  const feet = exhibits.map((p, i) => {
    p.rotation.x = tilt[i];
    p.updateMatrixWorld(true);
    return TOP - new T.Box3().setFromObject(p).min.y;
  });
  // The board rests against a block of the same wood.
  const rest = box(scene, [1.2, 1.1, 0.5], [0, TOP + 0.55, 0], 0.03, gloss("#6b4530", 0.6));
  shadows(scene, key3, 12);
  // The fuse burns along the tabletop.
  const line = signal(
    Array.from({ length: 90 }, (_, i) => V(-44.5 + i, TOP + 0.05, 2.15 + Math.sin(i * 0.5) * 0.34)),
    0.026, 0.12, 0.9,
  );
  table.add(line.group);
  line.group.position.copy(table.position).negate();
  return {
    scene,
    camera: lens,
    shift: (f) => [0, portrait(f) ? 0.15 : 0.12],
    update(s, f) {
      const tall = portrait(f),
        z = tall ? 13 : 10.5;
      const width = 2 * z * Math.tan(T.MathUtils.degToRad(20)) * f.aspect;
      lens.position.set(f.mx * 0.5, 2.3 + f.my * 0.3, z);
      lens.lookAt(f.mx * 0.2, 0.15, 0);
      exhibits.forEach((p, i) => {
        const x = stopAt(i, s, tall);
        p.position.set(x * width, feet[i], 0);
        p.rotation.y = -x * 0.9 + [0.1, 0.5, 0, -0.35, 0.3][i];
        p.visible = Math.abs(x) < 1.1;
      });
      rest.position.set(chip.position.x, rest.position.y, -0.55);
      table.position.x = stopAt(2, s, tall) * width;
      line.set((44.5 - table.position.x - 0.6) / 89);
    },
  };
}

function fridge(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(38);
  const outside = new T.Color("#8c7f74"),
    inside = new T.Color("#020713");
  const air = new T.Color();
  const kitchen = visit(scene, "kitchen", { light: 0.8 });
  scene.background = air;
  scene.fog = new T.Fog("#bcd8f2", 30, 70);
  const sun = lights(scene, 2, "#dfe9ff");
  sun.position.set(7, 8, 7);
  const shell = new T.MeshPhysicalMaterial({ color: "#1746c9", roughness: 0.34, roughnessMap: smudges(), clearcoat: 1, clearcoatRoughness: 0.06 }),
    lining = gloss("#f4f9ff", 0.5);
  const body = new T.Group();
  scene.add(body);
  const W = 3,
    H = 5,
    D = 2.4;
  for (const x of [-1, 1]) box(body, [0.24, H, D], [(x * (W - 0.24)) / 2, H / 2, 0], 0.1, shell);
  for (const y of [0.13, H - 0.13]) box(body, [W, 0.26, D], [0, y, 0], 0.1, shell);
  const back = new T.Mesh(
    new T.PlaneGeometry(W, H),
    new T.MeshStandardMaterial({ color: "#e9f1f8", roughness: 0.5, transparent: true }),
  );
  back.position.set(0, H / 2, -D / 2 + 0.05);
  body.add(back);
  for (const x of [-1, 1]) box(body, [0.04, H - 0.5, D - 0.16], [x * (W / 2 - 0.25), H / 2, 0], 0.015, lining);
  for (const y of [0.28, H - 0.28]) box(body, [W - 0.48, 0.04, D - 0.16], [0, y, 0], 0.015, lining);
  for (const y of [1.5, 2.75, 3.85])
    box(body, [W - 0.5, 0.05, D - 0.5], [0, y, -0.15], 0.02,
      new T.MeshStandardMaterial({ color: "#a9d6ff", transparent: true, opacity: 0.55, roughness: 0.1 }));
  const door = new T.Group();
  door.position.set(W / 2, H / 2, D / 2 + 0.02);
  body.add(door);
  box(door, [W, H, 0.3], [-W / 2, 0, 0.15], 0.14, shell);
  box(door, [W - 0.5, H - 0.5, 0.12], [-W / 2, 0, -0.01], 0.05, lining);
  for (const y of [-1.3, 0.3]) box(door, [W - 0.8, 0.42, 0.36], [-W / 2, y, -0.2], 0.06, lining);
  const chrome = gloss("#eef3fb", 0.12, 0.95);
  box(door, [0.13, 1.5, 0.15], [0.34 - W, 0.5, 0.42], 0.06, chrome);
  const badge = label("SMRIDGE", 1.3, "#ffffff");
  badge.position.set(-W / 2, 1.9, 0.306);
  door.add(badge);
  const cold = new T.PointLight("#cfeaff", 0, 14, 1.2);
  cold.position.set(0, 3.6, 0.9);
  scene.add(cold);
  const food: T.Object3D[] = [];
  const place = (o: T.Object3D, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    o.userData = { home: V(x, y, z), drift: V((rand() - 0.5) * 26, (rand() - 0.5) * 15, -17 - rand() * 9), k: rand() };
    scene.add(o);
    food.push(o);
  };
  for (const [x, z] of [[-0.75, 0.1], [0, 0.35], [0.75, 0.05], [-0.35, -0.5], [0.45, -0.5]])
    place(makeOrange(0.36), x, 1.86, z);
  place(makeOrange(0.36), 0.05, 2.38, -0.1);
  // Scanned fruit, each one turned so no two look copied.
  const stock = (name: string, size: number, x: number, y: number, z: number, turn: number) => {
    const o = new T.Group(),
      fruit = scanned(name, size);
    fruit.rotation.y = turn;
    o.add(fruit);
    place(o, x, y + size * 0.42, z);
  };
  stock("apple", 0.56, -0.86, 2.78, 0.2, 0.4);
  stock("apple", 0.54, -0.3, 2.78, 0.34, 2.1);
  stock("apple", 0.55, -0.56, 2.78, -0.36, 4);
  stock("pomegranate", 0.66, 0.34, 2.78, 0.12, 1);
  stock("pomegranate", 0.62, 0.92, 2.78, -0.1, 3.4);
  stock("lime", 0.36, -0.86, 3.88, 0.2, 0.3);
  stock("lime", 0.34, -0.48, 3.88, 0.3, 2.2);
  stock("avocado", 0.5, 0, 3.88, 0.1, 1.2);
  stock("kiwi", 0.36, 0.44, 3.88, 0.24, 0.7);
  stock("lychee", 0.3, 0.8, 3.88, 0.28, 0.2);
  stock("lychee", 0.29, 1.0, 3.88, -0.02, 2.5);
  // A glass bottle, half full, sweating a little.
  const turned = (points: number[][], mat: T.Material) => new T.Mesh(new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), 32), mat);
  const bottle = new T.Group();
  bottle.add(
    turned([[0.001, -0.46], [0.24, -0.45], [0.25, 0.02], [0.001, 0.02]], gloss("#f08a1c", 0.2)),
    turned(
      [[0.001, -0.5], [0.27, -0.49], [0.29, -0.44], [0.29, 0.14], [0.25, 0.28], [0.12, 0.42], [0.11, 0.6], [0.13, 0.62]],
      surface(new T.MeshPhysicalMaterial({ color: "#dff1ff", roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, side: T.DoubleSide, depthWrite: false }), "drops", 2, 2),
    ),
    turned([[0.001, 0.58], [0.15, 0.58], [0.15, 0.7], [0.001, 0.7]], gloss(BLUE, 0.3)),
  );
  place(bottle, -0.78, 0.8, 0.15);
  const milk = new T.Group();
  box(milk, [0.56, 0.8, 0.56], [0, -0.12, 0], 0.03, gloss("#f6f4ee", 0.5));
  const roof = new T.Mesh(new T.CylinderGeometry(0.06, 0.395, 0.26, 4), gloss("#f6f4ee", 0.5));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.4;
  roof.scale.z = 1;
  milk.add(roof);
  box(milk, [0.56, 0.12, 0.05], [0, 0.56, 0], 0.01, gloss(BLUE, 0.4));
  const side = label("MILK", 0.5, BLUE, 200, 640);
  side.position.set(0, -0.05, 0.285);
  milk.add(side);
  place(milk, 0.5, 0.86, 0.1);
  const shellWhite = gloss("#e9c7a2", 0.55);
  for (let i = 0; i < 5; i++) {
    const egg = new T.Mesh(new T.SphereGeometry(0.15, 20, 16), shellWhite);
    egg.scale.y = 1.25;
    egg.position.set(-W / 2 - 0.84 + i * 0.42, 0.56, -0.2);
    door.add(egg);
  }
  const anchors: Record<string, T.Vector3> = {
    t0: V(-1.25, 4.35, 1.2), t1: V(-1.25, 3.4, 1.2), t2: V(-1.25, 2.3, 1.2), t3: V(-1.25, 1.1, 1.2),
  };
  const sensors = [0, 1, 2, 3].map((i) => {
    const at = anchors["t" + i],
      pod = new T.Group();
    box(pod, [0.3, 0.2, 0.1], [0, 0, 0], 0.03, gloss(INK));
    const led = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), new T.MeshBasicMaterial({ color: SPARK }));
    led.position.set(0.08, 0.03, 0.06);
    pod.add(led);
    pod.position.copy(at);
    scene.add(pod);
    return pod;
  });
  // Three models, hanging like bulbs in the cold. The request is passed along until one lights up.
  const Z = -15;
  const clear = new T.MeshPhysicalMaterial({ color: "#eaf2ff", roughness: 0.03, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, side: T.DoubleSide, depthWrite: false });
  const models = [0, 1, 2].map((i) => {
    const g = new T.Group(),
      bulb = scanned("bulb", 2.3);
    let wire!: T.MeshStandardMaterial;
    bulb.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if ((o.material as T.Material).transparent) o.material = clear;
      else o.material = wire = (o.material as T.MeshStandardMaterial).clone();
    });
    bulb.rotation.z = Math.PI;
    const cord = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 12, 10), gloss("#15171c", 0.6));
    cord.position.y = 7.1;
    const warm = new T.Sprite(new T.SpriteMaterial({ map: radial("#ffb061"), transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    warm.scale.setScalar(4.4);
    warm.position.y = -0.3;
    g.add(bulb, cord, warm);
    scene.add(g);
    anchors["m" + i] = V(0, 0, 0);
    return { g, wire, warm };
  });
  const strip = box(body, [W - 0.9, 0.05, 0.08], [0, H - 0.3, 0.85], 0.02, glow(1.4, 2.1, 2.8));
  strip.visible = true;
  for (const x of [-1.1, 1.1]) box(body, [0.35, 0.16, 0.5], [x, -0.05, 0.7], 0.04, gloss(INK));
  const spill = beam(V(0, 2.6, 0.9), V(-0.6, 1.4, 8.5), 1.3, 3.9, "#bfe4ff", 0.3);
  scene.add(spill);
  fuse(door);
  fuse(body, false, [strip]);
  shadows(scene, sun, 7);
  const flakes = dust(700, [26, 18, 44], "#ffffff", 0.11);
  flakes.position.z = -8;
  scene.add(flakes);
  const runner = spark(1.5);
  scene.add(runner);
  const icy = new T.Color("#cfeaff"),
    amber = new T.Color("#ffb061");
  const target = V(0, 0, 0);
  return {
    scene,
    camera: lens,
    anchors,
    shift: (f, s) => {
      const k = ramp(s, -0.5, 0) * (1 - ramp(s, 0.36, 0.5));
      return portrait(f) ? [0, mix(-0.01, 0.12, k)] : [0.19 * k, 0];
    },
    update(s, f) {
      const open = ramp(s, 0.02, 0.24),
        dive = ramp(s, 0.36, 0.58),
        tall = portrait(f),
        zoom = fit(f, 1.1);
      const out = mix(13.5, 10, ramp(s, -1, 0.3)) * zoom;
      const angle = mix(-0.75, -0.16, ramp(s, -1, 0.35)) * (1 - dive);
      const end = Z + (tall ? 24 : 10.4);
      lens.position.set(
        Math.sin(angle) * out + f.mx * 0.4 * (1 - dive * 0.5),
        mix(4.2, 2.7, dive) + f.my * 0.25,
        mix(Math.cos(angle) * out, end, dive) - ramp(s, 1, 2) * 4,
      );
      lens.lookAt(0, mix(2.5, 2.6, dive), mix(0, Z, dive));
      door.rotation.y = open * 2.05;
      const won = ramp(s, 0.76, 0.79);
      cold.intensity = open * 5 * (1 - ramp(s, 0.36, 0.46)) + won * 26;
      cold.color.copy(icy).lerp(amber, won);
      cold.position.set(0, 3.6, 0.9);
      if (won) cold.position.copy(models[2].g.position).add(V(0, -0.4, 1.4));
      kitchen.visible = s < 0.41;
      (back.material as T.Material).opacity = 1 - ramp(s, 0.38, 0.46);
      back.visible = s < 0.46;
      air.copy(outside).lerp(inside, ramp(s, 0.37, 0.48));
      scene.fog!.color.copy(air);
      spill.visible = open > 0.02 && s < 0.46;
      spill.material.uniforms.power.value = 0.13 * open * (1 - ramp(s, 0.34, 0.44));
      const inHull = s < 0.54;
      body.visible = inHull;
      sensors.forEach((p, i) => p.scale.setScalar(Math.max(0.001, ramp(s, 0.16 + i * 0.03, 0.22 + i * 0.03) * (1 - dive))));
      food.forEach((o) => {
        const { home, drift, k } = o.userData;
        const loose = ramp(s, 0.33 + k * 0.05, 0.62);
        o.position.copy(home).addScaledVector(drift, loose);
        o.position.y += Math.sin(f.time * 0.8 + k * 9) * 0.12 * loose;
        o.rotation.set(loose * 4 * k, k * 3 + loose * 3, loose * 2);
      });
      flakes.rotation.z = s * 0.4;
      flakes.position.y = ((-f.time * 0.12) % 2) + 2;
      const gap = tall ? 3.1 : 4.3;
      models.forEach(({ g, wire, warm }, i) => {
        const o = (i - 1) * gap;
        const live = ramp(s, 0.43 + i * 0.03, 0.54 + i * 0.03);
        g.position.set(tall ? 0 : o, (tall ? 2.6 - o : 3.4) + (1 - live) * 7, Z);
        g.rotation.z = Math.sin(f.time * 0.7 + i * 2) * 0.025;
        // The first two flare as the request lands, stutter, and die. The third holds.
        const at = [0.62, 0.69, 0.76][i],
          hit = ramp(s, at, at + 0.012),
          dead = i < 2 ? ramp(s, at + 0.02, at + 0.05) : 0,
          stutter = i < 2 && hit > 0 && dead < 1 ? (Math.sin(s * 2600) > 0 ? 1 : 0.25) : 1;
        const power = hit * (1 - dead) * stutter * (i < 2 ? 0.55 : 1);
        wire.emissiveIntensity = 0.06 + power * 14;
        warm.material.opacity = power * 0.55;
        anchors["m" + i].copy(g.position).add(tall ? V(2.45, 0.4, 0) : V(0, -1.45, 0));
      });
      const hop = (a: number, b: number) => ramp(s, a, b);
      const leg = hop(0.55, 0.62) + hop(0.65, 0.69) + hop(0.72, 0.76);
      const from = Math.min(2, Math.floor(leg)),
        u = leg - from;
      const spot = (i: number) =>
        i < 0 ? target.set(tall ? 0 : -9, 3, Z + 7) : target.copy(models[i].g.position).add(V(0, 0, 1.2));
      runner.position.copy(spot(from - 1));
      runner.position.lerp(spot(from), u);
      runner.position.y += Math.sin(u * Math.PI) * (from ? 1.5 : 0);
      runner.visible = s > 0.53 && leg < 3;
    },
  };
}

function corridor(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(54);
  // A glass bridge above a city at night.
  visit(scene, "city", { light: 0.4, dim: 0.75 });
  scene.fog = new T.Fog("#04051c", 14, 70);
  lights(scene, 1.1, "#5a5cff");
  const count = 34,
    step = 2.4,
    post = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), count * 6);
  const m = new T.Matrix4(),
    tint = new T.Color();
  let n = 0;
  for (let i = 0; i < count; i++) {
    const z = -i * step,
      hot = i % 3 === 0;
    const c = hot ? [0.75, 0.62, 3.4] : [0.05, 0.08, 0.42];
    for (const flip of [1, -1]) {
      const k = flip > 0 ? 1 : 0.28,
        t = hot ? 0.055 : 0.03;
      for (const x of [-3.1, 3.1]) {
        post.setMatrixAt(n, m.makeScale(t, 4, t).setPosition(x, 2 * flip, z));
        post.setColorAt(n++, tint.setRGB(c[0] * k, c[1] * k, c[2] * k));
      }
      post.setMatrixAt(n, m.makeScale(6.2, t, t).setPosition(0, 4 * flip, z));
      post.setColorAt(n++, tint.setRGB(c[0] * k, c[1] * k, c[2] * k));
    }
  }
  post.frustumCulled = false;
  scene.add(post);
  const length = count * step;
  const floor = new T.Mesh(
    new T.PlaneGeometry(6.4, length),
    surface(new T.MeshStandardMaterial({ color: "#0a0c30", roughness: 0.3, metalness: 0.6, transparent: true, opacity: 0.74 }), "floor", 0.8, 1),
  );
  tileUp(floor.geometry, 2, length / 3.2);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -length / 2;
  scene.add(floor);
  const pane = new T.MeshStandardMaterial({ color: "#3e48ff", roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false });
  for (const x of [-3.1, 3.1]) {
    const wall = new T.Mesh(new T.PlaneGeometry(length, 4), pane);
    wall.rotation.y = Math.PI / 2;
    wall.position.set(x, 2, -length / 2);
    scene.add(wall);
  }
  const desk = gloss("#20265e", 0.4);
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    box(scene, [1.5, 0.08, 0.9], [side * 4.5, 0.85, -i * 4], 0.03, desk);
    box(scene, [0.7, 0.45, 0.04], [side * 4.5, 1.2, -i * 4 - 0.1], 0.02, i % 4 ? desk : glow(0.25, 0.4, 1.6));
  }
  const roles = ["JOB SEEKER", "EMPLOYER", "ADMIN"];
  const gates = roles.map((name, i) => {
    const z = -13 - i * 17,
      g = new T.Group();
    g.position.z = z;
    scene.add(g);
    const frame = glow(0.9, 0.95, 2.6);
    for (const x of [-3.05, 3.05]) box(g, [0.1, 4, 0.14], [x, 2, 0], 0.03, frame);
    const glass = new T.MeshStandardMaterial({ color: "#6a78ff", roughness: 0.1, transparent: true, opacity: 0.5, side: T.DoubleSide });
    const leaves = [-1, 1].map((x) => {
      const leaf = box(g, [3, 3.9, 0.08], [x * 1.5, 1.95, 0], 0.03, glass);
      box(leaf as unknown as T.Group, [0.06, 1.2, 0.16], [-x * 1.3, 0, 0], 0.02, frame);
      return leaf;
    });
    const sign = label(name, 4.4, "#ffffff", 140);
    sign.position.set(0, 3.25, 0.12);
    g.add(sign);
    const person = makeRunner({ shirt: [BLUE, "#7c4dff", "#eef1ff"][i], shoe: "#20232e", tone: ["#a5694a", "#b87a58", "#8f5a40"][i], hair: i === 1 ? "swept" : "crop", dye: ["#3a2c26", "#40302a", "#2c2220"][i], office: true });
    person.pose(0, 0);
    person.group.position.set(i % 2 ? -2.2 : 2.2, 0, -1.8);
    person.group.rotation.y = i % 2 ? -0.9 : -2.2;
    g.add(person.group);
    // Every gate is watched.
    for (const x of [-2.6, 2.6]) {
      const watcher = scanned("eye", 0.62);
      watcher.position.set(x, 3.62, 0.34);
      watcher.rotation.set(0.34, -x * 0.16, 0, "YXZ");
      g.add(watcher);
    }
    return { z, leaves, sign, person };
  });
  const path = signal(
    Array.from({ length: 50 }, (_, i) => V(Math.sin(i * 0.5) * 0.9, 1.5 + Math.cos(i * 0.37) * 0.5, 4 - i * 1.5)),
    0.022, 0.12, 1,
  );
  scene.add(path.group);
  fuse(scene);
  const light = new T.PointLight("#ff7a22", 6, 10, 1.6);
  scene.add(light);
  return {
    scene,
    camera: lens,
    shift: () => [0, 0],
    update(s, f) {
      // Ease off in front of each door, then push through it.
      const k = clamp(s, 0, 1) * 3,
        i = Math.min(2, Math.floor(k)),
        u = k - i;
      const z =
        s < 0 ? mix(9, 1, s + 1)
        : s > 1 ? mix(-50, -66, s - 1)
        : 1 - i * 17 - (u < 0.62 ? ramp(u, 0, 0.62) * 7.2 : 7.2 + ramp(u, 0.62, 1) * 9.8);
      lens.position.set(f.mx * 0.5 + Math.sin(z * 0.16) * 0.3, 1.75 + f.my * 0.2, z);
      lens.rotation.set(f.my * 0.03, -f.mx * 0.07, Math.sin(z * 0.11) * 0.05 * (1 + ramp(s, 1, 2) * 4));
      gates.forEach(({ leaves, sign, z: at, person }, j) => {
        const near = ramp(z, at + 8.4, at + 3.6);
        const open = j === i || z < at ? 1 - near : near < 1 ? 1 - near : 0;
        leaves.forEach((l, side) => (l.position.x = (side ? 1 : -1) * (1.5 + open * 2.75)));
        sign.position.y = 3.25 + open * 0.3;
        person.pose(f.time + j, 0);
      });
      path.set(clamp((8.5 - z) / 73.5, 0, 1) + 0.045);
      light.position.copy(path.at);
    },
  };
}

function volt(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(40);
  // An old switch room with the power out.
  const hall = visit(scene, "plant", { light: 0.55, panels: [[-6, 5, 4, 8, 1.1, "#cfe0ff", 6], [7, 2, 2, 0.8, 8, "#5a7dff", 8]] });
  const gloom = new T.Color("#7f95cf");
  const key5 = lights(scene, 2.2, "#3b5dff");
  const steel = gloss("#7d8699", 0.24, 0.95),
    dark = gloss("#22262f", 0.4, 0.9),
    knurl = surface(new T.MeshStandardMaterial({ color: "#8a6a4a", roughness: 0.35, metalness: 1 }), "knurl", 2.4, 3);
  surface(steel, "brushed", 0.7, 2);
  const profile = [[0, 0], [0.05, 0], [0.13, 0.35], [0.42, 1.15], [0.44, 1.2], [0.62, 1.25], [0.62, 1.7], [0.52, 1.75], [0.52, 1.95], [1, 2.05], [1, 2.9], [0.86, 2.95], [0.86, 3.1], [1.15, 3.2], [1.15, 5.6]];
  const lathe = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 64);
  const probes = [-1, 1].map((side) => {
    const g = new T.Group();
    const tip = new T.Mesh(lathe, steel);
    tip.rotation.z = (-side * Math.PI) / 2;
    g.add(tip);
    const grip = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 1.2, 64, 1, true), knurl);
    grip.rotation.z = Math.PI / 2;
    grip.position.x = side * 4.9;
    g.add(grip);
    for (let i = 0; i < 9; i++) {
      const ring = new T.Mesh(new T.TorusGeometry(1.15, 0.035, 8, 60), dark);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = side * (3.5 + i * 0.24);
      g.add(ring);
    }
    scene.add(fuse(g));
    return g;
  });
  const SEG = 70;
  const bolts = Array.from({ length: 7 }, (_, i) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array((SEG + 1) * 6), 3));
    const index: number[] = [];
    for (let j = 0; j < SEG; j++) index.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
    g.setIndex(index);
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({
      color: i ? new T.Color(0.5, 0.65, 4.2) : new T.Color(2.6, 2.9, 5.5),
      side: T.DoubleSide, transparent: true, depthWrite: false,
    }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  // Twelve sample kilowatt-hours: one tower, then three appliances.
  const split = [6, 4, 2],
    colors = ["#2f6bff", "#9dc4ff", ORANGE];
  const cubes: { mesh: T.Mesh; group: number; level: number; index: number }[] = [];
  const cube = new RoundedBoxGeometry(0.92, 0.42, 0.92, 4, 0.08);
  split.forEach((count, g) => {
    for (let i = 0; i < count; i++) {
      const mat = gloss("#2f6bff", 0.18);
      const mesh = new T.Mesh(cube, mat);
      scene.add(mesh);
      cubes.push({ mesh, group: g, level: i, index: cubes.length });
    }
  });
  const flash = new T.PointLight("#6d83ff", 0, 22, 1.3);
  flash.position.set(0, 0.3, 2);
  scene.add(flash);
  shadows(scene, key5, 9, -3.03);
  const anchors: Record<string, T.Vector3> = { v0: V(0, 0, 0), v1: V(0, 0, 0), v2: V(0, 0, 0) };
  const ember = spark(1.5);
  scene.add(ember);
  const white = new T.Color("#aebbd4"),
    wide = new T.Color();
  return {
    scene,
    camera: lens,
    anchors,
    shift: (f, s) => {
      const k = ramp(s, 0.3, 0.45);
      return portrait(f) ? [0, mix(0.06, 0.13, k)] : [0.2 * k, 0];
    },
    update(s, f) {
      const zoom = fit(f, 1.25),
        built = ramp(s, 0.28, 0.5),
        apart = ramp(s, 0.6, 0.78);
      const a = mix(-0.5, 0, ramp(s, -1, 0.1)) + built * 0.42 - apart * 0.5;
      const d = (mix(7, 9.4, ramp(s, -1, 0.2)) + built * 2.6) * zoom + ramp(s, 1, 2) * 6;
      lens.position.set(Math.sin(a) * d + f.mx * 0.5, 0.4 + built * 2.2 + f.my * 0.3, Math.cos(a) * d);
      lens.lookAt(0, mix(0, -0.35, built), 0);
      const reach = 1.25 + ramp(s, 0.24, 0.5) * 9;
      probes.forEach((p, i) => {
        p.position.x = (i ? 1 : -1) * reach;
        p.rotation.x = s * 2.4 * (i ? 1 : -1);
      });
      const live = (1 - ramp(s, 0.28, 0.4)) * ramp(s, -0.55, -0.2),
        tick = Math.floor(f.time * 22);
      bolts.forEach((b, i) => {
        b.visible = live > 0.02;
        if (!b.visible) return;
        const at = b.geometry.attributes.position as T.BufferAttribute,
          thick = (i ? 0.011 : 0.03) * live;
        for (let j = 0; j <= SEG; j++) {
          const u = j / SEG,
            bow = Math.sin(u * Math.PI),
            seed = i * 31 + tick * 7;
          const y =
            (Math.sin(u * 9 + seed) * 0.32 + Math.sin(u * 23 + seed * 1.7) * 0.13 + Math.sin(u * 61 + seed * 2.3) * 0.055) *
            bow * (0.35 + i * 0.24);
          const x = mix(-reach, reach, u);
          at.setXYZ(j * 2, x, y - thick, Math.sin(seed + u * 7) * 0.2 * bow);
          at.setXYZ(j * 2 + 1, x, y + thick, Math.sin(seed + u * 7) * 0.2 * bow);
        }
        at.needsUpdate = true;
      });
      flash.intensity = live * (34 + Math.sin(tick * 12.3) * 20) + built * 12;
      // Every arc throws its light on the walls; once the total is split, the room stays lit.
      (hall.material.uniforms.tint.value as T.Color).copy(gloom).multiplyScalar(0.42 + live * (0.2 + 0.16 * Math.sin(tick * 12.3)) + built * 0.3);
      const gap = portrait(f) ? 1.55 : 1.9;
      cubes.forEach(({ mesh, group, level, index }) => {
        const drop = ramp(s, 0.28 + index * 0.014, 0.4 + index * 0.014),
          leave = ramp(s, 1.0 + index * 0.02, 1.5 + index * 0.02);
        const x = (group - 1) * gap * apart,
          y = -2.82 + mix(index, level, apart) * 0.46;
        mesh.position.set(x, y + (1 - drop) * 8 + Math.sin(apart * Math.PI) * 0.5 + leave * 9, 0);
        mesh.rotation.y = (1 - drop) * 3 + apart * Math.PI * 0.5 + leave * 2;
        mesh.visible = drop > 0.01;
        (mesh.material as T.MeshStandardMaterial).color
          .copy(white)
          .lerp(wide.set(colors[group]), ramp(s, 0.56 + group * 0.03, 0.68 + group * 0.03));
      });
      split.forEach((count, g) => anchors["v" + g].set((g - 1) * gap * apart, -2.82 + count * 0.46 + 0.3, 0));
      const jump = ramp(s, 0.24, 0.32);
      ember.position.set(mix(mix(-1.25, 1.25, 0.5 + 0.5 * Math.sin(f.time * 3)), 0, jump), mix(0, 3.1, ramp(s, 0.3, 0.5)), 0.3);
      ember.visible = s > -0.4 && s < 0.99;
    },
  };
}

/** The posters in the foyer, in the order of the CV: project 3 onwards. */
const billing = Array.from({ length: 11 }, (_, i) => `../posters/${i + 3}`);
/** A cinema foyer after hours. Eleven films are running. */
function foyer(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(36);
  const GAP = 4.3,
    LOW = -2.9;
  scene.background = new T.Color("#050202");
  scene.fog = new T.Fog("#050202", 9, 30);
  scene.environment = rig(studio, "at-den-glow", 0.8, "#ffd9b8", [[0, 9, 7, 22, 1.6, "#fff0dc", 5]], 0.32);
  scene.environmentIntensity = 0.34;
  const key = new T.DirectionalLight("#ffe2c4", 0.9);
  const glowing = new T.PointLight("#ffb070", 26, 9, 1.7);
  scene.add(key, key.target, glowing);
  const long = billing.length * GAP + 40,
    mid = ((billing.length - 1) * GAP) / 2;
  // Oxblood plaster over walnut panels, with a brass rail where they meet.
  const plaster = new T.Mesh(new T.PlaneGeometry(long, 9), surface(new T.MeshStandardMaterial({ color: "#4a0f0a", roughness: 0.86 }), "leather", 1.1));
  tileUp(plaster.geometry, long / 2.4, 9 / 2.4);
  plaster.position.set(mid, 2.1, -0.32);
  const panels = box(scene, [long, 1.05, 0.3], [mid, LOW + 0.52, -0.3], 0.03, timber(long / 4, 0.4));
  const brass = surface(new T.MeshStandardMaterial({ color: "#c08a3e", roughness: 0.3, metalness: 1 }), "brushed", 0.5, 3);
  box(scene, [long, 0.09, 0.2], [mid, LOW + 1.08, -0.16], 0.04, brass);
  box(scene, [long, 0.14, 0.12], [mid, LOW + 0.07, -0.1], 0.03, brass);
  scene.add(plaster);
  // Everything is seen again, upside down, in a floor polished every night.
  const floor = new T.Mesh(new T.PlaneGeometry(long, 26), timber(long / 5, 5));
  const shine = floor.material as T.MeshStandardMaterial;
  shine.roughness = 0.22;
  shine.transparent = true;
  shine.opacity = 0.8;
  shine.color.set("#8a6a5a");
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(mid, LOW, 12.6);
  scene.add(floor);
  const sheet = new T.PlaneGeometry(2.6, 3.9),
    halo = radial("#ffffff"),
    frames: { face: T.MeshBasicMaterial; echo: T.MeshBasicMaterial; wash: T.MeshBasicMaterial; pool: T.Mesh; near: T.Mesh[]; lit: number }[] = [];
  const pane = new T.MeshStandardMaterial({ color: "#000000", roughness: 0.05, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const steel = new T.MeshStandardMaterial({ color: "#1b1512", roughness: 0.32, metalness: 0.9 });
  billing.forEach((name, i) => {
    const x = i * GAP,
      map = photo(name);
    const face = new T.MeshBasicMaterial({ map }),
      echo = new T.MeshBasicMaterial({ map }),
      wash = new T.MeshBasicMaterial({ map: halo, color: "#ff8a48", transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    const poster = new T.Mesh(sheet, face),
      under = new T.Mesh(sheet, echo),
      glass = new T.Mesh(sheet, pane),
      pool = new T.Mesh(new T.PlaneGeometry(7.4, 8.4), wash);
    poster.position.set(x, 0.42, 0.06);
    glass.position.set(x, 0.42, 0.13);
    under.position.set(x, 2 * LOW - 0.42, 0.06);
    under.scale.y = -1;
    echo.side = T.DoubleSide;
    pool.position.set(x, 0.42, -0.29);
    scene.add(pool, poster, glass, under);
    for (const [w, h, px, py] of [[2.9, 0.16, 0, 2.02], [2.9, 0.16, 0, -2.02], [0.16, 4.2, -1.37, 0], [0.16, 4.2, 1.37, 0]])
      box(scene, [w, h, 0.28], [x + px, 0.42 + py, 0.02], 0.04, steel), box(scene, [Math.max(0.03, w - 0.16), Math.max(0.03, h - 0.13), 0.04], [x + px * 0.965, 0.42 + py * 0.975, 0.15], 0.012, brass);
    // A brass picture light over each one.
    const arm = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.6, 10), brass);
    arm.rotation.x = 1.15;
    arm.position.set(x, 2.86, 0.16);
    const shadeTube = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 1.25, 20), brass);
    shadeTube.rotation.z = Math.PI / 2;
    shadeTube.position.set(x, 2.98, 0.44);
    scene.add(arm, shadeTube);
    frames.push({ face, echo, wash, pool, near: [glass, poster, under], lit: 0 });
  });
  // Two rows of marquee bulbs chase each other along the wall.
  const count = Math.round(long / 0.42),
    bulb = new T.InstancedMesh(new T.SphereGeometry(0.058, 14, 10), new T.MeshBasicMaterial(), count * 2),
    at = new T.Matrix4(),
    warm = new T.Color();
  for (let i = 0; i < count * 2; i++) {
    bulb.setMatrixAt(i, at.makeTranslation(mid - long / 2 + (i % count) * 0.42, i < count ? 3.5 : LOW + 1.3, -0.16));
    bulb.setColorAt(i, warm);
  }
  bulb.frustumCulled = false;
  box(scene, [long, 0.26, 0.12], [mid, 3.5, -0.27], 0.04, steel);
  scene.add(bulb);
  const ember = spark(0.8);
  scene.add(ember);
  const motes = dust(160, [long, 6, 5], "#ffb27a", 0.022);
  motes.position.set(mid, 0, 2.4);
  scene.add(motes);
  fuse(scene, false, [floor, panels]);
  shadows(scene, key, 9);
  return {
    scene,
    camera: lens,
    shift: (f, s) => {
      const k = ramp(s, 0.02, 0.1);
      return portrait(f) ? [0, 0.16 * k] : [0.2 * k, 0];
    },
    update(s, f) {
      // The camera rests at each poster, then walks to the next.
      const u = clamp((s - 0.1) / 0.0815, 0, 10.6),
        n = Math.floor(u),
        walk = Math.min(10, n + ramp(u - n, 0.66, 1)),
        intro = ramp(s, -0.4, 0.1),
        away = ramp(s, 1, 1.9);
      const x = walk * GAP,
        d = mix(13.5, portrait(f) ? 9.6 : 8.1, intro) + Math.sin((walk % 1) * Math.PI) * 0.7;
      lens.position.set(x - mix(7, 1.5, intro) + f.mx * 0.5 + away * 7, 0.3 + f.my * 0.22 + (1 - intro) * 0.6, d - away * 3);
      lens.lookAt(x + mix(2.5, 0.12, intro) + away * 9, 0.1, 0);
      key.position.set(x - 3, 7, 7);
      key.target.position.set(x, 0, 0);
      glowing.position.set(x, 1.2, 2.4);
      frames.forEach((p, i) => {
        // Lightboxes stutter a little as they come on.
        const near = Math.max(1 - Math.abs(walk - i) * 1.7, (1 - intro) * 0.42, 0);
        p.lit += (near - p.lit) * 0.16;
        const hum = p.lit > 0.12 && p.lit < 0.6 ? 0.75 + 0.25 * Math.sin(f.time * 70 + i) : 1,
          k = (0.12 + p.lit * 0.95) * hum;
        p.face.color.setScalar(k);
        p.echo.color.setScalar(k * 0.75);
        p.wash.opacity = p.lit * 0.3 * hum;
        // Nothing is drawn for a poster that is dark or out of frame.
        p.pool.visible = p.lit > 0.03;
        for (const m of p.near) m.visible = Math.abs(walk - i) < 3.2;
      });
      for (let i = 0; i < count * 2; i++) {
        const on = (Math.floor(f.time * 5) + (i % count) * (i < count ? 1 : -1)) % 3 === 0;
        bulb.setColorAt(i, on ? warm.setRGB(3.1, 1.5, 0.6) : warm.setRGB(0.5, 0.2, 0.07));
      }
      bulb.instanceColor!.needsUpdate = true;
      ember.position.set(x + Math.sin(f.time * 0.9) * 1.1, LOW + 0.16 + Math.abs(Math.sin(f.time * 1.8)) * 0.16, 0.9);
    },
  };
}

/** One row of keys per group. */
export const stack: [string, string[]][] = [
  ["Languages", ["Java", "Python", "JavaScript", "TypeScript", "Dart", "C", "PHP"]],
  ["Frontend", ["React", "Next.js", "Flutter", "Three.js", "Tailwind", "Framer Motion", "HTML + CSS"]],
  ["Backend", ["Node.js", "Express", "Spring Boot", "FastAPI", "Go", "REST", "WebSockets"]],
  ["Data and tools", ["PostgreSQL", "MongoDB", "Supabase", "Redis", "ChromaDB", "Docker", "Git"]],
  ["AI and IoT", ["LLMs", "RAG", "Semantic search", "OCR", "Prompts", "ESP32", "Bluetooth LE"]],
];
function keycaps(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(34);
  visit(scene, "studio", { light: 0.8 });
  const key6 = lights(scene, 2.1, "#cfdcff");
  const all = stack.flatMap(([, list], group) => list.map((text) => ({ text, group })));
  const columns = 7,
    rows = Math.ceil(all.length / columns);
  const base = new T.Group();
  scene.add(base);
  const plate = box(base, [columns * 1.62 + 0.7, 0.6, rows * 1.32 + 0.7], [0, -0.55, 0], 0.26, gloss("#1a50ee", 0.25));
  // The desk it stands on.
  const floor = box(scene, [52, 0.9, 30], [0, -1.36, 0], 0.12, timber(4, 2.3));
  // The switches the caps sit on, seen when a row lifts.
  const housing = new T.InstancedMesh(new RoundedBoxGeometry(0.86, 0.3, 0.86, 2, 0.06), gloss("#10162b", 0.5), all.length),
    stem = new T.InstancedMesh(new T.BoxGeometry(0.26, 0.34, 0.26), gloss(ORANGE, 0.45), all.length),
    spot = new T.Matrix4();
  plate.add(housing, stem);
  all.forEach((_, i) => {
    const x = ((i % columns) - (columns - 1) / 2) * 1.62, z = (Math.floor(i / columns) - (rows - 1) / 2) * 1.32;
    housing.setMatrixAt(i, spot.makeTranslation(x, 0.36, z));
    stem.setMatrixAt(i, spot.makeTranslation(x, 0.52, z));
  });
  const caps = all.map(({ text, group }, i) => {
    const cap = makeCap(text, "#fffaf0", INK);
    const column = i % columns,
      row = Math.floor(i / columns);
    base.add(cap);
    return {
      cap, group,
      ink: (cap.children[0] as T.Mesh).material as T.MeshBasicMaterial,
      home: V((column - (columns - 1) / 2) * 1.62, 0.12, (row - (rows - 1) / 2) * 1.32),
      from: V((rand() - 0.5) * 24, 9 + rand() * 13, (rand() - 0.5) * 12 + 3),
      spin: V(rand() * 9 - 4.5, rand() * 9 - 4.5, rand() * 9 - 4.5),
      lag: rand() * 0.16,
      press: 0,
    };
  });
  const paper = new T.Color("#fffaf0"),
    hot = new T.Color(BLUE),
    ink = new T.Color(INK),
    dim = new T.Color(1, 1, 1);
  const ray = new T.Raycaster(),
    hit = V(0, 0, 0),
    plane = new T.Plane(V(0, 1, 0), -0.4),
    mouse = new T.Vector2();
  const ember = spark(1.9);
  base.add(ember);
  shadows(scene, key6, 12);
  const poke = V(0, 0, 99);
  let tapped = 0;
  return {
    scene,
    camera: lens,
    shift: (f, s) => {
      const k = ramp(s, -0.2, 0.08) * (1 - ramp(s, 0.9, 1.05));
      return portrait(f) ? [0, 0.17 * k] : [0.2 * k, 0.02 * k];
    },
    update(s, f) {
      const set = ramp(s, -0.5, 0.25),
        d = mix(27, 21.5, set) * fit(f, 1.35),
        a = mix(-0.9, 0.42, set) - ramp(s, 0.25, 0.95) * 0.62;
      const tip = mix(0.5, 0.98, set);
      lens.position.set(Math.sin(a) * Math.cos(tip) * d, Math.sin(tip) * d, Math.cos(a) * Math.cos(tip) * d);
      lens.lookAt(0, mix(3.5, 0, set), 0);
      lens.updateMatrixWorld();
      ray.setFromCamera(mouse.set(f.mx, f.my), lens);
      const over = ray.ray.intersectPlane(plane, hit);
      if (f.tap !== tapped) {
        tapped = f.tap;
        if (over) poke.copy(hit);
      }
      const since = f.time - tapped;
      // One row of skills lifts at a time.
      const turn = (s - 0.26) / 0.13,
        active = turn >= 0 && turn < 5 ? Math.floor(turn) : -1;
      let bx = 0, bz = 0, n = 0;
      caps.forEach((c, i) => {
        const fall = ramp(s, -0.75 + c.lag, 0.1 + c.lag),
          burst = ramp(s, 0.95 + c.lag * 0.6, 1.75 + c.lag);
        const loose = 1 - fall;
        const touch = over ? Math.max(0, 1 - hit.distanceTo(c.home) / 1.5) : 0;
        c.press += (touch - c.press) * 0.2;
        const on = active === c.group;
        c.cap.userData.lift = mix(c.cap.userData.lift ?? 0, on ? 1 : 0, 0.14);
        const lift = c.cap.userData.lift;
        c.cap.position
          .copy(c.home)
          .lerp(c.from, loose)
          .addScaledVector(c.from, burst * 1.3);
        c.cap.position.y += lift * 0.95 - c.press * 0.28 * fall + Math.sin(f.time * 2 + i) * 0.05 * lift;
        // A click sends a wave across the board.
        if (tapped && since < 2.4) {
          const d = poke.distanceTo(c.home), wave = since * 7 - d;
          if (wave > 0) c.cap.position.y += Math.sin(wave * 2.1) * Math.exp(-wave * 0.55 - d * 0.1) * 0.85 * fall;
        }
        const r = loose + burst * 1.4;
        c.cap.rotation.set(c.spin.x * r, c.spin.y * r, c.spin.z * r);
        (c.cap.material as T.MeshStandardMaterial).color.copy(paper).lerp(hot, lift);
        c.ink.color.copy(ink).lerp(dim, lift);
        if (on) { bx += c.home.x; bz += c.home.z; n++; }
      });
      plate.position.y = -0.55 - (1 - set) * 7 - ramp(s, 1, 1.7) * 6;
      floor.position.y = -1.36 - (1 - set) * 7;
      ember.visible = n > 0;
      if (n) ember.position.lerp(hit.set(bx / n, 2.5, bz / n), 0.12);
    },
  };
}

export const legs = ["Sensor", "Backend", "Model", "Screen"];
function track(): FilmSet {
  const scene = new T.Scene(),
    lens = camera(44);
  // A real stadium. The pitch in the photograph carries on from the grass laid beside the lanes.
  visit(scene, "stadium", { light: 0.3, dim: 0.5, tint: "#f0f2ff" });
  const sun = new T.DirectionalLight("#fff0d8", 4.4);
  const fill = new T.DirectionalLight("#bcd4ff", 0.6);
  fill.position.set(-8, 7, 12);
  scene.add(sun, fill, sun.target);
  const turf = tile("grass").clone();
  turf.colorSpace = T.SRGBColorSpace;
  turf.repeat.set(70, 9);
  turf.needsUpdate = true;
  const fade = canvas(4, 128),
    edge = fade.ctx.createLinearGradient(0, 0, 0, 128);
  edge.addColorStop(0, "#000");
  edge.addColorStop(0.75, "#fff");
  fade.ctx.fillStyle = edge;
  fade.ctx.fillRect(0, 0, 4, 128);
  const ground = new T.Mesh(
    new T.PlaneGeometry(280, 36),
    new T.MeshStandardMaterial({ map: turf, alphaMap: fade.texture, transparent: true, color: "#7fa83c", roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(34, -0.02, -22);
  scene.add(ground);
  const LEG = 17;
  const rubber = tile("track").clone();
  rubber.colorSpace = T.SRGBColorSpace;
  rubber.needsUpdate = true;
  const lane = new T.Mesh(new T.PlaneGeometry(220, 8.8), surface(new T.MeshStandardMaterial({ map: rubber, color: "#ff8a68", roughness: 0.95 }), "rubber", 1, 1));
  tileUp(lane.geometry, 110, 4.4);
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(LEG * 2, 0, 0);
  scene.add(lane);
  const white = new T.MeshBasicMaterial({ color: "#f4f7ff" });
  for (let i = 0; i < 9; i++) {
    const l = new T.Mesh(new T.PlaneGeometry(220, 0.055), white);
    l.rotation.x = -Math.PI / 2;
    l.position.set(LEG * 2, 0.012, -4.4 + i * 1.1);
    scene.add(l);
  }
  for (let i = 1; i < 5; i++) {
    const mark = new T.Mesh(new T.PlaneGeometry(0.14, 8.8), white);
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(i * LEG, 0.014, 0);
    scene.add(mark);
  }
  // Names painted on the track, one per leg.
  legs.forEach((name, i) => {
    const text = label(name.toUpperCase(), 9, "#ffffff", 190);
    text.rotation.x = -Math.PI / 2;
    text.position.set((i + 0.5) * LEG, 0.02, 2.9);
    (text.material as T.MeshBasicMaterial).opacity = 0.92;
    scene.add(text);
  });
  const team = ["#1252ff", "#f3ecdf", "#4b2bd6", "#08154d"].map((c, i) => {
    const r = makeRunner({
        shirt: c, number: i + 1,
        shoe: "#ffffff", tone: ["#d69b7d", "#cf9174", "#daa488", "#cc8d70"][i],
        hair: i % 2 ? "swept" : "crop", dye: ["#a08878", "#8a6547", "#e0c090", "#4a3a32"][i],
      }),
      shadow = shade(1.9, 0.6);
    shadow.position.y = 0.03;
    r.group.add(shadow);
    r.group.position.z = i % 2 ? -0.28 : 0.28;
    scene.add(r.group);
    return r;
  });
  const baton = new T.Group();
  const stick = new T.Mesh(new T.CapsuleGeometry(0.055, 0.42, 6, 16), new T.MeshBasicMaterial({ color: SPARK }));
  stick.rotation.z = Math.PI / 2;
  const halo = spark(1.25);
  halo.children[1].visible = false;
  baton.add(stick, halo);
  scene.add(baton);
  const tape = box(scene, [0.05, 0.16, 8.8], [LEG * 4, 1.25, 0], 0.02, white);
  const medal = makeMedal();
  scene.add(medal);
  const glint = new T.PointLight("#ffffff", 0, 12, 1.2);
  scene.add(glint);
  fuse(scene, false, [tape]);
  shadows(scene, sun, 11);
  const a = V(0, 0, 0),
    b = V(0, 0, 0);
  return {
    scene,
    camera: lens,
    shift: (f, s) => {
      const won = ramp(s, 0.74, 0.84);
      return portrait(f) ? [0, 0.1] : [0.2 * won, -0.04 * (1 - won)];
    },
    update(s, f) {
      // u counts legs: 0..4 over the race, easing through the line.
      const u = s < 0 ? s * 0.35 : Math.min(4.35, (s / 0.72) * 4),
        tall = portrait(f);
      team.forEach((r, i) => {
        const t = u - i;
        // Each runner leaves early to meet the incoming baton at speed.
        const lead = i ? ramp(t, -0.22, 0.02) * 0.9 - 0.9 : 0;
        const x = (i + clamp(t, i ? 0 : -1, 1)) * LEG + lead + ramp(t, 1, 1.5) * 2.4 + (t > 0 ? 0.5 * clamp(t * 5, 0, 1) : 0);
        const effort = i === 0 && t < 0 ? 1 : ramp(t, -0.25, -0.02) * (1 - ramp(t, 1.02, 1.5));
        const reach = i ? ramp(t, -0.25, -0.1) * (1 - ramp(t, 0.0, 0.07)) : 0;
        r.group.position.x = x;
        r.pose(x * 1.75, effort, reach);
        r.group.updateMatrixWorld(true);
      });
      const i = clamp(Math.floor(u + 0.03), 0, 3);
      team[i].hand.getWorldPosition(a);
      if (i && u - i < 0.03) {
        team[i - 1].hand.getWorldPosition(b);
        a.lerpVectors(b, a, ramp(u - i, -0.03, 0.03));
      }
      baton.position.copy(a);
      const won = ramp(s, 0.72, 0.84),
        cx = Math.min(u, 4.1) * LEG;
      const swing = Math.sin(Math.max(0, u) * 1.5) * 0.5,
        d = (tall ? 8.2 : 5.9) - won * 1.2;
      lens.position.set(cx + 1.2 + swing * 3.4 + f.mx * 0.4, 1.35 + swing * 0.5 + f.my * 0.25 + ramp(s, -1, 0) * 0.3 + ramp(s, 1, 2) * 5, d + ramp(s, -1, 0) * -0.6 + 0.6);
      lens.lookAt(cx + 0.9, mix(1.45, 1.9, won), 0);
      // The sun travels with the runners, so their shadows stay sharp.
      sun.position.set(cx + 8, 12, 9);
      sun.target.position.set(cx, 0, 0);
      tape.visible = u < 4;
      medal.visible = won > 0.01;
      medal.position.set(cx + (tall ? 1.3 : 0.9), mix(7, 1.95, won) + ramp(s, 1, 1.8) * 1.5, d - 4.2);
      medal.scale.setScalar(tall ? 0.5 : 0.8);
      medal.rotation.y = (1 - won) * 9 + Math.sin(f.time * 0.8) * 0.35 + f.mx * 0.4;
      glint.position.set(cx - 1.5, 3.4, d - 1.5);
      glint.intensity = won * 1.6;
      team.forEach((r, k) => (r.group.visible = k === 3 ? won < 0.9 : true));
    },
  };
}

/** Lights the studio and waits for the typeface that gets painted onto things. */
export async function prepare(renderer: T.WebGLRenderer) {
  studio = renderer;
  rooms = {};
  pmrem = null;
  // The first scene starts downloading now; only what the opening shows is waited for.
  need(...SURFACES).catch(() => {});
  await Promise.all([
    need("brushed", "floor_n", "smudge", "room-night"),
    ...["75%", "87.5%"].map((width) => document.fonts.load(`900 ${width === "75%" ? "condensed" : "semi-condensed"} 80px "Mona Sans"`)),
  ]);
}
const SURFACES = ["brushed", "floor_n", "smudge", "room-night", "plastic", "walnut", "walnut_n", "peel", "leather", "room-day", "weave", "drops", "knurl"];
const OBJECTS = ["books", "board", "apple", "pomegranate", "lime", "avocado", "kiwi", "lychee", "runner", "eye", "notebook", "compass", "bulb"];
const BODY = ["skin", "skin_n", "hair_a", "hair_b", "shoe", "brow", "iris", "folds"];
const DESK = ["lamp", "plant"];
let finale: FilmSet, dressDesk: () => void;
/** One builder per world, so the opening keeps moving between them. Each returns its acts. */
export const worlds: (() => Promise<[number, FilmSet][]>)[] = [
  async () => {
    await Promise.all([need(...SURFACES), arrive("den")]);
    const [open, close, dress] = laptop();
    finale = close;
    dressDesk = dress;
    // The film can start now. What the later scenes share arrives while it plays.
    fetchProps(...OBJECTS).catch(() => {});
    return [[0, open], [9, close]];
  },
  ...([[buddy, "loft"], [ribbon, "hill"], [fridge, "kitchen"], [corridor, "city"], [volt, "plant"], [foyer, "den"], [keycaps, "studio"], [track, "stadium"]] as const).map(
    ([make, place], i) => async (): Promise<[number, FilmSet][]> => {
      const bare = make === buddy || make === volt || make === keycaps || make === foyer;
      await Promise.all([make === foyer ? need(...billing) : arrive(place), bare || fetchProps(...OBJECTS), make === track && need("track_n", "track", "grass"), (make === track || make === corridor) && need(...BODY)]);
      return [[i + 1, make()]];
    },
  ),
  async () => { await fetchProps(...DESK); dressDesk(); return [[9, finale]]; },
];

