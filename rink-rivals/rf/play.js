/* Shared kit for the realistic 3D games that came after Dodge Clash:
   stage + HDR lighting, scanned props, mocap people, touch pads, name tags and the frame loop.
   Every game page keeps its own rules; this file only holds the parts they all repeat. */
import { $, LS, TEST, tone, noise, show, pay, boards, post, result, showBoards, joystick, keys, axis } from '../g3d.js';
import { makeStage, hash, clamp, lerp } from './engine.js';
import { THREE, loadKit, setEnvI, makeActor, driveActor, attach, buildStreet, AP } from './real.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export { $, LS, TEST, tone, noise, show, pay, boards, post, result, showBoards, keys, axis, THREE, hash, clamp, lerp, driveActor, attach, buildStreet, setEnvI, AP };

/* ?test pages collect errors for the automated play-tests */
if (TEST) { window.__errs = window.__errs || []; addEventListener('error', e => __errs.push(String(e.message) + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno)); addEventListener('unhandledrejection', e => __errs.push('rejected: ' + String(e.reason && e.reason.message || e.reason))); }
export const W = () => innerWidth, H = () => innerHeight;
export const touch = (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) || (typeof location !== 'undefined' && /[?&]touch\b/.test(location.search));
export const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

/* extra poses the new games need (limb directions in the body's own space: [out, up, forward]) */
Object.assign(AP, {
  kick: { thighR: [.05, -.35, 1], shinR: [0, -.25, 1], armL: [.75, .1, .35], armR: [.6, -.5, -.45], lean: -10 },
  plant: { thighR: [.1, -.9, -.4], shinR: [0, -.6, -.8], armL: [.6, -.2, .5], armR: [.5, -.3, -.6], lean: 6 },
  dive: { armR: [.35, 1, .25], foreR: [.15, 1, .1], armL: [.35, 1, .25], foreL: [.15, 1, .1], thighL: [.25, -1, .1] },
  keeper: { armR: [.75, .1, .45], foreR: [.3, .7, .4], armL: [.75, .1, .45], foreL: [.3, .7, .4], thighR: [.25, -1, .15], thighL: [.25, -1, .15], drop: .18, lean: 14 },
  shoot: { armR: [.15, 1, .35], foreR: [.05, 1, .3], armL: [.25, .9, .45], foreL: [-.1, .9, .4] },
  gather: { armR: [.25, .1, .9], foreR: [-.3, .7, .6], armL: [.25, .1, .9], foreL: [-.3, .7, .6], drop: .1 },
  slide: { thighR: [.1, -.25, 1], shinR: [0, -.2, 1], thighL: [.1, -.9, .3], shinL: [0, -.3, -1], armR: [.6, .2, -.6], armL: [.6, .3, .4], drop: .62, lean: -38 },
  sit: { thighR: [.08, -.08, 1], shinR: [0, -1, .05], thighL: [.08, -.08, 1], shinL: [0, -1, .05], armR: [.2, -1, .3], armL: [.2, -1, .3], drop: .46 },
  setStance: { thighR: [.1, -.7, .7], shinR: [0, -1, -.2], thighL: [.1, -.9, -.45], shinL: [0, -.2, -1], armR: [.15, -1, .1], armL: [.15, -1, .1], drop: .5, lean: 55 },
  dip: { lean: 30, armR: [.3, -.5, -.8], armL: [.3, -.5, -.8] },
  freeze: { armR: [.6, .4, .3], foreR: [.2, .9, .2], armL: [.5, -.6, -.2], thighR: [.1, -.75, .6], shinR: [0, -1, -.3], lean: 8 },
  sneak: { armR: [.35, -.4, .7], foreR: [-.2, .5, .8], armL: [.35, -.4, .7], foreL: [-.2, .5, .8], drop: .28, lean: 22 },
  tag: { armR: [.05, .15, 1], foreR: [0, .15, 1], lean: 12 },
});

/* ---------- boot: stage, people, lighting ---------- */
const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const PROPS = { lamp: 'opt/street_lamp_01.glb', bench: 'opt/modular_street_seating.glb', can: 'opt/metal_trash_can.glb', hydrant: 'opt/fire_hydrant.glb', car: 'opt/covered_car.glb' };
export async function boot(o = {}) {
  const st = makeStage($('gl'), W(), H()); st.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  st.bloom.strength = o.bloom ?? .28; st.bloom.threshold = .9;
  const { scene, camera, renderer } = st; camera.far = o.far || 400;
  /* phones held upright see a narrow slice, so widen the view there */
  const fit = () => { st.resize(W(), H()); camera.fov = H() > W() ? (o.fovTall || Math.min(78, (o.fov || 50) * 1.38)) : (o.fov || 50); camera.updateProjectionMatrix(); };
  addEventListener('resize', fit); fit(); st.startQuality();
  const steps = 2 + (o.props ? o.props.length : 0); let done = 0, kitP = 0;
  const prog = () => { const l = $('load'); if (l) l.dataset.p = Math.round(Math.min(.99, (kitP * 2 + done) / steps) * 100) + '%'; };
  const hdrP = new Promise((ok, no) => new RGBELoader().load('rf/a/' + (o.night ? 'night_half.hdr' : 'day_half.hdr'), h => { done++; prog(); ok(h); }, undefined, no));
  const propP = Promise.all((o.props || []).map(k => new Promise((ok, no) => gltf.load('rf/a/' + PROPS[k], g => { done++; prog(); ok([k, g]); }, undefined, no))));
  const [kit, hdr, props] = await Promise.all([o.people === false ? (kitP = 1, Promise.resolve({})) : loadKit(p => { kitP = p; prog(); }, { street: !!o.street, hdr: false }), hdrP, propP]);  // people:false skips the 4 MB of bodies (board games)
  for (const [k, g] of props) kit[k] = g;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(hdr).texture;
  if (o.sky) { scene.background = hdr; scene.backgroundIntensity = o.skyI ?? 1; } else scene.background = new THREE.Color(o.bg || '#0b0d18');
  renderer.toneMappingExposure = o.exposure ?? 1;
  const TL = new THREE.TextureLoader();
  const tx = (n, r = 1, s = r, srgb = false) => { const t = TL.load('rf/a/tex/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r, s); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const pbr = (name, r = 1, s = r, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: tx(name + '_Diffuse.jpg', r, s, true), normalMap: tx(name + '_nor_gl.jpg', r, s), roughnessMap: tx(name + '_Rough.jpg', r, s), roughness: 1 }, extra));
  const G = { st, scene, camera, renderer, kit, tx, pbr, hdr, envI: o.envI ?? .6 };
  G.ready = () => { setEnvI(scene, G.envI); st.warm().then(() => { const l = $('load'); if (l) l.remove(); }); };   // shaders are built while the loading screen is still up, so the game never freezes on its first frames
  return G;
}

/* a key light with soft shadows that can follow the action */
export function sun(G, { color = '#fff4e0', i = 2, pos = [6, 16, 8], size = 16, map = 2048 } = {}) {
  const L = new THREE.DirectionalLight(color, i); L.position.set(...pos); L.castShadow = true; L.shadow.mapSize.set(map, map);
  Object.assign(L.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 80 }); L.shadow.bias = -.0004; L.shadow.normalBias = .03;
  G.scene.add(L, L.target); L.off = new THREE.Vector3(...pos);
  L.follow = (x, z) => { L.position.set(x + L.off.x, L.off.y, z + L.off.z); L.target.position.set(x, 0, z); };
  return L;
}
export function clone(G, k, p = [0, 0, 0], ry = 0, s = 1, shadow = true) {
  const o = G.kit[k].scene.clone(true); o.position.set(p[0], p[1], p[2]); o.rotation.y = ry; o.scale.setScalar(s);
  o.traverse(c => { if (c.isMesh) { c.castShadow = shadow; c.receiveShadow = true; } }); G.scene.add(o); return o;
}
export function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
/* a wooden floor drawn plank by plank */
export function woodTex(rep = [3, 3], hue = 30) {
  return canvasTex(1024, 1024, (x) => { for (let r = 0; r < 32; r++) { let px = -hash(r) * 300; while (px < 1024) { const l = 180 + hash(px + r * 13) * 260; x.fillStyle = `hsl(${hue + hash(px * 3 + r) * 6},${45 + hash(px + r * 7) * 10}%,${52 + hash(px * 7 + r) * 10}%)`; x.fillRect(px, r * 32, l - 2, 30);
    for (let g = 0; g < 14; g++) { x.fillStyle = `rgba(90,50,20,${hash(g + px + r) * .12})`; x.fillRect(px, r * 32 + hash(g * 5 + px) * 30, l - 2, 1); } px += l; } } }, rep);
}
/* mowed grass with stripes */
export function grassTex(rep = [1, 1], stripes = 12) {
  return canvasTex(1024, 1024, (x, w, h) => { for (let i = 0; i < stripes; i++) { x.fillStyle = i % 2 ? '#3f7d2a' : '#4b8e31'; x.fillRect(0, i * h / stripes, w, h / stripes + 1); }
    for (let i = 0; i < 26000; i++) { const g = 30 + hash(i) * 60; x.fillStyle = `rgba(${g * .5},${g + 40},${g * .3},${.12 + hash(i + 7) * .2})`; x.fillRect(hash(i + 1) * w, hash(i + 2) * h, 1, 2 + hash(i + 3) * 3); } }, rep);
}

/* ---------- people ---------- */
export const SKIN = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'];
export const SHIRT = ['#2563eb', '#dc2626', '#f59e0b', '#16a34a', '#e5e7eb', '#7c3aed', '#0ea5e9', '#db2777'];
/* look: {base:'soldier'|'michelle'|'xbot', tint, glow, h} */
export function person(G, look = {}) {
  const base = look.base || 'soldier';
  const C = makeActor(G.scene, G.kit, { base, height: look.h || (base === 'michelle' ? 1.66 : base === 'xbot' ? 1.8 : 1.78), keepEmissive: base === 'xbot',
    paint(m) { if (base === 'xbot') { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? (look.glow || '#ff3b3b') : (look.tint || '#2a2d35')); m.metalness = .7; m.roughness = .3; if (j) { m.emissive = new THREE.Color(look.glow || '#ff2020'); m.emissiveIntensity = .7; } }
      else if (look.tint) m.color = new THREE.Color(look.tint); } });
  C.look = look; C._ph = hash(C.mats.length + Math.random() * 99) * 5; C._t = 0; return C;
}
/* walk/run/idle from speed, plus an optional pose on top; keeps each person's step phase smooth */
export function drive(C, dt, spd, pose = 'none', o = {}) {
  const clip = o.clip || (spd > 3.1 ? 'run' : spd > .35 ? 'walk' : 'idle');
  const rate = o.rate ?? (clip === 'run' ? spd / 5.2 : clip === 'walk' ? Math.max(.7, spd / 1.45) : 1);
  C._ph += dt * rate; C._t += dt;
  driveActor(C, { clip, t: C._t, ct: C._ph, pose, pw: o.pw ?? 1, look: o.look, talk: o.talk });
}
/* a team-colored ring under someone's feet */
export function ring(G, color, r = .5) { const m = new THREE.Mesh(new THREE.RingGeometry(r * .8, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .012; G.scene.add(m); return m; }

/* a crowd of simple instanced fans for stands: spots = [[x,y,z], ...] */
export function crowd(G, spots) {
  const n = spots.length, body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.19, .38, 4, 8), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .8 }), n),
    head = new THREE.InstancedMesh(new THREE.SphereGeometry(.15, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .6 }), n), c = new THREE.Color(), M = new THREE.Matrix4();
  spots.forEach((s, i) => { body.setColorAt(i, c.set(SHIRT[Math.floor(hash(i * 3.1) * SHIRT.length)])); head.setColorAt(i, c.set(SKIN[Math.floor(hash(i * 5.7) * SKIN.length)])); });
  body.castShadow = true; G.scene.add(body, head); let cheer = 0;
  const F = { cheer(s = 1.5) { cheer = Math.max(cheer, s); }, update(t, dt) { cheer = Math.max(0, cheer - dt);
    spots.forEach((s, i) => { const ph = hash(i * 9.3) * 6, j = cheer > 0 ? Math.abs(Math.sin(t * 9 + ph)) * .25 : Math.sin(t * 1.5 + ph) * .02; body.setMatrixAt(i, M.makeTranslation(s[0], s[1] + j, s[2])); head.setMatrixAt(i, M.makeTranslation(s[0], s[1] + .5 + j, s[2])); });
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true; } };
  F.update(0, 0); return F;
}
/* stands: rows of benches with fans, along x (dir 'x') or z, facing the field */
export function stands(G, { x0, x1, z, y0 = .4, rows = 4, side = 1, along = 'x', gap = .62, fill = .8 }) {
  const bm = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: .7 }), spots = [], L = x1 - x0;
  for (let r = 0; r < rows; r++) { const d = z + side * r * .9, y = y0 + r * .55, b = new THREE.Mesh(along === 'x' ? new THREE.BoxGeometry(L, .1, .85) : new THREE.BoxGeometry(.85, .1, L), bm);
    if (along === 'x') b.position.set((x0 + x1) / 2, y, d); else b.position.set(d, y, (x0 + x1) / 2); b.castShadow = b.receiveShadow = true; G.scene.add(b);
    const riser = new THREE.Mesh(along === 'x' ? new THREE.BoxGeometry(L, y, .85) : new THREE.BoxGeometry(.85, y, L), new THREE.MeshStandardMaterial({ color: '#374151', roughness: .9 })); riser.position.copy(b.position); riser.position.y = y / 2 - .05; G.scene.add(riser);
    for (let a = x0 + .4; a < x1 - .3; a += gap) if (hash(a * 7.7 + r * 31) < fill) spots.push(along === 'x' ? [a + (hash(a + r) - .5) * .1, y + .45, d] : [d, y + .45, a + (hash(a + r) - .5) * .1]); }
  return crowd(G, spots);
}

/* ---------- screen bits ---------- */
export function tags() { const box = $('tags'), v = new THREE.Vector3();
  return { make(cls) { const d = document.createElement('div'); d.className = 'tg' + (cls ? ' ' + cls : ''); box.appendChild(d); return d; },
    place(el, camera, x, y, z, text, color, edge) { v.set(x, y, z).project(camera); const off = v.z > 1; el.style.display = off || !text ? 'none' : ''; if (off || !text) return; let px = (v.x * .5 + .5) * W(), py = (-v.y * .5 + .5) * H(); if (edge) { const cx = Math.min(W() - 24, Math.max(24, px)), cy = Math.min(H() - 150, Math.max(70, py)); el.classList.toggle('edge', cx !== px || cy !== py); px = cx; py = cy; } el.style.left = px + 'px'; el.style.top = py + 'px'; if (el.textContent !== text) el.textContent = text; if (color) el.style.color = color; } }; }
/* left joystick (optional) + big round action buttons on the right; buttons: [{id,label,color,big,onDown,onUp}] */
export function pads({ stick = true, buttons = [] } = {}) {
  const P = { joy: { x: 0, y: 0 }, held: {} }; let pd = null, acts = null;
  if (stick) { pd = document.createElement('div'); pd.id = 'pads'; pd.innerHTML = '<div id="joy"><div id="nub"></div></div>'; document.body.appendChild(pd); P.joy = joystick($('joy'), $('nub'), 50); }
  if (buttons.length) { acts = document.createElement('div'); acts.id = 'acts'; document.body.appendChild(acts);
    for (const b of buttons) { const e = document.createElement('button'); e.className = 'ab' + (b.big ? ' big' : ''); e.id = b.id; e.innerHTML = b.label; e.style.background = b.color || '#0b1220cc'; acts.appendChild(e);
      e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); P.held[b.id] = true; e.classList.add('on'); b.onDown && b.onDown(); });
      const up = ev => { if (!P.held[b.id]) return; P.held[b.id] = false; e.classList.remove('on'); b.onUp && b.onUp(); }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('pointerleave', up); } }
  P.show = on => { if (pd) pd.style.display = on && touch ? 'block' : 'none'; if (acts) acts.style.display = on && touch ? 'flex' : 'none'; };
  P.show(false);
  /* movement from keys + stick, at most length 1 */
  P.move = () => { const a = axis(); let x = a.x + P.joy.x, y = a.y + P.joy.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y, l: Math.min(1, l) }; };
  return P;
}
/* swipe detection on the canvas (runner-style games) */
export function swipes(el, cb) { let sx = 0, sy = 0, on = false, used = false;
  el.addEventListener('pointerdown', e => { on = true; used = false; sx = e.clientX; sy = e.clientY; });
  el.addEventListener('pointermove', e => { if (!on || used) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) > 32) { used = true; cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); } });
  const up = () => { if (on && !used) cb('tap'); on = false; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { on = false; }); }
export function menu(on) { $('menu').style.display = on ? '' : 'none'; const h = $('hud'); if (h) h.style.display = on ? 'none' : ''; }
export function difficulty(def = 'normal', cb) { let d = LS.get(cb + 'Diff', def);
  const mark = () => { for (const o of document.querySelectorAll('[data-d]')) o.style.outline = o.dataset.d === d ? '3px solid #fde047' : ''; };
  for (const b of document.querySelectorAll('[data-d]')) b.onclick = () => { d = b.dataset.d; LS.set(cb + 'Diff', d); mark(); tone(600, .05); };
  mark(); return () => d; }
/* simple background music: a looping pattern of notes until stop() */
export function tune(notes, bpm = 120, type = 'triangle', v = .035) { let i = 0, iv = null;
  return { play() { if (iv) return; const step = 60 / bpm / 2 * 1000; iv = setInterval(() => { const n = notes[i++ % notes.length]; if (n) { tone(n, .22, type, v); if (i % 4 === 1) tone(n / 2, .3, 'sine', v * .8); } }, step); },
    stop() { clearInterval(iv); iv = null; }, get on() { return !!iv; } }; }

/* ---------- loop ---------- */
export function run(G, step) { let last = performance.now();
  function f(now) { requestAnimationFrame(f); const dt = Math.min(.033, Math.max(0, (now - last) / 1000)); last = now; try { step(dt); } catch (e) { console.error(e); if (TEST) __errs.push('step: ' + e.message); } G.st.render(); }
  requestAnimationFrame(f); }
/* push p out of round obstacles [{x,z,r}] and keep it inside a box */
export function collide(p, obst, r = .35, box) { for (const o of obst) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
  if (box) { p.x = clamp(p.x, box[0] + r, box[1] - r); p.z = clamp(p.z, box[2] + r, box[3] - r); } }
/* turn a camera-relative stick into world x/z, given the camera's yaw */
export function camRel(m, camera) { const f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize(); const r = new THREE.Vector3(-f.z, 0, f.x); return { x: r.x * m.x - f.x * m.y, z: r.z * m.x - f.z * m.y }; }
