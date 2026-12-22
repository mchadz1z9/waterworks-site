/* Rival Studios "real" engine: photo-scanned CC0 city pieces (Poly Haven), HDR night lighting,
   and skinned human characters on the standard Mixamo skeleton with motion-capture clips.
   Like engine.js, everything is a pure function of movie time T. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, lerp, hash, ease } from './engine.js';
export { THREE };
const D2R = Math.PI / 180, A = 'rf/a/';

/* ---------------- loading ---------------- */
const gl = new GLTFLoader(), texL = new THREE.TextureLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
const load = (u) => new Promise((ok, no) => gl.load(A + u, ok, undefined, no));
export async function loadKit(onProgress = () => {}, opts = {}) {
  // bodies always load (their animations are shared); the street set only when the game builds a street
  // opt/ holds meshopt-compressed copies of the same models (about half the download); the originals stay for the movie tools
  const list = { soldier: 'opt/Soldier.glb', michelle: 'opt/Michelle.glb', xbot: 'opt/Xbot.glb' };
  if (opts.street !== false) Object.assign(list, { facade: 'opt/modular_urban_apartments_facade.glb', lamp: 'opt/street_lamp_01.glb',
    hydrant: 'opt/fire_hydrant.glb', can: 'opt/metal_trash_can.glb',
    car: 'opt/covered_car.glb', bench: 'opt/modular_street_seating.glb' });
  const kit = {}; let n = 0; const keys = Object.keys(list);
  await Promise.all(keys.map(async k => { kit[k] = await load(list[k]); onProgress(++n / (keys.length + 1)); }));
  if (opts.hdr !== false) kit.hdr = await new Promise((ok, no) => new RGBELoader().load(A + 'night_half.hdr', ok, undefined, no)); onProgress(1);
  // the scanned road barrier is ~61k triangles; swap in a same-size low-poly Jersey barrier with the scanned concrete texture
  // (its measured size is used directly, so the 3.6 MB scan is never downloaded)
  { const bb = new THREE.Box3(new THREE.Vector3(-.7746, -.0084, -.2947), new THREE.Vector3(.7707, .8226, .344)), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), alongX = sz.x >= sz.z;
    const L = Math.max(sz.x, sz.z), w = Math.min(sz.x, sz.z) / 2, h = sz.y, sh = new THREE.Shape();
    sh.moveTo(-w, 0); sh.lineTo(w, 0); sh.lineTo(w, h * .1); sh.lineTo(w * .45, h * .34); sh.lineTo(w * .3, h); sh.lineTo(-w * .3, h); sh.lineTo(-w * .45, h * .34); sh.lineTo(-w, h * .1); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }); g.translate(0, 0, -L / 2); if (alongX) g.rotateY(Math.PI / 2); g.translate(c.x, bb.min.y, c.z);
    const m = pbr('concrete_pavement', [.6, .6]); m.color = new THREE.Color('#c9c4bb'); const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; const sc = new THREE.Group(); sc.add(mesh); kit.barrier = { scene: sc }; }
  // every Mixamo clip we have, keyed by name (they all share the mixamorig skeleton)
  // every mocap clip, retargeted onto every body (they differ in bone axes, so we go through world space)
  const BASES = ['soldier', 'xbot', 'michelle'], srcClips = [];
  for (const k of BASES) for (const c of kit[k].animations) if (!/tpose/i.test(c.name)) srcClips.push([k, c]);
  kit.clipsFor = {}; for (const t of BASES) { kit.clipsFor[t] = {}; for (const [s, c] of srcClips) if (s === t) kit.clipsFor[t][c.name.toLowerCase()] = c; for (const [s, c] of srcClips) if (s !== t && !kit.clipsFor[t][c.name.toLowerCase()]) kit.clipsFor[t][c.name.toLowerCase()] = retarget(kit, s, t, c); }
  return kit;
}
function pbr(name, rep) {
  const t = (s, srgb) => { const x = texL.load(A + 'tex/' + name + '_' + s + '.jpg'); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rep[0], rep[1]); x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  return new THREE.MeshStandardMaterial({ map: t('Diffuse', 1), normalMap: t('nor_gl'), roughnessMap: t('Rough'), aoMap: t('AO'), roughness: 1, metalness: 0 });
}

/* ---------------- stage lighting from the HDR ---------------- */
export function lightStage(st, kit, { envI = .55, exposure = .9 } = {}) {
  const pm = new THREE.PMREMGenerator(st.renderer); kit.hdr.mapping = THREE.EquirectangularReflectionMapping;
  st.scene.environment = pm.fromEquirectangular(kit.hdr).texture; st.scene.environmentIntensity = envI;
  st.renderer.toneMappingExposure = exposure; st.envI = envI;
}
/* three r160 has no scene.environmentIntensity, so set it on every material */
export function setEnvI(scene, v) { scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if ('envMapIntensity' in m) m.envMapIntensity = v; }); }

/* ---------------- a real street ---------------- */
function piece(kit, name) { let o = null; kit.facade.scene.traverse(c => { if (c.name === name && c.isMesh) o = c; }); if (o && o.userData.o && !o.userData.baked) unquant(o); return o; }
/* the compressed facade stores each piece's vertices squeezed into a small box, with a matching scale on its node;
   the street reuses raw piece geometry, so put the original-size vertices back (extras.o = the node's original transform) */
function unquant(o) {
  const q = o.userData.o, O = q.m ? new THREE.Matrix4().fromArray(q.m) : new THREE.Matrix4().compose(new THREE.Vector3(...q.t), new THREE.Quaternion(...q.r), new THREE.Vector3(...q.s));
  o.updateMatrix(); const M = O.clone().invert().multiply(o.matrix), g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(o.geometry.attributes)) {
    const n = a.itemSize, f = new Float32Array(a.count * n), get = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a[get[c]](i);
    g.setAttribute(k, new THREE.BufferAttribute(f, n));
  }
  if (o.geometry.index) g.setIndex(o.geometry.index); for (const gr of o.geometry.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.applyMatrix4(M); o.geometry = g; o.userData.baked = 1;
}
function instanced(scene, src, mats) {
  const im = new THREE.InstancedMesh(src.geometry, src.material, mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; scene.add(im); return im;
}
function cloneAt(scene, gltf, p, ry = 0, s = 1) { const o = gltf.scene.clone(true); o.position.set(p[0], p[1], p[2]); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } }); scene.add(o); return o; }

/* buildStreet: a street running along z from z0 to z1, facades on both sides at |x| = half */
export function buildStreet(scene, kit, { z0 = -90, z1 = 40, half = 11, floors = 5 } = {}) {
  const S = { lights: [], winMats: [], lampBulbs: [] };
  const len = z1 - z0;
  // road + sidewalks
  const road = new THREE.Mesh(new THREE.PlaneGeometry(2 * (half - 3.2), len + 40), pbr('asphalt_02', [3, (len + 40) / 6]));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, (z0 + z1) / 2); road.receiveShadow = true; scene.add(road);
  road.geometry.setAttribute('uv2', road.geometry.attributes.uv);
  const lineM = new THREE.MeshStandardMaterial({ color: '#d9b43a', roughness: .7 });
  for (const x of [-.12, .12]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.1, len + 40), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, .006, (z0 + z1) / 2); l.receiveShadow = true; scene.add(l); }
  const swM = pbr('concrete_pavement', [1.5, (len + 40) / 3]);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, .18, len + 40), swM); sw.position.set(s * (half - 1.6), .09, (z0 + z1) / 2); sw.receiveShadow = true; scene.add(sw);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(.25, .2, len + 40), new THREE.MeshStandardMaterial({ color: '#8b8b86', roughness: .8 })); curb.position.set(s * (half - 3.2), .1, (z0 + z1) / 2); curb.receiveShadow = true; scene.add(curb); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#16171b', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; ground.receiveShadow = true; scene.add(ground);
  // facades: 3 m bays, 3 m floors, from the Poly Haven modular kit (instanced, so it stays fast)
  const P = n => piece(kit, n);
  const kinds = { wallW: P('wall_window_centered_large_01'), winW: P('window_centered_large_01'), wallD: P('wall_window_centered_double_01'), winD: P('window_centered_double_01'),
    wallS: P('wall_window_centered_small_01'), winS: P('window_centered_small_01'), wallDoor: P('wall_door_centered_large_01'), door: P('door_centered_large_01'),
    base: P('base_standard_01'), cornice: P('cornice_standard_standard_01'), crown: P('crown_standard_standard_01'), pier: P('wall_pier_standard_01') };
  const mats = {};
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  // instanced per 30 m block and side, so blocks off screen get culled
  const put = (k, x, y, z, ry) => { q.setFromAxisAngle(Y, ry); const key = k + '|' + Math.sign(x) + '|' + Math.floor((z - z0) / 30); (mats[key] = mats[key] || []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, one)); };
  const lit = [];  // window glow quads
  for (const s of [-1, 1]) {
    // walls face the street: kit pieces span x in [-3,0] and face +z, so rotate them to face across the street
    const ry = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    let bld = 0;
    for (let z = z0; z < z1; z += 3) {
      const bay = Math.round((z - z0) / 3); if (bay % 6 === 0) bld++;
      const style = ['W', 'D', 'S'][(bld * 7) % 3], fl = floors + ((bld * 5) % 3);
      const zz = s < 0 ? z : z + 3; // keep each bay covering [z, z+3]
      const x = s * half;
      for (let f = 0; f < fl; f++) {
        const y = .18 + f * 3;
        if (f === 0) { if (bay % 6 === 2) { put('wallDoor', x, y, zz, ry); put('door', x, y, zz, ry); } else { put('wall' + style, x, y, zz, ry); put('win' + style, x, y, zz, ry); } put('base', x, .18, zz, ry); }
        else { put('wall' + style, x, y, zz, ry); put('win' + style, x, y, zz, ry); }
        lit.push([x - s * .25, y + 1.3, zz + (s < 0 ? 1.5 : -1.5), s, hash(bay * 13 + f * 7 + s * 3)]);
      }
      put('cornice', x, .18 + fl * 3, zz, ry); put('crown', x, .18 + fl * 3 + .6, zz, ry);
      if (bay % 6 === 0) for (let f = 0; f < fl; f++) put('pier', x, .18 + f * 3, zz + (s < 0 ? 0 : -3), ry);
    }
    // a big dark block behind the facade so roofs and sides read as solid buildings
    const back = new THREE.Mesh(new THREE.BoxGeometry(30, 24, len), new THREE.MeshStandardMaterial({ color: '#1d1e24', roughness: .9 })); back.position.set(s * (half + 15.2), 12, (z0 + z1) / 2); back.castShadow = back.receiveShadow = true; scene.add(back);
  }
  for (const key in mats) { const k = key.split('|')[0]; if (kinds[k] && mats[key] && mats[key].length) { const im = instanced(scene, kinds[k], mats[key]); im.castShadow = false; im.computeBoundingSphere(); } }
  // lit rooms behind the glass: warm/cool emissive cards, some dark
  const cardM = new THREE.MeshBasicMaterial({ color: '#fff' });
  const cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.9, 2.0), cardM, lit.length); const cc = new THREE.Color();
  lit.forEach((w, i) => { q.setFromAxisAngle(Y, w[3] < 0 ? Math.PI / 2 : -Math.PI / 2); m4.compose(new THREE.Vector3(w[0] + w[3] * .45, w[1], w[2]), q, one); cards.setMatrixAt(i, m4);
    const r = w[4]; cc.set(r < .35 ? '#050506' : ['#ffcf8a', '#ffe2b5', '#cfe3ff', '#ffb070'][Math.floor(r * 40) % 4]).multiplyScalar(r < .35 ? 1 : .5 + r * .6); cards.setColorAt(i, cc); });
  cards.instanceColor.needsUpdate = true; scene.add(cards); S.cards = cards; S.cardM = cardM;
  // street furniture
  for (let z = z0 + 6, i = 0; z < z1; z += 14, i++) for (const s of [-1, 1]) {
    const lp = cloneAt(scene, kit.lamp, [s * (half - 3.0), .18, z + (s > 0 ? 7 : 0)], s < 0 ? Math.PI / 2 : -Math.PI / 2); lp.traverse(c => { if (c.isMesh) c.castShadow = false; });
    if (i % 2 === 0) { const L = new THREE.PointLight('#ffcf8a', 420, 26, 2); L.position.set(s * (half - 4.3), 5.6, z + (s > 0 ? 7 : 0)); scene.add(L); S.lights.push(L); }
    if ((i + (s > 0)) % 3 === 0) cloneAt(scene, kit.hydrant, [s * (half - 2.7), .18, z + 3], hash(i) * 6);
    if ((i + (s > 0)) % 3 === 1) cloneAt(scene, kit.can, [s * (half - 2.6), .18, z + 4], hash(i + 3) * 6);
    if ((i + (s > 0)) % 4 === 2) cloneAt(scene, kit.bench, [s * (half - 1.0), .18, z + 2], s < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const [x, z, r] of [[-6.2, -20, .02], [6.1, -48, 3.1], [-6.3, 12, -.03], [6.0, 22, 3.16]]) cloneAt(scene, kit.car, [x, 0, z], r);
  return S;
}

/* ---------------- characters on the Mixamo skeleton ---------------- */
const BONES = { hips: 'Hips', spine: 'Spine', spine1: 'Spine1', chest: 'Spine2', neck: 'Neck', head: 'Head',
  shL: 'LeftArm', elL: 'LeftForeArm', handL: 'LeftHand', shR: 'RightArm', elR: 'RightForeArm', handR: 'RightHand',
  hipL: 'LeftUpLeg', knL: 'LeftLeg', footL: 'LeftFoot', hipR: 'RightUpLeg', knR: 'RightLeg', footR: 'RightFoot', clavL: 'LeftShoulder', clavR: 'RightShoulder' };
/* cfg: {base:'soldier'|'michelle'|'xbot', tint, tint2, emissive, height, cape, extras(c)} */
export function makeActor(scene, kit, cfg) {
  const src = kit[cfg.base || 'soldier'], root = SkeletonUtils.clone(src.scene), g = new THREE.Group(); g.add(root); scene.add(g);
  if ((cfg.base || 'soldier') === 'soldier') root.rotation.y = Math.PI;
  const C = { g, root, cfg, b: {}, mats: [] };
  root.traverse(o => { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const m = o.material.clone(); o.material = m; C.mats.push(m);
    if (m.emissive && !cfg.keepEmissive) { m.emissive.set('#000'); m.emissiveMap = null; }
    if (cfg.paint) cfg.paint(m, o); else if (cfg.tint) { m.color = new THREE.Color(cfg.tint); }
    if (m.metalness !== undefined && cfg.metal !== undefined) m.metalness = cfg.metal; if (cfg.rough !== undefined) m.roughness = cfg.rough; }
    if (o.isBone) { for (const k in BONES) if (o.name.replace('mixamorig:', '').replace('mixamorig', '') === BONES[k]) C.b[k] = o; } });
  // scale to the wanted height (Soldier/Michelle/X Bot are ~1.8 m once loaded)
  // scale to the wanted height using the skeleton itself (head top to feet, in the bind pose)
  root.updateMatrixWorld(true); const hb = bone(root, 'HeadTop_End'), fb = bone(root, 'LeftToeBase'), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const h0 = hb && fb ? hb.getWorldPosition(v1).y - fb.getWorldPosition(v2).y + .06 : 1.8; root.scale.multiplyScalar((cfg.height || 1.8) / h0);
  C.mixer = new THREE.AnimationMixer(root); C.act = {}; const clips = kit.clipsFor[cfg.base || 'soldier'];
  for (const k in clips) { const a = C.mixer.clipAction(clips[k]); a.enabled = true; a.setEffectiveWeight(0); a.play(); C.act[k] = a; }
  C.rest = {}; for (const k in C.b) C.rest[k] = C.b[k].quaternion.clone();
  if (cfg.extras) cfg.extras(C);
  return C;
}
const bname = n => n.replace(/^mixamorig:?/, '');
function bone(root, n) { let o = null; root.traverse(c => { if (c.isBone && bname(c.name) === n) o = c; }); return o; }
/* retarget clip from base s to base t: world-space rotation deltas from each bind pose, baked at 30 fps */
function retarget(kit, s, t, clip) {
  const S = SkeletonUtils.clone(kit[s].scene), T = SkeletonUtils.clone(kit[t].scene);
  // put both skeletons in a T-pose first (their own TPose clip if they have one), so 'rest' means the same thing
  const tpose = (base, root) => { const c = kit[base].animations.find(a => /tpose/i.test(a.name)); if (c) { const m = new THREE.AnimationMixer(root); m.clipAction(c).play(); m.setTime(0); } };
  tpose(s, S); tpose(t, T); S.updateMatrixWorld(true); T.updateMatrixWorld(true);
  const sb = {}, tb = {}, order = []; S.traverse(c => { if (c.isBone) sb[bname(c.name)] = c; }); T.traverse(c => { if (c.isBone) { tb[bname(c.name)] = c; order.push(c); } });
  const wq = o => o.getWorldQuaternion(new THREE.Quaternion());
  const restS = {}, restT = {}, restTP = {}; for (const k in sb) restS[k] = wq(sb[k]); for (const k in tb) { restT[k] = wq(tb[k]); restTP[k] = tb[k].parent ? wq(tb[k].parent) : new THREE.Quaternion(); }
  const hipS = sb.Hips.position.clone(), hipT = tb.Hips.position.clone(), r = hipT.y / (hipS.y || 1);
  // the rigs may face different ways: measure each one's left-arm direction and turn the deltas to match
  const armDir = (b) => b.LeftForeArm.getWorldPosition(new THREE.Vector3()).sub(b.LeftArm.getWorldPosition(new THREE.Vector3()));
  const as = armDir(sb), at = armDir(tb), yaw = Math.atan2(at.x, at.z) - Math.atan2(as.x, as.z);
  const Fq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), Fi = Fq.clone().invert();
  const hipFlip = Math.round(Math.cos(yaw));
  const mx = new THREE.AnimationMixer(S); mx.clipAction(clip).play();
  const fps = 30, n = Math.max(2, Math.ceil(clip.duration * fps) + 1), times = new Float32Array(n), qv = {}, hp = new Float32Array(n * 3);
  for (const o of order) qv[bname(o.name)] = new Float32Array(n * 4);
  const tw = {}, d = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const tt = Math.min(clip.duration, i / fps); times[i] = tt; mx.setTime(tt); S.updateMatrixWorld(true);
    for (const o of order) { const k = bname(o.name); let w;
      if (sb[k]) { d.copy(wq(sb[k])).multiply(restS[k].clone().invert()); d.premultiply(Fq).multiply(Fi); w = d.clone().multiply(restT[k]); } else w = null;
      const pk = o.parent && o.parent.isBone ? bname(o.parent.name) : null; const pw = pk && tw[pk] ? tw[pk] : restTP[k];
      if (!w) w = pw.clone().multiply(o.quaternion);
      tw[k] = w; q.copy(pw).invert().multiply(w); q.toArray(qv[k], i * 4); }
    const hs = sb.Hips.position; hp[i * 3] = hipT.x + (hs.x - hipS.x) * r * hipFlip; hp[i * 3 + 1] = hipT.y + (hs.y - hipS.y) * r; hp[i * 3 + 2] = hipT.z + (hs.z - hipS.z) * r * hipFlip; }
  const tracks = []; for (const o of order) tracks.push(new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', times, qv[bname(o.name)]));
  tracks.push(new THREE.VectorKeyframeTrack(tb.Hips.name + '.position', times, hp));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/* attach a mesh to a bone, in the bone's local space but sized in metres */
export function attach(C, bone, obj, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const b = C.b[bone]; const s = 1 / b.getWorldScale(new THREE.Vector3()).x; const w = new THREE.Group(); w.scale.setScalar(s); w.add(obj); obj.position.set(pos[0], pos[1], pos[2]); obj.rotation.set(rot[0], rot[1], rot[2]); b.add(w); return obj;
}

/* poses are added on top of the mocap clip as extra bone rotations (degrees, bone-local) */
/* ---------------- poses: limb directions in the character's own space ----------------
   each limb: [out, up, forward] where "out" is away from the body on that side.
   arm = upper arm, fore = forearm, thigh, shin. Missing limbs keep the mocap motion. */
export const AP = {
  none: {},
  point: { armR: [.12, .12, 1], foreR: [.05, .1, 1] },
  wave: { armR: [.85, .55, .1], foreR: [.1, 1, .15], wave: 1 },
  fistUp: { armR: [.12, 1, .12], foreR: [0, 1, .05] },
  swordUp: { armR: [.12, 1, .12], foreR: [0, 1, .05] },
  cheer: { armR: [.5, 1, .15], foreR: [.2, 1, .1], armL: [.5, 1, .15], foreL: [.2, 1, .1] },
  ready: { armR: [.3, -.5, .55], foreR: [-.35, .45, .8], armL: [.3, -.5, .55], foreL: [-.35, .45, .8], thighR: [.15, -1, .25], thighL: [.15, -1, -.15], drop: .06 },
  punch: { armR: [-.05, .05, 1], foreR: [-.05, .05, 1], armL: [.3, -.5, .55], foreL: [-.35, .45, .8], lean: 10 },
  windup: { armR: [.65, -.1, -.6], foreR: [.1, .7, .5], armL: [.3, -.3, .7], foreL: [-.2, .4, .9], lean: -5 },
  cast: { armR: [.18, .05, 1], foreR: [.12, .08, 1], armL: [.18, .05, 1], foreL: [.12, .08, 1] },
  castR: { armR: [.1, .08, 1], foreR: [.05, .1, 1] },
  castUp: { armR: [.2, 1, .3], foreR: [.1, 1, .3], armL: [.2, 1, .3], foreL: [.1, 1, .3] },
  block: { armR: [.45, .05, .65], foreR: [-.65, .6, .3], armL: [.45, .05, .65], foreL: [-.65, .6, .3] },
  hit: { armR: [.85, .35, -.25], foreR: [.6, .6, .1], armL: [.85, .35, -.25], foreL: [.6, .6, .1], lean: -18 },
  scared: { armR: [.4, -.25, .6], foreR: [-.2, .9, .45], armL: [.4, -.25, .6], foreL: [-.2, .9, .45], lean: -6 },
  reach: { armR: [.1, .45, 1], foreR: [.05, .45, 1] },
  carry: { armR: [.25, -.3, .9], foreR: [-.45, .2, .9], armL: [.25, -.3, .9], foreL: [-.45, .2, .9] },
  fly: { armR: [.1, 1, .25], foreR: [.05, 1, .2], armL: [.35, -.95, -.1], foreL: [.2, -1, 0], thighR: [.05, -1, -.15], shinR: [0, -1, -.4] },
  sword: { armR: [.25, -.8, .35], foreR: [.05, .15, 1] },
  handsHips: { armR: [.75, -.6, -.1], foreR: [-.7, -.2, .3], armL: [.75, -.6, -.1], foreL: [-.7, -.2, .3] },
  kneel: { thighR: [.05, -.05, 1], shinR: [0, -1, 0], thighL: [.08, -1, .12], shinL: [0, -.05, -1], drop: .5, lean: 8 },
  land: { thighR: [.25, -.25, 1], shinR: [0, -1, -.25], thighL: [.25, -.3, .95], shinL: [0, -1, -.3], armR: [.6, -.5, .3], armL: [.6, -.5, .3], drop: .55, lean: 25 },
  frozen: { armR: [.3, .2, .9], foreR: [.1, .4, .9], armL: [.6, -.3, -.6], foreL: [.3, .2, -.9], thighR: [.1, -.7, .7], shinR: [0, -1, -.3], thighL: [.1, -.9, -.4], shinL: [0, -.6, -.8], lean: 14 },
  hold: { armR: [.3, -.4, .75], foreR: [0, .3, 1] },
  give: { armR: [.15, -.2, 1], foreR: [.05, 0, 1] },
  sad: { lean: 12, head: 20 },
};
const LIMB = { armR: ['shR', 'elR', -1], foreR: ['elR', 'handR', -1], armL: ['shL', 'elL', 1], foreL: ['elL', 'handL', 1], thighR: ['hipR', 'knR', -1], shinR: ['knR', 'footR', -1], thighL: ['hipL', 'knL', 1], shinL: ['knL', 'footL', 1] };
const ORDER = ['armR', 'foreR', 'armL', 'foreL', 'thighR', 'shinR', 'thighL', 'shinL'];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _p = new THREE.Quaternion(), _I = new THREE.Quaternion(), _gq = new THREE.Quaternion();
function aim(C, b, c, dirW, w) {
  const B = C.b[b], Ch = C.b[c]; if (!B || !Ch || w <= 0) return;
  B.getWorldPosition(_a); Ch.getWorldPosition(_b); const cur = _b.sub(_a).normalize();
  _q.setFromUnitVectors(cur, dirW); if (w < 1) _q.slerpQuaternions(_I, _q, w);
  B.getWorldQuaternion(_w); _w.premultiply(_q); B.parent.getWorldQuaternion(_p); B.quaternion.copy(_p.invert().multiply(_w)); B.updateMatrixWorld(true);
}
function turnW(C, bn, axisW, ang) { const B = C.b[bn]; if (!B || !ang) return; B.getWorldQuaternion(_w); _q.setFromAxisAngle(axisW, ang); _w.premultiply(_q); B.parent.getWorldQuaternion(_p); B.quaternion.copy(_p.invert().multiply(_w)); B.updateMatrixWorld(true); }
function applyPose(C, P, w) {
  if (!P || w <= 0) return; C.g.getWorldQuaternion(_gq);
  const right = _b.set(-1, 0, 0).applyQuaternion(_gq).clone();
  if ((P.hip || P.roll) && C.b.hips) { const h = C.b.hips; if (!C._hq0) C._hq0 = h.quaternion.clone(); else h.quaternion.copy(C._hq0); h.updateMatrixWorld(true); } // start from the clip's hips every frame
  if (P.hip) turnW(C, 'hips', right, -P.hip * D2R * w);
  if (P.roll) { const fw = _a.set(0, 0, 1).applyQuaternion(_gq).clone(); turnW(C, 'hips', fw, P.roll * D2R * w); }
  if (P.lean) turnW(C, 'spine1', right, -P.lean * D2R * w);
  if (P.head) turnW(C, 'neck', right, -P.head * D2R * w);
  for (const k of ORDER) { const v = P[k]; if (!v) continue; const [b, c, side] = LIMB[k];
    _d.set(v[0] * side, v[1], v[2]).normalize().applyQuaternion(_gq); aim(C, b, c, _d.clone(), w); }
}
const eu = new THREE.Euler(), qq = new THREE.Quaternion();
/* drive an actor: base clip (idle/walk/run/...), clip time, pose blend, talk, head look */
export function driveActor(C, st) {
  const want = st.clip || 'idle', w2 = st.clip2, mix = st.mix ?? 0;
  for (const k in C.act) { const a = C.act[k]; let w = 0; if (k === want) w = 1 - (w2 ? mix : 0); if (w2 && k === w2) w = mix; a.setEffectiveWeight(w); a.time = (st.ct ?? st.t) % a.getClip().duration; }
  C.mixer.update(0); C.g.updateMatrixWorld(true);
  const A = AP[st.prevPose] || AP.none, B = AP[st.pose] || AP.none, u = st.pw ?? 1;
  if (u < 1) applyPose(C, A, 1); applyPose(C, B, u);
  if (B.wave) { C.b.elR && C.b.elR.rotateY(Math.sin(st.t * 9) * .35); }
  if (st.talk > 0) { const g = st.talk; eu.set(Math.sin(st.t * 5.5) * .05 * g, Math.sin(st.t * 2.3) * .07 * g, 0); C.b.head.quaternion.multiply(qq.setFromEuler(eu)); }
  if (st.look) { eu.set(0, clamp(st.look, -1, 1) * .7, 0); C.b.neck.quaternion.multiply(qq.setFromEuler(eu)); }
  const drop = lerp(A.drop || 0, B.drop || 0, u); C.root.position.y = -drop;
  if (C.cfg.onFrame) C.cfg.onFrame(C, st);
}
