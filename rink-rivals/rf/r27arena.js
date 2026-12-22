/* Rivals 27: the arena (ice with real markings, boards, glass, nets, stands full of fans, a hanging scoreboard)
   and the hockey players (mocap bodies with jerseys, pants, gloves, skates, helmets, sticks; goalies in pads). */
import { THREE, person, canvasTex, attach, hash, clamp, lerp } from './play.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const RL = 30, RW = 13, CR = 8.5, GLX = 26.6, BLX = 7.62, GW = .915, GH = 1.22, GD = 1.12, BH = 1.07;
export const NZX = 6.1, EZX = 20.5, DZ = 6.7, FCR = 4.57;

/* points around a rounded rectangle (inflated by o), with outward normals and running length */
export function rinkPath(o = 0, seg = 14) {
  const hx = RL + o, hz = RW + o, r = CR + o, pts = [], cx = hx - r, cz = hz - r;
  const corner = (sx, sz, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; pts.push([sx * cx + Math.cos(a) * r, sz * cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } };
  corner(1, 1, 0); corner(-1, 1, Math.PI / 2); corner(-1, -1, Math.PI); corner(1, -1, Math.PI * 1.5); pts.push(pts[0].slice());
  let L = 0; pts.forEach((p, i) => { if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p[4] = L; }); return { pts, L };
}
/* inside test against the boards: returns push-back for a circle of radius m, or null */
export function boards(x, z, m) {
  const hx = RL - m, hz = RW - m, cr = CR - m, ax = Math.abs(x), az = Math.abs(z);
  if (ax > hx - cr && az > hz - cr) { const dx = ax - (hx - cr), dz = az - (hz - cr), d = Math.hypot(dx, dz); if (d > cr) return { pen: d - cr, nx: -Math.sign(x) * dx / d, nz: -Math.sign(z) * dz / d }; return null; }
  if (ax > hx) return { pen: ax - hx, nx: -Math.sign(x), nz: 0 }; if (az > hz) return { pen: az - hz, nx: 0, nz: -Math.sign(z) }; return null;
}

/* ---------- ice texture: every line and circle in the right place ---------- */
function iceTex(home) {
  const Wc = 2048, Hc = Math.round(2048 * RW / RL);
  return canvasTex(Wc, Hc, (x, w, h) => {
    const sx = w / (RL * 2), X = v => (v + RL) * sx, Z = v => (v + RW) * sx, M = v => v * sx;
    x.fillStyle = '#dfe8ef'; x.fillRect(0, 0, w, h);
    // skate marks and the slightly blue ice under the paint
    for (let i = 0; i < 9000; i++) { x.strokeStyle = `rgba(${150 + hash(i) * 60},${180 + hash(i + 1) * 50},${205 + hash(i + 2) * 40},${.05 + hash(i + 3) * .08})`; x.lineWidth = .6 + hash(i + 4) * 1.2; const px = hash(i + 5) * w, pz = hash(i + 6) * h, a = hash(i + 7) * 6.28, l = 10 + hash(i + 8) * 60; x.beginPath(); x.moveTo(px, pz); x.quadraticCurveTo(px + Math.cos(a) * l * .5 + 6, pz + Math.sin(a) * l * .5, px + Math.cos(a) * l, pz + Math.sin(a) * l); x.stroke(); }
    const red = '#c8102e', blue = '#0b3d91';
    const lineX = (xx, wd, c) => { x.fillStyle = c; x.fillRect(X(xx) - M(wd) / 2, 0, M(wd), h); };
    lineX(0, .3, red); lineX(BLX, .3, blue); lineX(-BLX, .3, blue);
    // center line gets the dashes of white inside
    x.fillStyle = '#eef3f7'; for (let z = -RW; z < RW; z += 1) x.fillRect(X(0) - M(.04), Z(z + .2), M(.08), M(.3));
    for (const s of [-1, 1]) { const gx = s * GLX, dz = Math.sqrt(Math.max(0, CR * CR - Math.pow(Math.max(0, GLX - (RL - CR)), 2))); const half = RW - CR + dz; x.fillStyle = red; x.fillRect(X(gx) - M(.025), Z(-half), M(.05), M(half * 2)); }
    const circle = (cx, cz, r, c, lw = .05, fill) => { x.beginPath(); x.arc(X(cx), Z(cz), M(r), 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } x.strokeStyle = c; x.lineWidth = M(lw); x.stroke(); };
    const dotF = (cx, cz, r, c) => { x.beginPath(); x.arc(X(cx), Z(cz), M(r), 0, Math.PI * 2); x.fillStyle = c; x.fill(); };
    circle(0, 0, FCR, blue); dotF(0, 0, .15, blue);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { dotF(s * NZX, t * DZ, .3, red);
      const cx = s * EZX, cz = t * DZ; circle(cx, cz, FCR, red); dotF(cx, cz, .3, red);
      // hash marks on the circles and the L marks by the dot
      x.fillStyle = red; for (const a of [-1, 1]) for (const b of [-1, 1]) { x.fillRect(X(cx + a * .85) - M(.025), Z(cz + b * FCR) - (b > 0 ? 0 : M(.6)), M(.05), M(.6)); x.fillRect(X(cx + a * .3) - (a > 0 ? 0 : M(.9)), Z(cz + b * .45) - M(.025), M(.9), M(.05)); } }
    for (const s of [-1, 1]) { // goal crease, trapezoid
      const gx = s * GLX; x.beginPath(); x.moveTo(X(gx), Z(-1.22)); x.arc(X(gx), Z(0), M(1.83), s > 0 ? Math.PI * .5 : -Math.PI * .5, s > 0 ? Math.PI * 1.5 : Math.PI * .5); x.lineTo(X(gx), Z(1.22)); x.closePath(); x.fillStyle = '#7fb6ea'; x.fill(); x.strokeStyle = red; x.lineWidth = M(.05); x.stroke();
      x.strokeStyle = red; x.beginPath(); x.moveTo(X(gx), Z(-3.4)); x.lineTo(X(s * RL), Z(-4.3)); x.moveTo(X(gx), Z(3.4)); x.lineTo(X(s * RL), Z(4.3)); x.stroke(); }
    // referee crease
    x.beginPath(); x.arc(X(0), Z(RW), M(3), Math.PI, 0); x.strokeStyle = red; x.lineWidth = M(.05); x.stroke();
    // centre ice logo: an original R27 crest
    x.save(); x.translate(X(0), Z(0)); const lr = M(2.6); x.beginPath(); x.arc(0, 0, lr, 0, Math.PI * 2); x.fillStyle = '#0f172a'; x.fill(); x.lineWidth = M(.18); x.strokeStyle = '#cbd5e1'; x.stroke();
    x.beginPath(); x.arc(0, 0, lr * .8, 0, Math.PI * 2); x.strokeStyle = home || '#2563eb'; x.lineWidth = M(.12); x.stroke();
    x.fillStyle = '#f8fafc'; x.font = `900 ${M(1.7)}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('R27', 0, M(.05));
    x.font = `800 ${M(.42)}px system-ui,sans-serif`; x.fillStyle = '#94a3b8'; x.fillText('RIVALS', 0, -M(1.35)); x.fillText('HOCKEY', 0, M(1.4)); x.restore();
    // end-zone words
    x.save(); x.font = `900 ${M(1.1)}px system-ui,sans-serif`; x.fillStyle = 'rgba(11,61,145,.18)'; x.textAlign = 'center';
    for (const s of [-1, 1]) { x.save(); x.translate(X(s * 14.5), Z(0)); x.rotate(s * Math.PI / 2); x.fillText('ARCADE RIVALS', 0, M(.4)); x.restore(); } x.restore();
  });
}

/* ---------- arena ---------- */
export function buildArena(G) {
  const { scene, renderer } = G; const A = {};
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.background = new THREE.Color('#05070d'); scene.fog = new THREE.Fog('#05070d', 70, 140);
  // ice
  const sh = new THREE.Shape(); { const hx = RL, hz = RW, r = CR; sh.moveTo(-hx + r, -hz); sh.lineTo(hx - r, -hz); sh.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0); sh.lineTo(hx, hz - r); sh.absarc(hx - r, hz - r, r, 0, Math.PI / 2); sh.lineTo(-hx + r, hz); sh.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI); sh.lineTo(-hx, -hz + r); sh.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5); }
  const ig = new THREE.ShapeGeometry(sh, 24), uv = ig.attributes.uv, pos = ig.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + RL) / (2 * RL), (pos.getY(i) + RW) / (2 * RW));
  A.iceMat = new THREE.MeshPhysicalMaterial({ map: iceTex(), roughness: .2, metalness: 0, clearcoat: .55, clearcoatRoughness: .08, envMapIntensity: .55 });
  const ice = new THREE.Mesh(ig, A.iceMat); ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true; scene.add(ice); A.ice = ice;
  A.setIceLogo = col => { const old = A.iceMat.map; A.iceMat.map = iceTex(col); A.iceMat.needsUpdate = true; old && old.dispose(); };
  // floor under everything
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.MeshStandardMaterial({ color: '#0b0f17', roughness: .9 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -.02; scene.add(fl);

  // boards: a wall strip along the rink edge with ads, a yellow kick plate and a top rail
  const P = rinkPath(0, 16), adT = canvasTex(4096, 128, (x, w, h) => {
    const ads = [['ARCADE RIVALS', '#1d4ed8', '#fff'], ['RIVAL COINS', '#f59e0b', '#111'], ['FROSTLINE ICE', '#e0f2fe', '#0c4a6e'], ['NORTHPEAK', '#16a34a', '#fff'], ['ICEBOX ENERGY', '#111827', '#22d3ee'], ['RINK RIVALS', '#dc2626', '#fff'], ['SKATE CITY', '#fafafa', '#7c3aed'], ['R27', '#0f172a', '#fde047']];
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, w, h); const n = 16, pw = w / n;
    for (let i = 0; i < n; i++) { const [t, bg, fg] = ads[i % ads.length]; x.fillStyle = bg; x.fillRect(i * pw + 6, 22, pw - 12, 70); x.fillStyle = fg; let fs = 44; x.font = `900 ${fs}px system-ui`; while (x.measureText(t).width > pw - 30 && fs > 14) { fs -= 2; x.font = `900 ${fs}px system-ui`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, i * pw + pw / 2, 58); }
    x.fillStyle = '#facc15'; x.fillRect(0, h - 26, w, 26); x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, 8); });
  adT.wrapS = THREE.RepeatWrapping; adT.repeat.set(Math.round(P.L / 30), 1);
  const strip = (path, y0, y1, inset, mat, uvRep = 1) => { const v = [], u = [], idx = []; path.pts.forEach((p, i) => { const x = p[0] - p[2] * inset, z = p[1] - p[3] * inset; v.push(x, y0, z, x, y1, z); u.push(p[4] / path.L * uvRep, 0, p[4] / path.L * uvRep, 1); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); scene.add(m); return m; };
  const wall = strip(P, 0, BH, 0, new THREE.MeshStandardMaterial({ map: adT, roughness: .45, side: THREE.DoubleSide })); wall.receiveShadow = true;
  const ring = (o, y, w, col) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rinkPath(o, 10).pts.slice(0, -1).map(p => new THREE.Vector3(p[0], y, p[1])), true), 220, w, 6, true), new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .2 })); scene.add(m); return m; };
  ring(.08, BH, .09, '#e5e7eb'); ring(.02, .03, .04, '#facc15');
  // back of the boards so they have thickness
  strip(rinkPath(.18, 16), 0, BH + .02, 0, new THREE.MeshStandardMaterial({ color: '#334155', roughness: .7, side: THREE.DoubleSide }));
  // glass and its supports (taller behind the nets)
  const gm = new THREE.MeshPhysicalMaterial({ color: '#dbeafe', transparent: true, opacity: .09, roughness: .05, metalness: 0, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  { const v = [], idx = []; P.pts.forEach((p, i) => { const top = Math.abs(p[0]) > RL - CR - 2 ? 3.1 : 2.45; v.push(p[0], BH, p[1], p[0], top, p[1]); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); const gl = new THREE.Mesh(g, gm); gl.renderOrder = 2; scene.add(gl);
    const stm = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: .3, metalness: .5, transparent: true, opacity: .55 }), stg = new THREE.BoxGeometry(.05, 1, .05);
    const step = 2.4; let next = 0; for (const p of P.pts) { if (p[4] >= next) { next += step; const top = Math.abs(p[0]) > RL - CR - 2 ? 3.1 : 2.45; const s = new THREE.Mesh(stg, stm); s.scale.y = top - BH; s.position.set(p[0] + p[2] * .02, BH + (top - BH) / 2, p[1] + p[3] * .02); scene.add(s); } } }
  // benches and penalty boxes on the far side
  for (const [x0, x1, c] of [[-14, -3, '#1f2937'], [3, 14, '#1f2937'], [-2.4, 2.4, '#0f172a']]) { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .5, 1.6), new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); b.position.set((x0 + x1) / 2, .25, -RW - 1.1); scene.add(b);
    const fl2 = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .1, 2.2), new THREE.MeshStandardMaterial({ color: '#111827', roughness: .9 })); fl2.position.set((x0 + x1) / 2, .05, -RW - 1.2); scene.add(fl2); }

  // nets: red posts and crossbar, white base frame, see-through mesh
  const postM = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: .35, metalness: .4 }), frameM = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: .5 });
  const netT = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 5; for (let i = 0; i <= 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
  const netM = r => { const t = netT.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r[0], r[1]); return new THREE.MeshStandardMaterial({ map: t, color: '#e5e7eb', transparent: true, alphaTest: .25, side: THREE.DoubleSide, roughness: .9, depthWrite: false }); };
  A.nets = []; A.lights = [];
  for (const s of [-1, 1]) { const N = new THREE.Group(); N.position.x = s * GLX; N.scale.x = s; scene.add(N);
    const cyl = (h, r = .03) => new THREE.CylinderGeometry(r, r, h, 12);
    for (const z of [-GW, GW]) { const p = new THREE.Mesh(cyl(GH), postM); p.position.set(0, GH / 2, z); p.castShadow = true; N.add(p); }
    const bar = new THREE.Mesh(cyl(GW * 2 + .06), postM); bar.rotation.x = Math.PI / 2; bar.position.set(0, GH, 0); N.add(bar);
    // base frame: a curve behind the goal mouth
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .03, -GW), new THREE.Vector3(.75, .03, -GW + .1), new THREE.Vector3(GD, .03, 0), new THREE.Vector3(.75, .03, GW - .1), new THREE.Vector3(0, .03, GW)]);
    N.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, .025, 6), frameM));
    const top = new THREE.CatmullRomCurve3([new THREE.Vector3(0, GH, -GW), new THREE.Vector3(.45, GH - .05, -GW + .1), new THREE.Vector3(.6, GH - .1, 0), new THREE.Vector3(.45, GH - .05, GW - .1), new THREE.Vector3(0, GH, GW)]);
    N.add(new THREE.Mesh(new THREE.TubeGeometry(top, 24, .02, 6), frameM));
    // net mesh: lofted between the top curve and the base curve
    const v = [], uvs = [], idx = [], nS = 20; for (let i = 0; i <= nS; i++) { const a = top.getPoint(i / nS), b = curve.getPoint(i / nS); for (let j = 0; j <= 6; j++) { const u = j / 6, p = a.clone().lerp(b, u); p.x += Math.sin(u * Math.PI) * .12; v.push(p.x, p.y, p.z); uvs.push(i / nS * 6, u * 3); } }
    for (let i = 0; i < nS; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); ng.setIndex(idx); ng.computeVertexNormals();
    const net = new THREE.Mesh(ng, netM([1, 1])); N.add(net);
    // side panels
    for (const z of [-1, 1]) { const g = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(.85, 0), new THREE.Vector2(.42, GH - .05), new THREE.Vector2(0, GH)])); const m = new THREE.Mesh(g, netM([4, 5])); m.position.z = z * (GW - .02); N.add(m); }
    // goal light behind the glass
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .2, 14), new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ff1a1a', emissiveIntensity: 0, roughness: .3 })); gl.position.set(s * (RL + .35), 3.32, 0); scene.add(gl);
    const gb = new THREE.Mesh(new THREE.BoxGeometry(.24, .08, .24), new THREE.MeshStandardMaterial({ color: '#111827', roughness: .6 })); gb.position.set(s * (RL + .35), 3.18, 0); scene.add(gb);
    A.nets.push(N); A.lights.push(gl); }
  A.goalLight = (s, on) => { const L = A.lights[s > 0 ? 1 : 0]; L.material.emissiveIntensity = on ? 6 : 0; };

  // the seating bowl: one sloped stand all the way round, painted with a crowd (team colours fill in per game)
  const ROWS = 15, o0 = 2.4, o1 = o0 + ROWS * .82, y0 = 1.0, y1 = y0 + ROWS * .52;
  // two crowd paintings: sitting, and up on their feet with arms in the air (shown after goals and big hits)
  const mk = () => { const c = document.createElement('canvas'); c.width = 2048; c.height = 768; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; return { c, t }; };
  const sitT = mk(), upT = mk(), crowdT = sitT.t;
  const SK = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac', '#d7a27a', '#a86b48'], HAIR = ['#2b1d14', '#0f0f0f', '#6b4423', '#c9a15a', '#3b2a20', '#7a3b1d'];
  const OTHER = ['#e5e7eb', '#111827', '#64748b', '#9ca3af', '#7c2d12', '#1f2937', '#065f46', '#f5f5f4', '#334155'];
  const drawCrowd = (h, a) => { for (const [T, up] of [[sitT, 0], [upT, 1]]) { const x = T.c.getContext('2d'), W2 = 2048, H2 = 768, rows = 15, rh = H2 / rows;
    x.fillStyle = '#121418'; x.fillRect(0, 0, W2, H2);
    for (let r = 0; r < rows; r++) { const ty = H2 - (r + 1) * rh; // seat backs
      x.fillStyle = r % 2 ? '#2a1114' : '#311419'; x.fillRect(0, ty + rh * .7, W2, rh * .3); x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(0, ty + rh * .7, W2, 2);
      for (let k = 0, px = hash(r) * 20; px < W2; k++, px += 25 + hash(r * 31 + k) * 6) {
        if ((px % 512) > 486) continue;                 // stairs
        if (hash(r * 97 + k * 3.3) > .94) continue;      // empty seat
        const q = hash(r * 13 + k * 7.1), home = q < .45, away = !home && q < .62, shirt = home ? h : away ? a : OTHER[Math.floor(hash(k * 5 + r) * OTHER.length)];
        const stand = up && hash(k * 3 + r * 7) < .85, lift = stand ? rh * .32 : 0, cx = px + 12, by = ty + rh * .98, sw = 18 + hash(k + r * 3) * 5;
        // body and shoulders
        x.fillStyle = shirt; x.beginPath(); x.moveTo(cx - sw / 2, by); x.quadraticCurveTo(cx - sw / 2, by - rh * .5 - lift, cx, by - rh * .52 - lift); x.quadraticCurveTo(cx + sw / 2, by - rh * .5 - lift, cx + sw / 2, by); x.fill();
        if ((home || away) && hash(k + r) < .5) { x.fillStyle = home ? a : h; x.fillRect(cx - sw / 2, by - rh * .22 - lift * .5, sw, rh * .06); }  // jersey stripe
        x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(cx - 1, by - rh * .45 - lift, 2, rh * .45 + lift);
        // arms up when standing
        const sk = SK[Math.floor(hash(k * 7 + r * 11) * SK.length)];
        if (stand && hash(k * 11 + r) < .75) { x.strokeStyle = shirt; x.lineWidth = 4; x.lineCap = 'round'; const wv = hash(k + r * 9) * 4;
          x.beginPath(); x.moveTo(cx - sw * .38, by - rh * .45 - lift); x.lineTo(cx - sw * .55 - wv, by - rh * 1.05 - lift); x.moveTo(cx + sw * .38, by - rh * .45 - lift); x.lineTo(cx + sw * .55 + wv, by - rh * 1.05 - lift); x.stroke();
          x.fillStyle = sk; x.beginPath(); x.arc(cx - sw * .55 - wv, by - rh * 1.08 - lift, 2.4, 0, 7); x.arc(cx + sw * .55 + wv, by - rh * 1.08 - lift, 2.4, 0, 7); x.fill(); }
        // head, hair, a cap now and then
        x.fillStyle = sk; x.beginPath(); x.ellipse(cx, by - rh * .68 - lift, rh * .17, rh * .2, 0, 0, 7); x.fill();
        const hr = hash(k * 2 + r); if (hr < .22) { x.fillStyle = hash(k + r) < .5 ? h : a; x.beginPath(); x.arc(cx, by - rh * .74 - lift, rh * .18, Math.PI, 0); x.fill(); x.fillRect(cx - rh * .05, by - rh * .76 - lift, rh * .28, rh * .05); }
        else if (hr < .8) { x.fillStyle = HAIR[Math.floor(hash(k * 3 + r * 5) * HAIR.length)]; x.beginPath(); x.arc(cx, by - rh * .73 - lift, rh * .17, Math.PI * 1.05, Math.PI * 1.95); x.fill(); }
        x.fillStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.arc(cx - rh * .05, by - rh * .72 - lift, rh * .06, 0, 7); x.fill();
      } }
    T.t.needsUpdate = true; } };
  drawCrowd('#1d4ed8', '#dc2626');
  { const pa = rinkPath(o0, 10), pb = rinkPath(o1, 10), v = [], u = [], idx = []; pa.pts.forEach((p, i) => { const q = pb.pts[i]; v.push(p[0], y0, p[1], q[0], y1, q[1]); u.push(p[4] / 40, 0, p[4] / 40, 1); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals();
    const bowl = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: crowdT, roughness: .95, side: THREE.DoubleSide })); scene.add(bowl); A.bowl = bowl;
    // the front wall of the stands, behind the glass
    strip(rinkPath(o0, 10), 0, y0, 0, new THREE.MeshStandardMaterial({ color: '#111827', roughness: .9, side: THREE.DoubleSide })); }
  A.fanCols = (h, a) => drawCrowd(h, a);
  // upper walls, rafters and the dark roof
  { const w = strip(rinkPath(o1, 8), 0, y1 + 6, 0, new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: .9, side: THREE.DoubleSide }));
    const band = strip(rinkPath(o1 - .05, 8), y1 + 1.2, y1 + 2.4, 0, new THREE.MeshBasicMaterial({ map: (() => { const t = canvasTex(2048, 64, (x, w, h) => { x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, h); x.font = '900 34px system-ui'; x.textBaseline = 'middle'; x.textAlign = 'center'; for (let i = 0; i < 4; i++) { x.fillStyle = ['#38bdf8', '#f59e0b', '#a78bfa', '#34d399'][i % 4]; x.fillText(['RIVALS 27', 'ARCADE RIVALS ARENA', 'GO TEAM GO', 'MAKE SOME NOISE'][i % 4], i * 512 + 256, 34); } }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1); return t; })(), toneMapped: false, side: THREE.DoubleSide })); band.renderOrder = 1; }
  // light rigs over the ice (they glow, and they actually light it)
  const lampM = new THREE.MeshBasicMaterial({ color: '#fffbe8', toneMapped: false });
  for (let i = -3; i <= 3; i++) for (const z of [-7, 7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, .5), lampM); l.position.set(i * 7.5, 21, z); scene.add(l); }
  scene.add(new THREE.HemisphereLight('#e8eefc', '#1e293b', .45));
  const key = new THREE.DirectionalLight('#ffffff', 1.15); key.position.set(4, 30, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -32, right: 32, top: 16, bottom: -16, near: 5, far: 60 }); key.shadow.bias = -.0005; key.shadow.normalBias = .04; scene.add(key, key.target); A.key = key;
  for (const x of [-18, 0, 18]) { const s = new THREE.SpotLight('#ffffff', 40, 60, .9, .8, 1.6); s.position.set(x, 20, 0); s.target.position.set(x, 0, 0); scene.add(s, s.target); }

  // centre-hung scoreboard with four screens
  const jbC = document.createElement('canvas'); jbC.width = 512; jbC.height = 256; const jbT = new THREE.CanvasTexture(jbC); jbT.colorSpace = THREE.SRGBColorSpace;
  const jb = new THREE.Group(); jb.position.set(0, 15.5, 0); scene.add(jb);
  const scr = new THREE.MeshBasicMaterial({ map: jbT, toneMapped: false }), dark = new THREE.MeshStandardMaterial({ color: '#111827', roughness: .5, metalness: .6 });
  jb.add(new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.6, 4.2), dark));
  for (let i = 0; i < 4; i++) { const w = i % 2 ? 4 : 6, m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.3), scr); const a = i * Math.PI / 2; const d = i % 2 ? 3.12 : 2.12; m.position.set(Math.sin(a) * d, 0, Math.cos(a) * d); m.rotation.y = a; jb.add(m); }
  const ringL = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, .35, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false, side: THREE.DoubleSide })); ringL.position.y = -2.1; jb.add(ringL);
  A.jumbo = (a, b, sa, sb, per, clock, c1, c2) => { const x = jbC.getContext('2d'); x.fillStyle = '#020617'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = c1; x.fillRect(0, 0, 256, 60); x.fillStyle = c2; x.fillRect(256, 0, 256, 60); x.fillStyle = '#fff'; x.font = '900 40px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(a, 128, 32); x.fillText(b, 384, 32);
    x.font = '900 120px system-ui'; x.fillStyle = '#fde047'; x.fillText(sa, 128, 140); x.fillText(sb, 384, 140); x.font = '800 40px system-ui'; x.fillStyle = '#e2e8f0'; x.fillText(per + '  ' + clock, 256, 225); jbT.needsUpdate = true; };
  A.jumbo('HOME', 'AWAY', 0, 0, '1st', '20:00', '#1d4ed8', '#b91c1c');

  // the crowd jumps when there's a goal or a big hit
  { let cheer = 0; const mat = A.bowl.material; A.crowd = { cheer(s = 2) { cheer = Math.max(cheer, s); if (s >= 1.5 && mat.map !== upT.t) { mat.map = upT.t; mat.needsUpdate = true; } }, update(t, dt) { if (cheer > 0) { cheer -= dt; const tx = mat.map; tx.offset.y = cheer > 0 ? -Math.abs(Math.sin(t * 9)) * .01 * Math.min(1, cheer) : 0; if (cheer <= 0 && mat.map !== sitT.t) { tx.offset.y = 0; mat.map = sitT.t; mat.needsUpdate = true; } } } }; }
  return A;
}

/* ---------- players ---------- */
const numCanvas = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t }; };
/* a hockey player: soldier mocap body (tinted as base layer) + jersey, pants, gloves, skates, helmet and a stick that follows the hands */
export function makePlayer(G, goalie = false) {
  const C = person(G, { base: 'soldier', tint: '#334155', h: goalie ? 1.86 : 1.84 });
  // plain fabric instead of the soldier's camo print, so the uniform reads cleanly
  C.mats.forEach(m => { m.map = null; m.roughness = .8; m.metalness = 0; m.needsUpdate = true; });
  const jm = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: .82 }), tm = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .7 }), pm = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: .6 });
  const steelM = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: .9, roughness: .2 });
  const N = numCanvas(), nm = new THREE.MeshStandardMaterial({ map: N.t, transparent: true, roughness: .7, depthWrite: false });
  const add = (bone, geo, mat, p, r, s) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; if (s) m.scale.set(...s); attach(C, bone, m, p, r); return m; };
  // jersey: a shaped shell (shoulder pads under it), striped sleeves and socks (stripes are painted, so each part is one mesh), wide pants, gloves, skates
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 18);
  const tex = () => { const c = document.createElement('canvas'); c.width = 16; c.height = 64; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t, m: new THREE.MeshStandardMaterial({ map: t, roughness: .82 }) }; };
  const torT = tex(), slvT = tex(), sockT = tex();
  const torso = add('spine1', lathe([[.17, -.27], [.2, -.22], [.19, -.1], [.2, .04], [.22, .14], [.22, .2], [.17, .26], [.08, .28]]), torT.m, [0, .07, .005], [0, 0, 0], [1.24, 1, .95]);
  const back = add('spine1', new THREE.PlaneGeometry(.34, .21), nm, [0, .15, -.215], [0, Math.PI, 0]); back.castShadow = false;
  const small = (m) => { m.castShadow = false; return m; };
  for (const s of ['L', 'R']) {
    add('sh' + s, new THREE.SphereGeometry(.1, 12, 9), jm, [0, .04, 0], [0, 0, 0], [1, 1.1, 1]);            // shoulder pad cap
    add('sh' + s, new THREE.CylinderGeometry(.095, .082, .3, 12), jm, [0, .14, 0]);
    small(add('el' + s, new THREE.CylinderGeometry(.075, .062, .22, 12), slvT.m, [0, .09, 0]));               // forearm sleeve with stripes
    small(add('hand' + s, new THREE.BoxGeometry(.11, .15, .13), pm, [0, .07, 0]));                             // glove
    add('hip' + s, new THREE.CylinderGeometry(.13, .11, .3, 12), pm, [0, .12, 0], [0, 0, 0], [1.05, 1, 1.1]);  // pants
    small(add('kn' + s, new THREE.CylinderGeometry(.072, .06, .33, 12), sockT.m, [0, .17, 0]));                // socks with a stripe
    small(add('foot' + s, new THREE.BoxGeometry(.1, .13, .29), pm, [0, .02, .05]));                             // skate boot
    small(add('foot' + s, new THREE.BoxGeometry(.012, .05, .31), steelM, [0, -.08, .05])); }
  add('hips', new THREE.CylinderGeometry(.21, .2, .24, 16), pm, [0, -.02, 0], [0, 0, 0], [1.18, 1, .92]);
  // helmet with visor
  const hm = add('head', new THREE.SphereGeometry(.135, 18, 12, 0, Math.PI * 2, 0, Math.PI * .58), jm, [0, .11, -.005], [0, 0, 0], [1, 1.02, 1.12]);
  add('head', new THREE.SphereGeometry(.14, 14, 8, -Math.PI * .45, Math.PI * .9, Math.PI * .42, Math.PI * .16), new THREE.MeshPhysicalMaterial({ color: '#bfdbfe', transparent: true, opacity: .35, roughness: .05, metalness: .2 }), [0, .1, .01], [0, 0, 0], [1, 1, 1.15]);
  const P = { C, g: C.g, jm, tm, pm, N, back, goalie, torT, slvT, sockT };
  if (goalie) { // pads, blocker, glove, chest protector, mask
    const padM = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .6 });
    for (const s of ['L', 'R']) { add('kn' + s, new THREE.BoxGeometry(.27, .58, .17), padM, [0, .2, .06]); add('hip' + s, new THREE.BoxGeometry(.24, .3, .18), padM, [0, .2, .05]); }
    P.glove = add('handL', new THREE.CylinderGeometry(.16, .16, .08, 18), padM, [0, .1, 0], [0, 0, Math.PI / 2]);
    P.blocker = add('handR', new THREE.BoxGeometry(.05, .3, .2), padM, [.05, .08, 0]);
    add('spine1', new THREE.CylinderGeometry(.27, .25, .5, 16), jm, [0, .1, .01], [0, 0, 0], [1.2, 1, 1]);
    hm.scale.set(1.08, 1.1, 1.2); P.padM = padM;
  }
  // the stick lives in the world: from between the hands down to the blade on the ice
  const stM = new THREE.MeshStandardMaterial({ color: '#111827', roughness: .4, metalness: .2 }), tapeM = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .8 });
  const stick = new THREE.Group(); const shaft = new THREE.Mesh(new THREE.BoxGeometry(.03, 1, .022), stM); shaft.position.y = .5; stick.add(shaft);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(goalie ? .085 : .07, goalie ? .3 : .3, .018), tapeM); stick.add(blade); blade.castShadow = shaft.castShadow = true;
  G.scene.add(stick); P.stick = stick; P.shaft = shaft; P.blade = blade;
  return P;
}
/* team colours and the jersey number */
export function dressPlayer(P, col, trim, num, name) {
  P.jm.color.set(col); P.tm.color.set(trim);
  const paint = (T, bands) => { const x = T.c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 16, 64); x.fillStyle = trim; for (const [a, b] of bands) x.fillRect(0, 64 - b * 64, 16, (b - a) * 64); T.t.needsUpdate = true; };
  paint(P.torT, [[.08, .13], [.17, .22]]); paint(P.slvT, [[.3, .4], [.5, .58]]); paint(P.sockT, [[.55, .62], [.68, .75]]); P.C.mats.forEach(m => m.color && m.color.set(col));
  const x = P.N.c.getContext('2d'); x.clearRect(0, 0, 256, 128); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 22px system-ui'; x.fillStyle = trim; x.fillText((name || '').toUpperCase(), 128, 18);
  x.font = '900 92px system-ui'; x.lineWidth = 8; x.strokeStyle = col === trim ? '#111' : col; x.strokeText(String(num), 128, 80); x.fillStyle = trim; x.fillText(String(num), 128, 80); P.N.t.needsUpdate = true;
  if (P.padM) P.padM.color.set(trim === '#f8fafc' || trim === '#ffffff' ? col : trim);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _f = new THREE.Vector3(), _qi = new THREE.Quaternion();
/* put the stick between the hands (grip) and a blade point in world space (no new objects each frame) */
export function placeStick(P, bx, by, bz, ry) {
  P.C.b.handR.getWorldPosition(_a); P.C.b.handL.getWorldPosition(_b); _a.lerp(_b, .5);
  const dx = bx - _a.x, dy = by - _a.y, dz = bz - _a.z, len = Math.hypot(dx, dy, dz) || 1;
  P.stick.position.copy(_a); P.shaft.scale.y = len + .12; P.shaft.position.y = (len + .12) / 2 - .12;
  P.stick.quaternion.setFromUnitVectors(_up, _b.set(dx / len, dy / len, dz / len));
  // blade lies flat-ish along the player's facing
  P.blade.position.set(0, len, 0);
  _qi.copy(P.stick.quaternion).invert(); _f.set(Math.sin(ry), 0, Math.cos(ry)).applyQuaternion(_qi);
  P.blade.quaternion.setFromUnitVectors(_up, _f); P.blade.translateY(.13);
}

