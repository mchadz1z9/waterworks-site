/* Rival Force: Final Level — realistic version. Chapter 1: The Silence.
   M = named moments from the soundtrack, L(i)/E(i) = start/end of voice line i. */
import { THREE, loadKit, lightStage, setEnvI, buildStreet, makeActor, driveActor, attach } from './real.js';
import { Tracks, Cam, Bursts, makeBeam, makeRing, ease, clamp, lerp, lerp3, hash, textTex } from './engine.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
const D2R = Math.PI / 180;

export const CAST = {
  nova: { name: 'Nova Knight', color: '#7dd3fc' }, zip: { name: 'Zip', color: '#fde047' }, boulder: { name: 'Boulder', color: '#fb923c' },
  spark: { name: 'Spark', color: '#4ade80' }, gk: { name: 'The Glitch King', color: '#e879f9' }, mia: { name: 'Mia', color: '#f9a8d4' },
  vortan: { name: 'Vortan', color: '#fb7185' }, storm: { name: 'Stormcaller', color: '#93c5fd' }, frost: { name: 'Frost', color: '#a5f3fc' },
  blaze: { name: 'Blaze', color: '#fdba74' }, echo: { name: 'Echo', color: '#c4b5fd' }, mayor: { name: 'Mayor Bolt', color: '#e2e8f0' }, kid: { name: 'Kid', color: '#fef08a' },
};
export const META = {
  title: 'RIVAL FORCE', sub: 'FINAL LEVEL', logName: 'Rival Force: Final Level',
  blurb: 'A giant from the stars called Vortan wants to steal Volt City\'s heart. To get it back, Rival Force will need every hero they can find.',
  heroes: [['⭐ Nova Knight', '#7dd3fc'], ['⚡ Zip', '#fde047'], ['🪨 Boulder', '#fb923c'], ['⚙️ Spark', '#4ade80'], ['🌩️ Stormcaller', '#93c5fd']],
  chapters: [['Chapter 1 · The Silence', 'c1'], ['Chapter 2 · After', 'c2'], ['Chapter 3 · Three Seals', 'c3'], ['Chapter 4 · Everyone', 'c4']],
  ready: 'c2',   // the movie is built up to here; the rest is still being made
};

export async function preload(onProgress) { return loadKit(onProgress); }

export function setup(st, data, kit) {
  const { scene } = st, M = data.m, LN = data.lines, L = i => LN[i].a, E = i => LN[i].b;
  st.bloom.strength = .32; st.bloom.threshold = .9; st.bloom.radius = .4;
  lightStage(st, kit, { envI: .2, exposure: 1.0 });
  // colour grade: saturation + contrast, used for "the silence"
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: 1 }, con: { value: 1 }, lift: { value: new THREE.Color(0, 0, 0) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float sat,con; uniform vec3 lift; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); float l=dot(c.rgb,vec3(.299,.587,.114)); c.rgb=mix(vec3(l),c.rgb,sat); c.rgb=(c.rgb-.5)*con+.5+lift; gl_FragColor=c; }' });
  st.composer.insertPass(grade, 2);

  /* ---------- sky, moon, stars ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#03040c') }, mid: { value: new THREE.Color('#101633') }, bot: { value: new THREE.Color('#3a2440') } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 p; void main(){ float y=p.y; vec3 c=y>.05?mix(mid,top,smoothstep(.05,.5,y)):mix(bot,mid,smoothstep(-.05,.05,y)); gl_FragColor=vec4(c,1.); }' }));
  scene.add(sky);
  { const sp = []; for (let i = 0; i < 1600; i++) { const a = hash(i) * Math.PI * 2, b = .1 + hash(i + 5000) * 1.3; sp.push(Math.cos(a) * Math.cos(b) * 1300, Math.sin(b) * 1300, Math.sin(a) * Math.cos(b) * 1300); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.6, sizeAttenuation: false, fog: false }))); }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff4dc', fog: false })); moon.position.set(-420, 380, -900); scene.add(moon);
  scene.fog = new THREE.FogExp2('#120f1e', .0085);
  const hemi = new THREE.HemisphereLight('#8090c0', '#201810', .08); scene.add(hemi);
  const moonL = new THREE.DirectionalLight('#aabbff', .45); moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048); Object.assign(moonL.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 300 }); moonL.shadow.bias = -.0004; moonL.shadow.normalBias = .03; scene.add(moonL, moonL.target);

  /* ---------- the street + festival ---------- */
  const street = buildStreet(scene, kit, { z0: -120, z1: 48, half: 11, floors: 6 });
  // the Arcade Core plaza at the end of the street
  const PZ = -100, core = new THREE.Group(); core.position.set(0, 0, PZ); scene.add(core);
  { const stone = new THREE.MeshStandardMaterial({ color: '#4a4d57', roughness: .45, metalness: .3 });
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 1.6, 40), stone); ped.position.y = .8; ped.castShadow = ped.receiveShadow = true; core.add(ped);
    const step = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, .35, 48), stone); step.position.y = .17; step.receiveShadow = true; core.add(step); }
  const coreM = new THREE.MeshPhysicalMaterial({ color: '#bffcff', emissive: '#1ee8ff', emissiveIntensity: 2.2, roughness: .05, metalness: 0, transmission: .3, thickness: 1 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), coreM); crystal.scale.set(1, 1.7, 1); crystal.position.y = 4.2; core.add(crystal);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(2, .06, 8, 64), new THREE.MeshBasicMaterial({ color: '#7ef9ff', toneMapped: false })); coreRing.position.y = 4.2; core.add(coreRing);
  const coreL = new THREE.PointLight('#40eaff', 400, 40, 2); coreL.position.y = 4.2; core.add(coreL);
  // the stage in front of it
  const stage = new THREE.Group(); stage.position.set(-5.5, 0, -76); scene.add(stage);
  { const m = new THREE.MeshStandardMaterial({ color: '#1f2230', roughness: .6, metalness: .3 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.2, 4), m); deck.position.y = .6; deck.castShadow = deck.receiveShadow = true; stage.add(deck);
    for (const x of [-3.1, 3.1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(.3, 8, .3), new THREE.MeshStandardMaterial({ color: '#555b6b', metalness: .8, roughness: .3 })); tr.position.set(x, 4, -1.8); tr.castShadow = true; stage.add(tr); }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(6.5, .3, .3), new THREE.MeshStandardMaterial({ color: '#555b6b', metalness: .8, roughness: .3 })); truss.position.set(0, 8, -1.8); stage.add(truss);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.55), new THREE.MeshBasicMaterial({ map: textTex('THANK YOU, RIVAL FORCE!', '#fde68a', '#1e1b4b', 1024, 448, '900 82px system-ui'), toneMapped: false })); scr.position.set(0, 5.2, -1.9); stage.add(scr); stage.userData.screen = scr;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(.8, .9, .5), new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: .4 })); pod.position.set(0, 1.65, 1.25); pod.castShadow = true; stage.add(pod);
    for (const x of [-2.5, 2.5]) { const sl = new THREE.SpotLight('#ffe7c2', 260, 30, .45, .6, 2); sl.position.set(x, 7.6, -1.4); sl.target.position.set(0, 2, 1); stage.add(sl, sl.target); } }
  // string lights + bunting across the street
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), 600); bulbs.frustumCulled = false; scene.add(bulbs);
  const flags = new THREE.InstancedMesh(new THREE.ConeGeometry(.28, .55, 3), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .7, side: THREE.DoubleSide }), 600); flags.frustumCulled = false; scene.add(flags);
  { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), BC = ['#ffd27a', '#ff6b9a', '#7ee0ff', '#a3ff8a'], FC = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7'];
    let nb = 0, nf = 0; for (let z = 30; z > -76; z -= 9) for (let k = 0; k <= 40; k++) { const u = k / 40, x = -10 + u * 20, y = 7.2 - Math.sin(u * Math.PI) * 1.6 + (z % 2) * .2;
      if (nb < 600) { m4.makeTranslation(x, y, z); bulbs.setMatrixAt(nb, m4); c.set(BC[(k + z) & 3]); bulbs.setColorAt(nb++, c); }
      if (k % 2 && nf < 600) { q.setFromEuler(new THREE.Euler(Math.PI, 0, 0)); m4.compose(new THREE.Vector3(x, y - .35, z + 4.5), q, new THREE.Vector3(1, 1, .15)); flags.setMatrixAt(nf, m4); c.set(FC[(k * 3 + z) % 5 < 0 ? 0 : (k * 3 + z) % 5]); flags.setColorAt(nf++, c); } }
    bulbs.count = nb; flags.count = nf; }
  // parade balloons shaped like the heroes' emblems
  const balloon = (shape, col, p) => { const g = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: true, bevelThickness: .5, bevelSize: .4, bevelSegments: 6, curveSegments: 18 }); g.center();
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: col, roughness: .25, clearcoat: 1, sheen: .5 })); m.position.set(...p); m.castShadow = true; scene.add(m); return m; };
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.1 : 2.6; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const bolt = new THREE.Shape(); [[.4, 2.6], [-1.2, -.1], [-.05, -.1], [-.5, -2.6], [1.2, .4], [.1, .4], [.4, 2.6]].forEach(([x, y], i) => i ? bolt.lineTo(x, y) : bolt.moveTo(x, y));
  const balloons = [balloon(star, '#3b82f6', [-4, 15, -30]), balloon(bolt, '#facc15', [4.5, 16, -48]), balloon(star, '#22c55e', [3, 14, 2])];
  // crowd: real skinned people in festival colours
  const crowd = []; const CROWD = [[-8.6, 6, 'michelle', '#ffffff'], [-8.9, 1, 'xbot', '#5b7bd5'], [-8.4, -4, 'michelle', '#ffd1dc'], [-8.8, -12, 'xbot', '#d55b5b'], [-8.5, -18, 'michelle', '#c9f2c9'], [-8.7, -25, 'xbot', '#e0c060'],
    [8.6, 4, 'xbot', '#6bc5c5'], [8.4, -2, 'michelle', '#e6d0ff'], [8.8, -9, 'xbot', '#9a7bd5'], [8.5, -16, 'michelle', '#fff0b3'], [8.7, -22, 'xbot', '#d58f5b'], [8.4, -30, 'michelle', '#b3e5ff'],
    [-3, -64, 'xbot', '#c0c0c0'], [2.5, -66, 'michelle', '#ffffff'], [-1, -62, 'xbot', '#7b9bd5'], [4.5, -63, 'xbot', '#d5c05b']];
  CROWD.forEach(([x, z, base, col], i) => { const c = makeActor(scene, kit, { base, height: 1.6 + hash(i) * .25, paint(m) { if (base === 'xbot') { m.color = new THREE.Color(m.name.includes('Joints') ? '#222' : col); m.metalness = .2; m.roughness = .55; } else m.color = new THREE.Color(col); } });
    c.g.position.set(x, .18, z); c.home = [x, z]; c.face = x < -1 ? 90 : x > 1 ? -90 : 180; c.seed = i; crowd.push(c); });

  /* ---------- the cast ---------- */
  const glowMat = (col, i = 2) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: i, roughness: .3 });
  const C = {};
  C.nova = makeActor(scene, kit, { base: 'soldier', height: 1.88, paint(m) { m.color = new THREE.Color(m.name.includes('Visor') ? '#9fdcff' : '#86a8ff'); },
    extras(c) { const cape = new THREE.Mesh(new THREE.PlaneGeometry(.62, 1.25, 6, 14).translate(0, -.62, 0), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: .55, side: THREE.DoubleSide })); cape.castShadow = true; attach(c, 'chest', cape, [0, .22, -.17]); c.cape = cape; c.capeBase = cape.geometry.attributes.position.array.slice();
      const sw = new THREE.Group(); attach(c, 'handR', sw, [0, .05, .03]); const blade = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.05, .012), new THREE.MeshStandardMaterial({ color: '#e0fbff', emissive: '#38e1ff', emissiveIntensity: 3 })); blade.position.y = .62; sw.add(blade);
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .2, 8), new THREE.MeshStandardMaterial({ color: '#333', metalness: .8 })); sw.add(hilt); const gd = new THREE.Mesh(new THREE.BoxGeometry(.2, .035, .05), new THREE.MeshStandardMaterial({ color: '#e5e7eb', metalness: .9, roughness: .2 })); gd.position.y = .1; sw.add(gd);
      sw.rotation.x = Math.PI / 2; c.sword = sw; c.blade = blade; const tip = new THREE.Object3D(); tip.position.y = 1.15; sw.add(tip); c.tip = tip;
      const em = new THREE.Mesh(new THREE.OctahedronGeometry(.07, 0), glowMat('#7dd3fc', 3)); em.scale.z = .3; attach(c, 'chest', em, [0, .12, .16]); } });
  C.spark = makeActor(scene, kit, { base: 'soldier', height: 1.8, paint(m) { m.color = new THREE.Color(m.name.includes('Visor') ? '#86efac' : '#b8ffd0'); },
    extras(c) { const jp = new THREE.Group(); attach(c, 'chest', jp, [0, .05, -.22]); c.flames = [];
      for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .3, 4, 12), new THREE.MeshStandardMaterial({ color: '#9ca3af', metalness: .9, roughness: .25 })); t.position.x = s * .1; t.castShadow = true; jp.add(t);
        const f = new THREE.Mesh(new THREE.ConeGeometry(.065, .55, 12), new THREE.MeshBasicMaterial({ color: '#7cf7ff', transparent: true, opacity: .85, blending: THREE.AdditiveBlending, toneMapped: false })); f.rotation.x = Math.PI; f.position.set(s * .1, -.46, 0); jp.add(f); c.flames.push(f); }
      const em = new THREE.Mesh(new THREE.TorusGeometry(.06, .02, 8, 16), glowMat('#4ade80', 3)); attach(c, 'chest', em, [0, .12, .16]); } });
  C.boulder = makeActor(scene, kit, { base: 'soldier', height: 2.35, paint(m) { m.color = new THREE.Color(m.name.includes('Visor') ? '#ffae3d' : '#a77b56'); m.roughness = .9; },
    extras(c) { const rm = new THREE.MeshStandardMaterial({ color: '#6b4f36', roughness: .95, flatShading: true });
      for (const [b, p, s] of [['clavL', [0, .08, 0], .17], ['clavR', [0, .08, 0], .17], ['chest', [0, .2, -.12], .2], ['elL', [0, .1, 0], .11], ['elR', [0, .1, 0], .11]]) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rm); r.castShadow = true; attach(c, b, r, p); }
      const cr = glowMat('#ff7a1a', 2.5); for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(.012, .12, .01), cr); k.rotation.z = i % 2 ? .5 : -.4; attach(c, 'chest', k, [-.1 + i * .05, .05 + (i % 2) * .08, .17]); } } });
  C.zip = makeActor(scene, kit, { base: 'xbot', height: 1.74, paint(m) { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? '#141414' : '#f5c400'); m.metalness = j ? .6 : .35; m.roughness = .3; },
    extras(c) { const g = new THREE.Shape(); [[.15, 1], [-.45, -.05], [-.02, -.05], [-.2, -1], [.45, .15], [.04, .15], [.15, 1]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      const e = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: .2, bevelEnabled: false }).center(), glowMat('#fff27a', 3)); e.scale.setScalar(.09); attach(c, 'chest', e, [0, .12, .14]);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(.17, .045, .05), glowMat('#ffe14d', 2.5)); attach(c, 'head', visor, [0, .08, .1]); } });
  C.mia = makeActor(scene, kit, { base: 'michelle', height: 1.4 });
  C.kid = makeActor(scene, kit, { base: 'michelle', height: 1.12, paint(m) { m.color = new THREE.Color('#bfe3ff'); } });
  C.mayor = makeActor(scene, kit, { base: 'xbot', height: 1.8, paint(m) { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? '#d4d4d8' : '#1e2a4a'); m.metalness = .2; m.roughness = .5; },
    extras(c) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .2, 20), new THREE.MeshStandardMaterial({ color: '#111', roughness: .4 })); attach(c, 'head', hat, [0, .2, 0]); const br = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .015, 24), hat.material); attach(c, 'head', br, [0, .1, 0]); } });
  C.gk = makeActor(scene, kit, { base: 'xbot', height: 2.0, paint(m) { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? '#ff2bd6' : '#2a1140'); m.metalness = .7; m.roughness = .25; if (j) { m.emissive = new THREE.Color('#ff2bd6'); m.emissiveIntensity = 1.4; } }, keepEmissive: 1,
    extras(c) { const cols = ['#ff2bd6', '#22e6ff', '#a3ff12']; const cr = new THREE.Group(); attach(c, 'head', cr, [0, .17, 0]); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(.045, .05 + (i % 3) * .03, .045), new THREE.MeshBasicMaterial({ color: cols[i % 3], toneMapped: false })); b.position.set(Math.sin(a) * .1, (i % 3) * .015, Math.cos(a) * .1); cr.add(b); } c.crown = cr; } });
  C.vortan = makeActor(scene, kit, { base: 'xbot', height: 4.6, paint(m) { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? '#ff6a1a' : '#17131c'); m.metalness = .85; m.roughness = .28; if (j) { m.emissive = new THREE.Color('#ff5a10'); m.emissiveIntensity = 1.6; } }, keepEmissive: 1,
    extras(c) { const am = new THREE.MeshStandardMaterial({ color: '#2b2530', metalness: .9, roughness: .3 });
      const crown = new THREE.Group(); attach(c, 'head', crown, [0, .14, 0]); for (let i = 0; i < 7; i++) { const a = (i - 3) * .32, sp = new THREE.Mesh(new THREE.ConeGeometry(.03, .16 + (i === 3 ? .1 : 0), 6), am); sp.position.set(Math.sin(a) * .1, .05, Math.cos(a) * .1); sp.rotation.x = .25 * Math.cos(a); crown.add(sp); }
      for (const s of ['clavL', 'clavR']) { const pl = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), am); pl.scale.set(1.1, .7, 1); pl.castShadow = true; attach(c, s, pl, [0, .05, 0]); }
      const g = new THREE.Mesh(new THREE.SphereGeometry(.07, 20, 14), glowMat('#ffb020', 4)); attach(c, 'handR', g, [0, .06, .03]); c.gem = g;
      const gl = new THREE.PointLight('#ff8a20', 30, 8, 2); g.add(gl); c.gemL = gl;
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(.11, .02, .03), glowMat('#ff3b1a', 5)); attach(c, 'head', eyes, [0, .07, .1]); } });
  // robots: Glitch King's army
  const bots = []; for (let i = 0; i < 10; i++) { const b = makeActor(scene, kit, { base: 'xbot', height: 2.05, paint(m) { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? '#ff2b4a' : '#3a3f4b'); m.metalness = .8; m.roughness = .35; if (j) { m.emissive = new THREE.Color('#ff1a3a'); m.emissiveIntensity = 1; } }, keepEmissive: 1,
    extras(c) { const v = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, .05), glowMat('#ff2b4a', 4)); attach(c, 'head', v, [0, .06, .1]); } }); b.g.visible = false; bots.push(b); }
  const big = makeActor(scene, kit, { base: 'xbot', height: 8.5, paint(m) { const j = m.name.includes('Joints'); m.color = new THREE.Color(j ? '#ff2b4a' : '#2b2f3a'); m.metalness = .85; m.roughness = .3; if (j) { m.emissive = new THREE.Color('#ff1a3a'); m.emissiveIntensity = 1.2; } }, keepEmissive: 1,
    extras(c) { const v = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, .05), glowMat('#ff2b4a', 5)); attach(c, 'head', v, [0, .06, .1]); } }); big.g.visible = false;
  const all = { ...C };

  /* ---------- Vortan's ship ---------- */
  const ship = new THREE.Group(); scene.add(ship); ship.visible = false;
  { const hm = new THREE.MeshStandardMaterial({ color: '#1a1820', metalness: .8, roughness: .45 }), lm = new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false });
    const hull = new THREE.Mesh(new THREE.ConeGeometry(60, 220, 4, 1), hm); hull.rotation.x = Math.PI / 2; hull.rotation.y = Math.PI / 4; hull.scale.set(1, 1, .18); ship.add(hull);
    for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(8 + hash(i) * 14, 4 + hash(i + 1) * 6, 20 + hash(i + 2) * 40), hm); f.position.set((hash(i + 3) - .5) * 60, -4 - hash(i + 4) * 4, (hash(i + 5) - .5) * 120); ship.add(f); }
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(.8, 6, 4), lm, 160); const m4 = new THREE.Matrix4();
    for (let i = 0; i < 160; i++) { m4.makeTranslation((hash(i * 3) - .5) * 90, -6 - hash(i * 5) * 3, (hash(i * 7) - .5) * 180); lights.setMatrixAt(i, m4); } ship.add(lights);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ color: '#ffb35a', toneMapped: false })); eye.rotation.x = Math.PI / 2; eye.position.y = -9.5; ship.add(eye); }
  const beamV = makeBeam(scene, '#ffb04a', .9), beamC = makeBeam(scene, '#7ef9ff', .18), beamZ = makeBeam(scene, '#ffcf5a', .12), laserA = makeBeam(scene, '#ff2b4a', .04), laserB = makeBeam(scene, '#ff2b4a', .04), sparkBeam = makeBeam(scene, '#86efac', .07);
  const ringA = makeRing(scene, '#ffd7a0'), ringB = makeRing(scene, '#c7d2fe');
  const portal = new THREE.Group(); { const d = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({ color: '#2b0040', transparent: true, opacity: .95 })), r = new THREE.Mesh(new THREE.TorusGeometry(1.6, .09, 10, 64), new THREE.MeshBasicMaterial({ color: '#ff2bd6', toneMapped: false })); portal.add(d, r); portal.userData.r = r; }
  portal.position.set(-5, 1.8, -88); portal.visible = false; scene.add(portal); const portal2 = portal.clone(); portal2.position.set(5, 1.8, -88); scene.add(portal2);
  const bursts = new Bursts(scene, 3000), flashL = new THREE.PointLight('#fff2cc', 0, 80, 2); scene.add(flashL);
  const motes = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .05, .05), new THREE.MeshBasicMaterial({ color: '#7ef9ff', toneMapped: false }), 240); motes.frustumCulled = false; scene.add(motes);
  const zpix = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, .07, .07), new THREE.MeshBasicMaterial({ color: '#ffe14d', toneMapped: false }), 220); zpix.frustumCulled = false; scene.add(zpix);
  const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff27a', toneMapped: false, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), 24); trail.frustumCulled = false; scene.add(trail);

  /* ---------- blocking ---------- */
  const tk = new Tracks(), K = (w, t, o) => tk.key(w, t, o);
  const face = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]) / D2R;
  for (const w of Object.keys(C)) K(w, -1, { p: [0, -50, 0], vis: 0, mode: 'stand' });
  // festival: heroes near the middle of the street, crowd on the sidewalks, mayor on stage
  const NV = [-1.2, .02, -40], SP = [1.0, .02, -41], BO = [-3.3, .02, -39.2], ZP = [2.8, .02, -40.2];
  K('mayor', 0, { p: [-5.5, 1.22, -75.5], ry: 0, vis: 1, cut: 1 }); K('mayor', L(0) + 1, { pose: 'cheer' }); K('mayor', L(0) + 2.6, { pose: 'none' }); K('mayor', E(0) - 1.2, { pose: 'wave' }); K('mayor', E(0) + .6, { pose: 'none' });
  K('nova', 0, { p: NV, ry: 180, vis: 1, cut: 1 }); K('spark', 0, { p: SP, ry: 180, vis: 1, cut: 1 }); K('boulder', 0, { p: BO, ry: 170, vis: 1, cut: 1 }); K('zip', 0, { p: ZP, ry: 190, vis: 1, cut: 1 });
  K('nova', E(0) - .3, { ry: 200 }); K('zip', E(0) - .3, { ry: 140 });
  // the kid and Boulder
  const KD = [-6.8, .18, -36.5]; K('kid', 0, { p: KD, ry: 90, vis: 1, cut: 1 }); K('kid', L(1) + .1, { pose: 'point' }); K('kid', E(1), { pose: 'none' });
  K('boulder', L(1) + .4, { ry: face(BO, KD) }); K('boulder', L(2) + .3, { p: [-5.3, .02, -37], mode: 'walk', ry: face(BO, KD) }); K('boulder', L(2) + 2.2, { pose: 'kneel', ry: face([-5.3, 0, -37], KD) });
  K('boulder', E(2) - 1.4, { pose: 'give' }); K('kid', E(2) - 1.5, { pose: 'reach' }); K('kid', E(2) - .4, { pose: 'cheer' }); K('boulder', E(2) - .1, { pose: 'none' }); K('kid', E(2) + 1.6, { pose: 'none' });
  // Mia runs to Zip
  const MI0 = [8.2, .18, -28], MI1 = [3.6, .02, -38.9];
  K('mia', 0, { p: MI0, ry: 200, vis: 1, cut: 1 }); K('mia', L(3) - .6, { p: MI0 }); K('mia', L(3) + 1.8, { p: MI1, mode: 'run', ease: 'lin' }); K('mia', L(3) + 2.0, { ry: face(MI1, ZP), mode: 'stand' });
  K('zip', L(3) + .4, { ry: face(ZP, MI1) });
  const SG = M.sign; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 2; K('zip', SG + .05 + i * .07, { p: [MI1[0] + Math.sin(a) * 1.1, .02, MI1[2] + Math.cos(a) * 1.1], mode: 'run', ease: 'lin' }); }
  K('zip', SG + .75, { p: [2.6, .02, -39.6], mode: 'stand', ry: face([2.6, 0, -39.6], MI1), pose: 'give' }); K('mia', SG + .75, { pose: 'cheer' }); K('zip', E(4), { pose: 'none' }); K('mia', E(4) + .2, { pose: 'none' });
  // walk and talk toward the stage
  const WK = L(5) - .2, WK1 = M.sky1 - .3, dz = -9;
  for (const [w, p] of [['nova', NV], ['spark', SP], ['boulder', [-3.3, .02, -39.2]], ['zip', [2.6, .02, -39.6]], ['mia', MI1]]) { K(w, WK, { p: w === 'boulder' ? [-3.3, .02, -38] : p, ry: 180, mode: 'walk' }); K(w, WK1, { p: [p[0], .02, p[2] + dz], ry: 180, mode: 'walk', ease: 'lin' }); K(w, WK1 + .1, { mode: 'stand' }); }
  K('boulder', WK - .3, { pose: 'none' });
  // the sky splits
  const Z2 = z => z + dz, H = { nova: [NV[0], Z2(NV[2])], spark: [SP[0], Z2(SP[2])], boulder: [-3.3, Z2(-38)], zip: [2.6, Z2(-39.6)], mia: [MI1[0], Z2(MI1[2])] };
  for (const w in H) K(w, M.sky1 + .4, { ry: 180, pose: w === 'mia' ? 'scared' : 'none' });
  K('spark', L(8) + .3, { pose: 'castR' }); K('spark', E(8), { pose: 'none' });
  for (const w of ['nova', 'boulder', 'zip', 'spark']) K(w, L(10) + .3, { pose: 'ready' }); K('nova', L(10), { pose: 'point', ry: 160 }); K('nova', E(10), { pose: 'ready', ry: 180 }); K('mia', L(10) + .5, { p: [H.mia[0] + 3, .18, H.mia[1] + 6], mode: 'run' }); K('mia', L(10) + 2.4, { mode: 'stand', ry: 200, pose: 'scared' });
  // Vortan arrives at the plaza
  const VP = [0, .35, -92.5]; K('vortan', M.beam + .8, { p: VP, ry: 0, vis: 1, sc: .01, cut: 1 }); K('vortan', M.beam + 2.4, { sc: 1, ease: 'out' });
  K('vortan', L(11) + .5, { pose: 'none' }); K('vortan', L(13), { pose: 'reach' }); K('vortan', E(13), { pose: 'none' }); K('vortan', L(15), { p: [0, .35, -84], mode: 'walk', ry: 0 }); K('vortan', E(15) + .5, { mode: 'stand' });
  K('nova', L(14), { p: [H.nova[0] + .3, .02, H.nova[1] - 2], mode: 'walk', pose: 'sword' }); K('nova', E(14), { mode: 'stand' });
  // the Glitch King + the robots
  const GKP = [-2.5, .02, -81]; K('gk', M.gk + .5, { p: [-5, .02, -88], ry: 0, vis: 1, cut: 1, sc: .01 }); K('gk', M.gk + 1.3, { sc: 1 }); K('gk', M.gk + 2.6, { p: GKP, mode: 'walk' }); K('gk', M.gk + 3.2, { mode: 'stand' });
  K('gk', L(16) + 2.5, { pose: 'wave' }); K('gk', E(16), { pose: 'none' }); K('boulder', L(17), { pose: 'handsHips' }); K('boulder', E(17), { pose: 'ready' }); K('gk', L(18) + 1.4, { pose: 'castUp' });
  // the fight (robots are driven separately below)
  const F1 = M.fight1, FX = [[-2.5, -64], [1.5, -62], [-6, -60], [5, -61]];
  K('nova', F1, { p: [-1, .02, -62], ry: 180, cut: 1, pose: 'sword', mode: 'stand' }); K('nova', F1 + .5, { p: [-1.8, .02, -64.6], mode: 'run', pose: 'sword' }); K('nova', F1 + .85, { pose: 'castR', mode: 'stand' }); K('nova', F1 + 1.6, { pose: 'sword', ry: 120 });
  K('boulder', F1, { p: [-5, .02, -58], ry: 190, cut: 1, pose: 'ready' }); K('boulder', F1 + 1.6, { p: [-5.6, .02, -60.8], mode: 'run', pose: 'windup' }); K('boulder', F1 + 2.0, { pose: 'punch', mode: 'stand' }); K('boulder', F1 + 2.8, { pose: 'ready' });
  K('spark', F1, { p: [2, .02, -58], ry: 180, cut: 1, pose: 'ready' }); K('spark', F1 + 2.6, { p: [2.5, 3.5, -60], mode: 'fly', pose: 'fly' }); K('spark', F1 + 3.2, { pose: 'cast', mode: 'stand' }); K('spark', F1 + 5, { pose: 'castR' });
  K('zip', F1, { p: [5, .02, -56], ry: 200, cut: 1, pose: 'ready' }); const zz = [[6, -60], [3, -63], [-1, -61], [-4, -64], [-1, -66], [3, -64], [6, -62]]; zz.forEach((q, i) => K('zip', F1 + 4.0 + i * .13, { p: [q[0], .02, q[1]], mode: 'run', ease: 'lin' })); K('zip', F1 + 5.1, { p: [6.5, .02, -58.5], mode: 'stand', pose: 'ready', ry: 200 });
  K('mia', F1, { p: [8.2, .18, -46], ry: 200, cut: 1, pose: 'scared' });
  K('gk', F1, { p: [-1.8, .02, -80], ry: 0, cut: 1, pose: 'none' }); K('vortan', F1, { p: [0, .35, -84], ry: 0, cut: 1 });
  K('spark', L(19) - .5, { p: [2.2, 2.6, -59], mode: 'fly', pose: 'cast' }); K('nova', L(20), { pose: 'swordUp' }); K('nova', E(20), { pose: 'sword' });
  // the big one
  const BH = M.boulderHit; K('boulder', L(21) - .3, { pose: 'ready', ry: 180 });
  K('boulder', BH, { p: [-4, .02, -62], pose: 'land', ry: 180 }); K('boulder', BH + .5, { p: [1.2, 5.4, -70.6], pose: 'punch', arc: 3, mode: 'stand', ease: 'out' }); K('boulder', BH + .9, { p: [1.6, 6.2, -71.4], pose: 'hit' });
  K('boulder', L(22) - .4, { p: [1.6, 6.2, -71.4], pose: 'scared' });
  // the engine
  K('vortan', L(23), { pose: 'castUp' }); K('vortan', M.engine, { pose: 'reach', ry: 180 }); K('vortan', M.zipRun - .5, { ry: 0, pose: 'none' });
  K('spark', L(24), { p: [2, .02, -60], mode: 'stand', pose: 'none', pitch: 0 }); K('nova', L(24), { ry: 180, pose: 'sword' });
  K('zip', L(25), { p: [3.2, .02, -60.5], ry: 180, pose: 'ready' }); const ZR = M.zipRun, ZH = M.zipHit;
  K('zip', ZR, { p: [3.2, .02, -60.5], pose: 'none' }); K('zip', ZR + 1.2, { p: [-3, .02, -74], mode: 'run', ease: 'in' }); K('zip', ZH - .2, { p: [-.6, .02, -81], mode: 'run', ease: 'lin' }); K('zip', ZH + .02, { p: [-.4, .02, -81.4], mode: 'stand', pose: 'frozen', ry: 170 });
  K('mia', L(26) - .2, { pose: 'point', ry: 190 }); K('mia', E(26) + .5, { pose: 'scared' });
  K('vortan', ZH - .4, { pose: 'castR', ry: 180 + face([0, 0, -84], [-.4, 0, -81.4]) - 180 }); K('vortan', ZH + 2, { pose: 'none', ry: 0 });
  K('zip', ZH + 1.6, { vis: 0 });
  K('nova', L(27) - .2, { p: [-1, .02, -64], mode: 'run', pose: 'reach' }); K('nova', E(27) + .4, { pose: 'kneel', mode: 'stand' });
  // the silence: everyone freezes except the heroes and Mia
  const SL = M.silence;
  K('boulder', SL + .5, { p: [-3, .02, -66], pose: 'kneel', cut: 1, ry: 180 }); K('spark', SL + .5, { p: [2, .02, -63.5], pose: 'none', ry: 190 }); K('mia', SL + .5, { p: [4, .18, -61.5], pose: 'scared', ry: 200, cut: 1 });
  K('nova', L(29) - .3, { pose: 'none', p: [-1, .02, -64] }); K('nova', L(29), { pose: 'point' }); K('nova', E(29) + .3, { pose: 'sword' });
  K('vortan', L(31) + .5, { pose: 'castUp' }); K('vortan', M.leave + .4, { sc: 1 }); K('vortan', M.leave + 2.2, { p: [0, 30, -84], sc: .4, ease: 'in' }); K('vortan', M.leave + 2.3, { vis: 0 });
  K('gk', M.leave, { sc: 1 }); K('gk', M.leave + .8, { sc: .01 }); K('gk', M.leave + .9, { vis: 0 });
  tk.done();

  /* ---------- camera ---------- */
  const cur = { T: 0 }, cam = new Cam(), S = (t, p, l, o) => cam.shot(t, p, l, o), MV = (t, p, l, o) => cam.move(t, p, l, o);
  const headW = w => { const v = new THREE.Vector3(); (all[w].b.head || all[w].g).getWorldPosition(v); return [v.x, v.y, v.z]; };
  const front = (w, d = 1.6, dy = .02, side = .3) => () => { const s = tk.at(w, cur.T), h = headW(w), r = s.ry * D2R; return [h[0] + Math.sin(r) * d + Math.cos(r) * side, h[1] + dy, h[2] + Math.cos(r) * d - Math.sin(r) * side]; };
  const lookH = (w, dy = -.05) => () => { const h = headW(w); return [h[0], h[1] + dy, h[2]]; };
  const at = (w, dy = 1) => () => { const p = tk.at(w, cur.T).p; return [p[0], p[1] + dy, p[2]]; };
  const D = (i, o = {}) => S(L(i), front(LN[i].w, o.d || 1.5, o.dy ?? .02, o.side ?? (i % 2 ? .35 : -.35)), lookH(LN[i].w, o.ly ?? -.05), { fov: o.fov || 32 });
  S(0, [0, 60, 40], [0, 10, -60], { fov: 45 });
  S(M.fest, [14, 26, 40], [0, 6, -50], { fov: 46 }); MV(L(0) - .1, [5, 9, -20], [0, 4, -70], { fov: 46 });
  S(L(0), [-3.9, 3.3, -71.6], [-5.5, 2.75, -75.5], { fov: 34 }); MV(L(0) + 3.2, [-4.3, 3.2, -72.4], [-5.5, 2.75, -75.5], { fov: 32 });
  S(L(0) + 3.3, [-5.8, 4.4, -77.5], [-1, 1.4, -40], { fov: 40, ease: 'lin' }); MV(E(0), [-5.6, 4.2, -75], [-1, 1.4, -40], { fov: 40 });
  S(L(1), [-5.6, 1.0, -34.6], [-6.8, 1.0, -36.5], { fov: 34 }); S(L(2), [-3.6, 1.35, -34], [-6.1, 1.1, -37], { fov: 40 });
  S(E(2) - 1.7, [-8.6, 1.2, -34], [-6, 1.1, -36.8], { fov: 40 });
  S(L(3) - .6, [9, 1.5, -46], at('mia', 1.2), { fov: 42 }); D(3, { d: 1.3, ly: -.04 });
  S(SG, [6.2, 1.8, -34.5], [3.4, 1.0, -38.8], { fov: 44 }); D(4, { d: 1.5 });
  S(L(5), () => { const p = tk.at('spark', cur.T).p; return [p[0] + 1.5, 1.75, p[2] - 4.5]; }, () => { const p = tk.at('nova', cur.T).p; return [p[0] + .5, 1.6, p[2]]; }, { fov: 38 });
  D(6, { d: 1.7 }); D(7, { d: 1.6 });
  S(M.sky1, [0, 1.4, H.nova[1] - 6], [0, 1.6, H.nova[1]], { fov: 44, shake: .4 });
  S(L(8), front('spark', 1.6, .05, .3), lookH('spark'), { fov: 32 });
  S(M.ship - .1, [3, 1.2, H.nova[1] + 4], [0, 60, -160], { fov: 55 }); MV(L(9) - .2, [3, 1.2, H.nova[1] + 3], [0, 70, -170], { fov: 52, ease: 'lin' });
  D(9, { d: 1.2 }); D(10, { d: 1.6 });
  S(M.beam, [8, 2, -66], [0, 12, -92], { fov: 50 }); MV(M.beam + 2.6, [7, 1.6, -70], [0, 4, -92], { fov: 46 });
  S(L(11), [1.6, .5, -85.5], [0, 4.2, -92.5], { fov: 42 }); MV(L(11) + 5, [1.2, .5, -86.8], [0, 4.3, -92.5], { fov: 38, ease: 'lin' });
  S(L(12), [-3, 2.4, -80], [0, 3.6, -92.5], { fov: 40 }); S(L(13), [2.2, 3.4, -86.5], [0, 4.2, -92.5], { fov: 30 });
  S(L(14), front('nova', 1.5, .05, .3), lookH('nova'), { fov: 30 });
  S(L(15), [-2.5, .9, -76], () => { const h = headW('vortan'); return [h[0], h[1] - .1, h[2]]; }, { fov: 38 });
  S(M.gk, [6, 1.6, -76], [-5, 1.6, -86], { fov: 40, shake: .2 }); D(16, { d: 1.6 }); D(17, { d: 2.0 });
  S(L(18), [-2.5, 2.2, -74], [-4, 1.8, -84], { fov: 42 });
  S(F1, [3, 1.2, -55], [-1.5, 1.4, -66], { fov: 44 }); S(F1 + 1.4, [-9, 1.0, -55], [-5.6, 1.4, -61], { fov: 42 }); S(F1 + 2.5, [6, 4.5, -54], [2.5, 3.4, -62], { fov: 44 });
  S(F1 + 3.9, [9, 1.2, -55], at('zip', 1), { fov: 50 }); S(F1 + 5.3, [0, 7, -48], [0, 1, -64], { fov: 52, shake: .3 }); S(F1 + 6.6, [-3, 1.5, -52], [0, 2, -66], { fov: 46 });
  D(19, { d: 1.6 }); D(20, { d: 1.6 }); D(21, { d: 2.2 });
  S(BH, [-6, 2, -58], [1, 5, -71], { fov: 48 }); MV(BH + 1.2, [-5, 3, -60], [1.5, 6, -71.5], { fov: 44 });
  S(L(22), [3.4, 6.4, -67], [1.6, 7.4, -71.4], { fov: 36 });
  S(L(23), [-2, 1, -74], () => headW('vortan'), { fov: 40 });
  S(M.engine, [14, 4, -74], [0, 5, -96], { fov: 50 }); MV(M.engine + 3, [12, 3, -78], [0, 5, -96], { fov: 50, ease: 'lin' });
  D(24, { d: 1.6 }); D(25, { d: 1.4 });
  S(ZR, [6, 1, -66], at('zip', 1), { fov: 50 }); S(L(26), front('mia', 1.1, .04, .2), lookH('mia'), { fov: 30 });
  S(ZH - .3, [4, 1.3, -78], [-.5, 1.4, -82], { fov: 40, shake: .3 }); MV(ZH + 2, [3, 1.4, -79], [-.4, 1.2, -81.4], { fov: 34, ease: 'lin' });
  S(L(27), front('nova', 1.3, .02, .25), lookH('nova'), { fov: 30 });
  S(SL, [0, 14, -40], [0, 2, -80], { fov: 50 }); MV(SL + 3.8, [0, 10, -48], [0, 2, -80], { fov: 50, ease: 'lin' });
  S(L(28), [-2, 1.2, -76], () => headW('vortan'), { fov: 38 }); S(L(29), front('nova', 1.4, .02, .3), lookH('nova'), { fov: 30 });
  S(L(30), [2.5, 3, -78], () => headW('vortan'), { fov: 34 }); S(L(31), [0, 1.0, -68], () => headW('vortan'), { fov: 44 });
  S(M.leave, [8, 1.4, -66], [0, 20, -90], { fov: 52 }); MV(M.leave + 3.8, [8, 1.4, -66], [0, 70, -160], { fov: 52 });
  S(M.titleCard, [0, 2, -20], [0, 3, -90], { fov: 40 }); MV(M.c2, [0, 1.8, -40], [0, 3, -90], { fov: 40, ease: 'lin' });
  cam.done();

  /* robots: spawn at the portals, march, fight, get knocked down */
  const RB = bots.map((b, i) => { const t0 = M.gk + 2 + i * .35, side = i % 2 ? 5 : -5, dest = [side * .8 + (hash(i) - .5) * 6, -70 + hash(i + 3) * 6]; return { b, t0, from: [side, -88], dest, down: F1 + .7 + i * .62 + (i > 6 ? 2 : 0) }; });
  for (const r of RB) bursts.add(r.down, [r.dest[0], 1.2, r.dest[1] + 4], { n: 50, sp: 5, col: '#ff4d6a', life: .9, g: -6 });
  const botAt = (r, T) => { const tau = T - r.t0; if (tau < 0) return null; const u = clamp(tau / 4); let p = [lerp(r.from[0], r.dest[0], u), lerp(r.from[1], r.dest[1], u)]; if (T > M.fight1) { const f = clamp((T - M.fight1) / 3); p = [p[0], p[1] + f * 4]; } return { p, moving: u < 1 }; };
  // bursts
  for (let i = 0; i < 14; i++) bursts.add(M.fest - 1 + i * 1.4, [(hash(i) - .5) * 26, 34 + hash(i + 2) * 14, -30 - hash(i + 4) * 50], { n: 140, sp: 9, col: ['#ff5a8a', '#ffd36a', '#7ee0ff', '#a3ff8a', '#c084fc'][i % 5], life: 2, g: -3 });
  bursts.add(F1 + .85, [-1.8, 1.3, -66], { n: 80, sp: 7, col: '#7ef9ff', life: .9 }); bursts.add(F1 + 2.0, [-5.8, 1.4, -62.4], { n: 90, sp: 8, col: '#ffae3d', life: 1 });
  bursts.add(BH + .5, [-1.2, 6.2, -71.8], { n: 120, sp: 8, col: '#ff4d6a', life: 1.1 }); bursts.add(ZH, [-.4, 1.2, -81.4], { n: 160, sp: 6, col: '#ffe14d', life: 1.4, g: 2 });
  bursts.add(M.beam + .9, [0, 1, -92.5], { n: 220, sp: 12, col: '#ffb04a', life: 1.6, up: 2 });

  /* ---------- per-frame ---------- */
  const speakerAt = T => { for (const l of LN) if (T >= l.a && T < l.b) return l; return null; };
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), e3 = new THREE.Euler(), cc = new THREE.Color();
  const clipFor = (s, c) => { if (s.mode === 'run' && s.vel > .5) return 'run'; if (s.mode === 'walk' && s.vel > .2) return 'walk'; return 'idle'; };
  function frozenAt(T) { return T > M.silence + .4 && T < 99999 ? clamp((T - M.silence - .4) / 1.6) : 0; }

  function update(T, dt) {
    cur.T = T; const sp = speakerAt(T), fz = frozenAt(T), inChap = T < M.c2;
    // heroes + named characters
    for (const w in C) { const c = C[w], s = tk.at(w, T); if (!s || !s.vis) { c.g.visible = false; continue; } c.g.visible = true;
      let ry = s.ry; const moving = s.vel > .6 && (s.mode === 'run' || s.mode === 'walk' || s.mode === 'fly'); if (moving && s.mode !== 'fly') ry = s.dir / D2R;
      c.g.position.set(s.p[0], s.p[1], s.p[2]); c.g.rotation.set(s.mode === 'fly' && moving ? .9 : (s.pitch || 0) * D2R, ry * D2R, (s.roll || 0) * D2R); c.g.scale.setScalar(s.sc);
      const talk = sp && sp.w === w ? clamp((T - sp.a) / .3) * clamp((sp.b - T) / .3) : 0;
      const frozenNow = w === 'zip' && T > ZH && T < ZH + 2;
      driveActor(c, { clip: clipFor(s), t: frozenNow ? ZH : T + hash(w.length) * 3, ct: s.mode === 'run' ? T * 1.25 : undefined, pose: s.pose, prevPose: s.prevPose, pw: s.pw, talk });
      if (c.cape) { const p = c.cape.geometry.attributes.position, b = c.capeBase, amp = moving ? .25 : .05; for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], d = -y; p.setXYZ(i, x * (1 + d * .3), y * (1 - (moving ? .25 : 0) * d), -d * (moving ? .5 : .08) + Math.sin(T * 6 + d * 5 + x * 3) * amp * d * .4); } p.needsUpdate = true; c.cape.geometry.computeVertexNormals(); }
    }
    // Spark's jet flames
    { const s = tk.at('spark', T); const on = s && s.vis && (s.mode === 'fly' || s.p[1] > .5); C.spark.flames.forEach((f, i) => { f.visible = !!on; f.scale.set(1, .8 + .5 * hash(Math.floor(T * 30) + i), 1); }); }
    // Boulder held by the big robot
    if (T > M.boulderHit + .9 && T < M.silence + .5) { const h = big.b.handR.getWorldPosition(v3); C.boulder.g.position.set(h.x, h.y - 1.6, h.z + .3); C.boulder.g.rotation.set(0, Math.PI, .15 * Math.sin(T * 3)); }
    // Zip frozen shimmer, then breaking into light
    C.zip.mats.forEach(m => { const on = T > ZH && T < ZH + 1.7; m.emissive = m.emissive || new THREE.Color(); if (on) { m.emissive.set('#7ef9ff'); m.emissiveIntensity = .4 + .3 * Math.sin(T * 30); } else if (!m.name.includes('Joints')) { m.emissive.set('#000'); m.emissiveIntensity = 0; } m.transparent = T > ZH + .8; m.opacity = 1 - clamp((T - ZH - .8) / .8); });
    { let k = 0; if (T > ZH + .5 && T < ZH + 3.2) { const gem = C.vortan.gem.getWorldPosition(new THREE.Vector3()); for (let i = 0; i < 220; i++) { const u = clamp((T - ZH - .5 - hash(i) * .9) / 1.6), y = .2 + hash(i + 1) * 1.6, a = hash(i + 2) * 6.28, r = .25 * hash(i + 3);
        const p0 = [-.4 + Math.cos(a) * r, y, -81.4 + Math.sin(a) * r], p = lerp3(p0, [gem.x, gem.y, gem.z], ease.in(u)); if (u >= 1) continue; m4.compose(v3.set(p[0], p[1] + Math.sin(u * 3) * .4, p[2]), q4.identity(), s3.setScalar(1 - u * .6)); zpix.setMatrixAt(k++, m4); } }
      zpix.count = k; zpix.instanceMatrix.needsUpdate = true; }
    // Zip's lightning trail
    { const s = tk.at('zip', T), fast = s && s.vis && s.vel > 4 && s.mode === 'run'; let k = 0;
      if (fast) { let prev = null; for (let i = 0; i < 24; i++) { const pt = tk.at('zip', T - i * .02).p, cp = [pt[0], 1 + Math.sin(i * 1.7 + T * 30) * .12, pt[2]]; if (prev) { const d = Math.hypot(cp[0] - prev[0], cp[1] - prev[1], cp[2] - prev[2]); m4.compose(v3.set((cp[0] + prev[0]) / 2, (cp[1] + prev[1]) / 2, (cp[2] + prev[2]) / 2), q4.setFromUnitVectors(s3.set(0, 0, 1), new THREE.Vector3(cp[0] - prev[0], cp[1] - prev[1], cp[2] - prev[2]).normalize()), new THREE.Vector3(.08 * (1 - i / 24), .08 * (1 - i / 24), d)); trail.setMatrixAt(k++, m4); } prev = cp; } }
      trail.count = k; trail.instanceMatrix.needsUpdate = true; }
    // crowd: cheering, then frozen in the silence
    crowd.forEach(c => { const panic = T > M.ship + 1 && T < M.silence; const tau = T + c.seed * .7;
      c.g.visible = inChap; if (!inChap) return; let clip = 'idle', pose = 'none'; if (T < M.sky1) { clip = c.seed % 3 === 0 ? 'sambadance' : 'idle'; pose = c.seed % 3 === 1 ? (Math.sin(tau) > 0 ? 'cheer' : 'wave') : 'none'; } else if (panic) { clip = 'idle'; pose = 'scared'; }
      c.g.rotation.y = c.face * D2R; driveActor(c, { clip, t: fz ? M.silence + .4 + c.seed : tau, pose, pw: 1 });
      c.mats.forEach(m => { if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0).lerp(cc.set('#9fb4c8'), fz * .85); }); });
    // robots
    RB.forEach((r, i) => { const a = botAt(r, T), b = r.b; if (!a || T > r.down + 1.4 || T >= M.c2) { b.g.visible = false; return; } b.g.visible = true;
      const down = T > r.down; b.g.position.set(a.p[0], .02, a.p[1]); b.g.rotation.set(down ? -clamp((T - r.down) / .5) * 1.45 : 0, Math.PI * 0 + (a.moving ? Math.atan2(r.dest[0] - r.from[0], r.dest[1] - r.from[1]) : 0), 0);
      driveActor(b, { clip: a.moving ? 'walk' : 'idle', t: T + i, pose: !down && T > M.fight1 + .5 ? (i % 2 ? 'castR' : 'ready') : 'none', pw: 1 }); });
    // the big robot
    { const t0 = L(21) - .6; big.g.visible = T > t0 && T < M.c2; if (big.g.visible) { const u = clamp((T - t0) / 1.6); big.g.position.set(1.5, lerp(-9, .02, ease.out(u)), -76); big.g.rotation.set(0, 0, 0);
      driveActor(big, { clip: 'idle', t: fz ? M.silence + .4 : T, pose: T > M.boulderHit + .7 ? 'hold' : 'none', pw: clamp((T - M.boulderHit - .7) / .3) }); } }
    // Vortan's gem, eyes and the power drain
    const EN = M.engine, drain = T > EN && T < M.leave ? clamp((T - EN) / 9) : 0; C.vortan.gem.material.emissiveIntensity = 4 + drain * 10; C.vortan.gemL.intensity = 20 + drain * 50;
    { const s = tk.at('gk', T); if (C.gk.crown) C.gk.crown.rotation.y = T * .9; }
    coreM.emissiveIntensity = 2.2 * (1 - drain * .85); coreL.intensity = 400 * (1 - drain * .9); crystal.rotation.y = T * .5; coreRing.rotation.set(Math.PI / 2 + Math.sin(T) * .2, 0, T);
    const lightsOn = 1 - Math.max(drain * .6, fz * .92); street.cardM.color.setScalar(lightsOn); street.lights.forEach(l => l.intensity = 420 * lightsOn);
    bulbs.material.color.setScalar(T < M.ship ? 1 : lerp(1, .15, Math.max(drain, fz)));
    { const on = T > EN + .3 && T < M.silence; const g = C.vortan.gem.getWorldPosition(v3); beamC.set([0, 4.2, -100], [g.x, g.y, g.z], on ? .7 + .3 * Math.sin(T * 25) : 0, 1 + Math.sin(T * 40) * .2);
      let k = 0; if (on) for (let i = 0; i < 240; i++) { const u = ((T * .7 + hash(i)) % 1), p = lerp3([0, 4.2, -100], [g.x, g.y, g.z], u); m4.compose(v3.set(p[0] + Math.sin(i + T * 3) * .5 * (1 - u), p[1] + Math.cos(i * 2 + T * 2) * .5 * (1 - u), p[2]), q4.identity(), s3.setScalar(1)); motes.setMatrixAt(k++, m4); } motes.count = k; motes.instanceMatrix.needsUpdate = true; }
    { const on = T > ZH - .45 && T < ZH + .5; if (on) { const g = C.vortan.gem.getWorldPosition(new THREE.Vector3()); beamZ.set([g.x, g.y, g.z], [-.4, 1.2, -81.4], 1, 1.3); } else beamZ.set([0, 0, 0], [0, 0, 1], 0); }
    // Vortan's arrival beam + ship
    { const B0 = M.beam, on = T > B0 && T < B0 + 3.2, LV = M.leave; const o = on ? clamp((T - B0) / .3) * clamp((B0 + 3.2 - T) / .6) : (T > LV + .3 && T < LV + 2.6 ? clamp((T - LV - .3) / .3) * clamp((LV + 2.6 - T) / .4) : 0);
      beamV.set([0, 140, -150], [0, .3, -92.5], o, 1 + Math.sin(T * 30) * .15); }
    { const S0 = M.ship, LV = M.leave; ship.visible = T > S0 && T < LV + 6; if (ship.visible) { const u = ease.out(clamp((T - S0) / 3.5)), w = clamp((T - LV - 3) / 2.4); ship.position.set(0, lerp(260, 140, u) + w * w * 400, lerp(-700, -150, u) - w * w * 600); ship.rotation.set(0, 0, Math.sin(T * .3) * .02); } }
    // portals for the Glitch King's army
    { const on = T > M.gk && T < M.fight1 + 1; [portal, portal2].forEach((p, i) => { p.visible = on; if (on) { const o = ease.back(clamp((T - M.gk - i * .3) / .6)) * clamp((M.fight1 + 1 - T) / .6); p.scale.setScalar(Math.max(.001, o)); p.userData.r && (p.children[1].rotation.z = T * 3); } }); }
    // fight lasers + Spark's blasts
    { const on = T > M.fight1 + .4 && T < M.fight1 + 7; const r1 = RB[1], r2 = RB[4], t = (T * 2.3) % 1;
      if (on && t < .25 && botAt(r1, T) && T < r1.down) { const a = botAt(r1, T).p; laserA.set([a[0], 1.4, a[1]], [-1.5, 1.2, -64], 1, 1); } else laserA.set([0, 0, 0], [0, 0, 1], 0);
      if (on && t > .5 && t < .7 && botAt(r2, T) && T < r2.down) { const a = botAt(r2, T).p; laserB.set([a[0], 1.4, a[1]], [2, 2, -60], 1, 1); } else laserB.set([0, 0, 0], [0, 0, 1], 0);
      const so = T > M.fight1 + 3.2 && T < M.fight1 + 3.8 || T > M.fight1 + 5 && T < M.fight1 + 5.5; if (so) { C.spark.b.handR.getWorldPosition(v3); sparkBeam.set([v3.x, v3.y, v3.z], [-2, 1, -68], 1, 1.2); } else sparkBeam.set([0, 0, 0], [0, 0, 1], 0); }
    // rings + flash
    const R = (ring, at0, t0, len, rad) => ring.set(at0, ease.out(clamp((T - t0) / len)) * rad, T > t0 && T < t0 + len ? 1 - (T - t0) / len : 0);
    R(ringA, [0, .4, -92.5], M.beam + .9, 1.2, 16); R(ringB, [0, 1.5, -84], M.silence, 2.2, 90);
    flashL.position.set(0, 6, -88); flashL.intensity = T > M.beam + .8 && T < M.beam + 1.6 ? 3000 * (1 - (T - M.beam - .8) / .8) : 0;
    // balloons bob; in the silence they hang still
    balloons.forEach((b, i) => { const tt = fz ? M.silence : T; b.rotation.set(Math.sin(tt * .5 + i) * .1, tt * .2 + i, Math.sin(tt * .4 + i) * .08); b.position.y = 15 + i + Math.sin(tt * .8 + i) * .4; });
    bursts.update(T);
    // camera + light rig
    const c = cam.at(T), cm = st.camera; const p = c.p.slice(), l = c.l;
    if (c.shake) { const k = c.shake * Math.max(0, 1 - (T - c.shot.t) / 1); p[0] += (hash(T * 61) - .5) * .4 * k; p[1] += (hash(T * 67 + 1) - .5) * .4 * k; }
    cm.position.set(p[0], p[1], p[2]); cm.lookAt(l[0], l[1], l[2]); if (c.roll) cm.rotateZ(c.roll * D2R); if (cm.fov !== c.fov) { cm.fov = c.fov; cm.updateProjectionMatrix(); }
    moonL.target.position.set(l[0], 0, l[2]); moonL.position.set(l[0] - 30, 60, l[2] + 20);
    // grade, glitch, fades
    grade.uniforms.sat.value = lerp(1.05, .18, fz); grade.uniforms.con.value = lerp(1.04, 1.12, fz);
    let g = 0; const pulse = (t0, len, a) => { if (T > t0 && T < t0 + len) g = Math.max(g, a * (1 - (T - t0) / len)); };
    pulse(M.ship, 1.2, .6); pulse(M.gk, 1.2, .8); pulse(ZH, 1.2, .5); pulse(M.silence, 1.5, .4); if (sp && sp.w === 'gk') g = Math.max(g, .05);
    st.glitch.uniforms.amt.value = g; st.glitch.uniforms.time.value = T;
    let f = 0; const fade = (t0, t1, inn) => { if (T > t0 && T < t1) { const u = (T - t0) / (t1 - t0); f = Math.max(f, inn ? 1 - u : u); } };
    if (T < M.fest) f = 1; fade(M.fest, M.fest + 1.2, 1); fade(M.c2 - 1, M.c2, 0); if (T >= M.c2) f = 1;
    st.glitch.uniforms.fade.value = f;
  }
  // overlay cards the player shows (chapter cards, title)
  const OV = [
    { a: .2, b: M.fest - .2, html: '<small>RIVAL STUDIOS PRESENTS</small><b>CHAPTER 1</b><i>THE SILENCE</i>' },
    { a: M.titleCard + .3, b: M.c2 - .5, html: '<b class="big">RIVAL FORCE</b><i>FINAL LEVEL</i>', cls: 'title' },
  ];
  setEnvI(scene, .2);
  return { update, cast: CAST, overlays: OV };
}
