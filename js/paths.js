import { W, H, clamp } from './state.js';
// Catmull-Rom spline through points, sampled by arc length.
export function path(pts) {
  const out = [], n = pts.length, P = i => pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    for (let k = 0; k < 14; k++) { const t = k / 14, q = j => .5 * (2 * b[j] + (c[j] - a[j]) * t +
      (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([q(0), q(1), 0]); } }
  out.push([...pts[n - 1], 0]);
  let L = 0;
  for (let i = 1; i < out.length; i++) out[i][2] = L += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
  return { len: L, at(s) {
    let lo = 0, hi = out.length - 1; s = clamp(s, 0, L);
    while (hi - lo > 1) { const m = lo + hi >> 1; out[m][2] <= s ? lo = m : hi = m; }
    const a = out[lo], b = out[hi], f = (s - a[2]) / (b[2] - a[2] || 1);
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, h: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  } };
}
const E = [
  [[190, -30], [190, 80], [90, 220], [60, 320], [130, 380], [200, 320], [170, 230]],
  [[-30, 440], [80, 420], [190, 350], [200, 260], [130, 220], [70, 280], [110, 350], [200, 310]],
  [[330, -30], [300, 100], [120, 180], [100, 280], [240, 330], [330, 270], [240, 200]],
  [[-30, 120], [120, 160], [300, 300], [370, 230], [300, 160], [150, 300], [80, 230], [150, 170]],
  [[224, -30], [224, 200], [340, 300], [224, 400], [110, 300], [200, 220], [224, 290]],
  [[40, -30], [60, 120], [380, 180], [70, 260], [380, 330], [224, 370], [224, 260]],
];
const mir = (p, m) => p.map(([x, y]) => [m ? W - x : x, y]);
export const entryCount = E.length;
export const entry = (i, m) => path(mir(E[i % E.length], m));
export const flyby = (i, m) => path(mir([...E[i % E.length], [300, 140], [W + 50, 90]], m));
export function dive(e, px, variant) {
  const { x, y } = e, d = x < W / 2 ? -1 : 1, c = v => clamp(v, 22, W - 22);
  const top = [[x, y], [x + d * 22, y - 28], [x + d * 52, y + 2], [x + d * 42, y + 65]];
  if (variant === 1) return path([...top, [c(px + 130), 290], [c(px - 90), 360], [c(px + 60), 430], [c(px - 20), 510], [c(px - 40), H + 40]]);
  if (variant === 2) return path([...top, [c(px - d * 60), 330], [c(px + d * 40), 420], [c(px + d * 90), 350], [c(px + d * 20), 330], [c(px), 460], [c(px), H + 40]]);
  return path([...top, [c(px - d * 130), 310], [c(px + d * 30), 430], [c(px - d * 15), 520], [c(px - d * 60), H + 40]]);
}
export const tractor = (e, tx) => path([[e.x, e.y], [e.x + 25, e.y - 25], [e.x + 50, e.y + 20], [(e.x + tx) / 2, 230], [tx, 330]]);
