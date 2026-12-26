// Big ships. Every target exposes update/draw/hit/touch and dies through g.bossDown.
import { W, H, TAU, g, rnd, clamp } from './state.js';
import { sprite, draw as blit } from './sprites.js';
import * as FX from './fx.js';
import { fx as snd } from './audio.js';

const aim = (x, y, sp, off = 0) => { const a = Math.atan2(g.player.y - y, g.player.x - x) + off; g.shoot(x, y, Math.cos(a) * sp, Math.sin(a) * sp); };
const fan = (x, y, n, spread, sp) => { for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i / (n - 1) - .5) * spread; g.shoot(x, y, Math.cos(a) * sp, Math.sin(a) * sp); } };
const quiet = () => !g.player.alive || g.player.inv > 1.5;

export function mothership({ hp = 45, pal = 3, ox = 0, amp = 120, phase = 0, minions = true, level = 5 } = {}) {
  const b = { boss: true, required: true, name: 'MOTHERSHIP', x: W / 2 + ox, y: -80, hp, max: hp, flash: 0, t: 0, at: 2.5, k: phase, worth: 5000, rage: false };
  b.update = dt => {
    b.t += dt; b.flash -= dt;
    const sp = b.rage ? 1.5 : 1; b.ph = (b.ph || 0) + dt * sp;
    b.x = W / 2 + ox + Math.sin(b.ph * .8 + phase * 2) * amp; b.y += (120 + Math.sin(b.ph * 1.3) * 26 - b.y) * Math.min(1, dt * 1.6);
    if (!b.rage && b.hp < b.max / 2) { b.rage = true; FX.explode(b.x + 40, b.y, 1.5); g.announce('IT IS ANGRY NOW', '#ff5577'); g.dropPower(b.x, b.y); }
    if ((b.at -= dt) < 0 && !quiet()) {
      const m = b.k++ % 4, v = 165 + level * 4;
      if (m === 0) fan(b.x, b.y + 45, b.rage ? 9 : 6, 1.7, v);
      else if (m === 1) { b.burst = 5; b.bt = 0; }
      else if (m === 2 && minions) for (let i = 0; i < (b.rage ? 4 : 3); i++) g.spawn({ type: 'drone', x: b.x + (i - 1) * 30, y: b.y + 30, state: 'launch', delay: i * .25, kami: true });
      else g.beam({ follow: () => b.x, w: 46, tele: 1, life: 1.1, y: b.y + 30 });
      b.at = b.rage ? 1.5 : 2.2;
    }
    if (b.burst > 0 && (b.bt -= dt) < 0) { b.burst--; b.bt = .13; aim(b.x - 48, b.y + 40, v2()); aim(b.x + 48, b.y + 40, v2()); }
  };
  const v2 = () => 205 + level * 4;
  b.touch = (x, y) => Math.abs(x - b.x) < 74 && Math.abs(y - b.y) < 44;
  b.hit = p => { if (!b.touch(p.x, p.y)) return false; b.hp -= 1; b.flash = .06; snd.hit(); FX.spark(p.x, p.y, rnd(-90, 90), rnd(40, 160), .3, '#ffffff', 3); if (b.hp <= 0) g.bossDown(b, sprite('mother', pal), 5); return true; };
  b.draw = c => { FX.glow(c, b.x, b.y, 130, b.rage ? '#ff3b5c' : '#7030ff', .4 + .15 * Math.sin(b.t * 6)); blit(c, sprite('mother', pal, 0, b.flash > 0), b.x, b.y, 5);
    if (b.rage && Math.random() < .4) FX.spark(b.x + rnd(-60, 60), b.y + rnd(-20, 20), rnd(-20, 20), -50, .7, '#ff7a2b', 3); };
  return b;
}

export function serpent({ hp = 26, n = 14, level = 10 } = {}) {
  const b = { boss: true, required: true, name: 'STAR SERPENT', x: -40, y: 80, hp, max: hp, t: 0, trail: [], flash: 0, at: 2, worth: 8000, segs: [] };
  for (let i = 0; i < n; i++) b.segs.push({ hp: 2, x: -60, y: 80, f: 0 });
  b.update = dt => {
    b.flash -= dt; b.t += dt * (1 + (n - b.segs.length) * .035 + (b.hp < b.max / 2 ? .25 : 0));
    const lunge = Math.max(0, Math.sin(b.t * .37)) ** 6 * 130;
    const tx = W / 2 + Math.sin(b.t * .9) * 185, ty = 170 + Math.sin(b.t * 1.73) * 85 + lunge, k = Math.min(1, dt * 5);
    b.ang = Math.atan2(ty - b.y, tx - b.x); b.x += (tx - b.x) * k; b.y += (ty - b.y) * k;
    b.trail.unshift([b.x, b.y]); b.trail.length = Math.min(b.trail.length, 8 * (n + 2));
    b.segs.forEach((s, i) => { const q = b.trail[Math.min(b.trail.length - 1, (i + 1) * 7)]; s.x = q[0]; s.y = q[1]; s.f -= dt; });
    if ((b.at -= dt) < 0 && !quiet()) { b.at = b.hp < b.max / 2 ? .75 : 1.1; aim(b.x, b.y, 190 + level * 3); if (b.hp < b.max / 2) { aim(b.x, b.y, 190, .25); aim(b.x, b.y, 190, -.25); }
      const s = b.segs[Math.floor(rnd(b.segs.length))]; if (s) g.shoot(s.x, s.y, 0, 180); }
  };
  b.touch = (x, y) => Math.hypot(x - b.x, y - b.y) < 24 || b.segs.some(s => Math.hypot(x - s.x, y - s.y) < 16);
  b.hit = p => {
    if (Math.hypot(p.x - b.x, p.y - b.y) < 27) { b.hp--; b.flash = .06; snd.hit(); if (b.hp <= 0) { b.segs.forEach((s, i) => g.later(i * .09, () => FX.explode(s.x, s.y, 1.3))); g.bossDown(b, null, 4); } return true; }
    const i = b.segs.findIndex(s => Math.hypot(p.x - s.x, p.y - s.y) < 17); if (i < 0) return false;
    const s = b.segs[i]; s.hp--; b.hp = Math.max(1, b.hp - .35); s.f = .06; snd.clank(); if (s.hp <= 0) { b.segs.splice(i, 1); FX.explode(s.x, s.y, 1.2); g.addScore(200, s.x, s.y); if (b.segs.length % 5 === 0) g.dropPower(s.x, s.y); } return true;
  };
  b.draw = c => {
    for (let i = b.segs.length - 1; i >= 0; i--) { const s = b.segs[i], r = 15 - i * .35; FX.glow(c, s.x, s.y, r * 2, '#35e58c', .35);
      c.fillStyle = s.f > 0 ? '#fff' : i % 2 ? '#1e8a5a' : '#35e58c'; disc(c, s.x, s.y, r); c.fillStyle = '#ffe14d'; disc(c, s.x, s.y, 4 + Math.sin(b.t * 8 - i) * 2); }
    FX.glow(c, b.x, b.y, 56, '#7cff6b', .5); c.fillStyle = b.flash > 0 ? '#fff' : '#7cff6b'; disc(c, b.x, b.y, 24); c.fillStyle = '#0b3d25'; disc(c, b.x, b.y, 17);
    c.fillStyle = '#ff3b5c'; const a = Math.atan2(g.player.y - b.y, g.player.x - b.x); for (const d of [-.6, .6]) disc(c, b.x + Math.cos(a + d) * 13, b.y + Math.sin(a + d) * 13, 6);
  };
  return b;
}
function disc(c, x, y, r) { // chunky pixel circle
  r = Math.max(1, r); for (let j = -r; j < r; j += 2) { const w = Math.sqrt(Math.max(0, r * r - (j + 1) ** 2)); c.fillRect(Math.round((x - w) / 2) * 2, Math.round((y + j) / 2) * 2, Math.round(w) * 2, 2); }
}

export function core({ hp = 60, level = 20 } = {}) {
  const b = { boss: true, required: true, name: 'THE CORE', x: W / 2, y: -70, hp, max: hp, t: 0, flash: 0, at: 2.5, spin: 0, worth: 20000, phase: 1, tur: [] };
  for (let i = 0; i < 6; i++) b.tur.push({ hp: 6, a: i / 6 * TAU, f: 0, x: 0, y: -99 });
  b.update = dt => {
    b.t += dt; b.flash -= dt; b.spin += dt * (b.phase === 3 ? 1.5 : .8);
    b.y += (165 - b.y) * Math.min(1, dt); b.x = W / 2 + (b.phase > 1 ? Math.sin(b.t * .7) * 90 : 0) * Math.min(1, b.t / 9);
    for (const u of b.tur) { u.f -= dt; u.x = b.x + Math.cos(u.a + b.spin) * 88; u.y = b.y + Math.sin(u.a + b.spin) * 76; }
    if (b.phase === 1 && !b.tur.length) { b.phase = 2; g.announce('CORE EXPOSED', '#ffe14d'); FX.explode(b.x, b.y, 2.5); g.dropPower(b.x, b.y); }
    if (b.phase === 2 && b.hp < b.max * .45) { b.phase = 3; g.announce('MELTDOWN', '#ff3b5c'); FX.explode(b.x, b.y, 3); g.dropPower(b.x, b.y, 'shield'); }
    if ((b.at -= dt) < 0 && !quiet()) {
      b.k = (b.k || 0) + 1;
      if (b.phase === 1) { b.at = .5; const u = b.tur[b.k % b.tur.length]; if (u) aim(u.x, u.y, 210); }
      else if (b.phase === 2) { b.at = .24; for (const o of [0, Math.PI]) g.shoot(b.x, b.y, Math.cos(b.k * .37 + o) * 165, Math.sin(b.k * .37 + o) * 165);
        if (b.k % 14 === 0) g.beam({ x: g.player.x, w: 40, tele: 1, life: .6 }); }
      else { b.at = .42; const n = 5; for (let i = 0; i < n; i++) { const a = b.k * .29 + i / n * TAU; g.shoot(b.x, b.y, Math.cos(a) * 180, Math.sin(a) * 180); }
        if (b.k % 8 === 0) for (let i = 0; i < 2; i++) g.spawn({ type: 'moth', x: b.x + (i ? 50 : -50), y: b.y, state: 'launch', kami: true, delay: i * .2 }); }
    }
  };
  b.touch = (x, y) => Math.hypot(x - b.x, y - b.y) < 46 || b.tur.some(u => Math.hypot(x - u.x, y - u.y) < 16);
  b.hit = p => {
    const i = b.tur.findIndex(u => Math.hypot(p.x - u.x, p.y - u.y) < 17);
    if (i >= 0) { const u = b.tur[i]; u.hp--; u.f = .06; snd.hit(); if (u.hp <= 0) { b.tur.splice(i, 1); FX.explode(u.x, u.y, 1.6); g.addScore(500, u.x, u.y); } return true; }
    if (Math.hypot(p.x - b.x, p.y - b.y) > 46) return false;
    if (b.phase === 1) { snd.clank(); FX.ring(p.x, p.y, 16, '#59e3ff', .25, 2); return true; }
    b.hp--; b.flash = .06; snd.hit(); FX.spark(p.x, p.y, rnd(-90, 90), rnd(40, 160), .3, '#ffe14d', 3); if (b.hp <= 0) g.bossDown(b, null, 6); return true;
  };
  b.draw = c => {
    const col = ['', '#59e3ff', '#ffb02e', '#ff3b5c'][b.phase]; FX.glow(c, b.x, b.y, 130 + Math.sin(b.t * 5) * 12, col, .6);
    c.save(); c.translate(b.x, b.y); c.lineWidth = 5; c.strokeStyle = b.flash > 0 ? '#fff' : col;
    for (let r = 0; r < 3; r++) { c.save(); c.rotate(b.spin * (r % 2 ? -1.4 : 1) * (1 + r * .3)); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, 44 - r * 10, i * TAU / 4, i * TAU / 4 + 1.1); c.stroke(); } c.restore(); }
    c.fillStyle = b.flash > 0 ? '#fff' : col; disc(c, 0, 0, 13 + Math.sin(b.t * 9) * 3); c.fillStyle = '#fff'; disc(c, 0, 0, 6); c.restore();
    if (b.phase === 1) { c.strokeStyle = '#59e3ff55'; c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, 54, 0, TAU); c.stroke(); }
    for (const u of b.tur) { FX.glow(c, u.x, u.y, 28, '#ff5fd2', .5); c.fillStyle = u.f > 0 ? '#fff' : '#c77dff'; disc(c, u.x, u.y, 14); c.fillStyle = '#160a2c'; disc(c, u.x, u.y, 8); c.fillStyle = '#ff5fd2'; disc(c, u.x, u.y, 4); }
  };
  return b;
}
