// Particles, shockwaves, screen shake, flashes, starfield and backdrops.
import { W, H, TAU, g, rnd, pick, clamp } from './state.js';
import { fx as snd } from './audio.js';
import { put, tinted, backdrop } from './art.js';
import { text } from './font.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX = 1400;
let parts = [], rings = [], pops = [], glows = [], booms = [], shards = [];
export const view = { shake: 0, flash: 0, flashCol: '#fff', slow: 0, freeze: 0 };
export function reset() { parts = []; rings = []; pops = []; glows = []; booms = []; shards = []; view.shake = view.flash = view.slow = view.freeze = 0; }

const glowCache = new Map();
function glowImg(col) {
  let c = glowCache.get(col);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = 64; const h = col.length === 4 ? '#' + [...col.slice(1)].map(x => x + x).join('') : col, q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.16, h); gr.addColorStop(.4, h + '55'); gr.addColorStop(1, h + '00'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); glowCache.set(col, c); }
  return c;
}
function haloImg(col) {
  let c = glowCache.get('h' + col);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col + 'cc'); gr.addColorStop(.35, col + '55'); gr.addColorStop(1, col + '00'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); glowCache.set('h' + col, c); }
  return c;
}
export function glow(ctx, x, y, r, col, a = 1) {
  const c = haloImg(col);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= clamp(a, 0, 1); 
  ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.restore();
}
export const shake = v => { view.shake = Math.min(calm ? 3 : 22, view.shake + v); };
export const flash = (v, c = '#ffffff') => { view.flash = Math.max(view.flash, calm ? v * .25 : v); view.flashCol = c; };
export function spark(x, y, vx, vy, life, col, size = 2, drag = 2.2, grav = 0) {
  if (parts.length < MAX) parts.push({ x, y, vx, vy, life, max: life, col, size, drag, grav });
}
export const ring = (x, y, r, col, life = .45, w = 3) => rings.push({ x, y, r, col, life, max: life, w });
export const pop = (x, y, s, col = '#ffffff', size = 1, life = .9) => pops.push({ x: clamp(x, 30, W - 30), y, s, col, size, life, max: life });
const HOT = ['#ffffff', '#fff3a6', '#ffc23d', '#ff7a2b', '#ff3b3b'];

/** size 1: small alien, 2: large, 3+: capital ship */
export function explode(x, y, size = 1, spr, scale = 2, ang = 0) {
  snd.boom(size); shake(2.5 * size * size); if (size >= 2) { flash(.12 * size); view.freeze = Math.max(view.freeze, .025 * size); }
  glows.push({ x, y, r: 48 * size, life: .28 + .1 * size, max: .28 + .1 * size });
  ring(x, y, 34 * size + 8, '#ffffff', .35); ring(x, y, 52 * size + 10, '#ff9a3d', .55, 5);
  if (size >= 2) ring(x, y, 95 * size, '#59e3ff', .8, 2);
  // volumetric fireball rendered in Blender, plus torn hull plates
  const life = .55 + .13 * size; booms.push({ x, y, w: 92 * size ** .77, v: Math.random() < .5 ? 0 : 1, a: rnd(TAU), life, max: life });
  if (spr) for (let i = 0, n = Math.round(4 + 5 * size); i < n; i++) { const a = rnd(TAU), v = rnd(50, 230) * Math.sqrt(size); if (shards.length < 130) shards.push({ x: x + Math.cos(a) * 6 * size, y: y + Math.sin(a) * 6 * size, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: rnd(TAU), va: rnd(-11, 11), k: Math.floor(rnd(6)), w: rnd(7, 13) * size ** .4, life: rnd(.6, 1.3), max: 1.3 }); }
  for (let i = 0, n = 26 * size; i < n; i++) { const a = rnd(TAU), v = rnd(40, 300) * Math.sqrt(size); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.2, .8), pick(HOT), pick([1, 2, 2, 3]), 3); }
  if (size >= 1.5) for (let i = 0; i < 9 * size; i++) { const a = rnd(TAU), v = rnd(180, 460); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.6, 1.3), pick(HOT), 3, 1.2, 140); }
}
export function firework(x, y) {
  const c = pick(['#ff5fd2', '#59e3ff', '#ffe14d', '#7cff6b', '#c77dff', '#ff7a3d']), n = 46, v = rnd(110, 190);
  snd.boom(1.2); shake(3); ring(x, y, 60, c, .5, 2); glows.push({ x, y, r: 70, life: .4, max: .4 });
  for (let i = 0; i < n; i++) { const a = i / n * TAU, k = i % 2 ? 1 : .55; spark(x, y, Math.cos(a) * v * k * 1.7, Math.sin(a) * v * k * 1.7, rnd(.8, 1.4), i % 3 ? c : '#ffffff', 2, 1.8, 60); }
}
export function update(dt) {
  for (const p of parts) { p.life -= dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  parts = parts.filter(p => p.life > 0);
  for (const s of shards) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt; s.a += s.va * dt; s.life -= dt; if (Math.random() < dt * 14) spark(s.x, s.y, 0, 0, .35, '#ff7a2b', 2); }
  shards = shards.filter(s => s.life > 0); for (const b of booms) b.life -= dt; booms = booms.filter(b => b.life > 0);
  for (const a of [rings, pops, glows]) for (const p of a) p.life -= dt;
  rings = rings.filter(p => p.life > 0); pops = pops.filter(p => p.life > 0); glows = glows.filter(p => p.life > 0);
}
export function decay(dt) { view.shake *= Math.exp(-7 * dt); if (view.shake < .2) view.shake = 0; view.flash = Math.max(0, view.flash - dt * 2.2); }
export function draw(ctx) {
  for (const p of glows) glow(ctx, p.x, p.y, p.r * (1.2 - .4 * p.life / p.max), '#ff9a3d', p.life / p.max);
  for (const s of shards) { ctx.globalAlpha = Math.min(1, s.life * 3); put(ctx, 'shard_' + s.k, s.x, s.y, s.w * 1.6, s.a); } ctx.globalAlpha = 1;
  for (const b of booms) put(ctx, `boom_${b.v}_${Math.min(19, Math.floor((1 - b.life / b.max) * 20))}`, b.x, b.y, b.w, b.a);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6); const r = p.size * 2.1; ctx.drawImage(glowImg(p.col), p.x - r, p.y - r, r * 2, r * 2); }
  for (const r of rings) { const k = 1 - r.life / r.max, w = r.r * (1 - (1 - k) ** 3) * 2.3; ctx.globalAlpha = Math.min(1, (1 - k) * (.45 + r.w * .09)); if (w > 1) ctx.drawImage(tinted('shock', r.col), r.x - w / 2, r.y - w / 2, w, w); }
  ctx.restore();
  for (const p of pops) { ctx.globalAlpha = Math.min(1, p.life / p.max * 2); text(ctx, p.s, p.x, p.y - (1 - p.life / p.max) * 18, p.col, p.size, 'center'); }
  ctx.globalAlpha = 1;
}
export const lights = () => glows;

// ---------- background ----------
const stars = Array.from({ length: 90 }, () => ({ x: rnd(W), y: rnd(H), z: rnd(.2, 1), p: rnd(TAU), c: pick(['#ffffff', '#ffffff', '#9ad7ff', '#ffd6a5', '#a5b4ff']) }));
export function drawBack(ctx, n, t, warp = 0) {
  const b = backdrop(n); if (b) { ctx.globalAlpha = 1; ctx.drawImage(b, 0, 0, W, H); ctx.fillStyle = 'rgba(4,3,13,.26)'; ctx.fillRect(0, 0, W, H); } else { ctx.fillStyle = '#04030d'; ctx.fillRect(0, 0, W, H); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const s of stars) { const y = (s.y + t * s.z * 16) % H, r = .8 + s.z * 1.7; ctx.globalAlpha = s.z * (.5 + .4 * Math.sin(t * 2.4 + s.p)); ctx.drawImage(glowImg(s.c), s.x - r, y - r, r * 2, r * 2 + warp * s.z * 60); }
  ctx.restore();
}
