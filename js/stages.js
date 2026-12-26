// 20 hand-made stages, each with its own surprise, then endless remixes.
import { W, H, TAU, g, rnd, pick, clamp, seeded } from './state.js';
import * as FX from './fx.js';
import { fx as snd, beat } from './audio.js';
import { sprite, draw as blit } from './sprites.js';
import { mothership, serpent, core } from './bosses.js';

// ---------- flying things ----------
function meteor(x, y, r, vx, vy) {
  const s = seeded(Math.floor(rnd(1e6))), pts = Array.from({ length: 9 }, (_, i) => [i / 9 * TAU, r * (.75 + s() * .35)]);
  const m = { x, y, r, hp: r > 22 ? 3 : r > 13 ? 2 : 1, a: 0, va: rnd(-2, 2), f: 0 };
  m.update = dt => { m.x += vx * dt; m.y += vy * dt; m.a += m.va * dt; m.f -= dt; if (m.y > H + 40) m.dead = true;
    if (Math.random() < .3) FX.spark(m.x + rnd(-r, r) / 2, m.y - r * .7, 0, -30, .5, '#ff7a2b', 2); };
  m.touch = (px, py) => Math.hypot(px - m.x, py - m.y) < r + 5;
  m.hit = p => { if (Math.hypot(p.x - m.x, p.y - m.y) > r + 5) return false; m.f = .06; if (--m.hp > 0) { snd.hit(); return true; }
    m.dead = true; FX.explode(m.x, m.y, r > 13 ? 1.4 : .8); g.addScore(r > 13 ? 120 : 60, m.x, m.y);
    if (r > 20) for (const d of [-1, 1]) g.targets.push(meteor(m.x + d * 8, m.y, r * .55, vx + d * 60, vy + 20)); return true; };
  m.draw = c => { c.save(); c.translate(m.x, m.y); c.rotate(m.a); c.beginPath(); pts.forEach(([a, q], i) => c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q)); c.closePath();
    c.fillStyle = m.f > 0 ? '#fff' : '#4a3548'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#d99a6c'; c.stroke(); c.fillStyle = '#2a1c30'; c.fillRect(-r * .3, -r * .2, r * .35, r * .35); c.fillRect(r * .15, r * .2, r * .25, r * .2); c.restore(); };
  return m;
}
export function ufo(power) {
  const d = Math.random() < .5 ? 1 : -1, m = { x: d > 0 ? -30 : W + 30, y: 56, t: 0 };
  m.update = dt => { m.t += dt; m.x += d * 105 * dt; m.y = 58 + Math.sin(m.t * 5) * 9; if (m.x < -50 || m.x > W + 50) m.dead = true; FX.spark(m.x - d * 14, m.y, -d * 40, rnd(-20, 20), .6, pick(['#ffe14d', '#ffffff', '#ff5fd2']), 2); };
  m.touch = () => false;
  m.hit = p => { if (Math.abs(p.x - m.x) > 20 || Math.abs(p.y - m.y) > 14) return false; m.dead = true; FX.explode(m.x, m.y, 1.6, sprite('ufo', 4)); g.addScore(1000, m.x, m.y); g.dropPower(m.x, m.y, power); return true; };
  m.draw = c => { FX.glow(c, m.x, m.y, 40, '#ffe14d', .6); blit(c, sprite('ufo', 4), m.x, m.y, 2); };
  return m;
}
function mine(x, y) {
  const m = { x, y, t: rnd(3), mine: true }, vx = rnd(-12, 12);
  m.update = dt => { m.t += dt; m.y += 46 * dt; m.x += vx * dt; if (m.y > H + 20) m.dead = true; };
  m.touch = (px, py) => Math.hypot(px - m.x, py - m.y) < 15;
  m.blow = () => { if (m.dead) return; m.dead = true; FX.explode(m.x, m.y, 1.7); FX.ring(m.x, m.y, 72, '#ff3b5c', .4, 6); g.addScore(80, m.x, m.y);
    g.later(.09, () => { for (const e of [...g.enemies]) if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) < 72) g.kill(e); for (const o of [...g.targets]) if (o.mine && !o.dead && Math.hypot(o.x - m.x, o.y - m.y) < 80) o.blow(); }); };
  m.hit = p => { if (Math.hypot(p.x - m.x, p.y - m.y) > 15) return false; m.blow(); return true; };
  m.draw = c => { const on = Math.sin(m.t * 9) > 0; if (on) FX.glow(c, m.x, m.y, 30, '#ff3b5c', .7); c.fillStyle = '#8b93b8'; c.fillRect(m.x - 7, m.y - 7, 14, 14); c.fillRect(m.x - 11, m.y - 2, 22, 4); c.fillRect(m.x - 2, m.y - 11, 4, 22); c.fillStyle = '#2b2f4a'; c.fillRect(m.x - 5, m.y - 5, 10, 10); c.fillStyle = on ? '#ff3b5c' : '#5a1022'; c.fillRect(m.x - 3, m.y - 3, 6, 6); };
  return m;
}
function mirrorShip() {
  const m = { x: W / 2, y: -30, hp: 10, max: 10, required: true, f: 0, t: 0, mirror: true };
  m.update = dt => { m.t += dt; m.f -= dt; m.y += (54 - m.y) * Math.min(1, dt * 2); m.x += (W - g.player.x - m.x) * Math.min(1, dt * 7); };
  m.touch = () => false;
  m.fire = () => { if (m.t > 1.2) g.shoot(m.x, m.y + 18, 0, 270); };
  m.hit = p => { if (Math.abs(p.x - m.x) > 17 || Math.abs(p.y - m.y) > 17) return false; m.f = .06; snd.hit(); if (--m.hp <= 0) { m.dead = true; FX.explode(m.x, m.y, 2.6, sprite('captive')); g.addScore(3000, m.x, m.y); g.dropPower(m.x, m.y); } return true; };
  m.draw = c => { FX.glow(c, m.x, m.y, 40, '#ff3b5c', .6); blit(c, sprite('captive', 0, 0, m.f > 0), m.x, m.y, 2, Math.PI); c.fillStyle = '#ff3b5c'; c.fillRect(m.x - 18, m.y - 24, 36 * m.hp / m.max, 3); };
  return m;
}

// ---------- surprises: `go` fires once when the fleet has arrived ----------
let dark;
export const MODS = {
  comet: { go() { g.targets.push(ufo('spread')); } },
  tractor: { go() { g.forceTractor = true; } },
  meteors: { init(m) { m.n = 0; m.t = 0; }, tick(m, dt) { if ((m.t -= dt) > 0 || m.n > 26) return; m.t = rnd(.35, .8); m.n++; const r = pick([10, 14, 18, 25]); g.targets.push(meteor(rnd(20, W - 20), -30, r, rnd(-40, 40), rnd(110, 200))); } },
  split: { kill(m, e) { if (e.mini) return; for (const d of [-1, 1]) g.spawn({ type: 'mini', x: e.x + d * 10, y: e.y, state: 'launch', kami: true, mini: true, safe: .25 }); } },
  dark: { init(m) { m.a = 0; m.bolt = 3; }, tick(m, dt) { m.a = Math.min(1, m.a + dt * .8); m.bolt -= dt; if (m.bolt < -.35) m.bolt = rnd(3, 6); if (m.bolt < 0 && m.bolt + dt >= 0) snd.boom(1.8); },
    over(m, c) {
      dark ??= Object.assign(document.createElement('canvas'), { width: W / 2, height: H / 2 }); const d = dark.getContext('2d'), p = g.player;
      d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H); d.fillStyle = `rgba(2,1,10,${(m.bolt < 0 ? .25 : .95) * m.a})`; d.fillRect(0, 0, W, H); d.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a = 1) => { const q = d.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, r / 2); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = q; d.fillRect((x - r) / 2, (y - r) / 2, r, r); };
      hole(p.x, p.y, 100); const q = d.createLinearGradient(0, p.y / 2, 0, 0); q.addColorStop(0, 'rgba(0,0,0,.95)'); q.addColorStop(1, 'rgba(0,0,0,.35)'); d.fillStyle = q; d.beginPath(); d.moveTo(p.x / 2 - 4, p.y / 2); d.lineTo(p.x / 2 - 44, 0); d.lineTo(p.x / 2 + 44, 0); d.lineTo(p.x / 2 + 4, p.y / 2); d.fill();
      for (const b of g.bullets) hole(b.x, b.y, 60, .8); for (const b of g.shots) hole(b.x, b.y, 34, .9); for (const l of FX.lights()) hole(l.x, l.y, l.r * 3, l.life / l.max); for (const t of g.targets) hole(t.x, t.y, 50, .7);
      c.drawImage(dark, 0, 0, W, H); c.fillStyle = '#ff3b5c'; for (const e of g.enemies) if (e.delay <= 0) { c.fillRect(e.x - 5, e.y - 2, 3, 2); c.fillRect(e.x + 2, e.y - 2, 3, 2); }
    } },
  ghost: { tick(m, dt) { m.t = (m.t || 0) + dt; for (const e of g.enemies) { const k = Math.sin(m.t * 1.3 + e.col * .5 + e.row); e.alpha = e.state === 'form' || e.state === 'dive' ? clamp(k * 1.6 + .55, .07, 1) : 1; } } },
  hole: { init(m) { m.x = W / 2; m.y = 345; m.t = 0; snd.zap(); }, tick(m, dt) { m.t += dt; m.x = W / 2 + Math.sin(m.t * .5) * 100;
      const pull = (b, k) => { const dx = m.x - b.x, dy = m.y - b.y, q = dx * dx + dy * dy, r = Math.sqrt(q) || 1; if (r < 15) { b.dead = true; FX.ring(m.x, m.y, 30, '#c77dff', .3, 2); return; } const a = k / (q + 2600) * dt; b.vx += dx / r * a; b.vy += dy / r * a; };
      for (const b of g.bullets) pull(b, 8e6); for (const b of g.shots) pull(b, 1.6e6);
      const a = rnd(TAU); FX.spark(m.x + Math.cos(a) * 75, m.y + Math.sin(a) * 75, -Math.cos(a) * 130 - Math.sin(a) * 120, -Math.sin(a) * 130 + Math.cos(a) * 120, .5, pick(['#c77dff', '#59e3ff', '#ff9a3d']), 2, .5); },
    under(m, c) { FX.glow(c, m.x, m.y, 85 * Math.min(1, m.t), '#7030ff', .8); c.save(); c.translate(m.x, m.y); c.rotate(m.t * 3); c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.strokeStyle = ['#c77dff', '#ff9a3d', '#59e3ff'][i]; c.beginPath(); c.ellipse(0, 0, 40 - i * 8, 20 - i * 4, i * 1.05, 0, 4.4); c.stroke(); } c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.restore(); } },
  shields: { init() { for (const e of g.enemies) { e.shield = true; FX.ring(e.x, e.y, 24, '#59e3ff', .5, 2); } snd.power(); } },
  mirror: { init() { g.targets.push(mirrorShip()); } },
  swarm: { init() { g.swarm = true; g.power('rapid', 60); } },
  teleport: { tick(m, dt) { if ((m.t = (m.t ?? 1) - dt) > 0) return; m.t = 1.5; const f = g.enemies.filter(e => e.state === 'form').sort(() => Math.random() - .5).slice(0, 8);
      for (let i = 0; i + 1 < f.length; i += 2) { const [a, b] = [f[i], f[i + 1]]; [a.col, b.col] = [b.col, a.col]; [a.row, b.row] = [b.row, a.row]; for (const e of [a, b]) FX.ring(e.x, e.y, 24, '#ff5fd2', .3, 2); }
      const d = g.enemies.filter(e => e.state === 'dive' && e.y > 120 && e.y < 380); for (const e of d) { FX.ring(e.x, e.y, 24, '#ff5fd2', .3, 2); e.jump = (e.jump || 0) + rnd(50, 90) * (e.x > W / 2 ? -1 : 1); } if (f.length || d.length) snd.blink(); } },
  mines: { init(m) { m.t = 0; }, tick(m, dt) { if ((m.t -= dt) > 0 || g.targets.filter(t => t.mine).length > 9) return; m.t = Math.max(.7, 1.5 - g.stage * .02); g.targets.push(mine(rnd(24, W - 24), -15)); } },
  lasers: { init(m) { m.t = .4; }, tick(m, dt) { if ((m.t -= dt) > 0) return; m.t = 3.4; const s = pick([[0, 2, 4], [1, 3], [0, 1, 4], [0, 3, 4], [1, 2]]); snd.warn(); for (const i of s) g.beam({ x: W / 5 * (i + .5), w: 56, tele: 1.25, life: .55 }); } },
  disco: { under(m, c) { const b = Math.floor(beat(g.t)); for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) { const k = (x * 3 + y * 5 + b * 7) % 11; if (k > 3) continue; c.globalAlpha = .13 + .1 * (1 - beat(g.t) % 1); c.fillStyle = ['#ff5fd2', '#59e3ff', '#ffe14d', '#7cff6b'][k]; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } c.globalAlpha = 1; } },
  fireworks: { kill(m, e) { FX.firework(e.x, e.y); g.later(.12, () => { for (const o of [...g.enemies]) if (!o.dead && o.delay <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 46) g.kill(o); }); } },
};

// name, surprise headline, mods, options
const S = [
  ['FIRST CONTACT', 'GOLDEN SAUCER!', ['comet'], { hint: 'SHOOT THE SAUCER FOR A POWER-UP' }],
  ['THE BEAM', 'TRACTOR BEAM!', ['tractor'], { hint: 'LOSE A SHIP. SHOOT THE BOSS. GET TWO.' }],
  ['FLYBY PARADE', 'BONUS STAGE', [], { kind: 'bonus', hint: 'THEY CANNOT SHOOT. HIT ALL 40!' }],
  ['METEOR MAYHEM', 'METEOR SHOWER!', ['meteors'], { hint: 'BIG ROCKS BREAK INTO SMALL ROCKS' }],
  ['MOTHERSHIP', 'IT IS HUGE', [], { kind: 'boss', boss: () => [mothership()] }],
  ['SPLITTERS', 'THEY MULTIPLY!', ['split'], { hint: 'EVERY KILL HATCHES TWO MORE' }],
  ['LIGHTS OUT', 'WHO CUT THE POWER?', ['dark'], { hint: 'WATCH FOR THE RED EYES' }],
  ['GHOST FLEET', 'THEY ARE FADING!', ['ghost'], { hint: 'YOU CAN HIT WHAT YOU CANNOT SEE' }],
  ['DISCO INVADERS', 'DANCE FLOOR BONUS', ['disco'], { kind: 'bonus', mode: 'major', bpm: 124 }],
  ['STAR SERPENT', 'IT SLITHERS', [], { kind: 'boss', boss: () => [serpent()] }],
  ['EVENT HORIZON', 'BLACK HOLE!', ['hole'], { hint: 'BEND YOUR SHOTS AROUND IT' }],
  ['SHIELD WALL', 'SHIELDS UP!', ['shields'], { hint: 'CRACK THE BUBBLE FIRST' }],
  ['EVIL TWIN', 'IS THAT... YOU?', ['mirror'], { hint: 'IT MOVES WHEN YOU MOVE' }],
  ['THE SWARM', 'EVERYBODY DIVE!', ['swarm'], { hint: 'RAPID FIRE UNLOCKED. GO WILD.' }],
  ['DOUBLE TROUBLE', 'TWO OF THEM', [], { kind: 'boss', boss: () => [mothership({ hp: 34, ox: -95, amp: 38, pal: 4, level: 10 }), mothership({ hp: 34, ox: 95, amp: 38, pal: 6, phase: 2, minions: false, level: 10 })] }],
  ['BLINK', 'TELEPORTERS!', ['teleport'], { hint: 'NOW YOU SEE THEM...' }],
  ['MINEFIELD', 'CHAIN REACTION!', ['mines'], { hint: 'MINES TAKE OUT ALIENS TOO' }],
  ['GRAND FINALE', 'FIREWORKS BONUS', ['fireworks'], { kind: 'bonus', mode: 'major', bpm: 150 }],
  ['LASER GRID', 'MIND THE BEAMS!', ['lasers'], { hint: 'STAND WHERE THE LINES ARE NOT' }],
  ['THE CORE', 'END OF THE LINE', [], { kind: 'boss', boss: () => [core()], final: true }],
];
const REMIX = ['meteors', 'split', 'dark', 'ghost', 'hole', 'shields', 'mirror', 'swarm', 'teleport', 'mines', 'lasers'];
const PAIRS = []; REMIX.forEach((a, i) => REMIX.slice(i + 1).forEach(b => PAIRS.push([a, b])));
{ const r = seeded(99); for (let i = PAIRS.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [PAIRS[i], PAIRS[j]] = [PAIRS[j], PAIRS[i]]; } }
const LABEL = { meteors: 'METEORS', split: 'SPLITTERS', dark: 'DARKNESS', ghost: 'GHOSTS', hole: 'BLACK HOLE', shields: 'SHIELDS', mirror: 'EVIL TWIN', swarm: 'SWARM', teleport: 'BLINKERS', mines: 'MINES', lasers: 'LASERS' };
export function stage(n) {
  const mk = ([name, surprise, mods, o]) => ({ name, surprise, mods, kind: 'normal', ...o });
  if (n <= S.length) return mk(S[n - 1]);
  const lap = Math.floor((n - 1) / 20), k = 1 + lap * .35;
  if (n % 5 === 0) return mk([['THE CORE RETURNS', 'REMATCH', 'COIL OF DOOM', 'TRIPLE THREAT'][n / 5 % 4], 'BIGGER. ANGRIER.', [['lasers'], ['meteors'], ['mines'], []][n / 5 % 4], { kind: 'boss', final: n % 20 === 0,
    boss: [() => [core({ hp: 60 * k, level: n })], () => [mothership({ hp: 45 * k, level: 15 })], () => [serpent({ hp: 34 * k, n: 20, level: 15 })], () => [-125, 0, 125].map((ox, i) => mothership({ hp: 22 * k, ox, amp: 18, pal: 3 + i, phase: i, minions: i === 1, level: 12 }))][n / 5 % 4] }]);
  if (n % 5 === 3) return mk(['BONUS REMIX', 'FREE POINTS', n % 2 ? ['disco'] : ['fireworks'], { kind: 'bonus', mode: 'major' }]);
  const p = PAIRS[(n - 21) % PAIRS.length];
  return mk(['CHAOS ' + (n - 20), LABEL[p[0]] + ' + ' + LABEL[p[1]], p, {}]);
}
