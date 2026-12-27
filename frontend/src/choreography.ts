const clamp = (v: number) => Math.max(0, Math.min(1, v));
function ramp(p: number, a: number, b: number) {
  const t = clamp((p - a) / (b - a));
  return t * t * (3 - 2 * t);
}
// Read only native travel available while the hero is visible.
export function travel(top: number, height: number, total: number) {
  const span = Math.min(total, Math.max(1, height * 0.84));
  return span > 0 ? clamp(top / span) : 0;
}
export function sequence(p: number) {
  const open = ramp(p, 0.2, 0.54),
    settle = ramp(p, 0.7, 0.97);
  const reveal = open * (1 - settle);
  return {
    reveal,
    settle,
    gap: 0.62 + 0.52 * reveal + 0.08 * settle,
    yaw: 0.24 * open - 0.32 * settle,
    zoom: 1 - 0.13 * reveal - 0.08 * settle,
  };
}
