/* Rivals Football 27: one game in the stadium. Eleven on eleven: a playbook of runs and passes, routes, pass protection
   and pass rush, man and zone coverage, a quarterback who reads the field, ball flight with lead and catch or
   interception battles, tackling with jukes and spins, downs and distance, first downs, touchdowns, extra points
   and two-point tries, field goals, punts, kickoffs, sacks, safeties, penalties, a game clock, overtime and a commentator. */
import { THREE, drive, pads, tags, $, LS, TEST, tone as tone0, noise as noise0, clamp, lerp, touch, W as SW, H as SH, AP, camRel } from './play.js';
import { YD, FL, EZ, W, HW, HASH, makeFB, dressFB } from './rf27field.js';
import { addStats } from './r27data.js';

const MUTE = { on: false }, tone = (...a) => { if (!MUTE.on) tone0(...a); }, noise = (...a) => { if (!MUTE.on) noise0(...a); };
const VOICE = { v: null, last: 0 };
export function speak(t, pri = 1) { try { if (MUTE.on || !LS.get('r27Voice', true) || !window.speechSynthesis) return; const S = speechSynthesis, now = performance.now();
  if (S.speaking || S.pending) { if (pri < 2) return; S.cancel(); } else if (pri < 2 && now - VOICE.last < 2200) return;
  VOICE.last = now; const u = new SpeechSynthesisUtterance(String(t).replace(/[!]+/g, '!')); u.rate = pri >= 2 ? 1.15 : 1.06; u.pitch = pri >= 2 ? 1.05 : .95;
  if (!VOICE.v) { const vs = S.getVoices() || []; VOICE.v = vs.find(v => /^en[-_](US|CA)/i.test(v.lang) && /(Daniel|Alex|Fred|Aaron|Evan|Nathan|Tom|Google US English|Male)/i.test(v.name)) || vs.find(v => /^en[-_](US|CA|GB)/i.test(v.lang)) || null; }
  if (VOICE.v) u.voice = VOICE.v; S.speak(u); } catch (e) {} }
export function hush() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }

const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += Math.random(); return (u - 2) / .577; };
const ORD = ['', '1st', '2nd', '3rd', '4th'];
const QSEC = 900;
const DIFF = { rookie: { ai: -.14 }, pro: { ai: -.06 }, allstar: { ai: 0 }, superstar: { ai: .07 } };
/* routes: [forward m, inside m] from where the receiver lines up (inside = toward the ball) */
const R = { slant: [[2.5, 0], [11, 8]], go: [[45, -1]], post: [[11, 0], [32, 9]], corner: [[11, 0], [25, -9]], curl: [[11, 0], [9.2, 1.6]], out: [[9, 0], [9, -14]], dig: [[11, 0], [11, 16]],
  flat: [[1.5, 0], [4, -10]], seam: [[32, .5]], cross: [[5, 0], [8, 26]], fade: [[30, -3]], check: [[1, -3], [4.5, -7]], hitch: [[5.5, 0], [4.8, .5]], wheel: [[1, -7], [5, -10], [30, -10]] };
export const PLAYS = [
  { id: 'dive', n: 'HB Dive', em: '🏃', kind: 'run', form: 'uc', gap: 1.3, routes: { 2: 'block', 3: 'block', 4: 'block', 5: 'block' } },
  { id: 'offt', n: 'Off Tackle', em: '🏃', kind: 'run', form: 'uc', gap: 3.6, routes: { 2: 'block', 3: 'block', 4: 'block', 5: 'block' } },
  { id: 'toss', n: 'HB Toss', em: '💨', kind: 'run', form: 'uc', gap: 8.5, toss: true, routes: { 2: 'block', 3: 'block', 4: 'block', 5: 'block' } },
  { id: 'slants', n: 'Quick Slants', em: '⚡', kind: 'pass', form: 'sg', drop: 1.5, routes: { 2: 'slant', 3: 'slant', 4: 'flat', 5: 'hitch', 1: 'check' } },
  { id: 'curls', n: 'Curl Flats', em: '🎯', kind: 'pass', form: 'sg', drop: 2.5, routes: { 2: 'curl', 3: 'curl', 4: 'flat', 5: 'seam', 1: 'check' } },
  { id: 'verts', n: 'Four Verticals', em: '🚀', kind: 'pass', form: 'sg', drop: 3.5, routes: { 2: 'go', 3: 'go', 4: 'seam', 5: 'seam', 1: 'check' } },
  { id: 'postc', n: 'Post Corner', em: '📐', kind: 'pass', form: 'sg', drop: 3, routes: { 2: 'post', 3: 'corner', 4: 'out', 5: 'dig', 1: 'check' } },
  { id: 'mesh', n: 'Mesh Cross', em: '✖️', kind: 'pass', form: 'sg', drop: 2.5, routes: { 2: 'go', 3: 'curl', 4: 'cross', 5: 'cross', 1: 'wheel' } },
  { id: 'boot', n: 'PA Boot', em: '🎭', kind: 'pass', form: 'uc', pa: true, drop: 3, routes: { 2: 'post', 3: 'corner', 4: 'dig', 5: 'cross', 1: 'block' } },
  { id: 'screen', n: 'HB Screen', em: '🪤', kind: 'pass', form: 'sg', screen: true, drop: 2, routes: { 2: 'go', 3: 'go', 4: 'slant', 5: 'block', 1: 'screen' } },
];
export const DPLAYS = [
  { id: 'c1', n: 'Cover 1 Man', em: '🔒', cov: 'man', deep: 1 },
  { id: 'c2', n: 'Cover 2 Zone', em: '🧱', cov: 'c2' },
  { id: 'c3', n: 'Cover 3 Zone', em: '🛡️', cov: 'c3' },
  { id: 'blitz', n: 'Blitz', em: '🔥', cov: 'man', blitz: [4, 6], deep: 0 },
  { id: 'run', n: 'Run Stop', em: '🪨', cov: 'man', box: true, deep: 1 },
  { id: 'prev', n: 'Prevent', em: '🏰', cov: 'prev', rush3: true },
];
const ZONES = { // [forward m, lateral m from the ball] for slots 4..10 (LBs, CBs, Ss)
  c2: { 4: [8, -6], 5: [10, 0], 6: [8, 6], 7: [5, -14], 8: [5, 14], 9: [17, -9], 10: [17, 9] },
  c3: { 4: [7, -9], 5: [9, 0], 6: [7, 9], 7: [15, -15], 8: [15, 15], 9: [19, 0], 10: [7, 15] },
  prev: { 4: [12, -8], 5: [14, 0], 6: [12, 8], 7: [20, -16], 8: [20, 16], 9: [26, -6], 10: [26, 6], 3: [9, 0] },
};
const OSLOT = ['QB', 'RB', 'WR', 'WR', 'WR', 'TE', 'OL', 'OL', 'OL', 'OL', 'OL'], DSLOT = ['DL', 'DL', 'DL', 'DL', 'LB', 'LB', 'LB', 'CB', 'CB', 'S', 'S'];

function hud() { let el = $('fbhud'); if (el) return el;
  el = document.createElement('div'); el.id = 'fbhud'; el.innerHTML = `
  <div id="bug"><div class="tm" id="bgA"><i></i><b>AWY</b><span>0</span></div><div class="tm" id="bgH"><i></i><b>HOM</b><span>0</span></div><div class="clk"><b id="bgQ">1st</b><span id="bgT">15:00</span></div><div class="dd" id="bgD">1st & 10</div><div class="spot" id="bgS">OWN 25</div></div>
  <div id="tick"></div><div id="ban"></div><div id="pc"></div><div id="kmeter"><i></i><b></b></div><div id="fbacts"></div><button id="pauseB" title="Pause">II</button>`;
  document.body.appendChild(el); return el; }

export class Game {
  constructor(G, ST, ACT, cfg) {
    this.G = G; this.ST = ST; this.ACT = ACT; this.cfg = cfg; this.camera = G.camera; this.df = DIFF[cfg.diff || 'pro']; this.user = cfg.user ?? null; MUTE.on = !!cfg.attract;
    this.qlen = cfg.qlen || 5; this.A = 15 / this.qlen; this.el = hud(); this.el.style.display = cfg.attract ? 'none' : '';
    this.U = [cfg.home, cfg.away]; this.score = [0, 0]; this.qs = [[0, 0, 0, 0], [0, 0, 0, 0]]; this.stats = {}; this.tot = [{ yds: 0, fd: 0, to: 0, py: 0, ry: 0 }, { yds: 0, fd: 0, to: 0, py: 0, ry: 0 }];
    this.q = 1; this.clock = QSEC; this.dir = [1, -1]; this.t = 0; this.pt = 0; this.phase = 'wait'; this.paused = false; this.events = []; this.running = false;
    this.ball = { x: 0, y: .3, z: 0, owner: null, air: null, loose: null }; this.camP = new THREE.Vector3(0, 10, 20); this.camL = new THREE.Vector3(); this.snapCam = true; this.camMode = LS.get('rf27Cam', 'auto');
    ST.setTeams(this.U[0].T, this.U[1].T); for (const A of [...ACT.o, ...ACT.d]) A.g.visible = false; ACT.ball.visible = true;
    this.P = pads({ stick: true, buttons: [] }); this.btnKey = ''; this.tg = tags(); this.rTags = [1, 2, 3, 4, 5].map(() => this.tg.make('rcv')); this.uTag = this.tg.make('me');
    this.onKey = e => { if (e.repeat || cfg.attract) return; const c = e.code; if (c === 'KeyP' || c === 'Escape') return this.togglePause(); if (this.paused) return; if (c === 'KeyV') return this.cycleCam();
      if (/^Digit[1-9]$/.test(c)) this.act('n' + c.slice(5)); else if (c === 'Space' || c === 'Enter') this.act('main'); else if (c === 'KeyJ') this.act('juke'); else if (c === 'KeyK') this.act('spin'); else if (c === 'KeyE') this.act('switch'); else if (c === 'ShiftLeft' || c === 'ShiftRight') this.sprint = true; };
    this.onKeyUp = e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.sprint = false; };
    addEventListener('keydown', this.onKey); addEventListener('keyup', this.onKeyUp);
    this.onVis = () => { if (document.hidden && !this.paused && !cfg.attract && this.phase !== 'end') this.togglePause(); }; document.addEventListener('visibilitychange', this.onVis);
    $('pauseB').onclick = () => this.togglePause(); this.gp = { prev: {} };
    this.kicking = Math.random() < .5 ? 0 : 1; this.openKick = this.kicking; this.kickoff(this.kicking, true);
    if (!cfg.attract) this.say(`Welcome to ${this.U[0].T.city}! The ${this.U[0].T.name} host the ${this.U[1].T.name}.`, 3.5, 1);
  }
  st(p, s) { if (p) addStats(this.stats, p.id, s); }
  name(p) { return p ? p.first + ' ' + p.last : ''; } last(p) { return p ? p.last : ''; }
  say(t, sec = 3, pri = 0) { if (!t || this.cfg.attract) return; if (pri) speak(t, pri); const e = $('tick'); e.textContent = t; e.style.opacity = 1; clearTimeout(this._st); this._st = setTimeout(() => { e.style.opacity = 0; }, sec * 1000); this.events.push(t); }
  banner(h, sec = 2) { if (this.cfg.attract) return; const e = $('ban'); e.innerHTML = h; e.style.display = h ? 'block' : 'none'; clearTimeout(this._bt); if (h && sec) this._bt = setTimeout(() => { e.style.display = 'none'; }, sec * 1000); }
  togglePause() { if (this.phase === 'end') return; this.paused = !this.paused; if (this.paused) hush(); if (this.cfg.onPause) this.cfg.onPause(this.paused); }
  cycleCam() { const L = ['auto', 'tv', 'high']; this.camMode = L[(L.indexOf(this.camMode) + 1) % L.length]; LS.set('rf27Cam', this.camMode); this.say('Camera: ' + this.camMode, 1.2); }
  userOff() { return this.user != null && this.user === this.off; } userDef() { return this.user != null && this.user === 1 - this.off; }
  goalX(team) { return this.dir[team] * FL / 2; }
  yardOf(x, team) { return Math.round((x * this.dir[team] + FL / 2) / YD); }   // yards from that team's own goal line
  spotText() { const y = this.yardOf(this.los, this.off); return y === 50 ? '50' : y < 50 ? `OWN ${y}` : `OPP ${100 - y}`; }

  /* ---------- kicks ---------- */
  kickoff(team, first) { // team kicks to the other one
    this.phase = 'kick'; this.pt = 0; this.kickTeam = team; const rec = 1 - team, dk = this.dir[team];
    const x0 = -dk * FL / 2 + dk * 35 * YD, land = dk * (FL / 2 + rand(-3, 6) * YD), tb = Math.random() < .62;
    this.kick = { x0, z0: 0, x1: land, z1: rand(-8, 8), T: 3.6, h: 22, rec, tb, ret: tb ? 25 : clamp(Math.round(rand(14, 36) + (Math.random() < .08 ? rand(10, 25) : 0)), 8, 60), td: !tb && Math.random() < .012 };
    this.hideAll(); this.setupKickers(team, x0, land);
    if (!first) this.say(`${this.U[team].T.name} kick off.`, 2);
    this.snapCam = true; this.updHud();
  }
  setupKickers(team, x0, land) { const k = this.ACT.o[0], r = this.ACT.d[0], dk = this.dir[team], K = this.U[team], Rr = this.U[1 - team];
    dressFB(k, K.T, team === 0, K.K.num, K.K.last); dressFB(r, Rr.T, team === 1, Rr.RB.num, Rr.RB.last); k.g.visible = r.g.visible = true;
    this.kk = { A: k, x: x0 - dk * 6, z: 0, ry: dk > 0 ? Math.PI / 2 : -Math.PI / 2 }; this.kr = { A: r, x: land - dk * 3, z: this.kick ? this.kick.z1 : 0, ry: dk > 0 ? -Math.PI / 2 : Math.PI / 2 };
    // the rest of both teams line up for the kick
    k._who = r._who = ''; for (let i = 1; i < 11; i++) { const a = this.ACT.o[i], b = this.ACT.d[i], pa = K.all[(i * 3) % K.all.length], pb = Rr.all[(i * 3) % Rr.all.length]; dressFB(a, K.T, team === 0, pa.num, pa.last); dressFB(b, Rr.T, team === 1, pb.num, pb.last); a._who = b._who = ''; a.g.visible = b.g.visible = true;
      a.g.position.set(x0 - dk * .5, 0, -22 + i * 4); a.g.rotation.y = this.kk.ry; b.g.position.set(x0 + dk * (12 + (i % 3) * 8), 0, -20 + i * 3.6); b.g.rotation.y = this.kr.ry; a._run = 0; b._run = 0; } }
  kickStep(dt) { const K = this.kick, dk = this.dir[this.kickTeam], B = this.ball, kk = this.kk;
    if (this.pt < 1) { kk.x = lerp(K.x0 - dk * 6, K.x0, this.pt); B.x = K.x0; B.y = .25; B.z = 0; }
    else { const u = Math.min(1, (this.pt - 1) / K.T); B.x = lerp(K.x0, K.x1, u); B.z = lerp(K.z0, K.z1, u); B.y = .25 + K.h * 4 * u * (1 - u); if (this.pt - dt < 1) { noise(.06, .2); tone(180, .1, 'sine', .06); } }
    // coverage team runs down, return team turns to block
    for (let i = 1; i < 11; i++) { const a = this.ACT.o[i], b = this.ACT.d[i]; if (this.pt > 1) { a.g.position.x += dk * 8.5 * dt; a._run = 8.5; b.g.position.x -= dk * 3 * dt * (this.pt > 2.5 ? 1 : 0); b._run = this.pt > 2.5 ? 3 : 0; } }
    if (this.pt > 1 + K.T * .96) { this.kr.x = B.x; this.kr.z = B.z; }
    this.poseKickers(dt);
    if (this.pt > 1 + K.T + .5) { const rec = K.rec; this.off = rec;
      if (K.td) { this.say(`${this.last(this.U[rec].RB)} takes it all the way back! Kickoff return touchdown!`, 3.5, 2); this.score1(rec, 6, 'Kick return TD'); this.st(this.U[rec].RB, { krtd: 1 }); this.afterTD(rec); return; }
      this.los = -this.dir[rec] * FL / 2 + this.dir[rec] * K.ret * YD; this.ballZ = 0; this.down = 1; this.setFirst();
      this.say(K.tb ? 'Touchback.' : `${this.last(this.U[rec].RB)} returns it to the ${K.ret > 50 ? 'opposing ' + (100 - K.ret) : K.ret}.`, 2.4, 1);
      this.toCall(); } }
  poseKickers(dt) { const kk = this.kk, kr = this.kr; for (const o of [kk, kr]) { o.A.g.position.set(o.x, 0, o.z); o.A.g.rotation.y = o.ry; }
    AP.fbk = this.pt > .85 && this.pt < 1.3 ? AP.kick : {}; drive(kk.A.C, dt, this.pt < 1 ? 6 : 0, 'fbk'); drive(kr.A.C, dt, 0, 'none', { clip: 'idle' });
    for (let i = 1; i < 11; i++) { const a = this.ACT.o[i], b = this.ACT.d[i]; drive(a.C, dt, a._run || 0, 'none'); drive(b.C, dt, b._run || 0, 'none'); } }
  hideAll() { for (const A of [...this.ACT.o, ...this.ACT.d]) A.g.visible = false; this.ACT.ball.visible = true; this.ST.los.visible = this.ST.first.visible = false; }
  setFirst() { const d = this.dir[this.off], fx = this.los + d * 10 * YD; this.goalToGo = fx * d >= FL / 2; this.firstX = this.goalToGo ? d * FL / 2 : fx; }
  toCall() { this.phase = 'call'; this.pt = 0; this.oPlay = null; this.dPlay = null; this.hideTags(); this.snapCam = true; this.ballZ = clamp(this.ballZ || 0, -HASH, HASH); this.lineUp(null, null); this.updHud();
    if (this.running && !this.cfg.attract) { this.clock -= 26; if (this.clock < 0) this.clock = 0; } this.showCall(); }

  /* ---------- play calling ---------- */
  showCall() { const pc = $('pc'); const uo = this.userOff(), ud = this.userDef(); this.aiCall();
    if (this.cfg.attract || (!uo && !ud)) { pc.style.display = 'none'; return; }
    const list = uo ? this.offList() : DPLAYS; pc.innerHTML = `<div class="hd">${uo ? 'Your play' : 'Your defence'} · ${ORD[this.down]} & ${this.goalToGo ? 'Goal' : Math.max(1, Math.round((this.firstX - this.los) * this.dir[this.off] / YD))} · ${this.spotText()}</div><div class="grid">${list.map((p, i) => `<button data-i="${i}"><em>${p.em}</em>${p.n}<small>${i + 1}</small></button>`).join('')}</div>${uo && this.down === 4 ? '' : ''}`;
    pc.style.display = 'block'; pc.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.pickPlay(+b.dataset.i); }; }
  offList() { const L = PLAYS.slice(); if (this.down === 4 || this.yardOf(this.los, this.off) >= 55) { L.push({ id: 'fg', n: 'Field Goal', em: '🥅', kind: 'fg' }); } if (this.down === 4 || this.down === 3) L.push({ id: 'punt', n: 'Punt', em: '🦶', kind: 'punt' }); return L; }
  pickPlay(i) { if (this.phase !== 'call') return; if (this.userOff()) { const p = this.offList()[i]; if (!p) return; this.oPlay = p; } else if (this.userDef()) { const p = DPLAYS[i]; if (!p) return; this.dPlay = p; } $('pc').style.display = 'none'; this.startPre(); }
  aiCall() { const d = this.down, togo = (this.firstX - this.los) * this.dir[this.off] / YD, yl = this.yardOf(this.los, this.off), fgd = 100 - yl + 17;
    const lead = this.score[this.off] - this.score[1 - this.off], late = this.q >= 4 && this.clock < 240;
    let o; if (d === 4 && !(late && lead < 0)) { if (fgd <= 54 && yl > 55) o = { id: 'fg', n: 'Field Goal', em: '🥅', kind: 'fg' }; else if (togo <= 1.5 && yl > 45) o = PLAYS[0]; else o = { id: 'punt', n: 'Punt', em: '🦶', kind: 'punt' }; }
    else { const passW = d === 1 ? .48 : d === 2 ? (togo > 6 ? .62 : .42) : togo > 3 ? .85 : .45; const pool = Math.random() < passW + (late && lead < 0 ? .3 : 0) ? PLAYS.filter(p => p.kind === 'pass') : PLAYS.filter(p => p.kind === 'run'); o = pick(pool); if (togo > 12 && o.id === 'slants') o = PLAYS[5]; }
    if (!this.userOff()) this.oPlay = o;
    let dp = d === 3 && togo > 7 ? pick([DPLAYS[0], DPLAYS[2], DPLAYS[1], DPLAYS[3]]) : togo < 3 ? pick([DPLAYS[4], DPLAYS[0], DPLAYS[3]]) : pick(DPLAYS.slice(0, 5)); if (late && lead > 8) dp = DPLAYS[5];
    if (!this.userDef()) this.dPlay = dp;
    if (!this.userOff() && !this.userDef()) this.startPreT = .6; else if (this.userOff()) this.dPlay = this.dPlay || dp; else this.oPlay = this.oPlay || o; }
  startPre() { if (!this.oPlay || !this.dPlay) return; const k = this.oPlay.kind; if (k === 'fg') return this.fieldGoal(); if (k === 'punt') return this.punt();
    this.phase = 'pre'; this.pt = 0; this.lineUp(this.oPlay, this.dPlay); this.say(this.userDef() ? '' : `${this.oPlay.n}.`, 1.4); this.updHud(); }

  /* ---------- lining up ---------- */
  mkP(side, k, p, A, x, z) { const o = { side, k, role: side === 'o' ? OSLOT[k] : DSLOT[k], p, A, x, z, vx: 0, vz: 0, ry: 0, top: 4.8 + (p.r.spd || 60) * .05, eng: null, free: 0, stun: 0, down: 0, tc: 0, act: '', actT: 0, route: null, ri: 0, man: null, zone: null, rush: false, hist: [] }; return o; }
  lineUp(op, dp) {
    const d = this.dir[this.off], O = this.U[this.off], Df = this.U[1 - this.off], bz = this.ballZ || 0, L = this.los, ow = this.off === 0, dw = !ow, side = d;
    const cz = z => clamp(z, -HW + 1.2, HW - 1.2), sg = op && op.form === 'sg';
    const os = [[O.QB, sg ? 4.6 : 1.0, 0], [O.RB, sg ? 4.6 : 6.3, sg ? 1.2 : 0], [O.WR[0], .5, -18.5], [O.WR[1], 1.2, 17], [O.WR[2], 1.2, -9.5], [O.TE, .6, 3.9], [O.OL[0], .5, -2.7], [O.OL[1], .4, -1.35], [O.OL[2], .3, 0], [O.OL[3], .4, 1.35], [O.OL[4], .5, 2.7]];
    this.O = os.map(([p, back, lat], k) => { const A = this.ACT.o[k]; if (A._who !== p.id + ow) { dressFB(A, O.T, ow, p.num, p.last); A._who = p.id + ow; } A.g.visible = true; const o = this.mkP('o', k, p, A, L - d * back, cz(bz + side * lat)); o.ry = d > 0 ? Math.PI / 2 : -Math.PI / 2; return o; });
    const box = dp && dp.box, wr = this.O.slice(2, 5).sort((a, b) => a.z - b.z);
    const ds = [[Df.DL[0], 1.0, -3.7], [Df.DL[1], 1.0, -.9], [Df.DL[2], 1.0, 1.0], [Df.DL[3], 1.0, 3.8], [Df.LB[0], 4.6, -4], [Df.LB[1], box ? 3.6 : 4.8, 0], [Df.LB[2], 4.6, 4], [Df.CB[0], 6, null, wr[0]], [Df.CB[1], 6, null, wr[wr.length - 1]], [Df.S[0], box ? 5 : 12, -7], [Df.S[1], 13, 7]];
    this.D = ds.map(([p, dep, lat, mark], k) => { const A = this.ACT.d[k]; if (A._who !== p.id + dw) { dressFB(A, Df.T, dw, p.num, p.last); A._who = p.id + dw; } A.g.visible = true; const z = mark ? mark.z : cz(bz + side * lat); const o = this.mkP('d', k, p, A, L + d * dep, z); o.ry = d > 0 ? -Math.PI / 2 : Math.PI / 2; return o; });
    this.all = [...this.O, ...this.D]; this.carrier = null; this.qb = this.O[0];
    Object.assign(this.ball, { x: L, y: .25, z: bz, owner: null, air: null, loose: null }); this.ACT.ball.visible = true;
    this.ST.los.visible = true; this.ST.los.position.x = L; this.ST.first.visible = !this.goalToGo; this.ST.first.position.x = this.firstX;
    this.ctrlD = this.userDef() ? this.D[5] : null;
  }

  /* ---------- the snap and the play ---------- */
  snap() { if (this.phase !== 'pre') return; const op = this.oPlay, dp = this.dPlay, d = this.dir[this.off];
    // a rare jump before the snap
    if (!this.cfg.attract && Math.random() < .012) { const off = Math.random() < .55; this.penalty(off ? 'False start' : 'Offside', off ? -5 : 5, off ? this.O[6 + Math.floor(Math.random() * 5)].p : this.D[Math.floor(Math.random() * 4)].p, true); return; }
    this.phase = 'live'; this.lt = 0; this.running = true; this.qbRun = false; this.paFake = false; this.readT = 0; this.throwTo = null; this.play = { op, dp, yds: 0, type: '', sacked: false, thrown: false, by: null, deepOK: Math.random() < .13 + (this.down >= 3 && (this.firstX - this.los) * this.dir[this.off] > 9 ? .2 : 0) }; tone(220, .05, 'square', .03);
    const QB = this.O[0], RB = this.O[1], L = this.los, bz = this.ballZ;
    this.ball.owner = QB; this.carrier = QB; this.qbT = 0; this.throwAt = 0;
    // offense assignments
    for (const o of this.O) { const r = op.routes[o.k]; o.route = null; o.ri = 0; o.block = o.role === 'OL' || r === 'block';
      if (r && R[r]) { const inside = Math.sign(bz - o.z) || (o.k === 1 ? d : 1); o.route = R[r].map(([f, i]) => [L + d * f + (o.k === 1 ? -d * (o.x - L) * 0 : 0), clamp(o.z + inside * i, -HW + .8, HW - .8)]); if (o.k === 1) o.route = R[r].map(([f, i]) => [L + d * f, clamp(o.z + d * i * -1, -HW + .8, HW - .8)]); }
      if (r === 'screen') o.route = [[L - d * 3.5, clamp(bz - d * 7, -HW + 2, HW - 2)]]; }
    if (op.kind === 'run') { const g = op.gap * (Math.random() < .5 ? 1 : -1); this.gap = g; RB.route = op.toss ? [[L - d * 4.5, bz + d * g * .7], [L + d * 1, bz + d * g * 1.1]] : [[L - d * 2.6, bz + d * g * .25], [L + d * 1.2, bz + d * g]]; RB.block = false; this.handT = op.toss ? .35 : .62; }
    // defense assignments: rushers, man marks and zones
    const elig = this.O.filter(o => o.route && o.k !== 0), rush = new Set([0, 1, 2, 3]); if (dp.blitz) dp.blitz.forEach(k => rush.add(k)); if (dp.rush3) rush.delete(3);
    for (const df of this.D) { df.rush = rush.has(df.k); df.man = null; df.zone = null; }
    if (dp.cov === 'man') { const wr = this.O.slice(2, 5).sort((a, b) => a.z - b.z); this.D[7].man = wr[0]; this.D[8].man = wr[wr.length - 1]; const slot = wr[1];
      const left = [this.D[9], this.D[10], this.D[4], this.D[5], this.D[6]].filter(x => !x.rush); const marks = [slot, this.O[5], this.O[1]];
      if (dp.deep && left.length > marks.length) { const fs = left.shift(); fs.zone = [19, 0]; } marks.forEach((m, i) => { if (left[i]) left[i].man = m; }); left.slice(marks.length).forEach(x => { x.zone = [9, 0]; }); }
    else { const Z = ZONES[dp.cov]; for (const df of this.D) if (!df.rush && Z[df.k]) df.zone = Z[df.k]; else if (!df.rush) df.zone = [9, 0]; if (dp.rush3) { this.D[3].zone = Z[3]; this.D[3].rush = false; } }
    // blockers pick rushers
    if (dp.blitz && op.kind !== 'run' && !op.screen && !op.pa) { RB.block = true; RB.route = null; } // the back stays in to pick up the blitz
    const rushers = this.D.filter(x => x.rush), blockers = this.O.filter(o => o.block); for (const b of blockers) b.mark = null;
    for (const r of rushers) { let best = null, bd = 9; for (const b of blockers) { if (b.mark) continue; const dd = Math.abs(b.z - r.z); if (dd < bd) { bd = dd; best = b; } } if (best) best.mark = r; }
    if (op.pa) { this.say('Play action…', 1.2); } this.updHud(); }
  live(dt) {
    this.lt += dt; const d = this.dir[this.off], B = this.ball, QB = this.O[0], op = this.play.op; if (this.clock > 0) this.clock = Math.max(0, this.clock - dt * this.A);
    for (const o of this.all) { o.hist.push([this.lt, o.x, o.z]); if (o.hist.length > 24) o.hist.shift(); o.tc -= dt; o.stun -= dt; o.down -= dt; o.free -= dt; o.actT += dt; if (o.juke > 0) o.juke -= dt; if (o.spin > 0) o.spin -= dt; if (o.stumble > 0) o.stumble -= dt; }
    // the handoff / pitch
    if (op.kind === 'run' && B.owner === QB && this.lt >= this.handT) { const RB = this.O[1]; if (op.toss) this.throwBall(QB, RB, true); else if (Math.hypot(RB.x - QB.x, RB.z - QB.z) < 1.6) { B.owner = RB; this.carrier = RB; this.play.type = 'run'; } }
    if (op.pa && this.lt > .5 && this.lt < .6 && !this.paFake) { this.paFake = true; }
    // everyone moves
    for (const o of this.all) this.think(o, dt);
    this.separate();
    for (const o of this.all) this.move(o, dt);
    this.blocks(dt);
    // ball
    if (B.air) this.flight(dt); else if (B.owner) { const h = this.handPos(B.owner); B.x = h.x; B.y = h.y; B.z = h.z; }
    // QB decisions (AI or the player's taps)
    if (B.owner === QB && this.carrier === QB && !B.air && op.kind !== 'run') this.qbThink(dt);
    // tackles, sacks, sideline and goal line
    const c = this.carrier; if (c && !B.air) { this.tackles(c); if (this.phase !== 'live') return;
      const ct = c.side === 'o' ? this.off : 1 - this.off, cd = this.dir[ct];
      if (Math.abs(c.z) > HW) return this.dead('oob', c);
      if (c.x * cd >= FL / 2 && B.owner === c) return this.touchdown(c, ct);
      if (c.x * cd < -FL / 2 - EZ + .5) return this.dead('oob', c); }
    if (this.lt > 30) this.dead('tackle', this.carrier || QB);
  }
  think(o, dt) { const d = this.dir[this.off], B = this.ball, c = this.carrier, L = this.los, QB = this.O[0], op = this.play.op;
    o.tx = o.x; o.tz = o.z; o.thr = 1; if (o.down > 0 || o.stun > 0) { o.thr = 0; return; }
    const realRun = c && (c !== QB || this.qbRun || op.kind === 'run' || this.play.thrown), defending = realRun && o.side !== c.side && !B.air;
    // the player's own man
    const um = this.uMove; if (o === this.ctrlD && um) { o.tx = o.x + um.x * 4; o.tz = o.z + um.z * 4; o.thr = this.sprint ? 1.08 : 1; return; }
    if (o === c && this.userOff() && um && !B.air) { o.tx = o.x + um.x * 4; o.tz = o.z + um.z * 4; o.thr = this.sprint ? 1.08 : .97; return; }
    if (o === c && B.owner === o && o.k === 1 && op.kind === 'run' && o.route && o.ri < o.route.length && !(this.userOff() && um)) { const w = o.route[o.ri]; o.tx = w[0]; o.tz = w[1]; if (Math.hypot(w[0] - o.x, w[1] - o.z) < 1.2) o.ri++; return; }
    if (o === c && B.owner === o && !(o === QB && this.play.type !== 'run' && !this.qbRun)) { this.runAI(o); return; }
    if (c && c.side === 'd' && o.side === 'd' && o !== c && realRun) { const r = this.nearestFoe(o, c, 8); if (r) { o.tx = r.x; o.tz = r.z; } else { o.tx = c.x - d * 3; o.tz = c.z; } o.thr = .95; return; }
    if (defending && (o.side === 'd' || c.side === 'd')) { // chase the ball carrier
      if (o.eng) return; if (o.side === 'd' && this.lt < .45 && !o.rush && op.kind === 'run') return; const dd = Math.hypot(c.x - o.x, c.z - o.z), lead = clamp(dd / o.top * 1.1, 0, 1.6); o.tx = c.x + c.vx * lead; o.tz = c.z + c.vz * lead; o.thr = 1; return; }
    if (o.side === 'o') {
      if (o === QB) { if (op.kind === 'run') { o.tx = L - d * (op.toss ? 1.5 : 2.2); o.tz = this.ballZ; } else if (!this.qbRun) { const drop = op.pa ? 0 : op.drop || 3; let tx = L - d * ((op.form === 'sg' ? 4.6 : 1) + drop), tz = this.ballZ; if (op.pa) { tx = L - d * 5.5; tz = this.ballZ + d * (this.lt > .8 ? 7 : 0); } o.tx = tx; o.tz = tz; o.thr = .8; } return; }
      if (B.air && B.air.to === o) { o.tx = B.air.x1; o.tz = B.air.z1; return; }
      if (c && c !== QB && c.side === 'o' && o !== c && (o.k >= 2)) { // block for the runner
        const r = this.nearestFoe(o, c, 7); if (r) { o.tx = r.x - (r.x - c.x) * .3; o.tz = r.z - (r.z - c.z) * .3; } else { o.tx = c.x + d * 4; o.tz = o.z; } o.thr = .9; return; }
      if (o.block) { const m = o.mark && !o.mark.down ? o.mark : op.kind === 'run' ? this.nearestFoe(o, null, 7) : this.nearestFoe(o, null, 5, true); if (op.kind === 'run') { if (m) { o.tx = m.x; o.tz = m.z; } else { o.tx = o.x + d * 2; o.tz = o.z; } }
        else if (m) { const q = QB; const dx = q.x - m.x, dz = q.z - m.z, l = Math.hypot(dx, dz) || 1; o.tx = m.x + dx / l * .9; o.tz = m.z + dz / l * .9; } else { o.tx = L - d * 1.6; o.tz = o.z; } o.thr = .85; return; }
      if (o.route) { const w = o.route[Math.min(o.ri, o.route.length - 1)]; o.tx = w[0]; o.tz = w[1]; if (Math.hypot(w[0] - o.x, w[1] - o.z) < 1 && o.ri < o.route.length) o.ri++; if (o.ri >= o.route.length) { o.thr = .35; const last = o.route[o.route.length - 1]; o.tx = last[0] + d * (o.route.length === 1 ? 20 : 0); } return; }
      return; }
    // defense before the ball is caught or handed off
    if (o.rush) { if (o.eng && o.free <= 0) return; const t = c || QB; o.tx = t.x; o.tz = t.z; o.thr = 1; return; }
    if (B.air && Math.hypot(B.air.x1 - o.x, B.air.z1 - o.z) < 12 && B.air.t > .34 + (1 - (o.p.r.cov || 60) / 100) * .3) { o.tx = B.air.x1; o.tz = B.air.z1; o.thr = 1; return; }
    if (o.man) { const m = o.man, del = .07 + (1 - (o.p.r.cov + this.df.ai * 100 * (this.userOff() ? 1 : 0)) / 100) * .3, h = this.histAt(m, this.lt - del); const deep = (m.x - L) * d > 12; o.tx = h[0] + d * (this.lt < 1.2 ? 1.0 : deep ? 1.1 : .15); o.tz = h[1]; o.thr = 1.02; return; }
    if (o.zone) { const zx = L + d * o.zone[0], zz = clamp(this.ballZ + d * o.zone[1], -HW + 1, HW - 1); let tx = zx, tz = zz;
      if (o.zone[0] >= 14) { const deep = this.deepMatch(L, d)[o.k]; let dmax = 0; for (const r of this.O) if (r.route && r.k !== 0) dmax = Math.max(dmax, (r.x - L) * d); tx = L + d * Math.max(o.zone[0], dmax + 3);
        if (deep) { const h = this.histAt(deep, this.lt - .15); o.tx = h[0] + d * 4; o.tz = lerp(zz, h[1], .85); o.thr = 1.02; return; } o.tx = tx; o.tz = zz; o.thr = .95; return; }
      if (this.lt > .5) { let vt = null, vd = 99; for (const r of this.O) { if (!r.route || r.k === 0) continue; const dep = (r.x - L) * d, lat = Math.abs(r.z - zz); if (lat < 8 && dep > o.zone[0] - 1 && dep < o.zone[0] + 14 && lat < vd) { vd = lat; vt = r; } }
        if (vt) { const h = this.histAt(vt, this.lt - .25); o.tx = h[0] + d * 1.2; o.tz = lerp(zz, h[1], .7); o.thr = 1; return; } }
      const r = this.nearestFoe({ x: zx, z: zz, side: 'd' }, null, 8, false, true);
      if (r && this.lt > .6) { const h = this.histAt(r, this.lt - .3); tx = lerp(zx, h[0], .65); tz = lerp(zz, h[1], .65); } o.tx = tx; o.tz = tz; o.thr = .95; return; }
  }
  runAI(o) { const d = o.side === 'o' ? this.dir[this.off] : -this.dir[this.off]; let ax = d * 1.6, az = 0;
    for (const f of this.all) { if (f.side === o.side || f.down > 0) continue; const dx = o.x - f.x, dz = o.z - f.z, dd = Math.hypot(dx, dz); if (dd > 7 || dd < .01) continue; const ahead = (f.x - o.x) * d; if (ahead < -2) continue; const w = 2.6 / (dd * dd); ax += dx / dd * w * .5; az += dz / dd * w; }
    if (o.z > HW - 3) az -= (o.z - (HW - 3)) * .8; if (o.z < -HW + 3) az += (-HW + 3 - o.z) * .8;
    const l = Math.hypot(ax, az) || 1; o.tx = o.x + ax / l * 4; o.tz = o.z + az / l * 4; o.thr = 1;
    // a juke when a tackler closes in
    const f = this.nearestFoe(o, null, 1.9); if (f && o.tc <= 0 && !o.juke && Math.random() < .02 + (o.p.r.agi || 60) / 3000) { o.juke = .32; o.jz = Math.sign(o.z - f.z) || 1; } }
  nearestFoe(o, from, maxD, rushersOnly, eligOnly) { let best = null, bd = maxD; const p = from || o;
    for (const f of this.all) { if (f.side === o.side || f.down > 0) continue; if (rushersOnly && !(f.rush)) continue; if (eligOnly && !(f.route && f.k !== 0)) continue; const dd = Math.hypot(f.x - p.x, f.z - p.z); if (dd < bd) { bd = dd; best = f; } } return best; }
  histAt(o, t) { const h = o.hist; for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= t) return [h[i][1], h[i][2]]; return h.length ? [h[0][1], h[0][2]] : [o.x, o.z]; }
  move(o, dt) { if (o.down > 0) { o.vx *= .8; o.vz *= .8; o.x += o.vx * dt; o.z += o.vz * dt; return; }
    let top = o.top * (o.thr ?? 1) * (o.eng ? .25 : 1) * (o.stumble > 0 ? .55 : 1) * (o === this.carrier ? .95 : 1);
    if (o.side === 'd' && !this.userDef()) top *= 1 + this.df.ai * (this.userOff() ? .5 : 0); if (o.side === 'o' && this.userDef()) top *= 1 + this.df.ai * .5;
    if (o.dive > 0) { o.x += o.vx * dt; o.z += o.vz * dt; return; }
    let dx = o.tx - o.x, dz = o.tz - o.z; const l = Math.hypot(dx, dz); let wx = 0, wz = 0; if (l > .05) { const s = Math.min(top, l * 3); wx = dx / l * s; wz = dz / l * s; }
    if (o.juke > 0) { wz += o.jz * 7; wx *= .6; }
    const k = 1 - Math.exp(-dt * (2.6 + (o.p.r.agi || 60) / 30)); o.vx += (wx - o.vx) * k; o.vz += (wz - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt;
    const sp = Math.hypot(o.vx, o.vz); if (sp > .4) o.ry = lerpA(o.ry, Math.atan2(o.vx, o.vz), Math.min(1, dt * 9)); else if (this.phase === 'live') { const t = this.ball; o.ry = lerpA(o.ry, Math.atan2(t.x - o.x, t.z - o.z), Math.min(1, dt * 4)); } }
  separate() { const A = this.all; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.eng === b || b.eng === a) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < .62 && d > 1e-4) { const p = (.62 - d) * .5, nx = dx / d, nz = dz / d; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; } } }
  blocks(dt) { const d = this.dir[this.off], run = this.play.type === 'run' || this.play.op.kind === 'run';
    for (const o of this.O) { if (!o.block && !(this.carrier && this.carrier !== this.O[0] && o.k >= 2 && o !== this.carrier)) { o.eng = null; continue; }
      if (o.eng) { const r = o.eng; if (r.free > 0 || r.down > 0 || o.stun > 0 || Math.hypot(r.x - o.x, r.z - o.z) > 1.6) { r.eng = null; o.eng = null; continue; }
        const rs = (r.p.r.rsh + r.p.r.str) / 2 + this.df.ai * 100 * (this.userOff() ? .6 : 0), bl = (o.p.r.blk + o.p.r.str) / 2, shed = clamp((run ? .1 : .045) + (rs - bl) / (run ? 260 : 300) + (this.lt > 2.8 ? .06 : 0), .02, .4);
        if (Math.random() < shed * dt) { r.eng = null; o.eng = null; r.free = 1.1; o.stun = .5; continue; }
        // the blocker drives the rusher: forward on runs, back toward the QB on passes when beaten
        const push = (bl - rs) / 90 + (run ? .9 : .2); r.x += d * push * dt; o.x += d * push * dt; const mx = (o.x + r.x) / 2, mz = (o.z + r.z) / 2; o.x = lerp(o.x, mx - d * .35, .2); r.x = lerp(r.x, mx + d * .35, .2); o.z = lerp(o.z, mz, .2); r.z = lerp(r.z, mz, .2); continue; }
      const m = this.nearestFoe(o, null, 1.05); if (m && !m.eng && m.free <= 0 && m !== this.carrier) { o.eng = m; m.eng = o; o.act = 'block'; o.actT = 0; } } }
  handPos(o) { const v = this._hv || (this._hv = new THREE.Vector3()); const b = o.A.C.b.handR; if (b) { b.getWorldPosition(v); return { x: v.x, y: Math.max(.2, v.y), z: v.z }; } return { x: o.x, y: 1.1, z: o.z }; }

  /* ---------- passing ---------- */
  receivers() { return [this.O[2], this.O[3], this.O[4], this.O[5], this.O[1]].filter(o => o.route); }
  deepMatch(L, d) { // the deep defenders split up the deep threats, nearest first, so no one runs free behind them
    if (this._dmT === this.lt) return this._dm; this._dmT = this.lt; const m = this._dm = {};
    const defs = this.D.filter(f => f.zone && f.zone[0] >= 14 && !f.rush && f.down <= 0), recs = this.O.filter(r => { if (!r.route || r.k === 0) return false; const dep = (r.x - L) * d; return dep > 13 || (dep > 7 && r.vx * d > 5.5); });
    const pairs = []; for (const f of defs) for (const r of recs) pairs.push([Math.hypot(f.x - r.x, f.z - r.z) - (r.x - L) * d * .5, f, r]);
    pairs.sort((a, b) => a[0] - b[0]); const usedR = new Set(); for (const [, f, r] of pairs) { if (m[f.k] || usedR.has(r)) continue; m[f.k] = r; usedR.add(r); }
    return m; }
  qbThink(dt) { const QB = this.O[0], op = this.play.op, d = this.dir[this.off]; if (this.play.thrown) return;
    if ((QB.x - this.los) * d > .4) { this.qbRun = true; this.play.type = 'run'; return; }  // crossed the line: he's a runner now
    if (QB.act === 'throw') { if (QB.actT > .22) this.release(); return; }
    if (this.userOff()) return; // the player picks the receiver
    const t = this.lt, minT = (op.screen ? 1.3 : op.id === 'slants' ? .75 : op.pa ? 1.6 : .9 + (op.drop || 3) * .18) - (this.play.dp.blitz && !op.screen ? .45 : 0); if (t < minT) { if (t > .7 && this.nearestFoe(QB, null, 1.9, true) && Math.random() < .08) { const rs = this.receivers().filter(r => this.sepOf(r) > 1.6); if (rs.length) return this.startThrow(rs[0]); return this.throwAway(); } return; }
    this.readT = (this.readT || 0) + dt; if (this.readT < .15) return; this.readT = 0;
    let best = null, bs = -9; const togo = (this.firstX - this.los) * d;
    if (!this.play.prog) { const rs = this.receivers(); for (let i = rs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rs[i], rs[j]] = [rs[j], rs[i]]; } this.play.prog = rs; }
    const nRead = 1 + Math.floor((t - minT) / .45);
    for (const [ri, r] of this.play.prog.entries()) { if (ri >= nRead && !(r.k === 1 && t > 2.2)) continue; if (op.screen && r.k !== 1) continue; if ((r.x - this.los) * d < 2 && r.k !== 1 && t < 2.6) continue; const sep = this.sepOf(r), T = Math.hypot(r.x - QB.x, r.z - QB.z) / (17 + (QB.p.r.thp || 70) * .09), depth = (r.x - this.los) * d + Math.max(0, r.vx * d) * T;
      const fs = this.futSep(QB, r); let s = Math.min(sep, fs) + (this.down >= 3 && depth > togo && depth < togo + 12 ? .8 : 0) + Math.min(depth, 12) * .04 - (depth > 18 ? (this.play.deepOK ? 1 : 9) + (depth - 18) * .05 : 0); if (r.k === 1) s -= t > 2.2 ? 0 : .5; s += gauss() * .45; if (s > bs) { bs = s; best = r; } }
    const press = this.nearestFoe(QB, null, 2.2, true), heat = this.nearestFoe(QB, null, 3.6, true);
    const need = this.play.dp.blitz ? 1.6 : t < 1.9 ? 2.1 : t < 2.6 ? 1.5 : 1.05;
    if (best && (bs > need || (heat && bs > .9) || (press && bs > .3))) return this.startThrow(best);
    if (press && Math.random() < .55 + (QB.p.r.tha || 70) / 400) return this.throwAway();
    if (heat && t > 2.1 && Math.random() < .45 + (QB.p.r.tha || 70) / 400) return this.throwAway();
    if (t > 3.3) { if (best && bs > .6) return this.startThrow(best); this.qbRun = true; this.play.type = 'run'; this.say(`${this.last(QB.p)} takes off!`, 1.6); } }
  futSep(QB, r) { const T = Math.hypot(r.x - QB.x, r.z - QB.z) / (17 + (QB.p.r.thp || 70) * .09), rx = r.x + r.vx * T, rz = r.z + r.vz * T; let m = 9; for (const f of this.D) { if (f.down > 0) continue; const dd = Math.hypot(f.x + f.vx * T * .95 - rx, f.z + f.vz * T * .95 - rz); if (dd < m) m = dd; } return m; }
  sepOf(r) { let m = 9; for (const f of this.D) { if (f.down > 0) continue; const dd = Math.hypot(f.x - r.x, f.z - r.z); if (dd < m) m = dd; } return m; }
  throwAway() { const QB = this.O[0], d = this.dir[this.off], sz = QB.z >= 0 ? 1 : -1; this.throwTo = { x: QB.x + d * 9, z: sz * (HW + 5), vx: 0, vz: 0, p: QB.p, away: true }; QB.act = 'throw'; QB.actT = 0; }
  startThrow(r) { const QB = this.O[0]; if (QB.act === 'throw' || this.play.thrown) return; QB.act = 'throw'; QB.actT = 0; this.throwTo = r; }
  release() { const QB = this.O[0], r = this.throwTo; this.play.thrown = true; QB.act = 'throwF'; QB.actT = 0; this.throwBall(QB, r, false); }
  throwBall(from, r, pitch) { const B = this.ball, p = from.p, v = pitch ? 11 : 17 + (p.r.thp || 70) * .09; let tx = r.x, tz = r.z, T = 0;
    for (let i = 0; i < 3; i++) { const dd = Math.hypot(tx - from.x, tz - from.z); T = dd / v; tx = r.x + r.vx * T * .95; tz = r.z + r.vz * T * .95; if (r.route && !pitch && r.route.length > 1) { const w = r.route[r.route.length - 1], rem = Math.hypot(w[0] - r.x, w[1] - r.z), go = Math.hypot(r.vx, r.vz) * T; if (r.ri >= r.route.length || (r.ri === r.route.length - 1 && rem < go)) { const k = r.ri >= r.route.length ? 1 : clamp((go - rem) / Math.max(1, go), 0, 1); tx = lerp(tx, w[0], k); tz = lerp(tz, w[1], k); } } }
    const dd = Math.hypot(tx - from.x, tz - from.z), press = this.nearestFoe(from, null, 2.4, true) ? 1 : 0, acc = (p.r.tha || 70) / 100 + (this.userOff() ? 0 : this.df.ai * .3);
    const err = pitch ? .25 : (1.15 - acc) * (.35 + dd * .07) + Math.max(0, dd - 20) * .035 + press * .7; tx += gauss() * err; tz += gauss() * err; tz = clamp(tz, -HW - 1, HW + 1); T = Math.hypot(tx - from.x, tz - from.z) / v;
    const h = pitch ? .6 : dd > 24 ? dd * .17 : .6 + dd * .07;
    B.owner = null; B.air = { from, to: r, x0: B.x, y0: B.y, z0: B.z, x1: tx, z1: tz, T: Math.max(.2, T), t: 0, h, pitch }; this.carrier = null;
    if (!pitch) { this.st(p, { patt: 1 }); this.play.by = p; this.play.to = r.p; if (r.away) { this.play.to = null; this.say(pick([`${this.last(p)} throws it away.`, `${this.last(p)} gets rid of it.`]), 1.6); } else this.say(dd > 24 ? `${this.last(p)} goes deep for ${this.last(r.p)}…` : `${this.last(p)} throws to ${this.last(r.p)}…`, 1.6, dd > 24 ? 1 : 0); tone(330, .05, 'sine', .03); } }
  flight(dt) { const B = this.ball, a = B.air; a.t += dt; const u = Math.min(1.25, a.t / a.T); B.x = lerp(a.x0, a.x1, u); B.z = lerp(a.z0, a.z1, u); B.y = lerp(a.y0, 1.25, Math.min(1, u)) + a.h * 4 * u * (1 - u) - (u > 1 ? (u - 1) * 6 : 0);
    if (u >= 1 && !a.done) { a.done = true; this.resolveCatch(); } if (u > 1.2 && B.air) this.dead('inc'); }
  resolveCatch() { const B = this.ball, a = B.air, r = a.to, d = this.dir[this.off];
    const dr = Math.hypot(r.x - B.x, r.z - B.z); let df = null, dd = 9; for (const f of this.D) { if (f.down > 0) continue; const x = Math.hypot(f.x - B.x, f.z - B.z); if (x < dd) { dd = x; df = f; } }
    if (a.pitch) { if (dr < 2.6) { B.air = null; B.owner = r; this.carrier = r; this.play.type = 'run'; } return; }
    if (Math.abs(B.z) > HW + .2) { return; } // sails out of bounds
    if (df && dd < 1.25) { const pI = clamp(.05 + (df.p.r.cov + df.p.r.cth - 120) / 360 + (dr - dd) * .12 + this.df.ai * (this.userOff() ? .3 : 0), .02, .42); const roll = Math.random();
      if (roll < pI) return this.intercept(df); if (roll < pI + .28 && dd < .95) { this.say(pick([`Broken up by ${this.last(df.p)}!`, `${this.last(df.p)} knocks it away!`, `Great coverage by ${this.last(df.p)}.`]), 2, 1); B.air.to = null; return; } }
    if (dr < 1.35) { const pC = clamp(.87 + ((r.p.r.cth || 60) - 75) / 200 - (dd < 1.3 ? .26 : 0) - Math.max(0, dr - .7) * .45 - Math.max(0, a.T - 1) * .12, .2, .98); if (Math.random() < pC) { B.air = null; B.owner = r; this.carrier = r; r.act = 'catch'; r.actT = 0; r.stumble = .4; this.play.type = 'pass'; this.play.catchX = r.x; this.st(this.play.by, { pcmp: 1 }); tone(520, .04, 'square', .03); return; }
      this.say(pick([`Dropped by ${this.last(r.p)}!`, `Off the hands of ${this.last(r.p)}.`, `Can't hang on!`]), 1.8); } }
  intercept(df) { const B = this.ball; B.air = null; B.owner = df; this.carrier = df; df.act = 'catch'; df.actT = 0; this.play.type = 'int'; this.play.intBy = df; this.st(this.play.by, { int: 1 }); this.st(df.p, { dint: 1 }); this.tot[this.off].to++;
    this.say(pick([`INTERCEPTED by ${this.name(df.p)}!`, `Picked off! ${this.name(df.p)} jumps the route!`, `${this.last(df.p)} with the interception!`]), 3, 2); this.banner('<small>TURNOVER</small>INTERCEPTION', 1.8); this.ST.crowd.cheer(this.off === 1 ? 2 : .8); tone(200, .2, 'sawtooth', .04); }

  /* ---------- contact ---------- */
  tackles(c) { const B = this.ball; if (!c || B.owner !== c) return; const QB = this.O[0], sackable = c === QB && !this.play.thrown && !this.qbRun && this.play.op.kind !== 'run';
    if (sackable && QB.act === 'throw' && QB.actT > .08 && this.throwTo) { this.release(); return; } // he gets the throw off as he's hit
    let tack = 0; for (const f of this.all) { if (f.side === c.side || f.down > 0 || f.stun > 0 || f.eng) continue; if (Math.hypot(f.x - c.x, f.z - c.z) < 2.2) tack++; }
    for (const f of this.all) { if (f.side === c.side || f.down > 0 || f.stun > 0 || f.tc > 0) continue; const dd = Math.hypot(f.x - c.x, f.z - c.z); if (dd > (f.dive > 0 ? 1.7 : f.eng ? .8 : 1.2)) continue;
      f.tc = .7; const elu = ((c.p.r.agi || 60) + (c.p.r.str || 60)) / 2; let pT = (f.eng ? .45 : .77) + ((f.p.r.tkl || 60) - elu) / 140 + (tack - 1) * .12 - (c.juke > 0 ? .34 : 0) - (c.spin > 0 ? .3 : 0) + (sackable ? .06 : 0) + (f.dive > 0 ? .1 : 0);
      if (f.side === 'd' && !this.userDef()) pT += this.df.ai * (this.userOff() ? 1 : 0); if (f.side === 'o' && this.userDef()) pT += this.df.ai;
      if (Math.random() < clamp(pT, .12, .96)) { f.act = 'tackle'; f.actT = 0; this.st(f.p, { tkl: 1 }); if (sackable) { this.st(f.p, { sack: 1 }); this.play.sacked = f; } this.tackler = f; return this.dead('tackle', c); }
      f.down = .6; f.act = 'miss'; f.actT = 0; c.stumble = .3; if (Math.random() < .5) this.say(pick([`${this.last(c.p)} breaks a tackle!`, `Missed tackle!`, `${this.last(c.p)} shakes him off!`]), 1.5); } }
  act(k) { if (this.paused || this.cfg.attract) return; const ph = this.phase;
    if (ph === 'call' && /^n\d$/.test(k)) return this.pickPlay(+k[1] - 1);
    if (ph === 'pre' && (k === 'main') && this.userOff()) return this.snap();
    if (ph === 'live') { const B = this.ball, QB = this.O[0];
      if (this.userOff()) { if (B.owner === QB && this.carrier === QB && !this.play.thrown && !this.qbRun && this.play.op.kind !== 'run') { const rs = this.receivers(); const i = k === 'main' ? 0 : /^n[1-5]$/.test(k) ? +k[1] - 1 : -1; if (i >= 0 && rs[i]) this.startThrow(rs[i]); return; }
        const c = this.carrier; if (c && c.side === 'o') { if (k === 'juke' || k === 'n1') { if (!c.juke && c.tc <= 0) { c.juke = .32; const m = this.P.move(); c.jz = (m.l > .2 ? Math.sign(camRel(m, this.camera).z) : 0) || pick([-1, 1]); tone(400, .04, 'sine', .03); } } if (k === 'spin' || k === 'n2') { if (!(c.spin > 0)) { c.spin = .45; c.act = 'spin'; c.actT = 0; } } } return; }
      if (this.userDef()) { if (k === 'switch' || k === 'n1') { let best = null, bd = 99; const t = B.air ? { x: B.air.x1, z: B.air.z1 } : B; for (const f of this.D) { if (f.down > 0) continue; const dd = Math.hypot(f.x - t.x, f.z - t.z); if (dd < bd) { bd = dd; best = f; } } if (best) this.ctrlD = best; }
        if ((k === 'main' || k === 'n2') && this.ctrlD) { const f = this.ctrlD; if (f.down > 0) return; f.dive = .35; f.act = 'dive'; f.actT = 0; const c = this.carrier; if (c) { const dx = c.x - f.x, dz = c.z - f.z, l = Math.hypot(dx, dz) || 1; f.vx = dx / l * 9; f.vz = dz / l * 9; } setTimeout(() => { if (f.dive > 0 && this.phase === 'live') { f.down = .9; } f.dive = 0; }, 350); } } }
    if (ph === 'pat' && this.userOff()) { if (k === 'n1' || k === 'main') this.pat(false); if (k === 'n2') this.pat(true); }
    if (ph === 'fgm' && (k === 'main' || k === 'n1')) this.kickMeter();
    if (ph === 'dead' || ph === 'qend') this.pt = Math.max(this.pt, 9); }

  /* ---------- when the whistle blows ---------- */
  dead(why, c) { if (this.phase !== 'live') return; const d = this.dir[this.off], B = this.ball, P = this.play, O = this.U[this.off], QB = this.O[0]; this.phase = 'dead'; this.pt = 0; this.whyDead = why;
    let spot = this.los, msg = '', turnover = false, clockStop = why === 'oob' || why === 'inc';
    if (why === 'inc') { this.st(P.by, {}); msg = pick(['Incomplete.', 'The pass falls incomplete.', 'Incomplete, nobody there.']); if (Math.abs(B.z) > HW) msg = 'Thrown out of bounds. Incomplete.'; }
    else { const ct = c.side === 'o' ? this.off : 1 - this.off, cd = this.dir[ct]; let x = c.x + (why === 'tackle' && (c.vx * cd) > 1 ? cd * .6 : 0); x = clamp(x, -FL / 2 - EZ, FL / 2 + EZ);
      if (ct !== this.off) { // the defence has the ball after a turnover
        turnover = true; if (x * cd <= -FL / 2) { x = -cd * FL / 2 + cd * 20 * YD; msg = 'Touchback.'; } spot = x; }
      else { spot = x; const g = (x - this.los) * d / YD, gy = Math.round(g);
        if (x * d <= -FL / 2) return this.safety(c);
        if (P.type === 'pass') { this.st(c.p, { rec: 1, recyd: gy }); this.st(P.by, { pyd: gy }); this.tot[this.off].py += gy; msg = `${this.last(c.p)} catches it for ${gy} yard${Math.abs(gy) === 1 ? '' : 's'}.`; }
        else if (P.sacked) { this.st(QB.p, { sacky: gy }); msg = `SACKED by ${this.last(P.sacked.p)}! A loss of ${Math.abs(gy)}.`; this.ST.crowd.cheer(this.off === 1 ? 1.8 : .5); }
        else { this.st(c.p, { ratt: 1, ryd: gy }); this.tot[this.off].ry += gy; msg = gy >= 10 ? `${this.last(c.p)} breaks free for ${gy}!` : gy > 0 ? `${this.last(c.p)} runs for ${gy}.` : gy === 0 ? `${this.last(c.p)} is stopped for no gain.` : `${this.last(c.p)} is dropped for a loss of ${-gy}.`; }
        this.tot[this.off].yds += gy; if (why === 'oob') msg += ' Out of bounds.'; } }
    if (this.tackler && why === 'tackle' && Math.random() < .35) msg += ` Tackle by ${this.last(this.tackler.p)}.`; this.tackler = null;
    // a holding flag now and then on runs
    if (!turnover && why === 'tackle' && P.type === 'run' && Math.random() < .03) { this.say(msg, 1.5); return this.penalty('Holding', -10, this.O[6 + Math.floor(Math.random() * 5)].p, false); }
    this.say(msg, 2.6, P.sacked || turnover ? 1 : 0); this.next = { spot, turnover, clockStop }; this.running = !clockStop && !turnover;
    this.updHud(); }
  afterDead() { const n = this.next; this.next = null; const d = this.dir[this.off];
    if (n.turnover) { this.off = 1 - this.off; this.los = n.spot; this.ballZ = this.ball.z; this.down = 1; this.setFirst(); this.say(`${this.U[this.off].T.name} take over.`, 2); return this.endCheck() || this.toCall(); }
    this.los = n.spot; this.ballZ = clamp(this.ball.z, -HASH, HASH);
    if ((this.los - this.firstX) * d >= -.01) { this.down = 1; this.tot[this.off].fd++; this.setFirst(); if (!this.cfg.attract) { this.banner('<small>MOVE THE CHAINS</small>FIRST DOWN', 1.2); this.say(pick(['First down!', 'That moves the chains.', 'And that\'s a first down.']), 1.6, 1); } }
    else if (this.down >= 4) { this.say(`Turnover on downs! ${this.U[1 - this.off].T.name} take over.`, 2.6, 2); this.off = 1 - this.off; this.down = 1; this.setFirst(); this.running = false; }
    else this.down++;
    if (this.endCheck()) return; this.toCall(); }
  endCheck() { if (this.clock > 0) return false; // the quarter is over
    if (this.q === 2) { this.phase = 'qend'; this.pt = 0; this.banner(`<small>HALFTIME</small>${this.U[1].T.id} ${this.score[1]} – ${this.score[0]} ${this.U[0].T.id}`, 3); this.say('That\'s halftime.', 2.5, 1); this.half = true; return true; }
    if (this.q >= 4 && this.score[0] !== this.score[1]) { this.endGame(); return true; }
    if (this.q >= 5) { this.endGame(); return true; }
    this.phase = 'qend'; this.pt = 0; this.banner(`<small>END OF THE ${ORD[this.q].toUpperCase()} QUARTER</small>${this.U[1].T.id} ${this.score[1]} – ${this.score[0]} ${this.U[0].T.id}`, 2.6); this.half = false; return true; }
  nextQuarter() { this.q++; this.clock = this.q >= 5 ? 600 : QSEC; this.running = false;
    if (this.q === 3) { this.dir = [-this.dir[0], -this.dir[1]]; return this.kickoff(1 - this.openKick); }
    if (this.q === 5) { this.say('We\'re going to overtime! The next score wins.', 3, 2); this.ot = true; return this.kickoff(Math.random() < .5 ? 0 : 1); }
    // teams swap ends between the 1st and 2nd, and 3rd and 4th quarters: mirror the ball
    this.dir = [-this.dir[0], -this.dir[1]]; this.los = -this.los; this.firstX = -this.firstX; this.ballZ = -this.ballZ; this.toCall(); }
  penalty(name, yds, p, pre) { const d = this.dir[this.off], off = yds < 0; this.phase = 'dead'; this.pt = 0;
    let L = this.los + d * yds * YD; if (off) { const half = (this.los * d + FL / 2) / 2; if (-yds * YD > half) L = this.los - d * half; } else if (L * d > FL / 2 - YD) L = d * (FL / 2 - YD);
    this.banner(`<small>FLAG</small>${name.toUpperCase()}`, 1.6); this.say(`Flag on the play. ${name}, ${p ? '#' + p.num + ', ' : ''}${off ? 'offence' : 'defence'}. ${Math.abs(yds)} yards.`, 3, 1); tone(880, .3, 'triangle', .04);
    const oldF = this.firstX; this.los = L; if (!off && (L - oldF) * d >= 0) { this.down = 1; this.setFirst(); } else if (off) { /* replay the down */ } else { /* defensive: same down, closer */ }
    if (!pre) { /* the down is replayed from the new spot */ } this.next = null; this.penaltyDone = true; this.updHud(); }
  touchdown(c, team) { if (this.phase !== 'live') return; this.phase = 'dead'; this.pt = 0; const P = this.play, d = this.dir[this.off];
    const g = Math.round((this.dir[team] * FL / 2 - (team === this.off ? this.los : c.x - this.dir[team] * 0)) * this.dir[team] / YD);
    if (team === this.off) { if (P.type === 'pass') { this.st(c.p, { rec: 1, recyd: g, rectd: 1 }); this.st(P.by, { pyd: g, ptd: 1 }); this.tot[team].py += g; } else { this.st(c.p, { ratt: 1, ryd: g, rtd: 1 }); this.tot[team].ry += g; } this.tot[team].yds += g; }
    else this.st(c.p, { dtd: 1 });
    this.score1(team, 6, 'TD'); c.act = 'cel'; c.actT = 0;
    this.say(team === this.off ? pick([`TOUCHDOWN ${this.U[team].T.name}! ${this.name(c.p)} ${P.type === 'pass' ? 'hauls it in' : 'punches it in'}!`, `He's in! Touchdown, ${this.name(c.p)}!`, `TOUCHDOWN! ${this.name(c.p)} finds the end zone!`]) : `Pick six! ${this.name(c.p)} takes it back for a touchdown!`, 4, 2);
    this.banner(`<small>${this.U[team].T.name.toUpperCase()}</small>TOUCHDOWN`, 3); this.ST.crowd.cheer(team === 0 ? 5 : 2); tone(523, .15, 'triangle', .06); tone(659, .15, 'triangle', .06); tone(784, .4, 'triangle', .06);
    this.next = { td: team }; this.running = false; this.updHud(); }
  score1(team, pts) { this.score[team] += pts; const qi = Math.min(this.q, 5) - 1; while (this.qs[team].length <= qi) this.qs[team].push(0); this.qs[team][qi] += pts; this.updHud(); }
  afterTD(team) { if (this.ot) return this.endGame(); this.off = team; this.los = this.dir[team] * (FL / 2 - 15 * YD); this.ballZ = 0; this.down = 1; this.setFirst(); this.lineUp(PLAYS[0], DPLAYS[0]); this.phase = 'pat'; this.pt = 0; this.patTeam = team; this.hideTags();
    if (this.userOff()) { this.patChoice = true; } else { const lead = this.score[team] - this.score[1 - team]; const go2 = this.q >= 4 && this.clock < 400 && [-2, -5, -10, 1].includes(lead); this.patAI = go2; } this.updHud(); }
  pat(go2) { const team = this.patTeam; this.patChoice = false;
    if (go2) { this.off = team; this.los = this.dir[team] * (FL / 2 - 2 * YD); this.ballZ = 0; this.down = 1; this.firstX = this.dir[team] * FL / 2; this.goalToGo = true; this.twoPt = true; this.say('They\'re going for two!', 2, 1); this.toCall(); return; }
    const K = this.U[team].K, good = Math.random() < .93 + (K.r.kac - 70) / 600; this.st(K, { xpa: 1, xpm: good ? 1 : 0 }); if (good) this.score1(team, 1);
    this.say(good ? 'The extra point is good.' : 'The extra point is NO GOOD!', 2, 1); this.phase = 'patK'; this.pt = 0; }
  safety(c) { const def = 1 - this.off; this.score1(def, 2); this.say(`SAFETY! ${this.last(c.p)} is brought down in the end zone.`, 3, 2); this.banner('<small>2 POINTS</small>SAFETY', 2.4); this.ST.crowd.cheer(def === 0 ? 3 : 1); this.next = { safety: this.off }; this.running = false; }
  fieldGoal() { const team = this.off, K = this.U[team].K, dist = Math.round((FL / 2 - this.los * this.dir[team]) / YD) + 17; this.fg = { team, K, dist, t: 0 }; this.phase = this.userOff() ? 'fgm' : 'fg'; this.pt = 0; this.meterV = -1; this.lineUp(PLAYS[0], DPLAYS[0]);
    const d = this.dir[team]; this.O[1].x = this.los - d * 6.4; this.O[1].z = this.ballZ; this.O[0].x = this.los - d * 6.4; this.O[0].z = this.ballZ + .6;
    dressFB(this.O[1].A, this.U[team].T, team === 0, K.num, K.last); this.O[1].A._who = ''; this.say(`${dist}-yard field goal attempt by ${this.last(K)}.`, 2.5, 1); this.updHud(); }
  kickMeter() { if (this.phase !== 'fgm') return; this.meterV = this.fgMeter(); this.phase = 'fg'; this.pt = 0; }
  fgMeter() { return Math.sin(this.pt * 3.4) * .5 + .5; }
  fgStep(dt) { const F = this.fg, d = this.dir[F.team], B = this.ball, K = F.K, kx = this.los - d * 6.4;
    if (!F.res) { let acc; if (this.meterV >= 0) acc = Math.abs(this.meterV - .5) * 2; else acc = null;
      const base = F.dist < 30 ? .98 : F.dist < 40 ? .92 : F.dist < 50 ? .8 : F.dist < 55 ? .62 : F.dist < 60 ? .38 : .12, pk = clamp(base + (K.r.kac - 75) / 250 + (K.r.kpw - 75) / 400 - Math.max(0, F.dist - 50 - (K.r.kpw - 70) / 3) * .02, .03, .995);
      const good = acc == null ? Math.random() < pk : acc < .12 + .25 * pk && Math.random() < .5 + pk * .55, wide = good ? 0 : pick([-1, 1]) * rand(3.4, 6); F.res = { good, wide, short: !good && F.dist > 52 && Math.random() < .5 };
      F.x1 = d * (FL / 2 + EZ + 4); F.z1 = this.ballZ * .2 + F.res.wide; F.T = Math.abs(F.x1 - kx) / 24; this.st(K, { fga: 1, fgm: good ? 1 : 0 }); }
    if (this.pt < .6) { B.x = kx; B.y = .2; B.z = this.ballZ; this.O[1].x = kx - d * (1.6 - this.pt * 2.4); this.O[1].z = this.ballZ - .9; this.O[1].vx = d * 4; }
    else { const u = Math.min(1.15, (this.pt - .6) / F.T); B.x = lerp(kx, F.x1, u); B.z = lerp(this.ballZ, F.z1, u); B.y = .2 + (F.res.short ? 8 : 15) * 4 * u * (1 - u) + (F.res.short ? 0 : u * 3); if (this.pt - dt < .6) { noise(.06, .2); tone(180, .1, 'sine', .06); } }
    this.poseLine(dt);
    if (this.pt > .6 + F.T + .2 && !F.said) { F.said = true; if (F.res.good) { this.score1(F.team, 3); this.banner('<small>FIELD GOAL</small>IT\'S GOOD!', 2.2); this.say(`The kick is up… and it's GOOD! ${F.dist} yards.`, 3, 2); this.ST.crowd.cheer(F.team === 0 ? 3 : 1); } else { this.banner('<small>FIELD GOAL</small>NO GOOD', 2); this.say(F.res.short ? 'It falls short!' : `It's wide ${F.res.wide > 0 ? 'right' : 'left'}! No good.`, 3, 2); } }
    if (this.pt > .6 + F.T + 1.8) { this.fg = null; if (F.res.good) { if (this.ot) return this.endGame(); if (this.endCheckKick()) return; return this.kickoff(F.team); } this.off = 1 - F.team; this.los = clamp(this.los - d * 7 * YD, -FL / 2 + 20 * YD, FL / 2 - 20 * YD) ; if ((this.los * this.dir[this.off] + FL / 2) / YD < 20) this.los = -this.dir[this.off] * FL / 2 + this.dir[this.off] * 20 * YD; this.down = 1; this.setFirst(); this.running = false; if (this.endCheck()) return; this.toCall(); } }
  endCheckKick() { if (this.clock > 0) return false; this.afterScoreQuarter = true; return this.endCheck(); }
  punt() { const team = this.off, P = this.U[team].P, d = this.dir[team], net = clamp(36 + (P.r.kpw - 70) * .35 + gauss() * 5, 22, 60) * YD, land = this.los + d * (net + 13 * YD) - d * 13 * YD;
    let tb = false, x = this.los + d * net; if (x * d > FL / 2) { tb = true; x = d * (FL / 2 - 20 * YD); } const fair = !tb && Math.random() < .5, ret = tb || fair ? 0 : clamp(gauss() * 4 + 7, -2, 30) * YD;
    this.pn = { team, x0: this.los - d * 13 * YD, x1: this.los + d * net, z1: rand(-10, 10), T: 4.2, res: x - d * ret, tb, fair, ret: Math.round(ret / YD), P }; this.phase = 'punt'; this.pt = 0; this.lineUp(PLAYS[0], DPLAYS[0]); this.O[0].x = this.pn.x0; this.O[0].z = this.ballZ; this.st(P, { punts: 1, puntyd: Math.round(net / YD) });
    dressFB(this.O[0].A, this.U[team].T, team === 0, P.num, P.last); this.O[0].A._who = ''; this.say(`${this.U[team].T.name} punt it away.`, 2); this.updHud(); }
  puntStep(dt) { const N = this.pn, B = this.ball, d = this.dir[N.team];
    if (this.pt < .9) { const u = this.pt / .5; B.x = lerp(this.los, N.x0, Math.min(1, u)); B.y = lerp(.3, 1.2, Math.min(1, u)); B.z = this.ballZ; }
    else { const u = Math.min(1, (this.pt - .9) / N.T); B.x = lerp(N.x0, N.x1, u); B.z = lerp(this.ballZ, N.z1, u); B.y = 1.2 + 24 * 4 * u * (1 - u) - u * .9; if (this.pt - dt < .9) { noise(.06, .2); tone(170, .1, 'sine', .06); } }
    for (const o of this.O) if (o.k > 1 && this.pt > .9) { o.x += d * 6 * dt; o.vx = d * 6; } for (const o of this.D) if (this.pt > .9 && o.k < 4) { o.x += d * 2 * dt; o.vx = d * 2; }
    this.poseLine(dt);
    if (this.pt > .9 + N.T + .9) { this.off = 1 - N.team; this.los = N.res; this.ballZ = clamp(N.z1, -HASH, HASH); this.down = 1; this.setFirst(); this.running = false;
      this.say(N.tb ? 'Touchback.' : N.fair ? 'Fair catch.' : `Returned ${N.ret} yards.`, 2.2, 1); this.pn = null; if (this.endCheck()) return; this.toCall(); } }
  poseLine(dt) { if (!this.all) return; for (const o of this.all) { const A = o.A; A.g.position.set(o.x, 0, o.z); A.g.rotation.y = o.ry; AP['fbs' + A.C._id] = Math.hypot(o.vx, o.vz) > .5 ? {} : (o.role === 'OL' || o.role === 'DL') ? AP.setStance : AP.ready; drive(A.C, dt, Math.hypot(o.vx, o.vz), 'fbs' + A.C._id); o.vx *= .9; o.vz *= .9; } }

  /* ---------- the loop ---------- */
  step(dt) {
    this.readPad(); if (this.paused) { this.camStep(0); return; } this.t += dt; this.pt += dt; const ph = this.phase; this.ST.crowd.update(this.t, dt);
    const m = this.P.move(); this.uMove = m.l > .2 && (this.userOff() || this.userDef()) ? camRel(m, this.camera) : null;
    if (ph === 'kick') this.kickStep(dt);
    else if (ph === 'call') { if (this.startPreT != null && this.pt > this.startPreT) { this.startPreT = null; this.startPre(); } else if (this.cfg.attract || (this.user == null && this.pt > .6)) this.startPre(); this.poseLine(dt); }
    else if (ph === 'pre') { this.poseLine(dt); const auto = !this.userOff(); if (auto && this.pt > (this.cfg.attract ? .8 : 1.3)) this.snap(); else if (this.userOff() && this.pt > 25) this.snap(); }
    else if (ph === 'live') { this.live(dt); this.animate(dt); }
    else if (ph === 'dead') { this.animate(dt, true); if (this.pt > (this.cfg.attract ? 1.0 : 1.8)) { if (this.penaltyDone) { this.penaltyDone = false; this.toCall(); } else if (this.next && this.next.td != null) this.afterTD(this.next.td); else if (this.next && this.next.safety != null) { const t = this.next.safety; this.next = null; if (this.ot) return this.endGame(); if (!this.endCheckKick()) this.kickoff(t); } else if (this.next) this.afterDead(); } }
    else if (ph === 'pat') { this.poseLine(dt); if (!this.userOff() && this.pt > 1) this.pat(this.patAI); else if (this.userOff() && this.pt > 30) this.pat(false); }
    else if (ph === 'patK') { this.poseLine(dt); if (this.pt > 1.6) { if (this.endCheckKick()) return; this.kickoff(this.patTeam); } }
    else if (ph === 'fgm') { this.poseLine(dt); if (this.pt > 8) this.kickMeter(); }
    else if (ph === 'fg') this.fgStep(dt);
    else if (ph === 'punt') this.puntStep(dt);
    else if (ph === 'qend') { if (this.pt > (this.cfg.attract ? 1 : 3)) { this.nextQuarter(); } }
    else if (ph === 'end') { }
    if (this.twoPt && ph === 'dead' && this.next) { this.twoPtDone(); }
    this.ACT.ball.position.set(this.ball.x, this.ball.y, this.ball.z); this.ACT.shadow.position.set(this.ball.x, .02, this.ball.z);
    if (this.ball.air) { const a = this.ball.air; this.ACT.ball.rotation.set(0, Math.atan2(a.x1 - a.x0, a.z1 - a.z0), 0); this.ACT.ball.rotateX(Math.PI / 2 - .3); }
    this.camStep(dt); this.drawHud();
  }
  twoPtDone() { const n = this.next; this.twoPt = false; const team = this.patTeam; let good = n.td === team;
    if (n.td != null && n.td !== team) good = false; this.next = null; if (good) { this.score[team] -= 6; this.qs[team][Math.min(this.q, 5) - 1] -= 6; this.score1(team, 2); this.say('The two-point try is GOOD!', 2.5, 2); this.banner('<small>TWO-POINT TRY</small>GOOD', 2); } else { if (n.td != null) { this.score[n.td] -= 6; this.qs[n.td][Math.min(this.q, 5) - 1] -= 6; } this.say('The two-point try fails.', 2.5, 1); }
    this.phase = 'patK'; this.pt = 0; this.updHud(); }
  readPad() { let gp = null; try { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) { gp = g; break; } } catch (e) {} if (!gp) return;
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = this.gp.prev, now = {}; for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 9]) now[i] = b(i); const hit = i => now[i] && !was[i]; this.gp.prev = now;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.hypot(ax, ay) > .18) { this.P.joy.x = ax; this.P.joy.y = ay; this._gp = true; } else if (this._gp) { this.P.joy.x = this.P.joy.y = 0; this._gp = false; }
    this.sprint = this.sprint || b(7) || b(5); if (hit(9)) this.togglePause(); if (this.paused) return;
    if (hit(0)) this.act(this.phase === 'live' && this.userOff() && this.ball.owner === this.O[0] ? 'n1' : 'main'); if (hit(1)) this.act(this.phase === 'live' && this.userDef() ? 'switch' : 'n2'); if (hit(2)) this.act(this.phase === 'live' && this.userOff() && this.ball.owner !== this.O[0] ? 'juke' : 'n3'); if (hit(3)) this.act(this.phase === 'live' && this.userOff() && this.ball.owner !== this.O[0] ? 'spin' : 'n4'); }

  /* ---------- people ---------- */
  animate(dt, settle) { const L = (o, u, f) => [o, u, f]; const B = this.ball;
    for (const o of this.all) { const A = o.A, k = 'fbp' + A.C._id, sp = Math.hypot(o.vx, o.vz); let P = {};
      if (settle) { o.vx *= .9; o.vz *= .9; o.x += o.vx * dt; o.z += o.vz * dt; }
      if (B.owner === o && !B.air) P = { armR: L(.15, -.35, .75), foreR: L(-.55, .35, .6) };
      if (this.phase === 'live' && this.lt < .2 && sp < 1) P = o.role === 'OL' || o.role === 'DL' ? AP.setStance : AP.ready;
      if (o.eng) P = AP.block;
      if (o === this.O[0] && (o.act === 'throw' || o.act === 'throwF') && o.actT < .5) { const u = o.act === 'throw' ? 0 : clamp(o.actT / .25, 0, 1); P = u < .1 ? { armR: L(.5, .45, -.55), foreR: L(.2, .9, -.2), armL: L(.2, .1, 1), lean: -4 } : { armR: L(-.1, .1, 1), foreR: L(-.15, 0, 1), armL: L(.5, -.6, -.2), lean: 18 }; }
      if (o.act === 'catch' && o.actT < .4) P = { armR: L(.2, .6, .8), foreR: L(0, .8, .5), armL: L(.2, .6, .8), foreL: L(0, .8, .5) };
      if ((o.act === 'tackle' || o.act === 'dive') && o.actT < 1.4) P = AP.dive, o.ry = o.ry;
      if (o.down > 0 || (settle && (o === this.carrier && this.whyDead === 'tackle'))) P = AP.land;
      if (o.act === 'cel' && o.actT < 3) P = AP.cheer;
      if (o.spin > 0) o.ry += dt * 18;
      AP[k] = P; A.g.position.set(o.x, 0, o.z); A.g.rotation.y = o.ry + (o.act === 'tackle' || o.act === 'dive' ? 0 : 0); drive(A.C, dt, settle ? sp * .5 : sp, k); }
    this.placeTags(); }
  placeTags() { const cam = this.camera; const show = this.userOff() && this.phase === 'live' && this.ball.owner === this.O[0] && !this.play.thrown && !this.qbRun && this.play.op.kind !== 'run';
    const rs = show ? this.receivers() : []; this.rTags.forEach((e, i) => { const r = rs[i]; if (!r) return this.tg.place(e, cam, 0, 0, 0, ''); this.tg.place(e, cam, r.x, 2.35, r.z, String(i + 1), null, true); e.dataset.open = this.sepOf(r) > 2.2 ? '1' : '0'; });
    const me = this.userDef() && this.ctrlD && (this.phase === 'live' || this.phase === 'pre') ? this.ctrlD : this.userOff() && this.carrier && this.carrier.side === 'o' && this.phase === 'live' && this.ball.owner !== this.O[0] ? this.carrier : null;
    if (me) this.tg.place(this.uTag, cam, me.x, 2.45, me.z, '▼'); else this.tg.place(this.uTag, cam, 0, 0, 0, ''); }
  hideTags() { if (!this.rTags) return; for (const e of this.rTags) e.style.display = 'none'; this.uTag.style.display = 'none'; }

  /* ---------- camera ---------- */
  camStep(dt) { const cam = this.camera, tall = SH() > SW(), ph = this.phase, B = this.ball, v = this._cv || (this._cv = new THREE.Vector3()), l = this._cl || (this._cl = new THREE.Vector3());
    const d = this.dir[this.off ?? 0] || 1; let fx = B.x, fz = B.z, fov = tall ? 62 : 46, k = Math.min(1, dt * 3);
    if (ph === 'live' && this.carrier) { fx = this.carrier.x; fz = this.carrier.z; } if (ph === 'live' && B.air) { fx = lerp(B.air.x0, B.x, .7); fz = lerp(B.air.z0, B.z, .7); }
    if (ph === 'pre' || ph === 'call' || ph === 'pat' || ph === 'fgm') { fx = this.los; fz = this.ballZ || 0; }
    if (ph === 'kick' || ph === 'punt' || ph === 'fg') { const s = ph === 'kick' ? this.dir[this.kickTeam] : this.dir[this.off]; v.set(B.x - s * 22, 13 + B.y * .5, B.z * .5); l.set(B.x + s * 8, B.y * .4, B.z * .7); fov = tall ? 66 : 50; k = Math.min(1, dt * 2.5); }
    else if (ph === 'qend' || ph === 'end') { const a = this.t * .07; v.set(Math.sin(a) * 70, 40, Math.cos(a) * 55); l.set(0, 0, 0); fov = tall ? 70 : 52; k = Math.min(1, dt); }
    else if (this.camMode === 'tv') { v.set(fx, 21, -44); l.set(fx, 0, fz * .3); fov = tall ? 58 : 38; }
    else if (this.camMode === 'high') { v.set(fx - d * 18, 24, fz * .4); l.set(fx + d * 12, 0, fz * .6); }
    else { if (tall) { const wide = (ph === 'pre' || (ph === 'live' && !this.play.thrown && this.play.op && this.play.op.kind !== 'run' && this.carrier === this.O[0])) ? 1 : 0; v.set(fx - d * (15.5 + wide * 5), 12.5 + wide * 5, fz * (.7 - wide * .4)); l.set(fx + d * (9 + wide * 3), 0, fz * (.82 - wide * .5)); if (wide) fov = 70; } else { v.set(fx - d * 12.5, 8, fz * .72); l.set(fx + d * 11, .4, fz * .85); } }
    if (this.snapCam) { this.snapCam = false; this.camP.copy(v); this.camL.copy(l); } else { this.camP.lerp(v, k); this.camL.lerp(l, Math.min(1, k * 1.3)); }
    if (TEST && window.__camO) { const o = window.__camO; cam.position.set(...o.p); cam.lookAt(...o.l); return; }
    cam.position.copy(this.camP); cam.lookAt(this.camL); if (Math.abs(cam.fov - fov) > .05) { cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 5 + .02)); cam.updateProjectionMatrix(); } this.ST.follow(this.camL.x, this.camL.z); }

  /* ---------- HUD ---------- */
  clockText() { const s = Math.max(0, Math.ceil(this.clock)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  ddText() { if (this.phase === 'kick') return 'KICKOFF'; if (this.twoPt) return '2-PT TRY'; const togo = Math.max(1, Math.round((this.firstX - this.los) * this.dir[this.off] / YD)); return `${ORD[this.down] || ''} & ${this.goalToGo ? 'Goal' : togo}`; }
  updHud() { const a = this.U[1], h = this.U[0]; const set = (id, U, s, has) => { const e = $(id); e.style.borderColor = U.T.c1; e.querySelector('i').style.background = U.T.c1; e.querySelector('b').textContent = (has ? '🏈 ' : '') + U.T.id; e.querySelector('span').textContent = s; };
    const pos = this.phase === 'kick' ? -1 : this.off; set('bgA', a, this.score[1], pos === 1); set('bgH', h, this.score[0], pos === 0); $('bgQ').textContent = this.q >= 5 ? 'OT' : ORD[this.q]; $('bgT').textContent = this.clockText();
    $('bgD').textContent = this.phase === 'kick' ? 'KICKOFF' : this.ddText(); $('bgS').textContent = this.phase === 'kick' ? '' : this.spotText();
    this.ST.board(a.T, h.T, this.score[1], this.score[0], this.q >= 5 ? 'OT' : 'Q' + this.q, this.clockText(), this.phase === 'kick' ? '' : this.ddText()); }
  drawHud() { if (this.cfg.attract) return; if (this.phase === 'live' && Math.floor(this.clock) !== this._lc) { this._lc = Math.floor(this.clock); $('bgT').textContent = this.clockText(); }
    const km = $('kmeter'); const showK = this.phase === 'fgm' && this.userOff(); km.style.display = showK ? 'block' : 'none'; if (showK) km.querySelector('b').style.left = (this.fgMeter() * 100) + '%';
    this.buttons(); }
  buttons() { const ph = this.phase; let key = 'none', list = [], stick = false; const B = this.ball, QB = this.O ? this.O[0] : null;
    if (this.cfg.attract || this.paused || ph === 'end') key = 'none';
    else if (ph === 'pre' && this.userOff()) { key = 'snap'; list = [['main', 'SNAP', '#16a34a', 1]]; }
    else if (ph === 'live' && this.userOff()) { if (B.owner === QB && !this.play.thrown && !this.qbRun && this.play.op.kind !== 'run') { const n = this.receivers().length; key = 'thr' + n; stick = true; list = this.receivers().map((r, i) => ['n' + (i + 1), String(i + 1), ['#2563eb', '#dc2626', '#ca8a04', '#16a34a', '#7c3aed'][i], i === 0 ? 1 : 0]).reverse(); }
      else if (this.carrier && this.carrier.side === 'o') { key = 'run'; stick = true; list = [['spin', 'SPIN', '#7c3aed'], ['juke', 'JUKE', '#2563eb', 1]]; } else { key = 'wait'; } }
    else if (ph === 'live' && this.userDef()) { key = 'def'; stick = true; list = [['switch', 'SWITCH', '#334155'], ['main', 'TACKLE', '#b91c1c', 1]]; }
    else if (ph === 'pat' && this.userOff()) { key = 'pat'; list = [['n2', 'GO FOR 2', '#7c3aed'], ['n1', 'KICK XP', '#16a34a', 1]]; }
    else if (ph === 'fgm' && this.userOff()) { key = 'fg'; list = [['main', 'KICK', '#16a34a', 1]]; }
    if (key === this.btnKey) return; this.btnKey = key; const box = $('fbacts'); box.innerHTML = ''; box.style.display = list.length && (touch || key === 'pat') ? 'flex' : 'none'; box.className = key; this.P.show(stick && touch);
    for (const [id, lab, col, big] of list) { const e = document.createElement('button'); e.className = 'ab' + (big ? ' big' : ''); e.textContent = lab; e.style.background = col; e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); e.classList.add('on'); this.act(id); }); const up = () => e.classList.remove('on'); e.addEventListener('pointerup', up); e.addEventListener('pointerleave', up); box.appendChild(e); }
    if (key === 'run' || key === 'def' || key.startsWith('thr')) { const s = document.createElement('button'); s.className = 'ab sp'; s.textContent = 'SPRINT'; s.style.background = '#0f766e'; s.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); this.sprint = true; s.classList.add('on'); }); const up = () => { this.sprint = false; s.classList.remove('on'); }; s.addEventListener('pointerup', up); s.addEventListener('pointerleave', up); box.insertBefore(s, box.firstChild); } }

  endGame() { if (this.phase === 'end') return; this.phase = 'end'; this.pt = 0; hush(); this.hideTags(); const h = this.score[0], a = this.score[1];
    this.banner(`<small>FINAL${this.q >= 5 ? ' / OT' : ''}</small>${this.U[1].T.id} ${a} – ${h} ${this.U[0].T.id}`, 0); speak(`That's the final. ${this.U[0].T.name} ${h}, ${this.U[1].T.name} ${a}.`, 2); this.ST.crowd.cheer(h > a ? 5 : 1);
    for (const U of this.U) for (const p of [U.QB, U.RB, ...U.WR, U.TE, ...U.OL, ...U.DL, ...U.LB, ...U.CB, ...U.S, U.K, U.P]) this.st(p, { gp: 1 });
    const res = { home: this.U[0].tid, away: this.U[1].tid, gh: h, ga: a, ot: null, extra: this.q >= 5 ? 'OT' : null, qs: this.qs, stats: this.stats, tot: this.tot };
    setTimeout(() => this.cfg.onEnd && this.cfg.onEnd(res), TEST && window.__sync ? 0 : 3200); }
  dispose() { hush(); removeEventListener('keydown', this.onKey); removeEventListener('keyup', this.onKeyUp); document.removeEventListener('visibilitychange', this.onVis); this.P.show(false); const p = $('pads'); if (p) p.remove();
    const b = $('fbacts'); if (b) { b.innerHTML = ''; b.style.display = 'none'; } $('pc').style.display = 'none'; this.el.style.display = 'none'; this.banner(''); this.hideTags(); for (const e of [...this.rTags, this.uTag]) e.remove();
    for (const A of [...this.ACT.o, ...this.ACT.d]) { A.g.visible = false; A._who = ''; } this.ACT.ball.visible = false; this.ST.los.visible = this.ST.first.visible = false; }
}
function lerpA(a, b, t) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }

/* the shared cast: 11 a side and the ball */
export function makeActors(G) { let id = 200; const mk = () => { const P = makeFB(G); P.C._id = id++; P.g.visible = false; return P; };
  const o = Array.from({ length: 11 }, mk), d = Array.from({ length: 11 }, mk);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 14, 10), new THREE.MeshStandardMaterial({ color: '#7c3f1d', roughness: .55 })); ball.scale.set(1, 1, 1.65); ball.castShadow = true; G.scene.add(ball);
  const lace = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, .09), new THREE.MeshStandardMaterial({ color: '#f8fafc' })); lace.position.set(0, .108, 0); ball.add(lace);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.14, 14), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .35, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; G.scene.add(shadow);
  return { o, d, ball, shadow }; }
export function startGame(G, ST, ACT, cfg) { return new Game(G, ST, ACT, cfg); }
