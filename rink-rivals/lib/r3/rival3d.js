/* Rival 3D: a small game engine on top of three.js (r160) for Rival Code, Rival PC and Rival AI Code.
   It packs the tricks from Arcade Rivals' own 3D games (realistic sky and sunlight, terrain, forests, snow, city,
   characters, cars, controls, particles, sounds, bloom) into easy building blocks.
   import * as THREE from 'three';  import * as R3 from 'rival3d';
   Original code for Arcade Rivals; three.js and its addons are MIT licensed. */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };

/* any object with heightAt(x,z) counts as ground; anything else (a city, null) means flat ground at y=0 */
const groundFn = t => (t && typeof t.heightAt === 'function') ? (x, z) => t.heightAt(x, z) : () => 0;
/* ---------- random + noise ---------- */
export function rand(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
const PERLIN = new ImprovedNoise();
export function noise(x, z, seed = 0) { return PERLIN.noise(x, z, seed * 17.13 + 0.5); }
export function fbm(x, z, oct = 5, seed = 0) { let a = 0, amp = 1, f = 1, n = 0; for (let i = 0; i < oct; i++) { a += amp * noise(x * f, z * f, seed + i); n += amp; amp *= 0.5; f *= 2; } return a / n; }

/* ---------- textures drawn with code (no image files needed) ---------- */
const TEX = {};
function canvasTex(key, size, draw, repeat = 1) {
  if (TEX[key]) { const t = TEX[key].clone(); t.repeat.set(repeat, repeat); t.needsUpdate = true; return t; }
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(repeat, repeat); TEX[key] = t; return t;
}
function speckle(g, s, base, spots, n, r1, r2) { g.fillStyle = base; g.fillRect(0, 0, s, s); const R = rand(7); for (let i = 0; i < n; i++) { g.fillStyle = spots[Math.floor(R() * spots.length)]; g.globalAlpha = 0.25 + R() * 0.5; const r = r1 + R() * (r2 - r1); g.beginPath(); g.arc(R() * s, R() * s, r, 0, 7); g.fill(); } g.globalAlpha = 1; }
export const textures = {
  grass: (rep = 40) => canvasTex('grass', 256, (g, s) => { speckle(g, s, '#4a7a30', ['#3d6b27', '#5b8f3a', '#6aa045', '#355e22', '#7aa850'], 2600, 0.6, 2.2); }, rep),
  rock: (rep = 8) => canvasTex('rock', 256, (g, s) => { speckle(g, s, '#7c7a76', ['#6b6965', '#8e8c87', '#5c5a57', '#9a978f'], 900, 2, 9); }, rep),
  sand: (rep = 30) => canvasTex('sand', 256, (g, s) => { speckle(g, s, '#d9c08a', ['#cfb27a', '#e6cf9c', '#c4a46a'], 3000, 0.5, 1.6); }, rep),
  snow: (rep = 30) => canvasTex('snow', 256, (g, s) => { speckle(g, s, '#eef3f8', ['#dfe8f1', '#ffffff', '#d3dfeb'], 1600, 0.6, 2.4); }, rep),
  wood: (rep = 1) => canvasTex('wood', 256, (g, s) => { g.fillStyle = '#8a5a33'; g.fillRect(0, 0, s, s); for (let i = 0; i < 60; i++) { g.strokeStyle = i % 3 ? '#7a4d2a' : '#9c6a3f'; g.globalAlpha = 0.5; g.beginPath(); const y = i * s / 60 + Math.sin(i) * 3; g.moveTo(0, y); g.bezierCurveTo(s / 3, y + 4, 2 * s / 3, y - 4, s, y); g.stroke(); } g.globalAlpha = 1; }, rep),
  brick: (rep = 4) => canvasTex('brick', 256, (g, s) => { g.fillStyle = '#c9c2b6'; g.fillRect(0, 0, s, s); const h = s / 8, w = s / 4; for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { g.fillStyle = ['#9c4a35', '#a85540', '#8e4230', '#b0604a'][(r * 7 + c * 3) & 3]; g.fillRect(c * w + (r % 2) * w / 2 + 2, r * h + 2, w - 4, h - 4); } }, rep),
  asphalt: (rep = 10) => canvasTex('asphalt', 256, (g, s) => { speckle(g, s, '#3a3d42', ['#2f3236', '#45484d', '#55585d'], 3500, 0.4, 1.3); }, rep),
  metal: (rep = 2) => canvasTex('metal', 256, (g, s) => { g.fillStyle = '#9aa3ad'; g.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 2) { g.fillStyle = `rgba(255,255,255,${(Math.sin(i * 1.7) + 1) * 0.04})`; g.fillRect(0, i, s, 1); } }, rep),
  detail: (rep = 60) => canvasTex('detail', 256, (g, s) => { speckle(g, s, '#e8e8e8', ['#cfcfcf', '#f6f6f6', '#bdbdbd', '#ffffff'], 2600, 0.6, 2.2); }, rep),
  windows: (rep = 1, night = false) => canvasTex('win' + night, 256, (g, s) => { g.fillStyle = night ? '#000' : '#5b6b7c'; g.fillRect(0, 0, s, s); const R = rand(3); for (let y = 8; y < s; y += 32) for (let x = 8; x < s; x += 32) { g.fillStyle = night ? (R() < 0.3 ? `hsl(${40 + R() * 20},90%,${55 + R() * 20}%)` : '#05070a') : (R() < 0.5 ? '#9fc4e8' : '#7fa6cc'); g.fillRect(x, y, 18, 20); } }, rep),
};
/* materials: mat('grass'), mat('metal', 0xff3366), mat('neon', 0x22d3ee) */
export function mat(kind = 'plastic', color) {
  const c = color != null ? new THREE.Color(color) : null;
  switch (kind) {
    case 'grass': return new THREE.MeshStandardMaterial({ map: textures.grass(4), roughness: 0.95, color: c || 0xffffff });
    case 'rock': case 'stone': return new THREE.MeshStandardMaterial({ map: textures.rock(2), roughness: 0.9, color: c || 0xffffff });
    case 'sand': return new THREE.MeshStandardMaterial({ map: textures.sand(4), roughness: 1, color: c || 0xffffff });
    case 'snow': return new THREE.MeshStandardMaterial({ map: textures.snow(4), roughness: 0.75, color: c || 0xffffff });
    case 'wood': return new THREE.MeshStandardMaterial({ map: textures.wood(1), roughness: 0.8, color: c || 0xffffff });
    case 'brick': return new THREE.MeshStandardMaterial({ map: textures.brick(1), roughness: 0.9, color: c || 0xffffff });
    case 'asphalt': return new THREE.MeshStandardMaterial({ map: textures.asphalt(2), roughness: 0.95, color: c || 0xffffff });
    case 'metal': return new THREE.MeshStandardMaterial({ map: textures.metal(1), metalness: 0.9, roughness: 0.3, color: c || 0xdddddd });
    case 'chrome': return new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.08, color: c || 0xffffff });
    case 'carpaint': return new THREE.MeshPhysicalMaterial({ color: c || 0xd62828, metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
    case 'glass': return new THREE.MeshPhysicalMaterial({ color: c || 0x9ecbff, metalness: 0, roughness: 0.05, transmission: 0.9, transparent: true, opacity: 0.5, thickness: 0.2 });
    case 'neon': case 'glow': return new THREE.MeshStandardMaterial({ color: c || 0x22d3ee, emissive: c || 0x22d3ee, emissiveIntensity: 2.5, toneMapped: false });
    case 'water': return new THREE.MeshPhysicalMaterial({ color: c || 0x1e6091, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.85, clearcoat: 1 });
    case 'skin': return new THREE.MeshStandardMaterial({ color: c || 0xe0ac69, roughness: 0.7 });
    case 'cloth': return new THREE.MeshStandardMaterial({ color: c || 0x3b82f6, roughness: 0.85 });
    default: return new THREE.MeshStandardMaterial({ color: c || 0xcccccc, roughness: 0.5, metalness: 0.05 });
  }
}

/* ---------- the game: renderer, scene, camera, sky, sun, bloom, loop ---------- */
const SKIES = {
  day: { elev: 38, azim: 160, turb: 1, ray: 1.6, mie: 0.004, sun: 3.2, hemi: 1, fog: 0xa9c6e4, exp: 0.5 },
  morning: { elev: 12, azim: 100, turb: 4, ray: 2, sun: 2.4, hemi: 0.7, fog: 0xd8c6b0, exp: 0.7 },
  sunset: { elev: 4, azim: 250, turb: 8, ray: 3, sun: 2, hemi: 0.55, fog: 0xc48a6a, exp: 0.7 },
  night: { night: true, sun: 0.35, hemi: 0.22, fog: 0x0b1026, exp: 0.9 },
  space: { night: true, space: true, sun: 1.6, hemi: 0.15, fog: null, exp: 0.9 },
};
export function createGame(opt = {}) {
  const o = Object.assign({ sky: 'day', fog: true, shadows: true, bloom: true, fov: 65, far: 2000, parent: document.body, quality: 'auto' }, opt);
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  let pr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !!o.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (o.parent === document.body) { document.body.style.margin = '0'; document.body.style.overflow = 'hidden'; }
  o.parent.appendChild(renderer.domElement); Object.assign(renderer.domElement.style, { display: 'block', touchAction: 'none' }, o.parent === document.body ? { position: 'fixed', left: '0', top: '0', zIndex: '0' } : {});
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov, innerWidth / innerHeight, 0.1, o.far);
  camera.position.set(0, 6, 12);
  const S = SKIES[o.sky] || SKIES.day;
  renderer.toneMappingExposure = S.exp;
  const hemi = new THREE.HemisphereLight(S.night ? 0x6677aa : 0xcfe6ff, S.night ? 0x111122 : 0x4b5a3a, S.hemi); scene.add(hemi);
  const sun = new THREE.DirectionalLight(S.night ? 0x9fb4ff : 0xfff1dc, S.sun);
  sun.castShadow = !!o.shadows; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const sc = sun.shadow.camera; sc.left = sc.bottom = -60; sc.right = sc.top = 60; sc.near = 1; sc.far = 400; scene.add(sun, sun.target);
  const sunDir = new THREE.Vector3();
  if (!S.night) {
    const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky); const u = sky.material.uniforms;
    u.turbidity.value = S.turb; u.rayleigh.value = S.ray; u.mieCoefficient.value = S.mie ?? 0.005; u.mieDirectionalG.value = 0.8;
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - S.elev), THREE.MathUtils.degToRad(S.azim)); u.sunPosition.value.copy(sunDir);
    const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene(), s2 = new Sky(); s2.scale.setScalar(10000); s2.material.uniforms.sunPosition.value.copy(sunDir); Object.assign(s2.material.uniforms.turbidity, { value: S.turb }); s2.material.uniforms.rayleigh.value = S.ray; env.add(s2);
    scene.environment = pm.fromScene(env).texture; pm.dispose();
  } else {
    sunDir.set(-0.4, 0.8, -0.3).normalize(); scene.background = new THREE.Color(S.space ? 0x02030a : 0x070b1d);
    const n = 2500, pos = new Float32Array(n * 3), R = rand(9); for (let i = 0; i < n; i++) { const v = new THREE.Vector3(R() * 2 - 1, S.space ? R() * 2 - 1 : R() * 0.9 + 0.1, R() * 2 - 1).normalize().multiplyScalar(900); pos.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
    if (!S.space) { const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1de, fog: false })); moon.position.copy(sunDir).multiplyScalar(700); scene.add(moon); }
  }
  if (o.fog && S.fog != null) scene.fog = new THREE.FogExp2(S.fog, S.night ? 0.009 : 0.0022);
  let composer = null, bloomPass = null;
  if (o.bloom) { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); const b = typeof o.bloom === 'object' ? o.bloom : {};
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), b.strength ?? (S.night ? 0.6 : 0.3), b.radius ?? 0.45, b.threshold ?? (S.night ? 0.55 : 0.9)); composer.addPass(bloomPass); composer.addPass(new OutputPass()); }
  const updaters = []; const clock = new THREE.Clock();
  const game = { THREE, renderer, scene, camera, sun, hemi, sunDir, clock, composer, bloom: bloomPass, sky: o.sky, mobile, time: 0, paused: false, solids: [],
    onUpdate(fn) { updaters.push(fn); return fn; }, offUpdate(fn) { const i = updaters.indexOf(fn); if (i >= 0) updaters.splice(i, 1); },
    add(...objs) { scene.add(...objs); return objs[0]; },
    /* keep the sun's shadow box around a moving target */
    follow: null };
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer && composer.setSize(innerWidth, innerHeight); });
  /* auto quality: if it runs slowly for 2 seconds, lower the resolution and turn off bloom */
  let slow = 0, lowered = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!game.paused) { game.time += dt; for (const f of updaters.slice()) f(dt, game.time); }
    if (game.follow) { const p = game.follow.position; sun.position.set(p.x + sunDir.x * 120, p.y + sunDir.y * 120, p.z + sunDir.z * 120); sun.target.position.copy(p); }
    else sun.position.copy(sunDir).multiplyScalar(120);
    if (o.quality === 'auto') { if (dt > 1 / 28) slow += dt; else slow = Math.max(0, slow - dt * 0.5); if (slow > 2 && lowered < 2) { slow = 0; lowered++; if (lowered === 1 && composer) { composer = null; } else { pr = Math.max(0.6, pr * 0.7); renderer.setPixelRatio(pr); renderer.shadowMap.enabled = false; } } }
    if (composer) composer.render(); else renderer.render(scene, camera);
  }
  game.start = () => { if (!game._started) { game._started = true; frame(); } return game; };
  setTimeout(() => game.start(), 0);
  return game;
}

/* ---------- terrain: rolling hills with grass, rock and snow, plus heightAt(x,z) ---------- */
export function terrain(game, opt = {}) {
  const o = Object.assign({ size: 400, height: 14, scale: 0.008, seg: 160, seed: 1, style: 'grass', flat: 18, water: false, waterLevel: -2 }, opt);
  const fn = (x, z) => { let h = fbm(x * o.scale, z * o.scale, 5, o.seed) * o.height * 2.2 + fbm(x * o.scale * 4, z * o.scale * 4, 2, o.seed + 9) * o.height * 0.25;
    const d = Math.hypot(x, z); if (o.flat > 0 && d < o.flat * 2) h *= THREE.MathUtils.smoothstep(d, o.flat, o.flat * 2); return h; };
  const g = new THREE.PlaneGeometry(o.size, o.size, o.seg, o.seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const pal = { grass: [0x5f9a3a, 0x86ad4c, 0x8a857a, 0xf0f4f8], snow: [0xe8eef5, 0xdde6ef, 0x9aa1aa, 0xffffff], desert: [0xd8b57a, 0xc99a5b, 0xa8744a, 0xe8cfa0], moon: [0x8d8d8d, 0x777777, 0x5e5e5e, 0xa5a5a5], beach: [0xd9c08a, 0x5d8a3a, 0x6f6a5f, 0xffffff] }[o.style] || [0x5f9a3a, 0x86ad4c, 0x8a857a, 0xf0f4f8];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = fn(x, z); p.setY(i, h);
    const t = (h + o.height) / (o.height * 3); const n = noise(x * 0.05, z * 0.05, 3) * 0.5 + 0.5;
    if (o.style === 'beach' && h < o.waterLevel + 1.2) c.set(pal[0]); else if (t > 0.78) c.set(pal[3]); else if (t > 0.6) c.set(pal[2]); else c.set(pal[0]).lerp(new THREE.Color(pal[1]), n);
    col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const tex = textures.detail(o.size / 5);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.95 })); mesh.receiveShadow = true; game.scene.add(mesh);
  let water = null; if (o.water) { water = new THREE.Mesh(new THREE.PlaneGeometry(o.size * 1.5, o.size * 1.5), mat('water')); water.rotation.x = -Math.PI / 2; water.position.y = o.waterLevel; game.scene.add(water); game.onUpdate((dt, t) => { water.position.y = o.waterLevel + Math.sin(t * 0.6) * 0.06; }); }
  return { mesh, water, size: o.size, heightAt: fn, waterLevel: o.water ? o.waterLevel : -Infinity,
    /* a random spot on land (not in water), e.g. for trees or coins */
    spot(R = Math.random, margin = 10) { for (let i = 0; i < 50; i++) { const x = (R() - 0.5) * (o.size - margin * 2), z = (R() - 0.5) * (o.size - margin * 2), y = fn(x, z); if (!o.water || y > o.waterLevel + 0.6) return new THREE.Vector3(x, y, z); } return new THREE.Vector3(0, fn(0, 0), 0); } };
}

/* ---------- nature: forest (instanced, fast), rocks, grass tufts, clouds ---------- */
export function forest(game, opt = {}) {
  const o = Object.assign({ count: 300, area: 350, terrain: null, seed: 4, clear: 16, kind: 'mixed', snow: false }, opt); const R = rand(o.seed);
  const tg = new THREE.CylinderGeometry(0.18, 0.32, 2.4, 6); tg.translate(0, 1.2, 0);
  const pine = new THREE.ConeGeometry(1.6, 3.6, 8); pine.translate(0, 3.6, 0);
  const pine2 = new THREE.ConeGeometry(1.2, 2.8, 8); pine2.translate(0, 5.2, 0);
  const leafy = new THREE.IcosahedronGeometry(1.9, 1); leafy.translate(0, 3.9, 0);
  const n = o.count, trunks = new THREE.InstancedMesh(tg, mat('wood'), n), a = new THREE.InstancedMesh(pine, new THREE.MeshStandardMaterial({ color: o.snow ? 0xe8f0f5 : 0x2f5d2a, roughness: 0.9, flatShading: true }), n), b = new THREE.InstancedMesh(pine2, new THREE.MeshStandardMaterial({ color: o.snow ? 0xf5f9fc : 0x356b2f, roughness: 0.9, flatShading: true }), n), l = new THREE.InstancedMesh(leafy, new THREE.MeshStandardMaterial({ color: 0x4d8a34, roughness: 0.9, flatShading: true }), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), hide = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color(); const spots = [];
  for (let i = 0; i < n; i++) { let x, z, y = 0, tries = 0; do { x = (R() - 0.5) * o.area; z = (R() - 0.5) * o.area; y = groundFn(o.terrain)(x, z); tries++; } while ((Math.hypot(x, z) < o.clear || (o.terrain && o.terrain.waterLevel != null && y < o.terrain.waterLevel + 0.8)) && tries < 20);
    const k = 0.7 + R() * 0.8; q.setFromAxisAngle(v.set(0, 1, 0), R() * 6.28); s.set(k, k * (0.85 + R() * 0.4), k); m.compose(v.set(x, y - 0.2, z), q, s); trunks.setMatrixAt(i, m);
    const isPine = o.kind === 'pine' || (o.kind === 'mixed' && R() < 0.6); a.setMatrixAt(i, isPine ? m : hide); b.setMatrixAt(i, isPine ? m : hide); l.setMatrixAt(i, isPine ? hide : m);
    C.setHSL(0.28 + R() * 0.08, 0.45, 0.25 + R() * 0.12); l.setColorAt(i, C); a.setColorAt(i, o.snow ? C.setRGB(0.92, 0.95, 0.97) : C.setHSL(0.32, 0.4, 0.2 + R() * 0.08)); spots.push({ x, z, r: 0.6 * k }); }
  for (const im of [trunks, a, b, l]) { im.castShadow = true; im.receiveShadow = true; game.scene.add(im); }
  const tc = spots.map(t => ({ x: t.x, z: t.z, r: t.r })); game.solids.push(...tc); return wrapRes({ trunks, spots, colliders: tc });
}
export function rocks(game, opt = {}) { const o = Object.assign({ count: 60, area: 300, terrain: null, seed: 5 }, opt), R = rand(o.seed);
  const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat('rock'), o.count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cols = [];
  for (let i = 0; i < o.count; i++) { const x = (R() - 0.5) * o.area, z = (R() - 0.5) * o.area, y = groundFn(o.terrain)(x, z), k = 0.4 + R() * 1.8; q.setFromEuler(e.set(R() * 3, R() * 3, R() * 3)); m.compose(new THREE.Vector3(x, y + k * 0.3, z), q, new THREE.Vector3(k * 1.3, k * 0.8, k)); im.setMatrixAt(i, m); cols.push({ x, z, r: k }); }
  im.castShadow = im.receiveShadow = true; game.scene.add(im); game.solids.push(...cols); return wrapRes({ mesh: im, colliders: cols }, im); }
export function clouds(game, opt = {}) { const o = Object.assign({ count: 25, height: 90, area: 700, seed: 6 }, opt), R = rand(o.seed), grp = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, flatShading: true });
  for (let i = 0; i < o.count; i++) { const c = new THREE.Group(); for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + R() * 5, 1), m); s.position.set(j * 5 - 10 + R() * 3, R() * 3, R() * 4); c.add(s); } c.position.set((R() - 0.5) * o.area, o.height + R() * 30, (R() - 0.5) * o.area); c.scale.setScalar(0.8 + R()); grp.add(c); }
  game.scene.add(grp); game.onUpdate(dt => { grp.children.forEach(c => { c.position.x += dt * 2; if (c.position.x > o.area / 2) c.position.x = -o.area / 2; }); }); return grp; }
/* falling snow or rain around the camera */
export function weather(game, kind = 'snow', count = 3000) { const pos = new Float32Array(count * 3); for (let i = 0; i < count; i++) pos.set([(Math.random() - 0.5) * 80, Math.random() * 40, (Math.random() - 0.5) * 80], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: kind === 'rain' ? 0x9fb7d9 : 0xffffff, size: kind === 'rain' ? 0.08 : 0.18, transparent: true, opacity: 0.85, depthWrite: false })); game.scene.add(pts);
  game.onUpdate(dt => { const p = g.attributes.position, c = game.camera.position; for (let i = 0; i < count; i++) { let y = p.getY(i) - dt * (kind === 'rain' ? 28 : 3); let x = p.getX(i) + (kind === 'snow' ? Math.sin(y * 0.5 + i) * dt * 0.6 : 0); if (y < c.y - 20) { y = c.y + 20; x = c.x + (Math.random() - 0.5) * 80; p.setZ(i, c.z + (Math.random() - 0.5) * 80); } p.setXY(i, x, y); } p.needsUpdate = true; }); return pts; }

/* ---------- city: blocks of buildings with windows (lit at night) and roads ---------- */
export function city(game, opt = {}) {
  const o = Object.assign({ blocks: 5, block: 34, road: 12, seed: 2, maxHeight: 60, night: game.sky === 'night' }, opt), R = rand(o.seed), grp = new THREE.Group(), colliders = [];
  const step = o.block + o.road, half = (o.blocks * step) / 2;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(o.blocks * step + o.road, o.blocks * step + o.road), mat('asphalt')); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; grp.add(road);
  const lineM = new THREE.MeshBasicMaterial({ color: 0xf5d547 });
  for (let i = 0; i <= o.blocks; i++) { const p = -half + i * step - o.road / 2 + o.road / 2 - o.road / 2; for (const rot of [0, 1]) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(rot ? 0.3 : o.blocks * step, rot ? o.blocks * step : 0.3), lineM); ln.rotation.x = -Math.PI / 2; ln.position.set(rot ? p + o.road / 2 - o.road / 2 : 0, 0.04, rot ? 0 : p); grp.add(ln); } }
  const winTex = textures.windows(1, o.night);
  for (let bx = 0; bx < o.blocks; bx++) for (let bz = 0; bz < o.blocks; bz++) {
    const cx = -half + bx * step + o.road / 2 + o.block / 2, cz = -half + bz * step + o.road / 2 + o.block / 2;
    const side = new THREE.Mesh(new THREE.BoxGeometry(o.block, 0.3, o.block), mat('plain', 0x9ca3af)); side.position.set(cx, 0.15, cz); side.receiveShadow = true; grp.add(side);
    const n = 1 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) { const w = o.block / n - 3, d = o.block - 6 - R() * 6, h = 8 + Math.pow(R(), 2) * o.maxHeight, x = cx - o.block / 2 + (k + 0.5) * (o.block / n), z = cz;
      const t = winTex.clone(); t.repeat.set(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4))); t.needsUpdate = true;
      const bm = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.58 + R() * 0.1, 0.08 + R() * 0.1, 0.45 + R() * 0.25), map: t, roughness: 0.6, metalness: 0.2, emissive: o.night ? 0xffffff : 0x000000, emissiveMap: o.night ? t : null, emissiveIntensity: o.night ? 0.35 : 0 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [bm, bm, mat('plain', 0x4b5563), mat('plain', 0x4b5563), bm, bm]); b.position.set(x, h / 2 + 0.3, z); b.castShadow = b.receiveShadow = true; grp.add(b);
      colliders.push({ box: new THREE.Box3().setFromCenterAndSize(b.position, new THREE.Vector3(w, h, d)) }); } }
  game.scene.add(grp); game.solids.push(...colliders); return wrapRes({ group: grp, colliders, size: o.blocks * step, roadAt: i => -half + i * step }, grp); }

/* ---------- characters and vehicles built from shapes ---------- */
export function character(game, opt = {}) {
  const o = Object.assign({ shirt: 0x3b82f6, pants: 0x1f2937, skin: 0xe0ac69, hair: 0x3b2314, scale: 1 }, opt), g = new THREE.Group();
  const M = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; return me; };
  const shirt = mat('cloth', o.shirt), pants = mat('cloth', o.pants), skin = mat('skin', o.skin);
  const torso = M(new THREE.CapsuleGeometry(0.32, 0.55, 4, 12), shirt, 0, 1.25, 0);
  const head = M(new THREE.SphereGeometry(0.26, 20, 16), skin, 0, 1.92, 0); const hair = M(new THREE.SphereGeometry(0.27, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('cloth', o.hair), 0, 1.95, -0.01);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 }); const e1 = M(new THREE.SphereGeometry(0.035, 8, 8), eyeM, -0.09, 1.95, 0.23), e2 = M(new THREE.SphereGeometry(0.035, 8, 8), eyeM, 0.09, 1.95, 0.23);
  const limb = (m, x, y, len) => { const p = new THREE.Group(); p.position.set(x, y, 0); const l = M(new THREE.CapsuleGeometry(0.1, len, 4, 8), m, 0, -len / 2 - 0.05, 0); p.add(l); return p; };
  const armL = limb(shirt, -0.42, 1.55, 0.55), armR = limb(shirt, 0.42, 1.55, 0.55), legL = limb(pants, -0.16, 0.85, 0.65), legR = limb(pants, 0.16, 0.85, 0.65);
  g.add(torso, head, hair, e1, e2, armL, armR, legL, legR); g.scale.setScalar(o.scale);
  let phase = 0; g.userData.walk = 0;
  g.animate = (dt, speed = g.userData.walk) => { phase += dt * (4 + speed * 1.2); const a = Math.min(1, speed / 6) * 0.8 * Math.sin(phase); legL.rotation.x = a; legR.rotation.x = -a; armL.rotation.x = -a * 0.9; armR.rotation.x = a * 0.9; torso.position.y = 1.25 + Math.abs(Math.sin(phase)) * 0.04 * Math.min(1, speed); };
  game.scene.add(g); return g;
}
export function car(game, opt = {}) {
  const o = Object.assign({ color: 0xd62828, scale: 1 }, opt), g = new THREE.Group(), body = mat('carpaint', o.color);
  const b = new THREE.Mesh(new RoundedBoxGeometry(2, 0.6, 4.2, 4, 0.22), body); b.position.y = 0.62; b.castShadow = true;
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.55, 2.1, 4, 0.2), mat('glass', 0x223344)); cab.position.set(0, 1.15, -0.2); cab.castShadow = true;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.08, 1.8, 2, 0.04), body); roof.position.set(0, 1.44, -0.25);
  g.add(b, cab, roof); const wheels = [];
  const wg = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 20); wg.rotateZ(Math.PI / 2); const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }), rim = mat('chrome');
  for (const [x, z] of [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]]) { const w = new THREE.Group(); const t = new THREE.Mesh(wg, tire); t.castShadow = true; const r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 12).rotateZ(Math.PI / 2), rim); w.add(t, r); w.position.set(x, 0.38, z); g.add(w); wheels.push(w); }
  for (const x of [-0.65, 0.65]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.05), mat('glow', 0xfff7d6)); hl.position.set(x, 0.7, 2.11); const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), mat('glow', 0xff2222)); tl.position.set(x, 0.72, -2.11); g.add(hl, tl); }
  g.scale.setScalar(o.scale); g.userData.wheels = wheels; game.scene.add(g); return g;
}

/* ---------- input: keyboard, mouse drag and a touch joystick (auto on phones) ---------- */
const KEYS = {}; let inputOn = false; const TOUCH = { x: 0, y: 0, jump: false, act: false };
function initInput() { if (inputOn) return; inputOn = true;
  addEventListener('keydown', e => { KEYS[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => { KEYS[e.code] = false; }); addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; });
  if (matchMedia('(pointer:coarse)').matches) { const pad = document.createElement('div'); pad.style.cssText = 'position:fixed;left:24px;bottom:24px;width:120px;height:120px;border-radius:50%;background:#ffffff22;border:2px solid #ffffff44;touch-action:none;z-index:50';
    const nub = document.createElement('div'); nub.style.cssText = 'position:absolute;left:40px;top:40px;width:40px;height:40px;border-radius:50%;background:#ffffffaa'; pad.appendChild(nub); document.body.appendChild(pad);
    const mv = e => { const r = pad.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; let x = (t.clientX - r.left - 60) / 50, y = (t.clientY - r.top - 60) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } TOUCH.x = x; TOUCH.y = y; nub.style.left = 40 + x * 40 + 'px'; nub.style.top = 40 + y * 40 + 'px'; };
    pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); mv(e); }); pad.addEventListener('pointermove', e => { if (e.buttons || e.pressure) mv(e); }); pad.addEventListener('pointerup', () => { TOUCH.x = TOUCH.y = 0; nub.style.left = nub.style.top = '40px'; });
    for (const [lab, k, right] of [['⤒', 'jump', 24], ['✦', 'act', 100]]) { const b = document.createElement('button'); b.textContent = lab; b.style.cssText = `position:fixed;right:${right}px;bottom:36px;width:64px;height:64px;border-radius:50%;border:2px solid #ffffff55;background:#ffffff26;color:#fff;font-size:26px;z-index:50;touch-action:none`; b.onpointerdown = e => { e.preventDefault(); TOUCH[k] = true; }; b.onpointerup = b.onpointerleave = () => { TOUCH[k] = false; }; document.body.appendChild(b); } } }
export const input = { key: c => !!KEYS[c], get x() { return (KEYS.KeyD || KEYS.ArrowRight ? 1 : 0) - (KEYS.KeyA || KEYS.ArrowLeft ? 1 : 0) + TOUCH.x; }, get y() { return (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0) - TOUCH.y; }, get jump() { return !!KEYS.Space || TOUCH.jump; }, get action() { return !!KEYS.KeyE || !!KEYS.Enter || TOUCH.act; }, get sprint() { return !!KEYS.ShiftLeft || !!KEYS.ShiftRight; }, init: initInput };

/* make anything solid: R3.solid(game, meshOrGroup) adds a box hitbox that every player, car and R3.collide check bumps into. Returns the collider. */
/* forgiving results: code often does city.position.set(...) on a { group, colliders } result, so those results
   also answer to position / rotation / scale / visible (moving the real group or mesh, or a harmless stand-in) */
function wrapRes(r, o3) { const t = o3 || new THREE.Object3D(); for (const k of ['position', 'rotation', 'scale', 'quaternion']) if (!(k in r)) Object.defineProperty(r, k, { get: () => t[k], enumerable: false });
  if (!('visible' in r)) Object.defineProperty(r, 'visible', { get: () => t.visible, set: v => { t.visible = v; }, enumerable: false });
  if (!('add' in r) && o3 && o3.add) Object.defineProperty(r, 'add', { value: (...a) => o3.add(...a), enumerable: false }); return r; }
export function solid(game, obj, pad = 0) {
  if (!obj) return null; if (Array.isArray(obj)) return obj.map(o => solid(game, o, pad)); if (!obj.isObject3D && Array.isArray(obj.colliders)) return obj.colliders;
  let c = null;
  if (obj.isObject3D) { obj.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(obj); if (box.isEmpty()) return null; if (pad) box.expandByScalar(pad); c = { box, obj }; }
  else if (obj.isBox3) c = { box: obj.clone().expandByScalar(pad) };
  else if (obj.box && obj.box.isBox3) c = obj;
  else if (typeof obj.x === 'number' && typeof obj.z === 'number') c = { x: obj.x, z: obj.z, r: (obj.r || obj.radius || 1) + pad };
  else if (obj.colliders) return solid(game, obj.colliders, pad);
  else if (obj.mesh || obj.group) return solid(game, obj.mesh || obj.group, pad);
  if (c && !game.solids.includes(c)) game.solids.push(c); return c; }
/* the game tester in Rival Code reads this to check things like "can the player walk through walls?" */
function dbg(game, kind, o, getPos) { try { const d = window.__R3 || (window.__R3 = { ctrls: [] }); d.game = game; d.ctrls.push({ kind, get colliders() { return (o.colliders || []).length + game.solids.length; }, terrain: !!o.terrain, pos: getPos }); } catch (e) {} }
/* collisions: colliders are {x,z,r} circles or {box: THREE.Box3}; returns the pushed-out position */
export function collide(pos, radius, colliders) { for (const c of colliders || []) { if (c.box) { const b = c.box; if (pos.y > b.max.y || pos.y + 1.8 < b.min.y) continue; const cx = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x), cz = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z); const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
      if (d < radius) { if (d > 1e-4) { pos.x = cx + dx / d * radius; pos.z = cz + dz / d * radius; } else { const ex = [b.min.x - radius - pos.x, b.max.x + radius - pos.x], ez = [b.min.z - radius - pos.z, b.max.z + radius - pos.z]; const m = [ex[0], ex[1], ez[0], ez[1]].reduce((a, v) => Math.abs(v) < Math.abs(a) ? v : a); if (m === ex[0] || m === ex[1]) pos.x += m; else pos.z += m; } } }
    else { const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), rr = radius + (c.r || 0.5); if (d < rr && d > 1e-4) { pos.x = c.x + dx / d * rr; pos.z = c.z + dz / d * rr; } } } return pos; }

/* third-person controller: WASD/arrows/joystick to move, Space to jump, Shift to sprint, drag the mouse to look around */
export function thirdPerson(game, body, opt = {}) {
  initInput(); const o = Object.assign({ terrain: null, speed: 7, sprint: 1.7, jump: 9, gravity: 24, radius: 0.5, colliders: [], camDist: 7, camHeight: 3, bounds: null }, opt);
  const st = { vel: new THREE.Vector3(), onGround: true, yaw: Math.PI, pitch: 0.25, speed: 0 }; game.follow = body;
  let drag = null; const el = game.renderer.domElement;
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => drag = null);
  addEventListener('pointermove', e => { if (!drag) return; st.yaw -= (e.clientX - drag[0]) * 0.005; st.pitch = THREE.MathUtils.clamp(st.pitch + (e.clientY - drag[1]) * 0.004, -0.3, 1.1); drag = [e.clientX, e.clientY]; });
  const gf = groundFn(o.terrain), ground = p => gf(p.x, p.z);
  game.onUpdate(dt => {
    const ix = input.x, iy = input.y, sp = o.speed * (input.sprint ? o.sprint : 1);
    const fwd = new THREE.Vector3(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const want = fwd.multiplyScalar(iy).add(right.multiplyScalar(ix)); if (want.lengthSq() > 1) want.normalize();
    st.vel.x = THREE.MathUtils.lerp(st.vel.x, want.x * sp, 1 - Math.exp(-dt * 10)); st.vel.z = THREE.MathUtils.lerp(st.vel.z, want.z * sp, 1 - Math.exp(-dt * 10));
    if (input.jump && st.onGround) { st.vel.y = o.jump; st.onGround = false; sfx.play('jump'); }
    st.vel.y -= o.gravity * dt; body.position.addScaledVector(st.vel, dt);
    collide(body.position, o.radius, o.colliders); collide(body.position, o.radius, game.solids); if (body.position.y < ground(body.position) - 25) { body.position.y = ground(body.position) + 2; st.vel.set(0, 0, 0); } if (o.bounds) { body.position.x = THREE.MathUtils.clamp(body.position.x, -o.bounds, o.bounds); body.position.z = THREE.MathUtils.clamp(body.position.z, -o.bounds, o.bounds); }
    const gy = Math.max(ground(body.position), o.platforms ? platformTop(body.position, o.platforms) : -Infinity); if (body.position.y <= gy) { body.position.y = gy; st.vel.y = 0; st.onGround = true; }
    st.speed = Math.hypot(st.vel.x, st.vel.z); if (st.speed > 0.3) body.rotation.y = Math.atan2(st.vel.x, st.vel.z);
    if (body.animate) body.animate(dt, st.onGround ? st.speed : 0);
    if (!drag && st.speed > 0.5 && Math.abs(ix) < 0.2) { let d = (body.rotation.y + Math.PI) - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * Math.min(1, dt * 1.5); }
    const cam = game.camera, tgt = body.position.clone().add(new THREE.Vector3(0, 1.6, 0));
    const off = new THREE.Vector3(Math.sin(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), Math.cos(st.yaw) * Math.cos(st.pitch)).multiplyScalar(o.camDist).add(new THREE.Vector3(0, o.camHeight * 0.4, 0));
    const want2 = tgt.clone().add(off); const gh = ground(want2) + 0.6; if (want2.y < gh) want2.y = gh;
    cam.position.lerp(want2, 1 - Math.exp(-dt * 8)); cam.lookAt(tgt); });
  dbg(game, 'thirdPerson', o, () => body.position); return st;
}
function platformTop(p, plats) { let best = -Infinity; for (const m of plats) { const b = m.box || new THREE.Box3().setFromObject(m); if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && p.y >= b.max.y - 0.6) best = Math.max(best, b.max.y); } return best; }
/* first-person: click to lock the mouse, WASD to walk, Space to jump */
export function firstPerson(game, opt = {}) {
  initInput(); const o = Object.assign({ terrain: null, speed: 6, sprint: 1.7, jump: 8, gravity: 22, eye: 1.7, colliders: [], start: new THREE.Vector3(0, 0, 0) }, opt);
  const st = { pos: o.start.clone(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: true }; const el = game.renderer.domElement;
  el.addEventListener('click', () => { try { const p = el.requestPointerLock && el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} });
  addEventListener('mousemove', e => { if (document.pointerLockElement !== el) return; st.yaw -= e.movementX * 0.0022; st.pitch = THREE.MathUtils.clamp(st.pitch - e.movementY * 0.0022, -1.5, 1.5); });
  let tl = null; el.addEventListener('touchstart', e => { const t = e.touches[e.touches.length - 1]; if (t.clientX > innerWidth / 2) tl = [t.clientX, t.clientY, t.identifier]; });
  el.addEventListener('touchmove', e => { for (const t of e.touches) if (tl && t.identifier === tl[2]) { st.yaw -= (t.clientX - tl[0]) * 0.006; st.pitch = THREE.MathUtils.clamp(st.pitch - (t.clientY - tl[1]) * 0.006, -1.5, 1.5); tl[0] = t.clientX; tl[1] = t.clientY; } });
  const gf = groundFn(o.terrain), ground = p => gf(p.x, p.z); st.pos.y = ground(st.pos);
  game.onUpdate(dt => { const sp = o.speed * (input.sprint ? o.sprint : 1); const f = new THREE.Vector3(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
    const w = f.multiplyScalar(input.y).add(r.multiplyScalar(input.x)); if (w.lengthSq() > 1) w.normalize();
    st.vel.x = w.x * sp; st.vel.z = w.z * sp; if (input.jump && st.onGround) { st.vel.y = o.jump; st.onGround = false; }
    st.vel.y -= o.gravity * dt; st.pos.addScaledVector(st.vel, dt); collide(st.pos, 0.4, o.colliders); collide(st.pos, 0.4, game.solids); if (st.pos.y < ground(st.pos) - 25) { st.pos.y = ground(st.pos) + 2; st.vel.set(0, 0, 0); } const gy = ground(st.pos); if (st.pos.y <= gy) { st.pos.y = gy; st.vel.y = 0; st.onGround = true; }
    game.camera.position.set(st.pos.x, st.pos.y + o.eye + (st.onGround ? Math.sin(game.time * 9) * 0.03 * Math.min(1, w.length()) : 0), st.pos.z); game.camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ'); });
  dbg(game, 'firstPerson', o, () => st.pos); return st;
}
/* driving: W/S gas and brake, A/D steer, Space handbrake; the camera chases the car */
export function drive(game, carObj, opt = {}) {
  initInput(); const o = Object.assign({ terrain: null, maxSpeed: 38, accel: 16, turn: 2.2, colliders: [], camDist: 9 }, opt); const st = { speed: 0, steer: 0 }; game.follow = carObj;
  const gf = groundFn(o.terrain), ground = p => gf(p.x, p.z);
  game.onUpdate(dt => { const gas = input.y; st.speed += gas * o.accel * dt * (gas * st.speed < 0 ? 2.2 : 1); st.speed *= 1 - dt * (input.jump ? 2.5 : 0.35); st.speed = THREE.MathUtils.clamp(st.speed, -o.maxSpeed * 0.35, o.maxSpeed);
    st.steer = THREE.MathUtils.lerp(st.steer, -input.x, 1 - Math.exp(-dt * 6)); carObj.rotation.y += st.steer * o.turn * dt * THREE.MathUtils.clamp(st.speed / 10, -1, 1);
    const prev = carObj.position.clone(); carObj.position.x += Math.sin(carObj.rotation.y) * st.speed * dt; carObj.position.z += Math.cos(carObj.rotation.y) * st.speed * dt;
    const before = carObj.position.clone(); collide(carObj.position, 1.6, o.colliders); collide(carObj.position, 1.6, game.solids); if (before.distanceTo(carObj.position) > 0.01) { st.speed *= -0.3; if (Math.abs(st.speed) > 2) sfx.play('hit'); }
    const y = ground(carObj.position); carObj.position.y = THREE.MathUtils.lerp(carObj.position.y, y, 1 - Math.exp(-dt * 12));
    const fy = ground({ x: carObj.position.x + Math.sin(carObj.rotation.y) * 1.8, z: carObj.position.z + Math.cos(carObj.rotation.y) * 1.8 }), by = ground({ x: carObj.position.x - Math.sin(carObj.rotation.y) * 1.8, z: carObj.position.z - Math.cos(carObj.rotation.y) * 1.8 }); carObj.rotation.x = -Math.atan2(fy - by, 3.6);
    for (const w of carObj.userData.wheels || []) w.children[0].rotation.x += st.speed * dt / 0.38;
    const cam = game.camera, want = carObj.position.clone().add(new THREE.Vector3(-Math.sin(carObj.rotation.y) * o.camDist, 3.5, -Math.cos(carObj.rotation.y) * o.camDist)); cam.position.lerp(want, 1 - Math.exp(-dt * 5)); cam.lookAt(carObj.position.clone().add(new THREE.Vector3(0, 1, 0))); });
  dbg(game, 'drive', o, () => carObj.position); return st;
}

/* ---------- effects: particles, collectibles ---------- */
export function particles(game) { const pool = []; const geo = new THREE.SphereGeometry(0.08, 6, 4);
  game.onUpdate(dt => { for (let i = pool.length - 1; i >= 0; i--) { const p = pool[i]; p.life -= dt; p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(0.01, p.life / p.max)); if (p.life <= 0) { game.scene.remove(p.m); pool.splice(i, 1); } } });
  return { burst(pos, o = {}) { const n = o.count || 24, c = o.color || 0xffd23f; const m = mat('glow', c); for (let i = 0; i < n; i++) { const me = new THREE.Mesh(geo, m); me.position.copy(pos); const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.3, Math.random() - 0.5).normalize().multiplyScalar((o.speed || 6) * (0.4 + Math.random())); const life = (o.life || 0.8) * (0.6 + Math.random() * 0.6); game.scene.add(me); pool.push({ m: me, v, life, max: life }); } } }; }
export function collectibles(game, opt = {}) { const o = Object.assign({ count: 20, terrain: null, area: 200, color: 0xffd23f, shape: 'coin', target: null, radius: 1.6, onCollect: null, seed: 11 }, opt), R = rand(o.seed), fx = particles(game), items = [];
  const geo = o.shape === 'gem' ? new THREE.OctahedronGeometry(0.6) : o.shape === 'star' ? new THREE.IcosahedronGeometry(0.6, 0) : new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24).rotateX(Math.PI / 2); const m = new THREE.MeshStandardMaterial({ color: o.color, emissive: o.color, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.25 });
  const place = it => { const p = o.terrain && o.terrain.spot ? o.terrain.spot(R) : new THREE.Vector3((R() - 0.5) * o.area, 0, (R() - 0.5) * o.area); it.position.set(p.x, p.y + 1.3, p.z); it.userData.y = p.y + 1.3; };
  for (let i = 0; i < o.count; i++) { const it = new THREE.Mesh(geo, m); it.castShadow = true; place(it); game.scene.add(it); items.push(it); }
  game.onUpdate((dt, t) => { for (const it of items) { if (!it.visible) continue; it.rotation.y += dt * 2.5; it.position.y = it.userData.y + Math.sin(t * 3 + it.id) * 0.2; if (o.target && it.position.distanceTo(o.target.position.clone().add(new THREE.Vector3(0, 1, 0))) < o.radius) { it.visible = false; fx.burst(it.position, { color: o.color }); sfx.play('coin'); o.onCollect && o.onCollect(it, items.filter(x => x.visible).length); } } });
  return { items, left: () => items.filter(x => x.visible).length, reset() { items.forEach(it => { it.visible = true; place(it); }); } }; }

/* ---------- sound effects made with code (Web Audio) ---------- */
let AC = null; const ac = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; };
addEventListener('pointerdown', () => ac(), { once: true }); addEventListener('keydown', () => ac(), { once: true });
function tone(f1, f2, dur, type = 'sine', vol = 0.25) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f1, a.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), a.currentTime + dur); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur); }
function hiss(dur, vol = 0.3, f = 1200) { const a = ac(); if (!a) return; const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = vol; s.buffer = b; s.connect(fl).connect(g).connect(a.destination); s.start(); }
export const sfx = { play(k) { ({ coin: () => { tone(880, 1320, 0.09, 'square', 0.12); setTimeout(() => tone(1320, 1760, 0.12, 'square', 0.12), 80); }, jump: () => tone(300, 620, 0.18, 'sine', 0.2), hit: () => { hiss(0.15, 0.4, 900); tone(160, 60, 0.15, 'square', 0.15); }, boom: () => { hiss(0.7, 0.6, 500); tone(120, 30, 0.6, 'sine', 0.4); }, shoot: () => { hiss(0.08, 0.3, 3000); tone(900, 200, 0.1, 'sawtooth', 0.12); }, win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.18, 'triangle', 0.2), i * 120)), lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, f * 0.95, 0.25, 'triangle', 0.2), i * 180)), click: () => tone(600, 600, 0.04, 'square', 0.08), whoosh: () => hiss(0.35, 0.25, 2500) }[k] || (() => {}))(); }, tone, noise: hiss };

/* ---------- HUD: score, timer, messages, health bar, title screen ---------- */
export function hud(game, opt = {}) {
  const css = document.createElement('style'); css.textContent = `.r3hud{position:fixed;top:12px;left:14px;right:14px;display:flex;gap:10px;flex-wrap:wrap;pointer-events:none;z-index:40;font:800 18px system-ui,sans-serif;color:#fff}.r3hud span{background:#0008;backdrop-filter:blur(6px);padding:6px 12px;border-radius:12px;text-shadow:0 1px 3px #000}.r3msg{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);font:900 clamp(26px,6vw,54px) system-ui;color:#fff;text-shadow:0 4px 18px #000c;pointer-events:none;z-index:41;text-align:center;transition:opacity .3s}.r3bar{width:180px;height:14px;background:#0008;border-radius:9px;overflow:hidden;padding:0!important}.r3bar i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#a3e635);transition:width .2s}.r3menu{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:radial-gradient(circle,#0006,#000b);z-index:60;color:#fff;font-family:system-ui;text-align:center;padding:20px}.r3menu h1{font-size:clamp(34px,8vw,72px);margin:0;letter-spacing:.02em;text-shadow:0 6px 30px #000}.r3menu p{max-width:520px;opacity:.9;margin:0;line-height:1.5}.r3menu button{font:900 22px system-ui;padding:14px 34px;border:0;border-radius:16px;background:linear-gradient(135deg,#f59e0b,#ef4444);color:#fff;cursor:pointer;box-shadow:0 10px 30px #0008}`;
  document.head.appendChild(css); const bar = document.createElement('div'); bar.className = 'r3hud'; document.body.appendChild(bar); const msg = document.createElement('div'); msg.className = 'r3msg'; document.body.appendChild(msg); const items = {}; let mt = 0;
  return { set(key, text) { if (!items[key]) { items[key] = document.createElement('span'); bar.appendChild(items[key]); } items[key].textContent = text; },
    bar(key, frac, label) { if (!items[key]) { items[key] = document.createElement('span'); items[key].className = 'r3bar'; items[key].innerHTML = '<i></i>'; bar.appendChild(items[key]); } items[key].firstChild.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%'; items[key].title = label || ''; },
    message(text, ms = 1800) { msg.textContent = text; msg.style.opacity = 1; clearTimeout(mt); if (ms > 0) mt = setTimeout(() => msg.style.opacity = 0, ms); },
    /* a title or game-over screen with a button; calls onPlay when pressed */
    menu(title, text, button = 'Play', onPlay) { const m = document.createElement('div'); m.className = 'r3menu'; m.innerHTML = `<h1></h1><p></p><button></button>`; m.querySelector('h1').textContent = title; m.querySelector('p').textContent = text || ''; const b = m.querySelector('button'); b.textContent = button; b.onclick = () => { m.remove(); game.paused = false; ac(); onPlay && onPlay(); }; document.body.appendChild(m); game.paused = true; return m; } };
}
/* handy: put an object on the ground */
export function placeOn(obj, terrainObj, x, z) { obj.position.set(x, groundFn(terrainObj)(x, z), z); return obj; }
