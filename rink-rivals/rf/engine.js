/* Rival Studios movie engine.
   Everything on screen is a function of the movie time T (the soundtrack's currentTime),
   so pausing, seeking and replaying always line up with the voices. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE };
const D2R = Math.PI / 180, V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = { lin: u => u, io: u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, out: u => 1 - Math.pow(1 - u, 3), in: u => u * u * u, back: u => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); } };
export function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export const lerp = (a, b, u) => a + (b - a) * u;
export const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

/* ---------------- renderer + post ---------------- */
export function makeStage(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .78;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), .04).texture; scene.environmentIntensity = .14;
  const camera = new THREE.PerspectiveCamera(40, W / H, .1, 3000);
  const composer = new EffectComposer(renderer); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), .5, .35, .92); composer.addPass(bloom);
  const glitch = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, amt: { value: 0 }, time: { value: 0 }, fade: { value: 0 }, tint: { value: new THREE.Color(0, 0, 0) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float amt,time,fade; uniform vec3 tint; varying vec2 vUv;
      float h(float n){ return fract(sin(n)*43758.5453); }
      void main(){ vec2 uv=vUv; float row=floor(uv.y*28.)+floor(time*14.); float r=h(row);
        if(r<amt*.55) uv.x+= (h(row+7.)-.5)*.18*amt;
        float s=.012*amt; vec4 c; c.r=texture2D(tDiffuse,uv+vec2(s,0.)).r; c.g=texture2D(tDiffuse,uv).g; c.b=texture2D(tDiffuse,uv-vec2(s,0.)).b; c.a=1.;
        if(amt>.05 && h(floor(uv.y*90.)+floor(time*30.))<amt*.08) c.rgb=mix(c.rgb,vec3(1.,.1,.9),.5);
        vec2 q=vUv-.5; c.rgb*=1.-dot(q,q)*.55;
        c.rgb+=tint; c.rgb=mix(c.rgb,vec3(0.),fade); gl_FragColor=c; }`
  });
  composer.addPass(glitch);
  composer.addPass(new OutputPass());
  const fxaa = new ShaderPass(FXAAShader); fxaa.material.uniforms.resolution.value.set(1 / W, 1 / H); composer.addPass(fxaa);
  let cw = W, ch = H;
  function resize(w, h) { cw = w; ch = h; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); const pr = renderer.getPixelRatio(); fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr)); bloom.resolution.set(w, h); }
  /* auto quality for the games: measure real frame times and step down (resolution, then glow, then shadows) until it runs smoothly */
  const weak = (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const PR = [Math.min(1.5, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1), 1, .85, .7, .55];
  const Q = { tier: weak ? 2 : 1, last: 0, acc: 0, n: 0, good: 0, dropped: false, shadowsOff: false };
  function applyQ() { const pr = PR[Q.tier]; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); resize(cw, ch);
    if (Q.tier >= 4 && !Q.shadowsOff) { Q.shadowsOff = true; scene.traverse(o => { if (o.isLight && o.castShadow) o.castShadow = false; }); } }
  let menuEl, lastMenuDraw = 0;
  function render() { const now = performance.now();
    // while a menu is up, the 3D scene is only a backdrop: draw it ~8 times a second so buttons stay snappy
    menuEl = menuEl || document.getElementById('menu'); if (menuEl && menuEl.style.display !== 'none') { Q.last = 0; Q.acc = Q.n = 0; if (now - lastMenuDraw < 120) return; lastMenuDraw = now; if (Q.tier >= 3) renderer.render(scene, camera); else composer.render(); return; }
    if (Q.last) { const ft = Math.min(.25, (now - Q.last) / 1000); if (ft < .2 && !document.hidden) { Q.acc += ft; Q.n++; } } Q.last = now;
    if (Q.acc > 2.5) { const avg = Q.acc / Q.n; Q.acc = 0; Q.n = 0;
      if (avg > .026 && Q.tier < 4) { Q.tier++; Q.dropped = true; Q.good = 0; applyQ(); }
      else if (avg < .013 && !Q.dropped && Q.tier > 0) { if (++Q.good >= 2) { Q.tier--; Q.good = 0; applyQ(); } } }
    if (Q.tier >= 3) renderer.render(scene, camera); else composer.render(); }
  return { renderer, scene, camera, composer, bloom, glitch, resize, render, Q, startQuality() { applyQ(); },
    /* build every shader once while the loading screen is still up, so the game doesn't freeze on its first frames */
    async warm() { try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) {}
      try { composer.render(); } catch (e) {} await new Promise(r => requestAnimationFrame(() => r())); } };
}

/* ---------------- textures ---------------- */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function windowTex(seed = 1) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0b0f1a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const r = hash(seed * 999 + x * 31 + y * 17); const lit = r > .45;
      g.fillStyle = lit ? ['#ffd88a', '#fff1c9', '#9be7ff', '#ffb36b'][Math.floor(r * 40) % 4] : '#101828';
      g.fillRect(x * 32 + 6, y * 16 + 4, 20, 9);
    }
  });
}
export function textTex(text, color = '#fff', bg = null, w = 512, h = 128, font = '900 84px system-ui,sans-serif') {
  return canvasTex(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 18; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 4); });
}

/* ---------------- the city ---------------- */
export function buildCity(scene, opts = {}) {
  const city = { winMats: [], power: 1 };
  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#050816') }, mid: { value: new THREE.Color('#1b1446') }, bot: { value: new THREE.Color('#5b1f63') } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 p; void main(){ float y=p.y; vec3 c=y>.08?mix(mid,top,smoothstep(.08,.6,y)):mix(bot,mid,smoothstep(-.05,.08,y)); gl_FragColor=vec4(c,1.); }' }));
  scene.add(sky); city.sky = sky;
  // stars + moon
  const sp = []; for (let i = 0; i < 1400; i++) { const a = hash(i) * Math.PI * 2, b = .12 + hash(i + 5000) * 1.3; sp.push(Math.cos(a) * Math.cos(b) * 1400, Math.sin(b) * 1400, Math.sin(a) * Math.cos(b) * 1400); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfd8ff', size: 2.2, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff4d6', fog: false })); moon.position.set(-500, 420, -900); scene.add(moon);
  scene.fog = new THREE.FogExp2('#1a1238', .0032);
  // lights
  scene.add(new THREE.HemisphereLight('#7a8cff', '#1a0f24', .55));
  const moonL = new THREE.DirectionalLight('#b9c6ff', 1.25); moonL.position.set(-60, 120, 40); moonL.castShadow = true;
  moonL.shadow.mapSize.set(2048, 2048); Object.assign(moonL.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 400 }); moonL.shadow.bias = -.0004; moonL.shadow.normalBias = .03;
  scene.add(moonL); scene.add(moonL.target); city.sun = moonL;
  // ground, street, sidewalks
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: '#15161d', roughness: .95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const roadTex = canvasTex(128, 512, (g, w, h) => { g.fillStyle = '#23242c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${hash(i) * .05})`; g.fillRect(hash(i + 1) * w, hash(i + 2) * h, 2, 2); } g.fillStyle = '#f5c542'; g.fillRect(60, 0, 3, h); g.fillRect(66, 0, 3, h); g.fillStyle = '#e5e7eb'; for (let y = 0; y < h; y += 64) { g.fillRect(28, y, 4, 34); g.fillRect(96, y, 4, 34); } });
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 30);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(18, 600), new THREE.MeshStandardMaterial({ map: roadTex, roughness: .85, metalness: 0 })); road.rotation.x = -Math.PI / 2; road.position.set(0, .02, -60); road.receiveShadow = true; scene.add(road);
  const swM = new THREE.MeshStandardMaterial({ color: '#3a3d48', roughness: .85 });
  for (const sx of [-12, 12]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(6, .25, 600), swM); sw.position.set(sx, .12, -60); sw.receiveShadow = true; scene.add(sw); }
  // buildings (merged per window texture so it's only a few draw calls)
  const groups = [[], [], []]; const keep = opts.keep || [];
  const add = (x, z, w, d, h) => { for (const k of keep) if (Math.abs(x - k[0]) < (w + k[2]) / 2 && Math.abs(z - k[1]) < (d + k[2]) / 2) return; const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); const sx = ny > .5 ? 0 : (nx > .5 ? d : w) / 8, sy = ny > .5 ? 0 : h / 8; uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); }
    g.translate(x, h / 2, z); groups[Math.floor(hash(x * 3 + z * 7) * 3)].push(g); };
  for (let gx = -11; gx <= 11; gx++) for (let gz = -20; gz <= 8; gz++) {
    const x = gx * 24 + (gx > 0 ? 6 : gx < 0 ? -6 : 0), z = gz * 24; if (gx === 0) continue;
    const far = Math.hypot(x, z + 60); const h = 14 + hash(gx * 13 + gz * 7) * (far < 120 ? 70 : 40) + (far < 80 ? 20 : 0);
    add(x, z, 16 + hash(gx + gz * 3) * 4, 16 + hash(gz - gx) * 4, h);
  }
  groups.forEach((gs, i) => { if (!gs.length) return; const t = windowTex(i + 1); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ color: ['#2a2f45', '#33283f', '#232c3a'][i], map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 1, roughness: .6, metalness: .35 });
    const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); city.winMats.push(m); });
  // street lamps + neon signs
  const poleG = new THREE.CylinderGeometry(.08, .1, 6, 8), bulbG = new THREE.SphereGeometry(.28, 12, 8);
  const poleM = new THREE.MeshStandardMaterial({ color: '#30343f', metalness: .7, roughness: .4 }); city.bulbM = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd27a', emissiveIntensity: 3 });
  const poles = new THREE.InstancedMesh(poleG, poleM, 40), bulbs = new THREE.InstancedMesh(bulbG, city.bulbM, 40); const mm = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) { const x = (i % 2 ? 9.6 : -9.6), z = 40 - Math.floor(i / 2) * 14; mm.makeTranslation(x, 3, z); poles.setMatrixAt(i, mm); mm.makeTranslation(x * .92, 6.05, z); bulbs.setMatrixAt(i, mm); }
  scene.add(poles, bulbs);
  city.neon = [];
  [['ARCADE', '#ff3df2', -15.2, 9, -6, 1], ['VOLT', '#3df2ff', 15.2, 12, -30, -1], ['PIZZA', '#ffb020', -15.2, 7, -42, 1], ['GAMES', '#7cff4d', 15.2, 8, 6, -1], ['RIVAL', '#ff5d5d', -15.2, 13, 20, 1]].forEach(([t, c, x, y, z, s]) => {
    const m = new THREE.MeshBasicMaterial({ map: textTex(t, c), transparent: true, toneMapped: false, fog: true }); const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), m);
    p.position.set(x, y, z); p.rotation.y = s * Math.PI / 2; scene.add(p); city.neon.push(m); });
  // the Core Tower
  const tw = new THREE.Group(); tw.position.set(0, 0, -70); scene.add(tw);
  const twM = new THREE.MeshPhysicalMaterial({ color: '#5a6280', metalness: .8, roughness: .35, clearcoat: .4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 9, 86, 8), twM); body.position.y = 43; body.castShadow = true; tw.add(body);
  city.ringM = new THREE.MeshStandardMaterial({ color: '#0ff', emissive: '#22e6ff', emissiveIntensity: 2.4 });
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(8.6 - i * .72, .22, 8, 48), city.ringM); r.rotation.x = Math.PI / 2; r.position.y = 10 + i * 13; tw.add(r); }
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(8, 6, 1.4, 24), twM); plat.position.y = 86.7; plat.castShadow = plat.receiveShadow = true; tw.add(plat);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 3, 24), new THREE.MeshStandardMaterial({ color: '#2a2e3c', roughness: .6 })); base.position.y = 1.5; tw.add(base);
  city.tower = tw; city.towerTop = new THREE.Vector3(0, 87.4, -70);
  // the Arcade Core crystal
  const core = new THREE.Group(); const coreM = new THREE.MeshStandardMaterial({ color: '#bff', emissive: '#1ee8ff', emissiveIntensity: 1.7, roughness: .1, metalness: .2, transparent: true, opacity: .95 });
  const cm = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), coreM); cm.scale.set(.9, 1.5, .9); core.add(cm);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.6, .05, 8, 48), city.ringM); core.add(halo); core.userData = { cm, halo, coreM };
  const coreL = new THREE.PointLight('#33eaff', 60, 40, 2); core.add(coreL); core.userData.light = coreL;
  scene.add(core); city.core = core;
  return city;
}

/* a rooftop to stand on (railing, vents, an antenna) */
export function buildRoof(scene, x, z, h, w = 22) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const m = new THREE.MeshStandardMaterial({ color: '#2b2f3c', roughness: .7, metalness: .2 }), t = windowTex(9); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 8, h / 8);
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: '#2a2f45', map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 1, roughness: .6 })); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .5, w + .6), m); top.position.y = h + .25; top.receiveShadow = true; g.add(top);
  const rm = new THREE.MeshStandardMaterial({ color: '#8b93a8', metalness: .8, roughness: .3 });
  for (const [a, b2, l, r] of [[0, w / 2, w, 0], [0, -w / 2, w, 0], [w / 2, 0, w, 1], [-w / 2, 0, w, 1]]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(l, .08, .08), rm); rail.position.set(a, h + 1.5, b2); if (r) rail.rotation.y = Math.PI / 2; g.add(rail); }
  for (let i = 0; i < 3; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2), m); v.position.set(-6 + i * 3.4, h + 1.3, 7); v.castShadow = true; g.add(v); }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.06, .12, 9, 6), rm); ant.position.set(8, h + 5, 8); g.add(ant);
  const blink = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3030', toneMapped: false })); blink.position.set(8, h + 9.6, 8); g.add(blink); g.userData.blink = blink;
  g.userData.y = h + .5; return g;
}

/* ---------------- characters ---------------- */
const PHYS = (c, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .45, metalness: .2, clearcoat: .35, clearcoatRoughness: .35 }, o));
const capsule = (r, l, m) => { const x = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); x.castShadow = true; return x; };
function limb(parent, at, r, len, mat) { const j = new THREE.Group(); j.position.copy(at); parent.add(j); const c = capsule(r, len, mat); c.position.y = -len / 2 - r * .3; j.add(c); return j; }
function starShape(n = 5, R = 1, r = .45) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return s; }
function boltShape() { const s = new THREE.Shape(); [[.15, 1], [-.45, -.05], [-.02, -.05], [-.2, -1], [.45, .15], [.04, .15], [.15, 1]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; }
function emblem(shape, color, size) { const g = new THREE.ExtrudeGeometry(shape, { depth: .25, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 2 }); g.center(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, metalness: .5, roughness: .3 })); m.scale.setScalar(size); return m; }

/* cfg: {scale, suit, suit2, trim, skin, boots, face:'skin'|'rock'|'mask'|'plate', hair, cape, emblem, extras(fn)} */
export function makeChar(scene, cfg) {
  const root = new THREE.Group(); scene.add(root); root.scale.setScalar(cfg.scale || 1);
  const suit = PHYS(cfg.suit, cfg.suitOpts || {}), suit2 = PHYS(cfg.suit2 || cfg.suit), boots = PHYS(cfg.boots || '#222', { metalness: .4 }), skinM = new THREE.MeshStandardMaterial({ color: cfg.skin || '#c68642', roughness: .55 });
  const trimM = new THREE.MeshStandardMaterial({ color: cfg.trim || '#fff', emissive: cfg.trim || '#fff', emissiveIntensity: cfg.trimGlow ?? 1.2, roughness: .3 });
  const j = {}; const C = { root, j, cfg, mats: { suit, suit2, boots, skinM, trimM } };
  j.hips = new THREE.Group(); j.hips.position.y = .98; root.add(j.hips);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), suit2); pelvis.scale.set(1.25, .8, .85); pelvis.castShadow = true; j.hips.add(pelvis);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.19, .028, 8, 28), trimM); belt.rotation.x = Math.PI / 2; belt.scale.set(1.12, .82, 1); belt.position.y = .07; j.hips.add(belt);
  j.spine = new THREE.Group(); j.spine.position.y = .1; j.hips.add(j.spine);
  const chest = capsule(.19, .26, suit); chest.scale.set(1.3, 1, .82); chest.position.y = .26; j.spine.add(chest);
  const abs = capsule(.15, .1, suit2); abs.scale.set(1.15, 1, .78); abs.position.y = .07; j.spine.add(abs);
  j.neck = new THREE.Group(); j.neck.position.y = .55; j.spine.add(j.neck);
  const neck = capsule(.06, .06, cfg.face === 'skin' ? skinM : suit2); neck.position.y = .03; j.neck.add(neck);
  j.head = new THREE.Group(); j.head.position.y = .14; j.neck.add(j.head);
  // head + face
  const headM = cfg.face === 'rock' ? new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: .9, flatShading: true }) : cfg.face === 'plate' ? PHYS('#140a1f', { metalness: .6 }) : skinM;
  const head = new THREE.Mesh(cfg.face === 'rock' ? new THREE.DodecahedronGeometry(.15, 1) : new THREE.SphereGeometry(.13, 28, 20), headM); head.scale.set(1, 1.15, 1.06); head.castShadow = true; j.head.add(head); C.headMesh = head;
  const eyes = new THREE.Group(); eyes.position.set(0, .02, .126); j.head.add(eyes); C.eyes = eyes;
  if (cfg.face === 'plate' || cfg.glowEyes) {
    const em = new THREE.MeshBasicMaterial({ color: cfg.eyeColor || '#ff2bd6', toneMapped: false });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.05, .018, .02), em); e.position.set(s * .045, .005, .012); e.rotation.z = s * -.25; eyes.add(e); }
    C.eyeGlow = em;
  } else {
    const wM = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .2 }), pM = new THREE.MeshStandardMaterial({ color: cfg.iris || '#3b2a1a', roughness: .1 });
    const hiM = new THREE.MeshBasicMaterial({ color: '#fff' });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.SphereGeometry(.026, 14, 10), wM); w.position.set(s * .045, 0, 0); w.scale.set(1, 1.1, .6); eyes.add(w); const p = new THREE.Mesh(new THREE.SphereGeometry(.015, 12, 8), pM); p.position.set(s * .045, 0, .012); p.scale.z = .5; eyes.add(p); const hi = new THREE.Mesh(new THREE.SphereGeometry(.004, 6, 4), hiM); hi.position.set(s * .045 + .006, .007, .02); eyes.add(hi); }
    const brM = new THREE.MeshStandardMaterial({ color: cfg.hair || '#222' });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.045, .009, .01), brM); b.position.set(s * .047, .038, .005); b.rotation.z = s * .12; eyes.add(b); }
  }
  if (cfg.mask) { const mk = new THREE.Mesh(new THREE.SphereGeometry(.1315, 28, 8, Math.PI / 2 - 1.25, 2.5, 1.28, .3), new THREE.MeshStandardMaterial({ color: cfg.mask, roughness: .35, side: THREE.DoubleSide })); head.add(mk); }
  if (cfg.face === 'skin') { const nose = new THREE.Mesh(new THREE.SphereGeometry(.019, 12, 8), skinM); nose.position.set(0, -.018, .147); nose.scale.set(.85, 1, .9); j.head.add(nose);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(.026, 10, 8), skinM); ear.position.set(s * .128, .0, -.005); ear.scale.set(.45, 1, .75); j.head.add(ear); } }
  // mouth: a dark rounded shape that opens with the voice
  const mouthM = new THREE.MeshStandardMaterial({ color: cfg.face === 'plate' ? '#ff2bd6' : '#3a0d12', emissive: cfg.face === 'plate' ? '#ff2bd6' : '#000', emissiveIntensity: cfg.face === 'plate' ? 1.5 : 0, roughness: .6 });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 10), mouthM); mouth.position.set(0, -.064, .128); mouth.scale.set(1.25, .18, .45); j.head.add(mouth); C.mouth = mouth;
  if (cfg.hair && cfg.face === 'skin') { const hm = new THREE.MeshStandardMaterial({ color: cfg.hair, roughness: .7 }); const hair = new THREE.Mesh(new THREE.SphereGeometry(.137, 24, 16, 0, Math.PI * 2, 0, Math.PI * .55), hm); hair.position.y = .018; hair.scale.set(1.04, 1.1, 1.1); hair.rotation.x = -.25; j.head.add(hair); C.hairM = hm; }
  // arms + legs
  const sh = .3;
  j.shL = limb(j.spine, new THREE.Vector3(.27, .42, 0), .068, .24, suit); j.shR = limb(j.spine, new THREE.Vector3(-.27, .42, 0), .068, .24, suit);
  for (const s of ['L', 'R']) { const pad = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), suit2); pad.scale.set(1.15, .9, 1); pad.castShadow = true; j['sh' + s].add(pad);
    j['el' + s] = limb(j['sh' + s], new THREE.Vector3(0, -sh, 0), .055, .22, cfg.gloves ? boots : suit);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.06, 14, 10), cfg.gloves ? boots : skinM); hand.position.y = -.3; hand.scale.set(.9, 1.1, .75); hand.castShadow = true; j['el' + s].add(hand); j['hand' + s] = hand; }
  j.hipL = limb(j.hips, new THREE.Vector3(.1, -.06, 0), .085, .34, suit2); j.hipR = limb(j.hips, new THREE.Vector3(-.1, -.06, 0), .085, .34, suit2);
  for (const s of ['L', 'R']) { j['kn' + s] = limb(j['hip' + s], new THREE.Vector3(0, -.44, 0), .07, .32, boots); const ft = new THREE.Mesh(new THREE.BoxGeometry(.11, .08, .24), boots); ft.position.set(0, -.44, .05); ft.castShadow = true; j['kn' + s].add(ft); }
  // emblem / cape / extras
  if (cfg.emblem) { const e = emblem(cfg.emblem === 'star' ? starShape() : cfg.emblem === 'bolt' ? boltShape() : starShape(6, 1, .7), cfg.trim, .085); e.position.set(0, .3, .16); j.spine.add(e); C.emblem = e; }
  if (cfg.cape) {
    const g = new THREE.PlaneGeometry(.62, 1.15, 6, 12); g.translate(0, -.575, 0); const m = new THREE.MeshStandardMaterial({ color: cfg.cape, roughness: .55, side: THREE.DoubleSide });
    const cape = new THREE.Mesh(g, m); cape.position.set(0, .5, -.15); cape.castShadow = true; j.spine.add(cape); C.cape = cape; C.capeBase = g.attributes.position.array.slice();
  }
  if (cfg.extras) cfg.extras(C, { suit, suit2, boots, skinM, trimM, PHYS });
  C.pose = {}; C.blink = 0;
  return C;
}

/* poses: joint -> [x,y,z] degrees. forward swing of an arm/leg is negative x. */
export const POSES = {
  idle: { shL: [4, 0, 9], shR: [4, 0, -9], elL: [-12, 0, 0], elR: [-12, 0, 0] },
  ready: { spine: [8, 0, 0], shL: [-55, 0, 18], elL: [-105, 0, 0], shR: [-55, 0, -18], elR: [-105, 0, 0], hipL: [-18, 0, 4], knL: [28, 0, 0], hipR: [12, 0, -4], knR: [20, 0, 0], drop: .08 },
  point: { shL: [4, 0, 9], elL: [-12, 0, 0], shR: [-88, 0, -6], elR: [-4, 0, 0], neck: [0, -8, 0] },
  wave: { shL: [4, 0, 9], elL: [-12, 0, 0], shR: [-10, 0, -150], elR: [-35, 0, 0], wave: 1 },
  punch: { spine: [6, -22, 0], shR: [-92, 0, -4], elR: [-4, 0, 0], shL: [-50, 0, 18], elL: [-110, 0, 0], hipL: [-25, 0, 0], knL: [25, 0, 0], hipR: [15, 0, 0], knR: [10, 0, 0] },
  windup: { spine: [2, 25, 0], shR: [20, 0, -30], elR: [-120, 0, 0], shL: [-60, 0, 20], elL: [-90, 0, 0], hipL: [-15, 0, 0], knL: [20, 0, 0] },
  cast: { spine: [4, 0, 0], shL: [-86, 0, 10], elL: [-6, 0, 0], shR: [-86, 0, -10], elR: [-6, 0, 0] },
  castR: { spine: [2, -10, 0], shL: [4, 0, 12], elL: [-20, 0, 0], shR: [-90, 0, -4], elR: [-2, 0, 0] },
  fly: { shR: [-172, 0, -4], elR: [-2, 0, 0], shL: [10, 0, 14], elL: [-15, 0, 0], hipL: [6, 0, 2], hipR: [12, 0, -2], knL: [14, 0, 0], knR: [24, 0, 0] },
  land: { spine: [24, 0, 0], neck: [-14, 0, 0], shR: [-30, 0, -24], elR: [-10, 0, 0], shL: [-10, 0, 30], elL: [-40, 0, 0], hipL: [-92, 0, 6], knL: [96, 0, 0], hipR: [18, 0, -4], knR: [112, 0, 0], drop: .5 },
  cheer: { shL: [0, 0, 158], elL: [-12, 0, 0], shR: [0, 0, -158], elR: [-12, 0, 0], neck: [-12, 0, 0] },
  fistUp: { shL: [4, 0, 9], elL: [-12, 0, 0], shR: [-20, 0, -162], elR: [-6, 0, 0], neck: [-8, 0, 0] },
  evilArms: { shL: [-20, 0, 115], elL: [-35, 0, 0], shR: [-20, 0, -115], elR: [-35, 0, 0], neck: [-8, 0, 0] },
  block: { spine: [8, 0, 0], shL: [-80, -30, 0], elL: [-95, 0, 0], shR: [-80, 30, 0], elR: [-95, 0, 0], hipL: [-10, 0, 0], knL: [15, 0, 0] },
  hit: { spine: [-22, 0, 0], neck: [-18, 0, 0], shL: [-30, 0, 55], elL: [-30, 0, 0], shR: [-30, 0, -55], elR: [-30, 0, 0], hipL: [-25, 0, 0], knL: [30, 0, 0] },
  kneel: { spine: [18, 0, 0], neck: [10, 0, 0], shL: [-20, 0, 18], elL: [-30, 0, 0], shR: [-30, 0, -18], elR: [-25, 0, 0], hipL: [-80, 0, 0], knL: [90, 0, 0], hipR: [10, 0, 0], knR: [110, 0, 0], drop: .48 },
  scared: { spine: [-6, 0, 0], shL: [-45, 0, 32], elL: [-128, 0, 0], shR: [-45, 0, -32], elR: [-128, 0, 0], neck: [-14, 0, 0] },
  slamUp: { spine: [-10, 0, 0], shL: [-170, 0, 12], elL: [-30, 0, 0], shR: [-170, 0, -12], elR: [-30, 0, 0], hipL: [-30, 0, 0], knL: [60, 0, 0], hipR: [-30, 0, 0], knR: [60, 0, 0] },
  slam: { spine: [40, 0, 0], shL: [-60, 0, 10], elL: [-10, 0, 0], shR: [-60, 0, -10], elR: [-10, 0, 0], hipL: [-60, 0, 0], knL: [80, 0, 0], hipR: [-20, 0, 0], knR: [70, 0, 0], drop: .35 },
  sword: { shL: [4, 0, 12], elL: [-25, 0, 0], shR: [-38, 0, -12], elR: [-62, 0, 0] },
  swordUp: { shL: [-30, 0, 20], elL: [-40, 0, 0], shR: [-175, 0, -8], elR: [-6, 0, 0], neck: [-10, 0, 0] },
  swordPoint: { spine: [4, -12, 0], shL: [4, 0, 18], elL: [-20, 0, 0], shR: [-92, 0, -2], elR: [0, 0, 0] },
  handsHips: { shL: [12, 0, 32], elL: [-100, -70, 0], shR: [12, 0, -32], elR: [-100, 70, 0] },
  armsFold: { shL: [-40, 25, 12], elL: [-120, 0, 0], shR: [-40, -25, -12], elR: [-120, 0, 0] },
  carry: { shL: [-60, 0, 10], elL: [-70, 0, 0], shR: [-60, 0, -10], elR: [-70, 0, 0] },
  reach: { shR: [-130, 0, -10], elR: [-5, 0, 0], shL: [4, 0, 10], elL: [-12, 0, 0], neck: [-12, 0, 0] },
  frozen: { spine: [16, 0, 0], shL: [45, 0, 10], elL: [-70, 0, 0], shR: [-55, 0, -10], elR: [-70, 0, 0], hipL: [-50, 0, 0], knL: [60, 0, 0], hipR: [30, 0, 0], knR: [70, 0, 0] },
};
const JN = ['spine', 'neck', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR'];

/* apply a pose blend + procedural motion. st = {pose, prevPose, pw (0..1 blend), mode, speed, t, talk (0..1), look:{x,y}} */
export function poseChar(C, st) {
  const A = POSES[st.prevPose] || POSES.idle, B = POSES[st.pose] || POSES.idle, w = st.pw;
  const get = (P, k) => P[k] || [0, 0, 0];
  const r = {}; for (const k of JN) { const a = get(A, k), b = get(B, k); r[k] = [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)]; }
  let drop = lerp(A.drop || 0, B.drop || 0, w), bob = 0, t = st.t;
  // breathing / idle sway
  r.spine[0] += Math.sin(t * 1.7) * 1.2; r.shL[2] += Math.sin(t * 1.7) * 1.5; r.shR[2] -= Math.sin(t * 1.7) * 1.5;
  if (st.mode === 'run' || st.mode === 'walk') {
    const run = st.mode === 'run', ph = st.phase, a = run ? 1 : .45, s = Math.sin(ph), c = Math.cos(ph);
    r.hipL[0] = -s * 48 * a - 8; r.hipR[0] = s * 48 * a - 8; r.knL[0] = Math.max(0, c) * 70 * a + 10; r.knR[0] = Math.max(0, -c) * 70 * a + 10;
    r.shL[0] = s * 50 * a; r.shR[0] = -s * 50 * a; r.elL[0] = -60 * a - 20; r.elR[0] = -60 * a - 20; r.shL[2] = 12; r.shR[2] = -12;
    r.spine[0] = (run ? 16 : 4); r.spine[1] = s * 8 * a; bob = Math.abs(Math.cos(ph)) * .06 * a;
  }
  if (st.mode === 'fly') { r.hipL[0] += Math.sin(t * 3) * 4; r.hipR[0] -= Math.sin(t * 3) * 4; }
  if (st.mode === 'hover') { bob = Math.sin(t * 1.6) * .08; r.knL[0] += 8; r.knR[0] += 12; }
  // talking gesture: small arm + head motion while speaking in idle-ish poses
  if (st.talk > 0 && (st.pose === 'idle' || st.pose === 'handsHips' || st.pose === 'sword')) {
    const g = st.talk; r.shR[0] += -18 * g + Math.sin(t * 3.1) * 8 * g; r.elR[0] += -35 * g + Math.sin(t * 4.3) * 10 * g; r.neck[0] += Math.sin(t * 5.5) * 3 * g; r.neck[1] += Math.sin(t * 2.3) * 4 * g;
  }
  if (B.wave) r.elR[2] = Math.sin(t * 9) * 25;
  r.neck[1] += (st.look ? st.look.y : 0); r.neck[0] += (st.look ? st.look.x : 0);
  for (const k of JN) { const o = C.j[k]; if (!o) continue; o.rotation.set(r[k][0] * D2R, r[k][1] * D2R, r[k][2] * D2R); }
  C.j.hips.position.y = .98 - drop + bob;
  // head follows neck slightly
  C.j.head.rotation.set(r.neck[0] * .4 * D2R, r.neck[1] * .5 * D2R, 0);
  // blink
  const bl = (t * 1000 + C.cfg.scale * 777) % 3900 < 120;
  C.eyes.scale.y = bl && !C.eyeGlow ? .1 : 1;
  // mouth
  const m = st.mouth || 0; C.mouth.scale.y = .18 + m * 1.05; C.mouth.scale.x = 1.25 - m * .25;
  if (C.eyeGlow) C.mouth.material.emissiveIntensity = 1 + m * 4;
  // cape flutter
  if (C.cape) { const p = C.cape.geometry.attributes.position, b = C.capeBase, amp = st.mode === 'fly' ? .35 : st.mode === 'run' ? .22 : .05, lift = st.mode === 'fly' ? 1.2 : st.mode === 'run' ? .7 : .05;
    for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], d = -y; p.setXYZ(i, x * (1 + d * .3), y * (1 - lift * .5 * d / 1.15), -d * lift * .8 + Math.sin(t * 7 + d * 5 + x * 3) * amp * d * .5 - d * .05); }
    p.needsUpdate = true; C.cape.geometry.computeVertexNormals(); }
}

/* ---------------- tracks: where everyone is at time T ---------------- */
export class Tracks {
  constructor() { this.k = {}; }
  key(who, t, o) { (this.k[who] ||= []).push(Object.assign({ t }, o)); return this; }
  done() { for (const w in this.k) { const L = this.k[w].sort((a, b) => a.t - b.t); let p = [0, 0, 0], ry = 0, pose = 'idle', mode = 'stand', vis = 1, pitch = 0, roll = 0, sc = 1;
    for (const k of L) { p = k.p ||= p; ry = k.ry ??= ry; pose = k.pose ||= pose; mode = k.mode ||= mode; vis = k.vis ??= vis; pitch = k.pitch ??= pitch; roll = k.roll ??= roll; sc = k.sc ??= sc; } } }
  at(who, T) {
    const L = this.k[who]; if (!L || !L.length) return null; let i = 0; while (i < L.length - 1 && L[i + 1].t <= T) i++;
    const a = L[i], b = L[i + 1]; if (T < a.t) return { p: a.p, ry: a.ry, pose: a.pose, prevPose: a.pose, pw: 1, mode: a.mode, vis: a.vis, pitch: a.pitch, roll: a.roll, sc: a.sc, vel: 0, dir: 0 };
    let p = a.p, ry = a.ry, pitch = a.pitch, roll = a.roll, sc = a.sc, mode = a.mode, vel = 0, dir = 0;
    if (b && !b.cut) { const u0 = clamp((T - a.t) / (b.t - a.t)), e = ease[b.ease || 'io'], u = e(u0);
      p = b.arc ? arcPos(a.p, b.p, u, b.arc) : lerp3(a.p, b.p, u); ry = lerp(a.ry, b.ry, e(clamp(u0 * (b.turn || 1)))); pitch = lerp(a.pitch, b.pitch, u); roll = lerp(a.roll, b.roll, u); sc = lerp(a.sc, b.sc, u);
      const dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2], dy = b.p[1] - a.p[1]; const dist = Math.hypot(dx, dy, dz);
      if (dist > .01 && u0 > 0 && u0 < 1) { mode = b.via || b.mode || a.mode; vel = dist / (b.t - a.t); dir = Math.atan2(dx, dz); } }
    const pp = i > 0 ? L[i - 1].pose : a.pose; const pw = clamp((T - a.t) / (a.blend || .28));
    return { p, ry, pose: a.pose, prevPose: pp, pw: ease.io(pw), mode, vis: a.vis, pitch, roll, sc, vel, dir, key: a };
  }
}
export function arcPos(a, b, u, h) { const p = lerp3(a, b, u); p[1] += Math.sin(u * Math.PI) * h; return p; }

/* camera keys: {t, p, l, fov, cut(default true), ease, shake, roll} — p/l may be functions of T */
export class Cam {
  constructor() { this.k = []; }
  shot(t, p, l, o = {}) { this.k.push(Object.assign({ t, p, l, cut: true }, o)); return this; }
  move(t, p, l, o = {}) { this.k.push(Object.assign({ t, p, l, cut: false }, o)); return this; }
  done() { this.k.sort((a, b) => a.t - b.t); }
  at(T) {
    const L = this.k; let i = 0; while (i < L.length - 1 && L[i + 1].t <= T) i++;
    const a = L[i], b = L[i + 1], ev = (x) => typeof x === 'function' ? x(T) : x;
    let p = ev(a.p), l = ev(a.l), fov = a.fov || 40, roll = a.roll || 0;
    if (b && !b.cut) { const u = (ease[b.ease || 'io'])(clamp((T - a.t) / (b.t - a.t))); p = lerp3(p, ev(b.p), u); l = lerp3(l, ev(b.l), u); fov = lerp(fov, b.fov || 40, u); roll = lerp(roll, b.roll || 0, u); }
    return { p, l, fov, roll, shake: a.shake || 0, shot: a };
  }
}

/* ---------------- particle bursts (deterministic) ---------------- */
export class Bursts {
  constructor(scene, n = 2400) {
    this.n = n; this.list = []; const g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .22, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  add(t, at, o = {}) { this.list.push(Object.assign({ t, at, n: 60, sp: 8, life: 1.2, g: -9, col: '#ffcc66', seed: this.list.length * 101 + 7, up: 0 }, o)); }
  update(T) {
    let k = 0; const c = new THREE.Color();
    for (const b of this.list) { const tau = T - b.t; if (tau < 0 || tau > b.life) continue; const f = 1 - tau / b.life; c.set(b.col);
      const at = typeof b.at === 'function' ? b.at(b.t) : b.at;
      for (let i = 0; i < b.n && k < this.n; i++, k++) { const s = b.seed + i * 3.1, th = hash(s) * Math.PI * 2, ph = Math.acos(2 * hash(s + 1) - 1), v = b.sp * (.35 + hash(s + 2) * .65);
        const vx = Math.sin(ph) * Math.cos(th) * v, vy = Math.abs(Math.cos(ph)) * v * (b.up ? 1 : (hash(s + 3) > .5 ? 1 : -1)) + b.up, vz = Math.sin(ph) * Math.sin(th) * v;
        this.pos[k * 3] = at[0] + vx * tau; this.pos[k * 3 + 1] = Math.max(.05, at[1] + vy * tau + .5 * b.g * tau * tau); this.pos[k * 3 + 2] = at[2] + vz * tau;
        this.col[k * 3] = c.r * f * 2; this.col[k * 3 + 1] = c.g * f * 2; this.col[k * 3 + 2] = c.b * f * 2; } }
    for (; k < this.n; k++) { this.pos[k * 3 + 1] = -999; }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
  }
}

/* beam between two points */
export function makeBeam(scene, color, r = .12) {
  const g = new THREE.CylinderGeometry(r, r, 1, 10, 1, true); g.translate(0, .5, 0); g.rotateX(Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const core = new THREE.Mesh(g, m); const glowM = m.clone(); glowM.opacity = .35; const glow = new THREE.Mesh(g, glowM); glow.scale.set(3, 3, 1); core.add(glow);
  core.visible = false; scene.add(core);
  core.set = (a, b, o = 1, w = 1) => { if (o <= 0) { core.visible = false; return; } core.visible = true; core.position.set(a[0], a[1], a[2]); const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); core.lookAt(b[0], b[1], b[2]); core.scale.set(w, w, d); m.opacity = .9 * o; glowM.opacity = .35 * o; };
  return core;
}
/* expanding ring on the ground */
export function makeRing(scene, color) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const r = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 64), m); r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r);
  r.set = (at, rad, o) => { if (o <= 0) { r.visible = false; return; } r.visible = true; r.position.set(at[0], at[1], at[2]); r.scale.setScalar(Math.max(.01, rad)); m.opacity = o; };
  return r;
}
