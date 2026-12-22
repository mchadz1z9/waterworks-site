/* Rivals 27: one hockey game on the ice. Skating physics, puck physics (boards, glass, posts, nets),
   passing, wrist shots, slapshots, one-timers, dekes, poke and body checks, goalies that read the shot,
   faceoffs, offside, icing, penalties and power plays, line changes, overtime, shootouts,
   goal replays and play-by-play text. */
import { THREE, drive, tags, pads, $, LS, TEST, tone as tone0, noise as noise0, keys, axis, hash, clamp, lerp, touch, W, H, AP, camRel, wrapA } from './play.js';
import { RL, RW, CR, GLX, BLX, GW, GH, GD, BH, NZX, EZX, DZ, boards, makePlayer, dressPlayer, placeStick } from './r27arena.js';
import * as D from './r27data.js';

const MUTE = { on: false }, tone = (...a) => { if (!MUTE.on) tone0(...a); }, noise = (...a) => { if (!MUTE.on) noise0(...a); };
/* the commentator: short play-by-play lines read out loud by the device's own voice */
const VOICE = { v: null, last: 0 };
export function speak(t, pri = 1) { try { if (MUTE.on || !LS.get('r27Voice', true) || !window.speechSynthesis) return; const S = speechSynthesis, now = performance.now();
  if (S.speaking || S.pending) { if (pri < 2) return; S.cancel(); } else if (pri < 2 && now - VOICE.last < 2500) return;
  VOICE.last = now; const u = new SpeechSynthesisUtterance(String(t).replace(/#\d+ /g, '').replace(/[!]+/g, '!'));
  u.rate = pri >= 2 ? 1.18 : 1.08; u.pitch = pri >= 2 ? 1.05 : .95; u.volume = 1;
  if (!VOICE.v) { const vs = S.getVoices() || []; VOICE.v = vs.find(v => /^en[-_](US|CA)/i.test(v.lang) && /(Daniel|Alex|Fred|Aaron|Evan|Nathan|Tom|Google US English|Male)/i.test(v.name)) || vs.find(v => /^en[-_](US|CA|GB)/i.test(v.lang)) || null; }
  if (VOICE.v) u.voice = VOICE.v; S.speak(u); } catch (e) {} }
export function hush() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
const PUCKR = .038, PUCKY = .0127, G9 = 9.8;
const ROLES = ['C', 'LW', 'RW', 'LD', 'RD'];
const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60), x = Math.floor(s % 60); return m + ':' + String(x).padStart(2, '0'); };
const fmtT = s => s < 60 ? (Math.max(0, s)).toFixed(1) : fmt(s);
const PER = ['1st', '2nd', '3rd', 'OT', '2OT', '3OT', '4OT', '5OT'];
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const DIFF = { rookie: { ai: .55, gk: -.08, aim: 1.5, help: .25, react: .3 }, pro: { ai: .75, gk: -.03, aim: 1.15, help: .12, react: .2 }, allstar: { ai: .9, gk: 0, aim: 1, help: .05, react: .14 }, superstar: { ai: 1.05, gk: .03, aim: .85, help: 0, react: .1 } };

/* ---------- HUD (scorebug, ticker, banners) ---------- */
function hud() {
  let el = $('r27hud'); if (el) return el;
  el = document.createElement('div'); el.id = 'r27hud'; el.innerHTML = `
  <div id="bug"><div class="tm" id="bugA"><i></i><b>HOM</b><span>0</span></div><div class="tm" id="bugB"><i></i><b>AWY</b><span>0</span></div><div class="clk"><b id="bugP">1st</b><span id="bugC">5:00</span></div><div id="bugPP"></div></div>
  <div id="bugS"></div><div id="tick"></div><div id="ban"></div><div id="ctrlTag"></div>
  <button id="pauseB" title="Pause">II</button>`;
  document.body.appendChild(el); return el;
}

export class Match {
  constructor(G, A, actors, cfg) {
    this.G = G; this.A = A; this.cfg = cfg; this.camera = G.camera;
    const df = DIFF[cfg.diff || 'pro']; this.df = df;
    this.per = cfg.periodLen || 5;                     // minutes per period (the clock you see)
    this.scale = this.per / 20;                        // penalties and shifts shrink with short periods
    this.T = [0, 1].map(i => this.makeTeam(i, i ? cfg.away : cfg.home));
    this.T[0].dir = 1; this.T[1].dir = -1;
    this.user = cfg.user;                              // 0 home, 1 away, null watch
    this.stats = {}; this.events = []; this.rec = []; this.recI = 0;
    this.puck = { x: 0, y: PUCKY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, lastT: -1, cd: 0, pass: null, shot: null, mesh: actors.puck, trail: 0 };
    this.period = 1; this.clock = this.per * 60; this.phase = 'pre'; this.pt = 0; this.t = 0;
    this.pens = []; this.delayed = null; this.icing = null; this.foPress = null; this.paused = false;
    this.camMode = LS.get('r27Cam', 'auto'); this.camP = new THREE.Vector3(0, 14, 30); this.camL = new THREE.Vector3();
    this.mode = cfg.mode || 'game';                    // game | shootout | practice
    this.so = null; this.ot = false; this.endT = 0;
    this.sprays = actors.sprays; this.puckM = actors.puck; this.shadow = actors.puckShadow;
    // which actors are whose
    this.allSk = []; let ai = 0;
    for (const T of this.T) { T.sk = []; for (let s = 0; s < 6; s++) { const a = actors.sk[ai++]; const sk = { team: T.i, T, slot: s, role: ROLES[s] || 'X', A: a, x: 0, z: 0, vx: 0, vz: 0, ry: 0, act: 'skate', actT: 0, ph: hash(ai) * 6, amp: 0, down: 0, stam: 1, cd: 0, on: s < 5, p: null, chk: 0, poke: 0, wind: 0, deke: 0, think: 0, tgt: null, hold: 0, spd: 0 }; T.sk.push(sk); this.allSk.push(sk); }
      T.g = { team: T.i, T, A: actors.gk[T.i], x: 0, z: 0, ry: 0, act: 'ready', actT: 0, react: 0, shotId: -1, p: T.lu.G, on: true, cover: 0, freeze: 0, ph: 0 }; }
    this.tagsE = tags(); this.tagEl = this.tagsE.make('me'); this.nameEl = this.tagsE.make();
    this.el = hud(); this.setupHud(); this.setupInput();
    this.applyLines(true);
    for (const T of this.T) { const op = this.T[1 - T.i]; T.sk.forEach(sk => this.dress(sk)); dressPlayer(T.g.A, T.col, T.trim, T.g.p.num, T.g.p.last); }
    this.A.fanCols(this.T[0].col, this.T[1].col); this.A.setIceLogo(this.T[0].col);
    this.snapCam = true;
    if (this.mode === 'shootout') this.startShootout(); else if (this.mode === 'practice') this.startPractice(); else this.faceoff([0, 0], 'Opening faceoff');
    this.say(this.mode === 'game' ? `Welcome to ${this.T[0].Tm.city}! The ${this.T[0].Tm.name} host the ${this.T[1].Tm.name}.` : '', 3.5, 1);
    if (TEST) window.__M = this;
  }
  makeTeam(i, lu) { const Tm = lu.T; const home = i === 0; const col = home ? Tm.c1 : '#f1f5f9', trim = home ? Tm.c2 : Tm.c1;
    const T = { i, lu, Tm, col, trim: trim === col ? '#f8fafc' : trim, score: 0, sog: 0, hits: 0, ppg: 0, ppo: 0, fow: 0, fot: 0, line: 0, pair: 0, shift: 0, lineSeq: 0, pairSeq: 0, pulled: false, so: [] };
    if (!home && D.TEAMS.find(t => t.id === Tm.id) && Tm.c2 === '#f8fafc') T.trim = Tm.c1; return T; }

  /* ---------- lines and dressing ---------- */
  applyLines(first) { for (const T of this.T) { const L = T.lu.lines[T.line], P = T.lu.pairs[T.pair];
      const ids = { C: L.C, LW: L.LW, RW: L.RW, LD: P.LD, RD: P.RD };
      if (this.cfg.me && this.cfg.me.team === T.lu.tid) { const me = this.cfg.me; const role = me.pos === 'D' ? (ids.LD.id === me.id || ids.RD.id === me.id ? null : (me.shoots === 'R' ? 'RD' : 'LD')) : me.pos;
        // the career player never leaves the ice
        for (const k in ids) if (ids[k].id === me.id && k !== role && role) ids[k] = k === 'LD' || k === 'RD' ? T.lu.pairs[(T.pair + 1) % 3][k] : T.lu.lines[(T.line + 1) % 4][k];
        if (role) ids[role] = me; }
      T.sk.forEach(sk => { if (sk.slot < 5) { const np = ids[sk.role]; if (sk.p !== np) { sk.p = np; if (!first) this.dress(sk); sk.stam = Math.min(1, (sk.p._stam ?? 1)); } } else sk.p = T.lu.lines[(T.line + 1) % 4].C; });
      T.shift = 0; } }
  dress(sk) { dressPlayer(sk.A, sk.T.col, sk.T.trim, sk.p.num, sk.p.last); }
  lineChange(T, onFly) { const me = this.cfg.me; T.sk.forEach(sk => { if (sk.p) sk.p._stam = sk.stam; });
    const seqF = [0, 1, 0, 2, 1, 3], seqD = [0, 1, 0, 2]; T.lineSeq++; T.pairSeq++; T.line = seqF[T.lineSeq % seqF.length]; T.pair = seqD[T.pairSeq % seqD.length];
    for (const L of T.lu.lines) for (const k in L) if (L[k]._stam !== undefined) L[k]._stam = Math.min(1, L[k]._stam + .35);
    for (const P of T.lu.pairs) for (const k in P) if (P[k]._stam !== undefined) P[k]._stam = Math.min(1, P[k]._stam + .35);
    const keep = this.ctrl; this.applyLines(false); if (onFly && T.i === this.user) this.say(`Line change for ${T.Tm.name}.`, 1); }

  /* ---------- input ---------- */
  setupInput() {
    const I = this.I = { shoot: 0, pass: 0, check: 0, sprint: 0, sw: 0, prev: {}, gp: {} };
    this.P = pads({ stick: true, buttons: [
      { id: 'bSh', label: 'SHOOT', color: '#dc2626cc', big: true, onDown: () => { I.tShoot = 1; }, onUp: () => { I.tShoot = 0; } },
      { id: 'bPa', label: 'PASS', color: '#2563ebcc', onDown: () => { I.tPass = 1; }, onUp: () => { I.tPass = 0; } },
      { id: 'bCk', label: 'CHECK', color: '#0f172acc', onDown: () => { I.tCheck = 1; }, onUp: () => { I.tCheck = 0; } },
      { id: 'bSp', label: 'SPRINT', color: '#16a34acc', onDown: () => { I.tSprint = 1; }, onUp: () => { I.tSprint = 0; } }] });
    this.onKey = e => { if (e.repeat || this.cfg.attract) return; if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause(); if (e.code === 'KeyV') this.cycleCam(); if (e.code === 'KeyR' && this.phase === 'replay') this.endReplay(); };
    addEventListener('keydown', this.onKey);
    this.onVis = () => { if (document.hidden && !this.paused && !this.cfg.attract && this.phase !== 'end') this.togglePause(); }; document.addEventListener('visibilitychange', this.onVis);
    $('pauseB').onclick = () => this.togglePause();
    $('gl').addEventListener('pointerdown', this.onTap = () => { if (this.phase === 'replay' && this.repT > .6) this.endReplay(); });
  }
  readInput() { const I = this.I, k = keys;
    let gp = null; try { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) { gp = g; break; } } catch (e) {}
    const b = i => gp && gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .4);
    const now = { shoot: k.has('Space') || k.has('KeyJ') || I.tShoot || b(5) || b(7), pass: k.has('KeyK') || k.has('KeyE') || I.tPass || b(0), check: k.has('KeyL') || k.has('KeyQ') || I.tCheck || b(2) || b(1), sprint: k.has('ShiftLeft') || k.has('ShiftRight') || I.tSprint || b(4) || b(6), sw: k.has('KeyC') || b(3) };
    const ed = {}; for (const key in now) { ed[key + 'D'] = now[key] && !I.prev[key]; ed[key + 'U'] = !now[key] && I.prev[key]; } I.prev = now;
    let m = this.P.move(); if (gp) { const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; if (Math.hypot(ax, ay) > .18) m = { x: ax, y: ay, l: Math.min(1, Math.hypot(ax, ay)) }; if (b(9) && !I.prevStart) this.togglePause(); I.prevStart = b(9); }
    return Object.assign(now, ed, { m }); }
  togglePause() { if (this.phase === 'end') return; this.paused = !this.paused; if (this.paused) hush(); if (this.cfg.onPause) this.cfg.onPause(this.paused); }
  cycleCam() { const L = ['auto', 'broadcast', 'vertical', 'behind']; this.camMode = L[(L.indexOf(this.camMode) + 1) % L.length]; LS.set('r27Cam', this.camMode); this.say('Camera: ' + this.camMode, 1); }

  setupHud() { const T0 = this.T[0], T1 = this.T[1];
    const set = (id, T) => { const e = $(id); e.querySelector('i').style.background = T.Tm.c1; e.querySelector('b').textContent = T.Tm.id; e.style.borderColor = T.Tm.c1; };
    set('bugA', T0); set('bugB', T1); this.el.style.display = this.cfg.attract ? 'none' : ''; this.updHud(true); }
  updHud(force) { const c = Math.ceil(this.clock); if (!force && c === this._hc && this._hs === this.T[0].score + ':' + this.T[1].score) return; this._hc = c; this._hs = this.T[0].score + ':' + this.T[1].score;
    $('bugA').querySelector('span').textContent = this.T[0].score; $('bugB').querySelector('span').textContent = this.T[1].score;
    $('bugP').textContent = this.mode === 'shootout' || this.so ? 'SO' : PER[this.period - 1] || 'OT'; $('bugC').textContent = this.mode === 'practice' ? '--' : this.so ? 'Rd ' + (this.so.round + 1) : fmt(this.clock);
    const pp = this.ppState(); $('bugPP').innerHTML = pp ? `<span style="background:${this.T[pp.team].Tm.c1}">${this.T[pp.team].Tm.id} PP</span> ${fmtT(pp.left)}` : this.delayed ? '<span style="background:#ca8a04">DELAYED PENALTY</span>' : '';
    $('bugS').textContent = this.mode === 'game' && !this.so ? `SOG ${this.T[0].sog}–${this.T[1].sog}` : '';
    this.A.jumbo(this.T[0].Tm.id, this.T[1].Tm.id, this.T[0].score, this.T[1].score, this.so ? 'SO' : PER[this.period - 1] || 'OT', fmt(this.clock), this.T[0].Tm.c1, this.T[1].Tm.c1); }
  ppState() { const a = this.pens.filter(p => p.team === 0).length, b = this.pens.filter(p => p.team === 1).length; if (a === b) return null; const team = a > b ? 1 : 0; const p = this.pens.filter(x => x.team === 1 - team).sort((x, y) => x.left - y.left)[0]; return { team, left: p.left }; }
  say(t, sec = 3.5, pri = 0) { if (!t || this.cfg.attract) return; if (pri) speak(t, pri); const e = $('tick'); e.textContent = t; e.style.opacity = 1; clearTimeout(this._st); this._st = setTimeout(() => { e.style.opacity = 0; }, sec * 1000); this.events.push(t); }
  banner(h, sec = 2) { if (this.cfg.attract) return; const e = $('ban'); e.innerHTML = h; e.style.display = h ? 'block' : 'none'; clearTimeout(this._bt); if (h && sec) this._bt = setTimeout(() => { e.style.display = 'none'; }, sec * 1000); }

  /* ---------- helpers ---------- */
  st(id) { return this.stats[id] || (this.stats[id] = D.blankStats()); }
  name(sk) { return sk && sk.p ? sk.p.last : ''; }
  num(sk) { return sk && sk.p ? '#' + sk.p.num + ' ' + sk.p.last : ''; }
  onIce(T) { return T.sk.filter(s => s.on); }
  fwd(sk) { return [Math.sin(sk.ry), Math.cos(sk.ry)]; }
  bladePos(sk) { const [fx, fz] = this.fwd(sk), side = sk.p && sk.p.shoots === 'L' ? -1 : 1, rx = -fz, rz = fx;   // character's right = (-cos, sin)
    let f = .95, s = .34, y = .02; const a = sk.act;
    if (a === 'wind') { const u = clamp(sk.actT / .35, 0, 1); f = lerp(.9, -.5, u); s = lerp(.34, .75, u); y = lerp(.02, 1.1, u); }
    else if (a === 'shoot') { const u = clamp(sk.actT / .3, 0, 1); f = lerp(1.1, 1.5, u); s = lerp(.3, .1, u); y = lerp(.05, .9, u); }
    else if (a === 'poke') { const u = Math.sin(clamp(sk.actT / .35, 0, 1) * Math.PI); f = .95 + u * .8; s = .34 - u * .25; }
    else if (a === 'down') { f = .6; s = .7; }
    else if (a === 'cel') { f = .3; s = .5; y = 1.6; }
    else if (a === 'fo') { f = .7; s = 0; }
    else if (sk === this.puck.owner) { const w = Math.sin(this.t * 7.5 + sk.ph) * .22 * (sk.deke > 0 ? 2.2 : 1); s += w; f += Math.cos(this.t * 7.5 + sk.ph) * .06; }
    return [sk.x + fx * f + rx * s * side, y, sk.z + fz * f + rz * s * side]; }
  netX(T, own) { return (own ? -T.dir : T.dir) * GLX; }      // a team's own net / the net it attacks
  ax(T, x) { return x * T.dir; }                              // x along a team's attack direction
  carrierTeam() { return this.puck.owner ? this.puck.owner.team : -1; }
  skCount(T) { return Math.max(3, 5 - Math.min(2, this.pens.filter(p => p.team === T.i).length)) + (T.pulled ? 1 : 0); }
  setOn() { for (const T of this.T) { const op = this.T[1 - T.i], ot3 = (this.ot && !this.cfg.playoff) || this.cfg.size === 3, pen = Math.min(2, this.pens.filter(p => p.team === T.i).length), opPen = Math.min(2, this.pens.filter(p => p.team === op.i).length);
      const want = this.mode === 'shootout' ? 0 : ot3 ? 3 + Math.max(0, opPen - pen) : 5 - pen;
      const roles = (ot3 ? ['C', 'LW', 'LD'] : ['C', 'LW', 'RW', 'LD', 'RD']); for (const r of ['RW', 'RD']) if (roles.length < want && !roles.includes(r)) roles.push(r);
      while (roles.length > want) { const d = ['RW', 'LW', 'RD'].find(r => roles.includes(r)); if (!d) break; roles.splice(roles.indexOf(d), 1); }
      const box = new Set(this.pens.filter(p => p.team === T.i).map(p => p.pid));
      for (const sk of T.sk) { sk.on = false; if (sk.slot < 5 && roles.includes(sk.role)) { if (box.has(sk.p.id)) { // the penalised player sits: a line-mate takes his place
            const alt = sk.role === 'LD' || sk.role === 'RD' ? T.lu.pairs[(T.pair + 1) % 3][sk.role] : T.lu.lines[(T.line + 1) % 4][sk.role]; if (alt && !box.has(alt.id)) { sk.p = alt; this.dress(sk); } }
          sk.on = true; } }
      if (T.pulled) { const x = T.sk[5]; x.on = true; x.role = 'X'; x.p = T.lu.lines[(T.line + 1) % 4].C; this.dress(x); }
      T.g.on = !T.pulled && this.mode !== 'shootout'; } }

  /* ---------- faceoffs ---------- */
  faceoff(spot, why) {
    if (this.mode === 'practice') { this.startPractice(); return; }
    this.puck.holdBy = null;
    this.phase = 'fo'; this.pt = 0; this.foPress = null; this.icing = null; this.foSpot = spot; this.puck.owner = null; this.puck.pass = null; this.puck.shot = null;
    // line changes happen at whistles
    for (const T of this.T) { if (T.shift > Math.max(30, 45 * this.scale * 2.2)) this.lineChange(T, false); T.shift = 0; }
    this.setOn();
    const [fx, fz] = spot;
    for (const T of this.T) { const own = -T.dir; T.sk.forEach(sk => { sk.down = 0; sk.vx = sk.vz = 0; sk.act = 'skate'; sk.wind = 0; sk.chk = sk.poke = 0; sk.cd = 0;
        let ox = 0, oz = 0; switch (sk.role) { case 'C': ox = .6; oz = 0; break; case 'LW': ox = 1.3; oz = 4 * own; break; case 'RW': ox = 1.3; oz = -4 * own; break; case 'LD': ox = 7; oz = 3.2 * own; break; case 'RD': ox = 7; oz = -3.2 * own; break; default: ox = 9; oz = 0; }
        let x = fx + own * ox, z = fz + oz; if (Math.abs(z) > RW - 1.2) z = Math.sign(z) * (RW - 1.2); x = clamp(x, -RL + 2.5, RL - 2.5);
        // stay out of the net area
        if (Math.abs(x) > GLX - 1 && Math.abs(z) < 2) x = Math.sign(x) * (GLX - 1.5);
        sk.x = x; sk.z = z; sk.ry = Math.atan2(fx - x, fz - z); if (sk.role === 'C') { sk.ry = Math.atan2(-own, 0); sk.act = 'fo'; } });
      const g = T.g, nx = this.netX(T, true); g.x = nx - Math.sign(nx) * .7; g.z = 0; g.ry = Math.atan2(-Math.sign(nx), 0); g.act = 'ready'; g.freeze = 0; }
    Object.assign(this.puck, { x: fx, z: fz, y: 1.1, vx: 0, vy: 0, vz: 0, last: null, lastT: -1 });
    if (this.user != null) this.ctrl = this.cfg.me ? this.meSk() : this.T[this.user].sk.find(s => s.role === 'C' && s.on) || this.onIce(this.T[this.user])[0];
    this.foDrop = 1.3 + Math.random() * .5;
    if (why) this.say(why, 2.2); this.updHud(true);
  }
  meSk() { for (const T of this.T) for (const sk of T.sk) if (sk.p && sk.p.id === 'ME') return sk; return null; }
  resolveFaceoff() {
    const cs = this.T.map(T => T.sk.find(s => s.role === 'C' && s.on) || this.onIce(T)[0]); let p0 = .5 + (cs[0].p.r.fo - cs[1].p.r.fo) / 220;
    if (this.user != null && this.ctrl && this.ctrl.role === 'C') { const u = this.user, t = this.foPress; let pu;
      if (t == null) pu = .32; else if (t < this.foDrop - .08) pu = .18; else if (t < this.foDrop + .28) pu = clamp(.78 + (cs[u].p.r.fo - 70) / 300 - (this.df.ai - .75) * .3, .55, .95); else pu = .4;
      p0 = u === 0 ? pu : 1 - pu; }
    const w = Math.random() < p0 ? 0 : 1, W = this.T[w], c = cs[w]; for (const s of this.allSk) if (s.act === 'fo') { s.act = 'skate'; s.actT = 0; } W.fow++; this.T[0].fot++; this.T[1].fot++;
    // pull it back to a defenceman
    const dmen = this.onIce(W).filter(s => s.role === 'LD' || s.role === 'RD'); const to = dmen.sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0] || this.onIce(W).find(s => s !== c);
    const P = this.puck; P.y = PUCKY; const dx = to.x - P.x, dz = to.z - P.z, d = Math.hypot(dx, dz) || 1; P.vx = dx / d * 8.5; P.vz = dz / d * 8.5; P.vy = 0; P.pass = { to, t: 0 }; P.last = c; P.lastT = w;
    this.say(pick([`${this.name(c)} wins the draw.`, `${this.name(c)} wins it back cleanly.`, `Faceoff won by ${W.Tm.name}.`]), 2); this.phase = 'play'; this.pt = 0; tone(300, .05, 'square', .02);
  }

  /* ---------- main step ---------- */
  step(dt) {
    MUTE.on = !!this.cfg.attract;
    if (this.paused) { this.render(0); return; }
    this.t += dt; this.pt += dt; this.A.crowd.update(this.t, dt);
    const ph = this.phase;
    if (ph === 'replay') { this.replayStep(dt); return; }
    const inp = this.user != null ? this.readInput() : null;
    if (ph === 'fo') { if (inp && inp.shootD && this.foPress == null) this.foPress = this.pt;
      if (this.pt > this.foDrop) { this.puck.y = Math.max(PUCKY, 1.1 - (this.pt - this.foDrop) * 6); }
      if (this.pt > this.foDrop + .2) this.resolveFaceoff(); }
    if (ph === 'stop' || ph === 'goal' || ph === 'int' || ph === 'end' || ph === 'pre' || ph === 'pso') { if (ph === 'pre') { this.phase = 'fo'; } this.stopStep(dt); }
    const live = this.phase === 'play' || this.phase === 'so';
    if (live) { if (this.mode === 'game' && !this.so) { this.clock -= dt; for (const p of this.pens) p.left -= dt; this.endPens(); for (const T of this.T) T.shift += dt; if (this.clock <= 0) { this.clock = 0; this.periodEnd(); } }
      // on-the-fly change for tired lines when the puck is safely up ice
      for (const T of this.T) if (T.shift > Math.max(45, 45 * this.scale * 3.2) && this.ax(T, this.puck.x) > 0 && this.carrierTeam() !== 1 - T.i) this.lineChange(T, true); }
    // players
    const ctrl = this.ctrl;
    if (live || ph === 'fo') { this.autoSwitch(inp);
      for (const sk of this.allSk) { if (!sk.on) continue; if (sk === this.ctrl && inp && this.phase !== 'fo') this.userSk(sk, inp, dt); else if (this.phase === 'fo') this.foHold(sk, dt); else if (this.phase === 'so') this.soAI(sk, dt); else this.ai(sk, dt); }
      for (const sk of this.allSk) if (sk.on) this.move(sk, dt);
      this.collide(dt);
      for (const T of this.T) if (T.g.on) this.goalie(T.g, dt); }
    else for (const sk of this.allSk) if (sk.on) { sk.cmd = { x: 0, z: 0, m: 0 }; this.move(sk, dt); }
    if (live || ph === 'fo' || ph === 'stop' || ph === 'goal') this.puckStep(dt);
    if (live) this.rules();
    if (this.phase === 'so') { this.soT += dt; const P = this.puck, T = this.T[this.so.turn]; if (!P.owner && !P.holdBy && (Math.hypot(P.vx, P.vz) < 1.2 || this.ax(T, P.x) > GLX + .3) || this.soT > 11) this.soResult(false); }
    this.record(dt); this.render(dt); this.updHud();
  }
  stopStep(dt) { const ph = this.phase;
    if (ph === 'stop' && this.pt > (this.stopLen || 1.8)) { this.phase = 'wait'; this.fade(() => { const f = this.next; this.next = null; f && f(); }); }
    if (ph === 'goal' && this.pt > 2.6 && !this.repDone) { this.repDone = true; if (LS.get('r27Replays', true) && this.mode === 'game' && !this.cfg.attract) this.startReplay(); else this.afterGoal(); }
    if (ph === 'int' && this.pt > 3.2) { this.phase = 'wait'; this.fade(() => this.nextPeriod()); }
    if (ph === 'pso' && this.pt > 2.4) { this.phase = 'wait'; this.fade(() => this.startShootout()); }
    if (ph === 'end' && this.pt > 2.6 && !this.ended) { this.ended = true; this.cfg.onEnd && this.cfg.onEnd(this.result); }
  }
  fade(fn) { const f = $('fadeV'); if (!f || (TEST && window.__sync)) { fn(); return; } f.style.opacity = 1; setTimeout(() => { fn(); setTimeout(() => { f.style.opacity = 0; }, 60); }, 260); }

  /* ---------- user control ---------- */
  autoSwitch(inp) { if (this.user == null || this.cfg.me) { if (this.cfg.me) this.ctrl = this.meSk(); return; }
    const U = this.T[this.user], P = this.puck, on = this.onIce(U); if (!on.length) return;
    if (P.owner && P.owner.team === this.user) { if (this.ctrl !== P.owner) { this.ctrl = P.owner; } return; }
    const pass = P.pass && P.pass.to && P.pass.to.team === this.user ? P.pass.to : null; if (pass && this.ctrl !== pass && this.ctrl && !this.ctrl.wind) { this.ctrl = pass; return; }
    if (inp && (inp.swD || (inp.passD && !(P.owner && P.owner.team === this.user)))) { const d = s => Math.hypot(s.x - P.x, s.z - P.z); const c = on.filter(s => s !== this.ctrl).sort((a, b) => d(a) - d(b))[0]; if (c) { this.ctrl = c; tone(900, .03, 'sine', .02); } return; }
    if (!this.ctrl || !this.ctrl.on) { this.ctrl = on[0]; }
    // if the puck changed hands and someone is much closer, hand control over
    const d = s => Math.hypot(s.x - P.x, s.z - P.z), best = on.slice().sort((a, b) => d(a) - d(b))[0];
    if (this._lastPoss !== this.carrierTeam()) { this._lastPoss = this.carrierTeam(); if (best !== this.ctrl && d(best) < d(this.ctrl) - 2) this.ctrl = best; }
    else if (!P.owner && d(this.ctrl) > d(best) + 7) this.ctrl = best; }
  userSk(sk, I, dt) {
    const m = I.m, w = camRel({ x: m.x, y: m.y }, this.camera), mag = Math.min(1, m.l);
    sk.cmd = { x: w.x, z: w.z, m: mag, sprint: I.sprint };
    const P = this.puck, has = P.owner === sk;
    if (sk.down > 0) return;
    // offense
    if (has || (P.pass && P.pass.to === sk)) {
      if (I.shootD) { sk.hold = 0; if (!has) { this.oneTimer(sk); return; } }
      if (I.shoot && has) { sk.hold += dt; if (sk.hold > .22 && sk.act !== 'wind') { sk.act = 'wind'; sk.actT = 0; } }
      if (I.shootU && has) { const slap = sk.hold > .22; this.shoot(sk, slap ? clamp((sk.hold - .1) / .6, .55, 1) : .8, slap, this.userAim(sk, w, mag)); sk.hold = 0; }
      if (I.passD && has) this.passTo(sk, this.passTarget(sk, mag > .3 ? [w.x, w.z] : null));
      if (I.checkD && has) this.dekeDo(sk, w);
    } else {
      sk.hold = 0; if (sk.act === 'wind') sk.act = 'skate';
      if (I.checkD) { const spd = Math.hypot(sk.vx, sk.vz); if (spd > 4.5 || I.sprint) this.bodyCheck(sk); else this.pokeCheck(sk); }
      if (I.shootD && !P.owner && Math.hypot(P.x - sk.x, P.z - sk.z) < 3) this.pokeCheck(sk);
    }
  }
  userAim(sk, w, mag) { // stick toward a side of the net picks the corner; no stick shoots where the goalie isn't
    const T = sk.T, op = this.T[1 - T.i], gx = this.netX(T, false); if (mag < .3) return null;
    const lat = w.z * Math.sign(-gx) * 0 + w.z; return { z: clamp(lat * 3, -1, 1) * (GW - .14), y: null }; }

  /* ---------- actions ---------- */
  shoot(sk, power, slap, aim) {
    const P = this.puck; if (P.owner !== sk) return; const T = sk.T, gx = this.netX(T, false), g = this.T[1 - T.i].g, r = sk.p.r;
    const [bx, , bz] = this.bladePos(sk); const dist = Math.hypot(gx - bx, -bz);
    // pick a target: the user's aim, or the side the goalie leaves open
    let tz = aim && aim.z != null ? aim.z : (g.on ? (g.z > 0 ? -1 : 1) * rand(.35, .8) * GW : rand(-.5, .5)), ty = aim && aim.y != null ? aim.y : rand(.12, slap ? .7 : 1.0);
    if (!aim && Math.random() < .25) { tz = rand(-.2, .2); ty = rand(.05, .2); }  // five-hole
    const acc = (1 - r.shot / 110) * (slap ? 1.25 : 1) * (sk.T.i === this.user ? this.df.aim : 1.25 - this.df.ai * .3) * (1 + Math.hypot(sk.vx, sk.vz) / 25) * (1 + dist / 30);
    tz += (Math.random() - .5) * 1.5 * acc; ty += (Math.random() - .5) * 1.0 * acc;
    const spd = (slap ? 29 + r.shot * .13 : 21 + r.shot * .09) * (slap ? power : clamp(power, .8, 1)) * rand(.95, 1.05);
    const dx = gx - bx, dz = tz - bz, h = Math.hypot(dx, dz), t = h / spd; P.vx = dx / h * spd; P.vz = dz / h * spd; P.vy = Math.min(5.2, (Math.max(.05, ty) - .05) / t + .5 * G9 * t);
    P.y = .05; P.x = bx; P.z = bz; this.release(sk); P.shot = { id: (this._shotId = (this._shotId || 0) + 1), by: sk, team: T.i, t: this.t, slap, spd, deke: sk.deke > 0 };
    sk.act = 'shoot'; sk.actT = 0; this.icingCheck(sk);
    noise(slap ? .09 : .05, slap ? .1 : .06); tone(slap ? 140 : 220, .06, 'square', .03);
    if (dist < 25) this.say(pick(slap ? [`${this.name(sk)} winds up… slapshot!`, `Big slapper from ${this.name(sk)}!`, `${this.name(sk)} lets it rip from distance!`] : [`${this.name(sk)} shoots!`, `Wrist shot, ${this.name(sk)}!`, `${this.name(sk)} snaps one on net!`, `${this.name(sk)} fires!`]), 1.6);
  }
  oneTimer(sk) { const P = this.puck; const [bx, , bz] = this.bladePos(sk); if (Math.hypot(P.x - bx, P.z - bz) > 2.2 || P.y > .6) return; P.owner = sk; this.shoot(sk, .95, true, null); this.say(`One-timer by ${this.name(sk)}!`, 1.6); }
  passTarget(sk, dir) {
    const mates = this.onIce(sk.T).filter(s => s !== sk && s.down <= 0); if (!mates.length) return null; let best = null, bs = -1e9;
    for (const m of mates) { const dx = m.x - sk.x, dz = m.z - sk.z, d = Math.hypot(dx, dz) || 1; let s;
      if (dir) { const c = (dx * dir[0] + dz * dir[1]) / d / (Math.hypot(dir[0], dir[1]) || 1); s = c * 10 - d * .12; }
      else { s = this.openness(m) * 2 - d * .1 + this.ax(sk.T, m.x - sk.x) * .15; }
      if (s > bs) { bs = s; best = m; } }
    return best; }
  openness(m) { let o = 6; for (const s of this.onIce(this.T[1 - m.team])) { const d = Math.hypot(s.x - m.x, s.z - m.z); o = Math.min(o, d); } return o; }
  passTo(sk, to) { const P = this.puck; if (!to || P.owner !== sk) return;
    const [bx, , bz] = this.bladePos(sk); const d0 = Math.hypot(to.x - bx, to.z - bz), spd = clamp(9 + d0 * .55, 10, 23), t = d0 / spd;
    let tx = to.x + to.vx * t * .9, tz = to.z + to.vz * t * .9; const bt = this.bladeOf(to); tx += bt[0] - to.x; tz += bt[1] - to.z;
    const err = (1 - sk.p.r.pass / 110) * .9 * (1 + d0 / 25); tx += (Math.random() - .5) * err; tz += (Math.random() - .5) * err;
    const dx = tx - bx, dz = tz - bz, d = Math.hypot(dx, dz) || 1; P.x = bx; P.z = bz; P.y = PUCKY; P.vx = dx / d * spd; P.vz = dz / d * spd; P.vy = 0;
    // saucer over a stick in the lane
    if (this.laneBlocked(sk, bx, bz, tx, tz)) P.vy = 2.4;
    this.release(sk); P.pass = { to, t: 0, by: sk }; this.icingCheck(sk); tone(500, .03, 'triangle', .03); }
  bladeOf(s) { const b = this.bladePos(s); return [b[0], b[2]]; }
  laneBlocked(sk, x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1; for (const o of this.onIce(this.T[1 - sk.team])) { const u = ((o.x - x0) * dx + (o.z - z0) * dz) / (L * L); if (u < .1 || u > .9) continue; const px = x0 + dx * u, pz = z0 + dz * u; if (Math.hypot(o.x - px, o.z - pz) < .9) return true; } return false; }
  release(sk) { const P = this.puck; P.owner = null; P.cd = .22; P.last = sk; P.lastT = sk.team; P.relBy = sk; P.pass = null; P.shot = null; }
  dekeDo(sk, w) { if (sk.deke > -.3 && sk.deke > 0) return; sk.deke = .45; const [fx, fz] = this.fwd(sk); const side = Math.sign((w.x * -fz + w.z * fx) || (Math.random() - .5));
    sk.vx += -fz * side * 2.4; sk.vz += fx * side * 2.4; tone(700, .04, 'sine', .02); }
  pokeCheck(sk) { if (sk.poke > -.2 && sk.poke > 0 || sk.act === 'poke') return; sk.act = 'poke'; sk.actT = 0; sk.poke = .35; noise(.03, .03);
    const P = this.puck, [bx, , bz] = this.bladePos(sk), [fx, fz] = this.fwd(sk), rx = bx + fx * .7, rz = bz + fz * .7, c = P.owner;
    if (c && c.team !== sk.team) { const dp = Math.hypot(P.x - rx, P.z - rz); const dpk = Math.hypot(P.x - bx, P.z - bz);
      if (Math.min(dp, dpk) < .75 && c.deke <= 0) { const pr = .36 + (sk.p.r.def - c.p.r.hand) / 180 + (sk.team === this.user ? .06 : (this.df.ai - .75) * .3 - (c.team === this.user ? (1 - this.df.ai) * .25 : 0)); if (Math.random() < pr) { this.loose(c, sk); this.say(pick([`Poke check by ${this.name(sk)}!`, `${this.name(sk)} knocks it away.`, `Great stick from ${this.name(sk)}.`]), 1.6); return; } }
      const db = Math.hypot(c.x - rx, c.z - rz); if (db < .8 && Math.random() < (this.cfg.pens === false ? 0 : .04)) { this.trip(c); this.penalty(sk, 'Tripping'); } }
    else if (!c && !P.owner) { const dp = Math.hypot(P.x - rx, P.z - rz); if (dp < .8 && P.y < .5) { P.vx = fx * 4 + (Math.random() - .5) * 2; P.vz = fz * 4 + (Math.random() - .5) * 2; P.last = sk; P.lastT = sk.team; this.clearIcing(); } } }
  bodyCheck(sk) { if (sk.chk > 0) return; sk.chk = .5; sk.act = 'check'; sk.actT = 0; let [fx, fz] = this.fwd(sk);
    { let best = null, bd = 9; for (const o of this.onIce(this.T[1 - sk.team])) { if (o.down > 0) continue; const dx = o.x - sk.x, dz = o.z - sk.z, d = Math.hypot(dx, dz); if (d > 3.6) continue; const ahead = (dx * fx + dz * fz) / (d || 1); if (ahead < .35 && d > 1.6) continue; if (d < bd) { bd = d; best = o; } }
      if (best) { const dx = best.x - sk.x, dz = best.z - sk.z, d = Math.hypot(dx, dz) || 1, v0 = Math.max(4.5, Math.hypot(sk.vx, sk.vz)); fx = dx / d; fz = dz / d; sk.vx = fx * v0; sk.vz = fz * v0; sk.ry = Math.atan2(fx, fz); } } const v = Math.hypot(sk.vx, sk.vz); const b = Math.min(2.2, 9.6 - v); if (b > 0) { const dx = sk.vx / (v || 1), dz = sk.vz / (v || 1); sk.vx += (v > .5 ? dx : fx) * b; sk.vz += (v > .5 ? dz : fz) * b; } }
  trip(v) { v.down = 1.1; v.act = 'down'; v.actT = 0; if (this.puck.owner === v) this.loose(v, null); }
  loose(c, by) { const P = this.puck; P.owner = null; P.cd = 0; const a = Math.random() * 6.28; P.vx = c.vx * .6 + Math.cos(a) * 3; P.vz = c.vz * .6 + Math.sin(a) * 3; P.last = by || c; P.lastT = (by || c).team; c.cd = .5; if (by) by.cd = 0; this.clearIcing(); }

  /* ---------- AI ---------- */
  ai(sk, dt) {
    const P = this.puck, T = sk.T, op = this.T[1 - T.i], d = T.dir, k = this.df.ai * (T.i === this.user ? 1.05 : 1);
    if (sk.down > 0) { sk.cmd = { x: 0, z: 0, m: 0 }; return; }
    sk.think -= dt; const has = P.owner === sk, poss = this.carrierTeam(), px = this.ax(T, P.x);
    let tx = sk.x, tz = sk.z, sprint = false, face = null;
    if (has) { // carrier: skate to scoring areas, avoid checkers, shoot or pass
      const gx = this.netX(T, false), inZone = this.ax(T, sk.x) > BLX;
      let aimX = gx - d * 6, aimZ = clamp(sk.z * .5, -4, 4); if (!inZone) { aimX = d * (BLX + 4); aimZ = sk.z * .7 + (Math.abs(sk.z) < 3 ? Math.sign(sk.z || 1) * 3 : 0); }
      // dodge the nearest opponent ahead
      let threat = null, td = 99; for (const o of this.onIce(op)) { const dx = o.x - sk.x, dz = o.z - sk.z, dd = Math.hypot(dx, dz); if (dd < 5 && (dx * d) > -.5 && dd < td) { td = dd; threat = o; } }
      if (threat) { const side = Math.sign(sk.z - threat.z || 1); aimZ = sk.z + side * 4; }
      tx = aimX; tz = aimZ; sprint = !inZone && !threat;
      if (sk.think <= 0) { sk.think = rand(.16, .28) / k;
        const dist = Math.hypot(gx - sk.x, sk.z), ang = Math.abs(sk.z) / Math.max(1, Math.abs(gx - sk.x)), behind = this.ax(T, sk.x) > GLX - .3;
        const lane = !this.laneBlocked(sk, sk.x, sk.z, gx, 0);
        let pShot = 0; if (!behind && ang < 2.4) pShot = dist < 6 ? .5 : dist < 11 ? .3 : dist < 17 ? .13 : this.ax(T, sk.x) > BLX ? .045 : 0; if (!lane) pShot *= .45; if (sk.role === 'LD' || sk.role === 'RD') pShot *= dist > 17 ? 2.5 : 1;
        const pressured = td < 2.2; let pPass = pressured ? .45 : inZone ? .14 : .1;
        const tgt = this.passTarget(sk, null); if (tgt && this.openness(tgt) < 1.6) pPass *= .4;
        // keep the puck out of trouble behind the net
        if (behind) pPass = .5;
        const r = Math.random();
        if (r < pShot * k) { const slap = dist > 14 && Math.random() < .55; this.shoot(sk, slap ? rand(.75, 1) : .85, slap, null); }
        else if (r < pShot * k + pPass && tgt) this.passTo(sk, tgt);
        else if (threat && td < 1.4 && Math.random() < .25 * k) this.dekeDo(sk, { x: Math.random() - .5, z: Math.random() - .5 }); }
    } else {
      const tgt = this.spot(sk); tx = tgt[0]; tz = tgt[1]; sprint = tgt[2]; face = tgt[3];
      // defensive actions when the carrier is close
      const c = P.owner; if (c && c.team !== sk.team && sk.think <= 0) { sk.think = rand(.12, .3) / k; const dd = Math.hypot(c.x - sk.x, c.z - sk.z);
        const cbd = boards(c.x, c.z, 1.4); if (cbd && dd < 1.4 && sk.chk <= 0) { sk.standOff = .6; sk.sx = c.x + cbd.nx * 1.5; sk.sz = c.z + cbd.nz * 1.5; }
        const v = Math.hypot(sk.vx, sk.vz); if (dd < 2.4 && v > 5.5 && Math.random() < .17 * k && this.cfg.hits !== false) this.bodyCheck(sk); else if (dd < 1.7 && Math.random() < .3 * k) this.pokeCheck(sk); }
      // shot blocking: defenders slide into the lane (just stand in it)
    }
    if (sk.standOff > 0 && P.owner && P.owner.team !== sk.team) { sk.standOff -= dt; tx = sk.sx; tz = sk.sz; }
    tx = clamp(tx, -RL + 1.3, RL - 1.3); tz = clamp(tz, -RW + 1.2, RW - 1.2);
    { const cb = boards(tx, tz, 1.3); if (cb) { tx += cb.nx * cb.pen; tz += cb.nz * cb.pen; } }
    for (const sg of [-1, 1]) { const a2 = (tx - sg * GLX) * sg; if (a2 > -.6 && a2 < GD + .6 && Math.abs(tz) < GW + .6) { if (!has) tz = Math.sign(tz || 1) * (GW + .8); } }
    // skate around a net instead of into it
    for (const sg of [-1, 1]) { const x0 = Math.min(sg * GLX - .5, sg * (GLX + GD + .5)), x1 = Math.max(sg * GLX - .5, sg * (GLX + GD + .5)), zw = GW + .55;
      let hit = false; for (let k = 1; k <= 8 && !hit; k++) { const u = k / 9, px = lerp(sk.x, tx, u), pz = lerp(sk.z, tz, u); if (px > x0 && px < x1 && Math.abs(pz) < zw) hit = true; }
      if (hit) { const zs = Math.sign(sk.z || tz || 1); tx = sg * (GLX + GD / 2); tz = zs * (GW + 1.4); } }
    const dx = tx - sk.x, dz = tz - sk.z, dd = Math.hypot(dx, dz);
    const m = dd < .4 ? 0 : clamp(dd / 2.2, .25, 1) * clamp(k + .15, .6, 1.15);
    sk.cmd = { x: dd ? dx / dd : 0, z: dd ? dz / dd : 0, m: Math.min(1, m), sprint, face };
  }
  /* where an AI skater wants to be (x, z, sprint, face-at) */
  spot(sk) {
    const P = this.puck, T = sk.T, d = T.dir, op = this.T[1 - T.i], poss = this.carrierTeam(), px = this.ax(T, P.x), pz = P.z, own = -d;
    const W = (a, l) => [a * d, l * own];   // a = along attack dir, l = to the left (+) of the attack direction
    const L = { LW: 1, RW: -1, LD: 1, RD: -1, C: 0, X: 0 }[sk.role];
    const myTeamHas = poss === T.i || (poss === -1 && P.lastT === T.i && !P.shot);
    // the pass target skates to meet the puck
    if (P.pass && P.pass.to === sk) { const t = .25; return [P.x + P.vx * t, P.z + P.vz * t, true, null]; }
    // loose puck: the closest one or two chase it
    if (!P.owner) { const mine = this.onIce(T).filter(s => s.down <= 0).sort((a, b) => this.dist(a, P) - this.dist(b, P)); const lead = P.vx * .35, leadz = P.vz * .35;
      if (mine[0] === sk || (mine[1] === sk && this.dist(sk, P) < 6)) return [P.x + lead, P.z + leadz, true, null]; }
    const onside = x => (px < BLX && P.owner ? Math.min(x, BLX - .8) : x);
    if (myTeamHas) {
      const c = P.owner; const inZone = px > BLX;
      if (inZone) { const s = { C: W(GLX - 7.5, 0), LW: W(GLX - 3.5, 2.2), RW: W(GLX - 9, -6), LD: W(BLX + 1.5, 6.5), RD: W(BLX + 1.5, -6.5), X: W(GLX - 2.5, -1) }[sk.role];
        // move with the puck side a bit
        s[1] += clamp(pz - s[1], -2.5, 2.5) * .35; if (c && this.dist(sk, c) < 4 && sk !== c) { s[0] += (sk.x - c.x) * .3; s[1] += (sk.z - c.z) * .3; } return [s[0], s[1], false, null]; }
      // breakout / neutral: forwards ahead in lanes but onside, D trail
      const lead = { C: 3, LW: 6, RW: 6, LD: -7, RD: -7, X: 4 }[sk.role], lane = { C: 1.5 * Math.sign(-pz || 1), LW: 8, RW: -8, LD: 4.5, RD: -4.5, X: 0 }[sk.role];
      const a = onside(px + lead); const w = W(a, lane * (sk.role === 'C' ? 1 : 1)); if (sk.role === 'C') w[1] = pz + lane; return [w[0], w[1], a - this.ax(T, sk.x) > 6, null];
    }
    // defending
    const c = P.owner, inD = px < -BLX;
    // F1 pressures the carrier; in the d-zone the nearest D also goes at a carrier near the boards
    const chasers = this.onIce(T).filter(s => s.down <= 0).sort((a, b) => this.dist(a, P) - this.dist(b, P));
    if (c && chasers[0] === sk) { const lead = .25; return [c.x + c.vx * lead, c.z + c.vz * lead, true, null]; }
    const net = this.netX(T, true);
    if (inD) { const s = { C: [net + d * 6, pz * .3], LD: [net + d * 2.5, own * 1.6], RD: [net + d * 2.5, -own * 1.6], LW: W(-BLX - 1.2, 6.5), RW: W(-BLX - 1.2, -6.5), X: [net + d * 4, 0] }[sk.role];
      // collapse toward the puck side
      if (sk.role !== 'LW' && sk.role !== 'RW') s[1] += (pz - s[1]) * .3; else { const mark = this.closestTo(op, s[0], s[1]); if (mark && this.ax(T, mark.x) < -BLX + 3) { s[0] = lerp(s[0], mark.x, .5); s[1] = lerp(s[1], mark.z, .5); } }
      return [s[0], s[1], false, P.x]; }
    // neutral/offensive zone defence: a 1-2-2 shape between the puck and our net
    const back = { LD: -11, RD: -11, C: -6, LW: -4, RW: -4, X: -6 }[sk.role], lane = { LD: 4, RD: -4, C: 0, LW: 6.5, RW: -6.5, X: 0 }[sk.role];
    let a = Math.min(px + back, sk.role === 'LD' || sk.role === 'RD' ? BLX - 1 : GLX - 4); a = Math.max(a, -GLX + 4);
    const w = W(a, lane); w[1] = lerp(w[1], pz, .3); return [w[0], w[1], this.ax(T, sk.x) > a + 6, (sk.role === 'LD' || sk.role === 'RD') ? P.x : null];
  }
  dist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
  closestTo(T, x, z) { let b = null, bd = 1e9; for (const s of this.onIce(T)) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; }
  foHold(sk, dt) { sk.cmd = { x: 0, z: 0, m: 0 }; }

  /* ---------- skating physics ---------- */
  move(sk, dt) {
    const c = sk.cmd || { x: 0, z: 0, m: 0 }, r = sk.p.r, has = this.puck.owner === sk;
    sk.actT += dt; sk.cd -= dt; sk.chk -= dt; sk.poke -= dt; sk.deke -= dt;
    if (sk.down > 0) { sk.down -= dt; sk.vx *= 1 - 2.5 * dt; sk.vz *= 1 - 2.5 * dt; if (sk.down <= 0) { sk.act = 'skate'; } }
    else if (sk.act !== 'skate' && sk.act !== 'wind' && sk.act !== 'fo' && sk.actT > (sk.act === 'cel' ? 2.6 : .45)) sk.act = 'skate';
    const spr = c.sprint && sk.stam > .15 ? 1 : 0;
    const top = (6.9 + r.spd * .036) * (spr ? 1.12 : 1) * (.82 + sk.stam * .18) * (has ? .94 : 1) * (sk.act === 'wind' ? .7 : 1) * (this.phase === 'so' ? 1 : 1);
    sk.stam = clamp(sk.stam - dt * (spr ? .05 : Math.hypot(sk.vx, sk.vz) > 6 ? .012 : -.02) * (1.4 - r.end / 120), 0, 1);
    let ax = 0, az = 0; const v = Math.hypot(sk.vx, sk.vz);
    if (sk.down <= 0 && c.m > .05) { const tvx = c.x * top * c.m, tvz = c.z * top * c.m; let dvx = tvx - sk.vx, dvz = tvz - sk.vz; const dv = Math.hypot(dvx, dvz);
      const reverse = v > 3 && (c.x * sk.vx + c.z * sk.vz) / v < -.3; const acc = reverse ? 14 : (3.6 + r.spd * .042) * (spr ? 1.15 : 1);
      const k = Math.min(1, acc * dt / (dv || 1)); ax = dvx * k; az = dvz * k; sk.vx += ax; sk.vz += az;
      if (reverse && v > 4.5) this.spray(sk, v);
      sk.amp = lerp(sk.amp, reverse ? .2 : clamp(Math.max(dv / 3 + .25, v / top * .9 * c.m), .3, 1), Math.min(1, dt * 6)); }
    else { const f = 1 - (sk.down > 0 ? 2 : .5) * dt; sk.vx *= f; sk.vz *= f; sk.amp = lerp(sk.amp, 0, Math.min(1, dt * 3)); }
    sk.x += sk.vx * dt; sk.z += sk.vz * dt; sk.spd = Math.hypot(sk.vx, sk.vz);
    // boards
    const b = boards(sk.x, sk.z, .45); if (b) { sk.x += b.nx * b.pen; sk.z += b.nz * b.pen; const vn = sk.vx * b.nx + sk.vz * b.nz; if (vn < 0) { sk.vx -= 1.15 * vn * b.nx; sk.vz -= 1.15 * vn * b.nz; } }
    // nets
    for (const s of [-1, 1]) { const nx0 = s * GLX, ax2 = (sk.x - nx0) * s; if (ax2 > -.45 && ax2 < GD + .45 && Math.abs(sk.z) < GW + .45) { const pen = [ax2 + .45, GD + .45 - ax2, GW + .45 - Math.abs(sk.z)]; const m = Math.min(...pen);
        if (m === pen[0] && sk.x * s < nx0 * s) { sk.x = nx0 - s * .45; sk.vx *= -.2; } else if (m === pen[1]) { sk.x = nx0 + s * (GD + .45); sk.vx *= -.2; } else { sk.z = Math.sign(sk.z || 1) * (GW + .45); sk.vz *= -.2; } } }
    // facing
    let want = sk.ry; if (sk.act === 'fo') want = sk.ry; else if (c.face != null && sk !== this.ctrl) want = Math.atan2(c.face - sk.x, this.puck.z - sk.z);
    else if (sk.spd > .9) want = Math.atan2(sk.vx, sk.vz); else if (sk !== this.ctrl) want = Math.atan2(this.puck.x - sk.x, this.puck.z - sk.z);
    if (has && sk.spd > .5) want = Math.atan2(sk.vx, sk.vz);
    const ry0 = sk.ry; sk.ry += wrapA(want - sk.ry) * Math.min(1, dt * (sk.spd > 6 ? 6 : 10)); if (dt > 0) sk.turn = lerp(sk.turn || 0, wrapA(sk.ry - ry0) / dt, Math.min(1, dt * 8));
    sk.ph += dt * (1.6 + sk.spd * .34) * (sk.amp > .1 ? 1 : .3);
  }
  collide(dt) {
    const L = this.allSk.filter(s => s.on);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), R = .9;
      if (d < R && d > 1e-4) { const nx = dx / d, nz = dz / d, pen = R - d;
        // whoever is against the boards doesn't get squashed into them, and the player you control can always slide free
        let fa = .5; const ab = !!boards(a.x, a.z, .5), bb = !!boards(b.x, b.z, .5); if (ab && !bb) fa = .1; else if (bb && !ab) fa = .9; if (a === this.ctrl) fa = Math.min(fa, .25); else if (b === this.ctrl) fa = Math.max(fa, .75);
        a.x -= nx * pen * fa; a.z -= nz * pen * fa; b.x += nx * pen * (1 - fa); b.z += nz * pen * (1 - fa);
        for (const o of [a, b]) { const ob = boards(o.x, o.z, .45); if (ob) { o.x += ob.nx * ob.pen; o.z += ob.nz * ob.pen; } }
        const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const j2 = -rv * .6; a.vx -= nx * j2; a.vz -= nz * j2; b.vx += nx * j2; b.vz += nz * j2;
          if (a.team !== b.team) { const hitter = a.chk > 0 ? a : b.chk > 0 ? b : null; if (hitter && -rv > (hitter === this.ctrl ? 1.5 : 2.4)) this.hit(hitter, hitter === a ? b : a, Math.max(-rv, hitter === this.ctrl ? 3 : 0)); } } } }
    // skaters bounce off goalies
    for (const T of this.T) { const g = T.g; if (!g.on) continue; for (const s of L) { const dx = s.x - g.x, dz = s.z - g.z, d = Math.hypot(dx, dz); if (d < .8 && d > 1e-4) { s.x = g.x + dx / d * .8; s.z = g.z + dz / d * .8; const vn = s.vx * dx / d + s.vz * dz / d; if (vn < 0) { s.vx -= dx / d * vn * 1.2; s.vz -= dz / d * vn * 1.2; } } } }
  }
  hit(h, v, rv) { if (v.down > 0) return; const pow = rv * (h.p.r.chk / 75); h.chk = 0;
    const nearBoards = !!boards(v.x, v.z, 1.6), fromBehind = (Math.sin(v.ry) * (v.x - h.x) + Math.cos(v.ry) * (v.z - h.z)) / (this.dist(h, v) || 1) > .55;
    if (pow > 3.2 || Math.random() < .35) { this.trip(v); } else if (this.puck.owner === v && Math.random() < .7) this.loose(v, h);
    v.vx += (v.x - h.x) * pow * .6; v.vz += (v.z - h.z) * pow * .6; h.T.hits++; this.st(h.p.id).hits++;
    noise(.14, .12); tone(90, .12, 'sine', .08); if (nearBoards) { noise(.3, .1); tone(60, .25, 'triangle', .06); } this.A.crowd.cheer(nearBoards ? 2 : 1.2); this.shake = nearBoards ? .4 : .25;
    this.say(pick([`BIG HIT by ${this.name(h)}!`, `${this.name(h)} lays out ${this.name(v)}!`, `${this.name(v)} gets rocked by ${this.name(h)}!`, `What a check from ${this.name(h)}!`]), 2, 1);
    if (this.cfg.pens !== false) { if (nearBoards && fromBehind && Math.random() < .3) this.penalty(h, 'Boarding'); else if (pow > 5.5 && Math.random() < .12) this.penalty(h, 'Charging'); else if (Math.random() < .015) this.penalty(h, 'Roughing'); } }
  spray(sk, v) { if (Math.random() > .5) return; const S = this.sprays; const p = S.next(); if (!p) return; const [fx, fz] = this.fwd(sk); p.position.set(sk.x + fx * .3, .05, sk.z + fz * .3); p.userData.v = [sk.vx * .3 + (Math.random() - .5) * 2, 1 + Math.random() * 1.5, sk.vz * .3 + (Math.random() - .5) * 2]; p.userData.t = .5; p.visible = true; if (Math.random() < .2) noise(.06, .015); }

  /* ---------- goalies ---------- */
  goalie(g, dt) {
    const T = g.T, P = this.puck, nx = this.netX(T, true), s = Math.sign(nx), gr = g.p.r; g.actT += dt; g.freeze -= dt;
    // shot detection: the puck is coming at our net fast
    const tow = (nx - P.x) * P.vx > 0 && !P.owner && Math.hypot(P.vx, P.vz) > 8; let tc = 9;
    if (tow) { tc = (Math.abs(nx - P.x) - .1) / Math.abs(P.vx); }
    if (tow && tc < 1.3 && P.shot && g.shotId !== P.shot.id && P.shot.team !== T.i) { g.shotId = P.shot.id; g.react = clamp(.24 - gr.ref * .0016 + this.df.react * (T.i === this.user ? 0 : .3) - (T.i === this.user ? .03 : this.df.gk), .06, .32) * (P.shot.deke ? 1.4 : 1); g.saveDone = false; }
    // stand on the angle: between the puck and the middle of the net
    let tx, tz; const px = P.x, pz = P.z, behind = (px - nx) * -s < .2;
    if (behind) { tx = nx - s * .25; tz = Math.sign(pz || 1) * (GW - .25); }
    else { const dx = px - nx, dz = pz - 0, d = Math.hypot(dx, dz) || 1, depth = clamp(.35 + d * .045, .45, 1.25); tx = nx + dx / d * depth; tz = dz / d * depth; tz = clamp(tz, -GW * 1.15, GW * 1.15); }
    if (g.react > 0 && P.shot && g.shotId === P.shot.id) { g.react -= dt; if (g.react <= 0) { // read the shot: slide to where it will cross
        const tt = Math.max(.01, (Math.abs(g.x - P.x)) / Math.abs(P.vx || 1)), zc = P.z + P.vz * tt, yc = P.y + P.vy * tt - .5 * G9 * tt * tt, miss = (Math.random() + Math.random() + Math.random() - 1.5) * 1.4 * (.36 + (90 - gr.ref) * .008 + (P.shot.deke ? .15 : 0) + (P.shot.slap ? .06 : 0)); g.readZ = zc + miss; g.readY = yc;
        g.act = yc < .35 ? 'fly' : (zc - g.z) * s * -1 > 0 ? 'glove' : 'block'; if (yc < .35) g.act = 'fly'; g.actT = 0; } }
    if (g.readZ != null && g.react <= 0 && P.shot && g.shotId === P.shot.id) tz = clamp(g.readZ, -GW, GW);
    const lat = 2.4 + gr.posi * .015 + (g.react <= 0 && g.readZ != null ? .9 : 0), dxg = tx - g.x, dzg = tz - g.z, dg = Math.hypot(dxg, dzg); if (dg > 1e-3) { const m = Math.min(dg, lat * dt); g.x += dxg / dg * m; g.z += dzg / dg * m; }
    const wantR = Math.atan2(P.x - g.x, P.z - g.z); g.ry += wrapA(wantR - g.ry) * Math.min(1, dt * 8);
    if (g.act !== 'ready' && g.actT > .7 && !(P.owner === null && P.holdBy === g)) g.act = 'ready';
    // a slow puck in the crease gets covered
    if (!P.owner && P.holdBy !== g && this.phase === 'play') { const d = Math.hypot(P.x - g.x, P.z - g.z), v = Math.hypot(P.vx, P.vz); if (d < .75 && v < 3 && P.y < .3) { const near = this.onIce(this.T[1 - T.i]).some(o => this.dist(o, P) < 1.1); if (!near || Math.random() < .02) this.freeze(g); } }
  }
  /* is the puck passing the goalie's body right now? */
  saveCheck(g, prev) {
    const P = this.puck, T = g.T, nx = this.netX(T, true), s = Math.sign(nx); if (!g.on || g.saveDone && P.shot && g.shotId === P.shot.id) return;
    // judge it along the puck's own path, so a goalie backing into his net can't let it slip through him
    const pv = Math.hypot(P.vx, P.vz); if (pv < 1e-3) return; const ux = -P.vx / pv, uz = -P.vz / pv;
    const along = (P.x - g.x) * ux + (P.z - g.z) * uz, alongP = (prev[0] - g.x) * ux + (prev[1] - g.z) * uz;
    if (!(alongP > 0 && along <= 0)) return; const lat = (P.z - g.z) * ux - (P.x - g.x) * uz, al = Math.abs(lat), y = P.y, v = Math.hypot(P.vx, P.vz);
    if (al > 1.25 || y > 1.7 || v < 2.5) return;
    if (P.shot) g.saveDone = true;
    const ready = g.react <= 0, gloveSide = lat * -s > 0, gr = g.p.r;
    let reach = y < .35 ? (g.act === 'fly' ? .92 : .55) : y < .95 ? (gloveSide ? .85 : .78) : y < 1.3 ? (gloveSide ? .82 : .55) : .3;
    if (!ready) reach *= .55; else reach += .13; reach += (gr.ref - 75) * .004;
    let p; if (al < .28 && y < 1.2) p = .975; else if (al < reach) p = .93 - (al - .28) / Math.max(.1, reach - .28) * .42 + (gr.ref + gr.posi - 150) / 500 - Math.min(.05, Math.max(0, v - 30) * .003) + (T.i === this.user ? .015 : this.df.gk); else p = al < reach + .15 ? .25 : .03;
    if (P.shot && P.shot.deke && al < .7) p -= .15; if (this.screened(g)) p -= .06;
    g.svY = y; g.svLat = al; g.svGlove = gloveSide;
    if (Math.random() < clamp(p, .02, .985)) this.save(g, gloveSide && y > .35 && y < 1.4, lat); else if (P.shot) { g.act = 'reach'; g.actT = 0; } }
  screened(g) { const P = this.puck; for (const o of this.onIce(this.T[1 - g.team])) { const d = Math.hypot(o.x - g.x, o.z - g.z); if (d < 2.2 && Math.abs((o.z - g.z) * (P.x - g.x) - (o.x - g.x) * (P.z - g.z)) / (Math.hypot(P.x - g.x, P.z - g.z) || 1) < .5) return true; } return false; }
  save(g, glove, lat) {
    if (this.phase === 'so') { g.act = this.puck.y < .35 ? 'fly' : 'glove'; g.actT = 0; this.puck.vx *= -.2; this.puck.vz *= .3; this.soResult(false); return; }
    const P = this.puck, T = g.T, nx = this.netX(T, true), s = Math.sign(nx), v = Math.hypot(P.vx, P.vz), shooter = P.shot && P.shot.by;
    const shotOnNet = true; if (P.shot) { this.T[1 - T.i].sog++; this.st(g.p.id).sa++; this.st(g.p.id).sv++; if (shooter) this.st(shooter.p.id).sog++; }
    const gr = g.p.r; g.act = glove ? 'glove' : P.y < .35 ? (Math.abs(lat) > .45 ? 'pad' : 'fly') : 'block'; g.actT = 0;
    if (glove && Math.random() < .62 + gr.glove / 400) { this.freeze(g); this.say(pick([`Glove save by ${g.p.last}!`, `${g.p.last} snags it out of the air!`, `Flashing leather, ${g.p.last}!`]), 2, 1); this.A.crowd.cheer(.8); tone(260, .08, 'sine', .04); return; }
    // rebound out from the net
    const out = -s, ang = (Math.random() - .5) * 1.6 + lat * .6, rs = v * (.14 + Math.random() * .2) * (1.3 - gr.reb / 100);
    P.vx = out * Math.cos(ang) * rs; P.vz = Math.sin(ang) * rs * 1.4; P.vy = Math.random() < .3 ? 2 : 0; P.x = g.x + out * .35; P.shot = null; P.pass = null; P.last = null; P.lastT = T.i; P.saveT = this.t; this.clearIcing();
    noise(.06, .07); tone(180, .06, 'square', .03);
    this.say(pick([`Save ${g.p.last}!`, `${g.p.last} kicks it out.`, `Big stop by ${g.p.last}!`, `${g.p.last} with the pad save!`, `Rebound!`]), 1.8, Math.random() < .5 ? 1 : 0); }
  freeze(g) { const P = this.puck; P.owner = null; P.vx = P.vz = P.vy = 0; P.holdBy = g; P.x = g.x; P.z = g.z; P.y = .3; P.shot = null; g.freeze = 1; this.clearIcing();
    const zs = Math.sign(g.x) * EZX, zz = Math.sign(this.lastPZ || 1) * DZ; this.whistle('Goalie covers it up', () => this.faceoff([zs, zz])); }

  /* ---------- puck ---------- */
  puckStep(dt) {
    const P = this.puck; P.cd -= dt; if (P.pass) P.pass.t += dt;
    if (P.owner) { const o = P.owner, [bx, by, bz] = this.bladePos(o); P.x = bx; P.y = Math.max(PUCKY, by); P.z = bz; P.vx = o.vx; P.vz = o.vz; P.vy = 0; this.lastPZ = P.z;
      // the carrier skating into the boards or a body can lose it
      if (o.act === 'wind' && o.actT > 1.6) { this.shoot(o, 1, true, null); }
      const b = boards(bx, bz, PUCKR); if (b) { P.x += b.nx * b.pen; P.z += b.nz * b.pen; }
      for (const s of this.allSk) if (s.on && s.team !== o.team && s.down <= 0) { const d = Math.hypot(s.x - bx, s.z - bz); if (d < .42 && Math.random() < dt * (2.2 - o.p.r.hand / 60)) { this.loose(o, s); break; } }
      return; }
    if (P.holdBy) { P.vx = P.vz = 0; return; }
    if (this.phase === 'fo' && this.pt < this.foDrop) return;
    const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
    for (let i = 0; i < n; i++) { const prev = [P.x, P.z, P.y];
      P.vy -= G9 * h; P.x += P.vx * h; P.y += P.vy * h; P.z += P.vz * h;
      if (P.y <= PUCKY) { P.y = PUCKY; if (P.vy < -1.2) { P.vy = -P.vy * .28; } else P.vy = 0; const v = Math.hypot(P.vx, P.vz); if (v > 0) { const dec = Math.min(v, (.7 + v * .08) * h); P.vx -= P.vx / v * dec; P.vz -= P.vz / v * dec; } }
      else { P.vx *= 1 - .03 * h; P.vz *= 1 - .03 * h; }
      // goal line, posts, crossbar, net
      if (this.netCheck(prev)) return;
      // goalies
      for (const T of this.T) if (T.g.on && (this.phase === 'play' || this.phase === 'so')) this.saveCheck(T.g, prev);
      if (P.owner || P.holdBy) return;
      // boards and glass
      const b = boards(P.x, P.z, PUCKR); if (b) { const top = Math.abs(P.x) > RL - CR - 2 ? 3.1 : 2.45; if (P.y > top) { this.outOfPlay(); return; }
        P.x += b.nx * b.pen; P.z += b.nz * b.pen; const vn = P.vx * b.nx + P.vz * b.nz; if (vn < 0) { const e = P.y > BH ? .3 : .5; P.vx -= (1 + e) * vn * b.nx; P.vz -= (1 + e) * vn * b.nz; P.vx *= .92; P.vz *= .92; if (-vn > 6) { noise(.05, Math.min(.12, -vn * .006)); } } }
      // sticks and bodies
      if (this.phase === 'play' || this.phase === 'so' || this.phase === 'fo') this.touch(h); if (P.owner) return; }
    this.lastPZ = P.z;
  }
  touch(h) {
    const P = this.puck, v = Math.hypot(P.vx, P.vz);
    for (const s of this.allSk) { if (!s.on || s.down > 0) continue; if (P.cd > 0 && P.relBy === s) continue; if (s.cd > 0) continue;
      const [bx, , bz] = this.bladePos(s); const db = Math.hypot(P.x - bx, P.z - bz);
      if (db < .62 && P.y < .5) { let p = db < .45 ? 1 : .55; const rel = Math.hypot(P.vx - s.vx, P.vz - s.vz);
        if (rel > 11) p = clamp(1.05 - (rel - 11) * .045 + (s.p.r.hand - 70) / 200, .25, 1);
        if (P.pass && P.pass.to !== s && P.pass.t < .12) p *= .4;
        if (P.shot && P.shot.team !== s.team) p *= .55;   // shot block / deflection
        if (P.shot && P.shot.team === s.team && P.shot.by !== s) { // tip-in: redirect toward the net
          const gx = this.netX(s.T, false); if (Math.abs(gx - P.x) < 9 && Math.random() < .35) { const d = Math.hypot(gx - P.x, -P.z) || 1; P.vx = (gx - P.x) / d * v * .8; P.vz = (rand(-.7, .7) - P.z) / d * v * .8; P.vy = rand(0, 1.5); this.say(`Tipped by ${this.name(s)}!`, 1.5); P.shot.by = s; P.last = s; P.lastT = s.team; P.cd = .1; P.relBy = s; return; } }
        if (Math.random() < p) { this.gain(s); return; }
        else { // bobble: it bounces off the stick
          P.vx *= -.25; P.vz *= -.25; P.last = s; P.lastT = s.team; P.cd = .08; P.relBy = s; this.clearIcing(); if (P.shot && P.shot.team !== s.team) { this.say(`Blocked by ${this.name(s)}!`, 1.4); P.shot = null; } return; } }
      // bodies block shots
      const dbody = Math.hypot(P.x - s.x, P.z - s.z); if (dbody < .38 && P.y < 1.5 && v > 5 && !(P.relBy === s && P.cd > 0)) { const nx = (P.x - s.x) / (dbody || 1), nz = (P.z - s.z) / (dbody || 1); const vn = P.vx * nx + P.vz * nz; if (vn < 0) { P.vx -= 1.4 * vn * nx; P.vz -= 1.4 * vn * nz; P.vx *= .4; P.vz *= .4; P.last = s; P.lastT = s.team; this.clearIcing(); if (P.shot && P.shot.team !== s.team) { this.say(`${this.name(s)} blocks the shot!`, 1.4); P.shot = null; } } } }
  }
  gain(s) { const P = this.puck; const prevT = P.lastT, wasPass = P.pass && P.pass.by;
    if (wasPass && P.pass.by.team === s.team) { s._assist = [P.pass.by, ...(P.pass.by._assist || []).slice(0, 1)].filter(x => x !== s); } else s._assist = [];
    if (P.shot && P.shot.team === s.team) s._assist = []; if (P.lastT !== s.team && P.saveT && this.t - P.saveT < 1.2) s._assist = [];
    P.owner = s; P.pass = null; P.shot = null; P.holdBy = null; P.last = s; P.lastT = s.team; this.clearIcing(); s.hold = 0;
    if (this.delayed && this.delayed.team === s.team) { this.callDelayed(); } }
  clearIcing() { this.icing = null; }
  icingCheck(sk) { if (this.cfg.icing === false || this.mode !== 'game') return; const T = sk.T; if (this.ax(T, sk.x) < 0 && this.skCount(T) >= this.skCount(this.T[1 - T.i])) this.icing = { team: T.i }; else this.icing = null; }
  netCheck(prev) {
    const P = this.puck;
    for (const s of [-1, 1]) { const gx = s * GLX, was = (prev[0] - gx) * s, now = (P.x - gx) * s;
      // the whole puck has to be over the line, between the posts and under the bar
      if (was < PUCKR && now >= PUCKR && Math.abs(P.z) < GW - PUCKR && P.y < GH - PUCKR && Math.abs(prev[1]) < GW + .2) { this.goal(s); return true; }
      if (was < 0 && now >= 0) { // reaching the goal line in front of the net
        const az = Math.abs(P.z); if (az < GW - PUCKR && P.y < GH - PUCKR) { continue; }
        if (az < GW + PUCKR + .03 && P.y < GH + .05) { // post or crossbar
          if (P.y > GH - PUCKR - .02 && az < GW) { P.vy = -Math.abs(P.vy) * .5 - 1; P.vx *= .7; } else { P.vx = -P.vx * .55; P.vz += Math.sign(P.z) * Math.abs(P.vx) * .4; }
          P.x = gx - s * .05; tone(1760, .35, 'triangle', .07); tone(2640, .25, 'sine', .03); this.say(pick(['Off the post!', 'Clank! Hits the iron!', 'Rings it off the post!']), 1.8, 1); this.A.crowd.cheer(.6); return false; }
        // wide of the net: icing?
        if (this.icing && this.T[this.icing.team].dir === s && (this.phase === 'play')) { const T = this.T[this.icing.team]; this.whistle('Icing', () => this.faceoff([-T.dir * EZX, Math.sign(P.z || 1) * DZ])); return true; }
        if (P.shot) { P.shot = null; } }
      // the net frame from behind or the side
      // inside the net: the mesh catches it (back, sides and roof)
      { const ax = (P.x - gx) * s, pax = (prev[0] - gx) * s; if (pax > 0 && pax < GD && Math.abs(prev[1]) < GW && prev[2] < GH) { const back = GD * (1 - Math.min(1, (P.z / GW) ** 2) * .32) - PUCKR;
          if (ax > back) { P.x = gx + s * back; P.vx = -P.vx * .12; P.vz *= .5; P.vy *= .5; }
          if (Math.abs(P.z) > GW - PUCKR) { P.z = Math.sign(P.z) * (GW - PUCKR); P.vz = -P.vz * .15; P.vx *= .6; }
          const roof = GH - (Math.max(0, ax) / GD) * .45 - PUCKR; if (P.y > roof) { P.y = roof; P.vy = -Math.abs(P.vy) * .2; P.vx *= .6; P.vz *= .6; }
          continue; } }
      const ax = (P.x - gx) * s; if (ax > 0 && ax < GD + .05 && Math.abs(P.z) < GW + .06 && P.y < GH + .05) { const pax = (prev[0] - gx) * s;
        if (pax >= GD + .05) { P.x = gx + s * (GD + .06); P.vx = -P.vx * .3; } else if (Math.abs(prev[1]) >= GW + .06) { P.z = Math.sign(P.z) * (GW + .07); P.vz = -P.vz * .3; } else if (pax <= 0 && !this.inNet) { P.vx *= -.3; } } }
    return false;
  }

  /* ---------- rules ---------- */
  rules() {
    const P = this.puck; if (this.mode !== 'game' || this.phase !== 'play') return;
    // offside: an attacker over the blue line before the puck
    if (this.cfg.offside !== false) { const pp = this._prevPX ?? P.x; for (const T of this.T) { const was = this.ax(T, pp), now = this.ax(T, P.x);
        if (was < BLX && now >= BLX && P.lastT === T.i && !P.shot) { const off = this.onIce(T).find(s => s !== P.owner && this.ax(T, s.x) > BLX + .6 && s !== P.last);
          if (off) { this.whistle(`Offside: ${this.num(off)}`, () => this.faceoff([T.dir * NZX, Math.sign(P.z || 1) * DZ])); break; } } } }
    this._prevPX = P.x;
    // delayed penalty: the other team keeps playing until the offenders touch it
    if (this.delayed && P.owner && P.owner.team === this.delayed.team) this.callDelayed();
    // pull the goalie late when down by one or two
    if (this.period === 3 && !this.ot) for (const T of this.T) { const op = this.T[1 - T.i], down = op.score - T.score; const want = this.clock < Math.max(25, this.per * 60 * .07) && down >= 1 && down <= 2;
      if (want && !T.pulled && this.carrierTeam() === T.i && this.ax(T, P.x) > 0) { T.pulled = true; this.setOn(); const sk = T.sk[5]; sk.x = 0; sk.z = -RW + 1; sk.vx = sk.vz = 0; T.g.on = false; this.say(`${T.Tm.name} pull their goalie for the extra attacker!`, 2.5); } }
  }
  outOfPlay() { const P = this.puck; this.whistle('Puck out of play', () => this.faceoff(this.nearDot(P.x, P.z))); }
  nearDot(x, z) { const L = [[0, 0]]; for (const a of [-1, 1]) for (const b of [-1, 1]) { L.push([a * NZX, b * DZ]); L.push([a * EZX, b * DZ]); } return L.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0]; }
  whistle(why, next, len = 1.8) { if (this.phase !== 'play' && this.phase !== 'fo') return; this.phase = 'stop'; this.pt = 0; this.next = next; this.stopLen = len; this.banner(`<small>WHISTLE</small>${why}`, len); this.say(why, 2.5, 1);
    tone(2900, .35, 'sine', .05); tone(3100, .25, 'sine', .03); for (const T of this.T) if (T.pulled) { T.pulled = false; } if (this.delayed) this.callDelayed(true); }
  penalty(sk, type) { if (this.cfg.pens === false || this.mode !== 'game') return; if (this.delayed) return;
    this.delayed = { team: sk.team, sk, pid: sk.p.id, type }; this.say(`Penalty coming on ${this.num(sk)}: ${type}.`, 2.5, 1); this.updHud(true);
    if (this.carrierTeam() === sk.team) this.callDelayed(); }
  callDelayed(atWhistle) { const d = this.delayed; if (!d) return; this.delayed = null; const T = this.T[d.team], len = 120 * this.scale;
    this.pens.push({ team: d.team, pid: d.pid, left: Math.max(20, len), type: d.type }); this.st(d.pid).pim += 2; this.T[1 - d.team].ppo++;
    const p = d.sk.p, z = this.puck.x;
    if (!atWhistle) this.whistle(`${d.type}: ${this.num(d.sk)}, 2 minutes`, () => { this.faceoff([-T.dir * EZX, Math.sign(this.puck.z || 1) * DZ]); this.say(`${this.T[1 - d.team].Tm.name} go on the power play.`, 3, 2); }, 2.4);
    else { const nx = this.next; this.banner(`<small>PENALTY</small>${d.type}<br><span style="font-size:.5em">${this.num(d.sk)} · 2:00</span>`, 2.4); this.stopLen = 2.4; this.next = () => this.faceoff([-T.dir * EZX, Math.sign(this.puck.z || 1) * DZ]); } }
  endPens() { for (const p of this.pens.slice()) if (p.left <= 0) { this.pens.splice(this.pens.indexOf(p), 1); this.say(`${this.T[p.team].Tm.name} back to full strength.`, 2.5); this.backOn(p.team); } }
  backOn(team) { const T = this.T[team]; const before = new Set(T.sk.filter(s => s.on)); this.setOn(); for (const s of T.sk) if (s.on && !before.has(s)) { s.x = 0; s.z = -RW + 1; s.vx = 0; s.vz = 3; this.dress(s); } }

  /* ---------- goals ---------- */
  goal(s) {
    if (this.phase !== 'play' && this.phase !== 'so') return; const P = this.puck, T = this.T.find(t => t.dir === s), op = this.T[1 - T.i];
    this.inNet = true; P.shot = null;
    if (this.phase === 'so') { this.soResult(true); return; }
    if (this.mode === 'practice') { this.A.goalLight(s, true); this.horn(true); this.banner('<small>PRACTICE</small>GOAL!', 1.4); this.phase = 'stop'; this.pt = 0; this.stopLen = 1.4; this.next = () => { this.A.goalLight(s, false); this.inNet = false; this.startPractice(); }; return; }
    const scorer = P.shot && P.shot.team === T.i ? P.shot.by : (P.last && P.last.team === T.i ? P.last : this.onIce(T).sort((a, b) => this.dist(a, P) - this.dist(b, P))[0]);
    const own = P.last && P.last.team !== T.i && !P.shot;
    const as = (scorer && scorer._assist || []).filter(a => a && a.team === T.i && a !== scorer).slice(0, 2);
    T.score++; T.sog++; const pp = this.ppState(), ppg = pp && pp.team === T.i, shg = pp && pp.team === op.i;
    if (scorer) { this.st(scorer.p.id).g++; this.st(scorer.p.id).sog++; } for (const a of as) this.st(a.p.id).a++;
    if (op.g.on) { this.st(op.g.p.id).sa++; this.st(op.g.p.id).ga++; }
    if (!ppg) { for (const k of this.onIce(T)) this.st(k.p.id).pm++; for (const k of this.onIce(op)) this.st(k.p.id).pm--; }
    if (ppg) { T.ppg++; const pe = this.pens.filter(p => p.team === op.i).sort((a, b) => a.left - b.left)[0]; if (pe) { this.pens.splice(this.pens.indexOf(pe), 1); } }
    if (this.delayed && this.delayed.team === op.i) this.delayed = null;
    this.goalLog = this.goalLog || []; this.goalLog.push({ team: T.i, by: scorer && scorer.p, as: as.map(a => a.p), per: this.period, clock: this.clock, pp: ppg, sh: shg, en: !op.g.on });
    this.phase = 'goal'; this.pt = 0; this.repDone = false; this.goalAt = this.t; this.goalTeam = T.i; this.scorer = scorer;
    this.A.goalLight(s, true); this.A.crowd.cheer(T.i === 0 ? 6 : 2.5); this.horn(T.i === 0);
    const who = scorer ? `${scorer.p.first} ${scorer.p.last}` : T.Tm.name;
    const ast = as.length ? 'Assists: ' + as.map(a => a.p.last).join(', ') : 'Unassisted';
    this.banner(`<small>${ppg ? 'POWER PLAY GOAL' : shg ? 'SHORTHANDED GOAL' : !op.g.on ? 'EMPTY NET GOAL' : 'GOAL'}</small>${T.Tm.name.toUpperCase()}<br><span style="font-size:.42em">${who}${scorer ? ' (' + this.st(scorer.p.id).g + ')' : ''} · ${ast}</span>`, 3.2);
    this.say(own ? `Off a ${op.Tm.name} skate and in! ${who} gets credit.` : pick([`He shoots, he scores! ${who}!`, `${who} buries it!`, `GOAL! ${who} finds the back of the net!`, `${who} beats ${op.g.on ? op.g.p.last : 'the empty net'}!`, `What a finish by ${who}!`]), 3.5, 2);
    if (scorer) { scorer.act = 'cel'; scorer.actT = 0; }
    for (const t of this.T) t.pulled = false;
    if (this.ot) { this.otWin = true; }
    this.updHud(true);
  }
  horn(home) { if (home) { tone(110, 1.6, 'sawtooth', .05); tone(165, 1.6, 'sawtooth', .04); tone(220, 1.6, 'sawtooth', .03); } else tone(330, .4, 'triangle', .04); noise(1.6, .05); }
  afterGoal() { this.A.goalLight(1, false); this.A.goalLight(-1, false); this.inNet = false;
    if (this.otWin) { this.endGame(); return; } this.phase = 'wait'; this.fade(() => this.faceoff([0, 0])); }

  /* ---------- periods ---------- */
  periodEnd() { if (this.phase !== 'play') return; tone(140, 1.2, 'sawtooth', .04);
    const tied = this.T[0].score === this.T[1].score;
    if (this.period >= 3 && !tied) { this.endGame(); return; }
    if (this.period >= 3 && this.ot && !this.cfg.playoff) { // regular-season overtime ended tied
      if (this.cfg.shootout === false) { this.endGame(); return; }
      this.phase = 'pso'; this.pt = 0; this.banner('<small>END OF OVERTIME</small>Shootout!', 2.5); return; }
    this.phase = 'int'; this.pt = 0; this.banner(`<small>END OF ${PER[this.period - 1]} PERIOD</small>${this.T[0].Tm.id} ${this.T[0].score} – ${this.T[1].score} ${this.T[1].Tm.id}<br><span style="font-size:.4em">Shots ${this.T[0].sog}–${this.T[1].sog}</span>`, 3.2);
    this.say(this.period >= 3 ? 'Tied after regulation. We\'re going to overtime!' : 'That\'s the end of the period.', 3, 2); }
  nextPeriod() { this.period++; for (const T of this.T) { T.dir *= -1; T.pulled = false; }
    if (this.period > 3) { this.ot = true; this.clock = this.cfg.playoff ? this.per * 60 : Math.min(5, this.per) * 60; this.say(this.cfg.playoff ? 'Sudden death overtime! Next goal wins.' : '3-on-3 overtime! Next goal wins.', 3.5, 2); }
    else this.clock = this.per * 60; this.faceoff([0, 0], `Start of the ${PER[this.period - 1]} period`); }

  /* ---------- shootout ---------- */
  startShootout() { const first = this.mode === 'shootout' ? (this.user ?? 0) : 1; this.so = { round: 0, first, turn: first, a: [], b: [] }; this.ot = true; this.setOn(); this.soNext(); }
  soNext() { const S = this.so, T = this.T[S.turn], op = this.T[1 - S.turn], n = (S.turn === 0 ? S.a : S.b).length;
    // shooters in order: the best shooters on the team (a Be a Pro player shoots first)
    let pool = T.lu.lines.flatMap(l => [l.C, l.LW, l.RW]).sort((a, b) => (b.r.shot + b.r.hand) - (a.r.shot + a.r.hand));
    if (this.cfg.me && this.cfg.me.team === T.lu.tid) pool = [this.cfg.me, ...pool.filter(p => p.id !== 'ME')];
    const p = pool[n % pool.length];
    for (const t of this.T) { t.sk.forEach(s => { s.on = false; }); t.g.on = false; }
    const sk = T.sk[0]; sk.on = true; sk.p = p; this.dress(sk); op.g.on = true; this.soSk = sk; sk._soPlan = null; sk._soSide = null;
    const s = T.dir; sk.x = -s * 1; sk.z = 0; sk.vx = sk.vz = 0; sk.ry = Math.atan2(s, 0); sk.act = 'skate'; sk.down = 0; sk.cd = 0;
    const g = op.g, nx = this.netX(op, true); g.x = nx - Math.sign(nx) * .7; g.z = 0; g.act = 'ready'; g.react = 0; g.shotId = -1; g.readZ = null;
    Object.assign(this.puck, { x: sk.x, z: 0, y: PUCKY, vx: 0, vz: 0, vy: 0, owner: sk, holdBy: null, shot: null, pass: null });
    this.phase = 'so'; this.pt = 0; this.soT = 0; this.ctrl = T.i === this.user ? sk : null; this.inNet = false; this.A.goalLight(1, false); this.A.goalLight(-1, false);
    this.banner(`<small>SHOOTOUT · ROUND ${S.round + 1}</small>${p.first} ${p.last}<br><span style="font-size:.45em">${T.Tm.name}</span>`, 1.8); this.updHud(true); }
  soAI(sk, dt) { const P = this.puck, T = sk.T, gx = this.netX(T, false), d = T.dir; if (sk === this.ctrl) return;
    const dist = Math.abs(gx - sk.x); sk._soPlan = sk._soPlan || (Math.random() < .5 ? 'shoot' : 'deke'); const side = sk._soSide || (sk._soSide = Math.random() < .5 ? -1 : 1);
    const tz = dist > 10 ? side * 2.5 : dist > 5 ? -side * 1.2 : side * .6; sk.cmd = { x: d, z: clamp((tz - sk.z) * .4, -.8, .8), m: 1 };
    if (P.owner === sk) { if (sk._soPlan === 'shoot' && dist < rand(7, 11)) this.shoot(sk, .9, false, null); else if (sk._soPlan === 'deke' && dist < 3.5) { sk.deke = .45; this.shoot(sk, .85, false, { z: -Math.sign(this.T[1 - T.i].g.z || side) * (GW - .2), y: .2 }); } } }
  soResult(goal) { const S = this.so; if (S.done) return; S.done = true; const T = this.T[S.turn]; (S.turn === 0 ? S.a : S.b).push(goal);
    this.phase = 'stop'; this.pt = 0; this.stopLen = 1.8;
    if (goal) { this.A.goalLight(T.dir, true); this.A.crowd.cheer(3); this.horn(T.i === 0); this.say(`${this.soSk.p.last} scores!`, 2, 2); } else this.say(pick(['Stopped!', 'No goal!', 'The goalie wins that one!']), 2, 2);
    this.next = () => { S.done = false; const a = S.a.filter(x => x).length, b = S.b.filter(x => x).length, na = S.a.length, nb = S.b.length;
      let over = false; if (na <= 3 && nb <= 3) over = a + (3 - na) < b || b + (3 - nb) < a; if (na >= 3 && nb >= 3 && na === nb && a !== b) over = true;
      if (over) { this.soWin = a > b ? 0 : 1; if (this.mode === 'game') this.T[this.soWin].score++; this.endGame(); return; }
      S.turn = 1 - S.turn; S.round = Math.min(na, nb); this.soNext(); }; this.updHud(true); }
  /* ---------- practice ---------- */
  startPractice() { this.setOn(); for (const T of this.T) T.sk.forEach(s => { s.on = T.i === 0 && s.role === 'C'; }); this.T[0].g.on = false; this.T[1].g.on = true;
    const sk = this.T[0].sk[0]; sk.x = 0; sk.z = 0; this.ctrl = sk; const g = this.T[1].g, nx1 = this.netX(this.T[1], true); g.x = nx1 - Math.sign(nx1) * .7; g.z = 0;
    Object.assign(this.puck, { x: 1, z: 0, y: PUCKY, vx: 0, vz: 0, owner: null }); this.phase = 'play'; this.say('Practice: skate, deke and shoot on the goalie. Goals put the puck back at centre.', 5); }

  /* ---------- end ---------- */
  endGame() { if (this.phase === 'end') return; this.phase = 'end'; this.pt = 0; this.P.show(false);
    const a = this.T[0].score, b = this.T[1].score; const otType = this.so ? 'SO' : this.ot ? 'OT' : null;
    for (const T of this.T) { const won = T.score > this.T[1 - T.i].score; const gp = T.g.p; const gs = this.st(gp.id); gs.gp = 1; gs.w = won ? 1 : 0; gs.l = !won && !otType ? 1 : 0; gs.otl = !won && otType ? 1 : 0; if (gs.ga === 0 && !this.so) gs.so = 1;
      const all = new Set(); T.lu.lines.forEach(l => Object.values(l).forEach(p => all.add(p))); T.lu.pairs.forEach(l => Object.values(l).forEach(p => all.add(p))); for (const p of all) this.st(p.id).gp = 1; }
    for (const id in this.stats) { const s = this.stats[id]; s.pts = s.g + s.a; }
    this.A.crowd.cheer(a > b ? 5 : 1); speak(`That's the final. ${this.T[0].Tm.name} ${a}, ${this.T[1].Tm.name} ${b}.`, 2); this.banner(`<small>FINAL${otType ? ' / ' + otType : ''}</small>${this.T[0].Tm.id} ${a} – ${b} ${this.T[1].Tm.id}`, 0);
    const res = { home: this.T[0].lu.tid, away: this.T[1].lu.tid, gh: a, ga: b, ot: otType, stats: this.stats, sh: this.T[0].sog, sa: this.T[1].sog, hits: [this.T[0].hits, this.T[1].hits], fo: [this.T[0].fow, this.T[1].fow], pp: [this.T[0].ppg + '/' + this.T[0].ppo, this.T[1].ppg + '/' + this.T[1].ppo], goals: this.goalLog || [], so: this.so, mode: this.mode };
    this.result = res; }
  dispose() { hush(); removeEventListener('keydown', this.onKey); document.removeEventListener('visibilitychange', this.onVis); $('gl').removeEventListener('pointerdown', this.onTap); this.P.show(false); ['pads', 'acts'].forEach(i => { const e = $(i); e && e.remove(); });
    this.el.style.display = 'none'; this.banner(''); this.tagEl.remove(); this.nameEl.remove(); this.A.goalLight(1, false); this.A.goalLight(-1, false); }

  /* ---------- replays ---------- */
  record(dt) { if (this.phase === 'replay') return;
    const P = this.puck, f = { t: this.t, p: [P.x, P.y, P.z], s: this.allSk.map(s => [s.x, s.z, s.ry, s.act, s.actT, s.ph, s.amp, s.spd, s.on ? 1 : 0, P.owner === s ? 1 : 0, s.turn || 0]), g: this.T.map(T => [T.g.x, T.g.z, T.g.ry, T.g.act, T.g.actT, T.g.on ? 1 : 0, T.g.svY, T.g.svLat, T.g.svGlove]) };
    this.rec[this.recI % 480] = f; this.recI++; }
  startReplay() { const n = Math.min(this.recI, 480), frames = []; for (let i = this.recI - n; i < this.recI; i++) frames.push(this.rec[i % 480]); const from = frames.findIndex(f => f.t > this.goalAt - 4.2);
    this.rep = frames.slice(Math.max(0, from)); if (this.rep.length < 10) { this.afterGoal(); return; } this.phase = 'replay'; this.repT = 0; this.repCam = Math.random() < .5 ? 0 : 1; this.banner('<small>REPLAY</small>', 0); $('ban').classList.add('rep'); this.P.show(false); }
  replayStep(dt) { this.repT += dt; const R = this.rep, t0 = R[0].t, tt = t0 + this.repT * .65, last = R[R.length - 1];
    if (tt >= last.t || this.repT > 9) { this.endReplay(); return; }
    if (this.user != null && this.repT > .6) { const I = this.readInput(); if (I.shootD || I.passD || I.checkD) { this.endReplay(); return; } }
    let i = 0; while (i < R.length - 2 && R[i + 1].t < tt) i++; const a = R[i], b = R[i + 1], u = clamp((tt - a.t) / ((b.t - a.t) || 1), 0, 1);
    this.allSk.forEach((s, k) => { const A = a.s[k], B = b.s[k]; s.x = lerp(A[0], B[0], u); s.z = lerp(A[1], B[1], u); s.ry = A[2] + wrapA(B[2] - A[2]) * u; s.act = A[3]; s.actT = lerp(A[4], B[4], u); s.ph = lerp(A[5], B[5], u); s.amp = A[6]; s.spd = A[7]; s.on = !!A[8]; s._has = A[9]; s.turn = A[10] || 0; });
    this.T.forEach((T, k) => { const A = a.g[k], B = b.g[k]; T.g.x = lerp(A[0], B[0], u); T.g.z = lerp(A[1], B[1], u); T.g.ry = A[2]; T.g.act = A[3]; T.g.actT = lerp(A[4], B[4], u); T.g.on = !!A[5]; T.g.svY = A[6]; T.g.svLat = A[7]; T.g.svGlove = A[8]; });
    this.puck.x = lerp(a.p[0], b.p[0], u); this.puck.y = lerp(a.p[1], b.p[1], u); this.puck.z = lerp(a.p[2], b.p[2], u);
    this.render(dt * .65, true); }
  endReplay() { if (this.phase !== 'replay') return; $('ban').classList.remove('rep'); this.banner(''); for (const s of this.allSk) s._has = 0; this.phase = 'goal'; this.repDone = true; this.afterGoal(); if (this.user != null) this.P.show(true); }

  /* ---------- drawing ---------- */
  render(dt, replay) {
    const P = this.puck, cam = this.camera;
    for (const sk of this.allSk) { const A = sk.A; A.g.visible = sk.on; A.stick.visible = sk.on; if (!sk.on) continue; A.g.position.set(sk.x, 0, sk.z); A.g.rotation.y = sk.ry; this.pose(sk, dt); const b = this.bladePos(sk); placeStick(A, b[0], b[1], b[2], sk.ry); }
    for (const T of this.T) { const g = T.g, A = g.A; A.g.visible = g.on; A.stick.visible = g.on; if (!g.on) continue; A.g.position.set(g.x, 0, g.z); A.g.rotation.y = g.ry; this.gPose(g, dt); const [fx, fz] = [Math.sin(g.ry), Math.cos(g.ry)]; placeStick(A, g.x + fx * .62 + fz * .12, .02, g.z + fz * .62 - fx * .12, g.ry); }
    this.puckM.position.set(P.x, P.y, P.z); this.puckM.visible = !(P.holdBy && P.y > .2); this.shadow.position.set(P.x, .004, P.z); this.shadow.material.opacity = clamp(.5 - P.y * .3, .05, .5);
    // ice spray bits
    this.sprays.update(dt);
    this.camStep(dt, replay);
    // marker under the player you control
    const c = this.ctrl; if (c && c.on && this.user != null && !replay && this.phase !== 'end') { this.ring.visible = true; this.ring.position.set(c.x, .02, c.z); this.ring.material.color.set(this.T[this.user].Tm.c3 || '#fde047'); this.tagsE.place(this.tagEl, cam, c.x, 2.35, c.z, '▼ ' + (c.p.num) + ' ' + c.p.last + (this.puck.owner === c ? '' : ''), '#fde047'); }
    else { this.ring.visible = false; this.tagsE.place(this.tagEl, cam, 0, 0, 0, ''); }
    const o = P.owner; if (o && o !== c && !replay) this.tagsE.place(this.nameEl, cam, o.x, 2.25, o.z, o.p.num + ' ' + o.p.last, '#fff'); else this.tagsE.place(this.nameEl, cam, 0, 0, 0, '');
    // touch buttons follow the situation
    if (this.user != null && touch) { const has = P.owner && P.owner.team === this.user; const ck = $('bCk'), pa = $('bPa'); if (ck) { const t = has ? 'DEKE' : 'CHECK'; if (ck.textContent !== t) ck.textContent = t; } if (pa) { const t = has ? 'PASS' : 'SWITCH'; if (pa.textContent !== t) pa.textContent = t; } }
  }
  pose(sk, dt) {
    // a real skating stance: knees bent, hips back, chest and head up; strides push out to the side and back,
    // and the outside leg crosses over on tight turns
    const A = sk.A, k = 'r27_' + A.C._id, side = sk.p.shoots === 'L' ? -1 : 1, s = Math.sin(sk.ph), a = clamp(sk.amp, 0, 1), sp = clamp(sk.spd / 9, 0, 1);
    const L = (o, u, f) => [o, u, f]; const mix = (p, q, w) => [lerp(p[0], q[0], w), lerp(p[1], q[1], w), lerp(p[2], q[2], w)];
    const turn = clamp(sk.turn || 0, -3, 3), cross = sp > .35 && Math.abs(turn) > .9 ? clamp((Math.abs(turn) - .9) / 1.2, 0, 1) : 0, inR = turn < 0; // turning right?
    const glideT = L(.14, -.62, .77), glideS = L(.04, -1, -.3);                       // knees well bent, shins angled forward
    const pushT = L(.58, -.74, -.2), pushS = L(.64, -.76, -.05);                        // leg driving out to the side and back
    const recT = L(.04, -.5, .86), recS = L(0, -1, -.36);                              // leg coming back under the body
    const crossT = L(-.42, -.55, .72), crossS = L(-.3, -1, -.25);                      // outside leg stepping over
    const wR = clamp((s + 1) / 2, 0, 1), wL = 1 - wR;
    const leg = (push, outside) => { const t = mix(recT, pushT, push), sh = mix(recS, pushS, push); if (outside && cross > 0 && push < .45) return [mix(t, crossT, cross * (1 - push * 2)), mix(sh, crossS, cross * (1 - push * 2))]; return [t, sh]; };
    const [tR, sR] = leg(wR, cross > 0 && !inR), [tL, sL] = leg(wL, cross > 0 && inR);
    const P = { hip: 6 + sp * 8, lean: 3 + sp * 3, head: -40 - sp * 6, drop: .24 + sp * .04 + a * .02, roll: turn * 4 * sp,
      thighR: mix(glideT, tR, a), shinR: mix(glideS, sR, a), thighL: mix(glideT, tL, a), shinL: mix(glideS, sL, a) };
    // hands on the stick: bottom hand low on the shooting side, top hand at the hip; the free arm swings on a hard stride
    const bot = side > 0 ? 'R' : 'L', top = side > 0 ? 'L' : 'R'; const has = this.puck.owner === sk || sk._has; const sw = Math.sin(this.t * 7.5 + sk.ph) * (has ? .25 : .06);
    P['arm' + bot] = L(.28, -.72, .62 + sw * .3); P['fore' + bot] = L(.06, -.62, .78); P['arm' + top] = L(-.08, -.58, .8); P['fore' + top] = L(-.32, -.32, .88);
    if (!has && sp > .55 && a > .5 && sk.act === 'skate') { const swing = Math.sin(sk.ph) * side; P['arm' + top] = L(.35, -.65, swing * .7); P['fore' + top] = L(.2, -.5, .3 + swing * .5); }
    if (sk.act === 'wind') { const u = clamp(sk.actT / .35, 0, 1); P['arm' + bot] = mix(P['arm' + bot], L(.55, .35, -.6), u); P['fore' + bot] = mix(P['fore' + bot], L(.4, .6, -.4), u); P['arm' + top] = mix(P['arm' + top], L(.3, .4, -.2), u); P.lean += 4 * u; P.drop += .04 * u; }
    else if (sk.act === 'shoot') { const u = clamp(sk.actT / .3, 0, 1); P['arm' + bot] = L(-.1, lerp(-.3, .45, u), 1); P['fore' + bot] = L(-.05, lerp(-.2, .45, u), 1); P['arm' + top] = L(-.4, lerp(-.1, .45, u), .8); P.lean += 8; }
    else if (sk.act === 'poke') { const u = Math.sin(clamp(sk.actT / .35, 0, 1) * Math.PI); P['arm' + bot] = mix(P['arm' + bot], L(.1, -.3, 1), u); P['fore' + bot] = mix(P['fore' + bot], L(0, -.35, 1), u); P.lean += 10 * u; }
    else if (sk.act === 'check') { const u = Math.sin(clamp(sk.actT / .42, 0, 1) * Math.PI); P.hip += 6 * u; P.lean += 10 * u; P.roll += -side * 14 * u; P['arm' + top] = L(.75, .05, .5); P['fore' + top] = L(.2, .6, .5); P['arm' + bot] = L(.7, -.15, .55); P['fore' + bot] = L(.3, .5, .6); P.thighL = L(.2, -.7, .65); P.thighR = L(.2, -.7, .65); }
    else if (sk.act === 'cel') { P.armR = L(.45, 1, .15); P.foreR = L(.2, 1, .1); P.armL = L(.5, .9, .2); P.foreL = L(.2, 1, .1); P.hip = 4; P.lean = 0; P.head = -6; P.drop = .1; }
    else if (sk.act === 'fo') { P.hip = 22; P.lean = 10; P.head = -34; P.drop = .3; P.thighR = L(.4, -.62, .62); P.shinR = L(.1, -1, -.2); P.thighL = L(.4, -.62, .62); P.shinL = L(.1, -1, -.2); }
    else if (sk.act === 'down') { const u = clamp(sk.actT / .25, 0, 1); P.thighR = L(.05, -.05, 1); P.shinR = L(0, -1, 0); P.thighL = L(.1, -.6, .5); P.shinL = L(0, -.1, -1); P.drop = .5 * u; P.hip = 20; P.lean = 30 * u; P.head = -10; P.roll = 0; P.armR = L(.6, -.2, .6); P.armL = L(.6, -.2, .6); }
    if (TEST && window.__pov) Object.assign(P, window.__pov);
    AP[k] = P; drive(A.C, dt, 0, k, { clip: 'idle' });
  }
  gPose(g, dt) {
    // ready stance: wide and low, glove up and open, blocker out, stick flat; saves reach for the puck with the glove,
    // the blocker or a pad kicked out along the ice
    const A = g.A, k = 'r27g_' + A.C._id, L = (o, u, f) => [o, u, f], u = clamp(g.actT / .12, 0, 1), back = clamp((g.actT - .55) / .35, 0, 1), w = u * (1 - back);
    const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
    const P = { hip: 2, lean: 6, head: -32, drop: .27, thighR: L(.45, -.74, .5), shinR: L(.26, -1, -.05), thighL: L(.45, -.74, .5), shinL: L(.26, -1, -.05),
      armL: L(.72, -.18, .62), foreL: L(.3, .55, .78), armR: L(.58, -.5, .62), foreR: L(.12, -.58, .82) };
    const y = g.svY ?? .6, al = clamp(Math.abs(g.svLat ?? .5), 0, 1.3), gl = g.svGlove ?? true;   // where the puck crossed: height, distance from the middle, glove side?
    const reach = (yy) => L(clamp(.35 + al * .65, .35, 1), clamp((yy - 1.05) * 1.6, -.75, .9), .38);
    if (g.act === 'fly' || g.act === 'pad') { const fly = { drop: lerp(.27, .56, w), hip: 0, lean: 10, thighR: mix(P.thighR, L(.68, -.66, .3), w), shinR: mix(P.shinR, L(.96, -.06, -.28), w), thighL: mix(P.thighL, L(.68, -.66, .3), w), shinL: mix(P.shinL, L(.96, -.06, -.28), w) };
      Object.assign(P, fly); if (g.act === 'pad' && al > .45) { const sd = gl ? 'L' : 'R'; P['thigh' + sd] = mix(P['thigh' + sd], L(.95, -.28, .12), w); P['shin' + sd] = mix(P['shin' + sd], L(1, -.03, -.08), w); } }
    if (g.act === 'glove') { P.armL = mix(P.armL, reach(y), w); P.foreL = mix(P.foreL, reach(y + .35), w); P.drop = lerp(.27, .34, w); P.roll = 8 * w; }
    else if (g.act === 'block') { P.armR = mix(P.armR, reach(y), w); P.foreR = mix(P.foreR, reach(y + .2), w); P.drop = lerp(.27, .34, w); P.roll = -8 * w; }
    if (g.act === 'reach') { const sd = gl ? 'L' : 'R'; if (y < .4) { P['thigh' + sd] = mix(P['thigh' + sd], L(.95, -.3, .1), w); P['shin' + sd] = mix(P['shin' + sd], L(1, -.05, -.05), w); P.drop = lerp(.27, .5, w); }
      else { P['arm' + sd] = mix(P['arm' + sd], reach(y), w); P['fore' + sd] = mix(P['fore' + sd], reach(y + .3), w); } P.roll = (gl ? 10 : -10) * w; }
    AP[k] = P; drive(A.C, dt, 0, k, { clip: 'idle' });
  }
  camStep(dt, replay) {
    const cam = this.camera, P = this.puck, tall = H() > W(); let mode = this.camMode === 'auto' ? (tall ? 'vertical' : 'broadcast') : this.camMode;
    const v = this._cv || (this._cv = new THREE.Vector3()), l = this._cl || (this._cl = new THREE.Vector3()), k = Math.min(1, dt * 3.2);
    let fx = P.x, fz = P.z; if (this.phase === 'goal' && this.scorer) { fx = lerp(P.x, this.scorer.x, .6); fz = lerp(P.z, this.scorer.z, .6); }
    if (replay) { // low and close
      if (this.repCam === 0) { v.set(fx * .9 + Math.sign(fx || 1) * 4, 3.2, fz + 9); l.set(fx, .6, fz); } else { const s = Math.sign(this.T[this.goalTeam].dir); v.set(s * (RL + 2.5), 3.4, fz * .3); l.set(fx, .8, fz); }
      this.camP.lerp(v, Math.min(1, dt * 4)); this.camL.lerp(l, Math.min(1, dt * 5)); }
    else if (this.phase === 'end') { v.set(Math.sin(this.t * .1) * 30, 16, Math.cos(this.t * .1) * 30); l.set(0, 0, 0); this.camP.lerp(v, k * .5); this.camL.lerp(l, k); }
    else if (mode === 'vertical') { const s = this.user != null ? this.T[this.user].dir : 1, c = this.ctrl && this.phase !== 'so' ? this.ctrl : null; const ax = c ? lerp(fx, c.x, .25) : fx, az = c ? lerp(fz, c.z, .25) : fz;
      v.set(clamp(ax - s * 15, -RL - 1, RL + 1), 15.5, az * .45); l.set(ax + s * 5, 0, az * .55); this.camP.lerp(v, k); this.camL.lerp(l, k); }
    else if (mode === 'behind' && this.ctrl) { const c = this.ctrl, [sx, sz] = [Math.sin(c.ry), Math.cos(c.ry)]; v.set(c.x - sx * 7, 4.5, c.z - sz * 7); l.set(c.x + sx * 6, .5, c.z + sz * 6); this.camP.lerp(v, Math.min(1, dt * 4)); this.camL.lerp(l, Math.min(1, dt * 5)); }
    else { const wide = W() / H() > 1.9 ? 1.12 : 1; v.set(clamp(fx * .6, -16, 16), 11 * wide, 21.5 * wide); l.set(clamp(fx * .96, -25, 25), 0, fz * .3 - .6); this.camP.lerp(v, k); this.camL.lerp(l, k); }
    if (TEST && window.__camO) { const o = window.__camO; cam.position.set(...o.p); cam.lookAt(...o.l); return; }
    if (this.snapCam) { this.snapCam = false; this.camP.copy(v); this.camL.copy(l); }
    cam.position.copy(this.camP); if (this.shake > 0) { this.shake -= dt; cam.position.x += (Math.random() - .5) * this.shake * .6; cam.position.y += (Math.random() - .5) * this.shake * .4; } cam.lookAt(this.camL);
    this.A.key.position.set(this.camL.x + 4, 30, 10); this.A.key.target.position.set(this.camL.x, 0, 0);
  }
}

/* shared actors for every game: 12 skaters, 2 goalies, the puck and ice spray */
export function makeActors(G) {
  const sk = [], gk = []; let id = 0; for (let i = 0; i < 12; i++) { const P = makePlayer(G); P.C._id = id++; P.g.visible = false; sk.push(P); }
  for (let i = 0; i < 2; i++) { const P = makePlayer(G, true); P.C._id = id++; P.g.visible = false; gk.push(P); }
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(PUCKR * 1.5, PUCKR * 1.5, .032, 20), new THREE.MeshStandardMaterial({ color: '#050505', roughness: .3 })); puck.castShadow = true; G.scene.add(puck);
  const puckShadow = new THREE.Mesh(new THREE.CircleGeometry(.07, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .4, depthWrite: false })); puckShadow.rotation.x = -Math.PI / 2; G.scene.add(puckShadow);
  const sp = [], spM = new THREE.MeshBasicMaterial({ color: '#f1f5f9', transparent: true, opacity: .8 }), spG = new THREE.SphereGeometry(.05, 5, 4);
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(spG, spM); m.visible = false; m.userData.t = 0; G.scene.add(m); sp.push(m); }
  let si = 0; const sprays = { next() { si = (si + 1) % sp.length; return sp[si]; }, update(dt) { for (const m of sp) if (m.visible) { const u = m.userData; u.t -= dt; if (u.t <= 0) { m.visible = false; continue; } u.v[1] -= 6 * dt; m.position.x += u.v[0] * dt; m.position.y = Math.max(.02, m.position.y + u.v[1] * dt); m.position.z += u.v[2] * dt; m.scale.setScalar(.5 + u.t); } } };
  const ring = new THREE.Mesh(new THREE.RingGeometry(.48, .6, 32), new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; G.scene.add(ring);
  return { sk, gk, puck, puckShadow, sprays, ring };
}
/* attach the ring for the controlled player */
Match.prototype.ring = null;
export function startMatch(G, A, actors, cfg) { const M = new Match(G, A, actors, cfg); M.ring = actors.ring; return M; }
