// Loads the Blender renders and draws them. Images are made by the scripts in art/.
import { ATLAS, SHEETS, VERSION } from './atlas.js';
const sheets = [], bgs = [];
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src + '?v=' + VERSION; });
/** Backdrop 0 is the title; 1-20 are the stages, then they repeat. */
const bgId = n => n < 1 ? 0 : (n - 1) % 20 + 1;
let lastBg;
export function backdrop(n) {
  const want = k => { if (!bgs[k]) { bgs[k] = { img: null }; load(`assets/bg_${String(k).padStart(2, '0')}.webp`).then(i => { bgs[k].img = i; }, () => { bgs[k] = null; }); } return bgs[k]; };
  const b = want(bgId(n)); want(bgId(n + 1)); if (b?.img) lastBg = b.img; return lastBg;
}
export async function loadAll(progress) {
  let n = 0; const total = SHEETS.length + 1, one = p => p.then(i => { progress(++n / total); return i; });
  await Promise.all([...SHEETS.map((s, i) => one(load(`assets/${s}.webp`)).then(img => { sheets[i] = img; })), one(load('assets/bg_00.webp')).then(i => { bgs[0] = { img: i }; })]);
  backdrop(1);
  // touch every sheet once so the first explosion doesn't wait for an upload
  const c = document.createElement('canvas'); c.width = c.height = 8; const q = c.getContext('2d'); for (const s of sheets) q.drawImage(s, 0, 0, 8, 8);
}
// recoloured copies: solid white for hit flashes, multiplied tints for rings and lettering
const cache = new Map();
export function tinted(name, col, solid = false, w, h) {
  const key = `${name}|${col}|${solid}|${w || ''}`; let c = cache.get(key); if (c) return c;
  const [s, x, y, sw, sh] = ATLAS[name]; w ||= sw; h ||= sh; c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high';
  q.drawImage(sheets[s], x, y, sw, sh, 0, 0, w, h); q.globalCompositeOperation = solid ? 'source-atop' : 'multiply'; q.fillStyle = col; q.fillRect(0, 0, w, h);
  if (!solid) { q.globalCompositeOperation = 'destination-in'; q.drawImage(sheets[s], x, y, sw, sh, 0, 0, w, h); }
  cache.set(key, c); return c;
}
/** Draw a render centred at x,y, `w` game pixels wide. */
export function put(ctx, name, x, y, w, ang = 0, flash = false, h) {
  const a = ATLAS[name]; if (!a) return; const [s, sx, sy, sw, sh] = a; h ??= w * sh / sw; const im = flash ? tinted(name, '#ffffffcc', true) : sheets[s], ox = flash ? 0 : sx, oy = flash ? 0 : sy;
  if (Math.abs(ang) < .01) { ctx.drawImage(im, ox, oy, sw, sh, x - w / 2, y - h / 2, w, h); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.drawImage(im, ox, oy, sw, sh, -w / 2, -h / 2, w, h); ctx.restore();
}
/** Draw one horizontal slice of a render (used to roll the tractor beam). */
export function slice(ctx, name, u0, u1, v0, v1, x, y, w, h) { const [s, sx, sy, sw, sh] = ATLAS[name]; ctx.drawImage(sheets[s], sx + u0 * sw, sy + v0 * sh, (u1 - u0) * sw, (v1 - v0) * sh, x, y, w, h); }
// name: [frames, width at scale 1]
const INFO = { drone: [4, 19.5], moth: [4, 19.5], warden: [4, 19.5], mini: [2, 13], ufo: [3, 27], ship: [5, 22], captive: [1, 22], mother: [2, 36] };
export function sprite(name, pal = 0, frame = name === 'ship' ? 2 : 0, flash = false) { const [n, w] = INFO[name]; return { n: `${name}_${pal}_${((frame % n) + n) % n}`, w, flash }; }
export const draw = (ctx, s, x, y, scale = 2, ang = 0) => put(ctx, s.n, x, y, s.w * scale, ang, s.flash);
