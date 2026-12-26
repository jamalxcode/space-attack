// Particles, shockwaves, screen shake, flashes, starfield and backdrops.
import { W, H, TAU, g, rnd, pick, seeded, clamp } from './state.js';
import { fx as snd } from './audio.js';
import { sprite } from './sprites.js';
import { text } from './font.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX = 1400;
let parts = [], rings = [], pops = [], glows = [], balls = [];
export const view = { shake: 0, flash: 0, flashCol: '#fff', slow: 0, freeze: 0 };
export function reset() { parts = []; rings = []; pops = []; glows = []; balls = []; view.shake = view.flash = view.slow = view.freeze = 0; }

const glowCache = new Map();
export function glow(ctx, x, y, r, col, a = 1) {
  let c = glowCache.get(col);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col); gr.addColorStop(.35, col + '66'); gr.addColorStop(1, col + '00'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); glowCache.set(col, c); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= clamp(a, 0, 1); ctx.imageSmoothingEnabled = true;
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
  // billowing fireball
  for (let i = 0, n = Math.min(22, Math.round(7 * size)); i < n; i++) { const a = rnd(TAU), d = rnd(4, 15) * size;
    if (balls.length < 160) balls.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * d * 2.4, vy: Math.sin(a) * d * 2.4 - 12, r: rnd(7, 13) * Math.sqrt(size), life: rnd(.28, .5) + size * .07, max: .5 + size * .07, wait: i ? rnd(.09) : 0 }); }
  // the ship's own pixels fly apart
  if (spr) { const c = Math.cos(ang), s = Math.sin(ang), every = spr.px.length > 400 ? 2 : 1;
    for (let i = 0; i < spr.px.length; i += every) { const [px, py, col] = spr.px[i], ox = (px * c - py * s) * scale, oy = (px * s + py * c) * scale, k = rnd(3, 11);
      spark(x + ox, y + oy, ox * k + rnd(-40, 40), oy * k + rnd(-40, 40), rnd(.4, 1.1), col, scale, 1.6, 50); } }
  for (let i = 0, n = 26 * size; i < n; i++) { const a = rnd(TAU), v = rnd(40, 300) * Math.sqrt(size); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.2, .8), pick(HOT), pick([1, 2, 2, 3]), 3); }
  if (size >= 1.5) for (let i = 0; i < 9 * size; i++) { const a = rnd(TAU), v = rnd(180, 460); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.6, 1.3), pick(HOT), 3, 1.2, 140); }
}
function blob(c, x, y, r, col) { // chunky pixel disc
  c.fillStyle = col; x = Math.round(x / 2) * 2; y = Math.round(y / 2) * 2;
  for (let j = -r; j < r; j += 2) { const w = Math.round(Math.sqrt(Math.max(0, r * r - (j + 1) ** 2)) / 2) * 2; c.fillRect(x - w, y + j, w * 2, 2); }
}
export function firework(x, y) {
  const c = pick(['#ff5fd2', '#59e3ff', '#ffe14d', '#7cff6b', '#c77dff', '#ff7a3d']), n = 46, v = rnd(110, 190);
  snd.boom(1.2); shake(3); ring(x, y, 60, c, .5, 2); glows.push({ x, y, r: 70, life: .4, max: .4 });
  for (let i = 0; i < n; i++) { const a = i / n * TAU, k = i % 2 ? 1 : .55; spark(x, y, Math.cos(a) * v * k * 1.7, Math.sin(a) * v * k * 1.7, rnd(.8, 1.4), i % 3 ? c : '#ffffff', 2, 1.8, 60); }
}
export function update(dt) {
  for (const p of parts) { p.life -= dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  parts = parts.filter(p => p.life > 0);
  for (const b of balls) { if (b.wait > 0) { b.wait -= dt; continue; } b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  balls = balls.filter(b => b.life > 0);
  for (const a of [rings, pops, glows]) for (const p of a) p.life -= dt;
  rings = rings.filter(p => p.life > 0); pops = pops.filter(p => p.life > 0); glows = glows.filter(p => p.life > 0);
}
export function decay(dt) { view.shake *= Math.exp(-7 * dt); if (view.shake < .2) view.shake = 0; view.flash = Math.max(0, view.flash - dt * 2.2); }
export function draw(ctx) {
  for (const p of glows) glow(ctx, p.x, p.y, p.r * (1.2 - .4 * p.life / p.max), '#ff9a3d', p.life / p.max);
  for (const b of balls) { if (b.wait > 0) continue; const k = clamp(b.life / b.max, 0, 1), r = Math.ceil(b.r * (k > .75 ? (1 - k) * 2 + .5 : .35 + k * .87) / 2) * 2;
    ctx.globalAlpha = Math.min(1, k * 3); blob(ctx, b.x, b.y, r, k > .8 ? '#ffffff' : k > .6 ? '#ffe98a' : k > .42 ? '#ffa62b' : k > .25 ? '#e2412e' : '#4a2440');
    if (k > .25 && k < .8 && r > 4) blob(ctx, b.x - r * .15, b.y - r * .15, Math.round(r * .3) * 2, k > .6 ? '#ffffff' : k > .42 ? '#ffe98a' : '#ffa62b'); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  for (const r of rings) { const k = 1 - r.life / r.max; ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.col; ctx.lineWidth = r.w * (1 - k) + .5; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1 - (1 - k) ** 3), 0, TAU); ctx.stroke(); }
  ctx.restore();
  for (const p of pops) { ctx.globalAlpha = Math.min(1, p.life / p.max * 2); text(ctx, p.s, p.x, p.y - (1 - p.life / p.max) * 18, p.col, p.size, 'center'); }
  ctx.globalAlpha = 1;
}
export const lights = () => glows;

// ---------- background ----------
const stars = Array.from({ length: 130 }, () => ({ x: rnd(W), y: rnd(H), z: rnd(.2, 1), p: rnd(TAU), c: pick(['#ffffff', '#ffffff', '#9ad7ff', '#ffd6a5', '#ff9ecb', '#a5b4ff']) }));
let back, backId;
function backdrop(n) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = seeded(n * 13 + 5), hue = (n * 47 + 210) % 360;
  x.fillStyle = '#04030d'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) { const cx = r() * W, cy = r() * H, R = 120 + r() * 200, q = x.createRadialGradient(cx, cy, 0, cx, cy, R), h = hue + r() * 80 - 40;
    q.addColorStop(0, `hsla(${h},80%,32%,.22)`); q.addColorStop(1, `hsla(${h},80%,20%,0)`); x.fillStyle = q; x.fillRect(0, 0, W, H); }
  if (n % 2 === 0 || n > 9) { // a dithered pixel planet
    const R = 34 + Math.floor(r() * 52), cx = 50 + r() * (W - 100), cy = 330 + r() * 130, h = hue + 150;
    for (let j = -R; j < R; j += 2) for (let i = -R; i < R; i += 2) { if (i * i + j * j > R * R) continue;
      const l = clamp((-i - j) / R * .5 + .42 + Math.sin(j * .19 + Math.sin(i * .05) * 2) * .1 + ((i + j) / 2 & 1 ? .05 : -.05), 0, 1);
      x.fillStyle = `hsl(${h},${40 + l * 20}%,${5 + Math.floor(l * 5) * 5}%)`; x.fillRect(cx + i, cy + j, 2, 2); } }
  return c;
}
export function drawBack(ctx, n, t, warp = 0) {
  if (backId !== n) { back = backdrop(n); backId = n; }
  ctx.drawImage(back, 0, 0);
  for (const s of stars) { const y = (s.y + t * s.z * 16) % H; ctx.globalAlpha = s.z * (.55 + .45 * Math.sin(t * 2.4 + s.p)); ctx.fillStyle = s.c;
    ctx.fillRect(s.x, y, s.z > .75 ? 2 : 1, (s.z > .75 ? 2 : 1) + warp * s.z * 46); }
  ctx.globalAlpha = 1;
}
