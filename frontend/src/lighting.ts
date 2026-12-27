import * as T from "three";

// The casting point and its target travel at different speeds across the plates.
export function installLighting(scene: T.Scene) {
  const key = new T.DirectionalLight(0xffecd2, 1.55),
    rim = new T.DirectionalLight(0xffc58a, 2.6),
    fill = new T.HemisphereLight(0xd6e6ff, 0x40343a, 1.05),
    spot = new T.SpotLight(0xffdeb2, 76, 14, 0.48, 0.86, 2);
  rim.position.set(1, 2, -4);
  scene.add(key, rim, fill, spot, spot.target);
  const current = new T.Vector2();
  let level = 0;
  return (
    pointer: T.Vector2,
    damping: number,
    active: number,
    progress: number,
    sweep: number,
  ) => {
    current.lerp(pointer, damping);
    const { x, y } = current;
    const aim = active < 0 ? 0 : 1 - active;
    level += (aim - level) * damping;
    const day = document.documentElement.dataset.theme === "light";
    fill.intensity = day ? 1.75 : 0.88;
    rim.intensity = (day ? 1.55 : 2.5) + progress;
    key.position.set(-3 + x * 4, 6, 2 - y * 3);
    spot.position.set(-1.8 + 4 * x + 5 * sweep, 4.5 + y, 3 - 2 * y);
    spot.target.position.set(x * 2.2, level * 0.8, -y * 1.7);
    spot.intensity = (day ? 45 : 69) + progress * 20;
    return (
      current.distanceToSquared(pointer) > 0.00001 ||
      Math.abs(aim - level) > 0.002
    );
  };
}
