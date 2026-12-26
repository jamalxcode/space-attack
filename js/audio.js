// Everything you hear is synthesised live: no audio files.
// - a step sequencer composes a different song for every stage from a seed
// - layers fade in with the action (setIntensity)
// - kills play notes from the chord that is sounding, quantised to the beat
import { seeded, clamp } from './state.js';

let ctx, master, music, duck, sfx, echo, noise, crush, limit;
let muted = false;
try { muted = localStorage.getItem('sa.muted') === '1'; } catch { /* storage blocked */ }
const MUS = 1.05; // music level
const mtof = m => 440 * 2 ** ((m - 69) / 12);

export function init() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = .003; comp.release.value = .18;
  master = ctx.createGain(); master.gain.value = muted ? 0 : .9;
  // soft limiter: bends peaks instead of clipping them
  limit = ctx.createWaveShaper(); limit.oversample = '2x';
  limit.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1; return Math.tanh(x * 2.4) * .92; });
  const pre = ctx.createGain(); pre.gain.value = .5;
  comp.connect(pre).connect(limit).connect(master).connect(ctx.destination);
  duck = ctx.createGain(); duck.connect(comp);
  music = ctx.createGain(); music.gain.value = MUS; music.connect(duck);
  sfx = ctx.createGain(); sfx.gain.value = .62; sfx.connect(comp);
  // tempo-ish echo for lead lines and jingles
  echo = ctx.createDelay(1); echo.delayTime.value = .27;
  const fb = ctx.createGain(); fb.gain.value = .34;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  echo.connect(lp).connect(fb).connect(echo); lp.connect(duck);
  crush = ctx.createWaveShaper();
  crush.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 4));
  const cg = ctx.createGain(); cg.gain.value = .5; crush.connect(cg).connect(sfx);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(tick, 25);
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('sa.muted', muted ? '1' : '0'); } catch { /* storage blocked */ }
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : .9, ctx.currentTime, .02);
  return muted;
}
export const suspend = on => ctx && (on ? ctx.suspend() : ctx.resume());

// ---------- voices ----------
function tone(f, t, dur, { type = 'square', v = .15, to, a = .004, out = sfx, send = 0, det = 0, cut } = {}) {
  const o = ctx.createOscillator(), e = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t); o.detune.value = det;
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(v, t + a);
  e.gain.exponentialRampToValueAtTime(.0008, t + dur);
  let n = o;
  if (cut) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 5;
    q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(Math.max(120, cut * .25), t + dur); o.connect(q); n = q; }
  n.connect(e); e.connect(out);
  if (send) { const s = ctx.createGain(); s.gain.value = send; e.connect(s).connect(echo); }
  o.start(t); o.stop(t + dur + .03);
}
function hiss(t, dur, { v = .2, type = 'lowpass', f = 2000, to, q = 1, out = sfx, a = .002 } = {}) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), e = ctx.createGain();
  s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(v, t + a); e.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(b).connect(e).connect(out); s.start(t, Math.random()); s.stop(t + dur + .03);
}

// ---------- composer ----------
const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
const PROGS = { minor: [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6], [0, 2, 6, 3]], dorian: [[0, 3, 0, 6], [0, 2, 3, 6], [0, 6, 3, 3]],
  phryg: [[0, 1, 0, 6], [0, 5, 1, 0], [0, 1, 2, 1]], major: [[0, 4, 5, 3], [0, 3, 4, 3], [5, 3, 0, 4]] };
const RHY = ['x..x..x...x.x...', 'x.x.x..x..x.....', '..x.x.x.x..x..x.', 'x...x.x...x.x.x.', 'x..x..x.x..x..x.', 'x.xx..x.x.......'];
const BASS = ['x.o.x.o.x.o.x.o.', 'x.xxx.xxx.xxx.oo', 'xxxxxxxxxxxxxxxx', 'x..x..o.x..x..o.', 'x...x.o...x.x.o.'];
const KICK = ['x...x...x...x...', 'x.....x.x.......', 'x..x..x...x.....', 'x...x...x...x.x.'];
const SNARE = ['....x.......x...', '....x..x.x..x...', '....x.......x.xx'];
const HAT = ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'];
export function compose(seed, o = {}) {
  const r = seeded(seed + 77), P = a => a[Math.floor(r() * a.length)];
  const mode = o.mode || P(['minor', 'dorian', 'minor', 'phryg']);
  const motif = () => { const rh = P(RHY); let d = P([0, 2, 4, 7]); const notes = [];
    [...rh].forEach((c, i) => { if (c !== 'x') return; if (i % 8 === 0) d = P([0, 2, 4, 7]); notes.push([i, d]); d = clamp(d + P([-2, -1, -1, 1, 1, 2, 3]), -2, 9); });
    return notes; };
  const [a, b, c] = [motif(), motif(), motif()];
  return { bpm: o.bpm || 126 + Math.floor(r() * 20), root: 40 + Math.floor(r() * 8), scale: SCALES[mode], prog: P(PROGS[mode]),
    form: [a, a, b, a, a, a, c, b, null, null, c, b, a, c, a, b],
    bass: P(o.heavy ? [BASS[1], BASS[2]] : BASS), kick: P(KICK), snare: P(SNARE), hat: P(HAT),
    arp: P([[0, 2, 4, 7], [7, 4, 2, 0], [0, 4, 2, 7, 4, 9], [0, 7, 4, 7]]),
    leadType: P(['square', 'sawtooth', 'triangle']), heavy: o.heavy };
}
let track, step = 0, nextT = 0, intensity = .5, beatT0 = 0;
const deg = (t, d) => t.root + 12 * Math.floor(d / 7) + t.scale[((d % 7) + 7) % 7];
export function play(t) { if (!ctx) { track = t; return; } track = t; step = 0; nextT = beatT0 = ctx.currentTime + .06;
  echo.delayTime.setTargetAtTime(Math.min(.9, 45 / t.bpm), ctx.currentTime, .02);
  music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setValueAtTime(MUS, ctx.currentTime); }
export function stop(fade = .3) { track = null; if (ctx) { music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); } }
export const setIntensity = v => { intensity = v; };
/** Beats since the song began; visuals dance to this. */
export function beat(fallback) { return ctx && track && ctx.state === 'running' ? Math.max(0, ctx.currentTime - beatT0) * track.bpm / 60 : fallback * 2.2; }

function tick() {
  if (!track || !ctx || ctx.state !== 'running') return;
  if (nextT < ctx.currentTime - .25) nextT = ctx.currentTime + .03; // tab was asleep
  while (nextT < ctx.currentTime + .13) { sequence(track, step, nextT); nextT += 15 / track.bpm; step++; }
}
function sequence(t, n, at) {
  const s = n % 16, bar = Math.floor(n / 16), ch = t.prog[bar % 4], len = 15 / t.bpm, I = intensity;
  const b = t.bass[s];
  if (b !== '.') tone(mtof(deg(t, ch) - 12 + (b === 'o' ? 12 : 0)), at, len * 1.7, { type: t.heavy ? 'sawtooth' : 'triangle', v: t.heavy ? .2 : .34, out: music, cut: t.heavy ? 900 : 1800 });
  if (I > .2) {
    if (t.kick[s] === 'x') { tone(150, at, .2, { type: 'sine', to: 42, v: .6, out: music }); }
    if (t.snare[s] === 'x' || (I > .85 && bar % 4 === 3 && s > 11)) { hiss(at, .14, { v: .24, type: 'highpass', f: 1400, out: music }); tone(210, at, .08, { type: 'triangle', to: 120, v: .2, out: music }); }
  }
  if (t.hat[s] === 'x') hiss(at, s % 4 === 2 ? .07 : .03, { v: .07, type: 'highpass', f: 7500, out: music });
  if (I > .4) tone(mtof(deg(t, ch + t.arp[n % t.arp.length]) + 24), at, len * .9, { type: 'square', v: .05 + I * .025, out: music, send: .25, cut: 3200 });
  if (s === 0 && I > .3) for (const k of [0, 2, 4]) tone(mtof(deg(t, ch + k) + 12), at, len * 15, { type: 'sawtooth', v: .035, a: .08, out: music, det: k * 4 - 4, cut: 1300 });
  const m = t.form[bar % t.form.length];
  if (I > .5 && m) for (const [i, d] of m) if (i === s) {
    const f = mtof(deg(t, ch + d) + 24);
    tone(f, at, len * 3.2, { type: t.leadType, v: t.leadType === 'triangle' ? .17 : .085, out: music, send: .4, a: .008 });
    if (I > .9) tone(f * 2, at, len * 2, { type: 'triangle', v: .06, out: music, send: .3 });
  }
}
const quant = () => { const n = ctx.currentTime; if (!track) return n; const l = 15 / track.bpm, k = nextT - Math.ceil((nextT - n) / l - 1e-3) * l; return k < n ? k + l : k; };

// ---------- jingles ----------
const line = (notes, bpm, o = {}) => { const t0 = ctx.currentTime + .03, u = 15 / bpm;
  for (const [i, m, l] of notes) for (const k of [].concat(m)) tone(mtof(k), t0 + i * u, l * u, { type: 'square', v: .11, send: .3, ...o }); };
const guard = f => (...a) => { if (ctx && ctx.state === 'running') f(...a); };
export const jingle = {
  stage: guard(n => { const k = n % 5; line([[0, 60, 1.6], [2, 64, 1.6], [4, 67, 1.6], [6, 72, 3], [9, 69, 1.6], [11, 72, 1.6], [12, [76, 67], 5]].map(([i, m, l]) => [i, [].concat(m).map(x => x + k), l]), 150); line([[0, 48 + k, 5], [6, 53 + k, 5], [12, 48 + k, 5]], 150, { type: 'triangle', v: .25 }); }),
  boss: guard(() => { line([[0, [40, 46], 3], [4, [41, 47], 3], [8, [40, 46], 3], [12, [43, 49], 6]], 130, { type: 'sawtooth', v: .16 }); for (let i = 0; i < 4; i++) tone(500, ctx.currentTime + i * .45, .4, { type: 'sawtooth', to: 900, v: .07 }); }),
  clear: guard(() => { line([[0, 67, 1.4], [1, 72, 1.4], [2, 76, 1.4], [3, 79, 2.5], [6, 76, 1.5], [8, [79, 72, 84], 8]], 140); line([[0, 48, 3], [3, 55, 3], [6, 53, 2], [8, 48, 8]], 140, { type: 'triangle', v: .28 }); hiss(ctx.currentTime + .85, 1, { v: .1, type: 'highpass', f: 5000 }); }),
  perfect: guard(() => { line([0, 4, 7, 12, 16, 19, 24, 28].map((d, i) => [i, 60 + d, 3]), 170); line([[8, [72, 76, 79, 84], 12]], 170); line([[0, 48, 8], [8, 48, 12]], 170, { type: 'triangle', v: .28 }); }),
  over: guard(() => { line([[0, 67, 4], [4, 66, 4], [8, 65, 4], [12, [64, 60], 5], [18, [59, 56], 5], [24, [57, 52, 48], 14]], 120, { type: 'triangle', v: .22 }); line([[0, 45, 11], [12, 40, 10], [24, 33, 16]], 120, { type: 'sawtooth', v: .1 }); }),
  rescue: guard(() => line([[0, 64, 1], [1, 67, 1], [2, 71, 1], [3, 76, 2], [5, 74, 1], [6, 76, 1], [7, 79, 1], [8, [83, 76, 71], 6]], 150)),
  captured: guard(() => line([[0, 76, 2], [2, 73, 2], [4, 70, 2], [6, 67, 2], [8, 64, 2], [10, 61, 6]], 150, { type: 'sawtooth', v: .1 })),
  life: guard(() => line([[0, 76, 1], [1, 79, 1], [2, 88, 1], [3, 84, 1], [4, 86, 1], [5, 91, 4]], 150)),
  surprise: guard(() => { line([[0, [60, 66], 1], [1, [63, 69], 1], [2, [66, 72], 1], [3, [69, 75, 81], 6]], 170, { v: .09 }); hiss(ctx.currentTime, .3, { v: .14, type: 'bandpass', f: 400, to: 6000, q: 3 }); }),
};

// ---------- effects ----------
let lastBoom = 0, beamNode;
export const fx = {
  laser: guard(dual => { const t = ctx.currentTime, k = 1 + Math.random() * .08;
    tone(1650 * k, t, .15, { type: 'square', to: 170, v: .11 }); tone(2500 * k, t, .09, { type: 'sawtooth', to: 380, v: .06 });
    hiss(t, .05, { v: .1, type: 'highpass', f: 3000 }); tone(180, t, .07, { type: 'sine', to: 60, v: .22 });
    if (dual) tone(1240 * k, t + .02, .16, { type: 'square', to: 130, v: .09 }); }),
  enemyShot: guard(() => tone(720, ctx.currentTime, .2, { type: 'triangle', to: 190, v: .13 })),
  boom: guard((size = 1) => { const t = ctx.currentTime; if (t - lastBoom < .035 && size < 2) return; lastBoom = t;
    const d = .22 + size * .22;
    hiss(t, d, { v: .28 + size * .09, f: 4200, to: 70, out: crush }); tone(170, t, d * .9, { type: 'sine', to: 28, v: .4 + size * .1, out: crush });
    tone(420, t, .12, { type: 'square', to: 60, v: .1 });
    if (size >= 2) { for (let i = 1; i < 7; i++) hiss(t + i * .08 + Math.random() * .05, .16, { v: .2, type: 'bandpass', f: 300 + Math.random() * 1400, to: 90, q: 1.5, out: crush });
      hiss(t, d * 2.4, { v: .22, f: 600, to: 45 });
      duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(.25, t); duck.gain.linearRampToValueAtTime(1, t + .4 + size * .2); } }),
  /** Kill streaks climb the current chord, on the beat. */
  killNote: guard(n => { if (!track) return; const t = quant(), bar = Math.floor(Math.max(0, step - 1) / 16), ch = track.prog[bar % 4];
    const d = [0, 2, 4, 7, 9, 11, 14][n % 7]; tone(mtof(deg(track, ch + d) + 36), t, .22, { type: 'square', v: .07, send: .6 }); tone(mtof(deg(track, ch + d) + 48), t, .12, { type: 'triangle', v: .08 }); }),
  hit: guard(() => { const t = ctx.currentTime; tone(980, t, .07, { to: 480, v: .1 }); hiss(t, .05, { v: .14, type: 'bandpass', f: 3500, q: 2 }); }),
  clank: guard(() => { const t = ctx.currentTime; tone(1870, t, .13, { type: 'triangle', v: .12 }); tone(2790, t, .1, { type: 'triangle', v: .08 }); }),
  dive: guard(() => tone(1150, ctx.currentTime, .75, { type: 'sawtooth', to: 210, v: .04, cut: 2600 })),
  power: guard(() => { const t = ctx.currentTime;[72, 76, 79, 84, 88].forEach((m, i) => tone(mtof(m), t + i * .05, .16, { v: .1, send: .3 })); }),
  warn: guard(() => { const t = ctx.currentTime; for (let i = 0; i < 3; i++) tone(620, t + i * .16, .12, { type: 'square', to: 900, v: .08 }); }),
  zap: guard(() => { const t = ctx.currentTime; hiss(t, .5, { v: .2, type: 'bandpass', f: 2200, to: 500, q: 4, out: crush }); tone(95, t, .55, { type: 'sawtooth', v: .2 }); }),
  blink: guard(() => tone(300, ctx.currentTime, .14, { type: 'sine', to: 2200, v: .12 })),
  start: guard(() => { const t = ctx.currentTime; tone(200, t, .5, { type: 'sawtooth', to: 1800, v: .1 }); hiss(t, .5, { v: .12, type: 'bandpass', f: 300, to: 7000, q: 2 }); }),
  tick: guard(() => tone(1400, ctx.currentTime, .04, { v: .07 })),
  beam(on) {
    if (!ctx) return;
    if (!on) { if (beamNode) { beamNode.e.gain.setTargetAtTime(0, ctx.currentTime, .05); beamNode.o.stop(ctx.currentTime + .3); beamNode.l.stop(ctx.currentTime + .3); beamNode = null; } return; }
    if (beamNode) return;
    const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), e = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 340; l.type = 'triangle'; l.frequency.value = 7; lg.gain.value = 170; e.gain.value = 0;
    l.connect(lg).connect(o.frequency); o.connect(e).connect(sfx); e.gain.linearRampToValueAtTime(.09, ctx.currentTime + .3); o.start(); l.start(); beamNode = { o, l, e };
  },
};
/** For tests: current output peak. */
export function meter() { if (!ctx) return null; const a = ctx.createAnalyser(); a.fftSize = 32768; master.connect(a);
  return () => { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); let p = 0, s = 0; for (const x of d) { p = Math.max(p, Math.abs(x)); s += x * x; } return { peak: p, rms: Math.sqrt(s / d.length), state: ctx.state }; }; }
