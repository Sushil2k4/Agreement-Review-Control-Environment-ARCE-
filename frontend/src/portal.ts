import * as T from "three";

// A recessed instrument housing behind the hit-testable plates.
export function portal(scene: T.Scene, camera: T.Camera) {
  const frame = new T.Group();
  frame.quaternion.copy(camera.quaternion);
  frame.position.copy(camera.position).normalize().multiplyScalar(-3.4);
  scene.add(frame);
  const brass = new T.MeshStandardMaterial({
    color: 0xbc9768,
    metalness: 0.88,
    roughness: 0.28,
  });
  const carbon = new T.MeshStandardMaterial({
    color: 0x18191f,
    metalness: 0.64,
    roughness: 0.46,
  });
  const lamp = new T.MeshBasicMaterial({ color: 0xf2c88c });
  function add(g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    frame.add(mesh);
    return mesh;
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (2.25 + i * 0.245);
      add(new T.BoxGeometry(0.21, 5, 0.32), carbon, x, 0, i * 0.33);
      add(
        new T.BoxGeometry(0.012, 5, 0.02),
        i === 1 ? lamp : brass,
        x - side * 0.096,
        0,
        0.16 + i * 0.33,
      );
    }
  }
  add(new T.TorusGeometry(2.07, 0.054, 8, 144), carbon);
  add(new T.TorusGeometry(2.03, 0.012, 6, 144), brass, 0, 0, 0.05);
  add(new T.TorusGeometry(1.88, 0.004, 5, 128), brass);
  const ticks = new T.InstancedMesh(
    new T.BoxGeometry(0.009, 0.05, 0.01),
    brass,
    120,
  );
  const tmp = new T.Object3D();
  for (let i = 0; i < 120; i++) {
    const angle = (i * Math.PI) / 60;
    tmp.position.set(-1.959 * Math.sin(angle), 1.959 * Math.cos(angle), 0.03);
    tmp.rotation.z = angle;
    tmp.scale.y = i % 5 === 0 ? 2 : 0.6;
    tmp.updateMatrix();
    ticks.setMatrixAt(i, tmp.matrix);
  }
  frame.add(ticks);
  const arcs = add(
    new T.TorusGeometry(2.034, 0.009, 6, 56, 1.24),
    lamp,
    0,
    0,
    0.068,
  );
  return {
    update(x: number, y: number, entry: number) {
      frame.quaternion.copy(camera.quaternion);
      frame.rotateY(-x * 0.13);
      frame.rotateX(-y * 0.2);
      arcs.rotation.z = 0.4 + x + entry * 3;
      const day = document.documentElement.dataset.theme === "light";
      carbon.color.setHex(day ? 0xbdb8ae : 0x18191f);
      lamp.color.setHex(day ? 0x935c2f : 0xf2c88c);
    },
    dispose() {
      frame.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      ticks.dispose();
      [brass, carbon, lamp].forEach((m) => m.dispose());
    },
  };
}
