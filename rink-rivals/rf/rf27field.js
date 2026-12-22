/* Rivals Football 27: the stadium (a regulation field with yard lines, numbers, hash marks and painted end zones,
   goalposts, benches, stands full of fans, a big screen) and the players' gear (helmet with facemask, shoulder pads, numbers). */
import { THREE, person, canvasTex, attach, hash, clamp, lerp } from './play.js';

export const YD = .9144, FL = 100 * YD, EZ = 10 * YD, W = 160 / 3 * YD, HW = W / 2, HASH = 2.82;

export function buildStadium(G) {
  const { scene } = G, S = {};
  // ground around the field
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(260, 180), new THREE.MeshStandardMaterial({ color: '#2f6b2a', roughness: .95 })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -.01; gnd.receiveShadow = true; scene.add(gnd);
  // the painted field
  const Wc = 4096, Hc = Math.round(4096 * W / (120 * YD)), X = x => (x / YD + 60) / 120 * Wc, Z = z => (z + HW) / W * Hc, M = m => m / YD / 120 * Wc;
  const fieldC = document.createElement('canvas'); fieldC.width = Wc; fieldC.height = Hc; const fieldT = new THREE.CanvasTexture(fieldC); fieldT.colorSpace = THREE.SRGBColorSpace; fieldT.anisotropy = 16;
  S.paint = (home, away) => { const x = fieldC.getContext('2d');
    for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#3f8f34' : '#46993a'; x.fillRect(X((i * 5 - 50) * YD), 0, X(((i + 1) * 5 - 50) * YD) - X((i * 5 - 50) * YD) + 1, Hc); }
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${30 + hash(i) * 40},${90 + hash(i + 3) * 60},${30},.18)`; x.fillRect(hash(i + 7) * Wc, hash(i + 9) * Hc, 3, 2); }
    // end zones in the home colours, with the clubs' names
    for (const [s, t] of [[-1, home], [1, home]]) { const x0 = s < 0 ? X(-60 * YD) : X(50 * YD); x.fillStyle = t.c1; x.fillRect(x0, 0, X(-50 * YD) - X(-60 * YD), Hc);
      x.save(); x.translate((x0 + x0 + X(-50 * YD) - X(-60 * YD)) / 2, Hc / 2); x.rotate(s < 0 ? -Math.PI / 2 : Math.PI / 2); x.fillStyle = t.c3 || '#fff'; x.font = `900 ${Math.round(Hc * .1)}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.name.toUpperCase(), 0, 0); x.restore(); }
    x.strokeStyle = '#f8fafc'; x.fillStyle = '#f8fafc';
    // boundary, goal lines, yard lines every 5, hash marks every yard
    x.lineWidth = M(.11); x.strokeRect(X(-60 * YD), Z(-HW) + 4, X(60 * YD) - X(-60 * YD), Z(HW) - Z(-HW) - 8);
    for (let yd = -50; yd <= 50; yd += 5) { x.lineWidth = M(yd % 50 === 0 ? .2 : .1); x.beginPath(); x.moveTo(X(yd * YD), Z(-HW) + 4); x.lineTo(X(yd * YD), Z(HW) - 4); x.stroke(); }
    x.lineWidth = M(.1); for (let yd = -49; yd <= 49; yd++) { if (yd % 5 === 0) continue; for (const z of [-HW + .3, -HASH, HASH - .6, HW - .9]) { x.beginPath(); x.moveTo(X(yd * YD), Z(z)); x.lineTo(X(yd * YD), Z(z + .6)); x.stroke(); } }
    // two-point lines
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(X(s * 48 * YD), Z(-.3)); x.lineTo(X(s * 48 * YD), Z(.3)); x.stroke(); }
    // numbers every ten yards, with the little arrows
    x.font = `800 ${Math.round(M(1.83))}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let yd = -40; yd <= 40; yd += 10) { const n = String(50 - Math.abs(yd)); for (const [z, rot] of [[-HW + 9 * YD, Math.PI], [HW - 9 * YD, 0]]) { x.save(); x.translate(X(yd * YD), Z(z)); x.rotate(rot); x.fillText(n.split('').join(' '), 0, 0);
      if (yd) { const a = yd < 0 ? -1 : 1; const ax = (rot ? -a : a) * M(1.9); x.beginPath(); x.moveTo(ax + Math.sign(ax) * M(.35), 0); x.lineTo(ax, -M(.18)); x.lineTo(ax, M(.18)); x.fill(); } x.restore(); } }
    // midfield logo
    x.save(); x.translate(X(0), Z(0)); x.fillStyle = home.c1; x.globalAlpha = .9; x.beginPath(); x.arc(0, 0, M(4.2), 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; x.fillStyle = home.c3 || '#fff'; x.font = `900 ${Math.round(M(2.6))}px system-ui`; x.fillText(home.id, 0, M(.1)); x.restore();
    fieldT.needsUpdate = true; };
  const field = new THREE.Mesh(new THREE.PlaneGeometry(120 * YD, W), new THREE.MeshStandardMaterial({ map: fieldT, roughness: .9 })); field.rotation.x = -Math.PI / 2; field.receiveShadow = true; scene.add(field);
  // the yellow first-down line and the blue line of scrimmage, painted on for the TV look
  const strip = c => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.22, W - .4), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .015; m.renderOrder = 2; scene.add(m); return m; };
  S.los = strip('#3b82f6'); S.first = strip('#facc15');
  // goalposts
  const gold = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: .4, metalness: .2 });
  for (const s of [-1, 1]) { const gx = s * (FL / 2 + EZ), g = new THREE.Group(); g.position.set(gx + s * .2, 0, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 3.05, 10), gold); post.position.set(s * 1.5, 1.52, 0); g.add(post);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.5, 8), gold); neck.rotation.z = Math.PI / 2; neck.position.set(s * .75, 3.05, 0); g.add(neck);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 5.64, 10), gold); bar.rotation.x = Math.PI / 2; bar.position.set(0, 3.05, 0); g.add(bar);
    for (const z of [-2.82, 2.82]) { const up = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 9, 8), gold); up.position.set(0, 3.05 + 4.5, z); g.add(up); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); }
  // pylons
  for (const sx of [-1, 1]) for (const ex of [0, 1]) for (const sz of [-1, 1]) { const py = new THREE.Mesh(new THREE.BoxGeometry(.1, .45, .1), new THREE.MeshStandardMaterial({ color: '#f97316' })); py.position.set(sx * (FL / 2 + ex * EZ), .22, sz * HW); scene.add(py); }
  // benches and the sideline area
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(30, .5, 1), new THREE.MeshStandardMaterial({ color: '#1f2937' })); b.position.set(0, .25, s * (HW + 6)); scene.add(b);
    const tent = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 2), new THREE.MeshStandardMaterial({ color: '#334155' })); tent.position.set(-18, 1, s * (HW + 6.5)); scene.add(tent); }

  // the crowd: painted fans on a sloped bowl all the way around
  const crowdC = document.createElement('canvas'); crowdC.width = 2048; crowdC.height = 512; const crowdT = new THREE.CanvasTexture(crowdC); crowdT.colorSpace = THREE.SRGBColorSpace; crowdT.wrapS = crowdT.wrapT = THREE.RepeatWrapping; crowdT.repeat.set(1, 2); crowdT.anisotropy = 8;
  const SK = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac', '#a86b48'], OTH = ['#e5e7eb', '#111827', '#64748b', '#f5f5f4', '#1f2937', '#7c2d12', '#fde047'];
  S.fanCols = (h, a, up) => { const x = crowdC.getContext('2d'), rows = 10, rh = 512 / rows; x.fillStyle = '#16181d'; x.fillRect(0, 0, 2048, 512);
    for (let r = 0; r < rows; r++) { const ty = 512 - (r + 1) * rh; x.fillStyle = r % 2 ? '#262a33' : '#2b303a'; x.fillRect(0, ty + rh * .72, 2048, rh * .28);
      for (let k = 0, px0 = hash(r) * 20; px0 < 2048; k++, px0 += 26 + hash(r * 31 + k) * 6) { if ((px0 % 512) > 492 || hash(r * 97 + k) > .93) continue;
        const q = hash(r * 13 + k * 7.1), shirt = q < .55 ? h : q < .7 ? a : OTH[Math.floor(hash(k * 5 + r) * OTH.length)], stand = up ? hash(k + r * 3) < .85 : hash(k * 9 + r) < .25, lift = stand ? rh * .3 : 0, cx = px0 + 12, by = ty + rh * .98, sw = 19 + hash(k + r) * 4;
        x.fillStyle = shirt; x.beginPath(); x.moveTo(cx - sw / 2, by); x.quadraticCurveTo(cx - sw / 2, by - rh * .5 - lift, cx, by - rh * .52 - lift); x.quadraticCurveTo(cx + sw / 2, by - rh * .5 - lift, cx + sw / 2, by); x.fill();
        if (up && hash(k * 11 + r) < .7) { x.strokeStyle = shirt; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - sw * .38, by - rh * .45 - lift); x.lineTo(cx - sw * .55, by - rh * 1.05 - lift); x.moveTo(cx + sw * .38, by - rh * .45 - lift); x.lineTo(cx + sw * .55, by - rh * 1.05 - lift); x.stroke(); }
        x.fillStyle = SK[Math.floor(hash(k * 7 + r * 11) * SK.length)]; x.beginPath(); x.ellipse(cx, by - rh * .68 - lift, rh * .16, rh * .19, 0, 0, 7); x.fill();
        if (hash(k * 2 + r) < .3) { x.fillStyle = hash(k + r) < .6 ? h : '#111827'; x.beginPath(); x.arc(cx, by - rh * .74 - lift, rh * .17, Math.PI, 0); x.fill(); }
        else { x.fillStyle = ['#2b1d14', '#0f0f0f', '#6b4423', '#c9a15a'][Math.floor(hash(k * 3 + r) * 4)]; x.beginPath(); x.arc(cx, by - rh * .73 - lift, rh * .16, Math.PI * 1.05, Math.PI * 1.95); x.fill(); } } }
    crowdT.needsUpdate = true; };
  const crowdM = new THREE.MeshStandardMaterial({ map: crowdT, roughness: .95, side: THREE.DoubleSide });
  // a rounded rectangle around the field: sides 10 m off the sidelines, ends 8 m behind the end lines
  const ax = FL / 2 + EZ + 8, az = HW + 10, rc = 12, path = [];
  const corner = (cx, cz, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; path.push([cx + Math.cos(a) * rc, cz + Math.sin(a) * rc, Math.cos(a), Math.sin(a)]); } };
  corner(ax - rc, az - rc, 0); corner(-ax + rc, az - rc, Math.PI / 2); corner(-ax + rc, -az + rc, Math.PI); corner(ax - rc, -az + rc, Math.PI * 1.5); path.push(path[0]);
  const v = [], u = [], idx = []; let Lp = 0; path.forEach((p, i) => { if (i) Lp += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); v.push(p[0], 1.4, p[1], p[0] + p[2] * 30, 19, p[1] + p[3] * 30); u.push(Lp / 40, 0, Lp / 40, 1); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); sg.setIndex(idx); sg.computeVertexNormals(); scene.add(new THREE.Mesh(sg, crowdM));
  { const wv = [], wi = []; path.forEach((p, i) => { wv.push(p[0], 0, p[1], p[0], 1.4, p[1]); if (i) { const k = (i - 1) * 2; wi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }); const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3)); wg.setIndex(wi); wg.computeVertexNormals();
    S.wallM = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: .6, side: THREE.DoubleSide }); scene.add(new THREE.Mesh(wg, S.wallM)); }
  // upper rim and light rigs
  for (const s of [-1, 1]) { const rim = new THREE.Mesh(new THREE.BoxGeometry(ax * 2 - 10, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: '#374151', metalness: .4, roughness: .5 })); rim.position.set(0, 20, s * (az + 30)); scene.add(rim);
    for (const x of [-40, -13, 13, 40]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(7, 3, .4), new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#fff7d6', emissiveIntensity: .6 })); pnl.position.set(x, 23, s * (az + 30)); pnl.lookAt(x, 0, 0); scene.add(pnl); } }
  // the big screen behind one end zone
  const sbC = document.createElement('canvas'); sbC.width = 1024; sbC.height = 384; const sbT = new THREE.CanvasTexture(sbC); sbT.colorSpace = THREE.SRGBColorSpace;
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(26, 9.75), new THREE.MeshBasicMaterial({ map: sbT, toneMapped: false })); sb.position.set(-(ax + 32), 25, 0); sb.rotation.y = Math.PI / 2; scene.add(sb);
  const sbB = new THREE.Mesh(new THREE.BoxGeometry(.8, 11, 27.5), new THREE.MeshStandardMaterial({ color: '#111827' })); sbB.position.set(-(ax + 32.5), 25, 0); scene.add(sbB);
  S.board = (A, Hm, sa, sh, q, clk, dd) => { const x = sbC.getContext('2d'); x.fillStyle = '#020617'; x.fillRect(0, 0, 1024, 384); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = A.c1; x.fillRect(30, 40, 440, 150); x.fillStyle = Hm.c1; x.fillRect(554, 40, 440, 150); x.fillStyle = '#fff'; x.font = '900 64px system-ui'; x.fillText(A.id, 170, 115); x.fillText(Hm.id, 694, 115);
    x.fillStyle = '#fde047'; x.font = '900 110px system-ui'; x.fillText(sa, 390, 118); x.fillText(sh, 914, 118); x.fillStyle = '#e2e8f0'; x.font = '800 46px system-ui'; x.fillText(`${q}   ${clk}   ${dd}`, 512, 290); sbT.needsUpdate = true; };
  // light: late afternoon sun with shadows that follow the play
  scene.add(new THREE.HemisphereLight('#dbeafe', '#2f5d24', .55));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.2); sun.position.set(-20, 55, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 150 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
  S.follow = (x, z) => { sun.position.set(x - 20, 55, z + 30); sun.target.position.set(x, 0, z); };
  let cheer = 0; S.crowd = { cheer(s = 2) { if (cheer <= 0 && s >= 1.5) S.fanCols(S._h, S._a, true); cheer = Math.max(cheer, s); }, update(t, dt) { if (cheer > 0) { cheer -= dt; crowdT.offset.y = -Math.abs(Math.sin(t * 9)) * .01; if (cheer <= 0) { crowdT.offset.y = 0; S.fanCols(S._h, S._a, false); } } } };
  S.setTeams = (home, away) => { S._h = home.c1; S._a = away.c1; S.fanCols(home.c1, away.c1, false); S.paint(home, away); S.wallM.color.set(home.c1); };
  return S;
}

/* ---------- a football player: helmet with facemask, shoulder pads, jersey with numbers, pants, socks ---------- */
export function makeFB(G) {
  const C = person(G, { base: 'soldier', tint: '#f8fafc', h: 1.88 });
  C.mats.forEach(m => { m.map = null; m.roughness = .8; m.metalness = 0; m.needsUpdate = true; });
  const jm = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .75 }), pm = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: .7 }), hm = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: .2, metalness: .3 }), sm = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: .8 });
  const add = (bone, geo, mat, p, r, s, sh = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; if (s) m.scale.set(...s); attach(C, bone, m, p, r || [0, 0, 0]); return m; };
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 16);
  add('spine1', lathe([[.18, -.26], [.2, -.1], [.22, .06], [.25, .18], [.22, .26], [.1, .3]]), jm, [0, .06, 0], null, [1.25, 1, 1]);
  // shoulder pads make the big football silhouette
  add('chest', new THREE.SphereGeometry(.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * .5), jm, [0, .14, 0], null, [1.75, .7, 1.25]);
  for (const s of [-1, 1]) add('chest', new THREE.SphereGeometry(.12, 12, 8), jm, [s * .25, .16, 0], null, [1, .7, 1.1]);
  const mk = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [c, t]; };
  const [NB, NBT] = mk(), [NF, NFT] = mk();
  add('spine1', new THREE.PlaneGeometry(.34, .26), new THREE.MeshStandardMaterial({ map: NBT, transparent: true, depthWrite: false }), [0, .12, -.215], [0, Math.PI, 0], null, false);
  add('spine1', new THREE.PlaneGeometry(.3, .22), new THREE.MeshStandardMaterial({ map: NFT, transparent: true, depthWrite: false }), [0, .12, .225], null, null, false);
  for (const s of ['L', 'R']) { add('sh' + s, new THREE.CylinderGeometry(.075, .068, .16, 10), jm, [0, .06, 0]); add('el' + s, new THREE.CylinderGeometry(.05, .045, .24, 8), new THREE.MeshStandardMaterial({ color: '#c68642', roughness: .6 }), [0, .12, 0], null, null, false);
    add('hand' + s, new THREE.BoxGeometry(.08, .1, .05), sm, [0, .05, 0], null, null, false);
    add('hip' + s, new THREE.CylinderGeometry(.11, .085, .42, 10), pm, [0, .2, 0]); add('kn' + s, new THREE.CylinderGeometry(.06, .05, .38, 8), sm, [0, .18, 0], null, null, false);
    add('foot' + s, new THREE.BoxGeometry(.1, .1, .28), new THREE.MeshStandardMaterial({ color: '#111827', roughness: .5 }), [0, .02, .05], null, null, false); }
  add('hips', new THREE.CylinderGeometry(.19, .18, .2, 14), pm, [0, 0, 0], null, [1.15, 1, .9]);
  // helmet, stripe and facemask
  const helm = add('head', new THREE.SphereGeometry(.155, 18, 14, 0, Math.PI * 2, 0, Math.PI * .62), hm, [0, .1, -.005], null, [1, 1.02, 1.12]);
  add('head', new THREE.BoxGeometry(.035, .02, .33), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .3 }), [0, .26, 0], null, null, false);
  const fm = new THREE.MeshStandardMaterial({ color: '#d1d5db', metalness: .7, roughness: .3 });
  for (const y of [.02, .07]) add('head', new THREE.TorusGeometry(.12, .008, 6, 16, Math.PI), fm, [0, y, .05], [-Math.PI / 2, 0, Math.PI], [1, 1.25, 1], false);
  add('head', new THREE.BoxGeometry(.01, .1, .01), fm, [0, .04, .2], null, null, false);
  return { C, g: C.g, jm, pm, hm, sm, helm, NB, NBT, NF, NFT };
}
export function dressFB(P, T, home, num, name) {
  const jersey = home ? T.c1 : '#f8fafc', numC = home ? (T.c3 === T.c1 ? '#fff' : T.c3 || '#fff') : T.c1, pants = home ? (T.c2 || '#e5e7eb') : T.c1 === '#111827' ? '#e5e7eb' : (T.c2 || '#e5e7eb');
  P.jm.color.set(jersey); P.pm.color.set(home ? T.c3 || '#e5e7eb' : pants); P.hm.color.set(T.c1); P.sm.color.set(home ? T.c1 : T.c1); P.C.mats.forEach(m => m.color.set(jersey));
  for (const [c, t, big] of [[P.NB, P.NBT, true], [P.NF, P.NFT, false]]) { const x = c.getContext('2d'); x.clearRect(0, 0, 256, 192); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = numC; x.strokeStyle = home ? '#0008' : T.c2 || '#000'; x.lineWidth = 6;
    if (big) { x.font = '800 26px system-ui'; x.fillText((name || '').toUpperCase(), 128, 20); } x.font = `900 ${big ? 130 : 120}px system-ui`; x.strokeText(String(num), 128, big ? 112 : 100); x.fillText(String(num), 128, big ? 112 : 100); t.needsUpdate = true; }
}
