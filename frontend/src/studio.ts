import { orbits } from "./orbits";
import { sequence, travel } from "./choreography";
import { installLighting } from "./lighting";
import { portal } from "./portal";
import * as T from "three";

// A studio panorama with large softboxes and narrow amber strip lights.
function studio() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#15141b";
  ctx.fillRect(0, 0, 1024, 512);
  for (const [x, y, w, h, c] of [
    [0, 0, 1024, 94, "#77747a"],
    [70, 110, 180, 130, "#ffddb5"],
    [390, 60, 210, 120, "#faf7f4"],
    [710, 60, 40, 265, "#fff1d4"],
    [823, 80, 46, 240, "#ce8950"],
    [0, 288, 1024, 9, "#f7b670"],
    [600, 345, 260, 40, "#7c7069"],
  ] as const) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  const t = new T.CanvasTexture(canvas);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function slab(
  width: number,
  height: number,
  r: number,
  depth: number,
  bevel: number,
) {
  const x = width / 2,
    y = height / 2,
    s = new T.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new T.ExtrudeGeometry(s, {
    depth,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 8,
  });
}
export function mount(
  canvas: HTMLCanvasElement,
  hover: (n: number) => void,
  select: (n: number) => void,
  lost: () => void,
) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) throw Error("WebGL unavailable");
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 50),
    root = new T.Group(),
    env = studio();
  scene.environment = env;
  scene.add(root);
  camera.position.set(4.5, 5.2, 7);
  camera.lookAt(0, 0.14, 0);
  const opening = !!canvas.closest(".boot");
  const trails = orbits(scene, camera);
  const housing = canvas.closest(".stage,.boot") ? portal(scene, camera) : null;
  if (housing) root.scale.setScalar(0.8);
  const illuminate = installLighting(scene);
  const metal = (color: number, roughness = 0.28, metalness = 0.86) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const gold = metal(0xf5b36b, 0.21),
    steel = metal(0x39383b, 0.23),
    edge = metal(0x898182, 0.19),
    face = metal(0x242326, 0.39, 0.68);
  const grain = document.createElement("canvas");
  grain.width = grain.height = 512;
  const brush = grain.getContext("2d")!;
  const light = brush.createLinearGradient(0, 0, 512, 360);
  for (const [t, c] of [
    [0, "#525158"],
    [0.38, "#252427"],
    [0.72, "#111117"],
    [1, "#302c2a"],
  ] as const)
    light.addColorStop(t, c);
  brush.fillStyle = light;
  brush.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 512; j++) {
    brush.fillStyle =
      "rgba(255,249,239," +
      0.017 * (1 + Math.sin(j * 427.312 + Math.cos(j * 11.2) * 4)) +
      ")";
    brush.fillRect(0, j, 512, 1);
  }
  const finish = new T.CanvasTexture(grain);
  finish.colorSpace = T.SRGBColorSpace;
  finish.offset.set(0.5, 0.5);
  finish.repeat.set(0.26, 0.3);
  face.map = finish;
  face.color.set(0xffffff);
  face.metalness = 0.43;
  const seam = new T.MeshBasicMaterial({ color: 0xffc080 });
  const model = canvas.closest<HTMLElement>(".model");
  const surfaces = [face, face.clone(), face.clone()];
  const layers = [0, 1, 2].map((i) => {
    const part = new T.Group();
    part.userData.level = i;
    root.add(part);
    function add(g: T.BufferGeometry, m: T.Material, y: number, x = 0, z = 0) {
      const mesh = new T.Mesh(g, m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, z);
      part.add(mesh);
      return mesh;
    }
    add(slab(3.6, 3.08, 0.19, 0.22, 0.055), i === 1 ? gold : steel, -0.13);
    add(slab(3.65, 3.13, 0.19, 0.012, 0.018), i === 1 ? seam : edge, 0.112);
    add(slab(3.59, 3.07, 0.19, 0.038, 0.021), surfaces[i], 0.14);
    add(slab(3.5, 3, 0.16, 0.014, 0.018), gold, -0.22);
    if (i === 0) {
      for (const coords of [
        [
          [1, 36],
          [19, 3],
          [26, 3],
          [8, 36],
        ],
        [
          [27, 6],
          [43, 36],
          [34, 36],
          [23, 14],
        ],
        [
          [12, 36],
          [22, 18],
          [26, 26],
          [21, 36],
        ],
      ]) {
        const s = new T.Shape(
          coords.map(
            ([x, y]) => new T.Vector2((x - 22) * 0.041, (20 - y) * 0.041),
          ),
        );
        add(
          new T.ExtrudeGeometry(s, {
            depth: 0.046,
            bevelSegments: 3,
            bevelSize: 0.012,
            bevelThickness: 0.012,
          }),
          gold,
          0.21,
        );
      }
      for (let k = 0; k < 6; k++)
        add(
          slab(0.47, 0.014, 0.005, 0.004, 0.002),
          k === 0 ? gold : edge,
          0.2,
          1.32,
          1.23 - k * 0.064,
        );
      for (const x of [-1.56, 1.56])
        for (const z of [-1.31, 1.31])
          add(new T.CircleGeometry(0.036, 18), gold, 0.201, x, z);
    }
    return part;
  });
  const pointer = new T.Vector2(),
    ray = new T.Raycaster();
  let frame = 0,
    visible = false,
    active = -1,
    start = 0,
    last = 0,
    progress = 0,
    mouseDirty = false;
  function syncScroll() {
    if (!model) return;
    progress = travel(
      window.scrollY,
      canvas.clientHeight,
      document.documentElement.scrollHeight - innerHeight,
    );
    draw();
  }
  function pick() {
    ray.setFromCamera(pointer, camera);
    const hit =
      ray.intersectObjects(layers, true)[0]?.object.parent?.userData.level ??
      -1;
    if (active !== hit) {
      active = hit;
      hover(active);
    }
    mouseDirty = false;
  }
  function animate(t: number) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (!start) start = t;
    const u = Math.min(1, (t - start) / (opening ? 1600 : 900)),
      ease = 1 - Math.pow(1 - u, 4);
    const damping = 1 - Math.exp(-Math.min(64, t - last) / 112);
    last = t;
    if (mouseDirty) pick();
    const index = model ? Number(model.dataset.level ?? -1) : active;
    const { reveal, settle, gap, yaw, zoom } = sequence(progress);
    const target = pointer.x * 0.25 - 0.07 + yaw;
    camera.position.set(
      4.5 + root.rotation.y * 0.56 - reveal * 0.8,
      5.2 + -root.rotation.x * 1.25 - reveal * 1.25,
      7 + settle * 0.45,
    );
    camera.lookAt(0, 0.14 - 0.16 * settle, 0);
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    if (model) model.style.setProperty("--depth", String(reveal));
    root.rotation.y += (target - root.rotation.y) * damping;
    root.rotation.x += (pointer.y * -0.12 - root.rotation.x) * damping;
    const lighting = illuminate(pointer, damping, index, reveal, 1 - ease);
    let dirty =
      lighting ||
      u < 1 ||
      Math.abs(target - root.rotation.y) > 0.001 ||
      Math.abs(root.rotation.x + pointer.y * 0.12) > 0.001;
    layers.forEach((p, i) => {
      const offset = index === i ? 0.24 : 0;
      p.position.x += (offset - p.position.x) * damping;
      p.position.y =
        (1 - i) * ((model ? gap : 0.72) + (1 - ease) * 0.9) +
        p.position.x * 0.58;
      surfaces[i].emissive.setRGB(0.5, 0.24, 0.07).multiplyScalar(p.position.x);
      surfaces[i].envMapIntensity = index < 0 || index === i ? 1 : 0.62;
      p.rotation.y = (i - 1) * (0.065 + (1 - ease) * 0.35);
      if (Math.abs(offset - p.position.x) > 0.001) dirty = true;
    });
    if (opening) {
      root.scale.setScalar(0.79 * T.MathUtils.smoothstep(u, 0.08, 0.64));
      root.rotation.z = (1 - ease) * 0.52;
    }
    trails.update(u, index, reveal);
    housing?.update(root.rotation.y, root.rotation.x, 1 - ease);
    renderer.render(scene, camera);
    if (dirty) draw();
  }
  function draw() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(animate);
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
    renderer.setSize(w, h, false);
    const half = Math.max(2.27, (2.67 * h) / w);
    camera.left = (-half * w) / h;
    camera.right = -camera.left;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    syncScroll();
    draw();
  }
  function move(e: PointerEvent | MouseEvent) {
    const r = canvas.getBoundingClientRect();
    pointer.set(
      (2 * (e.clientX - r.left)) / r.width - 1,
      1 - (2 * (e.clientY - r.top)) / r.height,
    );
    mouseDirty = true;
    draw();
  }
  function leave() {
    mouseDirty = false;
    pointer.set(0, 0);
    active = -1;
    hover(-1);
    draw();
  }
  function click(e: MouseEvent) {
    move(e);
    pick();
    if (active >= 0) select(active);
  }
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    draw();
  });
  const ro = new ResizeObserver(size);
  const theme = new MutationObserver(draw);
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  if (model) {
    theme.observe(model, { attributes: true, attributeFilter: ["data-level"] });
    window.addEventListener("scroll", syncScroll, { passive: true });
  }
  io.observe(canvas);
  ro.observe(canvas);
  size();
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("click", click);
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", draw);
  return () => {
    cancelAnimationFrame(frame);
    trails.dispose();
    housing?.dispose();
    window.removeEventListener("scroll", syncScroll);
    model?.style.removeProperty("--depth");
    theme.disconnect();
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", draw);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("click", click);
    canvas.removeEventListener("webglcontextlost", lost);
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    [gold, steel, edge, ...surfaces, seam, finish, env, renderer].forEach((o) =>
      o.dispose(),
    );
  };
}
