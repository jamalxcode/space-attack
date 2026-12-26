import { W, H, PY, TAU, g, clamp, rnd, pick } from './state.js';
import { text } from './font.js';
import { sprite, draw as blit, put, slice, loadAll } from './art.js';
import * as P from './paths.js';
import * as FX from './fx.js';
import * as A from './audio.js';
import { stage as getStage, MODS, ufo } from './stages.js';

const cv = document.getElementById('screen'), ctx = cv.getContext('2d'), snd = A.fx, jingle = A.jingle, view = FX.view;
const Q = new URLSearchParams(location.search);
const START = clamp(parseInt(Q.get('stage')) || 1, 1, 999);
let paused = false, timers = [], banner = null, note = null, scale = 1, demo = [];
const POW = { spread: ['S', '#59e3ff', 'SPREAD SHOT'], rapid: ['R', '#ffe14d', 'RAPID FIRE'], shield: ['O', '#7cff6b', 'SHIELD'], slow: ['T', '#c77dff', 'SLOW TIME'], nova: ['N', '#ff5fd2', 'NOVA BOMB'] };

// ---------- storage ----------
let table = [];
try { table = JSON.parse(localStorage.getItem('sa.scores')) || []; } catch { /* storage blocked */ }
if (!Array.isArray(table) || !table.every(r => r && Number.isFinite(r.s))) table = [];
if (!table.length) table = [[20000, 6], [15000, 5], [10000, 4], [6000, 3], [3000, 2]].map(([s, st]) => ({ s, st }));
g.hi = table[0].s;
function record() {
  if (START > 1) return -1; // practice runs don't count
  const row = { s: g.score, st: g.stage, me: 1 }; table.push(row); table.sort((a, b) => b.s - a.s); table = table.slice(0, 5);
  try { localStorage.setItem('sa.scores', JSON.stringify(table.map(({ s, st }) => ({ s, st })))); } catch { /* storage blocked */ }
  return table.indexOf(row);
}

// ---------- API used by stages and bosses ----------
g.later = (t, f) => timers.push({ t, f });
g.shoot = (x, y, vx, vy) => { if (g.shots.length < 90 && g.player.alive) { g.shots.push({ x, y, vx, vy }); snd.enemyShot(); } };
g.beams = [];
g.beam = o => g.beams.push({ t: 0, y: 0, ...o });
g.announce = (s, col = '#ffe14d', hint) => { note = { s, col, hint, t: 2.6 }; };
g.addScore = (n, x, y) => {
  g.score += n; if (x !== undefined) FX.pop(x, y, n, n >= 500 ? '#ffe14d' : '#ffffff', n >= 1000 ? 2 : 1);
  if (g.score >= g.nextLife) { g.nextLife += g.nextLife < 60000 ? 40000 : 70000; g.lives++; jingle.life(); g.announce('EXTRA SHIP!', '#7cff6b'); }
  if (START === 1) g.hi = Math.max(g.hi, g.score);
};
g.dropPower = (x, y, type) => { const p = g.player; type ||= pick(['spread', 'rapid', 'shield', 'slow', 'nova'].filter(t => !(t === 'shield' && p.shield))); g.pickups.push({ x: clamp(x, 20, W - 20), y, type, t: 0 }); };
g.power = (type, secs = 11) => { const p = g.player; snd.power();
  if (type === 'shield') p.shield = true;
  else if (type === 'nova') { FX.flash(.8, '#ff5fd2'); FX.shake(14); snd.boom(3); FX.ring(p.x, p.y, 520, '#ff5fd2', 1, 12); FX.ring(p.x, p.y, 420, '#ffffff', .8, 6); g.shots.length = 0;
    const n = [...g.enemies].filter(e => e.delay <= 0).sort((a, b) => b.y - a.y).slice(0, 10); n.forEach((e, i) => g.later(.08 + i * .06, () => !e.dead && g.kill(e))); for (const t of g.targets) if (t.boss) for (let i = 0; i < 6 && !t.dead; i++) t.hit({ x: t.x, y: t.y }); }
  else p.pow[type] = Math.max(p.pow[type] || 0, secs); };
g.spawn = o => { const e = { type: 'drone', hp: 1, delay: 0, s: 0, ang: 0, alpha: 1, col: 4, row: 3, ft: rnd(.3, .9), pal: g.pal, x: 0, y: -40, state: 'enter', flash: 0, ...o }; if (e.type === 'warden') e.hp = 2; g.enemies.push(e); return e; };
g.kill = e => {
  if (e.dead) return; e.dead = true; const big = e.type === 'warden', diving = e.state !== 'form';
  if (e.state === 'beam') snd.beam(false);
  FX.explode(e.x, e.y, big ? 1.9 : e.mini ? .7 : 1.1, sprite(e.type, e.pal, 0), 2, e.ang);
  g.streak = g.streakT > 0 ? g.streak + 1 : 0; g.streakT = 1.1; snd.killNote(g.streak); g.hits++;
  let v = { drone: 50, moth: 80, warden: 150, mini: 40 }[e.type] * (diving ? 2 : 1); if (g.streak >= 4) v += Math.min(g.streak, 20) * 10; g.addScore(v, e.x, e.y);
  if (g.streak === 9) g.announce('10 HIT COMBO!', '#ff5fd2'); if (g.streak === 24) g.announce('UNSTOPPABLE!', '#ff5fd2');
  if (e.cargo) { g.rescue = { x: e.x, y: e.y - 28, a: 0 }; jingle.rescue(); g.announce('SHIP RESCUED!', '#59e3ff'); g.addScore(1000); }
  if (g.player.cap?.by === e) g.player.cap.back = true;
  for (const m of g.mods) m.on && m.d.kill?.(m, e);
  if (g.cfg.kind === 'normal' && !e.mini && Math.random() < .035 && g.pickups.length < 2) g.dropPower(e.x, e.y);
};
g.bossDown = (b, spr, size) => {
  if (b.dead) return; b.dead = true; b.required = false; view.slow = 1.6; FX.flash(1); g.shots.length = 0; g.beams.length = 0;
  for (let i = 0; i < 9; i++) g.later(i * .13, () => FX.explode(b.x + rnd(-65, 65), b.y + rnd(-38, 38), rnd(1.2, 2.4)));
  FX.explode(b.x, b.y, size, spr, 5); g.later(1.25, () => { FX.explode(b.x, b.y, size); FX.flash(1); for (let i = 0; i < 4; i++) FX.ring(b.x, b.y, 140 + i * 90, ['#fff', '#ffe14d', '#ff5fd2', '#59e3ff'][i], .8 + i * .2, 7); });
  g.addScore(b.worth, b.x, b.y); if (!g.targets.some(t => t.boss && !t.dead)) for (const e of [...g.enemies]) g.later(rnd(.1, .8), () => g.kill(e));
};

// ---------- flow ----------
const newPlayer = () => ({ x: W / 2, y: PY, alive: true, dual: false, inv: 0, cool: 0, pow: {}, shield: false, cap: null, dead: 0, bank: 0 });
function start() {
  A.init(); snd.start(); FX.reset(); Object.assign(g, { state: 'play', score: 0, lives: 3, nextLife: 20000, player: newPlayer(), streak: 0, streakT: 0, rescue: null });
  begin(START);
}
function begin(n) {
  const c = getStage(n);
  Object.assign(g, { stage: n, cfg: c, enemies: [], bullets: [], shots: [], targets: [], pickups: [], beams: [], st: 0, sprung: false, swarm: false, forceTractor: false, hits: 0, fired: 0, landed: 0,
    diveT: 2, pal: (n - 1) % 8, phase: 'intro', pt: 2.7, tractorT: rnd(8, 14), ufoT: n > 1 ? rnd(12, 26) : 1e9, total: 0 });
  g.player.dualFire = 0; timers = []; note = null;
  g.mods = c.mods.map(k => ({ k, d: MODS[k], on: false }));
  g.track = A.compose(n * 7, { heavy: c.kind === 'boss', mode: c.mode || (c.kind === 'boss' ? 'phryg' : undefined), bpm: c.bpm || (c.kind === 'boss' ? 144 + Math.min(n, 24) : undefined) });
  A.stop(.2); A.setIntensity(.55); c.kind === 'boss' ? jingle.boss() : jingle.stage(n);
  banner = { a: c.kind === 'bonus' ? 'BONUS STAGE' : 'STAGE ' + n, b: c.name, c: c.kind === 'normal' ? '' : c.surprise, t: 2.7, col: c.kind === 'boss' ? '#ff5577' : c.kind === 'bonus' ? '#ffe14d' : '#59e3ff' };
}
const SLOT = (type, row, a, b) => { const o = []; for (let i = a; i < b; i++) o.push({ type, row, col: i }); return o; };
function launch() {
  const n = g.stage, bonus = g.cfg.kind === 'bonus'; g.phase = 'fight'; A.play(g.track);
  if (bonus) for (const m of g.mods) m.on = true;
  if (g.cfg.kind === 'boss') { g.targets.push(...g.cfg.boss()); for (const t of g.targets) t.hp = t.max = Math.ceil(t.max); g.entered = true; g.dropPower(W / 2, 60, pick(['rapid', 'spread', 'shield'])); return; }
  const waves = [
    [...SLOT('moth', 1, 3, 7), ...SLOT('drone', 3, 3, 7)], [...SLOT('warden', 0, 3, 7), ...SLOT('moth', 2, 3, 7)],
    [...SLOT('moth', 1, 1, 3), ...SLOT('moth', 1, 7, 9), ...SLOT('moth', 2, 1, 3), ...SLOT('moth', 2, 7, 9)],
    [...SLOT('drone', 3, 1, 3), ...SLOT('drone', 3, 7, 9), ...SLOT('drone', 4, 3, 7)], [...SLOT('drone', 3, 0, 1), ...SLOT('drone', 3, 9, 10), ...SLOT('drone', 4, 0, 3), ...SLOT('drone', 4, 7, 10)]];
  const gapT = bonus ? 3.6 : Math.max(1.9, 2.9 - n * .05), spd = Math.min(420, 290 + n * 7);
  waves.forEach((w, i) => { const k = (n * 2 + i) % P.entryCount, both = i % 2 === 0;
    const mk = bonus ? P.flyby : P.entry, L = mk(k, false), R = mk(k, true);
    w.forEach((s, j) => { const right = both ? j % 2 : i % 4 === 1; g.spawn({ ...s, path: right ? R : L, spd, fly: bonus, delay: .2 + i * gapT + (both ? Math.floor(j / 2) * .15 : j * .115), hp: 1 }); }); });
  g.total = g.enemies.length; g.entered = false;
}
function clearStage() {
  g.phase = 'clear'; g.pt = 3.1; A.stop(.25); g.shots.length = 0; g.beams.length = 0; const c = g.cfg; let b = '', bonus = 0;
  if (c.kind === 'bonus') { const perfect = g.hits >= g.total; bonus = perfect ? 10000 : g.hits * 100; b = perfect ? 'PERFECT!  10000' : `${g.hits} OF ${g.total} HIT   ${bonus}`; perfect ? jingle.perfect() : jingle.clear(); }
  else { const acc = g.fired ? Math.min(100, Math.round(g.landed / g.fired * 100)) : 0; bonus = acc * 10; b = `ACCURACY ${acc}%   +${bonus}`; c.final ? jingle.perfect() : jingle.clear(); }
  g.addScore(bonus); banner = { a: c.final ? 'GALAXY SAVED' : c.kind === 'boss' ? 'BOSS DESTROYED' : c.kind === 'bonus' ? 'BONUS RESULT' : 'STAGE CLEAR', b, c: c.final ? 'BUT CHAOS NEVER SLEEPS...' : '', t: 3, col: '#7cff6b' };
  if (c.final || c.kind === 'bonus') for (let i = 0; i < 9; i++) g.later(i * .28, () => FX.firework(rnd(50, W - 50), rnd(60, 330)));
}
function gameOver() { snd.beam(false); g.state = 'over'; g.ot = 0; A.stop(.2); jingle.over(); g.rank = record(); }
function toTitle() { g.state = 'title'; g.tt = 0; FX.reset(); banner = note = null; demo = []; A.play(A.compose(4, { bpm: 118, mode: 'minor' })); A.setIntensity(.8); }

// ---------- player ----------
const key = { l: 0, r: 0, f: 0 }; const touch = { on: false, x: 0, dx: 0 }; let pad = {};
const guns = p => p.dual ? [p.x - 18, p.x + 18] : [p.x];
g.hurt = why => {
  const p = g.player; if (!p.alive || p.inv > 0 || p.cap || g.god || g.phase === 'clear') return false;
  if (p.shield) { p.shield = false; p.inv = 1.2; snd.clank(); FX.ring(p.x, p.y, 60, '#7cff6b', .5, 6); FX.shake(6); FX.pop(p.x, p.y - 26, 'SHIELD LOST', '#7cff6b'); return true; }
  if (p.dual) { p.dual = false; p.inv = 1.5; const s = Math.random() < .5 ? -18 : 18; FX.explode(p.x + s, p.y, 2, sprite('ship')); p.x -= s; return true; }
  p.alive = false; p.dead = 2.2; p.pow = {}; FX.explode(p.x, p.y, 3.2, sprite('ship')); FX.flash(.7, '#ff3b3b'); view.slow = .9; g.lives--; g.streakT = 0;
  g.later(.18, () => FX.explode(p.x - 14, p.y + 4, 1.4)); g.later(.33, () => FX.explode(p.x + 12, p.y - 8, 1.6)); return true;
};
function fire(p) {
  const rapid = p.pow.rapid > 0, live = new Set(g.bullets.filter(b => !b.dead).map(b => b.v)).size;
  if (p.cool > 0 || live >= (rapid ? 6 : 2)) return; p.cool = rapid ? .085 : .15; const v = {}; snd.laser(p.dual); g.fired++;
  for (const x of guns(p)) { for (const a of p.pow.spread > 0 ? [-130, 0, 130] : [0]) g.bullets.push({ x, y: p.y - 18, vx: a, vy: -730, v });
    for (let i = 0; i < 4; i++) FX.spark(x, p.y - 18, rnd(-70, 70), rnd(-150, -20), .16, '#bff6ff', 2); }
  p.kick = 3; for (const t of g.targets) t.fire?.();
}
function updatePlayer(dt) {
  const p = g.player; for (const k in p.pow) p.pow[k] = Math.max(0, p.pow[k] - dt); p.cool -= dt; p.inv = Math.max(0, p.inv - dt); p.kick = (p.kick || 0) * .8;
  if (!p.alive) { if ((p.dead -= dt) <= 0) { if (g.lives <= 0) return gameOver(); respawn(); } return; }
  if (p.cap) { const c = p.cap, e = c.by; c.t += dt; p.spin = (p.spin || 0) + dt * 13;
    if (c.back) { p.y += 260 * dt; if (p.y >= PY) { p.y = PY; p.cap = null; p.spin = 0; p.inv = 1.5; } return; }
    p.x += (e.x - p.x) * dt * 4; p.y += (e.y + 34 - p.y) * dt * 2.2;
    if (c.t > 1.5) { p.cap = null; p.spin = 0; e.cargo = true; e.bt = 99; g.lives--; jingle.captured(); g.announce('FIGHTER CAPTURED', '#ff5577', 'SHOOT THE BOSS TO GET IT BACK'); p.alive = false; p.dead = 1.3; p.y = PY; } return; }
  const m = p.dual ? 38 : 20; let v = clamp(key.r - key.l + (pad.x || 0), -1, 1) * 250; const x0 = p.x;
  p.x += v * dt; if (touch.dx) { p.x += touch.dx; touch.dx = 0; } p.x = clamp(p.x, m, W - m); p.bank += (clamp((p.x - x0) / dt / 250, -1, 1) - p.bank) * .2;
  if ((key.f || touch.on || pad.f) && g.phase !== 'clear') fire(p);
  if (Math.random() < .7) for (const x of guns(p)) FX.spark(x + rnd(-3, 3), p.y + 17, rnd(-12, 12), rnd(50, 120), .25, pick(['#ff7a2b', '#ffe14d', '#59e3ff']), 2);
  if (g.rescue) { const r = g.rescue; r.a += dt * 9; r.x += (p.x + 30 - r.x) * dt * 3; r.y += 190 * dt; if (r.y >= PY) { g.rescue = null; if (!p.dual) { p.dual = true; p.x = clamp(p.x + 18, 38, W - 38); p.inv = Math.max(p.inv, .8); snd.power(); FX.ring(p.x, p.y, 70, '#59e3ff', .6, 5); g.announce('DOUBLE SHOT!', '#59e3ff'); } else g.addScore(2000, p.x, p.y - 20); } }
}
function respawn() { const l = g.lives; g.player = { ...newPlayer(), inv: 2.6 }; if (g.swarm) g.player.pow.rapid = 60; g.lives = l; g.shots.length = 0; }

// ---------- enemies ----------
const slotPos = e => { const t = g.st, br = g.entered ? 1 + .07 * Math.sin(t * 1.5) : 1; return { x: W / 2 + (e.col - 4.5) * 36.5 * br + (g.entered ? 0 : Math.sin(t * 1.1) * 14), y: 98 + e.row * 32 * (g.entered ? 1 + .05 * Math.sin(t * 1.5) : 1) }; };
const face = (e, h, dt) => { const a = h - Math.PI / 2, d = Math.atan2(Math.sin(a - e.ang), Math.cos(a - e.ang)); e.ang += d * Math.min(1, dt * 14); };
function dive(e, escort) {
  e.state = 'dive'; e.s = 0; e.jump = 0; e.shots = 1 + Math.floor(Math.min(g.stage, 24) / 5) + (e.type === 'warden' ? 1 : 0); e.ft = rnd(.5, 1);
  e.spd = Math.min(430, 235 + g.stage * 8) * (e.mini ? 1.1 : 1); e.path = P.dive(e, g.player.x + (escort || 0), e.type === 'moth' ? 1 : e.type === 'drone' && g.stage > 3 ? pick([0, 2]) : 0); if (!escort) snd.dive();
}
function tractor(e) { e.state = 'approach'; e.s = 0; e.spd = 230; e.path = P.tractor(e, clamp(g.player.x, 60, W - 60)); snd.dive(); }
function updateEnemy(e, dt) {
  e.flash -= dt; if (e.safe > 0) e.safe -= dt;
  if (e.delay > 0) { e.delay -= dt; if (e.delay > 0) return; }
  if (e.state === 'launch') { dive(e); return; }
  if (e.state === 'enter' || e.state === 'dive' || e.state === 'approach') {
    e.s += e.spd * dt; const q = e.path.at(e.s); e.x = q.x + (e.jump || 0); e.y = q.y; face(e, q.h, dt);
    if (e.state === 'enter' && g.stage > 5 && !e.fly && !e.shotIn && e.y > 120 && Math.random() < dt * .25) { e.shotIn = true; aimed(e); }
    if (e.state === 'dive' && e.shots > 0 && e.y < 400 && (e.ft -= dt) < 0) { e.shots--; e.ft = rnd(.22, .45); aimed(e); }
    if (e.s >= e.path.len) {
      if (e.fly) { e.dead = true; return; }
      if (e.state === 'approach') { e.state = 'beam'; e.bt = 0; e.ang = 0; snd.beam(true); return; }
      if (e.kami) { e.dead = true; return; }
      if (e.state === 'dive') { e.y = -30; e.x = slotPos(e).x; } e.state = 'home'; e.jump = 0;
    }
  } else if (e.state === 'beam') {
    e.bt += dt; e.ang = 0; const p = g.player, open = e.bt > .6 && e.bt < 3.3;
    if (open && p.alive && !p.cap && p.inv <= 0 && !p.dual && !g.god && Math.abs(p.x - e.x) < 36) { p.cap = { by: e, t: 0 }; e.bt = 1; view.slow = .4; }
    if (e.bt > 3.9 && !p.cap) { snd.beam(false); if (e.cargo) e.state = 'home'; else dive(e); }
  } else if (e.state === 'home') {
    const q = slotPos(e), d = Math.hypot(q.x - e.x, q.y - e.y), v = Math.max(e.spd || 260, 240) * dt; if (d <= v + 1) { e.state = 'form'; e.x = q.x; e.y = q.y; } else { e.x += (q.x - e.x) / d * v; e.y += (q.y - e.y) / d * v; face(e, d > 40 ? Math.atan2(q.y - e.y, q.x - e.x) : Math.PI / 2, dt); }
  } else { const q = slotPos(e), k = Math.min(1, dt * 14); e.x += (q.x - e.x) * k; e.y += (q.y - e.y) * k; face(e, Math.PI / 2, dt); }
}
function aimed(e) { const v = Math.min(330, 185 + g.stage * 6), t = Math.max(.4, (PY - e.y) / v); if (e.y < PY - 60) g.shoot(e.x, e.y + 12, clamp((g.player.x - e.x) / t * .65, -100, 100), v); }
function director(dt) {
  const p = g.player, form = g.enemies.filter(e => e.state === 'form'), n = g.stage;
  if (!g.entered && !g.enemies.some(e => e.delay > 0 || e.state === 'enter')) g.entered = true;
  if (!g.sprung && g.mods.length && (g.entered || g.enemies.length <= 28 || g.cfg.kind === 'boss' && g.st > 7)) spring();
  if (!p.alive || p.cap || p.inv > 1.6 || !form.length) return;
  const out = g.enemies.filter(e => e.state === 'dive' || e.state === 'approach' || e.state === 'beam').length;
  if (!g.entered && !g.swarm && n < 6) return;
  g.tractorT -= dt; if (g.forceTractor) g.tractorT = 0;
  if (g.tractorT <= 0 && n > 1 && g.lives > 1 && !p.dual && !g.rescue && !g.enemies.some(e => e.cargo || e.state === 'approach' || e.state === 'beam')) { const b = form.filter(e => e.type === 'warden'); if (b.length) { tractor(pick(b)); g.forceTractor = false; g.tractorT = rnd(14, 24); return; } }
  if ((g.diveT -= dt) > 0) return;
  const few = g.enemies.length <= 6, cap = g.swarm ? 12 : Math.min(9, 2 + Math.floor(n / 3)) + (few ? 2 : 0); if (out >= cap) return;
  g.diveT = g.swarm ? .22 : (few ? .5 : 1) * Math.max(.45, 2.1 - n * .085) * rnd(.7, 1.3);
  const e = pick(form); dive(e); if (e.type === 'warden') form.filter(o => o.type === 'moth' && Math.abs(o.col - e.col) < 2).slice(0, 2).forEach((o, i) => dive(o, i ? 55 : -55));
  if (n > 7 && Math.random() < .35) aimed(pick(form));
}
function spring() {
  g.sprung = true; for (const m of g.mods) { m.on = true; m.d.init?.(m); m.d.go?.(m); }
  if (g.cfg.kind === 'boss') return; jingle.surprise(); FX.flash(.45, '#ffe14d'); FX.shake(8); g.announce(g.cfg.surprise, '#ffe14d', g.cfg.hint);
}

// ---------- step ----------
function step(dt) {
  g.t += dt; FX.decay(dt);
  if (view.freeze > 0) { view.freeze -= dt; return; }
  if (view.slow > 0) { view.slow -= dt; dt *= .35; }
  FX.update(dt); if (note && (note.t -= dt) <= 0) note = null; if (banner && (banner.t -= dt) <= 0) banner = null;
  for (const t of timers) t.t -= dt; const due = timers.filter(t => t.t <= 0); timers = timers.filter(t => t.t > 0); for (const d of due) d.f();
  if (g.state === 'title') { g.tt = (g.tt || 0) + dt; stepDemo(dt); return; }
  if (g.state === 'over') { g.ot += dt; return; }
  g.st += dt; g.streakT -= dt; const p = g.player; const world = p.pow.slow > 0 ? dt * .45 : dt;
  if (g.phase === 'intro' && (g.pt -= dt) <= 0) launch();
  if (g.phase === 'clear' && (g.pt -= dt) <= 0) { if (p.alive && !p.cap) return begin(g.stage + 1); }
  updatePlayer(dt); if (g.state !== 'play') return;
  if (g.phase === 'fight') { director(world); for (const m of g.mods) if (m.on) m.d.tick?.(m, world); if ((g.ufoT -= dt) < 0) { g.ufoT = 1e9; if (g.cfg.kind === 'normal') g.targets.push(ufo()); } }
  for (const e of g.enemies) if (!e.dead) updateEnemy(e, world);
  for (const t of g.targets) if (!t.dead) t.update(world);
  // bullets
  for (const b of g.bullets) { if (b.dead) continue; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < -10 || b.x < -10 || b.x > W + 10 || b.y > H + 10) { b.dead = true; continue; }
    for (const e of g.enemies) if (!e.dead && e.delay <= 0 && !(e.safe > 0) && Math.abs(e.x - b.x) < (e.mini ? 11 : 16) && Math.abs(e.y - b.y) < (e.mini ? 12 : 17)) { b.dead = true; land(b); hitEnemy(e, b); break; }
    if (!b.dead) for (const t of g.targets) if (!t.dead && t.hit(b)) { b.dead = true; land(b); break; } }
  const near = (x, y, r) => guns(p).some(gx => Math.abs(gx - x) < r + 8 && Math.abs(p.y - y) < r + 10);
  for (const b of g.shots) { b.x += b.vx * world; b.y += b.vy * world; if (b.y > H + 10 || b.y < -20 || b.x < -20 || b.x > W + 20) b.dead = true; else if (p.alive && near(b.x, b.y, 1) && g.hurt()) b.dead = true; }
  if (p.alive) { for (const e of g.enemies) if (!e.dead && e.delay <= 0 && near(e.x, e.y, 9) && g.hurt()) { if (!e.dead) g.kill(e); }
    for (const t of g.targets) if (!t.dead && guns(p).some(x => t.touch(x, p.y - 4)) && g.hurt() && !t.boss) t.hit({ x: t.x, y: t.y }); }
  for (const b of g.beams) { const was = b.t; b.t += world; if (b.follow) b.x = b.t < b.tele ? b.follow() : b.x + (b.follow() - b.x) * Math.min(1, world * 2); if (was < b.tele && b.t >= b.tele) { snd.zap(); FX.shake(6); } if (b.t >= b.tele + b.life) b.dead = true; else if (b.t > b.tele && guns(p).some(x => Math.abs(x - b.x) < b.w / 2 + 5)) g.hurt(); }
  for (const k of g.pickups) { k.t += dt; k.y += 95 * dt; if (k.y > H + 20) k.dead = true; else if (p.alive && !p.cap && guns(p).some(x => Math.abs(x - k.x) < 24) && Math.abs(k.y - p.y) < 24) { k.dead = true; g.power(k.type); FX.pop(p.x, p.y - 28, POW[k.type][2], POW[k.type][1]); FX.ring(p.x, p.y, 50, POW[k.type][1], .5, 5); } }
  for (const k of ['enemies', 'bullets', 'shots', 'targets', 'beams', 'pickups']) g[k] = g[k].filter(o => !o.dead);
  if (g.phase === 'fight') { const left = g.enemies.length; A.setIntensity(g.cfg.kind !== 'normal' ? 1 : left <= 10 ? 1 : g.entered ? .8 : .6);
    if (!left && !timers.length && !g.targets.some(t => t.required) && !g.targets.some(t => t.boss) && !(g.cfg.kind === 'normal' && !g.sprung) && p.alive && !p.cap && !g.rescue) clearStage(); }
}
const land = b => { if (!b.v.hit) { b.v.hit = true; g.landed++; } };
function hitEnemy(e, b) {
  if (e.shield) { e.shield = false; snd.clank(); FX.ring(e.x, e.y, 28, '#59e3ff', .3, 4); for (let i = 0; i < 10; i++) FX.spark(e.x, e.y, rnd(-160, 160), rnd(-160, 160), .4, '#59e3ff', 2); return; }
  if (--e.hp > 0) { e.flash = .08; e.pal = (e.pal + 3) % 8; snd.hit(); FX.spark(b.x, b.y, rnd(-60, 60), 80, .3, '#fff', 3); return; } g.kill(e);
}

// ---------- drawing ----------
const RATE = { drone: 24, moth: 11, warden: 7, mini: 14 }, frame = (type = 'moth', o = 0) => Math.floor(g.t * RATE[type] + o);
function drawEnemy(e) {
  if (e.delay > 0 || e.dead) return; ctx.globalAlpha = e.alpha;
  if (e.state === 'beam') drawBeam(e);
  if (e.state === 'dive' && !e.mini) FX.glow(ctx, e.x, e.y, 26, '#ff7a3d', .35);
  const bob = e.state === 'form' ? (1 - A.beat(g.t) % 1) * 2 : 0;
  blit(ctx, sprite(e.type, e.pal, frame(e.type, e.col * 1.7 + e.row), e.flash > 0), e.x, e.y - bob, 2, e.ang);
  if (e.cargo) blit(ctx, sprite('captive'), e.x - Math.sin(e.ang) * -30, e.y - Math.cos(e.ang) * 32, 2, e.ang);
  if (e.shield) { ctx.globalAlpha *= .75 + .25 * Math.sin(g.t * 6 + e.col); put(ctx, 'bubble_blue', e.x, e.y, 45, g.t + e.col); }
  ctx.globalAlpha = 1;
}
function drawBeam(e) {
  const k = clamp(e.bt / .6, 0, 1) * clamp((3.9 - (e.bt > 50 ? 3.9 : e.bt)) / .6, 0, 1), y0 = e.y + 18, h = (H - 20 - y0) * k; if (h < 2) return;
  const N = 40, half = v => (.16 + .8 * v) / 2; ctx.save(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, e.x, y0, 26, '#59e3ff', .9);
  for (let i = 0; i < N; i++) { const f = i / N, v = ((f + g.t * .7) % 1) * .97, w = (10 + 40 * f) * (.6 + .4 * k), u = half(v) * 1.02; ctx.globalAlpha = .75 + .25 * Math.sin(g.t * 30); slice(ctx, 'tractor', .5 - u, .5 + u, v, v + 1 / N * .97, e.x - w, y0 + h * f, w * 2, h / N + .5); } ctx.restore();
}
function drawPlayer(p) {
  if (g.rescue) blit(ctx, sprite('ship'), g.rescue.x, g.rescue.y, 2, g.rescue.a);
  if (!p.alive || p.inv > 0 && Math.floor(g.t * 14) % 2) return;
  for (const x of guns(p)) { FX.glow(ctx, x, p.y + 14, 20, '#ff7a2b', .6 + .3 * Math.sin(g.t * 40)); blit(ctx, sprite('ship', 0, 2 + Math.round(p.bank * 2)), x, p.y + (p.kick || 0), 2, p.cap ? p.spin : p.bank * .1); }
  if (p.shield) { FX.glow(ctx, p.x, p.y, 44, '#7cff6b', .35); put(ctx, 'bubble_green', p.x, p.y, (p.dual ? 92 : 62) + Math.sin(g.t * 7) * 2, g.t * .5); }
}
function hud() {
  text(ctx, '1UP', 10, 6, '#ff5577', 1); text(ctx, String(g.score).padStart(6, '0'), 10, 16, '#ffffff', 2);
  text(ctx, 'HIGH SCORE', W / 2, 6, '#ff5577', 1, 'center'); text(ctx, String(g.hi).padStart(6, '0'), W / 2, 16, '#ffe14d', 2, 'center');
  text(ctx, 'STAGE', W - 10, 6, '#ff5577', 1, 'right'); text(ctx, g.stage, W - 10, 16, '#59e3ff', 2, 'right');
  for (let i = 0; i < Math.min(g.lives - (g.player.alive ? 1 : 0), 6); i++) blit(ctx, sprite('ship'), 18 + i * 24, H - 14, 1);
  let x = W - 10; for (const [k, v] of Object.entries(g.player.pow)) if (v > 0) { x -= 58; ctx.fillStyle = '#ffffff22'; ctx.fillRect(x, H - 9, 50, 3); ctx.fillStyle = POW[k][1]; ctx.fillRect(x, H - 9, 50 * Math.min(1, v / 11), 3); text(ctx, k, x, H - 20, POW[k][1], 1); }
  const bs = g.targets.filter(t => t.boss); if (bs.length) { const hp = bs.reduce((a, b) => a + b.hp, 0), mx = bs.reduce((a, b) => a + b.max, 0); text(ctx, bs[0].name, W / 2, 38, '#ff5577', 1, 'center'); ctx.fillStyle = '#ffffff22'; ctx.fillRect(W / 2 - 100, 48, 200, 5); ctx.fillStyle = hp / mx < .5 ? '#ff3b5c' : '#ffb02e'; ctx.fillRect(W / 2 - 100, 48, 200 * Math.max(0, hp / mx), 5); }
  if (g.streakT > 0 && g.streak >= 4) text(ctx, `x${g.streak + 1}`, 10, 38, '#ff5fd2', 2);
}
function scene() {
  for (const m of g.mods) if (m.on) m.d.under?.(m, ctx);
  for (const b of g.beams) { const on = b.t > b.tele, k = on ? 1 - (b.t - b.tele) / b.life : 0; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!on) { ctx.globalAlpha = .25 + .3 * (Math.floor(b.t * 12) % 2); ctx.fillStyle = '#ff3b5c'; ctx.fillRect(b.x - b.w / 2, b.y, 2, H); ctx.fillRect(b.x + b.w / 2 - 2, b.y, 2, H); ctx.globalAlpha *= .3; ctx.fillRect(b.x - b.w / 2, b.y, b.w, H); }
    else { const w = b.w * Math.min(1, k * 4) * (1.7 + .15 * Math.sin(g.t * 60)); FX.glow(ctx, b.x, H, b.w * 1.6, '#ff3b5c', .9); put(ctx, 'laser', b.x, b.y + (H - b.y) / 2, w, Math.floor(g.t * 30) % 2 ? Math.PI : 0, false, H - b.y + 20); } ctx.restore(); }
  for (const t of g.targets) t.draw(ctx); for (const e of g.enemies) drawEnemy(e);
  for (const k of g.pickups) { const col = POW[k.type][1]; FX.glow(ctx, k.x, k.y, 30, col, .6 + .2 * Math.sin(k.t * 9)); put(ctx, 'pow_' + k.type, k.x, k.y, 36, Math.sin(k.t * 4) * .2); }
  drawPlayer(g.player);
  for (const b of g.bullets) { FX.glow(ctx, b.x, b.y, 17, '#59e3ff', .7); put(ctx, 'bolt_player', b.x, b.y, 9.5, Math.atan2(b.vy, b.vx) + Math.PI / 2); }
  for (const b of g.shots) { FX.glow(ctx, b.x, b.y, 17, '#ff3b5c', .75); put(ctx, 'bolt_enemy', b.x, b.y, 13 + Math.sin(g.t * 30) * 1.2, Math.atan2(b.vy, b.vx) - Math.PI / 2); }
  FX.draw(ctx); for (const m of g.mods) if (m.on) m.d.over?.(m, ctx);
}
function stepDemo(dt) {
  if (demo.length < 10 && Math.random() < dt * 1.6) { const i = Math.floor(rnd(P.entryCount)), m = Math.random() < .5, pal = Math.floor(rnd(8)), type = pick(['drone', 'moth', 'warden']); for (let k = 0; k < 5; k++) demo.push({ p: P.flyby(i, m), s: -k * 34, type, pal }); }
  for (const d of demo) { d.s += 190 * dt; if (d.s > 0 && d.p.at(d.s).y > 60 && Math.random() < dt * .05) { const q = d.p.at(d.s); d.dead = true; FX.explode(q.x, q.y, 1.1, sprite(d.type, d.pal)); } } demo = demo.filter(d => !d.dead && d.s < d.p.len);
}
function title() {
  ctx.globalAlpha = .5; for (const d of demo) if (d.s > 0) { const q = d.p.at(d.s); blit(ctx, sprite(d.type, d.pal, frame(d.type)), q.x, q.y, 2, q.h - Math.PI / 2); } FX.draw(ctx); ctx.globalAlpha = 1;
  const b = 1 + (1 - A.beat(g.t) % 1) * .012; FX.glow(ctx, W / 2, 130, 190, '#3a2aff', .35); put(ctx, 'logo_space', W / 2, 84, 400 * b); put(ctx, 'logo_attack', W / 2, 163, 400 * b); const sh = ctx.createLinearGradient(0, 210, 0, H); sh.addColorStop(0, 'rgba(4,3,13,0)'); sh.addColorStop(.3, 'rgba(4,3,13,.5)'); sh.addColorStop(1, 'rgba(4,3,13,.72)'); ctx.fillStyle = sh; ctx.fillRect(-30, 210, W + 60, H);
  text(ctx, '20 STAGES. 20 SURPRISES. THEN CHAOS.', W / 2, 231, '#ff8fe0', 1, 'center');
  if (Math.floor((g.tt || 0) / 7) % 2 === 0) { [['drone', '50', '100'], ['moth', '80', '160'], ['warden', '150', '300']].forEach(([t, a, d], i) => { const yy = 292 + i * 36; blit(ctx, sprite(t, 0, frame(t)), 132, yy, 2); text(ctx, a, 210, yy - 7, '#ffffff', 2, 'right'); text(ctx, d, 316, yy - 7, '#ffe14d', 2, 'right'); }); text(ctx, 'FORMATION', 214, 262, '#9ad7ff', 1, 'right'); text(ctx, 'DIVING', 316, 262, '#9ad7ff', 1, 'right'); }
  else scores(262);
  if (Math.floor(g.t * 1.8) % 3) text(ctx, 'PRESS SPACE OR TAP', W / 2, 424, '#ffe14d', 2, 'center'); if (START > 1) text(ctx, `PRACTICE: STAGE ${START}`, W / 2, 448, '#7cff6b', 1, 'center');
  text(ctx, 'ARROWS OR A/D  MOVE     SPACE  FIRE', W / 2, 474, '#9ad7ff', 1, 'center'); text(ctx, 'P  PAUSE     M  SOUND     TOUCH  DRAG TO FLY', W / 2, 490, '#9ad7ff', 1, 'center');
  text(ctx, 'SOUND ON FOR THE FULL EXPERIENCE', W / 2, 526, '#c9c0ff', 1, 'center');
}
function scores(y, hl = -1) { text(ctx, 'HIGH SCORES', W / 2, y, '#ff5577', 2, 'center'); table.forEach((r, i) => { const c = i === hl ? (Math.floor(g.t * 8) % 2 ? '#ffffff' : '#ffe14d') : ['#ffe14d', '#59e3ff', '#7cff6b', '#c77dff', '#ff9ecb'][i]; text(ctx, `${i + 1}`, 110, y + 28 + i * 22, c, 2); text(ctx, r.s, 246, y + 28 + i * 22, c, 2, 'right'); text(ctx, `STAGE ${r.st}`, 338, y + 32 + i * 22, c, 1, 'right'); }); }
function render() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = 1;
  const warp = g.state === 'play' && g.phase === 'clear' ? clamp((1.3 - g.pt) * 1.2, 0, 1.4) : g.state === 'play' && g.phase === 'intro' ? clamp(g.pt - 1.7, 0, 1) : 0;
  ctx.save(); if (view.shake) ctx.translate(rnd(-view.shake, view.shake), rnd(-view.shake, view.shake));
  FX.drawBack(ctx, g.state === 'title' ? 0 : g.stage, g.t, warp); if (g.state === 'title') title(); else scene(); ctx.restore();
  if (view.flash > 0) { ctx.globalAlpha = Math.min(.75, view.flash); ctx.fillStyle = view.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (g.state === 'title') return; if (g.player.pow.slow > 0) { ctx.fillStyle = '#7030ff18'; ctx.fillRect(0, 0, W, H); } hud();
  if (banner && g.state === 'play') { const k = clamp((3 - banner.t) * 5, 0, 1) * clamp(banner.t * 5, 0, 1); ctx.fillStyle = '#04030dbb'; ctx.fillRect(0, 288 - 52 * k, W, 104 * k); ctx.fillStyle = banner.col; ctx.fillRect(0, 288 - 52 * k, W, 2); ctx.fillRect(0, 286 + 52 * k, W, 2);
    if (k > .8) { text(ctx, banner.a, W / 2, banner.c ? 250 : 258, banner.col, 4, 'center'); text(ctx, banner.b, W / 2, banner.c ? 292 : 302, '#ffffff', 2, 'center'); if (banner.c) text(ctx, banner.c, W / 2, 318, '#ffe14d', 1, 'center'); } }
  else if (note && g.state === 'play') { const pulse = note.t > 2.35 ? 3 : 2; text(ctx, note.s, W / 2, 400 - pulse * 4, note.col, note.s.length > 24 ? Math.min(2, pulse) : pulse, 'center'); if (note.hint) text(ctx, note.hint, W / 2, 418, '#ffffff', 1, 'center'); }
  if (g.state === 'over') { ctx.fillStyle = `rgba(4,3,13,${Math.min(.78, g.ot)})`; ctx.fillRect(0, 0, W, H); text(ctx, 'GAME OVER', W / 2, 96, '#ff3b5c', 6, 'center'); text(ctx, `SCORE ${g.score}`, W / 2, 168, '#ffffff', 3, 'center'); text(ctx, `YOU REACHED STAGE ${g.stage}`, W / 2, 202, '#59e3ff', 1, 'center');
    if (g.rank === 0 && Math.floor(g.t * 5) % 2) text(ctx, 'NEW HIGH SCORE!', W / 2, 226, '#ffe14d', 2, 'center'); scores(268, g.rank); if (g.ot > 1.5 && Math.floor(g.t * 1.8) % 3) text(ctx, 'PRESS SPACE OR TAP', W / 2, 460, '#ffe14d', 2, 'center'); }
  if (paused) { ctx.fillStyle = '#04030dcc'; ctx.fillRect(0, 0, W, H); text(ctx, 'PAUSED', W / 2, 256, '#59e3ff', 6, 'center'); text(ctx, 'P TO RESUME', W / 2, 320, '#ffffff', 2, 'center'); }
}

// ---------- input ----------
function confirm() { A.init(); if (paused) return setPause(false); if (g.state === 'title') start(); else if (g.state === 'over' && g.ot > 1.2) toTitle(); }
function setPause(v) { if (v && g.state !== 'play') return; paused = v; A.suspend(v); document.getElementById('btnPause').textContent = v ? '\u25B6' : 'II'; }
function mute() { A.init(); document.getElementById('btnMute').classList.toggle('off', A.toggleMute()); }
document.getElementById('btnMute').classList.toggle('off', A.isMuted());
const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'f', KeyZ: 'f', ArrowUp: 'f' };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = map[e.code]; if (k) { key[k] = 1; e.preventDefault(); } if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); confirm(); } if (e.code === 'KeyP' || e.code === 'Escape') setPause(!paused); if (e.code === 'KeyM') mute(); });
addEventListener('keyup', e => { const k = map[e.code]; if (k) key[k] = 0; });
addEventListener('blur', () => { key.l = key.r = key.f = 0; touch.on = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
for (const [id, f] of [['btnMute', mute], ['btnPause', () => setPause(!paused)]]) { const b = document.getElementById(id); b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', () => { f(); b.blur(); }); }
addEventListener('pointerdown', e => { if (g.state !== 'play' || paused) return confirm(); touch.on = true; touch.id = e.pointerId; touch.x = e.clientX; A.init(); });
addEventListener('pointermove', e => { if (!touch.on || e.pointerId !== touch.id) return; touch.dx += (e.clientX - touch.x) * W / cv.clientWidth * 1.25; touch.x = e.clientX; });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.on = false; });
let padWas = false;
function pollPad() { const q = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!q) { pad = {}; return; } const x = q.axes[0] || 0, f = q.buttons[0]?.pressed || q.buttons[7]?.pressed; pad = { x: (Math.abs(x) > .2 ? x : 0) + (q.buttons[15]?.pressed ? 1 : 0) - (q.buttons[14]?.pressed ? 1 : 0), f }; if (f && !padWas && g.state !== 'play') confirm(); padWas = f; }

// ---------- loop ----------
function fit() { const s = Math.min(innerWidth / W, innerHeight / H), dpr = Math.min(devicePixelRatio || 1, 3); cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px'; scale = Math.max(1, Math.min(3, s * dpr)); cv.width = Math.round(W * scale); cv.height = Math.round(H * scale); }
addEventListener('resize', fit); fit(); g.player = newPlayer(); g.state = 'loading';
let last = performance.now(), acc = 0; const DT = 1 / 60;
function loop(now) { requestAnimationFrame(loop); acc += Math.min(.1, (now - last) / 1000); last = now; pollPad(); if (!paused && !g.hold) while (acc >= DT - 1e-4) { step(DT); acc -= DT; } else acc = 0; render(); }
function loading(f, msg) { ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.fillStyle = '#04030d'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#1b2350'; ctx.fillRect(124, 286, 200, 4); ctx.fillStyle = '#59e3ff'; ctx.fillRect(124, 286, 200 * f, 4); ctx.fillStyle = '#9ad7ff'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(msg || 'LOADING', W / 2, 274); }
loading(0); loadAll(loading).then(() => { toTitle(); last = performance.now(); requestAnimationFrame(loop); }, () => loading(0, 'COULD NOT LOAD THE GRAPHICS. PLEASE REFRESH.'));
if (Q.has('debug')) window.SA = { g, step, render, begin, start, key, A, view, getStage };
