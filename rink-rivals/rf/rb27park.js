/* Rivals Baseball 27: the ballpark (real field dimensions, mowed grass, infield dirt and chalk, warning track,
   padded wall with distance markers, foul poles, stands full of fans, a scoreboard) and the players' uniforms. */
import { THREE, person, canvasTex, attach, hash, clamp, lerp, grassTex } from './play.js';

export const B90 = 27.43, MOUND = 18.44;
export const BASE = [[0, 0], [B90 / Math.SQRT2, -B90 / Math.SQRT2], [0, -B90 * Math.SQRT2], [-B90 / Math.SQRT2, -B90 / Math.SQRT2]];
/* wall distance by angle from the centre-field line (radians, + toward right field): 100 m down the lines, 122 m to centre */
export function fenceDist(a) { const u = Math.min(1, Math.abs(a) / (Math.PI / 4)); return lerp(122, 100, Math.pow(u, 1.6)) - Math.sin(u * Math.PI) * 4; }
export const WALL = 3.0;
const dirTo = a => [Math.sin(a), -Math.cos(a)];

export function buildPark(G) {
  const { scene } = G, P = {};
  // grass everywhere, mowed in stripes
  const g = new THREE.Mesh(new THREE.CircleGeometry(175, 64), new THREE.MeshStandardMaterial({ map: grassTex([14, 14], 14), roughness: .92 })); g.rotation.x = -Math.PI / 2; g.position.z = -40; g.receiveShadow = true; scene.add(g);
  // infield painting: dirt arc, grass diamond, mound, cut-outs, chalk lines and boxes
  const S = 74, ox = -37, oz = -62, px = 2048 / S;
  const inf = canvasTex(2048, 2048, (x, w, h) => {
    x.clearRect(0, 0, w, h); const X = v => (v - ox) * px, Z = v => (v - oz) * px, M = v => v * px;
    const dirt = x.createLinearGradient(0, 0, w, h); dirt.addColorStop(0, '#b0774a'); dirt.addColorStop(1, '#a86d40');
    x.save(); x.beginPath(); x.moveTo(X(0), Z(3)); x.lineTo(X(-60), Z(-57)); x.lineTo(X(60), Z(-57)); x.closePath(); x.clip();
    x.fillStyle = dirt; x.beginPath(); x.arc(X(0), Z(-MOUND), M(29), 0, Math.PI * 2); x.fill(); x.restore();
    // grass inside the diamond
    x.fillStyle = '#4a8a30'; x.beginPath(); const inset = 1.1; const c = BASE.map(([bx, bz]) => [bx, bz]);
    x.moveTo(X(0), Z(-inset * 1.4)); x.lineTo(X(c[1][0] - inset * 1.4), Z(c[1][1])); x.lineTo(X(0), Z(c[2][1] + inset * 1.4)); x.lineTo(X(c[3][0] + inset * 1.4), Z(c[3][1])); x.closePath(); x.fill();
    for (let i = 0; i < 7000; i++) { x.fillStyle = `rgba(${40 + hash(i) * 30},${110 + hash(i + 1) * 40},${30},.25)`; const a = hash(i + 2) * 6.28, r = hash(i + 3) * 18; x.fillRect(X(Math.cos(a) * r), Z(-19.4 + Math.sin(a) * r), 2, 3); }
    // home plate circle, mound, base cut-outs
    const dot = (cx, cz, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(X(cx), Z(cz), M(r), 0, Math.PI * 2); x.fill(); };
    dot(0, 0, 4, '#ad7243'); dot(0, -MOUND, 2.74, '#b37a4c'); for (let i = 1; i < 4; i++) dot(BASE[i][0], BASE[i][1], 1.6, '#ad7243');
    // base paths
    x.strokeStyle = '#ab7144'; x.lineWidth = M(1.1); x.beginPath(); x.moveTo(X(0), Z(0)); x.lineTo(X(BASE[1][0]), Z(BASE[1][1])); x.moveTo(X(0), Z(0)); x.lineTo(X(BASE[3][0]), Z(BASE[3][1])); x.stroke();
    // chalk: foul lines, batter's boxes, catcher's box, coach's boxes
    x.strokeStyle = '#f8fafc'; x.lineWidth = M(.08); x.beginPath(); x.moveTo(X(0), Z(0)); x.lineTo(X(-60), Z(-60)); x.moveTo(X(0), Z(0)); x.lineTo(X(60), Z(-60)); x.stroke();
    for (const s of [-1, 1]) x.strokeRect(X(s > 0 ? .25 : -1.47), Z(-.9), M(1.22), M(1.83));
    x.strokeRect(X(-.55), Z(.45), M(1.1), M(2.4));
    // home plate, the rubber, the bases
    x.fillStyle = '#f8fafc'; x.beginPath(); x.moveTo(X(-.216), Z(-.216)); x.lineTo(X(.216), Z(-.216)); x.lineTo(X(.216), Z(0)); x.lineTo(X(0), Z(.216)); x.lineTo(X(-.216), Z(0)); x.closePath(); x.fill();
    x.fillRect(X(-.3), Z(-MOUND - .08), M(.6), M(.15));
    for (let i = 1; i < 4; i++) { x.save(); x.translate(X(BASE[i][0]), Z(BASE[i][1])); x.rotate(Math.PI / 4); x.fillRect(-M(.19), -M(.19), M(.38), M(.38)); x.restore(); }
  });
  const im = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ map: inf, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  im.rotation.x = -Math.PI / 2; im.position.set(ox + S / 2, .01, oz + S / 2); im.receiveShadow = true; im.renderOrder = 1; scene.add(im);
  // mound bump and a white rubber, bases as little cushions
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.74, .25, 32), new THREE.MeshStandardMaterial({ color: '#b37a4c', roughness: 1 })); mound.position.set(0, .12, -MOUND); mound.receiveShadow = true; scene.add(mound);
  const rub = new THREE.Mesh(new THREE.BoxGeometry(.6, .03, .15), new THREE.MeshStandardMaterial({ color: '#f8fafc' })); rub.position.set(0, .26, -MOUND); scene.add(rub);
  for (let i = 1; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.38, .08, .38), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .6 })); b.position.set(BASE[i][0], .04, BASE[i][1]); b.rotation.y = Math.PI / 4; b.castShadow = true; scene.add(b); }
  // warning track and the outfield wall with distance markers
  const arc = (r0, r1, mat, y = .012) => { const v = [], idx = [], n = 64; for (let i = 0; i <= n; i++) { const a = -Math.PI / 4 - .05 + i / n * (Math.PI / 2 + .1), d = fenceDist(clamp(a, -Math.PI / 4, Math.PI / 4)), [dx, dz] = dirTo(a); v.push(dx * (d - r0), y, dz * (d - r0), dx * (d - r1), y, dz * (d - r1)); if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gg.setIndex(idx); gg.computeVertexNormals(); const m = new THREE.Mesh(gg, mat); m.receiveShadow = true; scene.add(m); return m; };
  arc(0, 4.5, new THREE.MeshStandardMaterial({ color: '#9a6a44', roughness: 1 }));
  const wallT = canvasTex(4096, 128, (x, w, h) => { x.fillStyle = '#14532d'; x.fillRect(0, 0, w, h); x.fillStyle = '#facc15'; x.fillRect(0, 0, w, 6);
    for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(i * w / 5 + 12, 16, w / 5 - 24, 100); }
    x.fillStyle = '#f8fafc'; x.font = '900 64px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const marks = [[-1, '328'], [-.5, '375'], [0, '400'], [.5, '375'], [1, '328']]; for (const [u, t] of marks) x.fillText(t, (u + 1) / 2 * (w - 120) + 60, 70);
    x.font = '900 34px system-ui'; x.fillStyle = '#fde68a'; for (const [u, t] of [[-.78, 'ARCADE RIVALS'], [-.25, 'RIVAL COINS'], [.25, 'R27 BASEBALL'], [.78, 'RINK RIVALS']]) x.fillText(t, (u + 1) / 2 * (w - 120) + 60, 70); });
  { const v = [], u = [], idx = [], n = 90; for (let i = 0; i <= n; i++) { const a = -Math.PI / 4 + i / n * Math.PI / 2, d = fenceDist(a), [dx, dz] = dirTo(a); v.push(dx * d, 0, dz * d, dx * d, WALL, dz * d); u.push(i / n, 0, i / n, 1); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); gg.setIndex(idx); gg.computeVertexNormals();
    const wall = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: wallT, roughness: .8, side: THREE.DoubleSide })); wall.receiveShadow = true; scene.add(wall); }
  // foul poles
  for (const s of [-1, 1]) { const a = s * Math.PI / 4, d = fenceDist(a), [dx, dz] = dirTo(a); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 22, 10), new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#facc15', emissiveIntensity: .25 })); pole.position.set(dx * d, 11, dz * d); scene.add(pole); }

  // the crowd: painted fans on sloped stands, behind home plate and down the lines, and bleachers past the wall
  const crowdC = document.createElement('canvas'); crowdC.width = 2048; crowdC.height = 512; const crowdT = new THREE.CanvasTexture(crowdC); crowdT.colorSpace = THREE.SRGBColorSpace; crowdT.wrapS = crowdT.wrapT = THREE.RepeatWrapping; crowdT.repeat.set(1, 2); crowdT.anisotropy = 8;
  const SK = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac', '#a86b48'], OTH = ['#e5e7eb', '#111827', '#64748b', '#f5f5f4', '#1f2937', '#065f46', '#7c2d12', '#fde047'];
  P.fanCols = (h, a, up) => { const x = crowdC.getContext('2d'), rows = 10, rh = 512 / rows; x.fillStyle = '#1b1d22'; x.fillRect(0, 0, 2048, 512);
    for (let r = 0; r < rows; r++) { const ty = 512 - (r + 1) * rh; x.fillStyle = r % 2 ? '#1e3a5f' : '#21426a'; x.fillRect(0, ty + rh * .72, 2048, rh * .28);
      for (let k = 0, px0 = hash(r) * 20; px0 < 2048; k++, px0 += 26 + hash(r * 31 + k) * 6) { if ((px0 % 512) > 488 || hash(r * 97 + k) > .9) continue;
        const q = hash(r * 13 + k * 7.1), shirt = q < .45 ? h : q < .6 ? a : OTH[Math.floor(hash(k * 5 + r) * OTH.length)], stand = up && hash(k + r * 3) < .8, lift = stand ? rh * .3 : 0, cx = px0 + 12, by = ty + rh * .98, sw = 19 + hash(k + r) * 4;
        x.fillStyle = shirt; x.beginPath(); x.moveTo(cx - sw / 2, by); x.quadraticCurveTo(cx - sw / 2, by - rh * .5 - lift, cx, by - rh * .52 - lift); x.quadraticCurveTo(cx + sw / 2, by - rh * .5 - lift, cx + sw / 2, by); x.fill();
        const sk = SK[Math.floor(hash(k * 7 + r * 11) * SK.length)];
        if (stand && hash(k * 11 + r) < .7) { x.strokeStyle = shirt; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - sw * .38, by - rh * .45 - lift); x.lineTo(cx - sw * .55, by - rh * 1.05 - lift); x.moveTo(cx + sw * .38, by - rh * .45 - lift); x.lineTo(cx + sw * .55, by - rh * 1.05 - lift); x.stroke(); }
        x.fillStyle = sk; x.beginPath(); x.ellipse(cx, by - rh * .68 - lift, rh * .16, rh * .19, 0, 0, 7); x.fill();
        if (hash(k * 2 + r) < .35) { x.fillStyle = hash(k + r) < .6 ? h : '#111827'; x.beginPath(); x.arc(cx, by - rh * .74 - lift, rh * .17, Math.PI, 0); x.fill(); x.fillRect(cx - rh * .02, by - rh * .76 - lift, rh * .3, rh * .05); }
        else { x.fillStyle = ['#2b1d14', '#0f0f0f', '#6b4423', '#c9a15a'][Math.floor(hash(k * 3 + r) * 4)]; x.beginPath(); x.arc(cx, by - rh * .73 - lift, rh * .16, Math.PI * 1.05, Math.PI * 1.95); x.fill(); } } }
    crowdT.needsUpdate = true; };
  P.fanCols('#1e3a8a', '#b91c1c');
  const crowdM = new THREE.MeshStandardMaterial({ map: crowdT, roughness: .95, side: THREE.DoubleSide });
  const slope = (path, d0, d1, y0, y1, rep) => { const v = [], u = [], idx = []; let L = 0; path.forEach((p, i) => { if (i) L += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); v.push(p[0] + p[2] * d0, y0, p[1] + p[3] * d0, p[0] + p[2] * d1, y1, p[1] + p[3] * d1); u.push(L / rep, 0, L / rep, 1); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); gg.setIndex(idx); gg.computeVertexNormals(); const m = new THREE.Mesh(gg, crowdM); scene.add(m); return m; };
  // grandstand path: down the left line, round behind home, up the right line (points with outward normals)
  const gp = [], OFF = 16, S2 = Math.SQRT1_2;
  for (let i = 0; i <= 12; i++) { const d = lerp(98, 0, i / 12); gp.push([-d * S2 - OFF * S2, -d * S2 + OFF * S2, -S2, S2]); }
  for (let i = 1; i < 12; i++) { const a = Math.PI * .75 - i / 12 * Math.PI * .5; gp.push([Math.cos(a) * OFF, Math.sin(a) * OFF, Math.cos(a), Math.sin(a)]); }
  for (let i = 0; i <= 12; i++) { const d = lerp(0, 98, i / 12); gp.push([d * S2 + OFF * S2, -d * S2 + OFF * S2, S2, S2]); }
  P.stands = slope(gp, 0, 26, 1.2, 15, 40);
  // front wall of the stands
  { const v = [], idx = []; gp.forEach((p, i) => { v.push(p[0], 0, p[1], p[0], 1.2, p[1]); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gg.setIndex(idx); gg.computeVertexNormals(); scene.add(new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: .7, side: THREE.DoubleSide }))); }
  // outfield bleachers past the wall
  { const bp = []; for (let i = 0; i <= 40; i++) { const a = -Math.PI / 4 + i / 40 * Math.PI / 2, d = fenceDist(a) + 1, [dx, dz] = dirTo(a); bp.push([dx * d, dz * d, dx, dz]); } P.bleach = slope(bp, 0, 18, WALL + .2, 12, 40); }
  // scoreboard in centre field
  const sbC = document.createElement('canvas'); sbC.width = 1024; sbC.height = 384; const sbT = new THREE.CanvasTexture(sbC); sbT.colorSpace = THREE.SRGBColorSpace;
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(24, 9), new THREE.MeshBasicMaterial({ map: sbT, toneMapped: false })); sb.position.set(0, 21, -150); scene.add(sb);
  const sbBack = new THREE.Mesh(new THREE.BoxGeometry(25, 10, .6), new THREE.MeshStandardMaterial({ color: '#111827' })); sbBack.position.set(0, 21, -150.4); scene.add(sbBack);
  for (const x of [-9, 9]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.8, 17, .8), new THREE.MeshStandardMaterial({ color: '#374151' })); leg.position.set(x, 8, -150.5); scene.add(leg); }
  P.board = (a, h, ls, inn, top, outs, cA, cH) => { const x = sbC.getContext('2d'); x.fillStyle = '#020617'; x.fillRect(0, 0, 1024, 384); x.font = '800 30px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = Math.max(9, ls[0].length, ls[1].length); const cw = Math.min(56, 640 / n);
    for (let i = 0; i < n; i++) { x.fillStyle = '#94a3b8'; x.fillText(i + 1, 200 + i * cw, 60); x.fillStyle = '#fde047'; x.fillText(ls[1][i] ?? '', 200 + i * cw, 150); x.fillText(ls[0][i] ?? '', 200 + i * cw, 240); }
    x.textAlign = 'left'; x.fillStyle = cA; x.fillRect(20, 120, 120, 60); x.fillStyle = cH; x.fillRect(20, 210, 120, 60); x.fillStyle = '#fff'; x.fillText(a, 34, 150); x.fillText(h, 34, 240);
    x.textAlign = 'center'; x.font = '900 60px system-ui'; x.fillStyle = '#fff'; const ra = ls[1].reduce((s, v) => s + (+v || 0), 0), rh = ls[0].reduce((s, v) => s + (+v || 0), 0); x.fillText(ra, 930, 150); x.fillText(rh, 930, 240);
    x.font = '800 30px system-ui'; x.fillStyle = '#94a3b8'; x.fillText('R', 930, 60); x.fillStyle = '#e2e8f0'; x.fillText((top ? 'TOP ' : 'BOT ') + inn + '   OUTS ' + outs, 512, 330); sbT.needsUpdate = true; };
  P.board('AWY', 'HOM', [[], []], 1, true, 0, '#b91c1c', '#1e3a8a');
  // dugouts
  for (const s of [-1, 1]) { const S2 = Math.SQRT1_2, cx = s * (20 * S2 + 15.2 * S2), cz = -20 * S2 + 15.2 * S2, dg = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(16, 2.4, 2.6), new THREE.MeshStandardMaterial({ color: '#111827', roughness: .9 })); back.position.y = .2; dg.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(16.4, .25, 3), new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: .6 })); roof.position.set(0, 1.45, -.15); dg.add(roof);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(16, .08, .08), new THREE.MeshStandardMaterial({ color: '#d1d5db', metalness: .6, roughness: .3 })); rail.position.set(0, .95, -1.3); dg.add(rail);
    dg.position.set(cx, 0, cz); dg.rotation.y = s * Math.PI / 4; scene.add(dg); }
  // light towers (off in daytime) and sunlight with shadows
  for (const [x, z] of [[-60, 10], [60, 10], [-95, -80], [95, -80], [-45, -140], [45, -140]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 40, 10), new THREE.MeshStandardMaterial({ color: '#6b7280', metalness: .5, roughness: .5 })); t.position.set(x, 20, z); scene.add(t);
    const pnl = new THREE.Mesh(new THREE.BoxGeometry(8, 4, .5), new THREE.MeshStandardMaterial({ color: '#d1d5db', roughness: .4 })); pnl.position.set(x, 41, z); pnl.lookAt(0, 0, -40); scene.add(pnl); }
  scene.add(new THREE.HemisphereLight('#dbeafe', '#3f6212', .55));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.1); sun.position.set(-30, 60, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 160 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target); P.sun = sun;
  P.follow = (x, z) => { sun.position.set(x - 30, 60, z + 20); sun.target.position.set(x, 0, z); };
  let cheer = 0; P.crowd = { cheer(s = 2) { if (cheer <= 0 && s >= 1.5) P.fanCols(P._h, P._a, true); cheer = Math.max(cheer, s); }, update(t, dt) { if (cheer > 0) { cheer -= dt; crowdT.offset.y = -Math.abs(Math.sin(t * 9)) * .01; if (cheer <= 0) { crowdT.offset.y = 0; P.fanCols(P._h, P._a, false); } } } };
  P.setFans = (h, a) => { P._h = h; P._a = a; P.fanCols(h, a, false); };
  return P;
}

/* ---------- a baseball player: plain uniform over the mocap body, cap, belt, socks, glove; batters get helmets ---------- */
export function makeBB(G) {
  const C = person(G, { base: 'soldier', tint: '#f8fafc', h: 1.86 });
  C.mats.forEach(m => { m.map = null; m.roughness = .85; m.metalness = 0; m.needsUpdate = true; });
  const jm = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .85 }), cm = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: .7 }), pm = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: .85 }), skin = new THREE.MeshStandardMaterial({ color: '#c68642', roughness: .6 });
  const add = (bone, geo, mat, p, r, s, sh = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; if (s) m.scale.set(...s); attach(C, bone, m, p, r || [0, 0, 0]); return m; };
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 16);
  add('spine1', lathe([[.17, -.25], [.19, -.1], [.2, .05], [.22, .16], [.2, .25], [.1, .28]]), jm, [0, .07, 0], [0, 0, 0], [1.22, 1, .95]);
  const N = document.createElement('canvas'); N.width = 256; N.height = 128; const NT = new THREE.CanvasTexture(N); NT.colorSpace = THREE.SRGBColorSpace;
  add('spine1', new THREE.PlaneGeometry(.32, .2), new THREE.MeshStandardMaterial({ map: NT, transparent: true, depthWrite: false }), [0, .15, -.205], [0, Math.PI, 0], null, false);
  for (const s of ['L', 'R']) { add('sh' + s, new THREE.CylinderGeometry(.08, .07, .22, 10), jm, [0, .1, 0]); add('el' + s, new THREE.CylinderGeometry(.052, .045, .24, 8), skin, [0, .12, 0], null, null, false);
    add('hip' + s, new THREE.CylinderGeometry(.11, .085, .42, 10), pm, [0, .2, 0]); add('kn' + s, new THREE.CylinderGeometry(.065, .05, .38, 8), cm, [0, .18, 0], null, null, false);
    add('foot' + s, new THREE.BoxGeometry(.1, .1, .27), new THREE.MeshStandardMaterial({ color: '#111827', roughness: .5 }), [0, .02, .05], null, null, false); }
  add('hips', new THREE.CylinderGeometry(.19, .18, .2, 14), pm, [0, 0, 0], [0, 0, 0], [1.15, 1, .9]);
  add('hips', new THREE.CylinderGeometry(.195, .195, .04, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#111827' }), [0, .09, 0], [0, 0, 0], [1.16, 1, .91], false);
  // cap with brim, or a batting helmet
  const cap = add('head', new THREE.SphereGeometry(.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * .52), cm, [0, .11, 0], [0, 0, 0], [1, .95, 1.08]);
  const brim = add('head', new THREE.CylinderGeometry(.1, .1, .012, 16, 1, false, -Math.PI / 2, Math.PI), cm, [0, .1, .1], [0, 0, 0], [1, 1, 1.1], false);
  const helmet = add('head', new THREE.SphereGeometry(.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: .25, metalness: .2 }), [0, .1, -.01], [0, 0, 0], [1, 1, 1.12]); helmet.visible = false;
  const glove = add('handL', new THREE.BoxGeometry(.13, .2, .16), new THREE.MeshStandardMaterial({ color: '#7c4a21', roughness: .7 }), [0, .09, .02]);
  // bat lives in the world
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(.035, .016, .86, 12), new THREE.MeshStandardMaterial({ color: '#d6b07a', roughness: .45 })); bat.geometry.translate(0, .43, 0); bat.castShadow = true; bat.visible = false; G.scene.add(bat);
  return { C, g: C.g, jm, cm, pm, cap, brim, helmet, glove, bat, N, NT };
}
export function dressBB(P, T, home, num, name, role) {
  const jersey = home ? '#f8fafc' : '#cbd5e1', trim = T.c1; P.jm.color.set(jersey); P.pm.color.set(jersey); P.cm.color.set(trim); P.C.mats.forEach(m => m.color.set(jersey));
  P.helmet.material.color.set(trim); P.helmet.visible = role === 'bat'; P.cap.visible = P.brim.visible = role !== 'bat'; P.glove.visible = role === 'field';
  const x = P.N.getContext('2d'); x.clearRect(0, 0, 256, 128); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = trim; x.font = '800 22px system-ui'; x.fillText((name || '').toUpperCase(), 128, 18); x.font = '900 88px system-ui'; x.fillText(String(num), 128, 80); P.NT.needsUpdate = true;
}
