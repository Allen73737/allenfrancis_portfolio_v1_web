import * as T from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { markPath } from "../Opening";
import { beam, camera, radial, room, spark, surface, type FilmSet } from "./sets";

const { lerp: mix, smoothstep: ramp, clamp } = T.MathUtils;
const GROUND = -3.1,
  DEPTH = 0.9,
  SCALE = 0.17;
const flip = (p: T.Vector2) => new T.Vector2((p.x - 30.5) * SCALE, (18 - p.y) * SCALE);

export type Ident = FilmSet & {
  /** How much of the outline is welded: this is the loading bar. */
  weld: number;
  /** Seconds since the studio lights came on. */
  lit: number;
  /** 0..1 as the camera leaves through the mark. */
  go: number;
  delta: number;
  dispose(): void;
};

/** The opening: a spark welds the AF mark out of dark steel while everything else loads. */
export function ident(): Ident {
  const scene = new T.Scene(),
    lens = camera(34);
  scene.background = new T.Color("#010205");
  scene.fog = new T.Fog("#010205", 14, 40);
  scene.environment = room("night");

  const { paths } = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${markPath}"/></svg>`,
  );
  const shapes = paths[0].toShapes().map((s) => {
    const shape = new T.Shape(s.getPoints(1).map(flip));
    shape.holes.push(...s.holes.map((h) => new T.Path(h.getPoints(1).map(flip))));
    return shape;
  });
  const steel = surface(
    new T.MeshPhysicalMaterial({ color: "#59616f", metalness: 1, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    "brushed", 0.8, 0.22,
  );
  const mark = new T.Group();
  // The F stands a little in front of the A, so the two letters overlap instead of colliding.
  const ahead = (i: number) => i * 0.42;
  const letters = shapes.map((shape, i) => {
    const letter = new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth: DEPTH, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 4, curveSegments: 1 }),
      steel,
    );
    letter.position.z = ahead(i) - DEPTH / 2;
    mark.add(letter);
    return letter;
  });

  // Every edge of every outline, laid end to end. Hops between outlines are travelled but not welded.
  type Edge = { a: T.Vector3; b: T.Vector3; from: number; length: number; air: boolean };
  const edges: Edge[] = [];
  let total = 0;
  const front = DEPTH / 2 + 0.08;
  const join = (a: T.Vector3, b: T.Vector3, air: boolean) => {
    const length = a.distanceTo(b);
    if (length < 0.001) return;
    edges.push({ a, b, from: total, length, air });
    total += length;
  };
  for (const { loop, z } of shapes.flatMap((s, i) => [s, ...s.holes].map((path) => ({ loop: path.getPoints(1), z: front + ahead(i) })))) {
    const points = loop.map((p) => new T.Vector3(p.x, p.y, z));
    const before = edges.at(-1)?.b;
    if (before) join(before, points[0], true);
    points.forEach((p, i) => join(p, points[(i + 1) % points.length], false));
  }
  const at: number[] = [],
    heatAt: number[] = [],
    index: number[] = [];
  for (const { a, b, from, length, air } of edges) {
    if (air) continue;
    const side = new T.Vector3(a.y - b.y, b.x - a.x, 0).normalize().multiplyScalar(0.034),
      n = at.length / 3;
    for (const [p, u] of [[a, from], [b, from + length]] as const)
      for (const k of [1, -1]) {
        at.push(p.x + side.x * k, p.y + side.y * k, p.z);
        heatAt.push(u / total);
      }
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  const seam = new T.BufferGeometry();
  seam.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  seam.setAttribute("u", new T.Float32BufferAttribute(heatAt, 1));
  seam.setIndex(index);
  const heat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { head: { value: 0 }, lit: { value: 0 } },
    vertexShader: `attribute float u; varying float v; void main(){ v=u; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    // White hot at the torch, then yellow, orange and a dull red as the joint cools.
    fragmentShader: `varying float v; uniform float head,lit;
void main(){ float age=head-v; if(age<0.) discard; float h=exp(-age*9.);
 vec3 c=mix(vec3(.5,.035,.008),vec3(3.2,.55,.05),smoothstep(0.,.5,h)); c=mix(c,vec3(6.,4.4,2.6),smoothstep(.6,1.,h));
 gl_FragColor=vec4(c*mix(1.,.35,lit)+vec3(1.6,.5,.12)*lit*.25,1.); }`,
  });
  mark.add(new T.Mesh(seam, heat));
  scene.add(mark);

  // A wet floor: the mark again, upside down, under dark glass.
  const mirror = mark.clone(),
    wet = new T.MeshStandardMaterial({ color: "#151a24", roughness: 0.7, metalness: 0.5, envMapIntensity: 0.5 });
  mirror.children.slice(0, letters.length).forEach((o) => ((o as T.Mesh).material = wet));
  mirror.scale.y = -1;
  mirror.position.y = GROUND * 2;
  scene.add(mirror);
  const floor = new T.Mesh(
    new T.PlaneGeometry(160, 260),
    surface(new T.MeshStandardMaterial({ color: "#05070d", roughness: 0.34, metalness: 0.5, transparent: true, opacity: 0.66 }), "floor", 0.9, 20),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = GROUND;
  scene.add(floor);

  const torch = new T.PointLight("#ff8a3a", 0, 16, 1.5),
    key = new T.DirectionalLight("#dfeaff", 0),
    rim = new T.DirectionalLight("#3f6bff", 0);
  rim.position.set(5, 3, -8);
  scene.add(torch, key, rim);
  const head = spark(1.25);
  scene.add(head);

  // Sparks thrown off the weld: short streaks that fall, bounce once or twice and die.
  const COUNT = 190,
    born = new Float32Array(COUNT).fill(9),
    place = Array.from({ length: COUNT }, () => new T.Vector3()),
    speed = Array.from({ length: COUNT }, () => new T.Vector3());
  const streaks = new T.BufferGeometry(),
    ends = new T.BufferAttribute(new Float32Array(COUNT * 6), 3),
    tints = new T.BufferAttribute(new Float32Array(COUNT * 6), 3);
  streaks.setAttribute("position", ends);
  streaks.setAttribute("color", tints);
  const shower = new T.LineSegments(
    streaks,
    new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
  );
  shower.frustumCulled = false;
  scene.add(shower);

  const smokeMap = radial("#8fa6d8");
  const smoke = Array.from({ length: 12 }, (_, i) => {
    const puff = new T.Sprite(new T.SpriteMaterial({ map: smokeMap, transparent: true, opacity: 0, depthWrite: false }));
    puff.position.set((i / 11 - 0.5) * 17, GROUND + 0.6 + (i % 3) * 0.5, -2 - (i % 4) * 1.3);
    puff.scale.set(8 + (i % 3) * 3, 3.2 + (i % 2) * 1.6, 1);
    scene.add(puff);
    return puff;
  });
  const shafts = [-6, 0, 6].map((x) => {
    const shaft = beam(new T.Vector3(x * 0.7, 9, -9), new T.Vector3(x * 0.25, -3, 1), 0.5, 3.2, "#7fa2ff", 0);
    scene.add(shaft);
    return shaft;
  });
  const flare = new T.Sprite(
    new T.SpriteMaterial({ map: radial("#8fb4ff"), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }),
  );
  flare.position.set(0, 0.2, 1);
  scene.add(flare);

  const spot = new T.Vector3(),
    gaze = new T.Vector3(),
    // The hole in the A is the way in.
    door = new T.Vector3((20.3 - 30.5) * SCALE, (18 - 18.6) * SCALE, 0);
  let next = 0,
    followed = false;
  const self: Ident = {
    scene,
    camera: lens,
    weld: 0,
    lit: 0,
    go: 0,
    delta: 0,
    shift: () => [0, 0],
    update(_, f) {
      const { weld, lit, go } = self,
        dt = Math.min(0.05, self.delta);
      const along = clamp(weld, 0, 1) * total,
        edge = edges.find((e) => along <= e.from + e.length) ?? edges[edges.length - 1];
      spot.copy(edge.a).lerp(edge.b, clamp((along - edge.from) / edge.length, 0, 1));
      spot.z += 0.05 + (edge.air ? Math.sin(((along - edge.from) / edge.length) * Math.PI) * 0.7 : 0);
      const working = weld > 0.002 && weld < 0.999;
      heat.uniforms.head.value = weld;
      head.position.copy(spot);
      head.visible = weld < 0.999;
      const flicker = 0.75 + Math.sin(f.time * 47) * 0.14 + Math.sin(f.time * 91) * 0.11;
      head.scale.setScalar(working ? flicker * 1.2 : 0.8);
      torch.position.copy(spot).add(gaze.set(0, 0.1, 0.9));
      torch.intensity = weld < 0.999 ? (working ? 26 : 9) * flicker : 0;

      for (let n = working && !edge.air ? Math.ceil(dt * 150) : 0; n > 0; n--) {
        next = (next + 1) % COUNT;
        const a = Math.random() * Math.PI * 2,
          v = 1.2 + Math.random() * 4.2;
        place[next].copy(spot);
        speed[next].set(Math.cos(a) * v * 0.8, Math.sin(a) * v * 0.6 + 1.6, Math.random() * v);
        born[next] = 0;
      }
      for (let i = 0; i < COUNT; i++) {
        born[i] += dt;
        const p = place[i],
          v = speed[i],
          life = Math.max(0, 1 - born[i] / 1.3);
        if (life > 0) {
          v.y -= 8.5 * dt;
          p.addScaledVector(v, dt);
          if (p.y < GROUND + 0.02 && v.y < 0) {
            p.y = GROUND + 0.02;
            v.y *= -0.38;
            v.x *= 0.6;
            v.z *= 0.6;
          }
        }
        ends.setXYZ(i * 2, p.x, p.y, p.z);
        ends.setXYZ(i * 2 + 1, p.x - v.x * 0.035, p.y - v.y * 0.035, p.z - v.z * 0.035);
        const k = life * life;
        tints.setXYZ(i * 2, 5 * k, 2.2 * k * life, 0.5 * k * life);
        tints.setXYZ(i * 2 + 1, 1.6 * k, 0.3 * k, 0);
      }
      ends.needsUpdate = tints.needsUpdate = true;

      // The lights: one hard strike, a dip, then full power while the key sweeps across the steel.
      const on = lit <= 0 ? 0 : lit < 0.09 ? 1 : lit < 0.2 ? 0.25 : ramp(lit, 0.2, 0.75) * 0.75 + 0.25;
      const sweep = ramp(lit, 0, 2.6);
      scene.environmentIntensity = 0.05 + on * 1.25;
      key.intensity = on * 3.4;
      key.position.set(mix(-13, 9, sweep), 5, 7);
      rim.intensity = 0.5 + on * 5;
      heat.uniforms.lit.value = on;
      shafts.forEach((s, i) => (s.material.uniforms.power.value = on * (0.16 + 0.03 * Math.sin(f.time * 0.9 + i))));
      smoke.forEach((s, i) => {
        s.material.opacity = (0.018 + on * 0.085) * (1 - go);
        s.position.x += Math.sin(f.time * 0.25 + i) * dt * 0.25;
      });
      const burst = lit > 0 ? Math.exp(-lit * 2.1) : 0;
      (flare.material as T.SpriteMaterial).opacity = Math.min(1, burst * 1.2 + on * 0.1) * (1 - go);
      flare.scale.set(26 + burst * 16, 0.35 + burst * 1.5, 1);

      // Macro on the joint, pulling back as the letters form, then out through the A.
      const pull = ramp(weld, 0.02, 1),
        wide = Math.max(1, 1.5 / f.aspect),
        leave = go * go * go;
      if (!followed) gaze.copy(spot), (followed = true);
      const reach = mix(5.2, 16.6 * wide, pull) - ramp(lit, 0, 3) * 0.9;
      // Tall screens stand further back; the air has to clear with them.
      const fog = scene.fog as T.Fog;
      fog.near = reach;
      fog.far = reach * 2.3;
      const look = scene.userData.look ?? (scene.userData.look = spot.clone());
      look.lerp(gaze.copy(spot).multiplyScalar(1 - pull * 0.94).setY(mix(spot.y, -0.75, pull)), 1 - Math.exp(-dt * 3.2));
      if (lit > 0) look.lerp(gaze.set(0, -0.75, 0), 0.05);
      const swing = mix(-0.55, 0.16, pull) - ramp(lit, 0, 3) * 0.16;
      lens.position.set(look.x + Math.sin(swing) * reach + f.mx * 0.5, look.y * 0.8 + mix(-0.5, 0.35, pull) + f.my * 0.3, Math.cos(swing) * reach);
      lens.position.lerp(gaze.set(door.x, door.y, -0.4), leave);
      gaze.copy(look).lerp(door, ramp(go, 0, 0.5));
      gaze.z = mix(0, -6, leave);
      lens.lookAt(gaze);
      lens.userData.focus = Math.max(0.5, lens.position.distanceTo(working ? spot : door));
    },
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh || o instanceof T.LineSegments || o instanceof T.Sprite)) return;
        if (!(o instanceof T.Sprite)) o.geometry.dispose();
        for (const m of [o.material].flat()) m.map?.dispose(), m.dispose();
      });
    },
  };
  return self;
}
