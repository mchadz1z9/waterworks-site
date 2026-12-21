// AK3D: turns an Arcade Kit game into a real 3D game.
// The game keeps its rules and its 2D logical coordinates (x across, y down the board). This module puts a
// three.js WebGL view behind the kit's canvas: the board becomes a ground plane, things on it become lit 3D
// models with shadows, and the kit canvas (now transparent) is only used for the score / HUD text on top.
// Taps are turned back into board coordinates with a raycast, so game input code keeps working.
import * as THREE from 'three';
export { THREE };

const matCache = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .05, ...o }));
  return matCache.get(k);
}
const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
export const box = (w, h, d, c, o) => sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)));
export const sph = (r, c, o, seg = 20) => sh(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * .7 | 0)), mat(c, o)));
export const cyl = (rt, rb, h, c, o, seg = 20) => sh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c, o)));
export const cone = (r, h, c, o, seg = 16) => sh(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(c, o)));
export const torus = (r, t, c, o, arc = Math.PI * 2) => sh(new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 40, arc), mat(c, o)));
export function group(...kids) { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; }
export function at(m, x, y, z) { m.position.set(x, y, z); return m; }

// an emoji / text label as a camera-facing sprite (for small icons, never for the main characters)
const texCache = new Map();
export function label(txt, size = 1, color = '#fff') {
  const k = txt + color; let tex = texCache.get(k);
  if (!tex) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '96px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(txt, 64, 70); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; texCache.set(k, tex); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.set(size, size, size); return s;
}

// keeps one mesh per game object: sync(list, make, update). Meshes whose object left the list are removed.
export function pool(parent, make) {
  const map = new Map();
  return function sync(list, update) {
    const seen = new Set();
    for (const o of list) { let m = map.get(o); if (!m) { m = make(o); parent.add(m); map.set(o, m); } seen.add(o); if (update) update(m, o); }
    for (const [o, m] of map) if (!seen.has(o)) { parent.remove(m); map.delete(o); }
  };
}

/* view3d({ unit, bg, fog, cam:[x,y,z] (world, relative to board centre), look:[x,y,z], fov, ground:color|null, groundPad })
   unit = world units per logical pixel. Board centre is the world origin; logical (x,y) -> world (X,0,Z). */
export function view3d(o = {}) {
  const AK = window.AK, wrap = document.getElementById('akWrap'), cv2 = AK.canvas, W = AK.W, H = AK.H, U = o.unit || 1 / 40;
  const gl = document.createElement('canvas'); gl.id = 'akGL';
  gl.style.cssText = 'position:absolute;left:0;top:0;border-radius:14px;pointer-events:none;box-shadow:0 20px 60px rgba(0,0,0,.45);visibility:hidden'; // shown once it is sized over the board (no flash of a small canvas)
  wrap.insertBefore(gl, cv2);
  cv2.style.background = 'transparent'; cv2.style.boxShadow = 'none'; cv2.style.position = 'relative'; cv2.style.zIndex = '1';
  const R = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: false });
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(o.bg ?? 0x0b1022);
  if (o.fog) scene.fog = new THREE.Fog(o.bg ?? 0x0b1022, o.fog[0], o.fog[1]);
  const cam = new THREE.PerspectiveCamera(o.fov || 42, W / H, .1, 600);
  const camPos = new THREE.Vector3(...(o.cam || [0, W * U * 1.15, H * U * .62])), look = new THREE.Vector3(...(o.look || [0, 0, H * U * .04]));
  cam.position.copy(camPos); cam.lookAt(look);
  scene.add(new THREE.HemisphereLight(0xffffff, o.groundTint ?? 0x334155, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(W * U * .4, W * U * 1.2, H * U * .35); sun.castShadow = true;
  const ext = Math.max(W, H) * U * .75; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: .5, far: W * U * 4 });
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; scene.add(sun); scene.add(sun.target);
  const board = new THREE.Group(); scene.add(board);
  if (o.ground !== null) { const pad = o.groundPad ?? 0; const g = new THREE.Mesh(new THREE.BoxGeometry((W + pad) * U, .4, (H + pad) * U), mat(o.ground ?? 0x1e293b)); g.position.y = -.2; g.receiveShadow = true; board.add(g); }
  const P = (x, y, h = 0) => new THREE.Vector3((x - W / 2) * U, h, (y - H / 2) * U);
  const put = (m, x, y, h = 0) => { m.position.set((x - W / 2) * U, h, (y - H / 2) * U); return m; };
  // screen (logical canvas px) -> board coords, by casting onto the plane y = h
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function toGame(pt, h = 0) { ndc.set(pt.x / W * 2 - 1, -(pt.y / H * 2 - 1)); ray.setFromCamera(ndc, cam); plane.constant = -h; if (!ray.ray.intersectPlane(plane, hit)) return { x: -1e4, y: -1e4 }; return { ...pt, x: hit.x / U + W / 2, y: hit.z / U + H / 2 }; }
  // screen -> board x on the upright plane through board row gy (for paddles / buckets that slide sideways)
  const vplane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  function xAt(pt, gy) { ndc.set(pt.x / W * 2 - 1, -(pt.y / H * 2 - 1)); ray.setFromCamera(ndc, cam); vplane.constant = -(gy - H / 2) * U; if (!ray.ray.intersectPlane(vplane, hit)) return pt.x; return hit.x / U + W / 2; }
  // board coords -> logical screen px (to draw HUD text next to 3D things)
  const tmp = new THREE.Vector3();
  function toScreen(x, y, h = 0) { tmp.copy(P(x, y, h)).project(cam); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H }; }
  let lw = 0, lh = 0, shake = 0;
  function render(dt = 1 / 60) {
    const r = cv2.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    gl.style.left = (r.left - wr.left) + 'px'; gl.style.top = (r.top - wr.top) + 'px';
    if (Math.round(r.width) !== lw || Math.round(r.height) !== lh) { lw = Math.round(r.width); lh = Math.round(r.height); if (lw > 0 && lh > 0) { R.setSize(lw, lh, false); gl.style.width = lw + 'px'; gl.style.height = lh + 'px'; gl.style.visibility = ''; } }
    cam.position.copy(camPos); if (shake > 0) { shake = Math.max(0, shake - dt * 2.5); cam.position.x += (Math.random() - .5) * shake * .6; cam.position.y += (Math.random() - .5) * shake * .6; }
    cam.lookAt(look); R.render(scene, cam);
  }
  return { THREE, R, scene, cam, sun, board, U, P, put, toGame, toScreen, xAt, render, camPos, look, shake: v => { shake = Math.max(shake, v); } };
}

// little particle bursts: fx.burst(x, y, color, n) in board coords; fx.update(dt) each frame
export function particles(V, max = 300) {
  const geo = new THREE.BoxGeometry(1, 1, 1), list = [], grp = new THREE.Group(); V.board.add(grp);
  return {
    burst(x, y, color, n = 12, h = .3, spd = 4, size = .18) { for (let i = 0; i < n && list.length < max; i++) { const m = new THREE.Mesh(geo, mat(color, { emissive: color, emissiveIntensity: .35 })); m.scale.setScalar(size * (.6 + Math.random() * .8)); V.put(m, x, y, h); grp.add(m); const a = Math.random() * 6.28; list.push({ m, vx: Math.cos(a) * spd * (.3 + Math.random()), vy: 2 + Math.random() * spd, vz: Math.sin(a) * spd * (.3 + Math.random()), t: 0 }); } },
    update(dt) { for (const p of list) { p.t += dt; p.vy -= 14 * dt; p.m.position.x += p.vx * dt; p.m.position.y = Math.max(0, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt; p.m.rotation.x += dt * 6; p.m.rotation.y += dt * 5; p.m.scale.multiplyScalar(1 - dt * 1.2); }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].t > .9) { grp.remove(list[i].m); list.splice(i, 1); } },
    clear() { for (const p of list) grp.remove(p.m); list.length = 0; }
  };
}
