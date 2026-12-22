/* Rivals 27: the league behind the hockey game.
   16 made-up clubs with made-up players (the names can be changed in Edit Players), lines, seasons,
   playoffs, a Be a Pro career and quick sims. No 3D here, so it also runs in plain Node for tests. */

const LSX = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
export const store = LSX;

/* small seeded random numbers, so every save gets the same league back */
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export const TEAMS = [
  { id: 'THN', city: 'Thornhill', name: 'Blizzard', c1: '#1d4ed8', c2: '#f8fafc', c3: '#93c5fd', str: 84 },
  { id: 'LKS', city: 'Lakeshore', name: 'Lynx', c1: '#0f766e', c2: '#111827', c3: '#5eead4', str: 80 },
  { id: 'NBG', city: 'North Bay', name: 'Glaciers', c1: '#0e7490', c2: '#0f172a', c3: '#a5f3fc', str: 77 },
  { id: 'HCA', city: 'Harbor City', name: 'Anchors', c1: '#1e3a8a', c2: '#ca8a04', c3: '#fde68a', str: 82 },
  { id: 'IVF', city: 'Iron Valley', name: 'Foundry', c1: '#ea580c', c2: '#111827', c3: '#fdba74', str: 79 },
  { id: 'SMT', city: 'Summit', name: 'Peaks', c1: '#15803d', c2: '#f8fafc', c3: '#86efac', str: 74 },
  { id: 'RVR', city: 'Riverside', name: 'Rapids', c1: '#2563eb', c2: '#94a3b8', c3: '#bfdbfe', str: 76 },
  { id: 'CSN', city: 'Capital', name: 'Sentinels', c1: '#b91c1c', c2: '#1e3a8a', c3: '#fecaca', str: 83 },
  { id: 'PRC', city: 'Prairie', name: 'Comets', c1: '#6d28d9', c2: '#facc15', c3: '#ddd6fe', str: 75 },
  { id: 'BVB', city: 'Bayview', name: 'Barracudas', c1: '#0891b2', c2: '#f97316', c3: '#cffafe', str: 72 },
  { id: 'RWT', city: 'Redwood', name: 'Timber', c1: '#78350f', c2: '#166534', c3: '#fcd34d', str: 73 },
  { id: 'GFG', city: 'Granite Falls', name: 'Grizzlies', c1: '#57534e', c2: '#d97706', c3: '#e7e5e4', str: 78 },
  { id: 'MCO', city: 'Midnight Coast', name: 'Owls', c1: '#18181b', c2: '#a1a1aa', c3: '#e4e4e7', str: 81 },
  { id: 'FRM', city: 'Frontier', name: 'Mustangs', c1: '#881337', c2: '#fef3c7', c3: '#fda4af', str: 71 },
  { id: 'AUR', city: 'Aurora', name: 'Vipers', c1: '#4d7c0f', c2: '#581c87', c3: '#d9f99d', str: 76 },
  { id: 'MET', city: 'Metro', name: 'Kodiaks', c1: '#374151', c2: '#dc2626', c3: '#d1d5db', str: 79 },
];

const FIRST = ['Liam', 'Noah', 'Owen', 'Ethan', 'Mason', 'Logan', 'Lucas', 'Jack', 'Carter', 'Ryan', 'Nolan', 'Tyler', 'Brody', 'Dylan', 'Cole', 'Evan', 'Gavin', 'Isaac', 'Jonah', 'Kian', 'Luca', 'Mateo', 'Nico', 'Oscar', 'Reid', 'Sam', 'Theo', 'Wade', 'Aiden', 'Blake', 'Caleb', 'Drew', 'Eli', 'Finn', 'Grant', 'Hugo', 'Ivan', 'Jesse', 'Kai', 'Leo', 'Miles', 'Nate', 'Pavel', 'Quinn', 'Rory', 'Seth', 'Tomas', 'Viktor', 'Wes', 'Zane', 'Arjun', 'Kenji', 'Jayden', 'Malik', 'Andre', 'Emil', 'Felix', 'Henrik', 'Jonas', 'Lars', 'Mikael', 'Oskar', 'Rasmus', 'Anton', 'Dmitri', 'Elias', 'Matteo', 'Sven', 'Timo', 'Yuri', 'Beau', 'Cody', 'Davis', 'Easton', 'Ford', 'Hayes', 'Jace', 'Knox', 'Lane', 'Rhett'];
const LAST = ['Halvorsen', 'Brandt', 'Okafor', 'Lindqvist', 'Tremblay', 'Marchetti', 'Kowal', 'Whitfield', 'Ashby', 'Delacroix', 'Novak', 'Petrov', 'Sandberg', 'Mercer', 'Holt', 'Ferris', 'Granger', 'Duval', 'Rasku', 'Virtanen', 'Moreau', 'Calloway', 'Bishop', 'Stroud', 'Lachance', 'Pelletier', 'Hendry', 'Sorensen', 'Vasquez', 'Nakamura', 'Fairbanks', 'Kessler', 'Larkspur', 'Thornton', 'Rowe', 'Gallo', 'Becker', 'Fournier', 'Haldane', 'Iverson', 'Jaskolski', 'Kingsley', 'Lund', 'Maddox', 'Nordin', 'Osei', 'Pryce', 'Quist', 'Ruutu', 'Saarinen', 'Tolliver', 'Ulrich', 'Vance', 'Wyatt', 'Yates', 'Zeller', 'Arnaud', 'Beaulieu', 'Crane', 'Dorsey', 'Ellison', 'Fontaine', 'Gauthier', 'Hartley', 'Ingram', 'Jansen', 'Keller', 'Landry', 'Moberg', 'Nash', 'Ostrander', 'Paquette', 'Ridley', 'Stenberg', 'Tanner', 'Upton', 'Varga', 'Westlund', 'Ackerman', 'Boone', 'Caruso', 'Danforth', 'Eklund', 'Frost', 'Gustafson', 'Hollis', 'Kerr', 'Lyle', 'Marsh', 'Penner', 'Rourke', 'Sloane', 'Tate', 'Voss', 'Wilder'];
export const POS = ['C', 'LW', 'RW', 'D', 'G'];

function skater(R, pos, base, id) {
  const v = n => Math.max(35, Math.min(99, Math.round(base + n + (R() - .5) * 16)));
  const d = pos === 'D';
  return { id, pos, shoots: R() < .62 ? 'L' : 'R', age: 19 + Math.floor(R() * 16),
    r: { spd: v(d ? -3 : 1), shot: v(d ? -6 : 2), pass: v(0), hand: v(d ? -5 : 1), chk: v(d ? 5 : -4), def: v(d ? 6 : -6), fo: v(pos === 'C' ? 5 : -12), end: v(0) } };
}
function goalie(R, base, id) { const v = n => Math.max(40, Math.min(99, Math.round(base + n + (R() - .5) * 12))); return { id, pos: 'G', shoots: 'L', age: 21 + Math.floor(R() * 14), r: { ref: v(2), posi: v(0), glove: v(1), block: v(0), reb: v(-2) } }; }
export function ovr(p) { const r = p.r; if (p.pos === 'G') return Math.round(r.ref * .3 + r.posi * .3 + r.glove * .15 + r.block * .15 + r.reb * .1);
  if (p.pos === 'D') return Math.round(r.def * .3 + r.chk * .15 + r.pass * .2 + r.spd * .15 + r.shot * .1 + r.hand * .1);
  return Math.round(r.shot * .25 + r.hand * .2 + r.pass * .2 + r.spd * .2 + r.def * .05 + r.chk * .05 + (p.pos === 'C' ? r.fo * .05 : r.end * .05)); }

/* every club: 12 forwards (4 lines), 6 defence (3 pairs), 2 goalies */
export function makeLeague(seed = 2027) {
  const R = rng(seed), used = new Set(), players = {}, teams = [];
  const name = () => { for (let k = 0; k < 200; k++) { const f = FIRST[Math.floor(R() * FIRST.length)], l = LAST[Math.floor(R() * LAST.length)]; if (!used.has(f + l)) { used.add(f + l); return [f, l]; } } return ['Sam', 'Player' + used.size]; };
  TEAMS.forEach((T, ti) => {
    const roster = [], nums = new Set();
    const num = () => { let n; do { n = 2 + Math.floor(R() * 97); } while (nums.has(n)); nums.add(n); return n; };
    const add = p => { const [f, l] = name(); Object.assign(p, { first: f, last: l, num: num(), team: T.id }); p.ovr = ovr(p); players[p.id] = p; roster.push(p.id); return p; };
    const lineBase = [T.str + 4, T.str - 1, T.str - 6, T.str - 11];
    const F = [], D = [], G = [];
    for (let ln = 0; ln < 4; ln++) for (const pos of ['LW', 'C', 'RW']) F.push(add(skater(R, pos, lineBase[ln], T.id + 'F' + F.length)).id);
    for (let pr = 0; pr < 3; pr++) for (let k = 0; k < 2; k++) D.push(add(skater(R, 'D', lineBase[pr] - 1, T.id + 'D' + D.length)).id);
    G.push(add(goalie(R, T.str + 3, T.id + 'G0')).id); G.push(add(goalie(R, T.str - 8, T.id + 'G1')).id);
    teams.push({ id: T.id, F, D, G });
  });
  return { seed, players, teams };
}

/* user edits (Edit Players) are kept apart from the generated league, so they survive a new season */
export function applyEdits(L, key = 'r27Edits') { const E = LSX.get(key, {}); for (const id in E) if (L.players[id]) Object.assign(L.players[id], E[id]); return L; }
export function saveEdit(L, id, ch, key = 'r27Edits') { const E = LSX.get(key, {}); E[id] = Object.assign(E[id] || {}, ch); LSX.set(key, E); Object.assign(L.players[id], ch); }
export function resetEdits(key = 'r27Edits') { LSX.set(key, {}); }

export const team = id => TEAMS.find(t => t.id === id);
export const pname = p => p ? (p.first[0] + '. ' + p.last) : '';
export const full = p => p ? p.first + ' ' + p.last : '';

/* lines for a game: forward lines, D pairs, starting goalie (career player always dressed on line 1) */
export function lineup(L, tid, extra) {
  const T = L.teams.find(t => t.id === tid), P = id => L.players[id];
  const F = T.F.map(P), D = T.D.map(P), G = T.G.map(P);
  const lines = [], pairs = [];
  for (let i = 0; i < 4; i++) lines.push({ LW: F[i * 3], C: F[i * 3 + 1], RW: F[i * 3 + 2] });
  for (let i = 0; i < 3; i++) pairs.push({ LD: D[i * 2], RD: D[i * 2 + 1] });
  if (extra) { const p = extra; if (p.pos === 'D') pairs[0][p.shoots === 'R' ? 'RD' : 'LD'] = p; else lines[0][p.pos] = p; }
  return { tid, T: team(tid), lines, pairs, G: G[0], G2: G[1] };
}
export function teamRating(L, tid) { const T = L.teams.find(t => t.id === tid), P = id => L.players[id];
  const f = T.F.slice(0, 9).map(i => ovr(P(i))), d = T.D.slice(0, 4).map(i => ovr(P(i))), g = ovr(P(T.G[0]));
  const av = a => a.reduce((s, x) => s + x, 0) / a.length; return { off: av(f) * .75 + av(d) * .25, def: av(d) * .5 + av(f) * .2 + g * .3, g, ovr: Math.round(av(f) * .45 + av(d) * .3 + g * .25) }; }

/* ---------- stats ---------- */
export function blankStats() { return { gp: 0, g: 0, a: 0, pts: 0, pim: 0, pm: 0, sog: 0, hits: 0, w: 0, l: 0, otl: 0, sa: 0, sv: 0, ga: 0, so: 0 }; }
export function addStats(book, id, s) { const b = book[id] || (book[id] = blankStats()); for (const k in s) b[k] = (b[k] || 0) + s[k]; b.pts = b.g + b.a; }

/* a quick simulated game: Poisson goals from the two teams' ratings, goals and assists handed out by line */
function pois(R, m) { const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; }
export function simGame(L, home, away, R = Math.random, opts = {}) {
  const a = teamRating(L, home), b = teamRating(L, away);
  const xg = (o, d) => Math.max(1.1, 2.95 * Math.pow(o / d, 3.2));
  let gh = pois(R, xg(a.off, b.def) * 1.04), ga = pois(R, xg(b.off, a.def)), ot = null;
  if (gh === ga) { if (opts.playoff || R() < .62) { ot = 'OT'; if (R() < .5 + (a.ovr - b.ovr) / 100) gh++; else ga++; } else { ot = 'SO'; if (R() < .5) gh++; else ga++; } }
  const stats = {}, events = [];
  const share = (tid, goals, oppTid, oppGoals) => {
    const T = L.teams.find(t => t.id === tid), P = id => L.players[id], wF = [.36, .3, .22, .12], wD = [.45, .35, .2];
    const sog = Math.round(24 + R() * 14 + (goals - 2.8) * 2);
    const scorer = () => { const pool = []; T.F.forEach((id, i) => pool.push([id, wF[Math.floor(i / 3)] * (P(id).r.shot / 70) ** 2])); T.D.forEach((id, i) => pool.push([id, wD[Math.floor(i / 2)] * .35 * (P(id).r.shot / 70) ** 2]));
      let s = pool.reduce((x, y) => x + y[1], 0) * R(); for (const [id, w] of pool) { s -= w; if (s <= 0) return id; } return pool[0][0]; };
    const realGoals = ot === 'SO' && goals > (tid === home ? ga : gh) ? goals - 1 : goals;
    for (let i = 0; i < realGoals; i++) { const g = scorer(); addStats(stats, g, { g: 1 }); const n = R() < .1 ? 0 : R() < .3 ? 1 : 2, done = new Set([g]);
      for (let k = 0; k < n; k++) { let x; let tries = 0; do { x = scorer(); } while (done.has(x) && tries++ < 10); if (!done.has(x)) { done.add(x); addStats(stats, x, { a: 1 }); } } events.push({ tid, g }); }
    T.F.slice(0, 12).concat(T.D).forEach((id, i) => { addStats(stats, id, { gp: 1, sog: R() < .55 ? Math.round(R() * 4) : 0, hits: Math.round(R() * 3), pim: R() < .12 ? 2 : 0 }); });
    const gk = T.G[0]; addStats(stats, gk, { gp: 1, sa: Math.max(oppGoals + 15, Math.round(24 + R() * 14)), ga: oppGoals });
    return sog; };
  const sh = share(home, gh, away, ot === 'SO' ? Math.min(gh, ga) : ga), sa = share(away, ga, home, ot === 'SO' ? Math.min(gh, ga) : gh);
  for (const tid of [home, away]) { const gk = L.teams.find(t => t.id === tid).G[0], st = stats[gk]; st.sv = st.sa - st.ga; const won = tid === home ? gh > ga : ga > gh;
    st.w = won ? 1 : 0; st.l = !won && !ot ? 1 : 0; st.otl = !won && ot ? 1 : 0; if (st.ga === 0) st.so = 1; }
  return { home, away, gh, ga, ot, sh, sa, stats, events };
}

/* ---------- season ---------- */
export function makeSchedule(n, ids, R) {
  // round robin rotations repeated until every club has n games; home/away alternates
  const t = ids.slice(), days = []; const m = t.length;
  for (let r = 0; days.length * (m / 2) < n * m / 2; r++) { const day = []; for (let i = 0; i < m / 2; i++) { const a = t[i], b = t[m - 1 - i]; day.push(r % 2 ? [b, a] : [a, b]); } days.push(day); t.splice(1, 0, t.pop()); }
  return days.slice(0, n);
}
export function newSeason(L, myTeam, games = 20, series = 5, career = null, ids = null) {
  const R = rng(L.seed + 77 + games);
  return { year: 2027, my: myTeam, games, series, day: 0, sched: makeSchedule(games, L.teams.map(t => t.id), R), results: [], stand: Object.fromEntries(L.teams.map(t => [t.id, { gp: 0, w: 0, l: 0, otl: 0, pts: 0, gf: 0, ga: 0, strk: '' }])), stats: {}, playoffs: null, champ: null, career };
}
export function record(S, res) {
  const H = S.stand[res.home], A = S.stand[res.away], hw = res.gh > res.ga;
  H.gp++; A.gp++; H.gf += res.gh; H.ga += res.ga; A.gf += res.ga; A.ga += res.gh;
  const win = (W, Ls) => { W.w++; W.pts += 2; W.strk = 'W'; if (res.ot) { Ls.otl++; Ls.pts++; } else Ls.l++; Ls.strk = res.ot ? 'OT' : 'L'; };
  if (hw) win(H, A); else win(A, H);
  for (const id in res.stats) addStats(S.stats, id, res.stats[id]);
  S.results.push({ d: S.day, home: res.home, away: res.away, gh: res.gh, ga: res.ga, ot: res.ot });
}
export function standings(S) { return Object.entries(S.stand).sort((a, b) => b[1].pts - a[1].pts || (b[1].w - a[1].w) || ((b[1].gf - b[1].ga) - (a[1].gf - a[1].ga))); }
export function myGameToday(S) { if (S.day >= S.sched.length) return null; return S.sched[S.day].find(g => g[0] === S.my || g[1] === S.my) || null; }
/* sim every other game of the day (and mine too when asked) */
export function simDay(L, S, includeMine, R = Math.random, sim = simGame) {
  if (S.day >= S.sched.length) return null; let mine = null;
  for (const [h, a] of S.sched[S.day]) { const isMine = h === S.my || a === S.my; if (isMine && !includeMine) continue; const r = sim(L, h, a, R); record(S, r); if (isMine) mine = r; }
  if (includeMine || !myGameToday(S)) S.day++;
  return mine;
}
export function finishDay(S) { S.day++; }

/* ---------- playoffs: top 8, 1v8 2v7 3v6 4v5, re-seeded each round ---------- */
export function startPlayoffs(S) { const top = standings(S).slice(0, 8).map(e => e[0]); S.playoffs = { round: 0, seeds: top, series: pairUp(top), champ: null }; }
function pairUp(t) { const s = []; for (let i = 0; i < t.length / 2; i++) s.push({ a: t[i], b: t[t.length - 1 - i], wa: 0, wb: 0, games: [] }); return s; }
export const needWins = S => Math.ceil(S.series / 2);
export function seriesDone(S, s) { return s.wa >= needWins(S) || s.wb >= needWins(S); }
export function mySeries(S) { const P = S.playoffs; if (!P || P.champ) return null; return P.series.find(s => (s.a === S.my || s.b === S.my) && !seriesDone(S, s)) || null; }
export function recordPO(S, s, res) { const aHome = res.home === s.a; const aWon = aHome ? res.gh > res.ga : res.ga > res.gh; if (aWon) s.wa++; else s.wb++; s.games.push({ home: res.home, gh: res.gh, ga: res.ga, ot: res.ot }); for (const id in res.stats) addStats(S.stats, id, res.stats[id]); }
export function poHome(s) { const n = s.wa + s.wb; return [0, 1, 4, 6].includes(n) ? [s.a, s.b] : [s.b, s.a]; }
/* sim every unfinished playoff game of this "day" except mine (unless asked); move to the next round when all series end */
export function simPODay(L, S, includeMine, R = Math.random, sim = simGame) {
  const P = S.playoffs; if (!P || P.champ) return; let mine = null;
  for (const s of P.series) { if (seriesDone(S, s)) continue; const isMine = s.a === S.my || s.b === S.my; if (isMine && !includeMine) continue; const [h, a] = poHome(s); const r = sim(L, h, a, R, { playoff: true }); recordPO(S, s, r); if (isMine) mine = r; }
  advancePO(S); return mine;
}
export function advancePO(S) { const P = S.playoffs; if (P.series.every(s => seriesDone(S, s))) { const w = P.series.map(s => s.wa > s.wb ? s.a : s.b);
  if (w.length === 1) { P.champ = w[0]; S.champ = w[0]; return; } const order = P.seeds.filter(t => w.includes(t)); P.round++; P.series = pairUp(order); } }
export const ROUND = ['Quarter-finals', 'Semi-finals', 'Rivals Cup Final', ''];

/* ---------- leaders ---------- */
export function leaders(L, book, key = 'pts', n = 10, filter = () => true) { return Object.entries(book).filter(([id, s]) => L.players[id] && filter(L.players[id], s)).sort((a, b) => b[1][key] - a[1][key] || b[1].g - a[1].g).slice(0, n).map(([id, s]) => ({ p: L.players[id], s })); }

/* ---------- Be a Pro career ---------- */
export const ATTR = { spd: 'Skating', shot: 'Shooting', pass: 'Passing', hand: 'Puck handling', chk: 'Checking', def: 'Defence', fo: 'Faceoffs', end: 'Stamina' };
export function newCareer(L, cfg) {
  const R = rng(Date.now() & 0xffff), base = 60, p = { id: 'ME', pos: cfg.pos, shoots: cfg.shoots, age: 18, first: cfg.first, last: cfg.last, num: cfg.num, me: 1,
    r: { spd: base + 2, shot: base, pass: base, hand: base, chk: base - 2, def: base - 2, fo: cfg.pos === 'C' ? base : base - 10, end: base + 4 } };
  if (cfg.pos === 'D') { p.r.def += 6; p.r.chk += 4; p.r.shot -= 3; }
  const pick = L.teams[Math.floor(R() * L.teams.length)].id;
  p.team = cfg.team || pick; p.ovr = ovr(p);
  return { p, xp: 0, pts: 5, seasons: 0, line: 3, history: [], draft: { team: p.team, round: 1 + Math.floor(R() * 2), pick: 1 + Math.floor(R() * 32) } };
}
/* points from one game: goals, assists, shots, hits, +/- and the win */
export function careerXP(s, won) { return Math.max(5, Math.round((s.g || 0) * 30 + (s.a || 0) * 20 + (s.sog || 0) * 4 + (s.hits || 0) * 4 + (s.pm || 0) * 6 + (won ? 15 : 5))); }
export function careerLine(c) { const o = ovr(c.p); return o >= 84 ? 1 : o >= 77 ? 2 : o >= 70 ? 3 : 4; }
/* career game sim (when you choose to skip a game): your player's stats come from his ratings */
export function simMe(c, R = Math.random) { const r = c.p.r, ln = careerLine(c), t = [1.3, 1, .75, .5][ln - 1];
  const g = pois(R, .28 * t * (r.shot / 70) ** 2 * (c.p.pos === 'D' ? .4 : 1)), a = pois(R, .36 * t * (r.pass / 70) ** 2);
  return { gp: 1, g, a, sog: g + pois(R, 2 * t), hits: pois(R, c.p.pos === 'D' ? 2.2 : 1.2), pm: Math.round((R() - .45) * 3), pim: R() < .1 ? 2 : 0 }; }
