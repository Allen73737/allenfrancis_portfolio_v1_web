import * as T from "three";
import { makeBuddy, need, prepare, room } from "./sets";

/** The robot alone in the AllenOS studio: the same model the film uses, lit like a product shot. */
export async function pose(renderer: T.WebGLRenderer) {
  await prepare(renderer);
  await need("plastic", "leather", "smudge", "brushed", "room-day");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 1, 0.1, 60);
  scene.environment = room("day");
  scene.environmentIntensity = 0.42;
  const key = new T.DirectionalLight("#fff1dc", 2.7),
    cool = new T.DirectionalLight("#4d7bff", 5),
    warm = new T.DirectionalLight("#ff7426", 4.2);
  key.position.set(-4, 7, 7);
  cool.position.set(-7, 3, -5);
  warm.position.set(7, 2.5, -4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  const pal = makeBuddy();
  pal.group.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = !(o.material instanceof T.MeshBasicMaterial);
  });
  pal.group.rotation.y = -0.2;
  scene.add(key, cool, warm, pal.group);
  camera.position.set(0, 2.75, 12.4);
  camera.lookAt(0.1, 1.83, 0.3);
  return { scene, camera, pal };
}

/** Follows the pointer, and draws only while something is moving. */
export async function live(canvas: HTMLCanvasElement, echo: HTMLCanvasElement, awake: () => boolean) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const { scene, camera, pal } = await pose(renderer);
  const copy = echo.getContext("2d")!;
  const look = { x: -0.1, y: 0.05, tx: -0.1, ty: 0.05 };
  let frame = 0,
    last = 0,
    shut = false,
    dirty = true;
  const size = () => {
    const px = Math.min(1100, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
    if (px < 2 || canvas.width === px) return;
    renderer.setSize(px, px, false);
    echo.width = echo.height = px >> 1;
    dirty = true;
  };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    if (!awake()) return;
    const ease = 1 - Math.exp(-Math.min(50, now - last) / 150);
    last = now;
    look.x += (look.tx - look.x) * ease;
    look.y += (look.ty - look.y) * ease;
    const blink = now % 4300 < 130;
    if (!dirty && blink === shut && Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) < 0.002) return;
    dirty = false;
    shut = blink;
    pal.look(look.x, look.y, blink ? 0 : 1);
    renderer.render(scene, camera);
    copy.clearRect(0, 0, echo.width, echo.height);
    copy.drawImage(canvas, 0, 0, echo.width, echo.height);
  };
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    look.tx = Math.tanh(((e.clientX - r.left - r.width / 2) / innerWidth) * 2.4);
    look.ty = Math.tanh(((r.top + r.height * 0.42 - e.clientY) / innerHeight) * 1.8);
  };
  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  size();
  window.addEventListener("pointermove", point, { passive: true });
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    window.removeEventListener("pointermove", point);
    scene.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
