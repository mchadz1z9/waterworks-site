/* Rivals Baseball 27: the league. 16 made-up clubs and players (names editable), lineups, rotations,
   and a plate-appearance-by-plate-appearance quick sim for seasons. Seasons and playoffs reuse r27data. */
import { rng, addStats, blankStats } from './r27data.js';

export const TEAMS = [
  { id: 'THU', city: 'Thornhill', name: 'Thunder', c1: '#1e3a8a', c2: '#f8fafc', c3: '#fbbf24', str: 82 },
  { id: 'GUL', city: 'Lakeshore', name: 'Gulls', c1: '#0e7490', c2: '#f8fafc', c3: '#67e8f9', str: 77 },
  { id: 'MOO', city: 'North Bay', name: 'Moose', c1: '#78350f', c2: '#fef3c7', c3: '#fcd34d', str: 74 },
  { id: 'CAP', city: 'Harbor City', name: 'Captains', c1: '#0f172a', c2: '#f8fafc', c3: '#ef4444', str: 80 },
  { id: 'MIN', city: 'Iron Valley', name: 'Miners', c1: '#ea580c', c2: '#111827', c3: '#fdba74', str: 76 },
  { id: 'ELK', city: 'Summit', name: 'Elk', c1: '#166534', c2: '#fefce8', c3: '#bef264', str: 73 },
  { id: 'OTT', city: 'Riverside', name: 'Otters', c1: '#0369a1', c2: '#e0f2fe', c3: '#7dd3fc', str: 78 },
  { id: 'MON', city: 'Capital', name: 'Monarchs', c1: '#6b21a8', c2: '#f8fafc', c3: '#facc15', str: 83 },
  { id: 'LRK', city: 'Prairie', name: 'Larks', c1: '#b45309', c2: '#1c1917', c3: '#fde68a', str: 72 },
  { id: 'HER', city: 'Bayview', name: 'Herons', c1: '#0f766e', c2: '#ffedd5', c3: '#fb923c', str: 75 },
  { id: 'FOX', city: 'Redwood', name: 'Foxes', c1: '#c2410c', c2: '#f8fafc', c3: '#1f2937', str: 79 },
  { id: 'BDG', city: 'Granite Falls', name: 'Badgers', c1: '#3f3f46', c2: '#f4f4f5', c3: '#dc2626', str: 71 },
  { id: 'BAT', city: 'Midnight Coast', name: 'Bats', c1: '#111827', c2: '#a1a1aa', c3: '#a78bfa', str: 81 },
  { id: 'OUT', city: 'Frontier', name: 'Outlaws', c1: '#7f1d1d', c2: '#fef3c7', c3: '#fca5a5', str: 70 },
  { id: 'COM', city: 'Aurora', name: 'Comets', c1: '#4338ca', c2: '#f8fafc', c3: '#a5b4fc', str: 77 },
  { id: 'KNI', city: 'Metro', name: 'Knights', c1: '#1f2937', c2: '#d4d4d8', c3: '#f59e0b', str: 79 },
];
export const team = id => TEAMS.find(t => t.id === id);
const FIRST = ['Mason', 'Diego', 'Kenta', 'Luis', 'Tyler', 'Jordan', 'Marcus', 'Brandon', 'Javier', 'Cole', 'Hunter', 'Isaiah', 'Rafael', 'Shohei', 'Andres', 'Bryce', 'Caleb', 'Dante', 'Eli', 'Felix', 'Gabe', 'Hector', 'Ian', 'Jace', 'Kyle', 'Leo', 'Manny', 'Nolan', 'Omar', 'Pablo', 'Quentin', 'Reggie', 'Santi', 'Trey', 'Victor', 'Wyatt', 'Xavier', 'Yusei', 'Zach', 'Aaron', 'Ben', 'Carlos', 'Derek', 'Emilio', 'Freddy', 'Gio', 'Hank', 'Ivan', 'Jesse', 'Kai', 'Lonnie', 'Miguel', 'Nate', 'Oscar', 'Pete', 'Ramon', 'Sam', 'Theo', 'Ulises', 'Vince', 'Wade', 'Yadi', 'Aiden', 'Jayden', 'Liam', 'Noah'];
const LAST = ['Alvarado', 'Brennan', 'Castillo', 'Dunleavy', 'Escobar', 'Fairchild', 'Guerra', 'Hollister', 'Ibarra', 'Jennings', 'Kowalczyk', 'Lindgren', 'Montero', 'Navarro', 'Okonkwo', 'Pruitt', 'Quintana', 'Rosales', 'Sandoval', 'Takeda', 'Underwood', 'Valdez', 'Whitlock', 'Yamada', 'Zamora', 'Abernathy', 'Barrios', 'Caldwell', 'Delgado', 'Eckert', 'Figueroa', 'Galloway', 'Herrera', 'Iglesias', 'Jaramillo', 'Kendrick', 'Lombardi', 'Maldonado', 'Nakagawa', 'Ortega', 'Pacheco', 'Ramsey', 'Salazar', 'Tillman', 'Urena', 'Villanueva', 'Westbrook', 'Ybarra', 'Zuniga', 'Ashford', 'Beckham', 'Cortez', 'Dempsey', 'Estrada', 'Fontenot', 'Garrison', 'Holloway', 'Kimura', 'Lucero', 'Mendez', 'Nunez', 'Pickett', 'Reyes', 'Stanton', 'Thibodeaux', 'Vasko', 'Winslow'];
export const SPOTS = ['C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF', 'DH'];

export function ovr(p) { const r = p.r; return p.pos === 'P' ? Math.round(r.velo * .35 + r.ctrl * .35 + r.brk * .3) : Math.round(r.con * .3 + r.pow * .25 + r.eye * .15 + r.spd * .1 + r.fld * .12 + r.arm * .08); }
export function makeLeague(seed = 1927) {
  const R = rng(seed), used = new Set(), players = {}, teams = [];
  const name = () => { for (let k = 0; k < 200; k++) { const f = FIRST[Math.floor(R() * FIRST.length)], l = LAST[Math.floor(R() * LAST.length)]; if (!used.has(f + l)) { used.add(f + l); return [f, l]; } } return ['Sam', 'Player' + used.size]; };
  TEAMS.forEach(T => { const nums = new Set(), num = () => { let n; do { n = 1 + Math.floor(R() * 99); } while (nums.has(n)); nums.add(n); return n; };
    const v = (b, n) => Math.max(35, Math.min(99, Math.round(b + n + (R() - .5) * 18)));
    const add = p => { const [f, l] = name(); Object.assign(p, { first: f, last: l, num: num(), team: T.id }); p.ovr = ovr(p); players[p.id] = p; return p.id; };
    const lineup = SPOTS.map((pos, i) => { const b = T.str + (i < 4 ? 4 : i < 7 ? 0 : -4); const fast = pos === 'CF' || pos === 'SS' || pos === '2B';
      return add({ id: T.id + 'B' + i, pos, bats: R() < .3 ? 'L' : R() < .06 ? 'S' : 'R', throws: pos === 'C' || pos === 'SS' || pos === '2B' || pos === '3B' ? 'R' : R() < .25 ? 'L' : 'R',
        r: { con: v(b, 0), pow: v(b, pos === '1B' || pos === 'DH' || pos === 'RF' ? 5 : fast ? -6 : 0), eye: v(b, -2), spd: v(b, fast ? 6 : pos === 'C' ? -10 : 0), fld: v(b, pos === 'DH' ? -15 : fast ? 5 : 0), arm: v(b, pos === 'RF' || pos === 'SS' || pos === 'C' ? 6 : 0) } }); });
    const bench = ['C', 'IF', 'OF', 'UT'].map((pos, i) => add({ id: T.id + 'X' + i, pos, bats: R() < .3 ? 'L' : 'R', throws: 'R', r: { con: v(T.str - 8, 0), pow: v(T.str - 8, 0), eye: v(T.str - 8, 0), spd: v(T.str - 8, 0), fld: v(T.str - 6, 0), arm: v(T.str - 6, 0) } }));
    const rot = [0, 1, 2, 3, 4].map(i => add({ id: T.id + 'P' + i, pos: 'P', role: 'SP', throws: R() < .3 ? 'L' : 'R', bats: 'R', r: { velo: v(T.str + 3 - i * 2, 0), ctrl: v(T.str + 2 - i * 2, 0), brk: v(T.str + 2 - i * 2, 0), stam: v(T.str + 4, 0), con: 30, pow: 25, eye: 30, spd: 40, fld: 55, arm: 70 } }));
    const pen = [0, 1, 2, 3].map(i => add({ id: T.id + 'R' + i, pos: 'P', role: i === 0 ? 'CL' : 'RP', throws: R() < .3 ? 'L' : 'R', bats: 'R', r: { velo: v(T.str + 4 - i * 2, 2), ctrl: v(T.str - i * 2, 0), brk: v(T.str - i * 2, 0), stam: v(T.str - 25, 0), con: 30, pow: 25, eye: 30, spd: 40, fld: 55, arm: 70 } }));
    teams.push({ id: T.id, lineup, bench, rot, pen }); });
  return { seed, players, teams };
}
export function roster(L, tid, startIdx = 0) { const T = L.teams.find(t => t.id === tid), P = id => L.players[id];
  return { tid, T: team(tid), lineup: T.lineup.map(P), bench: T.bench.map(P), sp: P(T.rot[startIdx % 5]), pen: T.pen.map(P) }; }
export function teamRating(L, tid) { const T = L.teams.find(t => t.id === tid), P = id => L.players[id]; const bat = T.lineup.map(i => ovr(P(i))), pit = T.rot.map(i => ovr(P(i)));
  const av = a => a.reduce((s, x) => s + x, 0) / a.length; return { bat: av(bat), pit: av(pit), ovr: Math.round(av(bat) * .55 + av(pit) * .45) }; }

/* one plate appearance from the two players' ratings */
export function paOutcome(b, p, R = Math.random, fat = 1) {
  const c = b.r.con / 100, pw = b.r.pow / 100, e = b.r.eye / 100, pv = (p.r.velo + p.r.brk) / 200, pc = p.r.ctrl / 100;
  const k = clamp01(.23 + (pv - c) * .35) * fat, bb = clamp01(.085 + (e - pc) * .12), hr = clamp01(.034 + (pw - pv) * .06 + (pw - .7) * .05), x = R();
  if (x < k) return 'K'; if (x < k + bb) return 'BB'; if (x < k + bb + hr) return 'HR';
  const ip = R(), hitP = .315 + (c - pv) * .25; if (ip > hitP) return R() < .45 ? 'GO' : 'FO';
  const t = R(); return t < .72 ? '1B' : t < .95 ? '2B' : '3B';
}
const clamp01 = v => Math.max(0, Math.min(1, v));
/* a whole simulated game, inning by inning; returns the same shape as a played game */
export function simGame(L, home, away, R = Math.random, opts = {}) {
  const rot = L._rot || (L._rot = {}), H = roster(L, home, opts.day ?? (rot[home] = (rot[home] || 0) + 1)), A = roster(L, away, opts.day ?? (rot[away] = (rot[away] || 0) + 1)), stats = {}, ls = [[], []]; let score = [0, 0], inning = 0;
  const st = (id, s) => addStats(stats, id, s);
  const bi = [0, 0], pitcher = [H.sp, A.sp], pc = [0, 0];
  const half = (bat) => { const B = bat ? H : A, def = 1 - bat; let outs = 0, runs = 0; const bases = [null, null, null];
    while (outs < 3) { const b = B.lineup[bi[bat] % 9]; bi[bat]++; let p = pitcher[def]; pc[def]++; if (pc[def] > 95 && p.role === 'SP') { pitcher[def] = (def ? A : H).pen[1 + Math.floor(R() * 3)]; p = pitcher[def]; }
      const o = paOutcome(b, p, R); st(b.id, { gp: 0 }); let rbi = 0;
      const score1 = r => { if (r) { runs++; st(r.id, { r: 1 }); rbi++; } };
      if (o === 'K') { outs++; st(b.id, { ab: 1, k: 1 }); st(p.id, { pk: 1, outs: 1 }); }
      else if (o === 'GO' || o === 'FO') { outs++; st(b.id, { ab: 1 }); st(p.id, { outs: 1 }); if (outs < 3 && o === 'FO' && bases[2] && R() < .45) { score1(bases[2]); bases[2] = null; } if (outs < 3 && o === 'GO' && bases[0] && R() < .3) { outs++; bases[0] = null; st(p.id, { outs: 1 }); } }
      else if (o === 'BB') { st(b.id, { bb: 1 }); st(p.id, { pbb: 1 }); if (bases[0]) { if (bases[1]) { if (bases[2]) score1(bases[2]); bases[2] = bases[1]; } bases[1] = bases[0]; } bases[0] = b; }
      else { const n = { '1B': 1, '2B': 2, '3B': 3, HR: 4 }[o]; st(b.id, { ab: 1, h: 1, [o === 'HR' ? 'hr' : o === '2B' ? 'd' : o === '3B' ? 't' : 's']: 1 }); st(p.id, { ph: 1 });
        for (let i = 2; i >= 0; i--) if (bases[i]) { const to = i + n + (n === 1 && i >= 1 && R() < .5 ? 1 : 0); if (to >= 3) score1(bases[i]); else bases[to] = bases[i]; bases[i] = null; }
        if (n === 4) { score1(b); } else bases[n - 1] = b; }
      if (rbi) { st(b.id, { rbi }); st(p.id, { er: rbi }); }
      if (bat && inning >= 8 && score[0] + runs > score[1]) break; }   // walk-off
    return runs; };
  while (true) { const ra = half(0); score[1] += ra; ls[1].push(ra);
    if (inning >= 8 && score[0] > score[1]) { ls[0].push('X'); break; }
    const rh = half(1); score[0] += rh; ls[0].push(rh); inning++;
    if (inning >= 9 && score[0] !== score[1]) break; if (inning >= 18) { if (score[0] === score[1]) { score[0]++; ls[0][ls[0].length - 1]++; } break; } }
  for (const B of [H, A]) B.lineup.forEach(p => st(p.id, { gp: 1 }));
  const won = score[0] > score[1]; st(H.sp.id, { gs: 1, w: won ? 1 : 0, l: won ? 0 : 1 }); st(A.sp.id, { gs: 1, w: won ? 0 : 1, l: won ? 1 : 0 });
  return { home, away, gh: score[0], ga: score[1], ot: null, ls, stats, innings: inning };
}
