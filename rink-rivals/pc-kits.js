/* Rival PC downloads: starter kits you download into your pretend computer, open, run and change. All original code. */
window.PCKITS=[
{id:'website',ic:'🌐',name:'My First Website',cat:'Websites',size:'14 KB',desc:'A 3-page website with a menu, a home page, an about page and a gallery. Change the words and colors to make it yours.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>My Website</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <nav>
    <b>⭐ My Site</b>
    <a href="index.html" class="on">Home</a>
    <a href="about.html">About me</a>
    <a href="gallery.html">Gallery</a>
  </nav>
  <header class="hero">
    <h1>Welcome to my website!</h1>
    <p>I built this on Rival PC. Click around, then open the files and change everything.</p>
    <button id="hi">Say hi 👋</button>
  </header>
  <main class="cards">
    <div class="card"><span>🎮</span><h3>Games</h3><p>My favorite games are…</p></div>
    <div class="card"><span>🏒</span><h3>Sports</h3><p>The team I cheer for is…</p></div>
    <div class="card"><span>🍕</span><h3>Food</h3><p>The best food ever is…</p></div>
  </main>
  <script src="script.js"></script>
</body>
</html>
`,
'about.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>About me</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <nav>
    <b>⭐ My Site</b>
    <a href="index.html">Home</a>
    <a href="about.html" class="on">About me</a>
    <a href="gallery.html">Gallery</a>
  </nav>
  <main class="page">
    <h1>About me</h1>
    <p>Hi! I'm a coder in training. Here are some facts about me:</p>
    <ul>
      <li>I like making games</li>
      <li>My favorite color is <b style="color:#38bdf8">blue</b></li>
      <li>One day I want to build…</li>
    </ul>
  </main>
</body>
</html>
`,
'gallery.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Gallery</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <nav>
    <b>⭐ My Site</b>
    <a href="index.html">Home</a>
    <a href="about.html">About me</a>
    <a href="gallery.html" class="on">Gallery</a>
  </nav>
  <main class="page">
    <h1>Gallery</h1>
    <p>Click a picture to make it spin.</p>
    <div class="gallery">
      <img src="star.svg" alt="star">
      <div class="emoji">🚀</div>
      <div class="emoji">🌈</div>
      <div class="emoji">🐉</div>
    </div>
  </main>
  <script src="script.js"></script>
</body>
</html>
`,
'style.css':`* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; }
nav { display: flex; gap: 18px; align-items: center; padding: 14px 24px; background: #1e293b; }
nav b { margin-right: auto; font-size: 20px; }
nav a { color: #94a3b8; text-decoration: none; font-weight: 700; }
nav a.on, nav a:hover { color: #38bdf8; }
.hero { text-align: center; padding: 60px 20px; background: linear-gradient(135deg, #6366f1, #ec4899); }
.hero h1 { font-size: 40px; margin: 0 0 10px; }
button { font: 800 16px system-ui; padding: 12px 22px; border: 0; border-radius: 12px; background: #fff; color: #111; cursor: pointer; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; padding: 24px; }
.card { background: #1e293b; border-radius: 16px; padding: 20px; transition: transform .2s; }
.card:hover { transform: translateY(-6px); }
.card span { font-size: 40px; }
.page { max-width: 800px; margin: 0 auto; padding: 24px; line-height: 1.6; }
.gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 14px; }
.gallery img, .emoji { width: 100%; aspect-ratio: 1; background: #1e293b; border-radius: 16px; display: grid; place-items: center; font-size: 60px; cursor: pointer; transition: transform .6s; }
.spin { transform: rotate(360deg); }
`,
'script.js':`// This runs on every page that has <script src="script.js">
const hi = document.getElementById('hi');
if (hi) {
  hi.onclick = () => alert('Hi! Thanks for visiting my website 😄');
}

document.querySelectorAll('.gallery > *').forEach(pic => {
  pic.onclick = () => pic.classList.toggle('spin');
});

console.log('script.js loaded!');
`,
'star.svg':`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38" fill="#facc15" stroke="#f59e0b" stroke-width="3"/></svg>
`,
'README.txt':`My First Website
================
index.html    the home page
about.html    the about page
gallery.html  the gallery page
style.css     how every page looks (colors, sizes)
script.js     what happens when you click things
star.svg      a picture made of code

Ideas: add a new page (copy about.html), change the colors in style.css,
or ask Rival AI Code: "add a contact page with a fun quiz".
`}},

{id:'3d',ic:'🧊',name:'3D World Starter',cat:'3D',size:'6 KB',desc:'A 3D world with lights, shadows and a cube you fly around with WASD. Built with three.js.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>3D World</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="hud">WASD to move · Space to jump</div>
  <script type="module" src="world.js"></script>
</body>
</html>
`,
'style.css':`body { margin: 0; overflow: hidden; background: #87ceeb; font-family: system-ui, sans-serif; }
#hud { position: fixed; top: 10px; left: 12px; color: #fff; font-weight: 800; text-shadow: 0 2px 6px #0008; }
`,
'world.js':`import * as THREE from 'three';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 30, 90);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 300);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

scene.add(new THREE.HemisphereLight(0xffffff, 0x446644, 1));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(20, 30, 10); sun.castShadow = true;
sun.shadow.camera.left = sun.shadow.camera.bottom = -40;
sun.shadow.camera.right = sun.shadow.camera.top = 40;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x4ade80 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// trees
for (let i = 0; i < 60; i++) {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
  trunk.position.y = 1;
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.5, 8), new THREE.MeshStandardMaterial({ color: 0x166534 }));
  top.position.y = 3.5;
  trunk.castShadow = top.castShadow = true;
  t.add(trunk, top);
  t.position.set((Math.random() - 0.5) * 160, 0, (Math.random() - 0.5) * 160);
  scene.add(t);
}

// the player
const player = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
player.position.y = 0.5; player.castShadow = true; scene.add(player);
let vy = 0;

const keys = {};
addEventListener('keydown', e => keys[e.code] = true);
addEventListener('keyup', e => keys[e.code] = false);

const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (keys.KeyA) player.rotation.y += 3 * dt;
  if (keys.KeyD) player.rotation.y -= 3 * dt;
  const speed = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  player.position.x -= Math.sin(player.rotation.y) * speed * 10 * dt;
  player.position.z -= Math.cos(player.rotation.y) * speed * 10 * dt;
  if (keys.Space && player.position.y <= 0.51) vy = 8;
  vy -= 20 * dt; player.position.y = Math.max(0.5, player.position.y + vy * dt);
  // camera follows behind the player
  const back = new THREE.Vector3(Math.sin(player.rotation.y) * 8, 4, Math.cos(player.rotation.y) * 8);
  camera.position.lerp(player.position.clone().add(back), 0.1);
  camera.lookAt(player.position);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();
`}},

{id:'platformer',ic:'🍄',name:'Platformer Kit',cat:'Games',size:'5 KB',desc:'Run and jump across platforms, grab coins and reach the flag. Edit level.json to design your own level.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Platformer</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <canvas id="game" width="800" height="450"></canvas>
  <p>← → to run · ↑ or Space to jump · get the coins and reach the flag!</p>
  <script src="game.js"></script>
</body>
</html>
`,
'style.css':`body { margin: 0; background: #0b1020; color: #cbd5e1; font-family: system-ui, sans-serif; text-align: center; }
canvas { display: block; margin: 10px auto 0; max-width: 100%; border-radius: 14px; background: linear-gradient(#60a5fa, #bfdbfe); }
`,
'level.json':`{
  "platforms": [
    [0, 410, 800, 40],
    [140, 330, 120, 16],
    [320, 270, 120, 16],
    [500, 210, 120, 16],
    [640, 140, 140, 16]
  ],
  "coins": [[190, 300], [370, 240], [550, 180], [690, 110]],
  "flag": [740, 80]
}
`,
'game.js':`const c = document.getElementById('game');
const ctx = c.getContext('2d');
let level, player, coins, score, won;

// load the level from level.json (a file in this project!)
fetch('level.json').then(r => r.json()).then(data => { level = data; reset(); loop(); });

function reset() {
  player = { x: 30, y: 300, w: 28, h: 36, vx: 0, vy: 0, onGround: false };
  coins = level.coins.map(([x, y]) => ({ x, y, got: false }));
  score = 0; won = false;
}

const keys = {};
addEventListener('keydown', e => { keys[e.key] = true; if (won && e.key === 'Enter') reset(); });
addEventListener('keyup', e => keys[e.key] = false);

function loop() {
  // move
  player.vx = (keys.ArrowRight ? 4 : 0) - (keys.ArrowLeft ? 4 : 0);
  if ((keys.ArrowUp || keys[' ']) && player.onGround) player.vy = -11;
  player.vy += 0.5; // gravity
  player.x += player.vx;
  player.y += player.vy;
  player.onGround = false;
  for (const [x, y, w, h] of level.platforms) {
    if (player.x + player.w > x && player.x < x + w && player.y + player.h > y && player.y + player.h < y + h + player.vy + 1 && player.vy >= 0) {
      player.y = y - player.h; player.vy = 0; player.onGround = true;
    }
  }
  if (player.y > c.height) reset();
  for (const coin of coins) if (!coin.got && Math.abs(player.x + 14 - coin.x) < 20 && Math.abs(player.y + 18 - coin.y) < 24) { coin.got = true; score++; }
  const [fx, fy] = level.flag;
  if (Math.abs(player.x - fx) < 24 && player.y < fy + 60) won = true;

  // draw
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#166534';
  for (const [x, y, w, h] of level.platforms) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#facc15';
  for (const coin of coins) if (!coin.got) { ctx.beginPath(); ctx.arc(coin.x, coin.y, 9, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.fillRect(fx, fy, 4, 60); ctx.fillStyle = '#ef4444'; ctx.fillRect(fx + 4, fy, 30, 18);
  ctx.fillStyle = '#f97316'; ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.fillStyle = '#111'; ctx.fillRect(player.x + 17, player.y + 8, 5, 5);
  ctx.font = 'bold 22px system-ui'; ctx.fillText('🪙 ' + score + ' / ' + coins.length, 14, 32);
  if (won) { ctx.font = 'bold 44px system-ui'; ctx.fillText('You win! 🎉 (Enter)', 220, 220); }
  requestAnimationFrame(loop);
}
`}},

{id:'paint',ic:'🎨',name:'Paint App',cat:'Apps',size:'3 KB',desc:'Draw with brushes and colors, then clear or save. A real drawing app you can add tools to.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Paint</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="bar">
    <input type="color" id="color" value="#ec4899">
    <input type="range" id="size" min="2" max="60" value="10">
    <button id="eraser">🧽 Eraser</button>
    <button id="rainbow">🌈 Rainbow</button>
    <button id="clear">🗑️ Clear</button>
  </div>
  <canvas id="pad"></canvas>
  <script src="paint.js"></script>
</body>
</html>
`,
'style.css':`body { margin: 0; background: #e2e8f0; font-family: system-ui, sans-serif; overflow: hidden; }
.bar { display: flex; gap: 10px; align-items: center; padding: 8px 12px; background: #1e293b; }
button { border: 0; border-radius: 10px; padding: 8px 12px; font-weight: 800; cursor: pointer; }
button.on { background: #38bdf8; }
canvas { display: block; background: #fff; cursor: crosshair; touch-action: none; }
`,
'paint.js':`const pad = document.getElementById('pad');
const ctx = pad.getContext('2d');
function fit() { pad.width = innerWidth; pad.height = innerHeight - 50; }
fit(); addEventListener('resize', fit);

let drawing = false, eraser = false, rainbow = false, hue = 0, last = null;
pad.onpointerdown = e => { drawing = true; last = [e.offsetX, e.offsetY]; };
addEventListener('pointerup', () => drawing = false);
pad.onpointermove = e => {
  if (!drawing) return;
  hue = (hue + 3) % 360;
  ctx.strokeStyle = eraser ? '#fff' : rainbow ? 'hsl(' + hue + ',90%,55%)' : document.getElementById('color').value;
  ctx.lineWidth = document.getElementById('size').value;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(e.offsetX, e.offsetY); ctx.stroke();
  last = [e.offsetX, e.offsetY];
};
document.getElementById('eraser').onclick = e => { eraser = !eraser; e.target.classList.toggle('on', eraser); };
document.getElementById('rainbow').onclick = e => { rainbow = !rainbow; e.target.classList.toggle('on', rainbow); };
document.getElementById('clear').onclick = () => ctx.clearRect(0, 0, pad.width, pad.height);
`}},

{id:'beats',ic:'🥁',name:'Beat Maker',cat:'Music',size:'4 KB',desc:'Tap squares to make a beat with kick, snare, hi-hat and bleeps. Sounds are made with code (Web Audio).',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Beat Maker</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>🥁 Beat Maker</h1>
  <div id="grid"></div>
  <button id="play">▶ Play</button>
  <label>Speed <input type="range" id="bpm" min="60" max="180" value="110"></label>
  <script src="beats.js"></script>
</body>
</html>
`,
'style.css':`body { margin: 0; padding: 16px; background: #111827; color: #fff; font-family: system-ui, sans-serif; text-align: center; }
#grid { display: grid; grid-template-columns: 70px repeat(16, 1fr); gap: 4px; max-width: 900px; margin: 0 auto 16px; }
.name { font-weight: 800; text-align: right; padding-right: 6px; align-self: center; }
.cell { aspect-ratio: 1; border-radius: 6px; background: #374151; cursor: pointer; }
.cell.on { background: #ec4899; box-shadow: 0 0 10px #ec4899; }
.cell.now { outline: 2px solid #facc15; }
button { font: 800 18px system-ui; padding: 10px 24px; border: 0; border-radius: 12px; background: #22c55e; color: #fff; cursor: pointer; }
`,
'beats.js':`const ac = new AudioContext();
const rows = ['Kick', 'Snare', 'Hi-hat', 'Bleep'];
const steps = rows.map(() => Array(16).fill(false));
const grid = document.getElementById('grid');
const cells = [];
rows.forEach((name, r) => {
  grid.insertAdjacentHTML('beforeend', '<div class="name">' + name + '</div>');
  cells[r] = [];
  for (let s = 0; s < 16; s++) {
    const d = document.createElement('div'); d.className = 'cell';
    d.onclick = () => { steps[r][s] = !steps[r][s]; d.classList.toggle('on'); };
    grid.appendChild(d); cells[r][s] = d;
  }
});

function tone(freq, endFreq, time, type) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime);
  o.frequency.exponentialRampToValueAtTime(endFreq, ac.currentTime + time);
  g.gain.setValueAtTime(0.6, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + time);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + time);
}
function noise(time, vol) {
  const b = ac.createBuffer(1, ac.sampleRate * time, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol;
  s.buffer = b; s.connect(g).connect(ac.destination); s.start();
}
const sounds = [() => tone(150, 40, 0.3, 'sine'), () => noise(0.18, 0.5), () => noise(0.04, 0.25), () => tone(880, 660, 0.12, 'square')];

let step = 0, timer = null;
function tick() {
  cells.forEach(row => row.forEach((c, i) => c.classList.toggle('now', i === step)));
  steps.forEach((row, r) => { if (row[step]) sounds[r](); });
  step = (step + 1) % 16;
  timer = setTimeout(tick, 60000 / document.getElementById('bpm').value / 4);
}
document.getElementById('play').onclick = e => {
  ac.resume();
  if (timer) { clearTimeout(timer); timer = null; e.target.textContent = '▶ Play'; }
  else { tick(); e.target.textContent = '⏸ Stop'; }
};
`}},

{id:'calc',ic:'🧮',name:'Calculator',cat:'Apps',size:'3 KB',desc:'A working calculator app with buttons and keyboard support. Add square roots, memory or a tip calculator!',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Calculator</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="calc">
    <div id="screen">0</div>
    <div class="keys"></div>
  </div>
  <script src="calc.js"></script>
</body>
</html>
`,
'style.css':`body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: linear-gradient(135deg, #312e81, #0f172a); font-family: system-ui, sans-serif; }
.calc { width: 300px; background: #1e1b4b; border-radius: 24px; padding: 18px; box-shadow: 0 20px 50px #0008; }
#screen { background: #0f172a; color: #fff; font-size: 38px; text-align: right; padding: 16px; border-radius: 14px; margin-bottom: 14px; overflow: hidden; }
.keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.keys button { font: 800 22px system-ui; padding: 16px 0; border: 0; border-radius: 14px; background: #312e81; color: #fff; cursor: pointer; }
.keys button.op { background: #f59e0b; }
.keys button:active { transform: scale(.94); }
`,
'calc.js':`const screen = document.getElementById('screen');
const labels = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
let text = '';
document.querySelector('.keys').innerHTML = labels.map(k => '<button class="' + ('÷×−+='.includes(k) ? 'op' : '') + '">' + k + '</button>').join('');
document.querySelectorAll('.keys button').forEach(b => b.onclick = () => press(b.textContent));

function press(k) {
  if (k === 'C') text = '';
  else if (k === '⌫') text = text.slice(0, -1);
  else if (k === '=') {
    try {
      const math = text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
      if (!/^[0-9+\\-*/(). ]+$/.test(math)) throw 0; // only numbers and math
      text = String(Math.round(Function('return ' + math)() * 1e10) / 1e10);
    } catch (e) { text = 'Error'; }
  }
  else text = (text === 'Error' ? '' : text) + k;
  screen.textContent = text || '0';
}
addEventListener('keydown', e => {
  const map = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C' };
  const k = map[e.key] || e.key;
  if (labels.includes(k)) press(k);
});
`}},

{id:'quiz',ic:'❓',name:'Quiz Maker',cat:'Games',size:'3 KB',desc:'A quiz game that reads its questions from questions.json. Write your own questions about anything.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Quiz</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="box">
    <div id="top">Question <span id="num">1</span> · Score <span id="score">0</span></div>
    <h2 id="q">Loading…</h2>
    <div id="answers"></div>
  </div>
  <script src="quiz.js"></script>
</body>
</html>
`,
'questions.json':`[
  { "q": "What planet is known as the Red Planet?", "a": ["Venus", "Mars", "Jupiter", "Saturn"], "right": 1 },
  { "q": "How many players are on the ice for one hockey team (with the goalie)?", "a": ["5", "6", "7", "11"], "right": 1 },
  { "q": "What does HTML build?", "a": ["Web pages", "Cars", "Pizza", "Music"], "right": 0 },
  { "q": "Which is the biggest ocean?", "a": ["Atlantic", "Indian", "Arctic", "Pacific"], "right": 3 }
]
`,
'style.css':`body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #064e3b; font-family: system-ui, sans-serif; color: #fff; }
.box { width: min(520px, 92vw); background: #065f46; border-radius: 20px; padding: 24px; }
#top { opacity: .8; font-weight: 700; }
#answers { display: grid; gap: 10px; }
#answers button { font: 700 18px system-ui; padding: 14px; border: 0; border-radius: 12px; background: #fff; color: #064e3b; cursor: pointer; text-align: left; }
.right { background: #4ade80 !important; } .wrong { background: #f87171 !important; }
`,
'quiz.js':`let questions = [], n = 0, score = 0;
fetch('questions.json').then(r => r.json()).then(q => { questions = q; show(); });

function show() {
  if (n >= questions.length) {
    document.getElementById('q').textContent = 'Done! You got ' + score + ' out of ' + questions.length + ' 🎉';
    document.getElementById('answers').innerHTML = '<button onclick="location.reload()">Play again</button>';
    return;
  }
  const Q = questions[n];
  document.getElementById('num').textContent = n + 1;
  document.getElementById('q').textContent = Q.q;
  const box = document.getElementById('answers');
  box.innerHTML = '';
  Q.a.forEach((text, i) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () => {
      if (i === Q.right) { score++; b.classList.add('right'); } else { b.classList.add('wrong'); box.children[Q.right].classList.add('right'); }
      document.getElementById('score').textContent = score;
      setTimeout(() => { n++; show(); }, 900);
    };
    box.appendChild(b);
  });
}
`}},

{id:'notes',ic:'📝',name:'Notes App',cat:'Apps',size:'2 KB',desc:'Write notes that save. Learn how apps remember things with localStorage.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Notes</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>📝 My Notes</h1>
  <form id="add"><input id="text" placeholder="Write a note…" autocomplete="off"><button>Add</button></form>
  <ul id="list"></ul>
  <script src="notes.js"></script>
</body>
</html>
`,
'style.css':`body { margin: 0 auto; max-width: 560px; padding: 20px; background: #fef9c3; font-family: system-ui, sans-serif; color: #422006; }
form { display: flex; gap: 8px; }
input { flex: 1; font-size: 18px; padding: 10px; border-radius: 10px; border: 2px solid #ca8a04; }
button { font: 800 16px system-ui; padding: 10px 16px; border: 0; border-radius: 10px; background: #ca8a04; color: #fff; cursor: pointer; }
li { list-style: none; background: #fff; margin: 8px 0; padding: 12px; border-radius: 10px; display: flex; justify-content: space-between; box-shadow: 0 2px 6px #0001; }
li button { background: #ef4444; padding: 4px 10px; }
`,
'notes.js':`let notes = JSON.parse(localStorage.getItem('notes') || '[]');
function save() { localStorage.setItem('notes', JSON.stringify(notes)); }
function draw() {
  const list = document.getElementById('list');
  list.innerHTML = '';
  notes.forEach((note, i) => {
    const li = document.createElement('li');
    li.textContent = note;
    const del = document.createElement('button');
    del.textContent = '✕';
    del.onclick = () => { notes.splice(i, 1); save(); draw(); };
    li.appendChild(del);
    list.appendChild(li);
  });
}
document.getElementById('add').onsubmit = e => {
  e.preventDefault();
  const t = document.getElementById('text');
  if (!t.value.trim()) return;
  notes.push(t.value.trim()); t.value = ''; save(); draw();
};
draw();
`}},

{id:'blank',ic:'📄',name:'Blank Project',cat:'Websites',size:'1 KB',desc:'An empty project with just the three starting files. Build anything you want.',files:{
'index.html':`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>My Project</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Hello!</h1>
  <script src="app.js"></script>
</body>
</html>
`,
'style.css':`body { font-family: system-ui, sans-serif; }
`,
'app.js':`console.log('Hello from app.js!');
`}},
{"id": "languages", "ic": "🌍", "name": "Every Language Pack", "cat": "Languages", "size": "6 KB", "desc": "A hello program in Python, C, C++, Lua, Ruby, SQL, TypeScript, CoffeeScript, Scheme, Prolog, BASIC and JavaScript. Open one and press ▶ Run, or type python hello.py in the Terminal.", "files": {"README.txt": "Every Language Pack\n===================\nOpen any file and press Run, or use the Terminal:\n  cd \"Downloads/Every Language Pack\"\n  python hello.py\n  g++ hello.cpp\n  gcc hello.c\n  lua hello.lua\n  ruby hello.rb\n  sqlite3 hello.sql\n  ts-node hello.ts\n  coffee hello.coffee\n  scheme hello.scm\n  prolog hello.pl\n  basic hello.bas\n  node hello.js\n", "hello.py": "# Python\nfor i in range(3):\n    print(\"Hello from Python!\", i + 1)\nname = input(\"What's your name? \")\nprint(\"Nice to meet you,\", name)\n", "hello.c": "#include <stdio.h>\n\nint main() {\n    for (int i = 1; i <= 3; i++) {\n        printf(\"Hello from C! %d\\n\", i);\n    }\n    return 0;\n}\n", "hello.cpp": "#include <iostream>\nusing namespace std;\n\nint main() {\n    for (int i = 1; i <= 3; i++) {\n        cout << \"Hello from C++! \" << i << endl;\n    }\n    return 0;\n}\n", "hello.lua": "for i = 1, 3 do\n  print(\"Hello from Lua!\", i)\nend\n", "hello.rb": "3.times { |i| puts \"Hello from Ruby! #{i + 1}\" }\n", "hello.sql": "CREATE TABLE greetings (lang TEXT, words TEXT);\nINSERT INTO greetings VALUES ('SQL', 'Hello from SQL!'), ('Spanish', 'Hola'), ('French', 'Bonjour');\nSELECT * FROM greetings;\n", "hello.ts": "const langs: string[] = ['TypeScript', 'JavaScript'];\nlangs.forEach((l: string) => console.log('Hello from ' + l + '!'));\n", "hello.coffee": "console.log \"Hello from CoffeeScript! #{i}\" for i in [1..3]\n", "hello.scm": "(display \"Hello from Scheme!\")\n(newline)\n(+ 1 2 3)\n", "hello.pl": "likes(sam, pizza).\nlikes(ava, tacos).\nlikes(leo, pizza).\n\n?- likes(Who, pizza).\n", "hello.bas": "10 FOR I = 1 TO 3\n20 PRINT \"HELLO FROM BASIC! \"; I\n30 NEXT I\n", "hello.js": "for (let i = 1; i <= 3; i++) console.log('Hello from JavaScript! ' + i);\n"}},
{"id": "adventure", "ic": "🐉", "name": "Python Text Adventure", "cat": "Languages", "size": "3 KB", "desc": "A choose-your-path dragon adventure in Python, split into two files (one imports the other). Add rooms, items and endings.", "files": {"game.py": "# Python Text Adventure! Run me.\nimport random\nfrom rooms import ROOMS\n\nroom = \"gate\"\ngold = 0\nprint(\"=== THE DRAGON'S CASTLE ===\")\nwhile True:\n    r = ROOMS[room]\n    print()\n    print(r[\"text\"])\n    if r.get(\"gold\"):\n        gold += r[\"gold\"]\n        print(\"You found\", r[\"gold\"], \"gold! You have\", gold)\n    if not r[\"exits\"]:\n        print(\"THE END. Gold:\", gold)\n        break\n    for key, (label, _) in r[\"exits\"].items():\n        print(\"  \" + key + \") \" + label)\n    choice = input(\"Choose: \").strip().lower()\n    if choice in r[\"exits\"]:\n        room = r[\"exits\"][choice][1]\n    else:\n        print(\"You can't do that here.\")\n    if room == \"dragon\" and random.random() < 0.5:\n        room = \"sleep\"\n", "rooms.py": "# Every room: some text, maybe gold, and exits (key -> (label, next room))\nROOMS = {\n    \"gate\": {\"text\": \"You stand at a huge castle gate.\", \"exits\": {\"a\": (\"Walk inside\", \"hall\"), \"b\": (\"Go home\", \"home\")}},\n    \"hall\": {\"text\": \"A dusty hall. Stairs go down, a door goes left.\", \"gold\": 5, \"exits\": {\"a\": (\"Take the stairs\", \"dragon\"), \"b\": (\"Open the door\", \"library\")}},\n    \"library\": {\"text\": \"Books everywhere! One glows.\", \"gold\": 10, \"exits\": {\"a\": (\"Go back\", \"hall\")}},\n    \"dragon\": {\"text\": \"A DRAGON! It roars and you run all the way home.\", \"exits\": {}},\n    \"sleep\": {\"text\": \"The dragon is asleep on a pile of treasure. You grab some and sneak out!\", \"gold\": 100, \"exits\": {}},\n    \"home\": {\"text\": \"You go home and have a snack. Maybe next time.\", \"exits\": {}},\n}\n"}},
{"id": "sqldb", "ic": "🗃️", "name": "School Database (SQL)", "cat": "Languages", "size": "2 KB", "desc": "A real SQL database of students, clubs and scores. Learn SELECT, WHERE, ORDER BY, JOIN and GROUP BY.", "files": {"school.sql": "-- A tiny school database. Press Run to see the answers.\nCREATE TABLE students (id INTEGER, name TEXT, grade INTEGER);\nCREATE TABLE clubs (student_id INTEGER, club TEXT);\nCREATE TABLE scores (student_id INTEGER, game TEXT, points INTEGER);\n\nINSERT INTO students VALUES (1, 'Ava', 7), (2, 'Sam', 7), (3, 'Leo', 8), (4, 'Mia', 6);\nINSERT INTO clubs VALUES (1, 'Coding'), (2, 'Hockey'), (3, 'Coding'), (4, 'Art'), (2, 'Coding');\nINSERT INTO scores VALUES (1, 'Rival Dash', 920), (2, 'Rival Dash', 870), (3, 'Rival Ski', 640), (1, 'Rival Ski', 710), (4, 'Rival Dash', 990);\n\n-- Who is in 7th grade?\nSELECT name FROM students WHERE grade = 7;\n\n-- Who is in the coding club? (JOIN puts two tables together)\nSELECT students.name FROM students JOIN clubs ON clubs.student_id = students.id WHERE clubs.club = 'Coding';\n\n-- Best score in each game\nSELECT game, MAX(points) AS best FROM scores GROUP BY game;\n\n-- Total points for each student, highest first\nSELECT students.name, SUM(points) AS total FROM scores JOIN students ON students.id = scores.student_id GROUP BY students.name ORDER BY total DESC;\n"}}
];
