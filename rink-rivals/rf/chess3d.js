/* Realistic 3D board for Chess & Checkers (chess.html). The game rules, AI and menus stay in chess.html;
   each frame it hands this file a list of pieces and highlights to show, and asks it which square a tap hit.
   One board square = one unit. World: x = 3.5 - file, z = rank - 3.5 (same as the older 3D view). */
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export async function init(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .86; R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#120d0a'); scene.fog = new THREE.Fog('#120d0a', 22, 46);
  const cam = new THREE.PerspectiveCamera(44, 1120 / 620, .1, 120);
  const hdr = await new Promise((ok, no) => new RGBELoader().load('rf/a/night_half.hdr', ok, undefined, no));
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
  scene.environmentIntensity = .45;

  /* ---------- light: a warm lamp over the table ---------- */
  scene.add(new THREE.HemisphereLight('#ffe9cf', '#2a1a10', .45));
  const lamp = new THREE.SpotLight('#ffe2b8', 85, 40, .75, .7, 1.6); lamp.position.set(2.5, 14, 3.5); lamp.target.position.set(0, 0, 0); lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0002; lamp.shadow.normalBias = .02; lamp.shadow.camera.near = 4; lamp.shadow.camera.far = 30; scene.add(lamp, lamp.target);
  const fill = new THREE.DirectionalLight('#b9c8ff', .45); fill.position.set(-8, 6, -6); scene.add(fill);

  /* ---------- table, board frame and squares ---------- */
  const woodCanvas = (base, dark, rep, seed) => canvasTex(1024, 1024, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const y = hash(i + seed) * h; x.strokeStyle = `rgba(${dark},${.05 + hash(i * 3 + seed) * .12})`; x.lineWidth = 1 + hash(i * 7 + seed) * 3; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + (hash(i + 2) - .5) * 30, w * .7, y + (hash(i + 5) - .5) * 30, w, y + (hash(i + 9) - .5) * 14); x.stroke(); }
    for (let i = 0; i < 18; i++) { const cx = hash(i * 11 + seed) * w, cy = hash(i * 13 + seed) * h; x.strokeStyle = `rgba(${dark},.12)`; for (let k = 1; k < 5; k++) { x.beginPath(); x.ellipse(cx, cy, k * 9, k * 3, 0, 0, 7); x.stroke(); } } });
  const tableT = woodCanvas('#4a2f1f', '20,10,5', 1, 3); tableT.wrapS = tableT.wrapT = THREE.RepeatWrapping; tableT.repeat.set(3, 3);
  const table = new THREE.Mesh(new THREE.BoxGeometry(34, .6, 26), new THREE.MeshStandardMaterial({ map: tableT, roughness: .45, metalness: 0 }));
  table.position.y = -.42; table.receiveShadow = true; scene.add(table);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: '#1a120d', roughness: .9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -8; scene.add(floor);
  const frameM = new THREE.MeshPhysicalMaterial({ map: woodCanvas('#4a2f1d', '15,8,4', 1, 7), roughness: .35, clearcoat: .6, clearcoatRoughness: .3 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.5, .22, 9.5), frameM); frame.position.y = -.12; frame.castShadow = frame.receiveShadow = true; scene.add(frame);
  const topM = new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: .7, clearcoatRoughness: .2 });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 9.3), topM); top.rotation.x = -Math.PI / 2; top.position.y = .0; top.receiveShadow = true; scene.add(top);
  let themeKey = '';
  function paintBoard(T, idx) { const key = idx + T.l + T.d; if (key === themeKey) return; themeKey = key; if (topM.map) topM.map.dispose();
    const ext = 4.65, N = 2048, px = v => (v + ext) / (2 * ext) * N, sq = N / (2 * ext);
    topM.map = canvasTex(N, N, (x) => { x.fillStyle = T.frame; x.fillRect(0, 0, N, N);
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const dark = (r + f) % 2 === 0, X = 3.5 - f, Z = r - 3.5; x.fillStyle = dark ? T.d : T.l; x.fillRect(px(X - .5), px(Z - .5), sq + 1, sq + 1);
        if (idx === 2) { for (let k = 0; k < 5; k++) { x.strokeStyle = `rgba(${dark ? '255,255,255' : '90,90,100'},${.06 + hash(r * 8 + f + k) * .1})`; x.lineWidth = 1 + hash(k + f) * 2; x.beginPath(); const yy = px(Z - .5) + hash(k * 3 + r) * sq; x.moveTo(px(X - .5), yy); x.bezierCurveTo(px(X - .2), yy + 30, px(X + .2), yy - 30, px(X + .5), yy + (hash(k) - .5) * 40); x.stroke(); } }
        else if (idx === 0) { for (let k = 0; k < 9; k++) { x.strokeStyle = `rgba(${dark ? '40,20,10' : '120,80,40'},${.06 + hash(r * 9 + f * 3 + k) * .1})`; x.lineWidth = 1; x.beginPath(); const yy = px(Z - .5) + hash(k * 5 + f) * sq; x.moveTo(px(X - .5), yy); x.lineTo(px(X + .5), yy + (hash(k + r) - .5) * 8); x.stroke(); } } }
      x.strokeStyle = 'rgba(255,240,210,.35)'; x.lineWidth = 4; x.strokeRect(px(-4), px(-4), sq * 8, sq * 8);
      x.fillStyle = '#e9d8b4'; x.font = `700 ${sq * .22}px Georgia,serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const lab = (s, X, Z) => { x.save(); x.translate(px(X), px(Z)); x.rotate(Math.PI); x.fillText(s, 0, 0); x.restore(); };
      for (let i = 0; i < 8; i++) { lab('abcdefgh'[i], 3.5 - i, -4.33); lab('abcdefgh'[i], 3.5 - i, 4.33); lab(String(i + 1), 4.33, i - 3.5); lab(String(i + 1), -4.33, i - 3.5); } });
    topM.needsUpdate = true; frameM.color.set('#ffffff'); }

  /* a chess clock and a cup on the table, for the feel of a real game */
  { const dark = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: .4 }), face = new THREE.MeshStandardMaterial({ color: '#f5f0e6', roughness: .3 }), red = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: .3, metalness: .3 });
    const clock = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, .62, 2.4), dark); body.position.y = .31; clock.add(body);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .04, 32), face); f.rotation.z = Math.PI / 2; f.position.set(.56, .34, s * .58); clock.add(f); const b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .16, 16), red); b.position.set(0, .7, s * .58); clock.add(b); }
    clock.position.set(7.4, -.12, -1.5); clock.scale.setScalar(.85); clock.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(clock);
    const cup = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.3, 0], [.34, .05], [.37, .7], [.33, .7], [.3, .08], [0, .08]].map(p => new THREE.Vector2(p[0], p[1])), 32), new THREE.MeshPhysicalMaterial({ color: '#7c2d12', roughness: .2, clearcoat: 1 }));
    cup.position.set(-7.2, -.12, 3.2); cup.castShadow = true; scene.add(cup); }

  /* ---------- pieces: turned on a lathe like a real Staunton set ---------- */
  const V = (r, y) => new THREE.Vector2(r, y);
  function arc(pts, cx, cy, r, a0, a1, n = 10) { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(V(Math.max(0, cx + Math.cos(a) * r), cy + Math.sin(a) * r)); } }
  const base = (h = 0) => [V(0, 0), V(.33, 0), V(.34, .03), V(.33, .07), V(.29, .09), V(.3, .12), V(.25, .15)].map(p => V(p.x, p.y + h));
  const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts, seg);
  function pawnG() { const p = base(); p.push(V(.19, .18), V(.13, .26), V(.105, .36), V(.17, .39), V(.17, .41), V(.1, .44)); arc(p, 0, .53, .125, -Math.PI / 2 + .6, Math.PI / 2, 12); return lathe(p); }
  function rookG() { const p = base(); p.push(V(.24, .19), V(.2, .26), V(.19, .52), V(.25, .55), V(.26, .6), V(.26, .72), V(.2, .72), V(.2, .66), V(0, .66)); const g = [lathe(p)];
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, b = new THREE.BoxGeometry(.11, .09, .07); b.translate(0, .765, .225); b.rotateY(a); g.push(b); }
    return mergeGeometries(g.map(x => x.index ? x.toNonIndexed() : x)); }
  function bishopG() { const p = base(); p.push(V(.2, .18), V(.14, .27), V(.1, .5), V(.18, .54), V(.18, .57), V(.11, .6)); arc(p, 0, .76, .15, -Math.PI / 2 + .5, Math.PI / 2 - .25, 12); p.push(V(.03, .93)); arc(p, 0, .97, .05, -Math.PI / 2, Math.PI / 2, 6);
    return lathe(p); }
  function queenG() { const p = base(); p.push(V(.22, .18), V(.15, .3), V(.11, .62), V(.2, .66), V(.2, .69), V(.12, .72), V(.15, .8), V(.21, .9), V(.17, .92), V(.08, .95)); arc(p, 0, 1.0, .07, -Math.PI / 2, Math.PI / 2, 8);
    const g = [lathe(p)]; for (let k = 0; k < 9; k++) { const s = new THREE.SphereGeometry(.035, 10, 8); s.translate(Math.cos(k / 9 * Math.PI * 2) * .2, .92, Math.sin(k / 9 * Math.PI * 2) * .2); g.push(s); }
    return mergeGeometries(g.map(x => x.index ? x.toNonIndexed() : x)); }
  function kingG() { const p = base(); p.push(V(.23, .18), V(.16, .3), V(.12, .7), V(.21, .74), V(.21, .77), V(.13, .8), V(.17, .9), V(.2, .98), V(.08, 1.02), V(.06, 1.05), V(0, 1.05)); const g = [lathe(p)];
    const c1 = new THREE.BoxGeometry(.06, .24, .06); c1.translate(0, 1.16, 0); const c2 = new THREE.BoxGeometry(.18, .06, .06); c2.translate(0, 1.18, 0); g.push(c1, c2);
    return mergeGeometries(g.map(x => x.index ? x.toNonIndexed() : x)); }
  function knightG() { const p = base(); p.push(V(.24, .19), V(.25, .23), V(.2, .26), V(0, .26)); const g = [lathe(p)];
    /* the horse's head: a side outline, extruded and bevelled (nose points to +z) */
    const s = new THREE.Shape(); const pts = [[-.16, 0], [.2, 0], [.18, .12], [.1, .22], [.12, .3], [.27, .33], [.32, .4], [.28, .47], [.16, .52], [.06, .6], [0, .66], [-.03, .6], [-.1, .56], [-.17, .44], [-.2, .28], [-.2, .12]];
    s.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) s.lineTo(q[0], q[1]); s.closePath();
    const hd = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 3, curveSegments: 4 }); hd.translate(0, 0, -.06); hd.rotateY(-Math.PI / 2); hd.translate(0, .24, 0);
    const ear = new THREE.ConeGeometry(.04, .12, 6); ear.translate(0, .9, -.02); g.push(hd, ear);
    return mergeGeometries(g.map(x => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') y.deleteAttribute(k); if (!y.attributes.uv) y.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(y.attributes.position.count * 2), 2)); return y; })); }
  function checkerG(king) { const p = [V(0, 0), V(.38, 0), V(.41, .02), V(.41, .1), V(.38, .12), V(.33, .12), V(.32, .11), V(.26, .11), V(.25, .12), V(0, .12)]; let g = lathe(p, 48);
    if (king) { const g2 = lathe(p, 48); g2.translate(0, .125, 0); g = mergeGeometries([g.toNonIndexed(), g2.toNonIndexed()]); } return g; }
  const fixUV = g => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.computeVertexNormals(); return g; };
  const GEO = { 1: pawnG(), 2: knightG(), 3: bishopG(), 4: rookG(), 5: queenG(), 6: kingG(), c1: checkerG(false), c2: checkerG(true) };
  for (const k in GEO) { if (k !== '2') { GEO[k] = GEO[k].index ? GEO[k].toNonIndexed() : GEO[k]; } fixUV(GEO[k]); }
  const grainT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { x.strokeStyle = `rgba(0,0,0,${hash(i) * .25})`; x.beginPath(); const y = hash(i + 4) * h; x.moveTo(0, y); x.lineTo(w, y + (hash(i + 8) - .5) * 20); x.stroke(); } }, false);
  const MAT = { w: new THREE.MeshPhysicalMaterial({ color: '#e3d3b0', roughness: .36, clearcoat: .8, clearcoatRoughness: .2, sheen: .3, sheenColor: '#fff6e0' }),
    b: new THREE.MeshPhysicalMaterial({ color: '#2a1d16', roughness: .3, clearcoat: 1, clearcoatRoughness: .15, roughnessMap: grainT }),
    red: new THREE.MeshPhysicalMaterial({ color: '#b3171b', roughness: .28, clearcoat: 1, clearcoatRoughness: .15 }), cream: new THREE.MeshPhysicalMaterial({ color: '#f1ead9', roughness: .3, clearcoat: .9, clearcoatRoughness: .2 }) };
  const goldM = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: .25 });
  const crown = new THREE.TorusGeometry(.2, .025, 8, 32); crown.rotateX(Math.PI / 2);
  /* one instanced mesh per piece type and color */
  const INST = {}, MAXN = 26, dummy = new THREE.Object3D();
  function inst(key, geo, mat) { const m = new THREE.InstancedMesh(geo, mat, MAXN); m.castShadow = true; m.receiveShadow = true; m.count = 0; m.frustumCulled = false; scene.add(m); INST[key] = m; return m; }
  for (const t of [1, 2, 3, 4, 5, 6]) { inst('w' + t, GEO[t], MAT.w); inst('b' + t, GEO[t], MAT.b); }
  inst('r1', GEO.c1, MAT.red); inst('r2', GEO.c2, MAT.red); inst('c1', GEO.c1, MAT.cream); inst('c2', GEO.c2, MAT.cream); inst('gold', crown, goldM);

  /* ---------- highlights ---------- */
  const padG = new THREE.PlaneGeometry(.96, .96); padG.rotateX(-Math.PI / 2);
  const pads = []; function pad(i) { if (!pads[i]) { const m = new THREE.Mesh(padG, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 2; scene.add(m); pads[i] = m; } return pads[i]; }
  const dotG = new THREE.CircleGeometry(.13, 24); dotG.rotateX(-Math.PI / 2); const ringG = new THREE.RingGeometry(.36, .45, 36); ringG.rotateX(-Math.PI / 2);
  const dotM = new THREE.MeshBasicMaterial({ color: '#111827', transparent: true, opacity: .45, depthWrite: false }), ringM = new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: .75, depthWrite: false });
  const dots = []; function dot(i, cap) { if (!dots[i]) { dots[i] = new THREE.Mesh(dotG, dotM); dots[i].renderOrder = 3; scene.add(dots[i]); } const m = dots[i]; m.geometry = cap ? ringG : dotG; m.material = cap ? ringM : dotM; return m; }
  const hov = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9 })); hov.renderOrder = 4; scene.add(hov);

  /* ---------- size and picking ---------- */
  function fit() { const w = canvas.clientWidth || 1120, h = canvas.clientHeight || 620; if (canvas.width !== Math.round(w * R.getPixelRatio()) || canvas.height !== Math.round(h * R.getPixelRatio())) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  let slow = 0, lastT = performance.now();
  const api = { ok: true,
    /* u, v: 0..1 across the stage, from the top left */
    pick(u, v) { ndc.set(u * 2 - 1, -(v * 2 - 1)); ray.setFromCamera(ndc, cam); if (!ray.ray.intersectPlane(plane, hit)) return -1; const f = Math.floor(4 - hit.x), rk = Math.floor(hit.z + 4); if (f < 0 || f > 7 || rk < 0 || rk > 7) return -1; return rk * 8 + f; },
    /* st = { theme, themeIdx, chess, pieces:[{p,x,z,lift,face}], pads:[{x,z,col}], dots:[{x,z,cap}], hover:{x,z}|null, eye:[x,y,z], center:[x,y,z], fov } */
    render(st) { fit(); paintBoard(st.theme, st.themeIdx); const tbl = st.theme.table; scene.background.set(tbl).multiplyScalar(.55); scene.fog.color.copy(scene.background);
      for (const k in INST) INST[k].count = 0;
      for (const q of st.pieces) { let key, gold = false; if (st.chess) key = (q.p & 8 ? 'b' : 'w') + (q.p & 7); else { key = (q.p <= 2 ? 'r' : 'c') + (q.p === 2 || q.p === 4 ? 2 : 1); gold = q.p === 2 || q.p === 4; }
        const m = INST[key]; if (!m || m.count >= MAXN) continue; dummy.position.set(q.x, (q.lift || 0), q.z); dummy.rotation.set(0, (q.face || 0) + (st.chess && (q.p & 7) === 2 ? Math.PI / 2 : 0), 0); dummy.scale.setScalar(q.s || 1); dummy.updateMatrix(); m.setMatrixAt(m.count++, dummy.matrix);
        if (gold && INST.gold.count < MAXN) { dummy.position.y = (q.lift || 0) + .252; dummy.updateMatrix(); INST.gold.setMatrixAt(INST.gold.count++, dummy.matrix); } }
      for (const k in INST) INST[k].instanceMatrix.needsUpdate = true;
      pads.forEach(m => m.visible = false); (st.pads || []).forEach((q, i) => { const m = pad(i); m.visible = true; m.position.set(q.x, .006 + i * .0004, q.z); m.material.color.setRGB(q.col[0], q.col[1], q.col[2]); m.material.opacity = q.a || .55; });
      dots.forEach(m => m.visible = false); (st.dots || []).forEach((q, i) => { const m = dot(i, q.cap); m.visible = true; m.position.set(q.x, .012, q.z); });
      hov.visible = !!st.hover; if (st.hover) hov.position.set(st.hover.x, .014, st.hover.z);
      cam.fov = st.fov || 44; cam.position.set(st.eye[0], st.eye[1], st.eye[2]); cam.lookAt(st.center[0], st.center[1], st.center[2]); cam.updateProjectionMatrix();
      R.render(scene, cam);
      /* a slow device gets fewer pixels */
      const now = performance.now(), dt = now - lastT; lastT = now; if (dt > 34 && dt < 300) { if (++slow > 90 && R.getPixelRatio() > .8) { R.setPixelRatio(R.getPixelRatio() - .25); slow = 0; } } else slow = Math.max(0, slow - 1); } };
  return api;
}
