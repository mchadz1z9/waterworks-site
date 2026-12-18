/* Rival Force · Episode 1: The Glitch King — the director's file.
   M = named moments from the soundtrack, L(i)/E(i) = start/end of voice line i. */
import { THREE, makeChar, buildCity, buildRoof, Tracks, Cam, Bursts, makeBeam, makeRing, ease, clamp, lerp, lerp3, hash, arcPos, poseChar, textTex } from './engine.js';
const D2R = Math.PI / 180;

export const CAST = {
  nova: { name: 'Nova Knight', color: '#7dd3fc' }, zip: { name: 'Zip', color: '#fde047' }, boulder: { name: 'Boulder', color: '#fb923c' },
  spark: { name: 'Professor Spark', color: '#4ade80' }, gk: { name: 'The Glitch King', color: '#e879f9' }, mia: { name: 'Mia', color: '#f9a8d4' },
  narr: { name: 'Narrator', color: '#cbd5e1' }, myst: { name: '???', color: '#f87171' },
};

export function setup(st, data) {
  const { scene } = st, M = data.m, LN = data.lines, L = i => LN[i].a, E = i => LN[i].b;
  const city = buildCity(scene, { keep: [[40, -28, 30]] });
  const roof = buildRoof(scene, 40, -28, 34); const RY = roof.userData.y;

  /* ---------- the cast ---------- */
  const C = {};
  C.nova = makeChar(scene, { scale: 1.02, suit: '#1e3a8a', suit2: '#0f172a', trim: '#7dd3fc', skin: '#8d5524', hair: '#1a1a1a', boots: '#cbd5e1', gloves: 1, face: 'skin', emblem: 'star', cape: '#1d4ed8', iris: '#2b1a0e',
    suitOpts: { metalness: .55, roughness: .3 },
    extras(c, m) { const hm = m.PHYS('#dbe4f3', { metalness: .9, roughness: .2 }); const helm = new THREE.Mesh(new THREE.SphereGeometry(.142, 28, 16, 0, Math.PI * 2, 0, Math.PI * .5), hm); helm.position.y = .02; helm.scale.set(1.04, 1.12, 1.1); c.j.head.add(helm);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(.025, .09, .22), m.trimM); fin.position.set(0, .16, -.01); c.j.head.add(fin);
      const sw = new THREE.Group(); sw.position.y = -.3; c.j.elR.add(sw); const hilt = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .2, 8), m.PHYS('#333', { metalness: .8 })); hilt.position.y = -.02; sw.add(hilt);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(.22, .04, .06), m.PHYS('#e5e7eb', { metalness: .9 })); guard.position.y = -.13; sw.add(guard);
      const bm = new THREE.MeshStandardMaterial({ color: '#e0fbff', emissive: '#38e1ff', emissiveIntensity: 3, roughness: .2 }); const blade = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.05, .015), bm); blade.position.y = -.68; sw.add(blade);
      const tip = new THREE.Object3D(); tip.position.y = -1.22; sw.add(tip); c.swordTip = tip; c.bladeM = bm;
      const sl = new THREE.PointLight('#38e1ff', 6, 6, 2); sl.position.y = -.7; sw.add(sl); } });
  C.zip = makeChar(scene, { scale: .96, suit: '#d9a50a', suit2: '#111827', trim: '#fff59d', skin: '#e0ac69', hair: '#fbbf24', boots: '#111827', face: 'skin', emblem: 'bolt', mask: '#111827', iris: '#1e3a8a', runRate: 26,
    extras(c, m) { const hm = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: .6 }); const pt = new THREE.Mesh(new THREE.CapsuleGeometry(.045, .22, 4, 10), hm); pt.position.set(0, -.02, -.15); pt.rotation.x = .55; c.j.head.add(pt); } });
  C.boulder = makeChar(scene, { scale: 1.28, suit: '#7c5a3a', suit2: '#4a3424', trim: '#ff7a1a', trimGlow: 2.2, skin: '#8a6a4a', boots: '#3a2a1c', face: 'rock', glowEyes: 1, eyeColor: '#ffae3d', gloves: 1,
    suitOpts: { roughness: .85, metalness: .05, clearcoat: 0, flatShading: true },
    extras(c, m) { const rm = new THREE.MeshStandardMaterial({ color: '#6b4f36', roughness: .95, flatShading: true });
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.17, 0), rm); r.position.set(s * .3, .5, 0); r.castShadow = true; c.j.spine.add(r); }
      for (let i = 0; i < 6; i++) { const cr = new THREE.Mesh(new THREE.BoxGeometry(.012, .14, .01), m.trimM); cr.position.set(-.12 + i * .05, .2 + (i % 2) * .12, .155); cr.rotation.z = (i % 2 ? .5 : -.4); c.j.spine.add(cr); }
      c.mouth.material.color.set('#1a0d06'); } });
  C.spark = makeChar(scene, { scale: .98, suit: '#e5e7eb', suit2: '#15803d', trim: '#4ade80', skin: '#f1c27d', hair: '#7c2d12', boots: '#14532d', gloves: 1, face: 'skin', emblem: 'gear', iris: '#14532d',
    extras(c, m) { const gm = m.PHYS('#1f2937', { metalness: .7 }), lm = new THREE.MeshStandardMaterial({ color: '#86efac', emissive: '#22c55e', emissiveIntensity: 1.2, roughness: .1 });
      for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .03, 16), gm); g.rotation.x = Math.PI / 2; g.position.set(s * .05, .085, .105); c.j.head.add(g); const l = new THREE.Mesh(new THREE.CircleGeometry(.028, 16), lm); l.position.set(s * .05, .085, .121); c.j.head.add(l); }
      const jp = new THREE.Group(); jp.position.set(0, .3, -.2); c.j.spine.add(jp); c.flames = [];
      for (const s of [-1, 1]) { const tnk = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .26, 4, 12), m.PHYS('#9ca3af', { metalness: .85 })); tnk.position.x = s * .09; tnk.castShadow = true; jp.add(tnk);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(.06, .45, 12), new THREE.MeshBasicMaterial({ color: '#7cf7ff', transparent: true, opacity: .85, blending: THREE.AdditiveBlending, toneMapped: false })); fl.rotation.x = Math.PI; fl.position.set(s * .09, -.4, 0); jp.add(fl); c.flames.push(fl); } } });
  C.gk = makeChar(scene, { scale: 1.08, suit: '#1a1030', suit2: '#3b0a57', trim: '#e879f9', trimGlow: 2, skin: '#140a1f', boots: '#0b0614', face: 'plate', gloves: 1, cape: '#6d28d9', emblem: 'gear',
    suitOpts: { metalness: .6, roughness: .3 },
    extras(c, m) { const cr = new THREE.Group(); cr.position.y = .17; c.j.head.add(cr); const cols = ['#ff2bd6', '#22e6ff', '#a3ff12'];
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(.05, .05 + (i % 3) * .03, .05), new THREE.MeshBasicMaterial({ color: cols[i % 3], toneMapped: false })); b.position.set(Math.sin(a) * .11, (i % 3) * .015, Math.cos(a) * .11); cr.add(b); }
      c.crown = cr; c.orbit = new THREE.Group(); c.root.add(c.orbit);
      for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, .12), new THREE.MeshBasicMaterial({ color: cols[i % 3], toneMapped: false, transparent: true, opacity: .9 })); c.orbit.add(b); } } });
  C.mia = makeChar(scene, { scale: .68, suit: '#f97316', suit2: '#1e40af', trim: '#fde68a', trimGlow: .3, skin: '#6b4226', hair: '#1a1110', boots: '#f1f5f9', face: 'skin', iris: '#2b1a0e',
    extras(c) { const hm = new THREE.MeshStandardMaterial({ color: '#1a1110', roughness: .7 }); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 10), hm); b.position.set(s * .1, .12, -.02); c.j.head.add(b); } } });
  for (const k in C) C[k].root.rotation.order = 'YXZ';

  /* drones */
  const drones = [0, 1].map(() => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 10), new THREE.MeshPhysicalMaterial({ color: '#e5e7eb', metalness: .7, roughness: .25, clearcoat: 1 })); b.scale.y = .6; b.castShadow = true; g.add(b);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({ color: '#4ade80', toneMapped: false })); eye.position.z = .14; g.add(eye);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, arm = new THREE.Mesh(new THREE.BoxGeometry(.32, .02, .03), new THREE.MeshStandardMaterial({ color: '#374151' })); arm.position.set(Math.cos(a) * .16, .03, Math.sin(a) * .16); arm.rotation.y = -a; g.add(arm);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.08, .01, 6, 20), new THREE.MeshBasicMaterial({ color: '#86efac', toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.set(Math.cos(a) * .3, .05, Math.sin(a) * .3); g.add(ring); }
    scene.add(g); return g; });

  /* minions: little glitch robots */
  const MN = 30, mBody = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .6, .45), new THREE.MeshPhysicalMaterial({ color: '#2a1140', metalness: .5, roughness: .3, clearcoat: .6 }), MN),
    mEye = new THREE.InstancedMesh(new THREE.BoxGeometry(.32, .07, .05), new THREE.MeshBasicMaterial({ color: '#ff2bd6', toneMapped: false }), MN),
    mLeg = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .3, .12), new THREE.MeshStandardMaterial({ color: '#120818' }), MN * 2);
  mBody.castShadow = true; scene.add(mBody, mEye, mLeg); [mBody, mEye, mLeg].forEach(m => m.frustumCulled = false);
  /* glitch rain + the shield */
  const RN = 240, rain = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), RN); rain.frustumCulled = false; scene.add(rain);
  const rc = new THREE.Color(), RC = ['#ff2bd6', '#22e6ff', '#a3ff12', '#7c3aed', '#1b1030'];
  for (let i = 0; i < RN; i++) { rc.set(RC[Math.floor(hash(i + 3) * 5)]); if (hash(i + 9) < .35) rc.multiplyScalar(.25); rain.setColorAt(i, rc); }
  const bigCube = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), new THREE.MeshStandardMaterial({ color: '#2a0f3d', emissive: '#ff2bd6', emissiveIntensity: .9, roughness: .3, metalness: .4 })); bigCube.castShadow = true; scene.add(bigCube);
  const shield = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshBasicMaterial({ color: '#22e6ff', toneMapped: false, transparent: true, opacity: .85 }), 48); shield.frustumCulled = false; scene.add(shield);
  const portal = new THREE.Group(); const pd = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshBasicMaterial({ color: '#2b0040', transparent: true, opacity: .95 })); const pr = new THREE.Mesh(new THREE.TorusGeometry(2.2, .12, 10, 64), new THREE.MeshBasicMaterial({ color: '#ff2bd6', toneMapped: false })); const pr2 = new THREE.Mesh(new THREE.TorusGeometry(1.6, .06, 8, 48), new THREE.MeshBasicMaterial({ color: '#22e6ff', toneMapped: false }));
  portal.add(pd, pr, pr2); portal.position.set(0, 2.4, -32.5); portal.visible = false; scene.add(portal);
  /* zip's lightning trail */
  const TR = 26, trail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff27a', toneMapped: false, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }), TR); trail.frustumCulled = false; scene.add(trail);
  const bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, 1, .05), new THREE.MeshBasicMaterial({ color: '#fffbe0', toneMapped: false }), 40); bolts.frustumCulled = false; scene.add(bolts);
  const bursts = new Bursts(scene), beamA = makeBeam(scene, '#ff2bd6', .08), beamB = makeBeam(scene, '#7ef9ff', .16), beamC = makeBeam(scene, '#fff3c4', .5), zapA = makeBeam(scene, '#86efac', .05), zapB = makeBeam(scene, '#86efac', .05);
  const scanCone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); scanCone.visible = false; scene.add(scanCone);
  const ringA = makeRing(scene, '#ffcf7a'), ringB = makeRing(scene, '#7ef9ff'), ringC = makeRing(scene, '#ffe9a8');
  const flashL = new THREE.PointLight('#fff2cc', 0, 60, 2); scene.add(flashL);
  /* the post-credits lab */
  const lab = new THREE.Group(); lab.position.set(600, 0, 600); scene.add(lab);
  { const wm = new THREE.MeshStandardMaterial({ color: '#0d0d14', roughness: .8, side: THREE.BackSide }); const room = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 14), wm); room.position.y = 3; lab.add(room);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: '#16161f', roughness: .3, metalness: .5 })); fl.rotation.x = -Math.PI / 2; fl.position.y = .01; fl.receiveShadow = true; lab.add(fl);
    for (let i = 0; i < 5; i++) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .9), new THREE.MeshBasicMaterial({ map: textTex(['ERROR', 'LV 2', '0101', 'GLITCH', '??'][i], '#ff3b3b', '#100', 256, 144, '900 54px monospace'), toneMapped: false })); sc.position.set(-4 + i * 2, 3.2 + (i % 2) * .5, -6.9); lab.add(sc); } }
  const shard = new THREE.Mesh(new THREE.OctahedronGeometry(.22, 0), new THREE.MeshStandardMaterial({ color: '#f0abfc', emissive: '#d946ef', emissiveIntensity: 3 })); shard.scale.y = 1.6; lab.add(shard);
  const shardL = new THREE.PointLight('#d946ef', 8, 8, 2); lab.add(shardL);
  const hand = new THREE.Group(); lab.add(hand); { const hm = new THREE.MeshStandardMaterial({ color: '#4b5563', metalness: .9, roughness: .3 });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 3, 12), hm); arm.position.y = 1.6; hand.add(arm); const palm = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .3), hm); hand.add(palm); hand.userData.f = [];
    for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.position.set(-.11 + i * .075, -.06, .13); const s = new THREE.Mesh(new THREE.BoxGeometry(.045, .2, .045), hm); s.position.y = -.1; f.add(s); hand.add(f); hand.userData.f.push(f); } }
  const redEyes = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff1f1f', toneMapped: false })); e.position.x = s * .2; redEyes.add(e); } redEyes.position.set(1.2, 2.6, -4); lab.add(redEyes);

  /* ---------- blocking ---------- */
  const tk = new Tracks(), K = (w, t, o) => tk.key(w, t, o);
  for (const w of ['nova', 'zip', 'boulder', 'spark', 'gk', 'mia']) K(w, -1, { p: [0, -50, 0], vis: 0 });
  // Glitch King on the tower
  const towerY = 87.4;
  K('gk', M.gkArrive, { p: [0, towerY, -63.5], ry: 0, mode: 'hover', vis: 1, sc: .01, cut: 1 }); K('gk', M.gkArrive + .9, { sc: 1, pose: 'evilArms', ease: 'back' });
  K('gk', L(2), { pose: 'idle' }); K('gk', L(3) + .3, { pose: 'cast' });
  K('gk', M.grab, { ry: 180, pose: 'reach' }); K('gk', M.grab + 1.4, { ry: 360, pose: 'evilArms' }); K('gk', M.grab + 2.6, { pose: 'idle' });
  // the street
  K('gk', M.street, { p: [0, 1.7, -26], ry: 0, cut: 1, pose: 'idle' });
  K('mia', M.street, { p: [2, 0, 2], ry: 180, vis: 1, pose: 'idle', cut: 1 }); K('mia', M.cubeFall + .25, { pose: 'scared' });
  const ZS = M.zipSave;
  K('zip', ZS - .05, { p: [-45, 0, 3], ry: 90, vis: 1, mode: 'run', cut: 1 }); K('zip', ZS + .2, { p: [1.3, 0, 2.3], ease: 'lin', mode: 'run', pose: 'carry' });
  K('zip', ZS + .55, { p: [-6, 0, 4.5], ease: 'out', mode: 'run', ry: 90 }); K('zip', ZS + .7, { pose: 'idle' });
  K('mia', ZS + .2, { p: [2, 0, 2] }); K('mia', ZS + .55, { p: [-4.9, 0, 4.5], ry: -90, ease: 'out', pose: 'scared', turn: 3 }); K('mia', L(6) - .2, { pose: 'idle' }); K('mia', L(6) + .1, { pose: 'cheer' }); K('mia', E(6), { pose: 'idle' });
  K('zip', L(7) + 1.0, { ry: 150, pose: 'point' }); K('zip', E(7) - .1, { pose: 'idle' });
  // Zip vs the Glitch King
  const ZG = M.zipVsGk, LB = M.lagBeam, cen = [0, 0, -26], R0 = 6.5, W0 = 3.8;
  K('zip', E(7) + .25, { p: [-6, 0, 4.5] }); K('zip', ZG, { p: [0, 0, -26 + R0], mode: 'run', ease: 'in' });
  const zAt = t => { const a = (t - ZG) * W0; return [Math.sin(a) * R0, 0, cen[2] + Math.cos(a) * R0]; };
  for (let t = ZG + .12; t < LB + .3; t += .12) K('zip', t, { p: zAt(t), mode: 'run', ease: 'lin' });
  const ZF = zAt(LB + .3); const zFace = Math.atan2(-ZF[0], cen[2] - ZF[2]) / D2R;
  K('zip', LB + .32, { p: ZF, pose: 'frozen', mode: 'stand', ry: zFace + 90 });
  K('gk', ZG, { pose: 'idle' }); K('gk', LB - .2, { pose: 'castR', ry: Math.atan2(ZF[0], ZF[2] + 26) / D2R });
  K('gk', M.boulderLand, { pose: 'idle', ry: 0 });
  // Boulder lands
  const BL = M.boulderLand;
  K('boulder', BL, { p: [40, 55, 6], ry: 200, vis: 1, pose: 'fly', mode: 'fly', pitch: 30, cut: 1 }); K('boulder', BL + .9, { p: [2, 0, -18], ease: 'in', pose: 'land', mode: 'stand', pitch: 0 });
  K('boulder', BL + 1.9, { pose: 'idle', ry: 180 });
  K('zip', BL + .9, { p: ZF, pose: 'idle' }); K('zip', BL + 1.25, { p: [5, 0, -16.5], mode: 'run', ry: 200 }); K('zip', BL + 1.4, { pose: 'ready' });
  const PU = M.punch;
  K('boulder', PU, { pose: 'windup' }); K('boulder', PU + .4, { p: [.7, 0, -23.4], pose: 'punch', mode: 'run', ease: 'in' }); K('boulder', PU + .95, { p: [1.3, 0, -20.8], pose: 'hit', ease: 'out' }); K('boulder', PU + 1.6, { pose: 'idle' });
  K('gk', PU + .15, { pose: 'block' }); K('gk', PU + 1.5, { pose: 'idle' });
  // Spark arrives
  const SA = M.sparkArrive;
  K('spark', SA, { p: [-42, 20, 8], ry: 120, vis: 1, pose: 'fly', mode: 'fly', pitch: 70, cut: 1 }); K('spark', SA + 1.5, { p: [-4.2, 1.6, -16.5], ease: 'out', via: 'fly', ry: 175 }); K('spark', SA + 2.1, { p: [-3, 0, -18], ease: 'io', pose: 'idle', mode: 'stand', pitch: 0, ry: 175 });
  K('spark', L(12), { pose: 'point' }); K('spark', L(12) + 1.5, { pose: 'idle' });
  K('zip', SA + 1, { pose: 'idle' });
  // army + brawl
  const AR = M.army, BR = M.brawl;
  K('gk', AR - .2, { pose: 'evilArms' }); K('gk', BR + 1, { pose: 'idle' });
  K('boulder', BR + .1, { p: [3.2, 0, -17.5], pose: 'windup', mode: 'run' }); K('boulder', BR + .45, { pose: 'punch', ry: 120 }); K('boulder', BR + 1.5, { pose: 'windup', ry: 200 }); K('boulder', BR + 1.85, { pose: 'punch' });
  K('spark', BR + .9, { pose: 'castR', ry: 150 }); K('spark', BR + 1.8, { pose: 'idle' }); K('spark', BR + 3.7, { pose: 'castR', ry: 210 });
  K('zip', BR + 2.3, { p: [5, 0, -16.5], pose: 'ready' }); K('zip', BR + 2.55, { p: [-4, 0, -22], mode: 'run', ease: 'lin' }); K('zip', BR + 2.8, { p: [-6, 0, -14], mode: 'run', ease: 'lin' }); K('zip', BR + 3.05, { p: [3, 0, -12], mode: 'run', ease: 'lin' });
  const RG = BR + 4.9;
  K('zip', RG, { p: [-1.1, 0, -16.6], mode: 'run', pose: 'ready', ry: 220 }); K('boulder', RG, { p: [1.3, 0, -16.6], pose: 'ready', ry: 140, mode: 'walk' }); K('spark', RG, { p: [.1, 0, -14.9], pose: 'ready', ry: 0, mode: 'walk' });
  // Nova
  const NA = M.novaArrive, NL = NA + 1.7;
  K('nova', NA, { p: [0, 32, -19.5], ry: 180, vis: 1, pose: 'swordUp', mode: 'stand', cut: 1 }); K('nova', NL, { p: [0, 0, -19.5], ease: 'in', pose: 'land' }); K('nova', NL + .9, { pose: 'sword' });
  K('zip', NL, { pose: 'hit' }); K('zip', NL + .6, { pose: 'idle' }); K('boulder', NL + .6, { pose: 'idle' }); K('spark', NL, { pose: 'hit' }); K('spark', NL + .6, { pose: 'idle' });
  const SW = M.sweep;
  K('nova', SW - .3, { pose: 'swordUp' }); K('nova', SW, { pose: 'swordPoint' }); K('nova', SW + .65, { ry: 540, ease: 'out' }); K('nova', SW + 1.4, { pose: 'sword', ry: 540 });
  K('gk', SW + .2, { pose: 'hit' }); K('gk', SW + 2.2, { p: [0, 6, -34], pose: 'idle', ease: 'io' });
  K('zip', L(19) - .4, { ry: 159 }); K('nova', L(19) + .4, { ry: 540 - 200.8, pose: 'idle', turn: 1.5 });
  K('zip', E(20), { p: [-1.4, 0, -16.6], ry: 172 }); K('boulder', E(20), { p: [1.5, 0, -16.6], ry: 192, mode: 'walk' }); K('spark', E(20), { p: [.1, 0, -15.9], ry: 180, mode: 'walk' }); K('nova', E(20) + .2, { ry: 360, pose: 'idle' });
  K('nova', L(22), { pose: 'point' }); K('nova', E(22), { pose: 'sword' });
  K('zip', L(23), { pose: 'fistUp' }); K('zip', E(23) + .2, { pose: 'idle' }); K('boulder', L(24), { pose: 'ready' }); K('spark', L(25), { pose: 'point' }); K('spark', E(25) + .2, { pose: 'idle' });
  // the final move
  const FI = M.final, SL = M.slam, BM = M.beam, CA = M.catch, RE = M.restore, cen2 = [0, 0, -28.5];
  K('gk', FI - .6, { p: [0, 1.8, -28.5], ry: 0, pose: 'idle', ease: 'io' }); K('gk', FI + .5, { pose: 'block' });
  K('nova', FI, { p: [0, 0, -20], ry: 180, pose: 'sword', mode: 'walk' });
  K('zip', FI, { p: [-1.4, 0, -16.6] }); K('zip', FI + .35, { p: [0, 0, -23.5], mode: 'run', ease: 'in' });
  const z2 = t => { const a = (t - FI - .35) * 5.2; return [Math.sin(a) * 5, 0, cen2[2] + Math.cos(a) * 5]; };
  for (let t = FI + .47; t < SL + .3; t += .1) K('zip', t, { p: z2(t), mode: 'run', ease: 'lin' });
  K('zip', SL + .55, { p: [-4.5, 0, -24.5], mode: 'run', pose: 'ready', ry: 120 });
  K('boulder', SL - .2, { p: [1.5, 0, -16.6], pose: 'slamUp' }); K('boulder', SL + .3, { p: [1.6, 0, -24.8], arc: 3.2, pose: 'slam', ease: 'io' }); K('boulder', SL + 1.2, { pose: 'idle', ry: 200 });
  K('gk', SL + .3, { pose: 'hit', roll: 14 });
  K('nova', L(26) - .3, { pose: 'swordUp' }); K('nova', BM, { pose: 'swordPoint' }); K('nova', BM + 1.6, { pose: 'sword' });
  K('gk', BM + .8, { pose: 'hit', roll: -10, p: [0, 2.4, -30] }); K('gk', BM + 1.7, { p: [0, 0, -30.5], pose: 'kneel', roll: 0, ease: 'in', mode: 'stand' });
  K('spark', E(25) + .3, { p: [-3, 0, -18.5], ry: 200, mode: 'walk' }); K('spark', CA - .2, { pose: 'castR', ry: 200 }); K('spark', CA + 1.2, { pose: 'idle' });
  K('zip', RE + 2.4, { pose: 'fistUp' }); K('boulder', RE + 2.4, { pose: 'cheer' }); K('spark', RE + 2.4, { pose: 'cheer' }); K('nova', RE + 2.4, { pose: 'swordUp', ry: 0 });
  K('zip', L(27) - .3, { pose: 'ready', ry: 160 }); K('boulder', L(27) - .3, { pose: 'ready' }); K('spark', L(27) - .3, { pose: 'ready', ry: 180 }); K('nova', L(27) - .3, { pose: 'sword', ry: 180 });
  K('gk', L(28) + .2, { p: [0, 1.4, -30.5], pose: 'idle', mode: 'hover' }); K('gk', L(28) + 1.7, { pose: 'evilArms' });
  const GG = M.gkGone; K('gk', GG + .4, { p: [0, 1.6, -31.5], sc: 1 }); K('gk', GG + 1.7, { p: [0, 2.2, -32.6], sc: .01, ease: 'in' }); K('gk', GG + 1.8, { vis: 0 });
  // the roof
  const RF = M.roof, B = [40, RY, -28], fx = -40 / Math.hypot(40, 42), fz = -42 / Math.hypot(40, 42), rx = -fz, rz = fx, FY = Math.atan2(fx, fz) / D2R;
  const RP = (s, f) => [B[0] + fx * f + rx * s, RY, B[2] + fz * f + rz * s];
  K('spark', RF, { p: RP(-2.6, 7.5), ry: FY + 12, pose: 'idle', mode: 'stand', cut: 1 }); K('boulder', RF, { p: RP(-.9, 7.9), ry: FY + 4, pose: 'idle', mode: 'stand', cut: 1 });
  K('nova', RF, { p: RP(.8, 8.2), ry: FY - 4, pose: 'sword', mode: 'stand', cut: 1 }); K('zip', RF, { p: RP(2.4, 7.7), ry: FY - 12, pose: 'idle', mode: 'stand', cut: 1 });
  K('mia', RF, { vis: 0 });
  K('boulder', L(30) + .2, { pose: 'idle' }); K('zip', L(32), { pose: 'wave' }); K('zip', E(32), { pose: 'idle' });
  const TI = M.title; K('nova', TI, { pose: 'swordUp', ry: FY }); K('zip', TI, { pose: 'fistUp', ry: FY - 6 }); K('boulder', TI, { pose: 'cheer', ry: FY + 4 }); K('spark', TI, { pose: 'fistUp', ry: FY + 6 });
  for (const w of ['nova', 'zip', 'boulder', 'spark']) K(w, M.post, { vis: 0 });
  tk.done();

  /* ---------- helpers for the camera ---------- */
  const head = (w) => { const v = new THREE.Vector3(); C[w].j.head.getWorldPosition(v); return [v.x, v.y, v.z]; };
  const front = (w, d0 = 2.3, dy = .05, side = .35) => () => { const d = d0 * .8, s = tk.at(w, cur.T), h = head(w), r = s.ry * D2R; return [h[0] + Math.sin(r) * d + Math.cos(r) * side, h[1] + dy, h[2] + Math.cos(r) * d - Math.sin(r) * side]; };
  const lookH = (w, dy = -.16) => () => { const h = head(w); return [h[0], h[1] + dy, h[2]]; };
  const cur = { T: 0 };
  const corePos = T => {
    const tower = [0, 90.6 + Math.sin(T * 1.3) * .25, -70], crown = () => { const h = head('gk'); return [h[0], h[1] + .3, h[2]]; }, drone = () => { const p = drones[0].position; return [p.x, p.y - .35, p.z]; };
    if (T < M.grab + .3) return [tower, 1];
    if (T < M.grab + 1.3) { const u = ease.io((T - M.grab - .3)); return [lerp3(tower, crown(), u), lerp(1, .16, u)]; }
    if (T < BM + .8) return [crown(), .16];
    if (T < CA + .4) { const u = ease.out(clamp((T - BM - .8) / (CA + .4 - BM - .8))); return [arcPos(crown(), drone(), u, 3), lerp(.16, .3, u)]; }
    if (T < RE + .2) return [drone(), .3];
    if (T < RE + 2.2) { const u = ease.io((T - RE - .2) / 2); return [arcPos(drone(), tower, u, 25), lerp(.3, 1, u)]; }
    return [tower, 1];
  };

  /* ---------- camera ---------- */
  const cam = new Cam(), S = (t, p, l, o) => cam.shot(t, p, l, o), MV = (t, p, l, o) => cam.move(t, p, l, o);
  S(0, [70, 120, 150], [0, 40, -70], { fov: 42 }); MV(M.city, [40, 80, 100], [0, 45, -70], { fov: 42, ease: 'lin' });
  S(M.city, [0, 26, 110], [0, 28, -70], { fov: 46 }); MV(L(1) + 1.0, [0, 40, 0], [0, 70, -70], { fov: 46, ease: 'io' });
  S(L(1) + 1.1, T => { const a = T * .35; return [Math.sin(a) * 10, 89, -70 + Math.cos(a) * 10]; }, () => corePos(cur.T)[0], { fov: 38 });
  S(M.gkArrive, [5, 89, -52], [0, 89.2, -63.5], { fov: 40, shake: .15 }); MV(L(2), [3, 88.6, -55.5], [0, 89.2, -63.5], { fov: 40 });
  S(L(2), [1.0, 89.4, -59.8], [0, 89.25, -63.5], { fov: 34 }); MV(E(3), [.5, 89.3, -60.9], [0, 89.25, -63.5], { fov: 32, ease: 'lin' });
  S(M.grab, [14, 92, -50], [0, 89.5, -67], { fov: 46 }); MV(M.grab + 1.5, [17, 93, -46], [0, 89.5, -67], { fov: 46 });
  S(M.grab + 1.6, [0, 14, 40], [0, 36, -70], { fov: 52, shake: .2 }); MV(M.street, [0, 9, 26], [0, 30, -70], { fov: 52, ease: 'lin' });
  S(M.street, [-2.5, 1.0, 9], [2, 6, -10], { fov: 50 });
  S(L(4), front('mia', 1.6, .1, .2), lookH('mia'), { fov: 34 });
  S(M.cubeFall, [5, .45, 6.5], [2, 5, 0], { fov: 56 });
  S(ZS, [11, 2.2, 10], [-2, 1, 3], { fov: 48 }); cam.shot(ZS + .35, [11, 2.2, 10], [-2, 1, 3], { fov: 48, shake: .6 });
  S(ZS + 1.0, [-5.45, 1.35, 9], [-5.45, 1.25, 4.4], { fov: 38 });
  S(L(5), front('zip', 2.4, -.1, -1.0), lookH('zip'), { fov: 32 }); S(L(6), front('mia', 1.9, .35, 1.1), lookH('mia', -.1), { fov: 32 }); S(L(7), front('zip', 2.4, -.1, -1.0), lookH('zip'), { fov: 32 });
  S(E(7) + .2, [-8, 1.4, 9], () => { const p = tk.at('zip', cur.T).p; return [p[0], 1, p[2]]; }, { fov: 50 });
  S(ZG, [0, 2.2, -10.5], [0, 2.4, -26], { fov: 54 }); MV(L(8) - .1, [3, 2.6, -13], [0, 2.6, -26], { fov: 54 });
  S(L(8), front('gk', 2.8, .1, .4), lookH('gk'), { fov: 34 });
  S(LB, [9, 3, -17], [0, 2.2, -24], { fov: 50 });
  S(L(9), () => { const g = [0, 0, -26], d = Math.hypot(g[0] - ZF[0], g[2] - ZF[2]); return [ZF[0] + (g[0] - ZF[0]) / d * 2.2 + .5, 1.75, ZF[2] + (g[2] - ZF[2]) / d * 2.2]; }, () => lookH('zip')(), { fov: 34 });
  S(BL, [-7, 1, -9], [2, 7, -18], { fov: 56 }); MV(BL + .85, [-6.5, .7, -10.5], [2, 1.4, -18], { fov: 52 }); cam.shot(BL + .9, [-6.5, .7, -10.5], [2, 1.4, -18], { fov: 52, shake: 1 });
  S(BL + 1.6, [-6.5, .9, -10.5], [2, 1.6, -18], { fov: 50 });
  S(L(10), front('boulder', 2.6, .05, .4), lookH('boulder'), { fov: 34 });
  S(PU, [9, 2.4, -21.5], [.6, 2, -24], { fov: 46 }); cam.shot(PU + .45, [9, 2.4, -21.5], [.6, 2, -24], { fov: 46, shake: .5 });
  S(L(11), front('gk', 2.8, .1, -.4), lookH('gk'), { fov: 34 });
  S(SA, () => { const p = tk.at('spark', cur.T).p; return [p[0] + 3.5, p[1] + 1.6, p[2] + 4]; }, () => { const p = tk.at('spark', cur.T).p; return [p[0], p[1] + 1.2, p[2]]; }, { fov: 44 });
  S(SA + 1.6, [-7, 1.3, -11], [-3, 1.3, -18], { fov: 46 });
  S(L(12), front('spark', 2.2, .05, .4), lookH('spark'), { fov: 34 });
  S(M.scan, [6, 4, -17], [0, 2.8, -25], { fov: 46 });
  S(L(13), front('gk', 2.4, .25, .3), () => { const h = head('gk'); return [h[0], h[1] + .12, h[2]]; }, { fov: 32 }); S(L(13) + 1.9, front('spark', 2.2, .05, .4), lookH('spark'), { fov: 34 });
  S(L(14), front('boulder', 2.6, .05, -.4), lookH('boulder'), { fov: 34 }); S(L(15), front('spark', 2.0, .05, -.3), lookH('spark'), { fov: 30 });
  S(AR, [0, .8, -19.5], [0, 2.7, -26], { fov: 42 });
  S(BR, [-10, 3, -9], [0, 1.3, -19], { fov: 50 }); S(BR + 1.3, [7, 1.6, -13], [3, 1.4, -18.5], { fov: 42 }); S(BR + 2.35, [-9, 1, -18], () => { const p = tk.at('zip', cur.T).p; return [p[0], 1, p[2]]; }, { fov: 48 });
  S(BR + 3.5, [-6, 2.4, -12], [-2, 1.4, -19], { fov: 44 }); S(BR + 4.5, [0, 7, -4], [0, 1, -17], { fov: 52, shake: .4 });
  S(L(17), T => { const a = (T - L(17)) * .6 + 1.2; return [Math.sin(a) * 7, 7.5, -16.3 + Math.cos(a) * 7]; }, [0, 1.1, -16.3], { fov: 50 });
  S(NA, [3.5, .9, -10], () => { const p = tk.at('nova', cur.T).p; return [p[0], Math.max(1.5, p[1] + 1), p[2]]; }, { fov: 58 });
  S(NL, [-6.5, 2.2, -11], [0, 1.1, -19.5], { fov: 46, shake: 1 }); S(NL + .9, [-6.5, 2.2, -11], [0, 1.4, -19.5], { fov: 42 });
  S(L(18), front('nova', 2.4, .05, .4), lookH('nova'), { fov: 34 });
  S(SW, [0, 13, -3], [0, 0, -18], { fov: 56 }); cam.shot(SW + .2, [0, 13, -3], [0, 0, -18], { fov: 56, shake: .4 });
  S(L(19), front('zip', 1.8, .05, .3), lookH('zip'), { fov: 32 }); S(L(20), front('nova', 2.1, .05, -.35), lookH('nova'), { fov: 32 });
  S(L(21), [.9, 2.2, -21.8], [0, 1.4, -16.2], { fov: 42 }); S((L(21) + E(21)) / 2, front('nova', 2.4, .05, .3), lookH('nova'), { fov: 34 });
  S(L(22), front('nova', 1.7, .05, .2), lookH('nova'), { fov: 30 });
  S(L(23), front('zip', 1.8, .05, .3), lookH('zip'), { fov: 32 }); S(L(24), front('boulder', 2.4, .05, -.3), lookH('boulder'), { fov: 32 }); S(L(25), front('spark', 2.0, .05, .3), lookH('spark'), { fov: 32 });
  S(FI, [9, 3.4, -15.5], [0, 2.3, -28.5], { fov: 50 }); MV(SL - .05, [7, 2.4, -17.5], [0, 2.3, -28.5], { fov: 50 });
  S(SL, [-8.5, 1.2, -20], [0, 2, -27], { fov: 52 }); cam.shot(SL + .3, [-8.5, 1.2, -20], [0, 2, -27], { fov: 52, shake: 1 });
  S(L(26), front('nova', 1.9, .1, .3), lookH('nova', .05), { fov: 32 });
  S(BM, [11, 3, -22.5], [0, 2.4, -25.5], { fov: 50 }); cam.shot(BM + .8, [11, 3, -22.5], [0, 2.4, -25.5], { fov: 50, shake: .8 });
  S(CA, [-1.2, 5.3, -18.5], () => { const p = drones[0].position; return [p.x, p.y - .2, p.z]; }, { fov: 38 });
  S(RE, [0, 3, 7], [0, 32, -70], { fov: 50 }); MV(RE + 3.6, [0, 2, 1], [0, 26, -70], { fov: 52, ease: 'lin' });
  S(L(27), front('gk', 2.3, -.2, .3), lookH('gk'), { fov: 34 }); S(L(28), front('gk', 3, .2, -.4), lookH('gk'), { fov: 36 });
  S(GG, [3.6, 2.6, -21.5], [0, 2.4, -30], { fov: 46 });
  S(RF, [B[0] - fx * 5 + rx * 1, RY + 4.5, B[2] - fz * 5 + rz * 1], [0, 40, -70], { fov: 50 }); MV(L(29), [B[0] - fx * 2, RY + 3.5, B[2] - fz * 2], [0, 40, -70], { fov: 50, ease: 'lin' });
  S(L(29), front('spark', 2.1, .05, .35), lookH('spark'), { fov: 34 }); S(L(30), front('boulder', 2.5, .05, -.35), lookH('boulder'), { fov: 34 });
  S(L(31), front('nova', 2.3, .05, .35), lookH('nova'), { fov: 34 }); S(L(32), front('zip', 2.0, .05, -.35), lookH('zip'), { fov: 34 });
  S(L(33), front('nova', 2.8, .05, .3), lookH('nova'), { fov: 34 }); MV(E(33), front('nova', 1.6, .05, .15), lookH('nova'), { fov: 30, ease: 'lin' });
  S(L(34), front('zip', 1.9, .05, -.3), lookH('zip'), { fov: 32 });
  S(TI, T => { const a = (T - TI) * .12 - .25, cx = RP(0, 7.9); return [cx[0] + Math.sin(Math.atan2(fx, fz) + a) * 7.5, RY + .6, cx[2] + Math.cos(Math.atan2(fx, fz) + a) * 7.5]; }, [RP(0, 7.9)[0], RY + 1.5, RP(0, 7.9)[2]], { fov: 46 });
  S(M.credits, [60, 70, 60], [0, 30, -70], { fov: 46 }); MV(M.post, [20, 60, 90], [0, 30, -70], { fov: 46, ease: 'lin' });
  S(M.post, [600.3, 1.3, 602.6], [600, .35, 600], { fov: 40 }); MV(M.end + 1, [600.2, 1.0, 601.7], [600, .4, 600], { fov: 36, ease: 'lin' });
  cam.done();

  /* ---------- minion plan: spawn, march, get bonked ---------- */
  const mins = []; const HC = [0, 0, -16.8];
  for (let i = 0; i < MN; i++) { const wave2 = i >= 16, a = hash(i * 7) * Math.PI * 2, r = wave2 ? 9 + hash(i) * 4 : 7 + hash(i + 3) * 3;
    const sp = [HC[0] + Math.sin(a) * r, 0, HC[2] - 3 + Math.cos(a) * r], t0 = wave2 ? BR + 1.8 + hash(i + 11) * 2.4 : AR + .2 + hash(i + 5) * 1.4;
    const stop = 3.3 + hash(i + 2) * 1.6; let die = Infinity; mins.push({ sp, t0, stop, die, a }); }
  [[0, BR + .5], [1, BR + 1.25], [2, BR + 1.9], [3, BR + 2.55], [4, BR + 2.75], [5, BR + 2.95], [6, BR + 3.3], [7, BR + 4.05], [8, BR + 4.6], [9, BR + 4.62], [10, BR + 4.65]].forEach(([i, t]) => mins[i].die = t);
  const mPos = (m, T) => { const tau = T - m.t0; if (tau < 0) return null; const rise = clamp(tau / .6); const dx = HC[0] - m.sp[0], dz = HC[2] - m.sp[2], d = Math.hypot(dx, dz); let walk = Math.max(0, tau - .8) * 1.4;
    let k = 1; if (T > NL && m.die > NL) { const push = clamp((T - NL) / .5); k = 1 - push * .4; }
    walk = Math.min(walk, d - m.stop); const p = [m.sp[0] + dx / d * walk * k, (rise - 1) * .9, m.sp[2] + dz / d * walk * k]; return { p, ry: Math.atan2(dx, dz), tau }; };
  for (const m of mins) if (m.die === Infinity) { const pp = mPos(m, SW + .2); if (pp) { const d = Math.hypot(pp.p[0], pp.p[2] + 19.5); m.die = SW + .15 + d / 22; } }
  for (const m of mins) if (isFinite(m.die)) { const pp = mPos(m, m.die); if (pp) bursts.add(m.die, [pp.p[0], .7, pp.p[2]], { n: 36, sp: 5, col: hash(m.a) > .5 ? '#ff2bd6' : '#22e6ff', life: .9, g: -6 }); }
  bursts.add(ZS + .35, [2, .6, 2], { n: 90, sp: 9, col: '#ff2bd6', life: 1.3 });
  bursts.add(BL + .9, [2, .3, -18], { n: 120, sp: 7, col: '#c08a55', life: 1.4, g: -7, up: 2 });
  bursts.add(PU + .45, [.4, 2.1, -24.6], { n: 60, sp: 6, col: '#22e6ff', life: .8 });
  bursts.add(NL, [0, .3, -19.5], { n: 160, sp: 10, col: '#ffe9a8', life: 1.4, up: 2 });
  bursts.add(SL + .3, [1.6, .3, -24.8], { n: 140, sp: 9, col: '#ffae3d', life: 1.4, up: 2 });
  bursts.add(BM + .8, () => head('gk'), { n: 120, sp: 8, col: '#7ef9ff', life: 1.2 });
  bursts.add(RE + 2.2, [0, 90.6, -70], { n: 200, sp: 14, col: '#7ef9ff', life: 2.2, g: -2 });
  bursts.add(GG + 1.7, [0, 2.4, -32.4], { n: 120, sp: 6, col: '#ff2bd6', life: 1.2 });
  bursts.add(M.gkArrive + .1, [0, towerY + 1, -63.5], { n: 80, sp: 4, col: '#ff2bd6', life: 1 });
  bursts.add(BR + 4.6, [0, .5, -21], { n: 160, sp: 11, col: '#ffb020', life: 1.3, up: 2 });

  /* ---------- per-frame ---------- */
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const tSp = new THREE.Vector3();
  function speakerAt(T) { for (const l of LN) if (T >= l.a && T < l.b) return l; return null; }
  function mouthOf(w, T) { const l = speakerAt(T); if (!l || l.w !== w) return 0; const i = Math.floor((T - l.a) * 30); const a = +l.e[i] || 0, b = +l.e[i + 1] || 0; return clamp(lerp(a, b, (T - l.a) * 30 - i) / 8); }

  function update(T, dt) {
    cur.T = T; const sp = speakerAt(T);
    // characters
    for (const w in C) { const c = C[w], s = tk.at(w, T); if (!s || !s.vis) { c.root.visible = false; continue; } c.root.visible = true;
      let ry = s.ry; const moving = s.vel > .8 && (s.mode === 'run' || s.mode === 'fly' || s.mode === 'walk'); if (moving) ry = s.dir / D2R;
      let pitch = s.pitch; if (s.mode === 'fly' && moving) pitch = 70 * clamp((s.p[1] - .4) / 2.5);
      c.root.position.set(s.p[0], s.p[1], s.p[2]); c.root.rotation.set(pitch * D2R, ry * D2R, s.roll * D2R); c.root.scale.setScalar((c.cfg.scale || 1) * s.sc);
      const talk = sp && sp.w === w ? clamp((T - sp.a) / .3) * clamp((sp.b - T) / .3) : 0; let look = null;
      if (sp && sp.w !== w && C[sp.w] && C[sp.w].root.visible) { C[sp.w].root.getWorldPosition(tSp); const dx = tSp.x - s.p[0], dz = tSp.z - s.p[2]; if (Math.hypot(dx, dz) < 14) { let a = (Math.atan2(dx, dz) - ry * D2R) / D2R; a = ((a + 540) % 360) - 180; look = { x: 0, y: clamp(a, -55, 55) }; } }
      poseChar(c, { pose: moving && s.mode !== 'fly' && s.mode !== 'walk' && s.mode !== 'run' ? s.pose : s.pose, prevPose: s.prevPose, pw: s.pw, mode: moving ? s.mode : (s.mode === 'hover' ? 'hover' : 'stand'), phase: T * (s.mode === 'walk' ? 7 : (c.cfg.runRate || 12)), t: T + (c.cfg.scale || 1) * 3, talk, look, mouth: mouthOf(w, T) });
      if (moving && s.mode === 'run' && s.pose === 'carry') { c.j.shL.rotation.x = -1.1; c.j.shR.rotation.x = -1.1; c.j.elL.rotation.x = -1.2; c.j.elR.rotation.x = -1.2; }
    }
    // Mia rides along with Zip during the save
    if (T > ZS + .2 && T < ZS + .55) { const z = tk.at('zip', T).p; C.mia.root.position.set(z[0] + .5, .35, z[2] + .2); C.mia.root.rotation.set(0, Math.PI / 2, -.6); }
    // Zip lagging: snaps back and forth + a pink glow
    const lag = T > LB + .3 && T < BL + .9; C.zip.mats.suit.emissive.set(lag ? '#ff2bd6' : '#000'); C.zip.mats.suit.emissiveIntensity = lag ? .25 + .25 * Math.sin(T * 20) : 0;
    if (lag) { const k = Math.floor(T * 3.3) % 3; C.zip.root.position.x += [0, .25, -.15][k]; C.zip.root.position.z += [0, -.18, .1][k]; }
    // Glitch King: orbiting cubes, glitchy flicker
    { const g = C.gk; g.orbit.children.forEach((b, i) => { const a = T * 1.4 + i / 10 * Math.PI * 2; b.position.set(Math.sin(a) * (.75 + (i % 3) * .15), 1.1 + Math.sin(T * 2 + i) * .5, Math.cos(a) * (.75 + (i % 3) * .15)); b.rotation.set(T * 2 + i, T * 3, 0); });
      g.crown.rotation.y = T * .8; if (g.root.visible && hash(Math.floor(T * 12)) < .06) g.root.position.x += (hash(Math.floor(T * 12) + 1) - .5) * .3; }
    // Spark's jet flames
    { const s = tk.at('spark', T), on = s && s.mode === 'fly' && s.vel > .5; C.spark.flames.forEach((f, i) => { f.visible = !!on; f.scale.set(1, .8 + .4 * hash(Math.floor(T * 30) + i), 1); }); }
    // Nova's blade glow
    if (C.nova.bladeM) C.nova.bladeM.emissiveIntensity = 3 + (T > BM && T < BM + .9 ? 4 : 0) + (T > SW && T < SW + 1 ? 3 : 0);
    // the core
    const [cp, cs] = corePos(T); city.core.position.set(cp[0], cp[1], cp[2]); city.core.scale.setScalar(cs); city.core.userData.cm.rotation.y = T * 1.2; city.core.userData.halo.rotation.set(T * .7, T, 0);
    city.core.userData.light.intensity = 60 * cs; city.core.userData.coreM.emissiveIntensity = cs < .5 ? .8 : 1.7;
    // city power
    let pw = 1; const out0 = M.grab + 1.2, out1 = M.grab + 2.2;
    if (T > out0) pw = lerp(1, .12, clamp((T - out0) / (out1 - out0))) * (T < out1 ? (hash(Math.floor(T * 15)) > .4 ? 1 : .3) : 1);
    if (T > out1) pw = .12 + (hash(Math.floor(T * 8)) > .93 ? .2 : 0);
    if (T > RE + 1.6) pw = lerp(.12, 1, clamp((T - RE - 1.6) / 2));
    for (const m of city.winMats) m.emissiveIntensity = pw; city.bulbM.emissiveIntensity = 3 * pw; city.neon.forEach((m, i) => m.opacity = clamp(pw * 1.1 - (hash(i + Math.floor(T * 6)) < .2 && pw < .9 ? .6 : 0))); city.ringM.emissiveIntensity = 2.4 * pw;
    // glitch rain
    const r0 = M.grab + 1.0, r1 = RE + 1.6;
    for (let i = 0; i < RN; i++) { const t0 = r0 + hash(i) * (r1 - r0 - 2), sd = hash(i + 1) > .5 ? 1 : -1, x = sd * (10 + hash(i + 7) * 30), z = -60 + hash(i + 2) * 70, s = .25 + hash(i + 4) * .5, tau = T - t0;
      let y = 45 - tau * 26, sc = s; if (tau < 0 || T > r1 + 1.5) sc = 0; if (y < s / 2) { y = s / 2; sc = s * clamp(1 - (tau - 1.7 - 2.5) / .6); } if (T > r1) sc *= clamp(1 - (T - r1) / 1.5);
      mtx.compose(v3.set(x, y, z), q.setFromEuler(e3.set(hash(i + 5) * 3, hash(i + 6) * 3, 0)), s3.setScalar(Math.max(0, sc))); rain.setMatrixAt(i, mtx); }
    rain.instanceMatrix.needsUpdate = true;
    // the big falling cube
    { const t0 = M.cubeFall, t1 = ZS + .35; bigCube.visible = T > t0 && T < M.zipVsGk; const u = clamp((T - t0) / (t1 - t0)); bigCube.position.set(2, lerp(30, .9, ease.in(u)), 2); bigCube.rotation.set(T * 2 * (1 - u), T * 1.3 * (1 - u), 0); }
    // shield
    { const on = T > PU + .15 && T < PU + 1.5; shield.visible = on; if (on) { const f = clamp((T - PU - .15) / .2) * clamp((PU + 1.5 - T) / .3); for (let i = 0; i < 48; i++) { const cx = (i % 8 - 3.5) * .32, cy = Math.floor(i / 8) * .32 + 1.4; mtx.compose(v3.set(cx, cy + Math.sin(T * 6 + i) * .03, -24.6 + (hash(i) - .5) * .1), q.identity(), s3.setScalar(f * (hash(i + Math.floor(T * 10)) > .1 ? 1 : .5))); shield.setMatrixAt(i, mtx); } shield.instanceMatrix.needsUpdate = true; } }
    // minions
    for (let i = 0; i < MN; i++) { const m = mins[i]; const mp = mPos(m, T); let s = 1; if (!mp || T >= m.die || T > M.final) s = 0;
      const p = mp ? mp.p : [0, -9, 0], bob = Math.abs(Math.sin(T * 9 + i)) * .08, ry = mp ? mp.ry + Math.sin(T * 9 + i) * .15 : 0;
      q.setFromEuler(e3.set(0, ry, 0));
      mtx.compose(v3.set(p[0], p[1] + .65 + bob, p[2]), q, s3.setScalar(s)); mBody.setMatrixAt(i, mtx);
      mtx.compose(v3.set(p[0] + Math.sin(ry) * .23, p[1] + .78 + bob, p[2] + Math.cos(ry) * .23), q, s3.setScalar(s)); mEye.setMatrixAt(i, mtx);
      for (const k of [0, 1]) { const off = (k ? .14 : -.14), ph = Math.sin(T * 9 + i + k * Math.PI) * .12; mtx.compose(v3.set(p[0] + Math.cos(ry) * off + Math.sin(ry) * ph, p[1] + .17, p[2] - Math.sin(ry) * off + Math.cos(ry) * ph), q, s3.setScalar(s)); mLeg.setMatrixAt(i * 2 + k, mtx); } }
    mBody.instanceMatrix.needsUpdate = mEye.instanceMatrix.needsUpdate = mLeg.instanceMatrix.needsUpdate = true;
    // drones
    { const s = tk.at('spark', T); const base = s ? s.p : [0, -50, 0];
      drones.forEach((d, i) => { const sd = i ? 1 : -1; let p = [base[0] + sd * .9, base[1] + 2.3 + Math.sin(T * 3 + i) * .1, base[2] + .3];
        const gk = [0, 3.4, -25.2];
        if (T > M.scan && T < L(14)) { const u = ease.io(clamp((T - M.scan) / .8)) * clamp((L(14) - T) / .8); p = lerp3(p, [sd * 1.3, 3.9, -23.8], u); }
        if (T > BR + .8 && T < BR + 4.4) { const u = ease.io(clamp((T - BR - .8) / .4)) * clamp((BR + 4.4 - T) / .4); p = lerp3(p, [base[0] + sd * 2.2, 3.4, base[2] - 2], u); }
        if (i === 0 && T > CA - 1.2 && T < RE + .6) { const u = ease.io(clamp((T - CA + 1.2) / .9)) * clamp((RE + .6 - T) / .5); p = lerp3(p, [-3.6, 5.6, -22.5], u); }
        d.position.set(p[0], p[1], p[2]); d.visible = !!s && s.vis && T < M.roof; d.rotation.y = Math.atan2(gk[0] - p[0], gk[2] - p[2]); d.rotation.z = Math.sin(T * 2 + i) * .1; }); }
    // scan cone
    { const on = T > M.scan + .7 && T < L(13) + 1.2; scanCone.visible = on; if (on) { const d = drones[0].position; scanCone.position.set(0, 3.1 + Math.sin(T * 3) * .9, -25.2); scanCone.scale.set(1, 1, 1); scanCone.rotation.set(0, 0, 0); scanCone.material.opacity = .14 + .06 * Math.sin(T * 12); } }
    // beams
    { const gh = C.gk.j.handR.getWorldPosition(v3); const a = [v3.x, v3.y, v3.z], z = head('zip'); const o = T > LB && T < LB + .7 ? 1 - (T - LB) / .7 : 0; beamA.set(a, [z[0], z[1] - .4, z[2]], o, 1 + Math.sin(T * 40) * .3); }
    { const o = T > BM + .05 && T < BM + 1.0 ? clamp((T - BM - .05) / .1) * clamp((BM + 1.0 - T) / .25) : 0; if (o > 0) { C.nova.swordTip.getWorldPosition(v3); const g = head('gk'); beamB.set([v3.x, v3.y, v3.z], [g[0], g[1] + .35, g[2]], o, 1 + Math.sin(T * 50) * .2); } else beamB.set([0, 0, 0], [0, 0, 1], 0); }
    { const o = T > NA && T < NL + .15 ? .6 + .4 * Math.sin(T * 30) : 0; const p = tk.at('nova', T).p; beamC.set([p[0], 300, p[2]], [p[0], Math.max(0, p[1]), p[2]], T < NL ? o * .7 : o * clamp((NL + .15 - T) / .15), 1); }
    { const z1 = (T > BR + 1.0 && T < BR + 1.35) || (T > BR + 3.8 && T < BR + 4.15); if (z1) { const tgt = T < BR + 2 ? mPos(mins[1], BR + 1.2) : mPos(mins[7], BR + 4); const d0 = drones[0].position, d1 = drones[1].position, tp = tgt ? [tgt.p[0], .8, tgt.p[2]] : [0, 0, 0]; zapA.set([d0.x, d0.y, d0.z], tp, 1, 1); zapB.set([d1.x, d1.y, d1.z], tp, 1, 1); } else { zapA.set([0, 0, 0], [0, 0, 1], 0); zapB.set([0, 0, 0], [0, 0, 1], 0); } }
    // rings
    const R = (ring, at, t0, len, rad) => ring.set(at, ease.out(clamp((T - t0) / len)) * rad, T > t0 && T < t0 + len ? 1 - (T - t0) / len : 0);
    if (T < M.sweep) R(ringA, [2, .06, -18], BL + .9, .8, 14); else R(ringA, [1.6, .06, -24.8], SL + .3, .8, 12);
    R(ringB, [0, 1, -19.5], SW + .1, 1.0, 22); R(ringC, [0, .06, -19.5], NL, .9, 16);
    flashL.position.set(0, 3, -19.5); flashL.intensity = T > NL && T < NL + .5 ? 400 * (1 - (T - NL) / .5) : T > BM + .8 && T < BM + 1.2 ? 300 * (1 - (T - BM - .8) / .4) : 0;
    // zip trail + bolts
    { const s = tk.at('zip', T), fast = s && s.vis && s.vel > 4; trail.visible = !!fast; let k = 0;
      if (fast) { let prev = null; for (let i = 0; i < TR; i++) { const pt = tk.at('zip', T - i * .022).p; const cp2 = [pt[0], 1.0 + Math.sin(i * 1.7 + T * 30) * .15, pt[2]]; if (prev) { const dx = cp2[0] - prev[0], dy = cp2[1] - prev[1], dz = cp2[2] - prev[2], d = Math.hypot(dx, dy, dz); mtx.compose(v3.set((cp2[0] + prev[0]) / 2, (cp2[1] + prev[1]) / 2, (cp2[2] + prev[2]) / 2), q.setFromUnitVectors(s3.set(0, 0, 1), new THREE.Vector3(dx, dy, dz).normalize()), new THREE.Vector3(.12 * (1 - i / TR), .12 * (1 - i / TR), d)); trail.setMatrixAt(k++, mtx); } prev = cp2; } }
      for (; k < TR; k++) { mtx.makeScale(0, 0, 0); trail.setMatrixAt(k, mtx); } trail.instanceMatrix.needsUpdate = true;
      const torn = T > FI + .4 && T < SL + .4; let b = 0; if (torn || fast) for (let i = 0; i < 40; i++) { if (!torn && i > 8) break; const a = hash(i + Math.floor(T * 20)) * Math.PI * 2, rr = torn ? 4.6 + hash(i * 3) * .8 : .6, base = torn ? [cen2[0], 0, cen2[2]] : s.p;
        mtx.compose(v3.set(base[0] + Math.sin(a) * rr, (torn ? hash(i + 7) * 5 : 1 + hash(i) * .5), base[2] + Math.cos(a) * rr), q.setFromEuler(e3.set(hash(i + 1) - .5, 0, hash(i + 2) - .5)), s3.set(1, torn ? 1 + hash(i + 9) * 2 : .6, 1)); bolts.setMatrixAt(b++, mtx); }
      for (; b < 40; b++) { mtx.makeScale(0, 0, 0); bolts.setMatrixAt(b, mtx); } bolts.instanceMatrix.needsUpdate = true; }
    // portal
    { const on = T > GG && T < GG + 2.6; portal.visible = on; if (on) { const o = ease.back(clamp((T - GG) / .6)) * clamp((GG + 2.6 - T) / .5); portal.scale.setScalar(Math.max(.001, o)); pr.rotation.z = T * 3; pr2.rotation.z = -T * 5; } }
    bursts.update(T);
    // lab
    { const P = M.post; const u = clamp((T - P - 3.4) / 1.2), lift = clamp((T - P - 5.2) / 1.2); hand.position.set(.6 - u * .6 + lift * .2, 3.6 - u * 3.15 + lift * 1.2, -.2 + u * .2);
      hand.userData.f.forEach(f => f.rotation.x = -clamp((T - P - 4.7) / .4) * 1.3); shard.position.set(0, .32 + lift * 1.2, 0); shard.rotation.y = T * .8; shard.position.x = lift * .2; shardL.position.copy(shard.position); shardL.intensity = 8 + Math.sin(T * 7) * 2;
      redEyes.visible = T > L(35) - .3; redEyes.children.forEach(e => e.material.color.setScalar(1).setRGB(1, .12, .12)); }
    // camera
    const c = cam.at(T); const cm = st.camera; let p = c.p.slice(), l = c.l;
    if (c.shake) { const k = c.shake * Math.max(0, 1 - (T - c.shot.t) / .8); p[0] += (hash(T * 61) - .5) * .5 * k; p[1] += (hash(T * 67 + 1) - .5) * .5 * k; }
    cm.position.set(p[0], p[1], p[2]); cm.lookAt(l[0], l[1], l[2]); if (c.roll) cm.rotateZ(c.roll * D2R); if (cm.fov !== c.fov) { cm.fov = c.fov; cm.updateProjectionMatrix(); }
    city.sun.target.position.set(l[0], Math.min(l[1], 90), l[2]); city.sun.position.set(l[0] - 60, Math.min(l[1], 90) + 120, l[2] + 40);
    roof.userData.blink.visible = Math.floor(T * 1.2) % 2 === 0;
    // screen glitch amount
    let g = 0; const pulse = (t0, len, a) => { if (T > t0 && T < t0 + len) g = Math.max(g, a * (1 - (T - t0) / len)); };
    pulse(M.gkArrive, 1.3, 1); pulse(M.grab + .5, 1.6, .9); pulse(M.army, 1.2, .5); pulse(LB + .3, .6, .6); pulse(GG + .6, 1.4, 1); pulse(M.post + 5, 1, .6);
    if (T > L(9) && T < E(9)) g = Math.max(g, .25); if (sp && sp.w === 'gk') g = Math.max(g, .06 + mouthOf('gk', T) * .12);
    st.glitch.uniforms.amt.value = g; st.glitch.uniforms.time.value = T;
    // fades to black
    let f = 0; const fade = (t0, t1, inn) => { if (T > t0 && T < t1) { const u = (T - t0) / (t1 - t0); f = Math.max(f, inn ? 1 - u : u); } };
    fade(M.credits - .6, M.credits, 0); fade(M.post - .5, M.post, 0); fade(M.post, M.post + 1.2, 1); fade(M.end - .4, M.end + .2, 0); if (T >= M.end + .2) f = 1;
    st.glitch.uniforms.fade.value = f;
  }
  return { update, cast: CAST };
}
