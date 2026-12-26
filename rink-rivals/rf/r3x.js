/* Realistic renderer for the older Arcade Rivals 3D games (the ones built on r3lib.js + physique.js).
   attach(R3) keeps the game's code exactly as it is: the same calls (setStatic, frame, part, proj...) now draw with
   three.js (soft shadows, real lighting and reflections), and every person drawn by physique.js becomes a
   motion-captured 3D person posed from the same joints. If anything here fails, the old renderer keeps going. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadKit, makeActor, driveActor, AP } from './real.js';

/* surface grain: a soft world-space noise so flat-coloured walls, grass and floors get some texture instead of looking like plastic */
function grain(m, sc, amt) { m.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGW; float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = vGW * ${sc.toFixed(3)}; float n = gn(q) * .55 + gn(q * 3.7) * .3 + gn(q * 13.) * .15; diffuseColor.rgb *= 1. + (n - .5) * ${amt.toFixed(3)}; float lu = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)); diffuseColor.rgb = max(mix(vec3(lu), diffuseColor.rgb, 1.22), 0.); }`); };
  m.customProgramCacheKey = () => 'grain' + sc + amt; return m; }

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
class XGeo {
  dropBad() { const P = [], Q = [], C = [], H = [], ph = this.ph, hasPh = ph.length * 3 === this.p.length; for (let t = 0; t + 9 <= this.p.length; t += 9) { let ok = true; for (let i = t; i < t + 9; i++) if (!Number.isFinite(this.p[i])) { ok = false; break; } if (!ok) continue;
      for (let i = t; i < t + 9; i++) { P.push(this.p[i]); Q.push(Number.isFinite(this.n[i]) ? this.n[i] : 0); C.push(this.c[i]); } if (hasPh) H.push(ph[t / 3], ph[t / 3 + 1], ph[t / 3 + 2]); }
    this.p = P; this.n = Q; this.c = C; if (hasPh) this.ph = H; }
  constructor(lit = true) { this.p = []; this.n = []; this.c = []; this.ph = []; this.lit = lit; if (lit) this.E = new XGeo(false); }
  /* ph < -0.5 marked unlit, glowing pieces in r3lib (lamps, screens, neon): they go in a separate unlit mesh */
  add(pr, m, col, ph) { if (this.lit && ph < -.5) return this.E.add(pr, m, col); const c = this.lit ? rgb0(col).map(v => Math.min(1, v)) : rgb0(col), P = pr.p, Q = pr.n; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = Q[i], b = Q[i + 1], d = Q[i + 2];
      this.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      const nx = m[0] * a + m[4] * b + m[8] * d, ny = m[1] * a + m[5] * b + m[9] * d, nz = m[2] * a + m[6] * b + m[10] * d, l = Math.hypot(nx, ny, nz) || 1; this.n.push(nx / l, ny / l, nz / l); this.c.push(c[0], c[1], c[2]); this.ph.push(0); } }
  quad(a, b, c, d, col, ph) { if (this.lit && ph < -.5) return this.E.quad(a, b, c, d, col); const k = rgb0(col), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(k[0], k[1], k[2]); this.ph.push(0); } }
  quadc(a, b, c, d, ca, cb, cc, cd, ph, flip) { const V = flip ? [b, cb, c, cc, d, cd, b, cb, d, cd, a, ca] : [a, ca, b, cb, c, cc, a, ca, c, cc, d, cd]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (let i = 0; i < 12; i += 2) { const q = V[i], k = rgb0(V[i + 1]); this.p.push(q[0], q[1], q[2]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(k[0], k[1], k[2]); this.ph.push(0); } }
  smooth(from, blend) { const P = this.p, N = this.n, C = this.c, m = new Map(), key = i => P[i].toFixed(2) + ',' + P[i + 1].toFixed(2) + ',' + P[i + 2].toFixed(2);
    for (let i = from; i < P.length; i += 3) { const k = key(i); let a = m.get(k); if (!a) { a = [0, 0, 0, 0, 0, 0, 0]; m.set(k, a); } a[0] += N[i]; a[1] += N[i + 1]; a[2] += N[i + 2]; a[3] += C[i]; a[4] += C[i + 1]; a[5] += C[i + 2]; a[6]++; }
    for (let i = from; i < P.length; i += 3) { const a = m.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; N[i] = a[0] / l; N[i + 1] = a[1] / l; N[i + 2] = a[2] / l; if (blend) { C[i] = a[3] / a[6]; C[i + 1] = a[4] / a[6]; C[i + 2] = a[5] / a[6]; } } }
  /* colours are collected as the games write them (some push straight into .c) and turned into light values here, once.
     Triangles a game pushed itself with ph < -0.5 (its own sky, lamps) are unlit: flat(true) returns those, flat(false) the rest */
  geo(flat) { if (!this._ok) { for (let i = 0; i < this.p.length; i++) if (!Number.isFinite(this.p[i])) { this.dropBad(); break; } this._ok = true; }
    const p = this.p, n = this.n, c = this.c, ph = this.ph, T = p.length / 9 | 0, split = this.lit && ph.length * 3 === p.length;
    // which triangles go in this mesh (lit ones, or the unlit ones a game marked with ph < -0.5)
    let sel = null, keep = T; if (split || flat) { sel = new Uint8Array(T); keep = 0; for (let t = 0; t < T; t++) if (!!(split && ph[t * 3] < -.5) === !!flat) { sel[t] = 1; keep++; } }
    if (!keep) return null;
    // one pass straight into typed arrays: copy, turn round triangles wound against their normals (the old renderer drew both sides), and convert colours once per distinct colour
    const P = new Float32Array(keep * 9), N = new Float32Array(keep * 9), L = new Float32Array(keep * 9), cache = new Map(); let o = 0;
    for (let t = 0; t < T; t++) { if (sel && !sel[t]) continue; const i = t * 9;
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const flip = (uy * vz - uz * vy) * n[i] + (uz * vx - ux * vz) * n[i + 1] + (ux * vy - uy * vx) * n[i + 2] < 0;
      for (let v = 0; v < 3; v++) { const s = i + (flip ? (v === 0 ? 0 : v === 1 ? 6 : 3) : v * 3);
        P[o] = p[s]; P[o + 1] = p[s + 1]; P[o + 2] = p[s + 2]; N[o] = n[s]; N[o + 1] = n[s + 1]; N[o + 2] = n[s + 2];
        const r = c[s], g = c[s + 1], b = c[s + 2], key = Math.round(r * 4095) * 16777216 + Math.round(g * 4095) * 4096 + Math.round(b * 4095); let k = cache.get(key); if (!k) { k = rgb([r, g, b]); cache.set(key, k); }
        L[o] = k[0]; L[o + 1] = k[1]; L[o + 2] = k[2]; o += 3; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(L, 3)); return geo; } }

export async function attach(R3, o = {}) {
  if (!R3 || !R3.ok || !R3.glc) throw new Error('no r3');
  const K = o.K || 100, old = R3.glc;
  /* our own canvas, laid exactly over the old one; the old one stays (see-through) so clicks still reach the game */
  const cv = document.createElement('canvas'); cv.className = old.className; cv.id = 'gl3x';
  const cs = getComputedStyle(old); Object.assign(cv.style, { position: cs.position === 'static' ? 'absolute' : cs.position, left: cs.left, top: cs.top, right: cs.right, bottom: cs.bottom, width: cs.width.endsWith('px') ? '100%' : cs.width, height: '100%', pointerEvents: 'none', display: 'block' });
  if (cs.position === 'absolute' || cs.position === 'fixed') { cv.style.inset = '0'; cv.style.width = '100%'; cv.style.height = '100%'; }
  cv.style.opacity = '0'; old.after(cv);   // shown once it has drawn two real frames
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });   // kept so the neon glow and photo mode can copy the picture
  const touchDev = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches, slowCPU = (navigator.hardwareConcurrency || 8) <= 4;
  R.setPixelRatio(Math.min(touchDev ? 1.25 : 1.6, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = o.exposure || .9; R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(R); const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));   // let the page breathe between the heavy steps, so the game never freezes in one long block
  await nextFrame(); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = o.envI ?? .55; await nextFrame();
  scene.fog = new THREE.Fog('#000', 40, 140);
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, .05, 300);
  const root = new THREE.Group(); root.scale.setScalar(1 / K); scene.add(root);   // the game's units (cm) -> metres
  const hemi = new THREE.HemisphereLight('#dbe7ff', '#3a3226', .62); scene.add(hemi);
  const sunL = new THREE.DirectionalLight('#fff3e0', 1.9); sunL.castShadow = true; sunL.shadow.mapSize.set(touchDev || slowCPU ? 1024 : 2048, touchDev || slowCPU ? 1024 : 2048); sunL.shadow.bias = -.0003; sunL.shadow.normalBias = .03;
  Object.assign(sunL.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: .5, far: 80 }); scene.add(sunL, sunL.target);
  const fill = new THREE.PointLight('#ffe6c4', 0, 30, 1.6); scene.add(fill);
  /* a real sky: deeper colour overhead, hazy horizon that the fog fades into, and a sun with a soft glow */
  const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color(0, 0, 0) } };
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vd; void main(){ vd = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .9999; }',
    fragmentShader: `uniform vec3 top, hor, sunD, sunC; varying vec3 vd;
      void main(){ vec3 d = normalize(vd); float h = clamp(d.y, 0., 1.); vec3 c = mix(hor, top, pow(h, .5));
        if (d.y < 0.) c = hor * mix(1., .78, clamp(-d.y * 3., 0., 1.));
        float s = max(dot(d, normalize(sunD)), 0.); c += sunC * (pow(s, 900.) * 9. + pow(s, 14.) * .22 + pow(s, 3.) * .05);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  skyDome.frustumCulled = false; skyDome.renderOrder = -10; skyDome.scale.setScalar(40); scene.add(skyDome);
  /* a soft glow on bright lights and neon (skipped on phones, and dropped first if a device can't keep up) */
  const weak = touchDev || slowCPU;   // the glow costs a full extra pass: computers only
  let fx = null;
  if (!weak && o.bloom !== false) try { fx = new EffectComposer(R, new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 })); fx.addPass(new RenderPass(scene, cam)); fx.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .35, .5, 2.2)); fx.addPass(new OutputPass()); } catch (e) { fx = null; }

  /* ---------- scenery ---------- */
  const worldM = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .05, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), 1.6, .22), glowM = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4) });
  const flatM = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });   // unlit pieces a game coloured itself, like its own sky
  let world = null;
  const P = { primBox, primCyl, primSphere, T: R3.T, S: R3.S, RX: R3.RX, RY: R3.RY, RZ: R3.RZ, mm: R3.mm, I: R3.I };
  function buildStatic(build, opt) { if (world) { root.remove(world); world.traverse(x => x.geometry && x.geometry.dispose()); } const g = new XGeo(), c = new XGeo();
    const gw = opt && opt.chunk ? { add: (...a) => g.add(...a), quad: (...a) => g.quad(...a), quadc: (...a) => g.quadc(...a), glob: g } : g;
    build(gw, c, P); world = new THREE.Group(); for (const x of [g, c]) { if (x.p.length) { const lg = x.geo(false), fg = x.geo(true); if (lg) { const m = new THREE.Mesh(lg, worldM); m.castShadow = m.receiveShadow = true; world.add(m); } if (fg) world.add(new THREE.Mesh(fg, flatM)); } if (x.E && x.E.p.length) world.add(new THREE.Mesh(x.E.geo(), glowM)); } root.add(world); }
  let groundMesh = null;
  function buildGround(canvas, x0, z0, x1, z1) { if (groundMesh) { root.remove(groundMesh); groundMesh.material.map.dispose(); } const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); groundMesh = new THREE.Mesh(g, grain(new THREE.MeshStandardMaterial({ map: t, color: new THREE.Color(.84, .84, .84), roughness: .85, envMapIntensity: .35, polygonOffset: true, polygonOffsetFactor: -1 }), .9, .28)); groundMesh.position.set((x0 + x1) / 2, .5, (z0 + z1) / 2); groundMesh.receiveShadow = true; root.add(groundMesh); }

  /* ---------- parts drawn each frame: one instanced mesh per shape ---------- */
  const shapeGeo = new Map(); // old handle -> geometry
  const toGeo = pr => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pr.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pr.n, 3)); return g; };
  shapeGeo.set(R3.UB, new THREE.BoxGeometry(1, 1, 1));
  if (R3.UCT2) shapeGeo.set(R3.UCT2, toGeo(primCyl(18, .82))); if (R3.UCX) { const g = toGeo(primCyl(16, .8)); g.rotateZ(Math.PI / 2); shapeGeo.set(R3.UCX, g); } if (R3.UCT) shapeGeo.set(R3.UCT, toGeo(primCyl(24, .6))); shapeGeo.set(R3.UC, new THREE.CylinderGeometry(1, 1, 1, 28)); shapeGeo.set(R3.US, new THREE.SphereGeometry(1, 24, 16));
  const pools = new Map(); const tmpM = new THREE.Matrix4(), tmpC = new THREE.Color();
  function pool(handle, glow) { const key = glow ? glowKey(handle) : handle; let p = pools.get(key); if (p) return p; const geo = shapeGeo.get(handle); if (!geo) return null;
    const mat = glow ? new THREE.MeshBasicMaterial({ vertexColors: !!handle.x3c }) : handle.x3c ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1 }) : new THREE.MeshStandardMaterial({ roughness: .55, metalness: .12 });
    p = { mesh: null, n: 0, cap: 0, geo, mat, glow }; pools.set(key, p); return p; }
  function grow(p, need) { const cap = Math.max(64, need * 2); const m = new THREE.InstancedMesh(p.geo, p.mat, cap); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    if (p.glow) m.castShadow = false; if (p.mesh) { for (let i = 0; i < p.n; i++) { p.mesh.getMatrixAt(i, tmpM); m.setMatrixAt(i, tmpM); p.mesh.getColorAt(i, tmpC); m.setColorAt(i, tmpC); } root.remove(p.mesh); p.mesh.dispose(); } p.mesh = m; p.cap = cap; root.add(m); }
  const glowKeys = new Map(); const glowKey = h => { let k = glowKeys.get(h); if (!k) { k = { glowOf: h }; glowKeys.set(h, k); } return k; };
  function partE(handle, m, col) { return part(handle, m, col, false, true); }
  function part(handle, m, col, ns, glow) { const p = pool(handle, glow); if (!p) return; if (p.n >= p.cap) grow(p, p.n + 1); tmpM.fromArray(m); p.mesh.setMatrixAt(p.n, tmpM); const c0 = rgb(col || '#ffffff'), c = glow ? c0 : c0.map(v => Math.min(1, v)); tmpC.setRGB(c[0], c[1], c[2]); p.mesh.setColorAt(p.n, tmpC); p.n++; }
  function mkMesh(fn) { const g = new XGeo(); fn(g, { primBox, primCyl, primSphere }); const h = { x3: true, x3c: true }; shapeGeo.set(h, g.geo()); return h; }

  /* ---------- people: physique.js bodies become motion-captured people ---------- */
  const needPeople = o.people ?? (!!window.RRPHY || !!R3.athlete);   // the 4 MB of bodies load only where people are drawn
  const kit = needPeople ? await loadKit(() => { }, { street: false, hdr: false }) : null;
  const actors = [], v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qG = new THREE.Quaternion(), mB = new THREE.Matrix4();
  let used = 0, standPel = null, on = false; try { standPel = window.RRPHY(R3, K).pose('stand', 0, 0, .17).pelvis[1]; } catch (e) { }
  const BASES = ['soldier', 'michelle', 'soldier', 'soldier', 'michelle'];
  /* lk.kit: {jersey, trim} gives a team-coloured mannequin (easy to tell teams apart); otherwise a real-looking person */
  function actor(i, lk) { const want = lk.kit ? 'xbot' : lk.olympia || lk.me ? 'soldier' : (lk.base || BASES[i % BASES.length]); let A = actors[i];
    if (A && A.base !== want) { scene.remove(A.C.g); A = null; }
    if (!A) { const C = makeActor(scene, kit, { base: want, height: want === 'michelle' ? 1.68 : 1.8, keepEmissive: want === 'xbot' }); C.g.updateMatrixWorld(true); driveActor(C, { clip: 'idle', t: 0, ct: 0, pose: 'none' });
      C.g.updateMatrixWorld(true); const hipY = C.b.hips.getWorldPosition(v1).y; A = actors[i] = { C, base: want, hipY, buff: 1, kitKey: '' }; }
    if (lk.kit) { const k = lk.kit.jersey + lk.kit.trim; if (k !== A.kitKey) { A.kitKey = k; for (const m of A.C.mats) { const j = /Joints/i.test(m.name); m.color = new THREE.Color(j ? lk.kit.trim : lk.kit.jersey); m.metalness = .35; m.roughness = .45; if (m.emissive) { m.emissive = new THREE.Color(j ? lk.kit.trim : '#000000'); m.emissiveIntensity = j ? .35 : 0; } } } }
    return A; }
  const W3 = (f, p) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); return new THREE.Vector3(f.x + p[0] * c + p[2] * s, p[1] + (f.y || 0), f.z - p[0] * s + p[2] * c); };
  const D3 = (f, p) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); return new THREE.Vector3(p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c); };
  const LIMBS = [['armL', 'sho1', 'elb1'], ['foreL', 'elb1', 'hand1'], ['armR', 'sho-1', 'elb-1'], ['foreR', 'elb-1', 'hand-1'], ['thighL', 'hip1', 'knee1'], ['shinL', 'knee1', 'ank1'], ['thighR', 'hip-1', 'knee-1'], ['shinR', 'knee-1', 'ank-1']];
  const SIDE = { armL: 1, foreL: 1, thighL: 1, shinL: 1, armR: -1, foreR: -1, thighR: -1, shinR: -1 };
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), d = new THREE.Vector3(), qi = new THREE.Quaternion();
  /* jw: joints in world metres (Vector3): pelvis, chest, F (forward), sho1/elb1/hand1 (left), sho-1.. (right), hip1/knee1/ank1, hip-1.. ; hipH: standing pelvis height */
  function bodyW(jw, lk, hipH) { const A = actor(used, lk), C = A.C; used++; C.g.visible = true;
    /* body frame: up along the spine, facing forward, so bending, lying on a bench or hanging all come out right */
    ay.subVectors(jw.chest, jw.pelvis).normalize(); az.copy(jw.F); az.addScaledVector(ay, -az.dot(ay)); if (az.lengthSq() < 1e-6) az.set(0, 0, 1); az.normalize(); ax.crossVectors(ay, az).normalize();
    mB.makeBasis(ax, ay, az); qG.setFromRotationMatrix(mB); C.g.quaternion.copy(qG);
    /* the mocap hips go where the drawn pelvis was (scaled so standing heights match) */
    const sc = (hipH || .98) / A.hipY; C.g.scale.setScalar(sc); C.g.position.copy(jw.pelvis).addScaledVector(ay, -A.hipY * sc);
    C.g.updateMatrixWorld(true); qi.copy(qG).invert();
    const pose = {}; for (const [k, j0, j1] of LIMBS) { const a = jw[j0], b = jw[j1]; if (!a || !b) continue; d.subVectors(b, a); if (d.lengthSq() < 1e-10) continue; d.normalize().applyQuaternion(qi); pose[k] = [d.x * SIDE[k], d.y, d.z]; }
    const key = '__b' + (used - 1); AP[key] = pose;
    driveActor(C, { clip: 'idle', t: performance.now() / 1000, ct: 0, pose: key, pw: 1 });
    /* bigger muscles for stronger players: thicker arms, chest and legs */
    const buff = Math.min(1.5, (lk.buff || 1) * (lk.olympia ? 1.25 : 1) * (1 + (lk.flex || 0) * .06)); if (Math.abs(buff - A.buff) > .01) { A.buff = buff; const t = 1 + (buff - 1) * .3;
      for (const bn of ['shL', 'shR', 'elL', 'elR']) if (C.b[bn]) C.b[bn].scale.set(t, 1, t); if (C.b.chest) C.b.chest.scale.set(1 + (buff - 1) * .2, 1, 1 + (buff - 1) * .18); for (const bn of ['hipL', 'hipR']) if (C.b[bn]) C.b[bn].scale.set(1 + (buff - 1) * .18, 1, 1 + (buff - 1) * .18); }
    return C; }
  /* physique.js bodies (the gym games) */
  const body = (J, f, lk) => { if (!on) return false; if (!J || !J.pelvis || !J.chest) return false; const jw = { pelvis: W3(f, J.pelvis), chest: W3(f, J.chest), F: D3(f, J.F || [0, 0, 1]) };
    for (const [, j0, j1] of LIMBS) { if (J[j0]) jw[j0] = W3(f, J[j0]); if (J[j1]) jw[j1] = W3(f, J[j1]); }
    bodyW(jw, lk, standPel || .98); return true; };
  /* the team-sports engine's athlete(o) (football, soccer, basketball, baseball): same pose maths, shown as a mocap body */
  const tpM = (m, p) => new THREE.Vector3((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / K, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / K, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / K);
  const lerp = (a, b, t) => a + (b - a) * t;
  function athlete(o) { const { mm, T, RY, RZ, RX, S, beam } = R3; const t = o.team || {}, base = mm(T(o.x, o.lift || 0, o.z), RY(-o.ang)), k = Math.min(1, o.run || 0);
    o.ph = (o.ph || 0) + (o.dt || 1 / 60) * (3 + 9 * k);
    const crouch = o.crouch || 0, hip0 = o.fb ? 24 : 25, hip = hip0 - crouch * 8, kitc = { jersey: t.jersey || '#2563eb', trim: t.trim || t.dark || '#ffffff' };
    const lk = { kit: kitc, buff: o.buff };
    if (o.down) { /* on the ground after a dive or a tackle */ const fw = tpM(base, [1, 0, 0]).sub(tpM(base, [0, 0, 0])).normalize(), p0 = tpM(base, [0, 3, 0]), up = new THREE.Vector3(0, 1, 0);
      const jw = { pelvis: p0.clone(), chest: p0.clone().addScaledVector(fw, .5), F: up.clone() }; const side = new THREE.Vector3().crossVectors(up, fw).normalize();
      for (const s of [-1, 1]) { const sd = side.clone().multiplyScalar(s * .12); jw['hip' + s] = p0.clone().add(sd); jw['knee' + s] = p0.clone().add(sd).addScaledVector(fw, -.45); jw['ank' + s] = p0.clone().add(sd).addScaledVector(fw, -.9);
        jw['sho' + s] = jw.chest.clone().add(sd.clone().multiplyScalar(1.6)); jw['elb' + s] = jw['sho' + s].clone().addScaledVector(fw, .25).add(sd); jw['hand' + s] = jw['sho' + s].clone().addScaledVector(fw, .5).add(sd); }
      bodyW(jw, lk, hip0 / K); return; }
    const jw = {};
    for (const s of [-1, 1]) { const sw = Math.sin(o.ph + (s > 0 ? 0 : Math.PI)) * .75 * k, spread = crouch * .35, bw = o.bw || 1, leg = mm(base, T(0, hip, s * 3.3 * bw), RX(-s * spread), RZ(sw));
      const kb = crouch * .5 + Math.max(0, Math.sin(o.ph + (s > 0 ? 0 : Math.PI) - 1.2)) * .5 * k;   // a little knee bend so running looks like running
      const side = -s;   // athlete faces +x: -z is its left
      jw['hip' + side] = tpM(leg, [0, 0, 0]); jw['knee' + side] = tpM(leg, [Math.sin(kb * .6) * 2, -11.8, 0]); jw['ank' + side] = tpM(mm(leg, T(0, -11.8, 0), RZ(-kb)), [0, -(hip - 13.5), 0]); }
    const lean = (o.fb ? .12 : .06) + .28 * k + crouch * .45, tor = mm(base, T(0, hip, 0), RZ(-lean));
    jw.pelvis = tpM(tor, [0, 0, 0]); jw.chest = tpM(tor, [0, 15, 0]); jw.F = tpM(base, [1, 0, 0]).sub(tpM(base, [0, 0, 0])).normalize();
    const sh = 15, mz = Math.min(1.7, o.buff || 1), bsh = 1 + (mz - 1) * .6; let ha, hb; const pose = o.pose || 'run', ph = o.ph;
    if (pose === 'bat') { const s = o.swing || 0, a = -2.2 + s * 3.6; ha = [2 + s * 5, 12 - s * 2, -4 + s * 5]; hb = [2.5 + s * 5, 12.5 - s * 2, -2 + s * 5]; o._bat = a; }
    else if (pose === 'pitch') { const p = o.arm || 0; ha = [7, 12, -6]; hb = [lerp(-9, 12, p), lerp(24, 9, p), 7]; }
    else if (pose === 'ready') { ha = [8, 5, -4]; hb = [8, 5, 4]; }
    else if (pose === 'stance') { ha = [9, -2, -4]; hb = [5, 7, 5]; }
    else if (pose === 'catch') { ha = [8, 24, -3]; hb = [8, 24, 3]; }
    else if (pose === 'stiff') { ha = [14, 15, -4]; hb = [5, 9, 5]; }
    else if (pose === 'carry') { ha = [4, 10, -6]; hb = [5, 9, 5]; }
    else if (pose === 'throw') { const p = o.arm || 0; ha = [8, 13, -6]; hb = [lerp(-8, 10, p), lerp(22, 10, p), 7]; }
    else if (pose === 'block') { ha = [11, 13, -5]; hb = [11, 13, 5]; }
    else if (pose === 'cheer') { const j = Math.abs(Math.sin(ph * 1.5)) * 3; ha = [2, 30 + j, -7]; hb = [2, 30 + j, 7]; }
    else { const a = Math.sin(ph) * 6 * k; ha = [a + 1.5, 7, -8.5]; hb = [-a + 1.5, 7, 8.5]; }
    const shw = 6.5 * (o.bw || 1) * (1 + (bsh - 1) * .5);
    const el = (h, z) => [(0 + h[0]) / 2 - 1.6, (sh + h[1]) / 2 - 2, (z + h[2]) / 2 + Math.sign(z) * 2.2];
    jw['sho1'] = tpM(tor, [0, sh, -shw]); jw['hand1'] = tpM(tor, ha); jw['elb1'] = tpM(tor, el(ha, -shw));
    jw['sho-1'] = tpM(tor, [0, sh, shw]); jw['hand-1'] = tpM(tor, hb); jw['elb-1'] = tpM(tor, el(hb, shw));
    bodyW(jw, lk, hip0 / K);
    /* props the old figure held */
    const L = p => { const m = tor; return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; };
    const A = L(ha), B = L(hb);
    if (o.glove) part(R3.UB, mm(T(...A), S(3.2, 3.6, 2.4)), '#8b5a2b');
    if (pose === 'bat') { const a = o._bat, dir = [Math.cos(a) * .35, Math.sin(a) + .25, Math.sin(a) * -.9 + .2], l = Math.hypot(...dir), top = [B[0] + dir[0] / l * 26, B[1] + dir[1] / l * 26, B[2] + dir[2] / l * 26]; part(R3.UB, beam(B, top, 1.5, 1.5), '#c8955a'); }
    if ((pose === 'carry' || pose === 'stiff') && o.fb) part(R3.US, mm(T(...B), S(3.4, 2.1, 2.1)), '#7b3f13'); }
  const ballF = (x, y, z, r, col) => part(R3.US, R3.mm(R3.T(x, y, z), R3.S(r, r, r)), col);

  /* ---------- frame ---------- */
  let slow = 0, lastT = performance.now(), VP = null;
  function fit() { const w = old.clientWidth || cv.clientWidth, h = old.clientHeight || cv.clientHeight; if (!w || !h) return; if (cv._w !== w || cv._h !== h) { cv._w = w; cv._h = h; R.setSize(w, h, false); if (fx) { fx.setPixelRatio(R.getPixelRatio()); fx.setSize(w, h); } cam.aspect = w / h; cam.updateProjectionMatrix(); } }
  const sky = new THREE.Color();
  function frame(c, draw, dt) { fit(); used = 0; for (const p of pools.values()) p.n = 0;
    const s = c.sky || [.04, .06, .12]; sky.setRGB(lin(s[0]), lin(s[1]), lin(s[2]));
    { const Lu = s[0] * .3 + s[1] * .59 + s[2] * .11, day = Math.min(1, Math.max(0, (Lu - .18) / .25)), L0 = c.light || [.35, .85, .4];
      skyU.top.value.copy(sky).multiplyScalar(.85 + .1 * (1 - day)); const hz = .05 + .12 * day; skyU.hor.value.setRGB(lin(s[0] + (1 - s[0]) * hz), lin(s[1] + (1 - s[1]) * hz), lin(s[2] + (1 - s[2]) * hz));
      const mx = Math.max(skyU.hor.value.r, skyU.hor.value.g, skyU.hor.value.b); if (mx > .75) skyU.hor.value.multiplyScalar(.75 / mx);
      skyU.sunD.value.set(L0[0], Math.max(.05, L0[1]), L0[2]); skyU.sunC.value.setRGB(1, .93, .8).multiplyScalar(day * (L0[1] > 0 ? 1 : 0)); }
    scene.background = null; scene.fog.color.copy(skyU.hor.value).lerp(sky, .45);
    const fn = c.fog ? c.fog[0] / K : 3000 / K, ff = c.fog ? (c.fog[0] + c.fog[1]) / K : 12000 / K; scene.fog.near = Math.max(8, fn); scene.fog.far = Math.max(scene.fog.near + 20, ff * 1.4);
    cam.fov = c.fov || 50; cam.near = Math.max(.05, (c.near || 6) / K); cam.far = Math.max(60, (c.far || 14000) / K); cam.position.set(c.eye[0] / K, c.eye[1] / K, c.eye[2] / K); cam.lookAt(c.center[0] / K, c.center[1] / K, c.center[2] / K); cam.updateProjectionMatrix(); skyDome.position.copy(cam.position); skyDome.scale.setScalar(Math.min(cam.far * .8, 200));
    const L = c.light || [.35, .85, .4], ll = Math.hypot(...L) || 1, cx = c.center[0] / K, cz = c.center[2] / K; sunL.position.set(cx + L[0] / ll * 25, L[1] / ll * 25, cz + L[2] / ll * 25); sunL.target.position.set(cx, 0, cz); sunL.target.updateMatrixWorld();
    hemi.color.setRGB(.75 + s[0] * .4, .78 + s[1] * .4, .85 + s[2] * .3); fill.position.set(cam.position.x, cam.position.y + 1, cam.position.z); fill.intensity = o.fill ?? 3;
    try { draw && draw(); } catch (e) { console.error(e); if (window.__errs && !frame._e) { frame._e = 1; __errs.push('r3x draw: ' + e.message); } }
    for (const p of pools.values()) if (p.mesh) { p.mesh.count = p.n; p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; }
    for (let i = used; i < actors.length; i++) if (actors[i]) actors[i].C.g.visible = false;
    if (fx) fx.render(); else R.render(scene, cam); if (shown < 2 && ++shown === 2) { old.style.opacity = '0'; cv.style.opacity = ''; } cam.updateMatrixWorld(); if (window.RRSNAPREQ) { const cb = window.RRSNAPREQ; window.RRSNAPREQ = null; try { cb(cv); } catch (e) { } } VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const now = performance.now(), ft = now - lastT; lastT = now; if (ft > 30 && ft < 300) { if (++slow > 40) { slow = 0; if (fx) fx = null; else if (R.shadowMap.type !== THREE.PCFShadowMap) { R.shadowMap.type = THREE.PCFShadowMap; sunL.shadow.mapSize.set(1024, 1024); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } } else if (R.getPixelRatio() > .75) { R.setPixelRatio(Math.max(.75, R.getPixelRatio() - .2)); cv._w = 0; } } } else slow = Math.max(0, slow - 1); }
  const pv = new THREE.Vector4();
  function proj(x, y, z) { if (!VP) return null; pv.set(x / K, y / K, z / K, 1).applyMatrix4(VP); if (pv.w <= .01) return null; return [pv.x / pv.w * .5 + .5, 1 - (pv.y / pv.w * .5 + .5), pv.w * K]; }
  const ray = new THREE.Raycaster(), gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2();
  function unproject(u, v) { nd.set(u * 2 - 1, 1 - v * 2); ray.setFromCamera(nd, cam); if (!ray.ray.intersectPlane(gp, hit)) return null; return [hit.x * K, hit.z * K]; }

  /* ---------- switch over ---------- */
  await nextFrame(); const ls = R3.lastStatic && R3.lastStatic(); if (ls) buildStatic(ls[0], ls[1]); const lg = R3.lastGround && R3.lastGround(); if (lg) buildGround(...lg);
  await nextFrame(); try { if (R.compileAsync) await Promise.race([R.compileAsync(scene, cam), new Promise(r => setTimeout(r, 4000))]); } catch (e) { } await nextFrame();
  const keep = { frame: R3.frame, part: R3.part, partE: R3.partE, athlete: R3.athlete, ball: R3.ball, setStatic: R3.setStatic, setGround: R3.setGround, proj: R3.proj, unproject: R3.unproject, shadow: R3.shadow, mkMesh: R3.mkMesh };
  Object.assign(R3, { frame, part, partE, ...(R3.athlete && kit ? { athlete } : {}), ...(R3.ball ? { ball: ballF } : {}), setStatic(b, op) { buildStatic(b, op); return keep.setStatic(b, op); }, setGround(...a) { buildGround(...a); return keep.setGround(...a); }, proj, unproject, shadow() { }, mkMesh, three: true });
  old.dataset.noNeon = ''; let shown = 0;   // the neon glow now copies our canvas
  if (kit) window.RRBODY = body; on = true;
  return { ok: true, off() { on = false; Object.assign(R3, keep); if (!keep.partE) delete R3.partE; delete R3.three; old.style.opacity = ''; delete old.dataset.noNeon; cv.remove(); window.RRBODY = null; } };
}
