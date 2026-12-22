/* Rivals Football 27: the league. 16 made-up clubs and players (names editable), depth charts,
   and a drive-by-drive quick sim for seasons. Seasons and playoffs reuse r27data. */
import { rng, addStats } from './r27data.js';

export const TEAMS = [
  { id: 'THS', city: 'Thornhill', name: 'Storm', c1: '#1e3a8a', c2: '#facc15', c3: '#f8fafc', str: 82 },
  { id: 'LKW', city: 'Lakeshore', name: 'Wolves', c1: '#334155', c2: '#38bdf8', c3: '#f8fafc', str: 78 },
  { id: 'NBL', city: 'North Bay', name: 'Lumberjacks', c1: '#166534', c2: '#b91c1c', c3: '#fef3c7', str: 74 },
  { id: 'HCA', city: 'Harbor City', name: 'Admirals', c1: '#0f172a', c2: '#e2e8f0', c3: '#d4a017', str: 80 },
  { id: 'IVH', city: 'Iron Valley', name: 'Hammers', c1: '#7c2d12', c2: '#f97316', c3: '#1c1917', str: 77 },
  { id: 'SMM', city: 'Summit', name: 'Mountaineers', c1: '#14532d', c2: '#a3e635', c3: '#f8fafc', str: 72 },
  { id: 'RVG', city: 'Riverside', name: 'Gators', c1: '#065f46', c2: '#fb923c', c3: '#f8fafc', str: 79 },
  { id: 'CPS', city: 'Capital', name: 'Sentries', c1: '#7f1d1d', c2: '#e5e7eb', c3: '#1e3a8a', str: 83 },
  { id: 'PRT', city: 'Prairie', name: 'Twisters', c1: '#6d28d9', c2: '#fde047', c3: '#f8fafc', str: 73 },
  { id: 'BVS', city: 'Bayview', name: 'Surge', c1: '#0e7490', c2: '#f8fafc', c3: '#1e293b', str: 76 },
  { id: 'RWG', city: 'Redwood', name: 'Grizzlies', c1: '#78350f', c2: '#fbbf24', c3: '#f8fafc', str: 81 },
  { id: 'GFR', city: 'Granite Falls', name: 'Rhinos', c1: '#3f3f46', c2: '#ef4444', c3: '#f4f4f5', str: 71 },
  { id: 'MCP', city: 'Midnight Coast', name: 'Phantoms', c1: '#111827', c2: '#a855f7', c3: '#e5e7eb', str: 80 },
  { id: 'FRW', city: 'Frontier', name: 'Wranglers', c1: '#92400e', c2: '#fef3c7', c3: '#1e3a8a', str: 70 },
  { id: 'AUB', city: 'Aurora', name: 'Blaze', c1: '#c2410c', c2: '#1f2937', c3: '#fde68a', str: 78 },
  { id: 'MTB', city: 'Metro', name: 'Bulldogs', c1: '#1f2937', c2: '#dc2626', c3: '#f8fafc', str: 79 },
];
export const team = id => TEAMS.find(t => t.id === id);
const FIRST = ['Marcus', 'Jalen', 'Tyreek', 'Cole', 'Brady', 'Dante', 'Isaiah', 'Trey', 'Malik', 'Caleb', 'Derrick', 'Jamal', 'Austin', 'Bryce', 'Darius', 'Elijah', 'Grant', 'Hunter', 'Jace', 'Kendall', 'Logan', 'Mason', 'Nate', 'Omar', 'Parker', 'Quincy', 'Reggie', 'Shane', 'Terrell', 'Victor', 'Wade', 'Xavier', 'Zeke', 'Andre', 'Bo', 'Cam', 'DeShawn', 'Evan', 'Fred', 'Gavin', 'Hank', 'Ike', 'Josh', 'Kyle', 'Lamar', 'Myles', 'Noah', 'Owen', 'Pat', 'Rashad', 'Sam', 'Tony', 'Ty', 'Vince', 'Will', 'Aiden', 'Liam', 'Jordan', 'Chris', 'Mike', 'Luis', 'Kenji', 'Diego', 'Rafael'];
const LAST = ['Abbott', 'Barnes', 'Calloway', 'Dixon', 'Ellison', 'Fletcher', 'Gaines', 'Holloway', 'Ingram', 'Jefferson', 'Kirkland', 'Lockett', 'Mayfield', 'Norwood', 'Odom', 'Pryor', 'Quarles', 'Rucker', 'Sutton', 'Thibault', 'Underhill', 'Vance', 'Whitfield', 'Yates', 'Zeller', 'Ashby', 'Burkett', 'Crowder', 'Dawkins', 'Easley', 'Fortune', 'Griffin', 'Hairston', 'Irving', 'Jessup', 'Kincaid', 'Langford', 'McCray', 'Nance', 'Ogletree', 'Pennington', 'Redding', 'Sizemore', 'Tolliver', 'Upton', 'Varner', 'Wakefield', 'Yancey', 'Zimmer', 'Alston', 'Bledsoe', 'Corbett', 'Delancey', 'Esposito', 'Faulk', 'Garrett', 'Hobbs', 'Jarrett', 'Kowalski', 'Lyons', 'Moreno', 'Nakamura', 'Okafor', 'Pruitt', 'Ramos', 'Stroud', 'Tatum', 'Villa', 'Weems'];
export const POS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P'];
export const ATTR = { spd: 'Speed', str: 'Strength', agi: 'Agility', cth: 'Catching', thp: 'Throw power', tha: 'Throw accuracy', blk: 'Blocking', rsh: 'Pass rush', tkl: 'Tackling', cov: 'Coverage', kpw: 'Kick power', kac: 'Kick accuracy' };
const SHAPE = { // position: rating offsets around the team's strength
  QB: { spd: -10, str: -10, agi: -4, cth: -30, thp: 6, tha: 6, blk: -40, rsh: -50, tkl: -40, cov: -50, kpw: -40, kac: -40 },
  RB: { spd: 6, str: 0, agi: 8, cth: -6, thp: -40, tha: -40, blk: -18, rsh: -50, tkl: -30, cov: -45, kpw: -50, kac: -50 },
  WR: { spd: 9, str: -14, agi: 6, cth: 6, thp: -45, tha: -45, blk: -25, rsh: -50, tkl: -35, cov: -30, kpw: -50, kac: -50 },
  TE: { spd: -4, str: 4, agi: -6, cth: 0, thp: -45, tha: -45, blk: 0, rsh: -40, tkl: -30, cov: -40, kpw: -50, kac: -50 },
  OL: { spd: -24, str: 10, agi: -20, cth: -45, thp: -50, tha: -50, blk: 8, rsh: -30, tkl: -35, cov: -50, kpw: -50, kac: -50 },
  DL: { spd: -12, str: 10, agi: -10, cth: -45, thp: -50, tha: -50, blk: -20, rsh: 8, tkl: 2, cov: -40, kpw: -50, kac: -50 },
  LB: { spd: 0, str: 4, agi: 0, cth: -25, thp: -50, tha: -50, blk: -25, rsh: 0, tkl: 8, cov: -4, kpw: -50, kac: -50 },
  CB: { spd: 9, str: -14, agi: 8, cth: -10, thp: -50, tha: -50, blk: -35, rsh: -40, tkl: -6, cov: 8, kpw: -50, kac: -50 },
  S: { spd: 4, str: -4, agi: 2, cth: -12, thp: -50, tha: -50, blk: -35, rsh: -30, tkl: 4, cov: 4, kpw: -50, kac: -50 },
  K: { spd: -20, str: -20, agi: -20, cth: -40, thp: -40, tha: -40, blk: -50, rsh: -50, tkl: -50, cov: -50, kpw: 10, kac: 10 },
  P: { spd: -20, str: -20, agi: -20, cth: -30, thp: -30, tha: -30, blk: -50, rsh: -50, tkl: -50, cov: -50, kpw: 8, kac: 4 },
};
const KEYS = { QB: ['thp', 'tha', 'agi', 'spd'], RB: ['spd', 'agi', 'str', 'cth'], WR: ['spd', 'cth', 'agi'], TE: ['cth', 'blk', 'str'], OL: ['blk', 'str'], DL: ['rsh', 'str', 'tkl'], LB: ['tkl', 'cov', 'spd', 'rsh'], CB: ['cov', 'spd', 'agi'], S: ['cov', 'tkl', 'spd'], K: ['kpw', 'kac'], P: ['kpw', 'kac'] };
export function ovr(p) { const k = KEYS[p.pos]; return Math.round(k.reduce((s, a) => s + p.r[a], 0) / k.length); }
const DEPTH = { QB: 2, RB: 2, WR: 4, TE: 2, OL: 6, DL: 5, LB: 4, CB: 3, S: 3, K: 1, P: 1 };
export function makeLeague(seed = 2027) {
  const R = rng(seed), used = new Set(), players = {}, teams = [];
  const name = () => { for (let k = 0; k < 200; k++) { const f = FIRST[Math.floor(R() * FIRST.length)], l = LAST[Math.floor(R() * LAST.length)]; if (!used.has(f + l)) { used.add(f + l); return [f, l]; } } return ['Sam', 'Player' + used.size]; };
  const NUM = { QB: [1, 19], RB: [20, 49], WR: [10, 19], TE: [80, 89], OL: [60, 79], DL: [90, 99], LB: [40, 59], CB: [20, 39], S: [20, 49], K: [1, 9], P: [1, 9] };
  TEAMS.forEach(T => { const nums = new Set(), num = pos => { const [a, b] = NUM[pos]; for (let k = 0; k < 60; k++) { const n = a + Math.floor(R() * (b - a + 1)); if (!nums.has(n)) { nums.add(n); return n; } } let n = 1; while (nums.has(n)) n++; nums.add(n); return n; };
    const t = { id: T.id }; for (const pos of POS) { t[pos] = [];
      for (let i = 0; i < DEPTH[pos]; i++) { const b = T.str + (i === 0 ? 4 : i === 1 ? 0 : -5), r = {}; for (const a in SHAPE[pos]) r[a] = Math.max(25, Math.min(99, Math.round(b + SHAPE[pos][a] + (R() - .5) * 16)));
        const [f, l] = name(), id = T.id + pos + i, p = { id, pos, first: f, last: l, num: num(pos), team: T.id, r }; p.ovr = ovr(p); players[id] = p; t[pos].push(id); } }
    teams.push(t); });
  return { seed, players, teams };
}
/* the 22 starters plus kickers, as player objects */
export function lineup(L, tid) { const t = L.teams.find(x => x.id === tid), P = id => L.players[id];
  return { tid, T: team(tid), QB: P(t.QB[0]), RB: P(t.RB[0]), WR: t.WR.slice(0, 3).map(P), TE: P(t.TE[0]), OL: t.OL.slice(0, 5).map(P), DL: t.DL.slice(0, 4).map(P), LB: t.LB.slice(0, 3).map(P), CB: t.CB.slice(0, 2).map(P), S: t.S.slice(0, 2).map(P), K: P(t.K[0]), P: P(t.P[0]), all: Object.values(t).flat().filter(x => typeof x === 'string' && x !== tid).map(P) }; }
export function teamRating(L, tid) { const u = lineup(L, tid), av = a => a.reduce((s, p) => s + ovr(p), 0) / a.length;
  const off = av([u.QB, u.QB, u.RB, ...u.WR, u.TE, ...u.OL]), def = av([...u.DL, ...u.LB, ...u.CB, ...u.S]); return { off, def, ovr: Math.round(off * .52 + def * .48) }; }

/* a whole simulated game, drive by drive; returns the same shape as a played game */
export function simGame(L, home, away, R = Math.random, opts = {}) {
  const U = [lineup(L, home), lineup(L, away)], rt = [teamRating(L, home), teamRating(L, away)], stats = {}, st = (p, s) => addStats(stats, p.id, s), score = [0, 0], qs = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const drive = (o, q) => { const d = 1 - o, edge = (rt[o].off - rt[d].def) / 100, x = R(), u = U[o], v = U[d];
    const plays = 3 + Math.floor(R() * 7), passes = Math.round(plays * (.5 + R() * .14)), runs = plays - passes;
    let pyd = 0, ryd = 0; const cmp = Math.round(passes * (.6 + edge * .5 + R() * .12));
    for (let i = 0; i < cmp; i++) { const y = Math.max(-2, Math.round(4 + R() * 12 + (R() < .12 ? R() * 30 : 0))); pyd += y; const tgt = R() < .62 ? u.WR[Math.floor(R() * 3)] : R() < .6 ? u.TE : u.RB; st(tgt, { rec: 1, recyd: y }); }
    for (let i = 0; i < runs; i++) { const y = Math.round(-1 + R() * 7 + (R() < .06 ? R() * 25 : 0)); ryd += y; st(R() < .85 ? u.RB : u.QB, { ratt: 1, ryd: y }); }
    st(u.QB, { patt: passes, pcmp: cmp, pyd });
    for (let i = 0; i < Math.round(plays * .9); i++) st(R() < .45 ? v.LB[Math.floor(R() * 3)] : R() < .5 ? v.S[Math.floor(R() * 2)] : R() < .5 ? v.CB[Math.floor(R() * 2)] : v.DL[Math.floor(R() * 4)], { tkl: 1 });
    if (R() < .3) st(v.DL[Math.floor(R() * 4)], { sack: 1 });
    const pTD = .24 + edge * .55, pFG = .16 + edge * .1, pTO = .12 - edge * .2;
    if (x < pTD) { score[o] += 7; qs[o][q] += 7; const p = R() < .58 ? (R() < .7 ? u.WR[Math.floor(R() * 3)] : u.TE) : u.RB; if (p === u.RB && R() < .7) st(p, { rtd: 1 }); else { st(p, { rectd: 1 }); st(u.QB, { ptd: 1 }); } st(u.K, { xpm: 1, xpa: 1 }); }
    else if (x < pTD + pFG) { score[o] += 3; qs[o][q] += 3; st(u.K, { fgm: 1, fga: 1 }); }
    else if (x < pTD + pFG + pTO) { if (R() < .6) { st(u.QB, { int: 1 }); st(R() < .6 ? v.CB[Math.floor(R() * 2)] : v.S[Math.floor(R() * 2)], { dint: 1 }); } }
    else if (R() < .1) st(u.K, { fga: 1 }); };
  for (let q = 0; q < 4; q++) for (let i = 0; i < 5; i++) drive((i + q * 5) % 2, q);
  let ot = null; if (score[0] === score[1] && !opts.allowTie) { const o = R() < .5 ? 0 : 1; const w = R() < .5 + (rt[o].ovr - rt[1 - o].ovr) / 100 ? o : 1 - o; score[w] += 3; qs[w].push(3); qs[1 - w].push(0); st(U[w].K, { fgm: 1, fga: 1 }); ot = 'OT'; }
  return { home, away, gh: score[0], ga: score[1], ot: null, extra: ot, qs, stats };
}
