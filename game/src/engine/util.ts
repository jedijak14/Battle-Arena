// Small math / colour helpers shared by the whole engine.
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const rndi = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export const sign = (v: number) => (v < 0 ? -1 : 1);
/** Angle convention for rigs: 0 = straight down, +PI/2 = forward (facing dir), PI = up. */
export const dir = (a: number) => ({ x: Math.sin(a), y: Math.cos(a) });
export const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
export const easeIn = (t: number) => t * t;
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** Two-bone IK. Returns [upperAngle, elbowRelative] using the rig angle convention. */
export function ik(sx: number, sy: number, tx: number, ty: number, l1: number, l2: number, bend = 1): [number, number] {
  const dx = tx - sx, dy = ty - sy;
  const d = clamp(Math.hypot(dx, dy), 0.5, l1 + l2 - 0.5);
  const base = Math.atan2(dx, dy);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const upper = base - bend * A;
  const ex = sx + Math.sin(upper) * l1, ey = sy + Math.cos(upper) * l1;
  const lower = Math.atan2(tx - ex, ty - ey);
  return [upper, lower - upper];
}

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
/** amt in -1..1; positive lightens, negative darkens */
export function shade(hex: string, amt: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(clamp(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt), 0, 255));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function mixHex(a: string, b: string, t: number) {
  const [r1, g1, b1] = hexToRgb(a), [r2, g2, b2] = hexToRgb(b);
  return `rgb(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))})`;
}
