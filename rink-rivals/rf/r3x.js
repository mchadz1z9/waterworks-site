/* Realistic renderer for the older Arcade Rivals 3D games (the ones built on r3lib.js + physique.js).
   attach(R3) keeps the game's code exactly as it is: the same calls (setStatic, frame, part, proj...) now draw with
   three.js (soft shadows, real lighting and reflections), and every person drawn by physique.js becomes a
   motion-captured 3D person posed from the same joints. If anything here fails, the old renderer keeps going. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadKit, makeActor, driveActor, AP } from './real.js';

/* game colours are sRGB; three.js lights in linear space, so convert (otherwise everything looks washed out) */
const lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
const rgb = h => { const c = rgb0(h); return [lin(Math.min(1, c[0])) * Math.max(1, c[0]), lin(Math.min(1, c[1])) * Math.max(1, c[1]), lin(Math.min(1, c[2])) * Math.max(1, c[2])]; };
const rgb0 = h => { if (typeof h !== 'string') return h; const n = parseInt(h.slice(1), 16); return h.length <= 4 ? [((n >> 8) & 15) / 15, ((n >> 4) & 15) / 15, (n & 15) / 15] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
/* the same unit shapes as r3lib (box -0.5..0.5, cylinder radius 1 height 1, sphere radius 1) */
function primBox() { const p = [], n = []; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const f of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const u = Math.abs(f[1]) > 0 ? [1, 0, 0] : [0, 1, 0], v = cross(f, u);
    const c = (a, b) => [f[0] * .5 + u[0] * a * .5 + v[0] * b * .5, f[1] * .5 + u[1] * a * .5 + v[1] * b * .5, f[2] * .5 + u[2] * a * .5 + v[2] * b * .5];
    for (const q of [c(-1, -1), c(1, -1), c(1, 1), c(-1, -1), c(1, 1), c(-1, 1)]) { p.push(...q); n.push(...f); } } return { p, n }; }
function primCyl(seg, rt) { rt = rt === undefined ? 1 : rt; const p = [], n = [];
  for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const A = [c0, -.5, s0], B = [c1, -.5, s1], C = [c1 * rt, .5, s1 * rt], D = [c0 * rt, .5, s0 * rt];
    for (const q of [A, B, C, A, C, D]) { p.push(...q); const r = Math.hypot(q[0], q[2]) || 1; n.push(q[0] / r, 0, q[2] / r); }
    for (const q of [[0, .5, 0], D, C]) { p.push(...q); n.push(0, 1, 0); } for (const q of [[0, -.5, 0], B, A]) { p.push(...q); n.push(0, -1, 0); } } return { p, n }; }
function primSphere(la, lo) { const p = [], n = [], P = (i, j) => { const t = i / la * Math.PI, f = j / lo * Math.PI * 2; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]; };
  for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...q); } } return { p, n }; }
/* collects shapes like r3lib's Geo, then becomes one three.js mesh with a colour per vertex */
class XGeo { constructor() { this.p = []; this.n = []; this.c = []; }
  add(pr, m, col) { const c = rgb(col), P = pr.p, Q = pr.n; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = Q[i], b = Q[i + 1], d = Q[i + 2];
      this.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      const nx = m[0] * a + m[4] * b + m[8] * d, ny = m[1] * a + m[5] * b + m[9] * d, nz = m[2] * a + m[6] * b + m[10] * d, l = Math.hypot(nx, ny, nz) || 1; this.n.push(nx / l, ny / l, nz / l); this.c.push(c[0], c[1], c[2]); } }
  quad(a, b, c, d, col) { const k = rgb(col), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...k); } }
  quadc(a, b, c, d, ca, cb, cc, cd, ph, flip) { const V = flip ? [b, cb, c, cc, d, cd, b, cb, d, cd, a, ca] : [a, ca, b, cb, c, cc, a, ca, c, cc, d, cd]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (let i = 0; i < 12; i += 2) { const q = V[i], k = rgb(V[i + 1]); this.p.push(q[0], q[1], q[2]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(k[0], k[1], k[2]); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; } }

export async function attach(R3, o = {}) {
  if (!R3 || !R3.ok || !R3.glc) throw new Error('no r3');
  const K = o.K || 100, old = R3.glc;
  /* our own canvas, laid exactly over the old one; the old one stays (see-through) so clicks still reach the game */
  const cv = document.createElement('canvas'); cv.className = old.className; cv.id = 'gl3x';
  const cs = getComputedStyle(old); Object.assign(cv.style, { position: cs.position === 'static' ? 'absolute' : cs.position, left: cs.left, top: cs.top, right: cs.right, bottom: cs.bottom, width: cs.width.endsWith('px') ? '100%' : cs.width, height: '100%', pointerEvents: 'none', display: 'block' });
  if (cs.position === 'absolute' || cs.position === 'fixed') { cv.style.inset = '0'; cv.style.width = '100%'; cv.style.height = '100%'; }
  old.after(cv);
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(1.6, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = o.exposure || 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = o.envI ?? .55;
  scene.fog = new THREE.Fog('#000', 40, 140);
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, .05, 300);
  const root = new THREE.Group(); root.scale.setScalar(1 / K); scene.add(root);   // the game's units (cm) -> metres
  const hemi = new THREE.HemisphereLight('#dbe7ff', '#3a3226', .75); scene.add(hemi);
  const sunL = new THREE.DirectionalLight('#fff3e0', 2.2); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -.0003; sunL.shadow.normalBias = .03;
  Object.assign(sunL.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: .5, far: 80 }); scene.add(sunL, sunL.target);
  const fill = new THREE.PointLight('#ffe6c4', 0, 30, 1.6); scene.add(fill);

  /* ---------- scenery ---------- */
  const worldM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .05 });
  let world = null;
  const P = { primBox, primCyl, primSphere, T: R3.T, S: R3.S, RX: R3.RX, RY: R3.RY, RZ: R3.RZ, mm: R3.mm, I: R3.I };
  function buildStatic(build, opt) { if (world) { root.remove(world); world.traverse(x => x.geometry && x.geometry.dispose()); } const g = new XGeo(), c = new XGeo();
    const gw = opt && opt.chunk ? { add: (...a) => g.add(...a), quad: (...a) => g.quad(...a), quadc: (...a) => g.quadc(...a), glob: g } : g;
    build(gw, c, P); world = new THREE.Group(); for (const x of [g, c]) if (x.p.length) { const m = new THREE.Mesh(x.geo(), worldM); m.castShadow = m.receiveShadow = true; world.add(m); } root.add(world); }
  let groundMesh = null;
  function buildGround(canvas, x0, z0, x1, z1) { if (groundMesh) { root.remove(groundMesh); groundMesh.material.map.dispose(); } const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); groundMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1 })); groundMesh.position.set((x0 + x1) / 2, .5, (z0 + z1) / 2); groundMesh.receiveShadow = true; root.add(groundMesh); }

  /* ---------- parts drawn each frame: one instanced mesh per shape ---------- */
  const shapeGeo = new Map(); // old handle -> geometry
  const toGeo = pr => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pr.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pr.n, 3)); return g; };
  shapeGeo.set(R3.UB, new THREE.BoxGeometry(1, 1, 1)); shapeGeo.set(R3.UC, new THREE.CylinderGeometry(1, 1, 1, 28)); shapeGeo.set(R3.US, new THREE.SphereGeometry(1, 24, 16));
  const pools = new Map(); const tmpM = new THREE.Matrix4(), tmpC = new THREE.Color();
  function pool(handle) { let p = pools.get(handle); if (p) return p; const geo = shapeGeo.get(handle); if (!geo) return null;
    const mat = handle.x3c ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1 }) : new THREE.MeshStandardMaterial({ roughness: .55, metalness: .12 });
    p = { mesh: null, n: 0, cap: 0, geo, mat }; pools.set(handle, p); return p; }
  function grow(p, need) { const cap = Math.max(64, need * 2); const m = new THREE.InstancedMesh(p.geo, p.mat, cap); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    if (p.mesh) { for (let i = 0; i < p.n; i++) { p.mesh.getMatrixAt(i, tmpM); m.setMatrixAt(i, tmpM); p.mesh.getColorAt(i, tmpC); m.setColorAt(i, tmpC); } root.remove(p.mesh); p.mesh.dispose(); } p.mesh = m; p.cap = cap; root.add(m); }
  function part(handle, m, col) { const p = pool(handle); if (!p) return; if (p.n >= p.cap) grow(p, p.n + 1); tmpM.fromArray(m); p.mesh.setMatrixAt(p.n, tmpM); const c = rgb(col || '#ffffff'); tmpC.setRGB(c[0], c[1], c[2]); p.mesh.setColorAt(p.n, tmpC); p.n++; }
  function mkMesh(fn) { const g = new XGeo(); fn(g, { primBox, primCyl, primSphere }); const h = { x3: true, x3c: true }; shapeGeo.set(h, g.geo()); return h; }

  /* ---------- people: physique.js bodies become motion-captured people ---------- */
  const kit = await loadKit(() => { }, { street: false, hdr: false });
  const actors = [], v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qG = new THREE.Quaternion(), mB = new THREE.Matrix4();
  let used = 0, standPel = null, on = false; try { standPel = window.RRPHY(R3, K).pose('stand', 0, 0, .17).pelvis[1]; } catch (e) { }
  const BASES = ['soldier', 'michelle', 'soldier', 'soldier', 'michelle'];
  function actor(i, lk) { const want = lk.olympia || lk.me ? 'soldier' : (lk.base || BASES[i % BASES.length]); let A = actors[i];
    if (A && A.base !== want) { scene.remove(A.C.g); A = null; }
    if (!A) { const C = makeActor(scene, kit, { base: want, height: want === 'michelle' ? 1.68 : 1.8 }); C.g.updateMatrixWorld(true); driveActor(C, { clip: 'idle', t: 0, ct: 0, pose: 'none' });
      C.g.updateMatrixWorld(true); const hipY = C.b.hips.getWorldPosition(v1).y; A = actors[i] = { C, base: want, hipY, buff: 1 }; }
    return A; }
  const W3 = (f, p) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); return v1.set(f.x + p[0] * c + p[2] * s, p[1] + (f.y || 0), f.z - p[0] * s + p[2] * c); };
  const D3 = (f, p, out) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); return out.set(p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c); };
  const LIMBS = [['armL', 'sho1', 'elb1'], ['foreL', 'elb1', 'hand1'], ['armR', 'sho-1', 'elb-1'], ['foreR', 'elb-1', 'hand-1'], ['thighL', 'hip1', 'knee1'], ['shinL', 'knee1', 'ank1'], ['thighR', 'hip-1', 'knee-1'], ['shinR', 'knee-1', 'ank-1']];
  const SIDE = { armL: 1, foreL: 1, thighL: 1, shinL: 1, armR: -1, foreR: -1, thighR: -1, shinR: -1 };
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), qi = new THREE.Quaternion();
  const body = (J, f, lk) => { if (!on) return false; if (!J || !J.pelvis || !J.chest) return false; const A = actor(used, lk), C = A.C; used++; C.g.visible = true;
    /* body frame: up along the spine, facing J.F, so bending, lying on a bench or hanging all come out right */
    const pel = W3(f, J.pelvis).clone(), ch = W3(f, J.chest).clone(); ay.subVectors(ch, pel).normalize(); D3(f, J.F || [0, 0, 1], az); az.addScaledVector(ay, -az.dot(ay)); if (az.lengthSq() < 1e-6) az.set(0, 0, 1); az.normalize(); ax.crossVectors(ay, az).normalize();
    mB.makeBasis(ax, ay, az); qG.setFromRotationMatrix(mB); C.g.quaternion.copy(qG);
    /* the mocap hips go where the drawn pelvis was (the body is scaled so standing heights match) */
    const sc = (standPel || .98) / A.hipY; C.g.scale.setScalar(sc);
    C.g.position.copy(pel).addScaledVector(ay, -A.hipY * sc);
    C.g.updateMatrixWorld(true); qi.copy(qG).invert();
    const pose = {}; for (const [k, j0, j1] of LIMBS) { if (!J[j0] || !J[j1]) continue; a.copy(W3(f, J[j0])); b.copy(W3(f, J[j1])); d.subVectors(b, a); if (d.lengthSq() < 1e-8) continue; d.normalize().applyQuaternion(qi); pose[k] = [d.x * SIDE[k], d.y, d.z]; }
    const key = '__b' + (used - 1); AP[key] = pose;
    const moving = lk.clip || null; driveActor(C, { clip: moving || 'idle', t: performance.now() / 1000, ct: 0, pose: key, pw: 1 });
    /* bigger muscles for stronger players: thicker arms, chest and legs */
    const buff = Math.min(1.5, (lk.buff || 1) * (lk.olympia ? 1.25 : 1) * (1 + (lk.flex || 0) * .06)); if (Math.abs(buff - A.buff) > .01) { A.buff = buff; const t = 1 + (buff - 1) * .3;
      for (const bn of ['shL', 'shR', 'elL', 'elR']) if (C.b[bn]) C.b[bn].scale.set(t, 1, t); if (C.b.chest) C.b.chest.scale.set(1 + (buff - 1) * .2, 1, 1 + (buff - 1) * .18); for (const bn of ['hipL', 'hipR']) if (C.b[bn]) C.b[bn].scale.set(1 + (buff - 1) * .18, 1, 1 + (buff - 1) * .18); }
    return true; };

  /* ---------- frame ---------- */
  let slow = 0, lastT = performance.now(), VP = null;
  function fit() { const w = old.clientWidth || cv.clientWidth, h = old.clientHeight || cv.clientHeight; if (!w || !h) return; if (cv._w !== w || cv._h !== h) { cv._w = w; cv._h = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }
  const sky = new THREE.Color();
  function frame(c, draw, dt) { fit(); used = 0; for (const p of pools.values()) p.n = 0;
    const s = c.sky || [.04, .06, .12]; sky.setRGB(lin(s[0]), lin(s[1]), lin(s[2])); scene.background = sky; scene.fog.color.copy(sky);
    const fn = c.fog ? c.fog[0] / K : 30, ff = c.fog ? (c.fog[0] + c.fog[1]) / K : 120; scene.fog.near = Math.max(8, fn); scene.fog.far = Math.max(scene.fog.near + 20, ff * 1.4);
    cam.fov = c.fov || 50; cam.near = Math.max(.05, (c.near || 6) / K); cam.far = Math.max(60, (c.far || 14000) / K); cam.position.set(c.eye[0] / K, c.eye[1] / K, c.eye[2] / K); cam.lookAt(c.center[0] / K, c.center[1] / K, c.center[2] / K); cam.updateProjectionMatrix();
    const L = c.light || [.35, .85, .4], ll = Math.hypot(...L) || 1, cx = c.center[0] / K, cz = c.center[2] / K; sunL.position.set(cx + L[0] / ll * 25, L[1] / ll * 25, cz + L[2] / ll * 25); sunL.target.position.set(cx, 0, cz); sunL.target.updateMatrixWorld();
    hemi.color.setRGB(.75 + s[0] * .4, .78 + s[1] * .4, .85 + s[2] * .3); fill.position.set(cam.position.x, cam.position.y + 1, cam.position.z); fill.intensity = o.fill ?? 8;
    try { draw && draw(); } catch (e) { console.error(e); }
    for (const p of pools.values()) if (p.mesh) { p.mesh.count = p.n; p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; }
    for (let i = used; i < actors.length; i++) if (actors[i]) actors[i].C.g.visible = false;
    R.render(scene, cam); cam.updateMatrixWorld(); VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const now = performance.now(), ft = now - lastT; lastT = now; if (ft > 34 && ft < 300) { if (++slow > 90 && R.getPixelRatio() > .8) { R.setPixelRatio(R.getPixelRatio() - .2); cv._w = 0; slow = 0; } } else slow = Math.max(0, slow - 1); }
  const pv = new THREE.Vector4();
  function proj(x, y, z) { if (!VP) return null; pv.set(x / K, y / K, z / K, 1).applyMatrix4(VP); if (pv.w <= .01) return null; return [pv.x / pv.w * .5 + .5, 1 - (pv.y / pv.w * .5 + .5), pv.w * K]; }
  const ray = new THREE.Raycaster(), gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2();
  function unproject(u, v) { nd.set(u * 2 - 1, 1 - v * 2); ray.setFromCamera(nd, cam); if (!ray.ray.intersectPlane(gp, hit)) return null; return [hit.x * K, hit.z * K]; }

  /* ---------- switch over ---------- */
  const ls = R3.lastStatic && R3.lastStatic(); if (ls) buildStatic(ls[0], ls[1]); const lg = R3.lastGround && R3.lastGround(); if (lg) buildGround(...lg);
  const keep = { frame: R3.frame, part: R3.part, setStatic: R3.setStatic, setGround: R3.setGround, proj: R3.proj, unproject: R3.unproject, shadow: R3.shadow, mkMesh: R3.mkMesh };
  Object.assign(R3, { frame, part, partE: part, setStatic(b, op) { buildStatic(b, op); return keep.setStatic(b, op); }, setGround(...a) { buildGround(...a); return keep.setGround(...a); }, proj, unproject, shadow() { }, mkMesh, three: true });
  old.style.opacity = '0'; window.RRBODY = body; on = true;
  return { ok: true, off() { on = false; Object.assign(R3, keep); delete R3.partE; delete R3.three; old.style.opacity = ''; cv.remove(); window.RRBODY = null; } };
}
