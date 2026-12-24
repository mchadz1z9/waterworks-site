/* Pack Rip in 3D: a shiny foil pack on a lit stage that shakes, leaks light and tears open.
   The rules, coins and cards stay in packs.html; this file only draws the opening scene and reads its state:
   the tap target is still #bigpack (now see-through) and the charge comes from window.PK3.state(). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function init(host) {
  const cv = document.createElement('canvas'); cv.id = 'p3d'; host.prepend(cv);
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070f'); scene.fog = new THREE.Fog('#05070f', 9, 22);
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .9;
  const cam = new THREE.PerspectiveCamera(38, 1, .1, 60); cam.position.set(0, .4, 9); cam.lookAt(0, 0, 0);

  /* ---------- the stage: a glossy floor, a spotlight and drifting sparkles ---------- */
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: '#0b1020', metalness: .6, roughness: .22 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.2; scene.add(floor);
  const spot = new THREE.SpotLight('#ffffff', 60, 20, .45, .5, 1.4); spot.position.set(0, 7, 3); spot.target.position.set(0, -.5, 0); scene.add(spot, spot.target);
  scene.add(new THREE.HemisphereLight('#c7d2fe', '#0b1020', .5));
  const rim = new THREE.PointLight('#f472b6', 18, 12, 2); rim.position.set(-3, 1, -2); scene.add(rim); const rim2 = new THREE.PointLight('#38bdf8', 18, 12, 2); rim2.position.set(3, 1.5, -2); scene.add(rim2);
  const beamT = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); return t; })();
  const beamM = new THREE.MeshBasicMaterial({ map: beamT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: .35, color: '#fff7d6' });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 48, 1, true), beamM); beam.position.set(0, 2.3, 0); scene.add(beam);
  const NS = 220, sPos = new Float32Array(NS * 3), sV = []; for (let i = 0; i < NS; i++) { sPos[i * 3] = (Math.random() - .5) * 14; sPos[i * 3 + 1] = (Math.random() - .5) * 8; sPos[i * 3 + 2] = -Math.random() * 8; sV.push(.1 + Math.random() * .3); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sparks = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: .07, map: dotT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fde68a' })); scene.add(sparks);

  /* ---------- the pack: a puffy foil pouch with crimped ends, in two parts (the strip that tears off and the body) ---------- */
  const PW = 1.8, PH = 2.5, TEAR = .18;   // tear line at 18% from the top, like the old pack
  /* a box whose two faces bulge out like a filled pouch, flat at the crimped end(s) and at the sides */
  function pouch(w, h, segX, segY, flatTop, flatBot) { const g = new THREE.BoxGeometry(w, h, .14, segX, segY, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i), z = p.getZ(i), ty = (y + h / 2) / h, ex = Math.min(1, (1 - Math.abs(x)) * 6);
      const ey = Math.min(1, flatBot ? ty * 4 : 1, flatTop ? (1 - ty) * 4 : 1); p.setZ(i, z + Math.sign(z) * .2 * ex * ey); }
    g.computeVertexNormals(); return g; }
  const foilCanvas = document.createElement('canvas'); foilCanvas.width = 512; foilCanvas.height = 712; const fx = foilCanvas.getContext('2d');
  const foilT = new THREE.CanvasTexture(foilCanvas); foilT.colorSpace = THREE.SRGBColorSpace; foilT.anisotropy = 8;
  function paintFoil(grad, emoji, name) { const w = 512, h = 712, cols = (grad.match(/#[0-9a-f]{3,8}/gi) || ['#334155', '#0f172a']);
    const g = fx.createLinearGradient(0, 0, w * .6, h); cols.forEach((c, i) => g.addColorStop(cols.length > 1 ? i / (cols.length - 1) : 0, c)); fx.fillStyle = g; fx.fillRect(0, 0, w, h);
    for (let i = -20; i < 40; i++) { fx.fillStyle = `rgba(255,255,255,${i % 3 ? .04 : .1})`; fx.beginPath(); fx.moveTo(i * 30, 0); fx.lineTo(i * 30 + 14, 0); fx.lineTo(i * 30 - 260, h); fx.lineTo(i * 30 - 274, h); fx.fill(); }
    fx.fillStyle = 'rgba(0,0,0,.25)'; fx.fillRect(0, h * TEAR - 3, w, 6); fx.fillStyle = 'rgba(255,255,255,.5)'; for (let x = 0; x < w; x += 18) fx.fillRect(x, h * TEAR - 1, 9, 2);
    fx.font = '220px system-ui,Apple Color Emoji,Segoe UI Emoji'; fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.fillText(emoji || '🎴', w / 2, h * .52);
    fx.font = '900 46px system-ui'; fx.lineWidth = 8; fx.strokeStyle = 'rgba(0,0,0,.55)'; fx.strokeText((name || '').toUpperCase(), w / 2, h * .82); fx.fillStyle = '#fff'; fx.fillText((name || '').toUpperCase(), w / 2, h * .82);
    fx.font = '800 30px system-ui'; fx.fillStyle = 'rgba(255,255,255,.85)'; fx.fillText('ARCADE RIVALS', w / 2, h * .09); foilT.needsUpdate = true; }
  const foilM = new THREE.MeshPhysicalMaterial({ map: foilT, metalness: .55, roughness: .22, clearcoat: 1, clearcoatRoughness: .1, iridescence: .7, iridescenceIOR: 1.4, sheen: .5, sheenColor: '#ffffff' });
  const crimpT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 64; i += 4) { x.fillStyle = i % 8 ? '#cbd5e1' : '#64748b'; x.fillRect(i, 0, 4, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(10, 1); return t; })();
  const crimpM = new THREE.MeshStandardMaterial({ map: crimpT, metalness: .9, roughness: .3 });
  const pack = new THREE.Group(); scene.add(pack);
  const topH = PH * TEAR, botH = PH - topH;
  /* the uv of each part is the matching slice of the foil art */
  function sliceUV(g, v0, v1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0)); uv.needsUpdate = true; return g; }
  const topPart = new THREE.Group(), body = new THREE.Group(); pack.add(topPart, body);
  const topMesh = new THREE.Mesh(sliceUV(pouch(PW, topH, 24, 4, true, false), 1 - TEAR, 1), foilM); topPart.add(topMesh); topPart.position.y = PH / 2 - topH / 2;
  const bodyMesh = new THREE.Mesh(sliceUV(pouch(PW, botH, 24, 20, false, true), 0, 1 - TEAR), foilM); body.add(bodyMesh); body.position.y = -PH / 2 + botH / 2;
  const crT = new THREE.Mesh(new THREE.BoxGeometry(PW * 1.02, .12, .05), crimpM); crT.position.y = topH / 2 + .04; topPart.add(crT);
  const crB = new THREE.Mesh(new THREE.BoxGeometry(PW * 1.02, .12, .05), crimpM); crB.position.y = -botH / 2 - .04; body.add(crB);
  /* light leaking from the tear line while you charge it */
  const leakM = new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const leak = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.04, .06), leakM); leak.position.set(0, PH / 2 - topH, .26); pack.add(leak);
  const leakGlow = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.6, 1.1), new THREE.MeshBasicMaterial({ map: dotT, color: '#facc15', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); leakGlow.position.copy(leak.position); leakGlow.position.z = .28; pack.add(leakGlow);
  const leakL = new THREE.PointLight('#facc15', 0, 6, 2); leakL.position.set(0, PH / 2 - topH, 1); pack.add(leakL);
  /* burst: a flash of light and a shower of foil bits */
  const NB = 260, bPos = new Float32Array(NB * 3), bV = new Float32Array(NB * 3), bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const bits = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: .12, map: dotT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff' })); bits.visible = false; scene.add(bits);
  const flashL = new THREE.PointLight('#ffffff', 0, 14, 1.5); flashL.position.set(0, .3, 2); scene.add(flashL);

  /* ---------- follow the page's state ---------- */
  const bp = document.getElementById('bigpack');
  let key = '', burstT = -1, shown = false, last = performance.now(), t = 0, packY = 0, packS = 1, slow = 0;
  function reset() { topPart.position.set(0, PH / 2 - topH / 2, 0); topPart.rotation.set(0, 0, 0); body.position.set(0, -PH / 2 + botH / 2, 0); body.rotation.set(0, 0, 0); body.scale.setScalar(1); pack.visible = true; burstT = -1; bits.visible = false; foilM.opacity = 1; foilM.transparent = false; }
  function fit() { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; if (cv._w !== w || cv._h !== h) { cv._w = w; cv._h = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }
  /* place the 3D pack where the page's (now see-through) tap area is */
  const v3 = new THREE.Vector3();
  function placeOnTarget() { const r = bp.getBoundingClientRect(), hr = host.getBoundingClientRect(); if (!r.width) return; const cx = (r.left + r.width / 2 - hr.left) / hr.width * 2 - 1, cy = -((r.top + r.height / 2 - hr.top) / hr.height * 2 - 1);
    v3.set(cx, cy, .5).unproject(cam).sub(cam.position).normalize(); const d = -cam.position.z / v3.z; packY = cam.position.y + v3.y * d; const xx = cam.position.x + v3.x * d;
    const visH = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.z, want = r.height / hr.height * visH; packS = want / PH; pack.position.x = xx; }
  function frame(now) { requestAnimationFrame(frame); const on = host.classList.contains('on'); if (!on) { shown = false; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; fit();
    const st = window.PK3 && PK3.state ? PK3.state() : { charge: 0 }, k = st.key || '';
    if (k !== key) { key = k; reset(); if (st.pack) paintFoil(st.pack[6], st.pack[1], st.pack[0]); const col = new THREE.Color(st.col || '#facc15'); leakM.color.copy(col); leakGlow.material.color.copy(col); leakL.color.copy(col); bits.material.color.copy(col).lerp(new THREE.Color('#ffffff'), .3); beamM.color.copy(col).lerp(new THREE.Color('#ffffff'), .6); }
    const visible = bp.style.display !== 'none', burst = bp.classList.contains('burst');
    placeOnTarget();
    if (burst && burstT < 0) { burstT = 0; bits.visible = true; for (let i = 0; i < NB; i++) { bPos[i * 3] = pack.position.x + (Math.random() - .5) * PW * packS; bPos[i * 3 + 1] = packY + PH * packS * (.5 - TEAR); bPos[i * 3 + 2] = .3; const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 6 * (st.big ? 1.4 : 1); bV[i * 3] = Math.cos(a) * s; bV[i * 3 + 1] = Math.sin(a) * s + 2; bV[i * 3 + 2] = (Math.random() - .3) * 4; } }
    const charge = st.charge || 0;
    if (burstT >= 0) { burstT += dt; const u = burstT; topPart.position.y += dt * 9; topPart.position.x += dt * 2.5; topPart.rotation.z -= dt * 7; topPart.rotation.x += dt * 4;
      body.position.y -= dt * (u < .2 ? 0 : 3); body.scale.setScalar(Math.max(.01, 1 - u * 1.2)); flashL.intensity = Math.max(0, 80 * (1 - u * 2.5)); flashL.color.copy(leakL.color);
      for (let i = 0; i < NB; i++) { bV[i * 3 + 1] -= 9 * dt; bPos[i * 3] += bV[i * 3] * dt; bPos[i * 3 + 1] += bV[i * 3 + 1] * dt; bPos[i * 3 + 2] += bV[i * 3 + 2] * dt; } bGeo.attributes.position.needsUpdate = true; bits.material.opacity = Math.max(0, 1 - u / 1.6);
      leak.visible = leakGlow.visible = false; if (u > 1.8) bits.visible = false; }
    else { leak.visible = leakGlow.visible = true; const sh = charge / 100, amp = sh * sh * .12; flashL.intensity = 0;
      pack.rotation.set(Math.sin(t * 1.3) * .05 + (Math.random() - .5) * amp, Math.sin(t * .8) * .28 + (Math.random() - .5) * amp * 2, (Math.random() - .5) * amp);
      leak.scale.x = Math.max(.001, sh); leakM.opacity = sh; leakGlow.material.opacity = sh * .9; leakL.intensity = sh * 14; }
    pack.visible = visible || burstT >= 0 && burstT < 1.2; pack.position.y = packY + (burstT < 0 ? Math.sin(t * 2.2) * .06 : 0); pack.scale.setScalar(packS);
    /* the stage lights turn to the color of the best card once it opens */
    beam.rotation.y += dt * .2; beamM.opacity = .22 + (burstT >= 0 ? .25 * Math.max(0, 1 - burstT) : charge / 400);
    for (let i = 0; i < NS; i++) { sPos[i * 3 + 1] += sV[i] * dt; if (sPos[i * 3 + 1] > 4) sPos[i * 3 + 1] = -4; } sGeo.attributes.position.needsUpdate = true;
    rim.intensity = 14 + Math.sin(t * 1.7) * 4; rim2.intensity = 14 + Math.cos(t * 1.3) * 4;
    R.render(scene, cam);
    if (dt > .034) { if (++slow > 90 && R.getPixelRatio() > .8) { R.setPixelRatio(R.getPixelRatio() - .25); cv._w = 0; slow = 0; } } else slow = Math.max(0, slow - 1); }
  host.classList.add('three'); requestAnimationFrame(frame);
  return { ok: true };
}
