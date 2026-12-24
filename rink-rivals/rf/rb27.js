/* Rivals Baseball 27: one game at the ballpark. Real pitch movement (fastball, sinker, slider, curve, changeup),
   batting with a plate-coverage cursor and swing timing, ball flight with drag and bounces off the grass and wall,
   fielders who read the ball and throw to the right base, force and tag plays, double plays, tagging up,
   walks, strikeouts, home runs, extra innings, pitching changes, a commentator, and a Home Run Derby. */
import { THREE, drive, pads, $, LS, TEST, tone as tone0, noise as noise0, clamp, lerp, touch, W, H, AP, camRel } from './play.js';
import { B90, MOUND, BASE, fenceDist, WALL, makeBB, dressBB } from './rb27park.js';
import { addStats } from './r27data.js';

const MUTE = { on: false }, tone = (...a) => { if (!MUTE.on) tone0(...a); }, noise = (...a) => { if (!MUTE.on) noise0(...a); };
const VOICE = { v: null, last: 0 };
export function speak(t, pri = 1) { try { if (MUTE.on || !LS.get('r27Voice', true) || !window.speechSynthesis) return; const S = speechSynthesis, now = performance.now();
  if (S.speaking || S.pending) { if (pri < 2) return; S.cancel(); } else if (pri < 2 && now - VOICE.last < 2200) return;
  VOICE.last = now; const u = new SpeechSynthesisUtterance(String(t).replace(/[!]+/g, '!')); u.rate = pri >= 2 ? 1.15 : 1.06; u.pitch = pri >= 2 ? 1.05 : .95;
  if (!VOICE.v) { const vs = S.getVoices() || []; VOICE.v = vs.find(v => /^en[-_](US|CA)/i.test(v.lang) && /(Daniel|Alex|Fred|Aaron|Evan|Nathan|Tom|Google US English|Male)/i.test(v.name)) || vs.find(v => /^en[-_](US|CA|GB)/i.test(v.lang)) || null; }
  if (VOICE.v) u.voice = VOICE.v; S.speak(u); } catch (e) {} }
export function hush() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }

const BR = .037, G9 = 9.8, KD = .0048, LIFT = .0014;
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += Math.random(); return (u - 2) / .577; };
const ORD = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const FP = ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'];
const SPOT = [[0, -MOUND], [0, 1.15], [18.2, -24.5], [9.5, -34], [-9, -34], [-18.5, -23.5], [-31, -74], [0, -88], [31, -74]];
export const PITCHES = { FB: { n: 'Fastball', v: 42.5, run: .08, sink: .12, arc: .12 }, SI: { n: 'Sinker', v: 41, run: .3, sink: -.22, arc: .14 }, SL: { n: 'Slider', v: 37.5, run: -.36, sink: -.22, arc: .2 }, CB: { n: 'Curveball', v: 33.5, run: -.24, sink: -.62, arc: .5 }, CH: { n: 'Changeup', v: 36, run: .22, sink: -.36, arc: .26 } };
const ZX = .25, ZB = .48, ZT = 1.07;
const DIFF = { rookie: { spd: .6, ai: -.12, win: 1.4, rad: 1.35, pc: .7 }, pro: { spd: .72, ai: -.04, win: 1.18, rad: 1.18, pc: .85 }, allstar: { spd: .86, ai: .03, win: 1, rad: 1, pc: 1 }, superstar: { spd: 1, ai: .08, win: .88, rad: .9, pc: 1.12 } };
const BASES = ['home', 'first', 'second', 'third', 'home'];

function hud() { let el = $('rbhud'); if (el) return el;
  el = document.createElement('div'); el.id = 'rbhud'; el.innerHTML = `
  <div id="bug"><div class="rows"><div class="tm" id="bgA"><i></i><b>AWY</b><span>0</span></div><div class="tm" id="bgH"><i></i><b>HOM</b><span>0</span></div></div>
   <div class="inn"><span id="bgI">▲1</span></div><div class="dia"><svg viewBox="0 0 44 34" width="44" height="34"><rect id="b2" x="16" y="3" width="11" height="11" transform="rotate(45 21.5 8.5)"/><rect id="b3" x="5" y="14" width="11" height="11" transform="rotate(45 10.5 19.5)"/><rect id="b1" x="27" y="14" width="11" height="11" transform="rotate(45 32.5 19.5)"/></svg><div id="bgO"><i></i><i></i></div></div>
   <div class="cnt" id="bgC">0-0</div></div>
  <div id="pinfo"><div id="piP"></div><div id="piB"></div></div><div id="pmph"></div>
  <div id="zone"><div id="pci"></div><div id="tgt"></div><div id="pdot"></div></div><div id="meter"><i></i><b></b></div>
  <div id="tick"></div><div id="ban"></div><div id="rbacts"></div><button id="pauseB" title="Pause">II</button>`;
  document.body.appendChild(el); return el; }

export class Game {
  constructor(G, PK, ACT, cfg) {
    this.G = G; this.PK = PK; this.ACT = ACT; this.cfg = cfg; this.camera = G.camera; this.df = DIFF[cfg.diff || 'pro']; this.mode = cfg.mode || 'game';
    this.user = cfg.user ?? null; this.innings = cfg.innings || 9; MUTE.on = !!cfg.attract;
    this.el = hud(); this.el.style.display = cfg.attract ? 'none' : '';
    this.T = [this.mkTeam(cfg.home, 0), this.mkTeam(cfg.away, 1)]; this.stats = {}; this.score = [0, 0]; this.ls = [[], []]; this.hits = [0, 0]; this.errs = [0, 0];
    this.inn = 1; this.top = true; this.outs = 0; this.balls = 0; this.strikes = 0; this.runners = []; this.t = 0; this.pt = 0; this.phase = 'wait'; this.paused = false; this.events = []; this.lastPlay = '';
    this.ball = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, live: false, owner: null, throwing: null, bounced: false, fair: null };
    this.pci = { x: 0, y: .78 }; this.aimT = { x: 0, y: .78 }; this.ptype = 'FB'; this.camP = new THREE.Vector3(0, 3, 6); this.camL = new THREE.Vector3(0, 1, -10); this.snap = true;
    this.derby = this.mode === 'derby' ? { outs: 0, hr: 0, long: 0, list: [] } : null;
    PK.setFans(this.T[0].Tm.c1, this.T[1].Tm.c1); PK.board(this.T[1].Tm.id, this.T[0].Tm.id, this.ls, 1, true, 0, this.T[1].Tm.c1, this.T[0].Tm.c1);
    for (const A of [...ACT.f, ...ACT.o]) { A.g.visible = false; A.bat.visible = false; } ACT.ump.g.visible = !this.derby; ACT.ball.visible = true;
    // controls
    this.P = pads({ stick: true, buttons: [] }); this.btnKey = '';
    this.onKey = e => { if (e.repeat || cfg.attract) return; const c = e.code;
      if (c === 'KeyP' || c === 'Escape') return this.togglePause(); if (this.paused) return; if (c === 'KeyV') return this.cycleCam();
      if (c === 'Space' || c === 'KeyJ' || c === 'Enter') this.act('main'); else if (c === 'KeyK') this.act('power');
      else if (/^Digit[1-5]$/.test(c)) this.act('n' + c.slice(5)); else if (c === 'ShiftLeft' || c === 'ShiftRight') this.act('adv'); else if (c === 'KeyB') this.act('back'); };
    addEventListener('keydown', this.onKey);
    this.onVis = () => { if (document.hidden && !this.paused && !cfg.attract && this.phase !== 'end') this.togglePause(); }; document.addEventListener('visibilitychange', this.onVis);
    // drag anywhere on the left side of the field to move the cursor (in addition to the stick)
    this.drag = null; const gl = $('gl');
    this.onPD = e => { if (cfg.attract || this.paused) return; this.drag = { x: e.clientX, y: e.clientY }; };
    this.onPM = e => { if (!this.drag) return; const k = this.zoneScale || 400, dx = (e.clientX - this.drag.x) / k, dy = -(e.clientY - this.drag.y) / k; this.drag = { x: e.clientX, y: e.clientY };
      const o = this.userBats() ? this.pci : this.aimT; o.x = clamp(o.x + dx, -.55, .55); o.y = clamp(o.y + dy, .2, 1.4); };
    this.onPU = () => { this.drag = null; }; gl.addEventListener('pointerdown', this.onPD); addEventListener('pointermove', this.onPM); addEventListener('pointerup', this.onPU);
    $('pauseB').onclick = () => this.togglePause();
    this.gp = { prev: {} }; this.camMode = LS.get('rb27Cam', 'auto');
    this.startHalf(true);
    if (this.mode === 'game') this.say(`Welcome to ${this.T[0].Tm.city}! The ${this.T[0].Tm.name} host the ${this.T[1].Tm.name}.`, 3.5, 1);
  }
  mkTeam(R, i) { const T = { R, i, Tm: R.T, bi: 0, pit: R.sp, pc: 0, penI: 0, used: [R.sp], ipRuns: 0, def: {} };
    for (const p of R.lineup) if (p.pos !== 'DH') T.def[p.pos] = p; return T; }
  st(id, s) { addStats(this.stats, id, s); }
  get bt() { return this.top ? 1 : 0; } get ft() { return this.top ? 0 : 1; }
  userBats() { return this.user != null && this.user === this.bt; } userFields() { return this.user != null && this.user === this.ft && !this.derby; }
  name(p) { return p ? p.first + ' ' + p.last : ''; } last(p) { return p ? p.last : ''; }
  say(t, sec = 3.2, pri = 0) { if (!t || this.cfg.attract) return; if (pri) speak(t, pri); const e = $('tick'); e.textContent = t; e.style.opacity = 1; clearTimeout(this._st); this._st = setTimeout(() => { e.style.opacity = 0; }, sec * 1000); this.events.push(t); }
  banner(h, sec = 2) { if (this.cfg.attract) return; const e = $('ban'); e.innerHTML = h; e.style.display = h ? 'block' : 'none'; clearTimeout(this._bt); if (h && sec) this._bt = setTimeout(() => { e.style.display = 'none'; }, sec * 1000); }
  togglePause() { if (this.phase === 'end') return; this.paused = !this.paused; if (this.paused) hush(); if (this.cfg.onPause) this.cfg.onPause(this.paused); }
  cycleCam() { const L = ['auto', 'tv', 'catcher', 'high']; this.camMode = L[(L.indexOf(this.camMode) + 1) % L.length]; LS.set('rb27Cam', this.camMode); this.say('Camera: ' + this.camMode, 1.2); }

  /* ---------- innings ---------- */
  startHalf(first) {
    this.outs = 0; this.runners.forEach(r => this.freeRunner(r)); this.runners = []; this.halfRuns = 0; this.halfHits = 0; for (const A of this.ACT.o) { A.g.visible = false; A.bat.visible = false; }
    const D = this.T[this.ft], B = this.T[this.bt];
    this.F = FP.map((pos, k) => { const p = k === 0 ? D.pit : D.def[pos]; const A = this.ACT.f[k]; dressBB(A, D.Tm, D.i === 0, p.num, p.last, 'field'); A.g.visible = true;
      return { k, p, A, x: SPOT[k][0], z: SPOT[k][1], ry: Math.atan2(-SPOT[k][0], -SPOT[k][1]), spd: 6.0 + (p.r.spd || 60) * .025, act: 'ready', actT: 0, role: 'home', tx: SPOT[k][0], tz: SPOT[k][1] }; });
    this.F[1].ry = Math.PI; this.F[0].ry = 0;
    if (this.derby) for (const f of this.F) if (f.k > 1) f.A.g.visible = true;
    const um = this.ACT.ump; um.g.position.set(.25, 0, 2.15); um.g.rotation.y = Math.PI;
    if (!first) { this.say(this.top ? `Top of the ${ORD(this.inn)}.` : `Bottom of the ${ORD(this.inn)}.`, 2.5, 1); }
    if (!this.derby && this.inn > this.innings) { const prev = B.R.lineup[(B.bi + 8) % 9]; this.addRunner(prev, 2, false); this.say(`Extra innings: ${prev.last} starts on second base.`, 3); }
    if (!this.derby) this.banner(`<small>${this.top ? 'TOP' : 'BOTTOM'} OF THE ${ORD(this.inn).toUpperCase()}</small>${this.T[1].Tm.id} ${this.score[1]} – ${this.score[0]} ${this.T[0].Tm.id}`, 2.2);
    this.phase = 'switch'; this.pt = first ? 1.2 : 0; this.snap = true; this.updHud(true);
  }
  endHalf() {
    const bt = this.bt; if (this.ls[bt].length < this.inn) this.ls[bt].push(this.halfRuns);
    if (this.top) { if (this.inn >= this.innings && this.score[0] > this.score[1]) { this.ls[0].push('X'); return this.endGame(); } this.top = false; }
    else { if (this.inn >= this.innings && this.score[0] !== this.score[1]) return this.endGame(); if (this.inn >= 15 + this.innings) return this.endGame(); this.top = true; this.inn++; }
    this.PK.board(this.T[1].Tm.id, this.T[0].Tm.id, this.ls, this.inn, this.top, 0, this.T[1].Tm.c1, this.T[0].Tm.c1);
    this.startHalf(false);
  }
  nextBatter() {
    const B = this.T[this.bt], D = this.T[this.ft]; this.balls = 0; this.strikes = 0;
    if (!this.derby) this.bullpen(D);
    const p = B.R.lineup[B.bi % 9]; this.batter = p; this.bA = this.offActor(); dressBB(this.bA, B.Tm, B.i === 0, p.num, p.last, 'bat'); this.bA.g.visible = true; this.bA.bat.visible = true;
    this.side = p.bats === 'L' || (p.bats === 'S' && D.pit.throws === 'R') ? -1 : 1; // +1 right-handed batter (stands on the third-base side)
    this.swing = null; this.swT = -1; this.pitch = null; this.phase = 'pre'; this.pt = 0; this.pci.x = 0; this.pci.y = .78; this.snap = true;
    const s = this.stats[p.id] || {}; const line = (s.ab || 0) || (s.bb || 0) ? `${s.h || 0} for ${s.ab || 0}${s.hr ? ', ' + s.hr + ' HR' : ''}` : '';
    if (!this.derby && Math.random() < .5) this.say(pick([`Now batting, ${this.name(p)}.`, `${this.name(p)} steps in.`, `Here's ${this.name(p)}${line ? ', ' + line + ' today' : ''}.`]), 2.4, 1);
    this.updHud(true);
  }
  offActor() { const used = new Set(this.runners.filter(r => !r.out && !r.scored).map(r => r.A)); return this.ACT.o.find(A => !used.has(A) && A !== this.bA) || this.ACT.o.find(A => !used.has(A)) || this.ACT.o[0]; }
  bullpen(D) { const p = D.pit, lim = 72 + (p.r.stam || 60) * .38; let why = '';
    if (p.role === 'SP' && (D.pc > lim || (D.ipRuns >= 5 && D.pc > 50))) why = 'tired';
    else if (p.role !== 'SP' && D.pc - (D.relPc || 0) > 34) why = 'tired';
    if (!why || D.penI >= D.R.pen.length) return;
    const lead = (D.i === 0 ? this.score[0] - this.score[1] : this.score[1] - this.score[0]);
    let next = D.R.pen[1 + (D.penI % 3)]; if (this.inn >= this.innings && lead > 0 && lead <= 3 && !D.used.includes(D.R.pen[0])) next = D.R.pen[0];
    if (D.used.includes(next)) next = D.R.pen.find(x => !D.used.includes(x)); if (!next) return;
    D.penI++; D.used.push(next); D.pit = next; D.relPc = D.pc; D.ipRuns = 0; this.F[0].p = next; dressBB(this.F[0].A, D.Tm, D.i === 0, next.num, next.last, 'field');
    this.say(`Pitching change: ${next.first} ${next.last} comes in for the ${D.Tm.name}.`, 3.2, 1); this.banner(`<small>PITCHING CHANGE</small>${next.first} ${next.last}`, 2); }

  /* ---------- pitching ---------- */
  startPitch() {
    this.pitch = null; this.swing = null; this.swT = -1; this.called = null; this.res = null;
    if (this.userFields()) { this.phase = 'aim'; this.pt = 0; this.meterV = -1; return; }
    const D = this.T[this.ft], p = D.pit; let type = 'FB', tx, ty;
    if (this.derby) { type = 'FB'; tx = rand(-.12, .12); ty = rand(.65, .9); }
    else { const ar = Object.keys(PITCHES); const ahead = this.strikes > this.balls, behind = this.balls > this.strikes + 1;
      const w = { FB: behind ? 5 : 3, SI: 1.5, SL: ahead ? 2.6 : 1.4, CB: ahead ? 2 : .8, CH: 1.4 }; let s = Math.random() * ar.reduce((a, k) => a + w[k], 0); for (const k of ar) { s -= w[k]; if (s <= 0) { type = k; break; } }
      const chase = ahead && Math.random() < .5; const cx = pick([-1, 1]) * rand(.1, .3) * (chase ? 1.5 : 1), cy = chase ? (type === 'CB' || type === 'CH' || type === 'SL' ? rand(.22, .42) : pick([rand(.22, .42), rand(1.15, 1.3)])) : rand(.47, 1.08);
      tx = cx; ty = cy; }
    this.plan = { type, tx, ty, acc: 1 }; this.phase = 'windup'; this.pt = 0;
  }
  release() {
    const D = this.T[this.ft], p = this.derby ? { r: { velo: 55, ctrl: 90, brk: 30 }, throws: 'R' } : D.pit, P = PITCHES[this.plan.type], hand = p.throws === 'L' ? 1 : -1;
    const tired = this.derby ? 0 : clamp((D.pc - (72 + (p.r.stam || 60) * .38)) / 40, 0, 1);
    const velo = (this.derby ? 31 : P.v + (p.r.velo - 75) * .09 - tired * 1.5) * (this.user === this.ft ? 1 : 1) + rand(-.4, .4);
    const ctrl = this.derby ? .95 : p.r.ctrl / 100 * (1 - tired * .3) * (this.user === this.ft ? 1 : 1 + this.df.ai * .5);
    const err = (1.12 - ctrl) * .3 * (this.plan.acc || 1), brkK = this.derby ? .2 : .7 + p.r.brk / 260;
    const tx = this.plan.tx + gauss() * err, ty = this.plan.ty + gauss() * err;
    const rel = [hand * .55, 1.85, -MOUND + 1.4], T = Math.abs(rel[2]) / velo / this.df.spd;
    this.pitch = { type: this.plan.type, mph: Math.round(velo * 2.237), velo, T, t: 0, rel, tx, ty, bx: P.run * hand * brkK, by: P.sink * brkK, arc: P.arc, done: false, swung: false };
    const z = this.ptAt(1); this.pitch.px = z[0]; this.pitch.py = z[1]; this.pitch.inZone = Math.abs(z[0]) <= ZX && z[1] >= ZB && z[1] <= ZT;
    D.pc++; if (!this.derby) this.st(p.id, { np: 1 });
    this.phase = 'pitch'; this.pt = 0; this.ACT.ball.visible = true; tone(140, .06, 'sine', .03);
    if (!this.userBats()) this.aiBat();
  }
  ptAt(u, out) { const P = this.pitch, o = out || [0, 0, 0]; o[0] = lerp(P.rel[0], P.tx - P.bx, u) + P.bx * u * u; o[1] = lerp(P.rel[1], P.ty - P.by, u) + P.by * u * u + P.arc * 4 * u * (1 - u); o[2] = lerp(P.rel[2], 0, u); return o; }
  aiBat() {
    const b = this.batter, P = this.pitch, con = b.r.con / 100 + this.df.ai * (this.user === this.ft ? 1 : 0), eye = b.r.eye / 100, brk = Math.hypot(P.bx, P.by);
    if (this.derby) return;
    let sw; if (P.inZone) sw = .62 + (this.strikes === 2 ? .3 : 0) + (this.balls === 3 && this.strikes < 2 ? -.3 : 0); else sw = .3 - eye * .2 + brk * .25 + (this.strikes === 2 ? .2 : 0) - (Math.abs(P.px) > .45 || P.py < .25 || P.py > 1.3 ? .25 : 0);
    if (this.balls === 3 && this.strikes === 0) sw *= .3; if (Math.random() > sw) return;
    const sT = (.042 - con * .022 + brk * .018) * (1 / this.df.spd) * .72, sD = .112 - con * .03 + brk * .07 + (P.inZone ? 0 : .035);
    const power = b.r.pow > 74 && this.strikes < 2 && Math.random() < .5;
    this.swing = { ai: true, power, e: gauss() * sT, px: P.px + gauss() * sD, py: P.py + gauss() * sD };
    this.swT = P.T - .13 + this.swing.e; }
  act(k) {
    if (this.paused || this.cfg.attract) return; const ph = this.phase;
    if (this.userBats()) {
      if ((k === 'main' || k === 'power') && (ph === 'pitch' || ph === 'windup') && !this.swing) { const t = ph === 'pitch' ? this.pitch.t : -1; if (t < 0) return; this.swing = { power: k === 'power', t, px: this.pci.x, py: this.pci.y }; this.swT = t; }
      if ((k === 'adv' || k === 'back' || k === 'main' || k === 'power') && ph === 'live') this.runCall(k === 'back' ? 'back' : 'adv');
      if (ph === 'pre' || ph === 'post' || ph === 'dead') this.pt = 9;
      return; }
    if (this.userFields()) {
      if (ph === 'aim') { if (/^n[1-5]$/.test(k)) this.ptype = ['FB', 'SI', 'SL', 'CB', 'CH'][+k[1] - 1]; else if (k === 'main' || k === 'power') { this.plan = { type: this.ptype, tx: this.aimT.x, ty: this.aimT.y, acc: 1.6 }; this.phase = 'windup'; this.pt = 0; this.meterV = -1; } return; }
      if (ph === 'windup' && (k === 'main' || k === 'power') && this.meterV < 0 && this.pt > .05) { this.meterV = this.meter(); const off = Math.abs(this.meterV - .88); this.plan.acc = off < .06 ? .55 : off < .14 ? .9 : 1.7; return; }
      if (ph === 'live' && /^n[1-4]$/.test(k)) { this.userThrow = +k[1]; return; }
      if (ph === 'pre' || ph === 'post' || ph === 'dead') this.pt = 9; return; }
    if (ph === 'pre' || ph === 'post' || ph === 'dead') this.pt = 9;
  }
  meter() { return clamp(this.pt / .75, 0, 1); }

  /* ---------- the swing ---------- */
  contact() {
    const b = this.batter, P = this.pitch, S = this.swing, con = b.r.con / 100, user = !S.ai;
    const rad = (S.power ? .1 : .135) * (.8 + con * .35) * (user ? this.df.rad : 1), win = (S.power ? .07 : .09) * (.85 + con * .3) * (user ? this.df.win : 1) / (user ? this.df.spd : 1);
    const e = user ? (S.t + .13) - P.T : S.e, dx = P.px - S.px, dy = P.py - S.py, d = Math.hypot(dx, dy); P.swung = true; this.lastE = e;
    if (Math.abs(e) > win || d > rad) { if (Math.abs(e) < win * 1.4 && d < rad * 1.45 && Math.random() < .55) return { foul: true }; return { miss: true }; }
    const q = Math.pow(1 - d / rad, .8) * Math.pow(1 - Math.abs(e) / win, .6), pw = clamp((b.r.pow - 40) / 55, 0, 1);
    const ev = (30 + 16 * q + 9 * pw) * (S.power ? 1.07 : .96) + rand(-1.5, 1.5);
    const off = clamp(dy / rad, -1.2, 1.2), la = 10 + off * 34 + (S.power ? 4 : 0) + gauss() * 8 * (1 - q * .6);
    const spray = this.side * (e / win) * 42 + gauss() * 9 - dx / rad * 5 * this.side;
    if (this.derby) return { ev: ev + 3.5, la: la * .55 + 27 * .45, spray: spray * .8, q }; // batting-practice pitches carry
    return { ev, la, spray, q };
  }
  hitBall(r) {
    const P = this.pitch, B = this.ball, la = r.la * Math.PI / 180, sp = r.spray * Math.PI / 180, h = Math.cos(la) * r.ev;
    Object.assign(B, { x: P.px, y: P.py, z: -.05, vx: Math.sin(sp) * h, vy: Math.sin(la) * r.ev, vz: -Math.cos(sp) * h, live: true, owner: null, throwing: null, bounced: false, fair: null, hr: false, foulDead: false, t: 0, landT: null, over: false, stands: false, wallHit: false });
    this.ev = r; this.phase = 'live'; this.pt = 0; this.liveT = 0; this.snap = !this.derby || this.camMode === 'tv'; this.userThrow = 0; this.rCall = null;
    const crack = r.q > .7 ? 1 : .5; noise(.08, .25 * crack); tone(900 + r.q * 500, .05, 'square', .05 * crack); tone(220, .12, 'sine', .06);
    if (r.ev > 44 && r.la > 18 && r.la < 40) { this.PK.crowd.cheer(1.2); }
    this.play = { batter: this.batter, outs: 0, runs: [], fc: false, err: false, force3: false, caught: false, ground: r.la < 10, fly: r.la >= 18 };
    if (this.derby) { this.predict(); return; }
    this.bA.bat.visible = false;
    // batter becomes a runner; everyone works out where they need to be
    const br = this.addRunner(this.batter, 0, true, this.bA); br.u = 0; br.goal = 1; br.delay = .55;
    this.setForces();
    for (const rr of this.runners) { rr.base0 = Math.round(rr.u); rr.tag = false; rr.lock = false; if (rr !== br) { rr.u = rr.base0 + (rr.base0 === 3 ? .1 : .15); rr.dec = !rr.forced; rr.goal = rr.forced || this.outs === 2 ? rr.base0 + 1 : rr.base0; } }
    this.predict(); this.assign();
    const dist = this.landD || 0; if (this.derby) return;
    if (r.la > 20 && r.ev > 43) this.say(pick([`${this.last(this.batter)} drives one deep…`, `High fly ball, way back…`, `That one's hit hard and deep…`]), 2.5, 2);
    else if (r.la < 6) this.say(pick([`Ground ball…`, `Chopper…`, `On the ground…`]), 1.8);
    else if (r.la < 20) this.say(pick([`Line drive…`, `Lined…`, `Hard liner…`]), 1.8);
    else this.say(pick([`Fly ball…`, `Lofted…`, `Pop up…`]), 1.8);
    void dist; }
  addRunner(p, base, forced, A) { A = A || this.offActor(); const B = this.T[this.bt]; if (!A.g.visible || A !== this.bA) dressBB(A, B.Tm, B.i === 0, p.num, p.last, 'bat'); A.g.visible = true; A.bat.visible = false;
    const r = { p, A, u: base, goal: base, base0: base, forced, v: 7.0 + (p.r.spd || 55) * .022, out: false, scored: false, tag: false, hold: null, delay: 0, lock: false, ry: 0 }; this.runners.push(r); return r; }
  freeRunner(r) { r.A.g.visible = false; }
  setForces() { // a runner is forced when every base behind him is taken (the batter takes home)
    let chain = true; for (let b = 1; b <= 3; b++) { const r = this.runners.find(x => x.p !== this.batter && !x.out && !x.scored && x.u === b); if (r) r.forced = chain; else chain = false; } }

  /* ---------- ball flight ---------- */
  ballStep(B, dt, sim) {
    const v = Math.hypot(B.vx, B.vy, B.vz);
    if (B.y > BR + .01 || B.vy > 0) { // in the air: gravity, drag and a little backspin lift
      const lift = B.bounced ? 0 : LIFT * v * v * clamp(B.vy / (v || 1) + .3, 0, 1);
      B.vx -= KD * v * B.vx * dt; B.vz -= KD * v * B.vz * dt; B.vy += (-G9 - KD * v * B.vy + lift) * dt;
      B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt;
      if (B.y <= BR) { B.y = BR; const firstTouch = !B.bounced; B.bounced = true; if (firstTouch) B.landX = B.x, B.landZ = B.z, B.landT = B.t;
        if (B.vy < -1.2) { B.vy = -B.vy * .38; B.vx *= .72; B.vz *= .72; } else B.vy = 0; }
    } else { // rolling on the ground
      if (!B.bounced) { B.bounced = true; B.landX = B.x; B.landZ = B.z; B.landT = B.t; }
      const h = Math.hypot(B.vx, B.vz), fr = 6.5 * dt; if (h <= fr) { B.vx = B.vz = 0; } else { B.vx *= (h - fr) / h; B.vz *= (h - fr) / h; } B.x += B.vx * dt; B.z += B.vz * dt; B.y = BR; B.vy = 0; }
    B.t += dt;
    // the outfield wall
    const r = Math.hypot(B.x, B.z), ang = Math.atan2(B.x, -B.z);
    if (Math.abs(ang) <= Math.PI / 4 + .01 && B.z < 0) { const fd = fenceDist(clamp(ang, -Math.PI / 4, Math.PI / 4));
      if (r >= fd - .15) { if (B.y > WALL) { if (!B.over) { B.over = B.bounced ? 'grd' : 'hr'; } }
        else if (!B.over) { const nx = B.x / r, nz = B.z / r, vn = B.vx * nx + B.vz * nz; if (vn > 0) { B.vx -= 1.55 * vn * nx; B.vz -= 1.55 * vn * nz; B.vx *= .7; B.vz *= .7; } B.x = nx * (fd - .16); B.z = nz * (fd - .16); if (!sim && !B.wallHit) { B.wallHit = true; tone(110, .1, 'sine', .05); } } } }
    // foul territory and the stands
    if (Math.abs(ang) > Math.PI / 4) { const perp = Math.abs(B.x) * Math.SQRT1_2 + B.z * Math.SQRT1_2 * (1) ; const off = Math.abs(Math.abs(B.x) + B.z) * Math.SQRT1_2;
      if ((B.z > 0 && r > 15.5) || off > 15.5 || r > 100) B.stands = true; void perp; }
  }
  predict() { const s = Object.assign({}, this.ball), out = []; for (let i = 0; i < 360; i++) { this.ballStep(s, 1 / 40, true); out.push([s.t, s.x, s.y, s.z, s.bounced ? 1 : 0]); if (s.over || s.stands || (s.bounced && Math.hypot(s.vx, s.vz) < .2)) break; }
    this.traj = out; this.landD = Math.hypot(this.ball.x, this.ball.z); const L = out.find(p => p[4]); this.trajOver = s.over; this.trajStands = s.stands; if (L) this.landD = Math.hypot(L[1], L[3]); else this.landD = Math.hypot(s.x, s.z); }
  intercept(f, now) { // earliest point on the predicted path this fielder can reach
    const react = .32 + (1 - (f.p.r.fld || 60) / 100) * .3; let best = null;
    for (const p of this.traj) { if (p[0] < now) continue; const air = !p[4], reachY = air ? 2.5 : 1.1; if (p[2] > reachY) continue; if (Math.hypot(p[1], p[3]) > fenceDist(clamp(Math.atan2(p[1], -p[3]), -Math.PI / 4, Math.PI / 4)) + .5 && p[3] < 0) continue;
      const d = Math.max(0, Math.hypot(p[1] - f.x, p[3] - f.z) - .75), need = d / f.spd + react; if (need <= p[0] - now) { best = { t: p[0], x: p[1], z: p[3], air }; break; } }
    if (!best) { const p = this.traj[this.traj.length - 1]; best = { t: p[0] + Math.hypot(p[1] - f.x, p[3] - f.z) / f.spd, x: p[1], z: p[3], air: false, late: true }; }
    return best; }
  assign() {
    const now = this.ball.t; let ch = null, bt = 1e9;
    for (const f of this.F) { if (f.k === 1 && Math.hypot(this.traj[this.traj.length - 1][1], this.traj[this.traj.length - 1][3]) > 14) { f.ic = null; continue; } const ic = this.intercept(f, now); f.ic = ic; const t = ic.t + (f.k <= 5 && ic.air && Math.hypot(ic.x, ic.z) > 45 ? 1 : 0); if (t < bt) { bt = t; ch = f; } }
    this.chaser = ch; const right = this.ball.vx > 0 || (this.traj.length && this.traj[this.traj.length - 1][1] > 0);
    const cov = { 1: this.F[2], 2: right ? this.F[4] : this.F[3], 3: this.F[5], 4: this.F[1] };
    if (ch === this.F[2]) cov[1] = this.F[0]; if (ch === cov[2]) cov[2] = cov[2] === this.F[4] ? this.F[3] : this.F[4]; if (ch === this.F[5]) cov[3] = this.F[4] === cov[2] ? this.F[0] : this.F[4]; if (ch === this.F[1]) cov[4] = this.F[0];
    this.cov = cov; for (const f of this.F) { f.role = f === ch ? 'chase' : 'back'; f.base = 0; }
    for (const b of [1, 2, 3, 4]) if (cov[b] && cov[b] !== ch) { cov[b].role = 'cover'; cov[b].base = b; }
    for (const f of this.F) if (f.role === 'back') { if (f.k >= 6) { const ic = ch && ch.ic; f.tx = ic ? lerp(f.x, ic.x, .55) : f.x; f.tz = ic ? lerp(f.z, ic.z, .55) : f.z; } else { f.tx = f.x; f.tz = f.z; } }
    this.reT = 0; }
  bag(b) { const B = BASE[b % 4]; return [B[0], B[1]]; }

  /* ---------- live play ---------- */
  live(dt) {
    const B = this.ball; this.liveT += dt;
    if (this.derby) { this.ballStep(B, dt, false); if (B.over === 'hr' && Math.abs(Math.atan2(B.x, -B.z)) <= Math.PI / 4) return this.overWall('hr');
      if (B.bounced || B.stands || B.over || this.liveT > 9) { const fair = Math.abs(Math.atan2(B.x, -B.z)) <= Math.PI / 4; this.derby.outs++; this.say(fair ? pick(['In play, not a homer. Out.', 'Not enough. That\'s an out.', 'Caught at the wall… out.']) : 'Foul. That\'s an out.', 1.4); this.phase = 'dead'; this.pt = .4; this.ACT.ball.visible = false; this.updHud(true); }
      return; }
    if (!B.owner && !B.throwing) { this.ballStep(B, dt, false);
      if (B.over) return this.overWall(B.over);
      if (B.stands && !B.owner) return this.foulBall(true);
      if (B.fair === null) { const r = Math.hypot(B.x, B.z), ang = Math.abs(Math.atan2(B.x, -B.z)); if (B.bounced && (r > 28.5 || Math.hypot(B.vx, B.vz) < .4)) { B.fair = ang <= Math.PI / 4 + .005; if (!B.fair) return this.foulBall(false); } } }
    else if (B.throwing) this.throwStep(dt);
    else { const f = B.owner; const hp = this.handPos(f); B.x = hp.x; B.y = hp.y; B.z = hp.z; }
    // fielders
    this.reT += dt; if (this.reT > .3 && !B.owner && !B.throwing) { this.reT = 0; this.predict(); let best = this.chaser, bt = best && best.ic ? (best.ic = this.intercept(best, B.t)).t : 1e9;
      for (const f of this.F) { if (f === best || f.role === 'cover' || (f.k === 1 && Math.hypot(B.x, B.z) > 14)) continue; const ic = this.intercept(f, B.t); if (ic.t < bt - .4) { bt = ic.t; best = f; f.ic = ic; } }
      if (best !== this.chaser) { if (this.chaser) { this.chaser.role = 'back'; this.chaser.tx = this.chaser.x; this.chaser.tz = this.chaser.z; } this.chaser = best; best.role = 'chase'; best.base = 0; }
      if (this.chaser && B.bounced && Math.hypot(B.vx, B.vz) < .3) this.chaser.ic = { t: B.t, x: B.x, z: B.z, air: false }; }
    const um = this.userFields() ? this.P.move() : null; this.uMove = um && um.l > .2 ? camRel(um, this.camera) : null;
    for (const f of this.F) this.fielderStep(f, dt);
    for (const r of this.runners) this.runnerStep(r, dt);
    this.runnersThink();
    // the play is over once the ball is in someone's glove and nobody is running
    const moving = this.runners.some(r => !r.out && !r.scored && (Math.abs(r.u - r.goal) > .001 || r.delay > 0));
    if ((B.owner && !moving && (this.liveT > 1 || this.play.caught)) || this.liveT > 25) { this.settleT = (this.settleT || 0) + dt; if (this.settleT > .45 || this.liveT > 25) this.endPlay(); } else this.settleT = 0;
  }
  handPos(f) { const v = this._hv || (this._hv = new THREE.Vector3()); const b = f.A.C.b.handL || f.A.C.b.handR; if (b) { b.getWorldPosition(v); return { x: v.x, y: Math.max(.1, v.y), z: v.z }; } return { x: f.x, y: 1.1, z: f.z }; }
  fielderStep(f, dt) {
    const B = this.ball; f.actT += dt; let tx = f.tx, tz = f.tz, run = false;
    if (B.owner === f) { this.holder(f, dt); return this.moveF(f, dt, f.tx, f.tz, f.hold ? .0 : 1); }
    if (f.role === 'chase' && !B.owner && !B.throwing) { const ic = f.ic || { x: B.x, z: B.z }; tx = ic.x; tz = ic.z; run = true;
      if (f === this.chaser && this.uMove) { tx = f.x + this.uMove.x * 3; tz = f.z + this.uMove.z * 3; }
      // close to the ball: catch it or pick it up
      const d = Math.hypot(B.x - f.x, B.z - f.z);
      if (!B.bounced && d < (.95 + (f.p.r.fld || 60) * .004) && B.y < 2.55 && B.y > .05) return this.catchFly(f);
      if (!B.bounced && d < 1.9 && B.y < 1.3 && B.y > .05 && f.k > 1 && !f.dove && Math.hypot(B.vx, B.vz) > 6) { f.dove = true; if (Math.random() < .35 + (f.p.r.fld || 60) / 400) { f.act = 'dive'; f.actT = 0; return this.catchFly(f, true); } }
      if (B.bounced && d < .75 && B.y < 1.2) return this.fieldGrounder(f);
      // another fielder can grab a ball that rolls right to them
    } else if (!B.owner && !B.throwing && f.role !== 'chase') { const d = Math.hypot(B.x - f.x, B.z - f.z); if (d < .7 && B.y < 1.1 && (B.bounced || B.y < 2.2) && this.liveT > .3) { if (!B.bounced) return this.catchFly(f); return this.fieldGrounder(f); } }
    if (f.role === 'cover' && f.base) { const [bx, bz] = this.bag(f.base); tx = bx; tz = bz; run = true; }
    if (B.throwing && B.throwing.to === f) { tx = B.throwing.tx; tz = B.throwing.tz; run = true; }
    this.moveF(f, dt, tx, tz, run ? 1 : .6);
  }
  moveF(f, dt, tx, tz, sp) { const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz); f.mv = 0; if (d > .08) { const s = Math.min(d, f.spd * sp * dt); f.x += dx / d * s; f.z += dz / d * s; f.mv = s / dt; f.ry = lerpA(f.ry, Math.atan2(dx, dz), Math.min(1, dt * 10)); } else { const B = this.ball; if (!B.owner || B.owner !== f) f.ry = lerpA(f.ry, Math.atan2(B.x - f.x, B.z - f.z), Math.min(1, dt * 6)); } }
  catchFly(f, dive) { const B = this.ball, d = Math.hypot(B.x - f.x, B.z - f.z), fld = (f.p.r.fld || 60) / 100;
    const pErr = dive ? 0 : clamp(.012 + (1 - fld) * .03 + (d > .8 ? .03 : 0), 0, .2);
    if (Math.random() < pErr) { B.vx *= -.2; B.vz *= -.2; B.vy = 1; B.bounced = true; this.reT = 1; this.play.err = true; this.errs[this.ft]++; this.say(`Dropped by ${this.last(f.p)}! That's an error.`, 2.4, 1); return; }
    B.owner = f; B.live = true; f.hold = 0; f.act = dive ? 'dive' : 'catch'; f.actT = 0; f.tx = f.x; f.tz = f.z; tone(500, .04, 'square', .03);
    if (B.fair === null && !B.bounced) { // a catch in the air is an out, fair or foul
      this.play.caught = true; this.out(this.runners.find(r => r.p === this.batter), 'fly', f); const fl = Math.hypot(B.x, B.z);
      this.say(dive ? `Diving catch by ${this.last(f.p)}! What a play!` : fl > 70 ? pick([`Caught at the track by ${this.last(f.p)}.`, `${this.last(f.p)} hauls it in.`, `${this.last(f.p)} makes the catch.`]) : fl < 30 ? pick([`Popped up. ${this.last(f.p)} has it.`, `${this.last(f.p)} squeezes it.`]) : pick([`${this.last(f.p)} camps under it and makes the catch.`, `Caught by ${this.last(f.p)}.`]), 2.5, dive ? 2 : 1);
      if (dive) this.PK.crowd.cheer(1.6);
      for (const r of this.runners) if (!r.out && !r.scored && r.p !== this.batter) { r.forced = false; r.dec = false; r.goal = r.base0; r.tag = r.u > r.base0 + 1e-6; r.retagged = !r.tag; r.lock = false; r.hold = null; } } }
  fieldGrounder(f) { const B = this.ball, fld = (f.p.r.fld || 60) / 100, hard = Math.hypot(B.vx, B.vz);
    if (Math.random() < .012 + (1 - fld) * .025 + (hard > 30 ? .02 : 0)) { B.vx *= .15; B.vz *= .15; this.reT = 1; this.play.err = true; this.errs[this.ft]++; this.say(`Bobbled by ${this.last(f.p)}!`, 2, 1); f.act = 'catch'; f.actT = -.4; return; }
    if (B.fair === null) { const ang = Math.abs(Math.atan2(B.x, -B.z)); B.fair = ang <= Math.PI / 4 + .005 || Math.hypot(B.x, B.z) < 2; if (!B.fair) return this.foulBall(false); }
    B.owner = f; f.hold = 0; f.act = 'scoop'; f.actT = 0; f.tx = f.x; f.tz = f.z; tone(420, .04, 'square', .03); }
  holder(f, dt) { const B = this.ball; f.hold += dt;
    // a fielder with the ball steps on a bag for a force, or tags a runner who is close
    for (const r of this.runners) { if (r.out || r.scored) continue; const p = this.rPos(r), d = Math.hypot(p[0] - f.x, p[1] - f.z);
      const onBag = Math.abs(r.u - Math.round(r.u)) < 1e-4;
      if (!onBag && d < 1.05 && f.hold > .12) { this.out(r, 'tag', f); this.say(pick([`Tagged out!`, `${this.last(f.p)} applies the tag. Out!`, `He's out on the tag!`]), 2, 1); this.PK.crowd.cheer(.5); f.act = 'tag'; f.actT = 0; continue; } }
    for (const b of [1, 2, 3, 4]) { const [bx, bz] = this.bag(b); if (Math.hypot(bx - f.x, bz - f.z) > 1.1) continue;
      for (const r of this.runners) { if (r.out || r.scored) continue; if (r.forced && b === r.base0 + 1 && r.u < b - .001) { this.out(r, 'force', f); this.say(b === 1 && r.p === this.batter ? pick([`Out at first.`, `${this.last(r.p)} is out at first.`, `In time at first!`]) : `Force out at ${BASES[b]}!`, 2, 1); }
        if (r.tag && r.base0 === b && r.u !== b && f.hold > .05) { this.out(r, 'double', f); this.say(`Doubled off ${BASES[b]}!`, 2, 1); } } }
    if (this.outs >= 3 || this.phase !== 'live') return;
    // decide where to throw
    const think = f.k === 0 || f.k === 1 ? .35 : f.k >= 6 ? .4 : .3;
    if (f.hold < think) return;
    if (this.userFields() && f.hold < think + 1.4 && !this.userThrow && this.runners.some(r => !r.out && !r.scored && Math.abs(r.u - r.goal) > .001)) return;
    let tgt = 0; if (this.userFields() && this.userThrow) { tgt = this.userThrow; this.userThrow = 0; } else tgt = this.aiThrow(f);
    if (!tgt) { // no play: run the ball back in
      const moving = this.runners.some(r => !r.out && !r.scored && Math.abs(r.u - r.goal) > .001); if (!moving) return;
      const r = this.chaseTarget(f), rp = r && this.rPos(r); if (r && Math.hypot(rp[0] - f.x, rp[1] - f.z) < 11) { f.tx = rp[0]; f.tz = rp[1]; return; } if (f.k < 6 || f.hold < .7) return; tgt = 2; }
    const [bx, bz] = this.bag(tgt); if (Math.hypot(bx - f.x, bz - f.z) < 1.2) { f.tx = bx; f.tz = bz; return; }
    let to = this.cov && this.cov[tgt] && this.cov[tgt] !== f ? this.cov[tgt] : null; if (!to || Math.hypot(to.x - bx, to.z - bz) > 12) { to = this.F.filter(x => x !== f).sort((a, b2) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b2.x - bx, b2.z - bz))[0]; }
    to.role = 'cover'; to.base = tgt; this.throwTo(f, to, tgt); }
  leadBase() { let best = 0; for (const r of this.runners) if (!r.out && !r.scored && Math.abs(r.u - r.goal) > .001) best = Math.max(best, r.goal); return best; }
  chaseTarget(f) { let best = null, bd = 9; for (const r of this.runners) { if (r.out || r.scored || r.u === Math.round(r.u)) continue; const p = this.rPos(r), d = Math.hypot(p[0] - f.x, p[1] - f.z); if (d < bd) { bd = d; best = r; } } return best; }
  throwV(f, d = 30) { return (25 + (f.p.r.arm || 60) * .13 + (f.k >= 6 ? 1.5 : 0)) * (1 - Math.min(.28, Math.max(0, d - 30) / 300)); }
  aiThrow(f) { let best = 0, bm = -9; const tv = this.throwV(f);
    for (const r of this.runners) { if (r.out || r.scored) continue; const b = r.tag ? r.base0 : r.goal; if (!(r.tag || (r.goal > r.u - .001 && Math.abs(r.goal - r.u) > .001))) continue;
      const [bx, bz] = this.bag(b), d = Math.hypot(bx - f.x, bz - f.z), tt = d / this.throwV(f, d) + .35, tr = Math.abs(b - r.u) * B90 / r.v + Math.max(0, r.delay), m = tr - tt - (r.forced || r.tag ? 0 : .2);
      const val = m + b * .25; if (m > .05 && val > bm) { bm = val; best = b; } }
    return best; }
  throwTo(f, to, b) { const B = this.ball, [bx, bz] = this.bag(b), tx = lerp(bx, to.x, .2), tz = lerp(bz, to.z, .2), d = Math.hypot(tx - f.x, tz - f.z), v = this.throwV(f, d), T = Math.max(.12, d / v) + (d > 40 ? rand(0, .3) : rand(0, .08));
    B.owner = null; B.throwing = { from: f, to, b, x0: B.x, y0: B.y, z0: B.z, tx, tz, t: 0, T, h: Math.min(6, d * .06) }; f.act = 'throw'; f.actT = 0; f.hold = 0;
    if (b === 4 && d > 30) this.say(`Here comes the throw home…`, 1.6, 1); }
  throwStep(dt) { const B = this.ball, th = B.throwing; th.t += dt; const u = Math.min(1, th.t / th.T);
    B.x = lerp(th.x0, th.tx, u); B.z = lerp(th.z0, th.tz, u); B.y = lerp(th.y0, 1.2, u) + th.h * 4 * u * (1 - u);
    if (u >= 1) { const to = th.to; if (Math.random() < .008) { B.throwing = null; B.owner = null; B.vx = rand(-6, 6); B.vz = rand(-6, 6); B.vy = 1; B.bounced = true; this.play.err = true; this.errs[this.ft]++; this.say('Throwing error! The ball gets away.', 2.2, 1); this.chaser = to; to.role = 'chase'; this.predict(); to.ic = this.intercept(to, B.t); return; }
      B.throwing = null; B.owner = to; to.hold = .12; to.act = 'catch'; to.actT = 0; to.tx = to.x; to.tz = to.z; tone(560, .03, 'square', .03); } }
  /* ---------- runners ---------- */
  rPos(r, out) { const u = clamp(r.u, 0, 4), s = Math.min(3, Math.floor(u)), f = u - s, a = BASE[s], b = BASE[(s + 1) % 4], o = out || [0, 0]; o[0] = lerp(a[0], b[0], f); o[1] = lerp(a[1], b[1], f); return o; }
  runnerStep(r, dt) { if (r.out || r.scored) return; if (r.delay > 0) { r.delay -= dt; return; }
    const B = this.ball, inAir = !B.bounced && !B.owner && !B.throwing && this.phase === 'live' && this.play && this.play.fly && this.outs < 2;
    let tgt = r.goal; if (r.hold != null && inAir && r.p !== this.batter) tgt = Math.min(r.goal, r.hold);
    const d = tgt - r.u; if (Math.abs(d) < .001) { r.u = tgt; return; }
    const sp = r.v * (this.jog ? .55 : 1) / B90 * dt; r.u += Math.sign(d) * Math.min(Math.abs(d), sp);
    if (r.u >= 4 - 1e-6) this.score1(r);
  }
  runnersThink() { const B = this.ball; const list = this.runners.filter(r => !r.out && !r.scored).sort((a, b) => b.u - a.u);
    const inAir = !B.bounced && !B.owner && !B.throwing && this.play.fly;
    for (const r of list) { if (r.delay > 0) continue;
      if (r.tag) { r.goal = r.base0; if (r.u <= r.base0 + 1e-6) { r.u = r.base0; r.tag = false; r.retagged = true; } continue; }
      const onBase = Math.abs(r.u - Math.round(r.u)) < 1e-6 && r.goal === Math.round(r.u);
      if (inAir && r.p !== this.batter) { if (this.outs < 2) { r.hold = r.base0 + (r.base0 === 3 ? .12 : .4); r.goal = Math.max(r.goal, r.base0 + 1); } else { r.hold = null; r.goal = Math.max(r.goal, r.base0 + 1); } continue; }
      r.hold = null; if (r.lock) { if (onBase) r.lock = false; continue; }
      if (r.dec) { // just after contact: take off for the next base, or get back
        const nb = r.base0 + 1; if (this.outs === 2 || r.forced) { r.goal = Math.max(r.goal, nb); r.dec = false; continue; }
        const go = !list.some(x => x !== r && x.u > r.u && Math.round(x.goal) === nb) && this.shouldGo(r, nb, B.owner ? .2 : -.05);
        r.goal = go ? nb : r.base0; if (r.u - r.base0 > .5 || ((B.owner || B.throwing) && r.u <= r.base0 + 1e-6)) r.dec = false; continue; }
      const ahead = list.filter(x => x !== r && x.u > r.u - 1e-6); const blocked = b => ahead.some(x => x.goal <= b && Math.round(x.goal) === b);
      if (onBase) { const nb = r.goal + 1; if (nb > 4) continue; if (r.forced && r.goal < r.base0 + 1) { r.goal = r.base0 + 1; continue; }
        if (blocked(nb)) continue;
        if (this.shouldGo(r, nb, r.retagged ? .05 : this.outs === 2 ? -.25 : nb === 4 ? 0 : .2)) r.goal = nb; }
      else if (r.goal > r.u && !r.forced) { // heading forward: turn back if the ball will beat us
        const frac = r.u - Math.floor(r.u), back = Math.floor(r.u); if (frac < .5 && !this.shouldGo(r, r.goal, -.35) && (B.owner || B.throwing) && !list.some(x => x !== r && Math.round(x.goal) === back && x.u <= back + 1e-6)) { r.goal = back; } } } }
  shouldGo(r, b, margin) { const tr = (b - r.u) * B90 / r.v; return tr + margin < this.defTime(b); }
  defTime(b) { const B = this.ball, [bx, bz] = this.bag(b);
    if (B.owner) { const d = Math.hypot(bx - B.owner.x, bz - B.owner.z); return d / this.throwV(B.owner, d) + .45; }
    if (B.throwing) { const th = B.throwing; return (th.T - th.t) + (th.b === b ? 0 : Math.hypot(bx - th.tx, bz - th.tz) / 30 + .4); }
    const ch = this.chaser; if (!ch || !ch.ic) return 9; const ic = ch.ic; const dd = Math.hypot(bx - ic.x, bz - ic.z); return Math.max(0, ic.t - B.t) + .4 + dd / this.throwV(ch, dd) + (ic.air && B.y > 3 ? 9 : 0); }
  runCall(k) { this.autoRun = false; for (const r of this.runners) { if (r.out || r.scored || r.tag || r.delay > 0) continue;
      if (k === 'adv') { const nb = Math.floor(r.u + 1e-6) + 1; if (nb <= 4 && !this.runners.some(x => x !== r && !x.out && !x.scored && x.u > r.u && Math.round(x.goal) === nb && Math.abs(x.u - x.goal) < .001)) { r.goal = Math.max(r.goal, nb); r.lock = true; r.hold = null; } }
      else if (!r.forced) { r.goal = Math.floor(r.u + 1e-6) === r.u ? r.u : Math.floor(r.u); r.lock = true; } }
    this.say(k === 'adv' ? 'Runners go!' : 'Runners back!', 1); }
  out(r, how, f) { if (!r || r.out) return; r.out = true; this.outs++; this.play.outs++; (this.play.outList || (this.play.outList = [])).push(r); r.A.g.visible = false; if (r.p !== this.batter && how === 'force') this.play.fc = true;
    const pit = this.T[this.ft].pit; this.st(pit.id, { outs: 1 }); if (how === 'K') this.st(pit.id, { pk: 1 });
    if (this.outs >= 3 && (how === 'force' || (r.p === this.batter && r.u < 1))) this.play.force3 = true;
    this.updHud(true); if (this.outs >= 3 && this.phase === 'live') this.endPlay(); void f; }
  score1(r) { r.scored = true; r.u = 4; r.A.g.visible = false; if (this.outs >= 3) return; this.play.runs.push(r); const bt = this.bt; this.score[bt]++; this.halfRuns++; this.T[this.ft].ipRuns++;
    this.st(r.p.id, { r: 1 }); this.st(this.T[this.ft].pit.id, { er: 1 }); tone(660, .08, 'triangle', .05); tone(880, .1, 'triangle', .04);
    this.PK.crowd.cheer(bt === 0 ? 2.2 : .8); if (!this.cfg.attract && this.phase === 'live' && !this.jog) this.say(`${this.last(r.p)} scores!`, 1.8, 1); this.updHud(true); }
  overWall(kind) { const B = this.ball; const ang = Math.atan2(B.x, -B.z);
    if (Math.abs(ang) > Math.PI / 4) return this.foulBall(true);
    if (kind === 'grd') { this.say('Ground-rule double! It bounces over the wall.', 2.6, 2); for (const r of this.runners) { if (r.out || r.scored) continue; r.goal = Math.min(4, (r.p === this.batter ? 0 : r.base0) + 2); r.lock = true; r.tag = false; r.hold = null; } this.play.grd = true; this.jog = true; this.phase = 'trot'; this.pt = 0; B.owner = null; this.ACT.ball.visible = false; return; }
    const ft = Math.round(Math.hypot(B.x, B.z) * 3.281 * 1.04 + rand(0, 12)); this.play.hr = ft; this.hrDist = ft;
    if (this.derby) { this.derby.hr++; this.derby.long = Math.max(this.derby.long, ft); this.derby.list.push(ft); this.banner(`<small>HOME RUN</small>${ft} FEET`, 1.8); this.PK.crowd.cheer(2.5); tone(523, .15, 'triangle', .06); tone(784, .3, 'triangle', .06); this.say(pick(['Gone!', 'See ya!', 'That ball is crushed!', 'Way out of here!']) + ` ${ft} feet.`, 2, 2); this.phase = 'dead'; this.pt = -.6; this.ACT.ball.visible = false; this.runners.forEach(r => this.freeRunner(r)); this.runners = []; return; }
    const on = this.runners.filter(r => !r.out && !r.scored && r.p !== this.batter).length;
    this.say(pick([`Back, back… it's GONE! ${this.name(this.batter)} with a ${on === 3 ? 'GRAND SLAM' : on ? (on + 1) + '-run homer' : 'solo home run'}!`, `See you later! ${this.last(this.batter)} crushes it, ${ft} feet!`, `That ball is OUTTA HERE! ${this.name(this.batter)}!`]), 4, 2);
    this.banner(`<small>${on === 3 ? 'GRAND SLAM' : 'HOME RUN'}</small>${this.last(this.batter).toUpperCase()}<br><span style="font-size:.42em">${ft} feet</span>`, 3);
    this.PK.crowd.cheer(this.bt === 0 ? 5 : 2); tone(523, .15, 'triangle', .06); tone(659, .15, 'triangle', .06); tone(784, .35, 'triangle', .06);
    for (const r of this.runners) { if (r.out || r.scored) continue; r.goal = 4; r.lock = true; r.tag = false; r.hold = null; r.delay = Math.max(0, r.delay); }
    this.jog = true; this.phase = 'trot'; this.pt = 0; B.owner = null; this.ACT.ball.visible = false; }
  foulBall(stands) { const B = this.ball; if (this.phase !== 'live') return;
    const P = this.play; if (P) { for (const r of P.runs) { this.score[this.bt]--; this.halfRuns--; this.T[this.ft].ipRuns--; this.st(r.p.id, { r: -1 }); this.st(this.T[this.ft].pit.id, { er: -1 }); r.scored = false; r.A.g.visible = true; } P.runs = [];
      for (const r of P.outList || []) { if (r.p === this.batter) continue; r.out = false; r.A.g.visible = true; this.outs--; this.st(this.T[this.ft].pit.id, { outs: -1 }); } P.outList = []; }
    this.runners = this.runners.filter(r => { if (r.p === this.batter) { r.A.bat.visible = true; r.A.g.visible = true; return false; } r.u = r.base0; r.goal = r.base0; r.tag = false; r.hold = null; r.dec = false; r.lock = false; return true; }); this.settleBases(); this.runners = this.runners.filter(r => !r.out);
    if (this.derby) { this.derby.outs++; this.say('Foul ball. That\'s an out.', 1.5); this.phase = 'post'; this.pt = .4; return; }
    if (this.strikes < 2) this.strikes++; this.say(pick(stands ? ['Foul ball, into the stands.', 'Fouled back.', 'Foul, out of play.'] : ['Foul ball.', 'Just foul!', 'Rolls foul.']), 1.6); B.owner = null; this.phase = 'post'; this.pt = .2; this.F.forEach(f => { f.role = 'home'; }); this.updHud(true); }
  endPlay() { if (this.phase !== 'live' && this.phase !== 'trot') return;
    const P = this.play, br = this.runners.find(r => r.p === this.batter), bp = this.batter, pit = this.T[this.ft].pit;
    // runs don't count when the third out is a force (or the batter before reaching first)
    if (P.force3 && P.runs.length) { for (const r of P.runs) { this.score[this.bt]--; this.halfRuns--; this.st(r.p.id, { r: -1 }); this.st(pit.id, { er: -1 }); } P.runs = []; this.say('The run doesn\'t count: the third out was a force.', 2.6); }
    // scoring the at-bat
    if (this.derby) { this.derby.outs++; } else if (!P.sac) {
      const reached = br && !br.out ? Math.round(br.scored ? 4 : br.u) : 0; let hit = 0;
      if (P.hr) hit = 4; else if (P.grd) hit = 2; else if (reached && !P.fc && !P.err) hit = reached;
      const sf = P.caught && P.runs.length && this.outs < 3 + 1 && P.fly; const ab = sf ? 0 : 1;
      this.st(bp.id, { ab, h: hit ? 1 : 0, [hit === 4 ? 'hr' : hit === 3 ? 't' : hit === 2 ? 'd' : 's']: hit ? 1 : 0, rbi: P.err || P.outs >= 2 ? 0 : P.runs.length });
      if (hit) { this.hits[this.bt]++; this.halfHits++; this.st(pit.id, { ph: 1 }); }
      if (hit && !P.hr) { const k = ['', 'single', 'double', 'triple', 'inside-the-park home run'][hit]; this.say(hit === 4 ? `Inside-the-park home run for ${this.name(bp)}!` : `${this.last(bp)} with a ${k}${P.runs.length ? ', ' + (P.runs.length === 1 ? 'a run scores' : P.runs.length + ' runs score') : ''}.`, 2.6, P.runs.length ? 2 : 1); if (hit === 4) this.PK.crowd.cheer(4); }
      else if (!hit && P.outs >= 2) this.say(pick(['Double play!', 'Two for the price of one!', 'They turn two!']), 2.4, 2);
      else if (!hit && br && !br.out && P.err) this.say(`${this.last(bp)} reaches on the error.`, 2);
      else if (!hit && br && !br.out && P.fc) this.say(`Fielder's choice. ${this.last(bp)} is safe at first.`, 2.2); }
    this.settleBases();
    this.runners = this.runners.filter(r => { if (r.out || r.scored) { this.freeRunner(r); return false; } return true; });
    if (this.bA) this.bA.bat.visible = false; this.jog = false; this.ACT.ball.visible = false;
    this.afterPA(); }
  afterPA() { const B = this.T[this.bt]; if (!this.derby) B.bi++; this.phase = 'dead'; this.pt = 0; this.ball.owner = null; this.ball.throwing = null; this.updHud(true);
    if (!this.derby && !this.top && this.inn >= this.innings && this.score[0] > this.score[1]) { this.walkoff = true; this.say(`Walk-off! The ${this.T[0].Tm.name} win it!`, 4, 2); this.PK.crowd.cheer(6); this.banner('<small>WALK-OFF</small>' + this.T[0].Tm.name.toUpperCase() + ' WIN!', 3); } }

  /* ---------- the count ---------- */
  callPitch() { const P = this.pitch, b = this.batter, pit = this.T[this.ft].pit; if (this.swing && !P.swung) P.swung = true;
    if (this.derby) { if (P.swung) { this.derby.outs++; this.say(pick(['Swing and a miss. Out.', 'Missed it. That\'s an out.']), 1.4); } this.phase = 'post'; this.pt = 0; return; }
    if (P.swung) { this.strikes++; this.st(pit.id, { str: 1 }); if (this.strikes >= 3) return this.strikeout(true); this.say(pick(['Swing and a miss.', 'Swung on and missed.', `Strike ${this.strikes}, swinging.`]), 1.6); }
    else if (P.inZone || (Math.abs(P.px) <= ZX + .03 && P.py >= ZB - .03 && P.py <= ZT + .03 && Math.random() < .5)) { this.strikes++; this.st(pit.id, { str: 1 }); if (this.strikes >= 3) return this.strikeout(false); this.say(pick(['Called strike.', `Strike ${this.strikes}, looking.`, 'Right on the corner. Strike.']), 1.6); }
    else { this.balls++; if (this.balls >= 4) return this.walk(); this.say(pick(['Ball.', 'Just missed. Ball.', 'Outside. Ball ' + this.balls + '.', 'Low. Ball.']), 1.4); }
    this.phase = 'post'; this.pt = 0; this.updHud(true); }
  strikeout(swing) { const b = this.batter, pit = this.T[this.ft].pit; this.st(b.id, { ab: 1, k: 1 }); this.outs++; this.st(pit.id, { outs: 1, pk: 1 });
    this.say(swing ? pick([`Struck him out! ${this.last(pit)} gets ${this.last(b)} swinging.`, `Strike three! ${this.last(b)} goes down swinging.`]) : pick([`Called strike three! ${this.last(b)} is caught looking.`, `Strike three called. ${this.last(b)} can't believe it.`]), 2.4, 1);
    if (this.user === this.ft) this.PK.crowd.cheer(this.ft === 0 ? 1.4 : .5); this.banner('<small>STRIKEOUT</small>K', 1.2); this.bA.bat.visible = false; this.afterPA(); }
  walk() { const b = this.batter, pit = this.T[this.ft].pit; this.st(b.id, { bb: 1 }); this.st(pit.id, { pbb: 1 }); this.say(pick([`Ball four. ${this.last(b)} takes his base.`, `${this.last(pit)} walks ${this.last(b)}.`]), 2, 1);
    // forced runners move up one base
    this.play = { batter: b, outs: 0, runs: [], fc: false, err: false, caught: false, fly: false, sac: true };
    const br = this.addRunner(b, 0, true, this.bA); br.goal = 1; br.lock = true; this.setForces();
    let need = 1; for (let base = 1; base <= 3; base++) { const r = this.runners.find(x => x !== br && x.u === base); if (r && need === base) { r.goal = base + 1; r.lock = true; need = base + 1; } else break; }
    let rb = 0; this.jog = true; this.phase = 'trot'; this.pt = 0; this.walkRBI = true; void rb; }

  /* ---------- the loop ---------- */
  step(dt) {
    this.readPad(); if (this.paused) { this.camStep(0); return; } this.t += dt; this.pt += dt; const ph = this.phase;
    this.PK.crowd.update(this.t, dt);
    if (ph === 'switch') { this.dress(dt); if (this.pt > 2.4 || (this.cfg.attract && this.pt > .6)) this.nextBatter(); }
    else if (ph === 'pre') { this.dress(dt); if (this.pt > (this.cfg.attract ? .7 : 1.1)) this.startPitch(); }
    else if (ph === 'aim') { const m = this.P.move(); this.aimT.x = clamp(this.aimT.x + m.x * dt * .9, -.55, .55); this.aimT.y = clamp(this.aimT.y - m.y * dt * .9, .2, 1.4); }
    else if (ph === 'windup') { if (this.pt > (this.derby ? .7 : .95)) { if (this.userFields() && this.meterV < 0) this.plan.acc = 1.9; this.release(); } }
    else if (ph === 'pitch') { const P = this.pitch; P.t += dt; const u = P.t / P.T;
      if (this.userBats()) { const m = this.P.move(); this.pci.x = clamp(this.pci.x + m.x * dt * 1.1, -.55, .55); this.pci.y = clamp(this.pci.y - m.y * dt * 1.1, .2, 1.4); }
      if (this.swing && !P.swung && P.t >= this.swT + .13) { P.swung = true; const r = this.contact();
        if (r.ev) { if (this.derby && (r.spray < -46 || r.spray > 46)) { /* foul in the derby is still a swing */ } this.hitBall(r); return; }
        if (r.foul) { this.foulTip(); return; } }
      if (u >= 1.12 && !P.done) { P.done = true; this.dot(); }
      if (u >= 1.12) { const v = this.ptAt(1.12); this.ball.x = v[0]; this.ball.y = v[1]; this.ball.z = .9; if (P.t >= P.T * 1.12 + (this.swing ? .1 : .02)) this.callPitch(); }
      else { const v = this.ptAt(u); this.ball.x = v[0]; this.ball.y = v[1]; this.ball.z = v[2]; } }
    else if (ph === 'live') this.live(dt);
    else if (ph === 'trot') { for (const r of this.runners) this.runnerStep(r, dt); if (this.play && this.play.hr) this.ballStep(this.ball, dt, true); if (this.runners.every(r => r.out || r.scored || Math.abs(r.u - r.goal) < .001) || this.pt > 14) { if (this.walkRBI) { this.walkRBI = false; const runs = this.play.runs.length; if (runs) this.st(this.batter.id, { rbi: runs }); this.endPlayWalk(); } else this.endPlay(); } }
    else if (ph === 'post') { if (this.pt > (this.cfg.attract ? .5 : .9)) { if (this.derby && this.derby.outs >= 10) return this.endGame(); this.startPitch(); } }
    else if (ph === 'dead') { if (this.pt > (this.cfg.attract ? .8 : 1.6)) { if (this.walkoff) return this.endGame(); if (this.derby) { if (this.derby.outs >= 10) return this.endGame(); this.balls = this.strikes = 0; this.swing = null; this.pitch = null; this.phase = 'pre'; this.pt = .6; this.bA.bat.visible = true; this.bA.g.visible = true; return; } if (this.outs >= 3) this.endHalf(); else this.nextBatter(); } }
    else if (ph === 'end') { this.dress(dt); }
    if (this.phase !== 'live' && this.phase !== 'trot' && this.phase !== 'end') this.homeF(dt);
    if (this.phase === 'pre' || this.phase === 'aim' || this.phase === 'windup' || this.phase === 'switch') this.ACT.ball.visible = false;
    this.animate(dt); this.camStep(dt); this.drawHud();
  }
  endPlayWalk() { this.settleBases(); this.runners = this.runners.filter(r => { if (r.out || r.scored) { this.freeRunner(r); return false; } return true; }); this.jog = false; this.afterPA(); }
  settleBases() { // every runner left ends on his own base, never two on one bag
    const left = this.runners.filter(r => !r.out && !r.scored).sort((a, b) => b.u - a.u || b.base0 - a.base0), taken = new Set();
    for (const r of left) { let b = clamp(Math.round(r.u), 1, 3); if (taken.has(b)) { const up = [b + 1, b + 2].find(x => x <= 3 && !taken.has(x)), dn = [b - 1, b - 2].find(x => x >= 1 && !taken.has(x)); b = up || dn || 0; }
      if (!b) { r.out = true; r.A.g.visible = false; continue; } taken.add(b); r.u = b; r.goal = b; r.base0 = b; r.tag = false; r.hold = null; r.lock = false; r.forced = false; r.dec = false; r.delay = 0; } }
  foulTip() { const P = this.pitch; const r = { ev: rand(24, 34), la: rand(25, 65), spray: pick([-1, 1]) * rand(60, 100), q: .1 }; this.hitBall(r); }
  dot() { this.lastDot = { x: this.pitch.px, y: this.pitch.py, k: this.pitch.inZone }; }
  dress(dt) { void dt; } // fielders and the batter get set between pitches
  homeF(dt) { if (!this.F) return; for (const f of this.F) { f.role = 'home'; const [sx, sz] = SPOT[f.k]; f.tx = sx; f.tz = sz; const d = Math.hypot(sx - f.x, sz - f.z); if (d > 25 && this.phase !== 'dead') { f.x = sx; f.z = sz; } this.moveF(f, dt, sx, sz, d > 3 ? 1 : .5); if (d < .3) { f.ry = lerpA(f.ry, f.k === 1 ? Math.PI : Math.atan2(-sx, -sz), Math.min(1, dt * 4)); f.act = 'ready'; } f.dove = false; } }
  readPad() { let gp = null; try { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) { gp = g; break; } } catch (e) {} if (!gp) return;
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = this.gp.prev, now = {}; for (const i of [0, 1, 2, 3, 4, 5, 9]) now[i] = b(i); const hit = i => now[i] && !was[i]; this.gp.prev = now;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.hypot(ax, ay) > .18) { this.P.joy.x = ax; this.P.joy.y = ay; this._gpStick = true; } else if (this._gpStick) { this.P.joy.x = this.P.joy.y = 0; this._gpStick = false; }
    if (hit(9)) this.togglePause(); if (this.paused) return;
    if (this.phase === 'live' && this.userFields()) { if (hit(1)) this.act('n1'); if (hit(3)) this.act('n2'); if (hit(2)) this.act('n3'); if (hit(0)) this.act('n4'); return; }
    if (this.phase === 'aim') { if (hit(4)) { const k = ['FB', 'SI', 'SL', 'CB', 'CH']; this.ptype = k[(k.indexOf(this.ptype) + 4) % 5]; } if (hit(5)) { const k = ['FB', 'SI', 'SL', 'CB', 'CH']; this.ptype = k[(k.indexOf(this.ptype) + 1) % 5]; } }
    if (hit(0)) this.act('main'); if (hit(2)) this.act('power'); if (hit(1)) this.act('back'); if (hit(3)) this.act('adv'); }

  /* ---------- people ---------- */
  animate(dt) {
    const L = (o, u, f) => [o, u, f];
    const set = this.phase === 'windup' || this.phase === 'pitch' || this.phase === 'post';
    for (const f of this.F) { const A = f.A, k = 'rbf' + A.C._id, inf = f.k >= 2 && f.k <= 5, cr = inf ? 1 : .7; let clip = 'idle', spd = f.mv || 0;
      // ready: knees bent, weight forward, glove out in front, eyes on the hitter; before the pitch: hands resting on the knees
      let P = set ? { hip: 16 * cr, lean: 8 * cr, head: -26 * cr, drop: .22 * cr, armL: L(.22, -.72, .62), foreL: L(.02, -.25, .97), armR: L(.24, -.74, .56), foreR: L(.05, -.38, .92), thighR: L(.38, -.7, .55 * cr), shinR: L(.14, -1, -.22), thighL: L(.38, -.7, .55 * cr), shinL: L(.14, -1, -.22) }
        : { hip: 22 * cr, lean: 6, head: -30 * cr, drop: .16 * cr, armL: L(.32, -.86, .38), foreL: L(.08, -.9, .35), armR: L(.32, -.86, .38), foreR: L(.08, -.9, .35), thighR: L(.3, -.8, .42 * cr), shinR: L(.1, -1, -.15), thighL: L(.3, -.8, .42 * cr), shinL: L(.1, -1, -.15) };
      if (f.k === 0) P = this.pitcherPose(f, P);
      else if (f.k === 1) P = this.catcherPose(f);
      if (spd > .6 && f.k !== 0) { P = {}; if (this.ball.owner === f) P = { armL: L(.2, -.3, .8) }; }
      if (f.act === 'catch' && f.actT < .5) { P = Object.assign({}, P, { armL: L(.2, .75, .7), foreL: L(.05, .85, .5) }); }
      if (f.act === 'scoop' && f.actT < .45) { P = { lean: 45, drop: .3, armL: L(.15, -.75, .65), foreL: L(.05, -.6, .8), armR: L(.2, -.7, .6), thighR: L(.35, -.8, .5), thighL: L(.35, -.8, .5) }; }
      if (f.act === 'dive' && f.actT < 1.1) { P = { lean: 70, drop: .7, armL: L(.15, .3, 1), foreL: L(0, .3, 1), armR: L(.3, .2, .9), thighR: L(.1, -.3, -1), thighL: L(.1, -.4, -1) }; }
      if (f.act === 'throw' && f.actT < .5 && f.k !== 0) { const u = f.actT / .5; P = u < .45 ? { armR: L(.6, .35, -.6), foreR: L(.3, .9, -.2), armL: L(.1, .1, 1), lean: 5 } : { armR: L(-.2, -.4, 1), foreR: L(-.2, -.3, 1), armL: L(.6, -.6, -.2), lean: 28 }; }
      if (f.act === 'tag' && f.actT < .4) P = { lean: 35, drop: .25, armL: L(.1, -.7, .8), foreL: L(0, -.6, .9) };
      AP[k] = P; A.g.position.set(f.x, 0, f.z); A.g.rotation.y = f.ry; drive(A.C, dt, spd, k, { clip: spd > .6 ? undefined : 'idle' }); }
    // offense: batter and runners
    for (const r of this.runners) { if (r.out || r.scored) continue; const A = r.A, p = this.rPos(r), q = this.rPos({ u: clamp(r.u + (r.goal >= r.u ? .02 : -.02), 0, 4) }), mov = Math.abs(r.u - r.goal) > .001 && r.delay <= 0;
      if (mov) r.ry = Math.atan2(q[0] - p[0], q[1] - p[1]); else if (r.p !== this.batter || this.phase !== 'live') r.ry = lerpA(r.ry, Math.atan2(-p[0], -18 - p[1]), Math.min(1, dt * 3));
      const lead = !mov && this.phase !== 'live' && r.u >= 1 && r.u <= 3 ? .07 : 0; const pp = lead ? this.rPos({ u: r.u + lead }) : p;
      const k = 'rbr' + A.C._id; let P = {}; const toBag = mov ? Math.abs(r.goal - r.u) * B90 : 9; if (mov && toBag < 2.6 && r.goal >= 2 && (this.ball.throwing || this.ball.owner) && !this.jog) P = AP.slide; else if (!mov) P = lead ? { lean: 20, drop: .12, armR: L(.35, -.7, .2), armL: L(.35, -.7, .2), thighR: L(.3, -1, 0), thighL: L(.3, -1, 0) } : {};
      AP[k] = P; A.g.position.set(pp[0], 0, pp[1]); A.g.rotation.y = r.ry; drive(A.C, dt, mov ? r.v * (this.jog ? .55 : 1) : 0, k); }
    if (this.bA && this.bA.g.visible && !this.runners.some(r => r.A === this.bA)) this.batterPose(dt);
    // umpire: crouched behind the catcher
    const U = this.ACT.ump; if (U.g.visible) { AP.rbump = { lean: 30, drop: .32, armR: L(.25, -.85, .45), foreR: L(-.1, -.6, .7), armL: L(.25, -.85, .45), foreL: L(-.1, -.6, .7), thighR: L(.35, -.85, .4), thighL: L(.35, -.85, .4) };
      if (this.phase === 'post' && this.pitch && !this.pitch.swung && this.strikes && this.pt < .6 && this.lastCall !== this.pitch) AP.rbump = { armR: L(.6, .7, .2), foreR: L(-.3, .8, .2) }; drive(U.C, dt, 0, 'rbump', { clip: 'idle' }); }
    // the ball
    const B = this.ACT.ball, b = this.phase === 'pitch' || this.phase === 'post' ? this.ball : this.ball; B.position.set(b.x, b.y, b.z); const sh = this.ACT.shadow; sh.position.set(b.x, .02, b.z); sh.visible = B.visible; sh.scale.setScalar(clamp(1 - b.y / 40, .3, 1));
    this.trail(dt);
    // bats in hands
    for (const A of this.ACT.o) if (A.bat.visible) this.placeBat(A);
  }
  pitcherPose(f, P0) { const L = (o, u, f2) => [o, u, f2], t = this.phase === 'windup' ? this.pt / .95 : this.phase === 'pitch' ? 1 + this.pitch.t * 1.2 : 0, R = (this.T[this.ft].pit.throws || 'R') === 'R';
    const s = R ? 'R' : 'L', g = R ? 'L' : 'R', P = {};
    if (this.phase !== 'windup' && this.phase !== 'pitch' && this.phase !== 'aim') return { ['arm' + g]: L(.25, -.5, .6), ['fore' + g]: L(-.3, .4, .8), ['arm' + s]: L(.2, -.9, .2), lean: 6 };
    if (this.phase === 'aim' || t < .25) { P['arm' + s] = L(.15, -.6, .55); P['fore' + s] = L(-.65, .45, .55); P['arm' + g] = L(.15, -.6, .55); P['fore' + g] = L(-.65, .45, .55); P.lean = 4; f.ry = 0; }
    else if (t < .5) { const u = (t - .25) / .25; P['thigh' + g] = L(.05, lerp(-1, -.05, u), lerp(.1, 1, u)); P['shin' + g] = L(0, -1, lerp(0, .1, u)); P['arm' + s] = L(.15, -.5, .55); P['fore' + s] = L(-.65, .55, .5); P['arm' + g] = L(.15, -.5, .55); P['fore' + g] = L(-.65, .55, .5); f.ry = (R ? -1 : 1) * u * 1.25; }
    else if (t < .82) { const u = (t - .5) / .32; P['thigh' + g] = L(.15, lerp(-.05, -.55, u), lerp(1, .8, u)); P['shin' + g] = L(0, -1, .25); P['arm' + s] = L(.65, .3, -.6); P['fore' + s] = L(.3, .95, -.2); P['arm' + g] = L(.15, .1, 1); P['fore' + g] = L(0, .1, 1); P.lean = 4; f.ry = (R ? -1 : 1) * (1.25 - u * 1.25); }
    else if (t < 1.4) { const u = clamp((t - .82) / .2, 0, 1); P['arm' + s] = u < .4 ? L(.15, .5, 1) : L(-.35, -.7, .65); P['fore' + s] = u < .4 ? L(0, .2, 1) : L(-.3, -.6, .7); P['arm' + g] = L(.6, -.6, -.3); P.lean = lerp(10, 32, u); P['thigh' + s] = L(.1, -.6, -.75); P['shin' + s] = L(0, -.3, -1); P.drop = .12; f.ry = 0; }
    else { P['arm' + g] = L(.3, -.3, .7); P['fore' + g] = L(-.2, .5, .8); P.lean = 14; P.drop = .08; }
    return P; }
  catcherPose(f) { const L = (o, u, f2) => [o, u, f2]; const P = { lean: 18, drop: .52, thighR: L(.5, -.1, .85), shinR: L(.05, -1, -.2), thighL: L(.5, -.1, .85), shinL: L(.05, -1, -.2), armR: L(.3, -.8, .4), foreR: L(-.2, -.4, .8), armL: L(.25, -.05, 1), foreL: L(.05, .45, 1) };
    if (this.phase === 'live' || this.phase === 'trot') return { lean: 10 }; if ((this.phase === 'pitch' || this.phase === 'post') && this.pitch) { const dx = this.pitch.px * -1, dy = this.pitch.py - .7; P.armL = L(.25 + dx * .8, dy * 1.2, 1); } return P; }
  batterPose(dt) { const A = this.bA, side = this.side, L = (o, u, f) => [o, u, f]; const k = 'rbb' + A.C._id;
    const sw = this.swing && this.pitch && (this.phase === 'pitch' || this.phase === 'post' || this.phase === 'live') ? (this.pitch.t - (this.swing.ai ? this.swT : this.swing.t)) / .32 : -1; this.swU = sw;
    const back = side > 0 ? 'R' : 'L', front = side > 0 ? 'L' : 'R', wt = this.phase === 'windup' ? clamp(this.pt / .95, 0, 1) : 0, pt = this.phase === 'pitch' && this.pitch ? clamp(this.pitch.t / Math.max(.2, this.pitch.T), 0, 1) : 0;
    let P = { hip: 14, lean: 6, head: -10, drop: .2, ['arm' + back]: L(.45, -.15, -.15), ['fore' + back]: L(-.55, .75, .3), ['arm' + front]: L(-.25, -.3, .8), ['fore' + front]: L(-.65, .6, .3),
      ['thigh' + back]: L(.4, -.82, .3), ['shin' + back]: L(.12, -1, -.16), ['thigh' + front]: L(.4, -.82, .3), ['shin' + front]: L(.12, -1, -.16) }, turn = 0;
    if (wt > .45 || pt > 0) { const u = pt > 0 ? 1 : (wt - .45) / .55; // load: hands back, weight on the back leg, front knee tucks in
      P['arm' + back] = L(lerp(.45, .6, u), -.1, lerp(-.15, -.35, u)); P['thigh' + front] = L(lerp(.4, .15, u), lerp(-.82, -.7, u), lerp(.3, .55, u)); P['shin' + front] = L(.05, -1, -.1); }
    if (pt > .25) { const u = clamp((pt - .25) / .4, 0, 1); P['thigh' + front] = L(lerp(.15, .62, u), lerp(-.7, -.78, u), lerp(.55, .12, u)); P['shin' + front] = L(lerp(.05, .3, u), -1, -.05); } // stride toward the pitcher
    if (sw >= 0) { const u = clamp(sw, 0, 1.2); turn = clamp(u * 1.6, 0, 1.3);
      P['thigh' + front] = L(.6, -.8, .1); P['shin' + front] = L(.28, -1, -.05); P['thigh' + back] = L(lerp(.4, -.05, Math.min(1, u)), -.78, lerp(.3, .62, Math.min(1, u))); P['shin' + back] = L(lerp(.12, -.25, Math.min(1, u)), -1, lerp(-.16, -.45, Math.min(1, u))); // back knee drives through
      P['arm' + back] = u < .5 ? L(lerp(.45, -.3, u * 2), lerp(-.15, -.35, u * 2), lerp(-.15, .9, u * 2)) : L(-.6, lerp(-.35, .35, (u - .5) * 2), .6);
      P['fore' + back] = L(-.2, lerp(.2, .1, u), 1); P['arm' + front] = u < .5 ? L(lerp(-.25, .1, u * 2), -.3, .95) : L(lerp(.1, .7, (u - .5) * 2), lerp(-.3, .4, (u - .5) * 2), lerp(.95, .2, (u - .5) * 2)); P['fore' + front] = L(.1, .3, .9); P.lean = 8; P.hip = 10; }
    const bx = side > 0 ? -.82 : .82; A.g.position.set(bx, 0, -.05); A.g.rotation.y = side > 0 ? Math.PI / 2 + turn : -Math.PI / 2 - turn;
    AP[k] = P; drive(A.C, dt, 0, k, { clip: 'idle', look: sw >= 0 ? 0 : (side > 0 ? -.9 : .9) }); }
  placeBat(A) { const C = A.C, v = this._bv || (this._bv = new THREE.Vector3()), w = this._bw || (this._bw = new THREE.Vector3()); const hr = C.b.handR, hl = C.b.handL; if (!hr || !hl) return; hr.getWorldPosition(v); hl.getWorldPosition(w); v.add(w).multiplyScalar(.5);
    const bat = A.bat; bat.position.copy(v); const isB = A === this.bA && !this.runners.some(r => r.A === A), side = this.side || 1, u = isB ? this.swU ?? -1 : -1;
    // the bat points up and back in the stance, then sweeps flat through the zone and around
    let psi, el; if (!isB || u < 0) { psi = -1.95; el = 1.05; } else { const uu = clamp(u, 0, 1.25); psi = lerp(-1.95, 2.9, clamp(uu / 1.1, 0, 1)); el = uu < .5 ? lerp(1.05, .05, uu * 2) : lerp(.05, .7, (uu - .5) / .75); }
    const F = side > 0 ? 1 : -1, hx = Math.cos(psi) * F, hz = -Math.sin(psi); const d = this._bd || (this._bd = new THREE.Vector3()); d.set(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    bat.quaternion.setFromUnitVectors(UP, d); }
  trail(dt) { const T = this.ACT.trail, B = this.ball, a = T.geometry.attributes.position; const on = this.phase === 'pitch' || this.phase === 'live';
    if (!on) { T.visible = false; this._tr = null; return; } const pts = this._tr || (this._tr = []); pts.unshift([B.x, B.y, B.z]); if (pts.length > 14) pts.pop();
    for (let i = 0; i < 14; i++) { const p = pts[Math.min(i, pts.length - 1)]; a.setXYZ(i, p[0], p[1], p[2]); } a.needsUpdate = true; T.geometry.computeBoundingSphere(); T.visible = true; void dt; }

  /* ---------- camera ---------- */
  camStep(dt) { const cam = this.camera, tall = H() > W(), ph = this.phase, B = this.ball, v = this._cv || (this._cv = new THREE.Vector3()), l = this._cl || (this._cl = new THREE.Vector3());
    let fov = tall ? 60 : 42, k = Math.min(1, dt * 3), mode = this.camMode;
    const atBat = ph === 'pre' || ph === 'aim' || ph === 'windup' || ph === 'pitch' || ph === 'post';
    if (ph === 'end' || ph === 'switch') { const a = this.t * .06; v.set(Math.sin(a) * 70, 38, 30 + Math.cos(a) * 20); l.set(0, 0, -45); k = ph === 'switch' && this.pt < .1 ? 1 : k * .6; fov = tall ? 70 : 50; }
    else if (atBat) { const batView = (mode === 'auto' && this.userBats()) || mode === 'catcher' || (this.derby && mode !== 'tv');
      if (mode === 'high') { v.set(0, 9, 13); l.set(0, 0, -20); fov = tall ? 62 : 46; }
      else if (batView) { v.set(0, tall ? 2.25 : 2.3, tall ? 6.2 : 5.3); l.set(0, tall ? .55 : .72, -12); fov = tall ? 54 : 38; }
      else { v.set(2.1, 5.2, -46); l.set(0, 1.0, 0); fov = tall ? 17 : 9.5; }
      k = this.snap ? 1 : Math.min(1, dt * 6); }
    else { // follow the ball from behind home plate, rising for fly balls
      const bx = B.x, bz = B.z, r = Math.hypot(bx, bz); v.set(bx * .3, 7 + Math.min(32, r * .22) + B.y * .25, 15 + bz * .32); l.set(bx * .92, Math.min(B.y, 18) * .6, bz * .92); fov = tall ? 62 : 46; k = Math.min(1, dt * 3.2); if (this._wasAt) k = Math.min(1, dt * 2.4); }
    const bv = atBat && ((mode === 'auto' && this.userBats()) || mode === 'catcher' || (this.derby && mode !== 'tv')); this.ACT.ump.g.visible = !this.derby && !bv; if (this.F) ghost(this.F[1].A, bv);
    this._wasAt = atBat; if (this.snap) { this.snap = false; this.camP.copy(v); this.camL.copy(l); } else { this.camP.lerp(v, k); this.camL.lerp(l, k); }
    if (TEST && window.__camO) { const o = window.__camO; cam.position.set(...o.p); cam.lookAt(...o.l); if (o.fov) { cam.fov = o.fov; cam.updateProjectionMatrix(); } return; }
    cam.position.copy(this.camP); cam.lookAt(this.camL); const nf = lerp(cam.fov, fov, Math.min(1, dt * 5 + (Math.abs(cam.fov - fov) > 15 ? 1 : 0))); if (Math.abs(nf - cam.fov) > .01) { cam.fov = nf; cam.updateProjectionMatrix(); }
    this.PK.follow(this.camL.x, this.camL.z); }

  /* ---------- HUD ---------- */
  updHud() { const a = this.T[1], h = this.T[0];
    const set = (id, T, s) => { const e = $(id); e.style.borderColor = T.Tm.c1; e.querySelector('i').style.background = T.Tm.c1; e.querySelector('b').textContent = T.Tm.id; e.querySelector('span').textContent = s; };
    if (this.derby) { set('bgA', h, this.derby.hr); $('bgH').style.display = 'none'; $('bgI').textContent = 'HR'; $('bgC').textContent = (10 - this.derby.outs) + ' left'; $('bgO').style.display = 'none'; }
    else { $('bgH').style.display = ''; set('bgA', a, this.score[1]); set('bgH', h, this.score[0]); $('bgI').textContent = (this.top ? '▲' : '▼') + this.inn; $('bgC').textContent = this.balls + '-' + this.strikes; $('bgO').style.display = '';
      const o = $('bgO').children; for (let i = 0; i < 2; i++) o[i].className = this.outs > i ? 'on' : ''; }
    for (const b of [1, 2, 3]) $('b' + b).setAttribute('class', this.runners.some(r => !r.out && !r.scored && Math.round(r.u) === b && Math.abs(r.u - b) < .3) ? 'on' : '');
    const pit = this.T[this.ft].pit, bp = this.batter;
    $('piP').innerHTML = this.derby ? '' : `<b>P</b> ${pit.last} <span>${this.T[this.ft].pc} pitches</span>`;
    if (bp) { const s = this.stats[bp.id] || {}; $('piB').innerHTML = `<b>${bp.pos}</b> ${bp.last} <span>${s.ab || s.bb ? (s.h || 0) + '-' + (s.ab || 0) + (s.hr ? ', ' + s.hr + ' HR' : '') : 'AVG .' + String(Math.round(200 + bp.r.con * 1.2)).padStart(3, '0')}</span>`; }
    if (!this.derby) this.PK.board(a.Tm.id, h.Tm.id, this.ls.map((x, i) => i === this.bt && x.length < this.inn ? [...x, this.halfRuns] : x), this.inn, this.top, this.outs, a.Tm.c1, h.Tm.c1); }
  drawHud() { if (this.cfg.attract) return; const ph = this.phase, cam = this.camera, z = $('zone'), userB = this.userBats(), userP = this.userFields();
    const showZ = (userB || userP) && (ph === 'pre' || ph === 'aim' || ph === 'windup' || ph === 'pitch' || ph === 'post');
    z.style.display = showZ ? 'block' : 'none';
    const pr = this._pv || (this._pv = new THREE.Vector3()), sx = x => (x * .5 + .5) * W(), sy = y => (-y * .5 + .5) * H();
    if (showZ) { pr.set(-ZX, ZT, 0).project(cam); const x0 = sx(pr.x), y0 = sy(pr.y); pr.set(ZX, ZB, 0).project(cam); const x1 = sx(pr.x), y1 = sy(pr.y);
      Object.assign(z.style, { left: Math.min(x0, x1) + 'px', top: Math.min(y0, y1) + 'px', width: Math.abs(x1 - x0) + 'px', height: Math.abs(y1 - y0) + 'px' }); this.zoneScale = Math.abs(x1 - x0) / (ZX * 2) * (touch ? .9 : 1);
      const put = (el, x, y, on) => { el.style.display = on ? 'block' : 'none'; if (!on) return; pr.set(x, y, 0).project(cam); el.style.left = (sx(pr.x) - Math.min(x0, x1)) + 'px'; el.style.top = (sy(pr.y) - Math.min(y0, y1)) + 'px'; };
      const ps = this.pitch; const rad = (this.swing && this.swing.power ? .1 : .135) * (.8 + (this.batter ? this.batter.r.con : 70) / 100 * .35) * this.df.rad; const pe = $('pci'); pe.style.width = pe.style.height = (rad * 2 * this.zoneScale / (touch ? .9 : 1)) + 'px';
      put(pe, this.pci.x, this.pci.y, userB); put($('tgt'), this.aimT.x, this.aimT.y, userP && (ph === 'aim' || ph === 'windup')); put($('pdot'), this.lastDot ? this.lastDot.x : 0, this.lastDot ? this.lastDot.y : 0, !!this.lastDot && (ph === 'post' || ph === 'pre') && !!ps); }
    const m = $('meter'); const showM = userP && ph === 'windup'; m.style.display = showM ? 'block' : 'none'; if (showM) { const v = this.meterV >= 0 ? this.meterV : this.meter(); m.querySelector('i').style.height = (v * 100) + '%'; m.querySelector('b').style.bottom = '88%'; }
    const mph = $('pmph'); if (this.pitch && (ph === 'pitch' && this.pitch.t > this.pitch.T || ph === 'post')) { mph.style.display = 'block'; mph.textContent = `${this.pitch.mph} mph ${PITCHES[this.pitch.type].n}`; } else if (ph === 'aim' && userP) { mph.style.display = 'block'; mph.textContent = `Pitch: ${PITCHES[this.ptype].n}`; } else mph.style.display = 'none';
    this.buttons(); }
  buttons() { const ph = this.phase; let key = 'none', list = [], stick = false;
    if (this.cfg.attract || this.paused || ph === 'end') key = 'none';
    else if (this.userBats() && (ph === 'pre' || ph === 'windup' || ph === 'pitch' || ph === 'post')) { key = 'bat'; stick = true; list = [['power', 'POWER', '#b91c1c'], ['main', 'SWING', '#2563eb', 1]]; }
    else if (this.userBats() && ph === 'live' && !this.derby) { key = 'run'; list = [['back', '◀ BACK', '#334155'], ['adv', 'RUN ▶', '#16a34a', 1]]; }
    else if (this.userFields() && (ph === 'aim' || ph === 'windup')) { key = 'pit' + this.ptype + ph; stick = ph === 'aim'; list = [...['FB', 'SI', 'SL', 'CB', 'CH'].map((t, i) => ['n' + (i + 1), PITCHES[t].n.replace('ball', '').toUpperCase(), this.ptype === t ? '#ca8a04' : '#1e293b']), ['main', ph === 'windup' ? 'STOP' : 'PITCH', '#16a34a', 1]]; }
    else if (this.userFields() && ph === 'live') { if (this.ball.owner && this.F.includes(this.ball.owner)) { key = 'thr'; list = [['n4', 'HOME', '#7c2d12'], ['n3', '3RD', '#1e3a8a'], ['n2', '2ND', '#1e3a8a'], ['n1', '1ST', '#1e3a8a', 1]]; } else { key = 'fld'; stick = true; } }
    if (key === this.btnKey) return; this.btnKey = key; const box = $('rbacts'); box.innerHTML = ''; box.style.display = touch && list.length ? 'flex' : 'none'; box.className = key; this.P.show(stick);
    for (const [id, lab, col, big] of list) { const e = document.createElement('button'); e.className = 'ab' + (big ? ' big' : ''); e.textContent = lab; e.style.background = col; e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); e.classList.add('on'); this.act(id); }); const up = () => e.classList.remove('on'); e.addEventListener('pointerup', up); e.addEventListener('pointerleave', up); box.appendChild(e); } }
  endGame() { if (this.phase === 'end') return; this.phase = 'end'; this.pt = 0; hush(); const h = this.score[0], a = this.score[1];
    if (this.derby) { this.banner(`<small>HOME RUN DERBY</small>${this.derby.hr} HOME RUNS${this.derby.long ? `<br><span style="font-size:.42em">Longest: ${this.derby.long} feet</span>` : ''}`, 0); setTimeout(() => this.cfg.onEnd && this.cfg.onEnd({ derby: this.derby }), TEST && window.__sync ? 0 : 2600); return; }
    if (this.ls[1].length < this.ls[0].length) this.ls[1].push(0); while (this.ls[0].length < this.ls[1].length) this.ls[0].push(this.walkoff ? this.halfRuns : 0);
    const win = h > a ? 0 : 1, WT = this.T[win], LT = this.T[1 - win];
    const dec = T => { const sp = T.R.sp, s = this.stats[sp.id] || {}; return (s.outs || 0) >= Math.min(15, this.innings * 3 * .55) ? sp : T.used[T.used.length - 1]; };
    for (const T of this.T) { this.st(T.R.sp.id, { gs: 1 }); T.R.lineup.forEach(p => this.st(p.id, { gp: 1 })); }
    this.st(dec(WT).id, { w: 1 }); this.st(dec(LT).id, { l: 1 });
    this.banner(`<small>FINAL${this.inn > this.innings ? ' / ' + this.inn : ''}</small>${this.T[1].Tm.id} ${a} – ${h} ${this.T[0].Tm.id}`, 0); speak(`That's the ballgame. ${this.T[0].Tm.name} ${h}, ${this.T[1].Tm.name} ${a}.`, 2); this.PK.crowd.cheer(h > a ? 5 : 1);
    const res = { home: this.T[0].R.tid, away: this.T[1].R.tid, gh: h, ga: a, ot: null, extra: this.inn > this.innings ? this.inn : 0, ls: this.ls, stats: this.stats, hits: this.hits.slice(), errs: this.errs.slice(), innings: this.inn };
    setTimeout(() => this.cfg.onEnd && this.cfg.onEnd(res), TEST && window.__sync ? 0 : 3000); }
  dispose() { hush(); removeEventListener('keydown', this.onKey); document.removeEventListener('visibilitychange', this.onVis); $('gl').removeEventListener('pointerdown', this.onPD); removeEventListener('pointermove', this.onPM); removeEventListener('pointerup', this.onPU);
    this.P.show(false); ['pads'].forEach(i => { const e = $(i); e && e.remove(); }); const b = $('rbacts'); if (b) { b.innerHTML = ''; b.style.display = 'none'; } this.el.style.display = 'none'; this.banner('');
    for (const A of [...this.ACT.f, ...this.ACT.o]) { A.g.visible = false; A.bat.visible = false; } this.ACT.ball.visible = false; this.ACT.shadow.visible = false; this.ACT.trail.visible = false; }
}
const UP = new THREE.Vector3(0, 1, 0);
/* see-through catcher while you bat, so he never hides the pitch */
function ghost(A, on) { if (A._ghost === on) return; A._ghost = on; if (!A._mats) { A._mats = new Set(); A.g.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => A._mats.add(m)); }); }
  for (const m of A._mats) { if (m._op0 === undefined) { m._op0 = m.opacity; m._tr0 = m.transparent; } m.transparent = on ? true : m._tr0; m.opacity = on ? .28 : m._op0; m.depthWrite = !on; m.needsUpdate = true; } }
function lerpA(a, b, t) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }

/* the shared cast: 9 fielders, 4 hitters/runners, an umpire, the ball with its shadow and a short trail */
export function makeActors(G) { let id = 100; const mk = () => { const P = makeBB(G); P.C._id = id++; P.g.visible = false; return P; };
  const f = Array.from({ length: 9 }, mk), o = Array.from({ length: 4 }, mk), ump = mk();
  ump.C.mats.forEach(m => m.color.set('#1f2937')); ump.jm.color.set('#111827'); ump.pm.color.set('#4b5563'); ump.cm.color.set('#111827'); ump.glove.visible = false; ump.helmet.visible = false; ump.g.visible = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR * 1.7, 14, 10), new THREE.MeshStandardMaterial({ color: '#fafafa', roughness: .5, emissive: '#ffffff', emissiveIntensity: .25 })); ball.castShadow = true; G.scene.add(ball);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.09, 14), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .35, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; G.scene.add(shadow);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(new Array(42).fill(0), 3));
  const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45 })); trail.frustumCulled = false; trail.visible = false; G.scene.add(trail);
  return { f, o, ump, ball, shadow, trail }; }
export function startGame(G, PK, ACT, cfg) { return new Game(G, PK, ACT, cfg); }
