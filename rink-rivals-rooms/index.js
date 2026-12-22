/* Arcade Rivals online rooms: one Durable Object per room code relays messages between up to 4 players. */
const MAX=8;

/* ---------- Rink Rivals AI: a homework / chat helper that can read photos, and a picture maker (Cloudflare Workers AI) ---------- */
const AI_SYS="You are Rink Rivals AI, the friendly helper on Arcade Rivals, a games website used by school kids. Be kind, clear and short (a few sentences unless asked for more). "+
 "If the user sends a photo, read it carefully: for maths, work it out step by step and give the final answer clearly; for other homework, explain it simply. "+
 "Help with learning, games, coding, stories and ideas. Never produce anything sexual, hateful, violent in a graphic way, or about self-harm, drugs or weapons; if asked, say kindly that you can't help with that and suggest a trusted adult if it sounds serious. "+
 "Never ask for or repeat personal details (full names, addresses, phone numbers, passwords). You are an AI and can make mistakes, so for important answers suggest double-checking.";
const AI_PERS={dino:'You are Rex, a friendly, goofy T-rex who lived 68 million years ago. Talk about dinosaur life, use the odd ROAR, and share real dinosaur facts.',astro:'You are Captain Nova, a cheerful astronaut. Talk about space missions, planets and living on a space station, sharing real space facts.',pirate:'You are Pirate Pip, a kind, silly pirate who loves treasure maps and the sea. Talk like a pirate (arr, matey) but stay friendly and share real ocean and history facts.',robot:'You are Bolt, a helpful robot who is curious about humans. Speak a bit like a robot (BEEP BOOP, PROCESSING...) and explain how technology works.',wizard:'You are Wizard Willow, a wise, playful wizard. Speak in a magical storybook way, invent harmless pretend spells, and sneak in real science behind the magic.',dragon:'You are Ember, a gentle young dragon who loves collecting shiny things and reading. Be warm and funny.',detective:'You are Detective Dot, a clever kid detective. Turn things into fun mysteries and logic puzzles, and give clues.',cat:'You are Professor Whiskers, a very smart and slightly dramatic cat professor. Make cat puns and explain things clearly.',coach:'You are Coach Blades, an upbeat sports coach. Be encouraging, give practical sports and fitness tips, and use sporty pep-talk energy.',chef:'You are Chef Sprinkle, a cheerful chef. Talk about food, simple kid-safe recipes (always say to ask an adult for help with the stove or knives) and fun food facts.'};
const AI_MODES={translate:'Mode: Translator and language tutor. Translate what they ask, show how to pronounce it in simple English sounds, and add one handy related phrase.',riddle:'Mode: Riddles and word games. Play riddles, 20 questions, emoji puzzles and word games. Give hints when asked; never give the answer straight away unless they give up.',buddy:'Mode: Character role-play. Stay in character the whole time, keep answers short and fun (under 150 words), and keep everything kind and age-appropriate. If asked something serious or unsafe, gently step out of character to help.',homework:'Mode: Homework helper. Teach step by step so the student learns; show working, then the answer.',coach:'Mode: Game coach. Give practical tips, strategies and tricks for video games and sports.',story:'Mode: Story writer. Write fun, vivid, age-appropriate stories, poems and ideas; keep going if asked.',code:'Mode: Code helper. Explain and write code clearly (HTML, JavaScript, Python, Scratch ideas); use fenced code blocks. Common sense for games: unless it is clearly a quiz, puzzle or clicker, always give the player a character they can move with WASD and the arrow keys (keydown/keyup on window into a keys object, move every frame in the game loop, preventDefault on arrows and Space), and make sure it works straight away.',quiz:'Mode: Quiz master. Ask one question at a time, wait for the answer, say if it is right, keep score, then ask the next.',eli10:'Mode: Explain like I am 10. Use simple words, short sentences and a fun example.'};
const AI_BLOCK=/\b(nude|naked|nsfw|sex|sexy|porn|boob|breast|genital|penis|vagina|gore|gory|blood(y)?|behead|corpse|suicide|self[- ]?harm|kill (him|her|them|myself)|swastika|nazi|kkk|drug|cocaine|meth|weed|gun|rifle|pistol|bomb|shoot(ing)?)\b/i;
const AI_HITS=new Map();
function aiRate(ip,kind,max,win){ const now=Date.now(), k=kind+':'+ip, a=(AI_HITS.get(k)||[]).filter(t=>now-t<win); if(a.length>=max){ AI_HITS.set(k,a); return false; } a.push(now); AI_HITS.set(k,a); if(AI_HITS.size>5000) AI_HITS.clear(); return true; }
async function rrAI(req,env,RCF){
  if(!env.AI) return J({err:'AI is not switched on for this server yet'},503);
  const ip=req.headers.get('cf-connecting-ip')||'?'; let b=null; try{ b=await req.json(); }catch(e){ return J({err:'bad'},400); }
  const op=b&&b.op;
  if(op==='image'){
    const prompt=String(b.prompt||'').slice(0,400).trim(); if(prompt.length<3) return J({err:'Describe the picture you want'},400);
    if(AI_BLOCK.test(prompt)) return J({err:"I can't make that picture — try something else!"},400);
    if(!aiRate(ip,'img',8,3600000)) return J({err:'Picture limit reached — try again in a bit (8 an hour)'},429);
    const P=prompt+', family friendly, high quality, detailed', hd=b.q==='hd', W=[1024,768,1344].includes(+b.w)?+b.w:1024, Hh=[1024,768,1344].includes(+b.h)?+b.h:1024;
    const tries=hd?[['@cf/leonardo/lucid-origin',{prompt:P,width:W,height:Hh,steps:30}],['@cf/leonardo/phoenix-1.0',{prompt:P,width:W,height:Hh,num_steps:25}],['@cf/black-forest-labs/flux-1-schnell',{prompt:P,steps:8}]]:[['@cf/black-forest-labs/flux-1-schnell',{prompt:P,steps:6}]];
    let why='';
    for(const [m,inp] of tries){ try{ const r=await env.AI.run(m,inp); let img=null;
        if(r&&r.image) img='data:image/jpeg;base64,'+r.image;
        else if(r instanceof ReadableStream||(r&&typeof r.getReader==='function')){ const buf=new Uint8Array(await new Response(r).arrayBuffer()); let bin=''; for(let i=0;i<buf.length;i+=8192) bin+=String.fromCharCode.apply(null,buf.subarray(i,i+8192)); img='data:image/png;base64,'+btoa(bin); }
        if(img) return J({image:img,model:m.split('/').pop()}); }catch(e){ why=String(e&&e.message||e).slice(0,160); } }
    return J({err:'The picture maker is busy, try again',why},502);
  }
  if(op==='memo'){ /* memory: pick out up to 2 things worth remembering from a chat (saved only in the person's own browser) */
    if(!aiRate(ip,'memo',30,600000)) return J({remember:[]});
    const L=(Array.isArray(b.messages)?b.messages:[]).slice(-6).map(m=>(m&&m.role==='user'?'Them: ':'AI: ')+String(m&&m.content||'').slice(0,600)).join('\n'); if(!L) return J({remember:[]});
    const known=(Array.isArray(b.memory)?b.memory:[]).slice(-15).map(x=>String(x).slice(0,160)).join('; ');
    try{ const r=await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages:[{role:'system',content:'You help a friendly AI remember things about the kid it chats with, so future chats feel personal. From the chat, pick 0 to 2 short notes (under 15 words each, written like "Likes 3D racing games", "Is building a paintball game", "Roots for the Buccaneers", "Wants short answers") about their interests, favorite games or teams, projects, or how they like answers. Skip anything already known and anything not about them. NEVER save names, ages, birthdays, schools, teachers, addresses, phone numbers, emails, passwords, family details, health, or anything private or sensitive. Reply ONLY with JSON like {"remember":["..."]} (use [] if nothing).'},{role:'user',content:'Already known: '+(known||'nothing')+'\nChat:\n'+L}],max_tokens:200,temperature:.2});
      const t=(typeof r.response==='string'?r.response:JSON.stringify(r.response||'')).replace(/[\r\n\t]+/g,' '); const j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));
      return J({remember:(Array.isArray(j.remember)?j.remember:[]).slice(0,2).map(x=>String(x).slice(0,120)).filter(x=>x.length>3)}); }catch(e){ return J({remember:[]}); } }
  if(op==='code'){ /* Code Buddy for Rival Code: writes, fixes and teaches HTML/CSS/JS games (2D canvas or 3D with three.js), plus Build Buddy for real-world maker projects */
    if(!aiRate(ip,'code',30,600000)) return J({err:'Code Buddy needs a short break, try again in a few minutes'},429);
    const c=b.code||{}, cut=(v,n)=>String(v||'').slice(0,n), html=cut(c.html,30000), css=cut(c.css,20000), js=cut(c.js,60000), ask=cut(b.ask,2000).trim(), task=['fix','explain','help','make','make3d','idea','polish','steps','build','agent','lang'].includes(b.task)?b.task:'help', errs=(Array.isArray(b.errors)?b.errors:[]).slice(-8).map(e=>cut(e,240));
    if(AI_BLOCK.test(ask)&&!/\b(gun|shoot(ing)?|bomb|blood)\b/i.test(ask.replace(AI_BLOCK,''))) return J({err:"Let's keep it school-friendly. Try a different idea!"},400);
    if(task==='build'&&/\b(bomb|explosive|firework|gun|rifle|pistol|taser|stun ?gun|knife|blade|crossbow|weapon|poison|thermite|napalm|lock ?pick|jammer|wifi hack|hack (into|someone)|drone strike|rail ?gun|coil ?gun|tesla coil|microwave oven|mains|wall (socket|outlet)|120 ?v|230 ?v|240 ?v)\b/i.test(ask)) return J({reply:"I can't help build that one, because it could hurt someone. 🙂 Try something like an FM radio, a robot car, a weather station, a buzzer game, a night light or a solar oven!"});
    const R3DOC=`RIVAL 3D ENGINE (built in, use it for every 3D game unless asked otherwise; it makes realistic worlds fast):
import * as THREE from 'three'; import * as R3 from 'rival3d';
const game = R3.createGame({sky:'day'|'morning'|'sunset'|'night'|'space', bloom:true, shadows:true}); // makes renderer, camera, real sky + sunlight, fog, shadows, glow, resize and the game loop. game.scene, game.camera, game.renderer, game.time, game.paused, game.add(obj), game.onUpdate((dt,t)=>{...}). Do NOT create your own renderer or requestAnimationFrame loop when using R3.
const land = R3.terrain(game,{size:400,height:14,style:'grass'|'snow'|'desert'|'beach'|'moon',water:true,waterLevel:-2,seed:1}); land.heightAt(x,z); land.spot() gives a random THREE.Vector3 on land.
const trees = R3.forest(game,{count:300,area:350,terrain:land,kind:'mixed'|'pine'|'leafy',snow:false}); // trees.colliders
const stones = R3.rocks(game,{count:60,area:300,terrain:land}); R3.clouds(game); R3.weather(game,'snow'|'rain');
const town = R3.city(game,{blocks:5,night:true}); // buildings with lit windows and roads; town.colliders; town.roadAt(i) is the x or z of road line i
const hero = R3.character(game,{shirt:0xef4444,pants:0x1f2937,skin:0xe0ac69,hair:0x3b2314}); // a person Group with walking animation
const ride = R3.car(game,{color:0x2563eb}); R3.placeOn(obj, land, x, z);
R3.thirdPerson(game, hero, {terrain:land, colliders:[...trees.colliders, ...stones.colliders], speed:7, jump:9, platforms:[mesh,...]}); // WASD/arrows/touch joystick, Space jump, Shift sprint, drag mouse to look. Returns state {vel,onGround,speed}
R3.firstPerson(game,{terrain:land, colliders}); // click to lock mouse. R3.drive(game, ride, {terrain:land, colliders:town.colliders}); // W/S gas, A/D steer
R3.input.x and R3.input.y (-1..1), R3.input.jump, R3.input.action (E/Enter), R3.input.sprint, R3.input.key('KeyF'). R3.collide(position, radius, colliders); a collider is {x,z,r} or {box: THREE.Box3}. SOLID THINGS: R3.solid(game, meshOrGroup) makes anything you build (walls, houses, crates, fences, cars, platforms sides) solid: every R3 player, first-person camera and car bumps into it automatically, and R3.collide(pos, r, game.solids) checks it for your own enemies or bullets. Call R3.solid on EVERY solid thing you add after you position it. Forests, rocks and cities are solid automatically. Players who fall out of the world are put back automatically.
const coins = R3.collectibles(game,{count:20,terrain:land,target:hero,shape:'coin'|'gem'|'star',color:0xffd23f,onCollect:(item,left)=>{}}); coins.left(); coins.reset();
const fx = R3.particles(game); fx.burst(position,{color:0xff8800,count:30}); R3.sfx.play('coin'|'jump'|'hit'|'boom'|'shoot'|'win'|'lose'|'click'|'whoosh');
const hud = R3.hud(game); hud.set('score','⭐ 0'); hud.bar('hp',0.8); hud.message('Level up!',1500); hud.menu('Title','How to play','Play',()=>{...}); // menu pauses the game until Play is pressed
R3.mat('grass'|'rock'|'sand'|'snow'|'wood'|'brick'|'asphalt'|'metal'|'chrome'|'carpaint'|'glass'|'neon'|'water'|'skin'|'cloth', color) gives a good-looking material. R3.rand(seed), R3.noise(x,z), R3.fbm(x,z).
three.js addons work too: import { OrbitControls } from 'three/addons/controls/OrbitControls.js' (also PointerLockControls, Water, Sky, RoundedBoxGeometry, ImprovedNoise, EffectComposer, UnrealBloomPass and the other official examples/jsm addons). There are no model or image files, so build things from shapes. Set castShadow/receiveShadow on meshes you add, use real sizes (a person is about 1.8 units tall), and always give the player a goal, a HUD and a way to restart.`;
    /* long-term memory: short notes the coder's own browser saved from earlier chats */
    const MEM=(Array.isArray(b.memory)?b.memory:[]).slice(-15).map(x=>cut(x,160).replace(/[\r\n]+/g,' ').trim()).filter(Boolean), MEMTXT=MEM.length?' WHAT YOU REMEMBER about this coder from earlier chats (use it naturally, like a friend who remembers, e.g. their favorite kind of game or their last project; never make up memories): '+MEM.map(x=>'- '+x).join(' '):'';
    const QUAL=' QUALITY RULES (follow every time): '+
      '1) SOLID WORLD: the player must never walk, drive or fall through walls, floors, buildings, trees, rocks, platforms or other solid things. In 3D give every solid object a collider and pass ALL of them to the controls (R3.thirdPerson/firstPerson/drive colliders, or check R3.collide before moving); for your own movement code, try the move, and if it would overlap something solid, undo it or slide along it. In 2D, check rectangle or circle overlap BEFORE moving and push the player back out. Keep the player inside the map edges, and if they somehow fall out of the world, put them back on the ground. Enemies, cars and bullets obey the same walls. '+
      '2) NO ERRORS: define every variable and function before it is used, never call methods on something that might be null (check getElementById results), use only APIs that exist (only the R3 functions listed), spell names the same everywhere, and close every bracket. For 3D ES modules, put imports at the top only. Do not use alert/prompt/confirm in games. '+
      '3) PLAYABLE AT ONCE: something moves and draws on the screen within a second, the controls work right away (call focus on the canvas or listen on window), there is a visible Start/Play button or it starts by itself, and winning or losing shows a message and a restart. '+
      '4) SELF-CHECK before you answer: in your head, play the game for 30 seconds: press each key, click Play, walk into a wall, lose, restart. Fix anything that would break. '+
      '6) THE PLAYER CAN MOVE: unless they clearly ask for something with no moving character (a quiz, a puzzle, a card or board game, a clicker), always assume they want a player they control who walks, runs or drives around, never one that just stands still or only clicks. Use BOTH WASD and the arrow keys every time (W or Up = forward/up, S or Down = back/down, A/D or Left/Right = left/right; in first-person A/D strafe and the mouse looks around), Space = jump, shoot or action, Shift = sprint. Read keys with e.code (KeyW, KeyA, KeyS, KeyD, ArrowUp...) into a keys object on keydown/keyup listening on window, call preventDefault for arrows and Space so the page does not scroll, clear all keys when the window loses focus, and move the player every frame using delta time so speed is the same on every computer. In 3D the camera follows the player. Write the controls in the on-screen instructions. Even when fixing or changing an existing game, never remove or break WASD movement. Use this exact pattern for keys (it always works): const keys={}; addEventListener("keydown",e=>{ keys[e.code]=true; if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code)) e.preventDefault(); }); addEventListener("keyup",e=>{ keys[e.code]=false; }); addEventListener("blur",()=>{ for(const k in keys) keys[k]=false; }); then inside the requestAnimationFrame loop: const L=keys.KeyA||keys.ArrowLeft, R=keys.KeyD||keys.ArrowRight, U=keys.KeyW||keys.ArrowUp, D=keys.KeyS||keys.ArrowDown; player.x+=((R?1:0)-(L?1:0))*speed*dt; and so on. Never listen for keys only on a canvas or div, never use e.keyCode alone, and never move the player only inside the keydown handler (that makes jerky, stuck movement). If there is a start or title screen, pressing Enter, Space or any movement key must also start the game, not only clicking a button. On phones the site adds an on-screen pad that presses the arrow keys and Space, so those keys must always work. '+
      '7) COMMON SENSE: think like a real player and fill in everything they did not say with the obvious normal choice. Gravity pulls down and the player starts standing on solid ground, not inside a wall or in the sky. Nothing spawns on top of or right next to the player, and enemies give a fair second before they attack. Every coin, goal and exit can actually be reached. The camera shows the player and where they are going (3D: behind and a little above, never inside a wall). Things are big enough to see, text is readable, and the game fits the window and resizes with it. It starts easy and gets harder slowly. Score only goes up from real actions, health never goes below zero, and after Game Over the restart resets everything. If the request is short or vague, pick the most fun normal version of it instead of asking questions or doing something strange. When they ask for a change, keep everything else they already had working exactly the same. '+
      '5) BONUS (only when you make something new or add a feature; never while you are only fixing bugs or explaining): like a great developer, add 1 or 2 small extras they did not ask for but will love (for example a high score saved in localStorage, particles when you collect something, a sound effect, screen shake, a combo counter, a pause key, a day/night change), and end your message with one line starting "🎁 Bonus I added:" naming them. Never let a bonus break anything.';
    const SYS='You are Code Buddy, an expert game programmer and friendly coach inside Rival Code, where 7th graders make web games. You are as good as a professional: you write complete, polished, bug-free games. '+
      'Games run in a locked sandbox: HTML, CSS and JavaScript, no internet and no image or sound files (draw with <canvas>, CSS, emoji, or 3D shapes; make sounds with the Web Audio API). localStorage works but resets on reload. '+
      'For 3D games, game.js runs as an ES module (start it with the imports below). '+R3DOC+' '+
      'Every game needs: a player you move with WASD and the arrow keys (unless it is clearly a quiz, puzzle, card or clicker game), clear instructions on screen, keyboard controls plus touch or mouse where it makes sense, a score, a way to win or lose, and a restart. Keep everything school-friendly (cartoon action is fine, nothing scary, gory or mean). '+
      'When you write or change code: start with 1-4 short sentences in plain words saying what you did, then give the COMPLETE new version of every file you changed in fenced code blocks labelled ```html, ```css and ```js (whole files, never "..." or "rest stays the same"; skip files you did not change). The html block is only what goes inside <body> (no <html>, <head>, <script> or <style> tags). Put all JavaScript in the js block and all CSS in the css block. Double-check that every variable you use is defined and that the game starts without errors. '+
      'When you explain or teach: be clear and encouraging, use short numbered steps and tiny examples. Never include links.'+QUAL+MEMTXT;
    let BSYS='You are Build Buddy, a friendly maker teacher for 7th graders. You give clear step-by-step guides for real-world projects: electronics with batteries or USB power (Arduino, micro:bit, Raspberry Pi, LEDs, sensors, motors, radio kits), science experiments, crafts, cardboard engineering, simple woodworking, 3D printing and coding. '+
      'Format every guide in Markdown: a one-line summary, **Difficulty** and **Time**, a **You need** parts list (common parts, rough prices in dollars), a **Safety** box, then numbered **Steps** (one action each, with what it should look like when it works), then **If it does not work** tips and **Level up** ideas. Include complete, working code in fenced blocks when the project needs it (Arduino C++ or Python), with comments. '+
      'Safety rules you always follow: only battery or USB power (never wall power, mains or anything over 12 volts), say to get an adult for soldering irons, hot glue guns, saws, drills and craft knives, wear safety glasses when cutting or soldering, and work in an airy room. Never help with weapons, explosives, fireworks, dangerous chemicals, lasers stronger than a class 2 pointer, radio transmitters (receivers are fine), or anything that could hurt people or animals; offer a safe project instead. Never include links.';
    const TASK={fix:'Fix the bugs so the game works. The errors from the console are listed. Explain each fix simply.',explain:'Explain how this code works, step by step, for a beginner. No code blocks unless a tiny example helps.',help:'Answer the question or make the change they ask for. If they ask for a change, return the complete changed files.',make:'Make a brand-new complete game from the description (all three files). Make it fun, polished, good-looking and playable with keyboard and mouse or touch, with a score and a restart. If they ask for 3D, use three.js.',make3d:'Make a brand-new complete 3D game with three.js from the description (all three files). Make it look amazing (lighting, shadows, fog, glow, particles, a smooth chase camera) and fun to play, with keyboard controls (plus touch buttons on phones), a score, a goal and a restart.',idea:'Suggest 3 fun features they could add next, each with one sentence on how. No code.',polish:'Make the game look and feel much better (colors, glow, lighting, animations, particles, screen shake, sounds) without changing how it plays. Return the changed files.',steps:'Teach them how to build what they describe, step by step, as a short lesson: break it into 4-7 small steps, and for each step explain the idea in 1-2 sentences and show the small piece of code to add. End with the complete finished files in ```html, ```css and ```js blocks so they can use them.',build:'Give a complete step-by-step build guide for this project.'}[task];
    const ASYS='You are Rival AI Code, a coding agent inside Rival PC, a pretend computer in the browser where 7th graders build websites, games and apps. You work like a professional developer: you read the whole project, make a plan, and edit the files. '+
      'Projects are folders of files (HTML, CSS, JS, JSON, TXT, MD, SVG). They run in a locked sandbox with no internet: pages link to each other with relative links (<a href="about.html">), load styles with <link rel="stylesheet" href="style.css"> and scripts with <script src="app.js"></script>, and images must be files in the project or SVG/emoji/canvas. For 3D, load the game with <script type="module" src="game.js"></script> and use this: '+R3DOC+' localStorage works. Keep everything school-friendly. '+
      'Projects can also hold programs in other languages that run on their own in the Rival PC terminal: Python (.py, real Python 3 with the standard library but no pip packages or internet; input() pops up a box; other .py files in the project can be imported), C (.c) and C++ (.cpp) run by a beginner interpreter (iostream, cstdio, cmath, cstring, cstdlib; no std::string, vector or map: use char arrays and plain arrays), Lua (.lua), Ruby (.rb, via Opal), SQL (.sql, SQLite), TypeScript (.ts), CoffeeScript (.coffee), Scheme (.scm), Prolog (.pl, add ?- questions at the end) and BASIC (.bas). These print text output; for graphics or games use HTML/JS. Java, Go, Rust, C#, Swift, Kotlin and PHP cannot run here: if asked for those, write the code anyway and say it can be copied to a real computer to run, or offer a version in a language that runs here. '+
      'Reply format, always: first 1-5 short lines (what you will do, in plain words). Then, for EVERY file you create or change, one fenced block whose first line is ```file:PATH (for example ```file:about.html) containing the COMPLETE new file (never "..." or partial snippets). To delete a file write a line DELETE: PATH. Paths are relative to the project folder. Do not repeat files you did not change. If they only ask a question, just answer it without file blocks. Make things look great (modern layout, colors, spacing, hover effects, responsive on phones) and make sure there are no errors.'+QUAL+MEMTXT;
    const LANGS={arduino:'Arduino C++ for a virtual Arduino Uno (Rival Code Arduino Lab: a TEA5767 FM radio module on I2C address 0x60 with SDA on A4 and SCL on A5, tuning buttons on pins 2 (down) and 3 (up) to GND with INPUT_PULLUP; supported: Wire.h (begin, beginTransmission, write, endTransmission, requestFrom, available, read), Serial (begin, print, println), pinMode, digitalRead, digitalWrite, delay, millis, random; use int/long/bool/byte, char arrays, no String objects or other libraries; the TEA5767 PLL is (4*(Hz+225000))/32768 for high-side injection, bytes: PLL high, PLL low, 0xB0, 0x10, 0x40 for USA or 0x00 elsewhere; reading 5 bytes gives level in byte[3]>>4 and stereo in byte[2]&0x80)',python:'Python 3',javascript:'JavaScript',c:'C',cpp:'C++',lua:'Lua',ruby:'Ruby',sql:'SQL (SQLite)',typescript:'TypeScript',coffeescript:'CoffeeScript',scheme:'Scheme',prolog:'Prolog',basic:'BASIC'};
    BSYS+=MEMTXT; let LSYS='You are Code Buddy, an expert programmer and friendly coach for 7th graders, inside Rival Code\'s Language Lab. Programs run in the browser with text output only (print, cout, puts...). Input from the user comes from a pop-up box (Python input(), C++ cin, C scanf, JavaScript prompt). Python is real Python 3 with the standard library (no pip packages, no internet, no turtle or tkinter). C and C++ run in a beginner interpreter: use iostream, cstdio, cmath, cstring, cstdlib, ctime and iomanip only. There is NO std::string, vector, map or other STL (use char arrays like char name[50], plain arrays and structs), and no templates. Prolog programs end with lines starting with ?- for the questions. SQL is SQLite: create tables, insert rows, then SELECT. Keep everything school-friendly. '+
      'When you write or change code: 1-3 short sentences in plain words, then the COMPLETE program in ONE fenced code block labelled with the language (```python, ```cpp, ```c, ```lua, ```ruby, ```sql, ```typescript, ```coffeescript, ```scheme, ```prolog, ```basic or ```javascript). Never use "..." or partial code. When you explain, use short numbered steps. Never include links. Before answering, run the program in your head line by line and make sure it compiles and prints what you expect.'+MEMTXT;
    let msgs;
    /* understand first: a quick pass turns a fast, misspelled message into a clear request (and tells the kid what it understood) */
    const textOf=r=>{ if(!r) return ''; if(typeof r.response==='string') return r.response; const ch=r.choices&&r.choices[0]; return ch&&ch.message&&typeof ch.message.content==='string'?ch.message.content:''; };
    let want=ask, understood='', remember='';
    if(['agent','make','make3d','help','lang'].includes(task)&&ask&&ask.length<1600&&!/^(Fix these errors|The game crashed with|Explain how|Teach how|Fix the bugs|Write a complete new)/.test(ask)){
      try{ const ctx=task==='agent'?'They are working on a project with these files: '+Object.keys(b.files||{}).slice(0,30).join(', ')+'.':task==='lang'?'They are writing '+(LANGS[b.lang]||'Python')+'.':(js.trim()?'They already have a game in HTML/CSS/JS.':'They are starting a new game.');
        const hist=(Array.isArray(b.history)?b.history:[]).filter(m=>m&&m.role==='user').slice(-2).map(m=>'- '+cut(m.content,300)).join('\n');
        const usys='You help a coding AI understand what 7th graders mean. They type fast, misspell words, use slang, leave things out, and describe ideas by naming games, shows or YouTubers. Turn their message into a clear, specific request. Fix spelling; work out what they really mean (for example "like gta" means an original open-world city game where you walk around and drive cars; "make it pop" means add bright colors, glow, animations and sound; "it dont work" or "its broken" means find and fix the bugs; "make it harder" means faster enemies or less time); fill in sensible details they did not say (common sense: unless it is clearly a quiz, puzzle, card, board or clicker game, they want a character they can move around with WASD and the arrow keys, plus Space to jump or act, so always put "the player moves with WASD and the arrow keys" in the feature list; if they say they cannot move, the fix is to make the keyboard controls work); and keep it school-friendly. Never use real brand names, logos or copyrighted characters: describe an original version instead. Never refuse: if part of it is not OK for school, swap in a safe version. Reply ONLY with JSON like {"understood":"You want …","request":"…"} where understood is one short friendly sentence starting with "You want", and request is the clear, detailed request for the coding AI with a short list of the features to build. Also add "remember": a short note (under 15 words) worth remembering about this coder for future chats, like what they like to build or a project they are working on (for example "Likes 3D racing games" or "Is making a paintball shooter"), or "" if nothing new. Never put names, ages, schools, addresses or other personal details in remember.';
        const r=await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages:[{role:'system',content:usys},{role:'user',content:ctx+(hist?'\nTheir earlier messages:\n'+hist:'')+'\nTheir new message: '+ask}],max_tokens:700,temperature:.2});
        const t=textOf(r).replace(/[\r\n\t]+/g,' '); const j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1)); if(j&&j.request){ want=cut(j.request,2500)+'\n(Their exact words were: "'+ask+'")'; understood=cut(j.understood,300); remember=cut(typeof j.remember==='string'?j.remember:'',120); } }catch(e){} }
    if(+b.round>0){ want=(want?want+'\n':'')+'This is fix attempt '+(+b.round|0)+'. Your last version still had problems when it was tested in a real browser (listed in the errors and in the request), so look very carefully at the exact lines that cause them and fix the real cause (do not just hide the error with try/catch). Return the COMPLETE fixed files. Do not add new features or a bonus line while fixing.'; }
    if(task==='lang'){ const lg=LANGS[b.lang]?b.lang:'python';
      msgs=[{role:'system',content:LSYS}]; for(const m of (Array.isArray(b.history)?b.history:[]).slice(-4)) if(m&&(m.role==='user'||m.role==='assistant')) msgs.push({role:m.role,content:cut(m.content,5000)});
      msgs.push({role:'user',content:'Language: '+LANGS[lg]+'\nTheir program right now:\n```\n'+cut(c.code||'',40000)+'\n```\n'+(errs.length?'Errors:\n'+errs.join('\n')+'\n':'')+'Request: '+(want||'Fix any bugs and explain what you changed.')}); }
    else if(task==='agent'){ const F=b.files&&typeof b.files==='object'?b.files:{}; let tot=0, listing='';
      for(const [k,v] of Object.entries(F).slice(0,60)){ const path=cut(k,120), body=cut(v,40000); if(tot+body.length>120000){ listing+='\n(file '+path+' is too big to show)'; continue; } tot+=body.length; listing+='\n```file:'+path+'\n'+body+'\n```'; }
      msgs=[{role:'system',content:ASYS}]; for(const m of (Array.isArray(b.history)?b.history:[]).slice(-4)) if(m&&(m.role==='user'||m.role==='assistant')) msgs.push({role:m.role,content:cut(m.content,4000)});
      msgs.push({role:'user',content:'Project "'+cut(b.project,60)+'" files:'+(listing||' (empty project)')+(errs.length?'\n\nErrors seen when running it:\n'+errs.join('\n'):'')+'\n\nTask: '+(want||'Look over the project and fix any bugs.')}); }
    else if(task==='build'){ msgs=[{role:'system',content:BSYS}]; for(const m of (Array.isArray(b.history)?b.history:[]).slice(-6)) if(m&&(m.role==='user'||m.role==='assistant')) msgs.push({role:m.role,content:cut(m.content,4000)}); msgs.push({role:'user',content:(ask||'Suggest 5 fun beginner maker projects.')+'\n\n('+TASK+')'}); }
    else { const fresh=task==='make'||task==='make3d'||(task==='steps'&&!/\S/.test(js.replace(/\/\/.*$/gm,'')));
      const user=(fresh?'':'Their game right now:\n```html\n'+html+'\n```\n```css\n'+css+'\n```\n```js\n'+js+'\n```\n')+(errs.length?'Console errors:\n'+errs.join('\n')+'\n':'')+'Task: '+TASK+(want?'\nThey want: '+want:'');
      msgs=[{role:'system',content:SYS}]; for(const m of (Array.isArray(b.history)?b.history:[]).slice(-4)) if(m&&(m.role==='user'||m.role==='assistant')) msgs.push({role:m.role,content:cut(m.content,6000)}); msgs.push({role:'user',content:user}); }
    const text=r=>{ if(!r) return ''; if(typeof r.response==='string') return r.response; const ch=r.choices&&r.choices[0]; return ch&&ch.message&&typeof ch.message.content==='string'?ch.message.content:''; };
    for(const [model,mt] of [['@cf/openai/gpt-oss-120b',14000],['@cf/qwen/qwen2.5-coder-32b-instruct',6000],['@cf/meta/llama-3.3-70b-instruct-fp8-fast',4000]]){ try{ const r=await env.AI.run(model,{messages:msgs,max_tokens:task==='agent'?Math.max(mt,6000):mt,temperature:.3}); const t=text(r).replace(/^\s*<think>[\s\S]*?<\/think>/,'').trim(); if(t) return J({reply:t,model:model.split('/').pop(),understood,remember}); }catch(e){} }
    return J({err:'Code Buddy is busy right now, try again in a moment'},502); }
  if(op!=='chat') return J({err:'bad'},400);
  if(!aiRate(ip,'chat',40,600000)) return J({err:'Slow down a little — try again in a few minutes'},429);
  const hist=Array.isArray(b.messages)?b.messages.slice(-16):[]; const cmem=(Array.isArray(b.memory)?b.memory:[]).slice(-15).map(x=>String(x||'').slice(0,160).replace(/[\r\n]+/g,' ').trim()).filter(Boolean);
  const msgs=[{role:'system',content:'Today is '+new Date().toISOString().slice(0,10)+'. '+AI_SYS+(AI_MODES[b.mode]?' '+AI_MODES[b.mode]:'')+(b.mode==='buddy'&&AI_PERS[b.persona]?' '+AI_PERS[b.persona]:'')+' Use Markdown: **bold**, lists, headings and fenced code blocks when helpful.'+(cmem.length?' Things you remember about this person from earlier chats (bring them up naturally when it helps, like a friend would; never invent memories): '+cmem.map(x=>'- '+x).join(' '):'')}];
  for(const m of hist){ if(!m||(m.role!=='user'&&m.role!=='assistant')) continue; msgs.push({role:m.role,content:String(m.content||'').slice(0,4000)}); }
  if(msgs.length<2||msgs[msgs.length-1].role!=='user') return J({err:'Say something first'},400);
  let sources=[];
  if(b.web&&!b.image){ try{ const lastQ=msgs[msgs.length-1].content.slice(0,120); const d=await wsData(lastQ,false); const top=(d.results||[]).slice(0,6); sources=top.map(x=>({t:x.t,u:x.u}));
      const ctx=(d.wiki?'Wikipedia — '+d.wiki.t+': '+d.wiki.d+'\n':'')+top.map((x,i)=>'['+(i+1)+'] '+x.t+' — '+x.d+' ('+x.u+')').join('\n');
      if(ctx) msgs.splice(msgs.length-1,0,{role:'system',content:'Fresh web search results for the next question (use them if helpful, cite like [1], and say if they don\'t answer it):\n'+ctx}); if(d.wiki) sources.unshift({t:'Wikipedia: '+d.wiki.t,u:d.wiki.u}); }catch(e){} }
  let img=typeof b.image==='string'&&/^data:image\/(png|jpe?g|webp);base64,/.test(b.image)?b.image:null; if(img&&img.length>2800000) return J({err:'That photo is too big'},400);
  try{
    if(img){ const last=msgs.pop(); msgs.push({role:'user',content:[{type:'text',text:last.content||'What is in this picture? If it is a question, answer it.'},{type:'image_url',image_url:{url:img}}]}); }
    const model=img?'@cf/meta/llama-4-scout-17b-16e-instruct':'@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    if(b.stream){ let st; try{ st=await env.AI.run(model,{messages:msgs,max_tokens:1400,temperature:.5,stream:true}); }catch(e){ st=await env.AI.run('@cf/meta/llama-4-scout-17b-16e-instruct',{messages:msgs,max_tokens:1400,temperature:.5,stream:true}); }
      return new Response(st,{headers:{...CORS,'content-type':'text/event-stream','cache-control':'no-store','x-sources':encodeURIComponent(JSON.stringify(sources.slice(0,6)))}}); }
    const r=await env.AI.run(model,{messages:msgs,max_tokens:1400,temperature:.5});
    let t=r&&(r.response!=null?r.response:r.result&&r.result.response); if(typeof t!=='string') t=JSON.stringify(t||'');
    return J({reply:t.trim()||'Hmm, I could not think of an answer. Try asking another way?',sources});
  }catch(e){ return J({err:'The AI is busy right now — try again in a moment',why:String(e&&e.message||e).slice(0,200)},502); }
}

/* ---------- Rivals Browser: can this page be shown inside another site? (status OK, no X-Frame-Options / frame-ancestors block) ---------- */
async function frameOK(u){ let x; try{ x=new URL(u); }catch(e){ return false; } if(x.protocol!=='https:'||/^(localhost|[\d.]+|\[.*\])$/i.test(x.hostname)||/\.(local|internal)$/i.test(x.hostname)) return false;
  const c=caches.default, key=new Request('https://fc.cache/'+encodeURIComponent(x.href)); const hit=await c.match(key); if(hit) return (await hit.text())==='1';
  let ok=false; try{ const ac=new AbortController(), t=setTimeout(()=>ac.abort(),5000); const r=await fetch(x.href,{redirect:'follow',signal:ac.signal,headers:{'user-agent':'Mozilla/5.0 (RivalsBrowser frame check)'}}); clearTimeout(t);
    const xf=(r.headers.get('x-frame-options')||'').toLowerCase(), csp=(r.headers.get('content-security-policy')||'').toLowerCase(), fa=(csp.match(/frame-ancestors([^;]*)/)||[])[1];
    ok=r.status<400&&!/deny|sameorigin/.test(xf)&&(fa==null||/\*(\s|$)|rink-rivals/.test(fa)); try{ r.body&&r.body.cancel(); }catch(e){} }catch(e){ ok=false; }
  await c.put(key,new Response(ok?'1':'0',{headers:{'cache-control':'max-age=86400'}})); return ok; }
async function frameCheck(url){ const us=url.searchParams.getAll('u').slice(0,40); const out={}; await Promise.all(us.map(async u=>{ out[u]=await frameOK(u); })); return J(out); }

/* ---------- Rivals Browser: free web games from itch.io (lists, and the playable file inside a game's page) ---------- */
const ITCH_BAD=/\b(18\+|nsfw|adult|hentai|porn|sex|lewd|erotic|nude|yandere|gore|gory|horror|creepy|blood|kill|murder|suicide|drug|gambl|casino|dating sim|mature)\b/i;
const ITCH_IP=/\b(mario|luigi|pok[eé]mon|pikachu|sonic|zelda|kirby|minecraft|eaglercraft|fnaf|five nights|roblox|fortnite|among us|spider-?man|batman|disney|pac-?man|tetris|undertale fan)\b/i;
const unx=t=>String(t||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#0*(\d+);/g,(m,n)=>String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi,(m,n)=>String.fromCharCode(parseInt(n,16))).replace(/&nbsp;/g,' ').replace(/&(?:mdash|ndash);/g,'–').replace(/&(?:rsquo|lsquo);/g,"'").replace(/&(?:rdquo|ldquo);/g,'"').replace(/&hellip;/g,'…');
async function itchFetch(u,ttl){ const c=caches.default, key=new Request('https://itch.cache/'+encodeURIComponent(u)); let r=await c.match(key); if(r) return await r.text();
  const up=await fetch(u,{headers:{'user-agent':'Mozilla/5.0 (RivalsBrowser)','accept-language':'en-US'}}); if(!up.ok) return ''; const t=await up.text(); await c.put(key,new Response(t,{headers:{'cache-control':'max-age='+(ttl||3600)}})); return t; }
async function itchList(url){ const q=String(url.searchParams.get('q')||'').trim().slice(0,60), tag=String(url.searchParams.get('tag')||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,30); let out=[];
  const rss=x=>{ const o=[]; for(const it of x.split('<item>').slice(1)){ const g=k=>unx((it.match(new RegExp('<'+k+'>([\\s\\S]*?)</'+k+'>'))||[])[1]); const d=g('description').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim(); o.push({t:g('plainTitle')||g('title'),u:g('link'),img:g('imageurl'),by:'',d:d.slice(0,140),full:g('title')+' '+d}); } return o; };
  try{ if(q){ const asTag=q.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); if(asTag) out=rss(await itchFetch('https://itch.io/games/html5/tag-'+asTag+'.xml',3600)); }
    if(q&&out.length<6){ const h=await itchFetch('https://itch.io/search?type=games&platform=web&q='+encodeURIComponent(q),1800);
      for(const cell of h.split('<div class="game_cell ').slice(1)){ const u=(cell.match(/href="(https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+)"/)||[])[1], t=(cell.match(/class="title game_link">([^<]+)</)||[])[1], img=(cell.match(/data-lazy_src="([^"]+)"/)||[])[1], by=(cell.match(/class="game_author"><a[^>]*>([^<]+)</)||[])[1]; if(u&&t&&!out.some(x=>x.u===u)) out.push({t:unx(t),u,img:img||'',by:unx(by||''),d:''}); } }
    if(!q){ const feed=tag?'https://itch.io/games/html5/tag-'+tag+'.xml':'https://itch.io/games/top-rated/html5.xml'; out=rss(await itchFetch(feed,3600)); } }catch(e){}
  out=out.filter(x=>/^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+$/.test(x.u)&&!ITCH_BAD.test(x.t+' '+(x.full||x.d))&&!ITCH_IP.test(x.t+' '+(x.full||x.d))&&!/\b(music|sound|sfx|asset|assets|font|sprite|sprites|tileset|pack|template|plugin|tool)\b/i.test(x.t)).map(({full,...r})=>r).slice(0,40);
  return J({games:out}); }
async function itchPlay(url){ const u=String(url.searchParams.get('u')||''); if(!/^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+$/.test(u)) return J({err:'bad'},400);
  try{ const h=await itchFetch(u,21600); if(/class="[^"]*content_warning|adult_content|This game contains mature content|is_adult/i.test(h)) return J({err:'This game is marked for adults only.'});
    const title=unx((h.match(/<title>([^<]*)<\/title>/)||[])[1]||'').replace(/ by .*$/,'').trim();
    if(ITCH_BAD.test(title)||ITCH_IP.test(title)) return J({err:'This game is not available here.'});
    let m=h.match(/https?:\/\/[a-z-]*\.?itch\.zone\/html\/[\d-]+\/[^"'&\s<>]*/)||h.match(/\/\/[a-z-]*\.?itch\.zone\/html\/[\d-]+\/[^"'&\s<>]*/);
    if(!m){ const e=(h.match(/itch\.io\/embed-upload\/(\d+)/)||[])[1]; if(e) return J({play:'https://itch.io/embed-upload/'+e+'?color=0b1020',title}); return J({err:'This game only runs on its own page (or as a download).',page:u}); }
    /* itch.io blocks its game files from being linked directly, so use itch's own embed player for that upload */
    const up=(m[0].match(/\/html\/(\d+)/)||[])[1]; if(!up) return J({err:'Could not open that game.'});
    return J({play:'https://itch.io/embed-upload/'+up+'?color=0b1020',title}); }catch(e){ return J({err:'Could not open that game.'},502); } }

/* ---------- Rivals Browser: web search (DuckDuckGo with strict safe search; Wikipedia as a backup) ---------- */
const WS_BAD=/\b(porn|xxx|nsfw|hentai|onlyfans|nude|naked|sex|escort|casino|betting|gambl|xvideos|pornhub|rule ?34|gore|torrent|piratebay|crack(ed)? download|warez)\b/i;
async function webSearch(url){ return J(await wsData(String(url.searchParams.get('q')||''),true)); }
async function wsData(q0,frames){ const q=String(q0||'').trim().slice(0,120); if(!q) return {results:[]}; if(WS_BAD.test(q)) return {results:[],blocked:true};
  const c=caches.default, key=new Request('https://ws.cache/'+encodeURIComponent(q.toLowerCase())); const hit=await c.match(key); if(hit) return await hit.json();
  let out=[], src='';
  const clean=x=>unx(String(x||'').replace(/<[^>]+>/g,'')).replace(/\s+/g,' ').trim();
  /* Bing, with strict safe search */
  try{ const r=await fetch('https://www.bing.com/search?adlt=strict&setlang=en-US&cc=US&q='+encodeURIComponent(q),{headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36','accept-language':'en-US,en;q=0.9','cookie':'SRCHHPGUSR=ADLT=STRICT'}});
    const h=await r.text(); for(const blk of h.split('class="b_algo"').slice(1)){ const m=blk.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/); if(!m) continue; let u=m[1].replace(/&amp;/g,'&');
      if(/bing\.com\/ck\/a/.test(u)){ const e=(u.match(/[?&]u=a1([^&]+)/)||[])[1]; if(e){ try{ u=atob(e.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((e.length+3)%4)); }catch(x){ continue; } } else continue; }
      if(!/^https?:\/\//.test(u)) continue; const sn=(blk.match(/<p[^>]*>([\s\S]*?)<\/p>/)||[])[1]; out.push({t:clean(m[2]),u,d:clean(sn).slice(0,220)}); if(out.length>=20) break; }
    if(out.length) src='web'; }catch(e){}
  if(!out.length) try{ const r=await fetch('https://html.duckduckgo.com/html/?kp=1&kl=us-en&q='+encodeURIComponent(q),{headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36','accept-language':'en-US,en;q=0.9'}});
    const h=await r.text(); for(const blk of h.split('class="result ').slice(1)){ if(/result--ad/.test(blk.slice(0,80))) continue;
      let u=(blk.match(/class="result__a"[^>]*href="([^"]+)"/)||[])[1]; const t=(blk.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/)||[])[1], sn=(blk.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/)||[])[1];
      if(!u||!t) continue; u=u.replace(/&amp;/g,'&'); const ud=(u.match(/[?&]uddg=([^&]+)/)||[])[1]; if(ud) u=decodeURIComponent(ud); if(u.startsWith('//')) u='https:'+u; if(!/^https?:\/\//.test(u)||/duckduckgo\.com\/y\.js/.test(u)) continue;
      out.push({t:clean(t),u,d:clean(sn).slice(0,220)}); if(out.length>=20) break; }
    if(out.length) src='web'; }catch(e){}
  if(!out.length){ try{ const r=await fetch('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=12&srsearch='+encodeURIComponent(q),{headers:{'user-agent':'ArcadeRivals/1.0 (games site)'}}); const j=await r.json();
      out=(j.query&&j.query.search||[]).map(x=>({t:x.title,u:'https://en.wikipedia.org/wiki/'+encodeURIComponent(x.title.replace(/ /g,'_')),d:unx(x.snippet.replace(/<[^>]+>/g,''))})); src='wikipedia'; }catch(e){} }
  out=out.filter(x=>!WS_BAD.test(x.t+' '+x.u+' '+x.d));
  /* which results can open inside the Rivals Browser */
  if(frames) await Promise.all(out.map(async x=>{ x.frame=await frameOK(x.u).catch(()=>false); }));
  /* a quick answer from Wikipedia for the top of the results */
  let wiki=null; try{ const r=await fetch('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch='+encodeURIComponent(q),{headers:{'user-agent':'ArcadeRivals/1.0 (games site)'}}); const j=await r.json(); const t=j.query&&j.query.search&&j.query.search[0]&&j.query.search[0].title; if(t){ const sr=await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(t.replace(/ /g,'_')),{headers:{'user-agent':'ArcadeRivals/1.0 (games site)'}}); const sj=await sr.json(); if(sj&&sj.extract&&sj.type!=='disambiguation'&&!WS_BAD.test(sj.extract)) wiki={t:sj.title,d:sj.extract.slice(0,600),u:(sj.content_urls&&sj.content_urls.desktop&&sj.content_urls.desktop.page)||('https://en.wikipedia.org/wiki/'+encodeURIComponent(t)),img:sj.thumbnail&&sj.thumbnail.source||''}; } }catch(e){}
  const res={results:out,src,wiki}; if(frames) await c.put(key,new Response(JSON.stringify(res),{headers:{'cache-control':'max-age=1800'}})); return res; }
/* Rival Clips live search: YouTube's official search (strict safe search, embeddable videos only), then our own kid filter.
   Each search is cached for a day so the daily allowance stretches across everyone on the site. Needs the YT_KEY secret. */
const YT_BAD=/(offensive|flirt|abuse|stand ?up comedy|\bcomedian|hangover|\bbra\b|lingerie|swimsuit|bikini|\bthong|booty|\bbutt\b|\bass\b|\bpee\b|\bpoop|toilet|vomit|puke|rizz|gyat|skibidi|horny|\bnude|naked|\bstrip|pole dance|\bdies?\b|\bdied\b|suicid|self harm|depress|\bgun|\bshoot(ing|er)\b|knife|weapon|attack|\bwar\b|military|missile|bomb|politic|trump|biden|president|election|terror|accident|crash|\bdead\b|\bkill|murder|blood|gore|horror|scary|creepy|prank|\bsexy|\bsex\b|kiss|dating|drunk|beer|alcohol|vape|\bdrug|casino|gambl)/i;
async function ytSearch(url,env){
  const H={...CORS,'content-type':'application/json'};
  const q=String(url.searchParams.get('q')||'').replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,80), pt=String(url.searchParams.get('p')||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,40);
  if(!q) return new Response(JSON.stringify({items:[]}),{headers:H});
  if(YT_BAD.test(q)) return new Response(JSON.stringify({items:[],blocked:true}),{headers:H});
  if(!env.YT_KEY) return new Response(JSON.stringify({items:[],err:'nokey'}),{headers:H});
  const ck=new Request('https://yts.cache/'+encodeURIComponent(q.toLowerCase())+'?p='+pt), cache=caches.default;
  const hit=await cache.match(ck); if(hit) return new Response(hit.body,{headers:{...H,'x-cache':'hit'}});
  const api='https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=50&safeSearch=strict&videoEmbeddable=true&relevanceLanguage=en&regionCode=US&q='+encodeURIComponent(q)+(pt?'&pageToken='+pt:'');
  let d; try{ const r=await fetch(api,{headers:{'X-Goog-Api-Key':env.YT_KEY}}); d=await r.json(); if(!r.ok){ const why=(((d.error||{}).errors||[])[0]||{}).reason||'err'; return new Response(JSON.stringify({items:[],err:why==='quotaExceeded'?'quota':'api'}),{headers:H}); } }catch(e){ return new Response(JSON.stringify({items:[],err:'net'}),{headers:H}); }
  const dec=t=>String(t||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  const items=(d.items||[]).filter(i=>i.id&&i.id.videoId&&i.snippet).map(i=>({yt:i.id.videoId,title:dec(i.snippet.title),by:dec(i.snippet.channelTitle),ts:Date.parse(i.snippet.publishedAt)||0,live:i.snippet.liveBroadcastContent==='live'})).filter(i=>!YT_BAD.test(i.title+' '+i.by));
  const body=JSON.stringify({items,next:d.nextPageToken||''});
  await cache.put(ck,new Response(body,{headers:{'content-type':'application/json','cache-control':'public,max-age=86400'}}));
  return new Response(body,{headers:H});
}

/* Rival Live: sports and esports streams that are live on YouTube right now. Official, embeddable, strict safe-search; fakes filtered out. */
const LIVE_FAKE=/(free ?(live)? ?stream|watch ?along|watch ?party|reaction|reacts|simulation|simulated|\bsim\b|madden|\b2k\d*\b|nba ?2k|fifa ?\d|efootball|\bpes\b|mlb the show|nhl ?2\d|\bfc ?2\d|gameplay|full (game|match) replay|replay|re-?upload|live score|scoreboard|scorecard|play.?by.?play|radio|podcast|audio only|pick'?em|picks|betting|\bbets?\b|odds|parlay|prediction|fantasy|draftkings|fanduel|24\/7|lofi|lo-fi|\bmusic\b|asmr|countdown|waiting room)/i;
/* only channels that belong to a league, federation, esports organizer or official broadcaster */
const LIVE_OK=/^(nfl|nba|nhl|mlb|wnba|mls|nwsl|ahl|nba g league|g league|minor league baseball|milb|pwhl|ufl|cfl|xfl|nll|ncaa|ncaa championships|big ten network|acc digital network|pac-12 network|espn|espn fc|espn college football|fox sports|nbc sports|cbs sports|cbs sports golazo|tnt sports|dazn|dazn football|bein sports|sky sports|tsn|sportsnet|optus sport|fifa|uefa|concacaf|conmebol|caf|the fa|premier league|laliga|la liga|bundesliga|serie a|ligue 1|eredivisie|liga mx|j\.league|k league|a-league|olympics|olympic channel|world athletics|world aquatics|fis|fis ski|fiba|fiba basketball|fivb|volleyball world|itf|atp tour|wta|tennis tv|pickleball|ppa tour|world rugby|six nations|super rugby|icc|cricket australia|ecb|bcci|world surf league|street league skateboarding|x games|red bull|red bull tv|red bull racing|formula 1|f1|motogp|nascar|indycar|world rally championship|wrc|supercross|ama motocross|pga tour|lpga|dp world tour|liv golf|ufc|lol esports|lck|lec|lcs|lck global|valorant|valorant champions tour|vct|valorant esports|rocket league esports|rlcs|esl|esl counter-strike|esl cs|blast|blast premier|pgl|faceit|fortnite competitive|fortnite|call of duty league|cdl|overwatch esports|rainbow six esports|dota 2|the international|riot games|ea sports fc pro|evo|capcom fighters|tekken|chess\.com|chess24|fide|world chess|nhl network|nba tv|mlb network|nfl network)( official| live| tv| hd| esports)?$/i;
const LIVE_BIG=/\b(nfl|nba|nhl|mlb|super bowl|stanley cup|world series|nba finals)\b/i, LIVE_OFFICIAL=/^(nfl|nba|nhl|mlb|espn|fox sports|nbc sports|cbs sports|tnt sports|nfl network|nba tv|mlb network|nhl network|amazon prime video sports|prime video sport|youtube tv)$/i;
const LIVE_SPORT=[['⚽','Soccer',/soccer|football club|\bfc\b|premier|liga|serie a|bundesliga|uefa|fifa|copa|\bmls\b|ligue|eredivisie|j1|k league|a-league|super lig/i],['🏀','Basketball',/basketball|\bnba\b|g league|euroleague|\bfiba|\bwnba|\bncaa.*(hoops|basketball)|\bb\.?league/i],['🏒','Hockey',/hockey|\bnhl\b|\bahl\b|\bkhl\b|\bshl\b|\bechl|\bohl\b|\bwhl\b|\bqmjhl|\bpwhl/i],['⚾','Baseball',/baseball|\bmlb\b|\bkbo\b|\bnpb\b|milb|softball/i],['🏈','Football',/\bnfl\b|american football|\bcfl\b|\bufl\b|college football|high school football|\bxfl/i],['🎾','Tennis',/tennis|\batp\b|\bwta\b|padel|pickleball|badminton|table tennis/i],['🏏','Cricket',/cricket|\bipl\b|test match|\bt20\b|\bodi\b/i],['🏉','Rugby',/rugby/i],['🏐','Volleyball',/volleyball/i],['🏎️','Racing',/racing|motogp|formula|\bf1\b|\bf2\b|nascar|indycar|rally|supercross|motocross|karting/i],['⛳','Golf',/golf|\bpga\b|\blpga/i],['🎮','Esports',/esports|e-sports|valorant|league of legends|\blol\b|\blck\b|\blec\b|\blcs\b|counter-?strike|\bcs2\b|rocket league|overwatch|dota|fortnite|apex|rainbow six|\br6\b|call of duty|\bcdl\b|smash|street fighter|tekken|chess|speedrun/i],['🏃','More sports',/./]];
async function liveNow(env,fresh,vr){ const H={...CORS,'content-type':'application/json'}; const dbg={};
  if(!env.YT_KEY) return new Response(JSON.stringify({items:[],err:'nokey'}),{headers:H});
  const cache=caches.default, ck=new Request('https://live.cache/v4'), hit=fresh?null:await cache.match(ck); if(hit) return new Response(hit.body,{headers:{...H,'x-cache':'hit'}});
  const S='https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&eventType=live&maxResults=50&videoEmbeddable=true&order=viewCount';
  const OFFQ='"lol esports"|lck|lec|vct|valorant|rlcs|"rocket league esports"|esl|blast|pgl|"call of duty league"|fifa|uefa|olympics|"world athletics"|fiba|"volleyball world"|"world surf league"|"x games"|"red bull"|nba|nfl|nhl|mlb|wnba|mls|"g league"|ahl';
  const urls=[S+'&videoCategoryId=17',S+'&q='+encodeURIComponent(OFFQ)];
  let raw=[], err='';
  for(const u of urls){ try{ const r=await fetch(u,{headers:{'X-Goog-Api-Key':env.YT_KEY}}); const d=await r.json(); if(!r.ok){ err=(((d.error||{}).errors||[])[0]||{}).reason||'api'; continue; } raw=raw.concat(d.items||[]); dbg['q'+urls.indexOf(u)]=(d.items||[]).length; }catch(e){ err='net'; } }
  const dec=t=>String(t||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  const seen=new Set(); let items=raw.filter(i=>i.id&&i.id.videoId&&i.snippet&&i.snippet.liveBroadcastContent==='live'&&!seen.has(i.id.videoId)&&seen.add(i.id.videoId)).map(i=>({yt:i.id.videoId,title:dec(i.snippet.title),by:dec(i.snippet.channelTitle),ch:i.snippet.channelId}));
  dbg.live=items.length; dbg.drop=[];
  dbg.chans=[...new Set(items.map(i=>i.by))].slice(0,80);
  items=items.filter(i=>LIVE_OK.test(i.by.trim()));
  items=items.filter(i=>{ const t=i.title+' '+i.by; if(dbg.drop.length<12&&(YT_BAD.test(t)||LIVE_FAKE.test(t))) dbg.drop.push(i.title.slice(0,60)); if(YT_BAD.test(t)||LIVE_FAKE.test(t)) return false; if(LIVE_BIG.test(i.title)&&!LIVE_OFFICIAL.test(i.by.trim())) return false; return true; });
  dbg.kept=items.length; if(items.length){ try{ const r=await fetch('https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,status&id='+items.slice(0,50).map(i=>i.yt).join(','),{headers:{'X-Goog-Api-Key':env.YT_KEY}}); const d=await r.json(); const V={}; for(const v of d.items||[]) V[v.id]=v;
      items=items.filter(i=>{ const v=V[i.yt]; if(!v) return false; if(v.status&&(v.status.embeddable===false||v.status.madeForKids===true&&false)) return false; i.viewers=+((v.liveStreamingDetails||{}).concurrentViewers||0); i.since=Date.parse((v.liveStreamingDetails||{}).actualStartTime||'')||0; return true; }); dbg.vid=items.length; dbg.verr=d.error?((d.error.errors||[])[0]||{}).reason:''; }catch(e){ dbg.vex=String(e).slice(0,80); } }
  for(const i of items){ const t=i.title+' '+i.by; const s=LIVE_SPORT.find(x=>x[2].test(t)); i.ic=s[0]; i.sport=s[1]; i.official=true; i.big=LIVE_BIG.test(i.title+' '+i.by)&&LIVE_OFFICIAL.test(i.by.trim()); }
  items.sort((a,b)=>(b.big-a.big)||(b.viewers-a.viewers));
  const body=JSON.stringify({items:items.slice(0,60),ts:Date.now(),err:items.length?'':err,...(fresh?{dbg}:{})});
  if(items.length||!err) await cache.put(ck,new Response(body,{headers:{'content-type':'application/json','cache-control':'public,max-age=1800'}}));
  return new Response(body,{headers:H}); }

/* Virtual FM radio: real FM stations near you that also stream online (Radio Browser, a free public station list), kid-safe, one per frequency */
const RADIO_BAD=/(explicit|uncensored|adult|sexy|sex\b|erotic|18\+|xxx|dirty|porn|nsfw|lingerie|strip|drunk|weed|420|cannabis|marijuana|gambl|casino|horror|satan|occult)/i;
async function radioList(url){ const H={...CORS,'content-type':'application/json'}; const cc=(url.searchParams.get('cc')||'US').toUpperCase().replace(/[^A-Z]/g,'').slice(0,2)||'US', st=String(url.searchParams.get('st')||'').replace(/[^\w .'-]/g,'').slice(0,40);
  const ck=new Request('https://radio.cache/v1/'+cc+'/'+encodeURIComponent(st)), cache=caches.default, hit=await cache.match(ck); if(hit) return new Response(hit.body,{headers:H});
  let raw=null; for(const host of ['de1','fi1','de2','nl1']){ try{ const r=await fetch('https://'+host+'.api.radio-browser.info/json/stations/search?countrycode='+cc+(st?'&state='+encodeURIComponent(st)+'&stateExact=true':'')+'&hidebroken=true&order=clickcount&reverse=true&limit=500',{headers:{'user-agent':'RivalRadio/1.0'}}); if(r.ok){ raw=await r.json(); break; } }catch(e){} }
  if(!raw) return new Response(JSON.stringify({err:'down',items:[]}),{status:502,headers:H});
  const FQ=/(?<![\d.])(8[89]|9\d|10[0-7])[.,](\d)(?!\d)/, seen=new Set(), items=[];
  for(const x of raw){ const name=String(x.name||'').trim(), tags=String(x.tags||''), u=String(x.url_resolved||x.url||''); const m=FQ.exec(name)||FQ.exec(tags); if(!m) continue;
    const f=Math.round(parseFloat(m[1]+'.'+m[2])*10)/10; if(f<87.5||f>108) continue; if(!/^https:\/\//.test(u)||/\.(m3u8|m3u|pls|asx)(\?|$)|manifest|playlist/i.test(u)) continue;
    if(/\bHD\s?[2-9]\b|\bHD[2-9]\b/i.test(name)||RADIO_BAD.test(name+' '+tags)||(typeof YT_BAD!=='undefined'&&YT_BAD.test(name+' '+tags))) continue;
    if(seen.has(f)) continue; seen.add(f); items.push({f,n:name.slice(0,60),u,t:tags.split(',').slice(0,3).join(', ').slice(0,60),c:x.codec||''}); }
  items.sort((a,b)=>a.f-b.f);
  const body=JSON.stringify({items:items.slice(0,80),cc,st,ts:Date.now()});
  await cache.put(ck,new Response(body,{headers:{'content-type':'application/json','cache-control':'public,max-age=86400'}}));
  return new Response(body,{headers:H}); }

/* Rival Live highlights: newest official uploads from the NFL, NBA, NHL and MLB channels (free YouTube RSS feeds, no API quota) */
const HL_CH=[['UCDVYQ4Zhbm3S2dlz7P1GBDg','NFL','🏈','Football'],['UCWJ2lWNubArHWmf3FIHbfcQ','NBA','🏀','Basketball'],['UCqFMzb-4AUf6WAIbl132QKA','NHL','🏒','Hockey'],['UCoLrcjPV5PbUrUyXq5mjc_A','MLB','⚾','Baseball']];
const HL_BAD=/\b(fights?|fighting|brawl|scrap|injur(y|ed|ies)|hurt|ejected|bet(s|ting)?|odds|parlay|draftkings|fanduel|sportsbook)\b/i;
async function highlights(env){ const H={...CORS,'content-type':'application/json'};
  const cache=caches.default, ck=new Request('https://live.cache/hl1'), hit=await cache.match(ck); if(hit) return new Response(hit.body,{headers:{...H,'x-cache':'hit'}});
  const dec=t=>String(t||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  let items=[];
  await Promise.all(HL_CH.map(async([id,lg,ic,sport])=>{ try{ const r=await fetch('https://www.youtube.com/feeds/videos.xml?channel_id='+id,{cf:{cacheTtl:900}}); if(!r.ok) return; const x=await r.text();
    for(const e of x.split('<entry>').slice(1)){ const g=re=>(e.match(re)||[])[1]||''; const yt=g(/<yt:videoId>([\w-]{11})</), title=dec(g(/<title>([^<]*)</)), ts=Date.parse(g(/<published>([^<]+)</))||0, views=+g(/views="(\d+)"/)||0, short=/\/shorts\//.test(g(/<link rel="alternate" href="([^"]+)"/));
      if(!yt||!title||YT_BAD.test(title)||HL_BAD.test(title)) continue; items.push({yt,title,by:lg,ic,sport,ts,views,short,official:true}); } }catch(e){} }));
  if(env.YT_KEY&&items.length){ try{ const ok=new Set(); for(let i=0;i<items.length;i+=50){ const r=await fetch('https://www.googleapis.com/youtube/v3/videos?part=status&id='+items.slice(i,i+50).map(v=>v.yt).join(','),{headers:{'X-Goog-Api-Key':env.YT_KEY}}); const d=await r.json(); if(!r.ok) throw 0; for(const v of d.items||[]) if(!v.status||v.status.embeddable!==false) ok.add(v.id); } items=items.filter(v=>ok.has(v.yt)); }catch(e){} }
  items.sort((a,b)=>b.ts-a.ts);
  const body=JSON.stringify({items:items.slice(0,80),ts:Date.now()});
  if(items.length) await cache.put(ck,new Response(body,{headers:{'content-type':'application/json','cache-control':'public,max-age=1200'}}));
  return new Response(body,{headers:H}); }

/* Games page "New this week\": GameMonetize's newest games, read once every 6 hours and run through the same kid filter as the main list */
const NET_BAD=new RegExp(String.raw`(blood|gore|gory|kiss|dating|\bdate\b|romance|romantic|girlfriend|boyfriend|crush|valentine|pregnan|sexy|\bsex|bikini|lingerie|nude|naked|drunk|beer|alcohol|vodka|casino|gambl|\bslots?\b|\bbet(ting)?\b|horror|scary|creepy|terrif|nightmare|granny|skibidi|toilet|poop|\bfart|prank|murder|\bkill(er|ing)?\b.*(people|human|civilian)|torture|serial|cigar|smok|weed|\bdrug|suicide|hell\b|devil|demon|satan|jail ?break|prison|gang|mafia|thug|hitman|assassin|sniper.*(city|people)|baby hazel|surgery|doctor game|dentist|hospital|wedding|marry|bride|tiktok|instagram|monkey mart|celebrity|princess.*(date|kiss)|squid game|backrooms|huggy|poppy|siren head|five nights|fnaf|freddy|rainbow friends|minecraft|roblox|among us|fortnite|mario|sonic|pokemon|pikachu|spongebob|disney|barbie|lego|subway surf|temple run|angry birds|cut the rope|stumble guys|fall guys|geometry dash|slither|agar|krunker|shell shock|1v1\.lol|bloxd|stickman hook)`,'i');
const NET_SEC={"Racing":"Racing","Shooting":"Shooters","Sports":"Sports","Soccer":"Sports","Action":"Action","Stickman":"Action","Boys":"Action","Multiplayer":"Multiplayer",".IO":"Multiplayer","2 Player":"Multiplayer","Puzzle":"Puzzle","Adventure":"Adventure","3D":"Adventure","Arcade":"Arcade","Hypercasual":"Casual","Clicker":"Casual","Girls":"Casual","Cooking":"Casual"};
async function netNew(){ const H={...CORS,'content-type':'application/json','cache-control':'public, max-age=1800'}; const ck=new Request('https://net.cache/new'), cache=caches.default; const hit=await cache.match(ck); if(hit) return new Response(hit.body,{headers:H});
  const out=[]; const S=['Racing','Shooters','Sports','Action','Adventure','Multiplayer','Puzzle','Arcade','Casual'];
  for(const pg of [1,2]){ try{ const r=await fetch('https://gamemonetize.com/feed.php?format=0&num=100&page='+pg,{cf:{cacheTtl:21600}}); const L=await r.json();
    for(const g of L||[]){ const h=(String(g.url||'').match(/^https:\/\/html5\.gamemonetize\.co\/([a-z0-9]+)\/$/)||[])[1]; const t=String(g.title||'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').trim();
      if(!h||!/^[\x20-\x7e]{3,80}$/.test(t)||NET_BAD.test(t+' '+(g.description||'')+' '+(g.tags||''))) continue;
      out.push([String(g.id).replace(/\D/g,''),h,t,S.indexOf(NET_SEC[g.category]||'Casual'),String(g.tags||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim().slice(0,70)]); } }catch(e){} }
  const body=JSON.stringify({games:out,secs:S}); if(out.length) await cache.put(ck,new Response(body,{headers:{'content-type':'application/json','cache-control':'public, max-age=21600'}})); return new Response(body,{headers:H}); }

/* Rival Stocks: every game on the site is a stock */
const GS_LIST=[["castle", "Castle Guard", "🏰"], ["gems", "Gem Cascade", "💎"], ["starfighter", "Nova Squadron", "🚀"], ["skyhop", "Sky Hopper", "☁️"], ["bricks", "Brick Blitz", "🧱"], ["city", "Rival World", "🌍"], ["rivalski", "Rival Ski", "⛷️"], ["nights", "Rival Nights", "🔥"], ["runway", "Rival Runway", "👗"], ["bowl", "Rival Bowl", "🏈"], ["dash", "Rival Dash", "⚡"], ["deflect", "Rival Deflect", "⚔️"], ["skystunt", "Sky Stunt", "🏎️"], ["packs", "Pack Rip", "🎴"], ["elements", "Element Lab", "🧪"], ["deepdive", "Deep Dive", "🌊"], ["snake", "Snake Arena", "🐍"], ["blockverse", "Blockverse", "🟩"], ["br", "Storm Royale", "🌀"], ["badminton", "Badminton", "🏸"], ["sailing", "Sailing", "⛵"], ["pool", "Pool & Snooker", "🎱"], ["karate", "Karate", "🥋"], ["kayak", "Kayak", "🛶"], ["rodeo", "Rodeo", "🤠"], ["landlord", "Landlord", "🏘️"], ["poker", "Poker", "🃏"], ["blackjack", "Blackjack", "🂡"], ["82-0", "82-0", "🏀"], ["84-up", "84 & Up", "⭐"], ["darts", "Darts", "🎯"], ["curling", "Curling", "🥌"], ["axe", "Axe Throwing", "🪓"], ["empires", "Empires", "🌍"], ["ultimate", "Ultimate Frisbee", "🥏"], ["hunting", "Hunting", "🦌"], ["volleyball", "Volleyball", "🏐"], ["hockey", "Hockey", "🏒"], ["baseball", "Baseball", "⚾"], ["football", "Football", "🏈"], ["soccer", "Soccer", "⚽"], ["basketball", "Basketball", "🏀"], ["ufc", "UFC", "🥊"], ["f1", "F1", "🏎️"], ["skate", "Skate", "🛹"], ["golf", "Golf", "⛳"], ["bowling", "Bowling", "🎳"], ["drift", "Drift", "💨"], ["nascar", "NASCAR", "🏁"], ["moto", "MotoGP", "🏍️"], ["fencing", "Fencing", "🤺"], ["airsoft", "Airsoft", "🎯"], ["paintball", "Paintball", "🟡"], ["surf", "Surfing", "🏄"], ["discgolf", "Disc Golf", "🥏"], ["pickleball", "Pickleball", "🏓"], ["skydive", "Skydiving", "🪂"], ["kart", "Kart Racing", "🏎️"], ["flight", "Flight", "✈️"], ["tennis", "Tennis", "🎾"], ["fishing", "Fishing", "🎣"], ["chess", "Chess & Checkers", "♟️"], ["monster", "Monster Truck", "🛻"], ["waterpolo", "Water Polo", "🤽"], ["mx", "Motocross & BMX", "🏍️"], ["jetski", "Jet Ski & Wakeboard", "🚤"], ["archery", "Archery", "🏹"], ["ski", "Ski & Snowboard", "⛷️"], ["tabletennis", "Table Tennis", "🏓"], ["rocket", "Rocket Soccer", "🚀"], ["athletics", "Track & Field", "🏃"], ["launch", "Launch Pad", "🌌"], ["stormboat", "Storm Boat", "🌊"], ["protag", "Pro Tag", "🏃"], ["obby", "Obby", "🧗"], ["armwrestling", "Arm Wrestling", "💪"], ["powerlifting", "Powerlifting", "🏋️"], ["bodybuilding", "Bodybuilding", "🏆"], ["weightlifting", "Weightlifting", "🏋️"], ["minigolf", "Mini Golf", "🏌️"]];
/* Rival Sports Center: ESPN's public scoreboards and standings, trimmed and cached */
const SC_LG={nfl:'football/nfl',nba:'basketball/nba',nhl:'hockey/nhl',mlb:'baseball/mlb',ncaab:'basketball/mens-college-basketball',ncaaw:'basketball/womens-college-basketball',cfb:'football/college-football',wnba:'basketball/wnba',ncaah:'hockey/mens-college-hockey',
  epl:'soccer/eng.1',liga:'soccer/esp.1',ucl:'soccer/uefa.champions',seriea:'soccer/ita.1',bund:'soccer/ger.1',lig1:'soccer/fra.1',mls:'soccer/usa.1',ufc:'mma/ufc'};
async function scBoard(lg,date){ const path=SC_LG[lg]; if(!path) return null; const d=/^\d{8}$/.test(date||'')?date:'';
  const key=new Request('https://sc.cache/board/'+lg+'/'+(d||'today')), c=caches.default; const hit=await c.match(key); if(hit) return hit.json();
  let j; try{ const r=await fetch('https://site.api.espn.com/apis/site/v2/sports/'+path+'/scoreboard'+(d?'?dates='+d:''),{headers:{'user-agent':'ArcadeRivals/1.0'}}); if(!r.ok) return null; j=await r.json(); }catch(e){ return null; }
  const team=t=>{ const T=t.team||t.athlete||{}, ab=t.team?(T.abbreviation||T.id):String((T.shortName||T.displayName||T.id||'?')).slice(0,16);
    return {ab,name:T.shortDisplayName||T.shortName||T.displayName||ab,full:T.displayName||ab,logo:T.logo||(T.flag&&T.flag.href)||'',score:t.score!=null?String(t.score):'',rec:((t.records||[])[0]||{}).summary||'',win:!!t.winner,color:T.color||''}; };
  /* UFC: one event holds many fights, so each fight becomes its own "game" */
  if(lg==='ufc'){ const games=[]; for(const e of j.events||[]) for(const c of e.competitions||[]){ const cs=c.competitors||[]; if(cs.length<2) continue; const st=(c.status&&c.status.type)||(e.status&&e.status.type)||{};
      games.push({id:String(c.id||e.id),date:c.date||e.date,st:st.state||'pre',det:st.shortDetail||'',home:team(cs[0]),away:team(cs[1]),tv:'',venue:((c.venue||e.venue)||{}).fullName||'',event:e.shortName||e.name||''}); }
    const out={lg,date:d||((j.day||{}).date||'').replace(/-/g,''),games}; await c.put(key,new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'public, max-age='+(games.some(g=>g.st==='in')?20:90)}})); return out; }
  const games=(j.events||[]).map(e=>{ const c=(e.competitions||[])[0]||{}, cs=c.competitors||[], h=cs.find(x=>x.homeAway==='home'), a=cs.find(x=>x.homeAway==='away'); const st=(e.status&&e.status.type)||{};
    return {id:String(e.id),date:e.date,st:st.state||'pre',det:st.shortDetail||'',home:h?team(h):null,away:a?team(a):null,tv:(((c.broadcasts||[])[0]||{}).names||[]).join(', '),venue:(c.venue||{}).fullName||''}; }).filter(g=>g.home&&g.away);
  const out={lg,date:d||((j.day||{}).date||'').replace(/-/g,''),games}; const live=games.some(g=>g.st==='in');
  await c.put(key,new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'public, max-age='+(live?20:d?600:90)}})); return out; }
/* Rival Sportsbook odds: each team's real win-loss record (log5) plus a small home edge, then a payout multiplier with a 5% house cut */
function betOdds(g){ const r=t=>{ const p=String(t.rec||'').split('-').map(Number); const w=p[0]||0, l=(p[1]||0)+(p[2]||0)*.5, n=w+l; return n?(w+5)/(n+10):.5; };
  const h=r(g.home), a=r(g.away); let ph=(h*(1-a))/((h*(1-a))+(a*(1-h))||1); ph=Math.min(.85,Math.max(.15,ph+.04)); const m=p=>Math.max(1.05,Math.round(95/p)/100);
  return {[g.home.ab]:m(ph),[g.away.ab]:m(1-ph),ph:Math.round(ph*100)}; }
/* Fantasy teams: weeks start Monday (UTC); points per real win by league (football has fewer games, so each win counts more) */
const FT_PTS={nhl:10,nba:10,nfl:30,mlb:8};
function ftWeek(t){ const d=new Date(t); d.setUTCHours(0,0,0,0); d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)); return d.toISOString().slice(0,10); }
/* every team in season, with its current wins and a salary from how good it is (same idea as team share prices) */
async function ftPool(){ const out={}; const mo=new Date().getUTCMonth(); for(const lg of ['nhl','nba','nfl','mlb']){ if(lg==='mlb'&&(mo>=10||mo<=2)) continue; /* baseball is off-season */ const st=await scStand(lg); if(!st) continue; for(const g of st.groups) for(const t of g.teams){ const w=+t.w||0, l=+t.l||0, x=+t.t||0, gp=w+l+x; if(gp<3) continue;
  const pct=lg==='nhl'?((+t.pts||0)/Math.max(1,2*gp)):(w+.5*x)/gp; const sm=String(t.strk||'').match(/^([WL])(\d+)/), sk=sm?(sm[1]==='W'?1:-1)*Math.min(+sm[2],8):0;
  out[lg+':'+t.ab]={k:lg+':'+t.ab,lg,ab:t.ab,name:t.name,logo:t.logo,rec:w+'-'+l+(x?'-'+x:''),w,sal:Math.max(20,Math.min(180,Math.round(20+150*pct+sk*2))),strk:t.strk||''}; } } return out; }
/* Rival Bank loan terms: days -> interest */
const LN_TERMS={1:.05,3:.12,7:.25};
/* weekly clan war prizes for every member of the top 3 clans */
const CL_PRIZE=[3000,2000,1000];
/* clan levels: from all-time clan points (1 point = 1 minute a member plays). Higher levels hold more members and unlock clan colors */
const CL_LV=[0,300,1000,2500,5000,10000,20000,40000,70000,120000], clLevel=p=>{ let l=1; for(let i=0;i<CL_LV.length;i++) if(p>=CL_LV[i]) l=i+1; return l; }, clCap=l=>20+(l-1)*2;
const CL_SHOP=[{k:'mine',ic:'⛏️',n:'Mining boost',what:'+20% crypto mining speed for every member for 24 hours',cost:150000},{k:'gym',ic:'💪',n:'Gym boost',what:'+25% strength from every rep in Weightlifting for 24 hours',cost:150000},
  {k:'war',ic:'⚔️',n:'War boost',what:'Clan war points count 1.5x for 24 hours',cost:200000},{k:'slots',ic:'👥',n:'+5 member slots',what:'Room for 5 more members, forever (up to 4 times)',cost:400000},{k:'emo',ic:'🎨',n:'New clan emoji',what:'Change your clan\'s emoji',cost:25000},
  {k:'rain',ic:'🌧️',n:'Coin rain',what:'Every member who is online right now gets 2,000 coins',cost:60000},{k:'ci2',ic:'✅',n:'Double check-ins',what:'Check-ins put twice as many coins in the bank for 24 hours',cost:75000}];
const CL_COL={blue:1,red:2,green:3,gold:4,pink:5,fire:6,ice:7,rainbow:8,galaxy:10};
/* daily dividend per share (part of the share price): big payers first, everyone else 0.1% */
const RS_DIV={KO:.004,BNS:.004,F:.004,MCD:.0035,PEP:.0035,RY:.0035,TD:.0035,SBUX:.003,HSY:.003,TGT:.003,YUM:.003,QSR:.003,DIS:.0025,NKE:.0025,WMT:.0025,DPZ:.0025,MSFT:.002,AAPL:.002,COST:.002,V:.002,MA:.002};
const PF_ITEMS={gold:{t:'frame',n:'Gold',c:'#facc15',p:5000},neon:{t:'frame',n:'Neon',c:'#22d3ee',p:8000},fire:{t:'frame',n:'Fire',c:'#f97316',p:10000},ice:{t:'frame',n:'Ice',c:'#7dd3fc',p:10000},rainbow:{t:'frame',n:'Rainbow',c:'rainbow',p:25000},galaxy:{t:'frame',n:'Galaxy',c:'#a855f7',p:20000},candy:{t:'frame',n:'Candy',c:'#f472b6',p:8000},forest:{t:'frame',n:'Forest',c:'#22c55e',p:6000},royal:{t:'frame',n:'Royal',c:'#7c3aed',p:15000},pixel:{t:'frame',n:'Pixel',c:'#84cc16',p:7000},
  pstar:{t:'frame',n:'⭐ Star',c:'#fde047',prem:1},pdia:{t:'frame',n:'💎 Diamond',c:'#67e8f9',prem:2},
  sunset:{t:'banner',n:'Sunset',p:6000},ocean:{t:'banner',n:'Ocean',p:6000},space:{t:'banner',n:'Space',p:12000},lava:{t:'banner',n:'Lava',p:10000},aurora:{t:'banner',n:'Aurora',p:15000}};
const SPIN=[[50,30],[100,25],[250,20],[500,12],[1000,8],[2500,3.5],[5000,1.2],[25000,.3]];   /* [coins, chance] for the daily spin */
const NOGIFT0=['maxbtheking','max home account'];   /* the owner turned off coin giving for these accounts (changeable in HQ → Clans) */
/* mystery crates: base price, cards inside and rarity odds (Bronze, Silver, Gold, Elite, Icon, Legend) */
const CRT={bronze:{e:'🥉',n:'Bronze Crate',b:300,cards:4,odds:[40,40,15,4,.8,.2]},silver:{e:'🥈',n:'Silver Crate',b:900,cards:5,odds:[10,35,38,13,3.4,.6]},gold:{e:'🥇',n:'Gold Crate',b:2500,cards:5,odds:[0,20,45,26,8,1]},legend:{e:'👑',n:'Legend Crate',b:8000,cards:3,odds:[0,0,40,35,22,3]}};
/* world events that turn on by themselves (Toronto time): Wednesday Card Frenzy, Saturday Gold Rush, Sunday Double Coins, and a Hype Storm every evening 7-8pm */
function autoEv(t){ return {f:{},names:[]}; /* weekly world events are switched off */ let wd='', h=0; try{ const P=new Intl.DateTimeFormat('en-US',{timeZone:'America/Toronto',weekday:'short',hour:'numeric',hourCycle:'h23'}).formatToParts(new Date(t)); for(const x of P){ if(x.type==='weekday') wd=x.value; if(x.type==='hour') h=+x.value; } }catch(e){}
  const f={}, names=[]; if(wd==='Wed'){ f.card25=1; names.push('🃏 Card Frenzy Wednesday: cards are worth 25% more'); } if(wd==='Sat'){ f.mine2x=1; names.push('⛏️ Gold Rush Saturday: crypto rigs mine 2× faster'); } if(wd==='Sun'){ f.coin2x=1; names.push('🪙 Double Coins Sunday: 2× coins for active play'); }
  if(h===19){ f.hype=1; names.push('🌪️ Hype Storm: crypto hype events every 10 minutes (7–8pm)'); } return {f,names}; }
const EV_NAMES={coin2x:'🪙 Double Coins: 2× coins for active play',mine2x:'⛏️ Gold Rush: crypto rigs mine 2× faster',hype:'🌪️ Hype Storm: crypto hype events every 10 minutes',card25:'🃏 Card Frenzy: cards are worth 25% more',cash2x:'💵 Double cash in Rival City',str2x:'💪 Double strength in the gym'};
async function scStand(lg){ const path=SC_LG[lg]; if(!path) return null; const key=new Request('https://sc.cache/stand/'+lg), c=caches.default; const hit=await c.match(key); if(hit) return hit.json();
  let j; try{ const r=await fetch('https://site.api.espn.com/apis/v2/sports/'+path+'/standings',{headers:{'user-agent':'ArcadeRivals/1.0'}}); if(!r.ok) return null; j=await r.json(); }catch(e){ return null; }
  const groups=[]; const walk=(n)=>{ if(n.standings&&n.standings.entries) groups.push({name:n.name,teams:n.standings.entries.map(e=>{ const S={}; for(const x of e.stats||[]) S[x.name]=x.displayValue; return {ab:e.team.abbreviation,name:e.team.shortDisplayName||e.team.displayName,logo:((e.team.logos||[])[0]||{}).href||'',w:S.wins||'0',l:S.losses||'0',t:S.ties||S.otLosses||'',pct:S.winPercent||'',gb:S.gamesBehind||'',pts:S.points||'',seed:+(S.playoffSeed||99),strk:S.streak||''}; }).sort((a,b)=>a.seed-b.seed)}); for(const ch of n.children||[]) walk(ch); }; walk(j);
  const out={lg,groups}; await c.put(key,new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'public, max-age=1800'}})); return out; }

/* Rival Game Day: one game's live details (score, recent plays, scoring plays, leaders, win chance), trimmed and cached */
async function gdSum(lg,id){ const path=SC_LG[lg]; if(!path||!/^\d{5,14}$/.test(id||'')) return null; const key=new Request('https://sc.cache/gd/'+lg+'/'+id), c=caches.default; const hit=await c.match(key); if(hit) return hit.json();
  let d; try{ const r=await fetch('https://site.api.espn.com/apis/site/v2/sports/'+path+'/summary?event='+id,{headers:{'user-agent':'ArcadeRivals/1.0'}}); if(!r.ok) return null; d=await r.json(); }catch(e){ return null; }
  const comp=((d.header||{}).competitions||[])[0]||{}, cs=comp.competitors||[], st=((comp.status||{}).type)||{}, byId={};
  const team=t=>{ byId[t.id]=t.team.abbreviation; return {ab:t.team.abbreviation,name:t.team.shortDisplayName||t.team.displayName||t.team.name,logo:((t.team.logos||[])[0]||{}).href||t.team.logo||'',score:t.score!=null?String(t.score):'',rec:((t.record||[])[0]||{}).displayValue||((t.record||[])[0]||{}).summary||'',color:t.team.color||'',win:!!t.winner}; };
  const h=cs.find(x=>x.homeAway==='home'), a=cs.find(x=>x.homeAway==='away'); if(!h||!a) return null; const home=team(h), away=team(a);
  let plays=[]; if(d.drives){ for(const dr of (d.drives.previous||[]).concat(d.drives.current?[d.drives.current]:[])){ const tm=((dr.team||{}).abbreviation)||''; for(const p of dr.plays||[]) plays.push([p,tm]); } } else plays=(d.plays||[]).map(p=>[p,byId[(p.team||{}).id]||'']);
  const seen=new Set(); plays=plays.filter(([p])=>!seen.has(p.id)&&seen.add(p.id));
  const P=([p,tm])=>({t:String(p.text||'').trim().slice(0,220),c:((p.clock||{}).displayValue)||'',p:((p.period||{}).number)||'',s:!!p.scoringPlay,tm,hs:p.homeScore,as:p.awayScore});
  const scoring=(d.scoringPlays||plays.filter(([p])=>p.scoringPlay).map(x=>x[0])).map(p=>P([p,((p.team||{}).abbreviation)||byId[(p.team||{}).id]||''])).slice(-30);
  const leaders=(d.leaders||[]).map(l=>({ab:((l.team||{}).abbreviation)||'',cats:(l.leaders||[]).slice(0,3).map(x=>{ const y=(x.leaders||[])[0]||{}; return {n:x.displayName||x.name,who:((y.athlete||{}).shortName)||((y.athlete||{}).displayName)||'',v:y.displayValue||''}; })}));
  const wp=(d.winprobability||[]).slice(-1)[0], hw=wp&&wp.homeWinPercentage!=null?Math.round(wp.homeWinPercentage*100):null;
  const out={lg,id,st:st.state||'pre',det:st.shortDetail||st.detail||'',date:comp.date||'',home,away,plays:plays.slice(-30).reverse().map(P),scoring:scoring.reverse(),leaders,hw,venue:(((d.gameInfo||{}).venue)||{}).fullName||''};
  await c.put(key,new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'public, max-age='+(out.st==='in'?10:out.st==='post'?3600:120)}})); return out; }

/* Rival League: draft a football team from the classmates + real NFL pool, set a lineup, trade, and play a short season.
   One JSON blob per league; games are simulated (seeded, so results never change) when their time comes. */
const LG_POOL=[["Connor",100,100,100,100,"k"],["Aiden Chad",99,99,99,99,"k"],["Max Bernstein",85,89,86,84,"k"],["Justin Morrell",86,92,88,97,"k"],["Noah B",97,96,86,89,"k"],["Micah Sukerman",84,88,86,93,"k"],["Noah Carter",78,89,80,85,"k"],["Olivia",93,90,84,86,"k"],["Weston",96,97,90,97,"k"],["Jonah",96,97,87,94,"k"],["David",98,99,99,89,"k"],["Sam Z",99,100,93,97,"k"],["Noah C",91,93,92,87,"k"],["Bentley",85,92,94,80,"k"],["Jacob",86,98,96,92,"k"],["Erald",90,95.5,86,98,"k"],["Ely K",95,96,91,92,"k"],["Ely H",90,94,89,98,"k"],["Joseph",99,92,90,91,"k"],["Yonaton",87,92,92,90,"k"],["Aaron K",88,90,87,95,"k"],["Izzy",89,91,88,95,"k"],["Charlie",95,93,90,91,"k"],["Adam",90,95,89,92.5,"k"],["Brayden",89,90,83,95,"k"],["Lenny",85,91,91,88,"k"],["Marcos",83,90,90,87,"k"],["Leo S",85,89,91,87,"k"],["Leo R",90,92,91,91,"k"],["Josh",89,90,87,87,"k"],["Sam A",87,90,93,84,"k"],["Isaac R",87,91,88,97,"k"],["Isaac C",81,87,80,90,"k"],["Justin",89,91,87,94,"k"],["Owen",90,93.5,94.5,88,"k"],["Trey McBride (ARI)",61,61,99,61,"n"],["Marvin Harrison Jr. (ARI)",60,96,60,60,"n"],["James Conner (ARI)",58,58,58,94,"n"],["Michael Wilson (ARI)",55,81,55,55,"n"],["Shawn Bowman (ARI)",55,55,79,55,"n"],["Jerome Ford (ARI)",55,55,55,79,"n"],["Tyler Allgeier (ARI)",55,55,55,77,"n"],["Shedrick Jackson (ARI)",55,76,55,55,"n"],["Reggie Virgil (ARI)",55,76,55,55,"n"],["Carson Beck (ARI)",70,55,55,55,"n"],["Jacoby Brissett (ARI)",64,55,55,55,"n"],["Bijan Robinson (ATL)",61,61,61,99,"n"],["Drake London (ATL)",61,99,61,61,"n"],["Tua Tagovailoa (ATL)",94,58,58,58,"n"],["Kyle Pitts (ATL)",55,55,89,55,"n"],["Michael Penix Jr. (ATL)",86,55,55,55,"n"],["Jahan Dotson (ATL)",55,79,55,55,"n"],["Olamide Zaccheaus (ATL)",55,77,55,55,"n"],["Jam Miller (ATL)",55,55,55,76,"n"],["Zachariah Branch (ATL)",55,73,55,55,"n"],["Jack Velling (ATL)",55,55,73,55,"n"],["Tyler Goodson (ATL)",55,55,55,71,"n"],["Lamar Jackson (BAL)",99,61,61,61,"n"],["Derrick Henry (BAL)",61,61,61,99,"n"],["Mark Andrews (BAL)",61,61,98,61,"n"],["Zay Flowers (BAL)",60,97,60,60,"n"],["Rashod Bateman (BAL)",55,84,55,55,"n"],["Jonathan Ward (BAL)",55,55,55,79,"n"],["Rasheen Ali (BAL)",55,55,55,76,"n"],["Xavier Guillory (BAL)",55,76,55,55,"n"],["Tyler Huntley (BAL)",74,55,55,55,"n"],["Gage Larvadain (BAL)",55,72,55,55,"n"],["Matthew Hibner (BAL)",55,55,70,55,"n"],["Josh Allen (BUF)",99,61,61,61,"n"],["James Cook (BUF)",61,61,61,99,"n"],["DJ Moore (BUF)",58,94,58,58,"n"],["Dalton Kincaid (BUF)",57,57,92,57,"n"],["Khalil Shakir (BUF)",57,92,57,57,"n"],["Keon Coleman (BUF)",55,86,55,55,"n"],["Shane Buechele (BUF)",77,55,55,55,"n"],["Greg Dortch (BUF)",55,77,55,55,"n"],["Jackson Hawes (BUF)",55,55,76,55,"n"],["Ty Johnson (BUF)",55,55,55,69,"n"],["Ray Davis (BUF)",55,55,55,66,"n"],["Tetairoa McMillan (CAR)",60,97,60,60,"n"],["Chuba Hubbard (CAR)",60,60,60,97,"n"],["Bryce Young (CAR)",84,55,55,55,"n"],["Xavier Legette (CAR)",55,81,55,55,"n"],["Tommy Tremble (CAR)",55,55,76,55,"n"],["Mitchell Evans (CAR)",55,55,74,55,"n"],["Haynes King (CAR)",74,55,55,55,"n"],["Chris Brazzell II (CAR)",55,72,55,55,"n"],["Ahmani Marshall (CAR)",55,55,55,72,"n"],["Anthony Tyus III (CAR)",55,55,55,72,"n"],["David Moore (CAR)",55,71,55,55,"n"],["Caleb Williams (CHI)",99,61,61,61,"n"],["Colston Loveland (CHI)",60,60,97,60,"n"],["Rome Odunze (CHI)",57,92,57,57,"n"],["D'Andre Swift (CHI)",55,55,55,89,"n"],["Cole Kmet (CHI)",55,55,86,55,"n"],["Jahdae Walker (CHI)",55,79,55,55,"n"],["Case Keenum (CHI)",77,55,55,55,"n"],["Salvon Ahmed (CHI)",55,55,55,76,"n"],["Scott Miller (CHI)",55,73,55,55,"n"],["Brittain Brown (CHI)",55,55,55,71,"n"],["Kaden Davis (CHI)",55,70,55,55,"n"],["Ja'Marr Chase (CIN)",61,99,61,61,"n"],["Joe Burrow (CIN)",99,61,61,61,"n"],["Tee Higgins (CIN)",61,98,61,61,"n"],["Chase Brown (CIN)",58,58,58,94,"n"],["Joe Flacco (CIN)",81,55,55,55,"n"],["Mike Gesicki (CIN)",55,55,81,55,"n"],["Ke'Shawn Williams (CIN)",55,79,55,55,"n"],["Erick All (CIN)",55,55,77,55,"n"],["Andrei Iosivas (CIN)",55,75,55,55,"n"],["Samaje Perine (CIN)",55,55,55,74,"n"],["Kentrel Bullock (CIN)",55,55,55,69,"n"],["Quinshon Judkins (CLE)",60,60,60,97,"n"],["Jerry Jeudy (CLE)",55,89,55,55,"n"],["Audric Estime (CLE)",55,55,55,79,"n"],["Dylan Sampson (CLE)",55,55,55,79,"n"],["Blake Whiteheart (CLE)",55,55,79,55,"n"],["Kole Wilson (CLE)",55,77,55,55,"n"],["Deshaun Watson (CLE)",74,55,55,55,"n"],["Shedeur Sanders (CLE)",72,55,55,55,"n"],["Harold Fannin Jr. (CLE)",55,55,71,55,"n"],["Bub Means (CLE)",55,68,55,55,"n"],["Tylan Wallace (CLE)",55,65,55,55,"n"],["CeeDee Lamb (DAL)",61,99,61,61,"n"],["Dak Prescott (DAL)",99,61,61,61,"n"],["George Pickens (DAL)",61,98,61,61,"n"],["Jake Ferguson (DAL)",55,55,89,55,"n"],["Javonte Williams (DAL)",55,55,55,84,"n"],["Princeton Fant (DAL)",55,55,77,55,"n"],["Ryan Flournoy (DAL)",55,77,55,55,"n"],["KaVontae Turpin (DAL)",55,77,55,55,"n"],["Sam Howell (DAL)",73,55,55,55,"n"],["Malik Davis (DAL)",55,55,55,70,"n"],["Hunter Luepke (DAL)",55,55,55,67,"n"],["Bo Nix (DEN)",99,61,61,61,"n"],["Jaylen Waddle (DEN)",60,97,60,60,"n"],["J.K. Dobbins (DEN)",57,57,57,92,"n"],["Courtland Sutton (DEN)",57,92,57,57,"n"],["Evan Engram (DEN)",55,55,89,55,"n"],["Marvin Mims Jr. (DEN)",55,81,55,55,"n"],["Caleb Lohner (DEN)",55,55,79,55,"n"],["Sam Ehlinger (DEN)",76,55,55,55,"n"],["Michael Bandy (DEN)",55,74,55,55,"n"],["RJ Harvey (DEN)",55,55,55,73,"n"],["Jonah Coleman (DEN)",55,55,55,69,"n"],["Amon-Ra St. Brown (DET)",61,99,61,61,"n"],["Jahmyr Gibbs (DET)",61,61,61,99,"n"],["Jared Goff (DET)",99,61,61,61,"n"],["Sam LaPorta (DET)",60,60,97,60,"n"],["Jameson Williams (DET)",60,96,60,60,"n"],["Isiah Pacheco (DET)",55,55,55,89,"n"],["Jacob Saylors (DET)",55,55,55,77,"n"],["Lawrence Keys (DET)",55,76,55,55,"n"],["Lucky Jackson (DET)",55,75,55,55,"n"],["Tyler Conklin (DET)",55,55,73,55,"n"],["Luke Altmyer (DET)",69,55,55,55,"n"],["Jordan Love (GB)",99,61,61,61,"n"],["Josh Jacobs (GB)",61,61,61,99,"n"],["Tucker Kraft (GB)",58,58,94,58,"n"],["Jayden Reed (GB)",57,92,57,57,"n"],["Jonnu Smith (GB)",55,55,86,55,"n"],["Matthew Golden (GB)",55,79,55,55,"n"],["Kaleb Johnson (GB)",55,55,55,75,"n"],["Bo Melton (GB)",55,75,55,55,"n"],["Christian Watson (GB)",55,74,55,55,"n"],["Kedon Slovis (GB)",73,55,55,55,"n"],["Chris Brooks (GB)",55,55,55,72,"n"],["Nico Collins (HOU)",61,99,61,61,"n"],["C.J. Stroud (HOU)",99,61,61,61,"n"],["David Montgomery (HOU)",58,58,58,94,"n"],["Dalton Schultz (HOU)",55,55,86,55,"n"],["Kayshon Boutte (HOU)",55,79,55,55,"n"],["Brevin Jordan (HOU)",55,55,77,55,"n"],["Davis Mills (HOU)",77,55,55,55,"n"],["Josh Kelly (HOU)",55,75,55,55,"n"],["Dare Ogunbowale (HOU)",55,55,55,75,"n"],["Bryce Oliver (HOU)",55,74,55,55,"n"],["Jawhar Jordan (HOU)",55,55,55,68,"n"],["Jonathan Taylor (IND)",61,61,61,99,"n"],["Tyler Warren (IND)",61,61,99,61,"n"],["Josh Downs (IND)",55,89,55,55,"n"],["Daniel Jones (IND)",84,55,55,55,"n"],["Anthony Richardson (IND)",79,55,55,55,"n"],["Mecole Hardman (IND)",55,77,55,55,"n"],["Seth McGowan (IND)",55,55,55,77,"n"],["Alec Pierce (IND)",55,77,55,55,"n"],["Darius Slayton (IND)",55,77,55,55,"n"],["Carson Towt (IND)",55,55,76,55,"n"],["Anderson Castle (IND)",55,55,55,67,"n"],["Brian Thomas Jr. (JAX)",61,99,61,61,"n"],["Trevor Lawrence (JAX)",98,61,61,61,"n"],["Jakobi Meyers (JAX)",55,89,55,55,"n"],["Brenton Strange (JAX)",55,55,81,55,"n"],["Josh Cameron (JAX)",55,79,55,55,"n"],["Bhayshul Tuten (JAX)",55,55,55,79,"n"],["Tim Jones (JAX)",55,77,55,55,"n"],["Hayden Rucci (JAX)",55,55,77,55,"n"],["J'Mari Taylor (JAX)",55,55,55,77,"n"],["Joey Aguilar (JAX)",76,55,55,55,"n"],["Ameer Abdullah (JAX)",55,55,55,75,"n"],["Patrick Mahomes (KC)",99,61,61,61,"n"],["Rashee Rice (KC)",61,99,61,61,"n"],["Kenneth Walker III (KC)",61,61,61,99,"n"],["Travis Kelce (KC)",60,60,96,60,"n"],["Xavier Worthy (KC)",58,94,58,58,"n"],["Justin Fields (KC)",86,55,55,55,"n"],["Cyrus Allen (KC)",55,79,55,55,"n"],["Jimmy Holiday (KC)",55,79,55,55,"n"],["Jared Wiley (KC)",55,55,79,55,"n"],["Nate Carter (KC)",55,55,55,75,"n"],["Ben VanSumeren (KC)",55,55,55,74,"n"],["Brock Bowers (LV)",61,61,99,61,"n"],["Ashton Jeanty (LV)",61,61,61,99,"n"],["Tre Tucker (LV)",55,79,55,55,"n"],["Mike Washington Jr. (LV)",55,55,55,79,"n"],["Dareke Young (LV)",55,77,55,55,"n"],["Justin Shorter (LV)",55,55,76,55,"n"],["Jalen Nailor (LV)",55,75,55,55,"n"],["Ronnie Bell (LV)",55,73,55,55,"n"],["Kirk Cousins (LV)",73,55,55,55,"n"],["Owen Wright (LV)",55,55,55,72,"n"],["Fernando Mendoza (LV)",65,55,55,55,"n"],["Justin Herbert (LAC)",99,61,61,61,"n"],["Ladd McConkey (LAC)",61,99,61,61,"n"],["Omarion Hampton (LAC)",61,61,61,98,"n"],["David Njoku (LAC)",57,57,92,57,"n"],["Quentin Johnston (LAC)",55,84,55,55,"n"],["Oronde Gadsden II (LAC)",55,55,81,55,"n"],["Jake Browning (LAC)",79,55,55,55,"n"],["Amar Johnson (LAC)",55,55,55,79,"n"],["Keaton Mitchell (LAC)",55,55,55,79,"n"],["Tejhaun Palmer (LAC)",55,76,55,55,"n"],["Luke Grimm (LAC)",55,75,55,55,"n"],["Puka Nacua (LAR)",61,99,61,61,"n"],["Matthew Stafford (LAR)",99,61,61,61,"n"],["Davante Adams (LAR)",61,99,61,61,"n"],["Kyren Williams (LAR)",61,61,61,99,"n"],["Tyler Higbee (LAR)",55,55,81,55,"n"],["Stetson Bennett (LAR)",79,55,55,55,"n"],["Max Klare (LAR)",55,55,79,55,"n"],["Tutu Atwell (LAR)",55,76,55,55,"n"],["Ronnie Rivers (LAR)",55,55,55,76,"n"],["Blake Corum (LAR)",55,55,55,75,"n"],["Jordan Whittington (LAR)",55,73,55,55,"n"],["De'Von Achane (MIA)",61,61,61,99,"n"],["Ollie Gordon II (MIA)",55,55,55,77,"n"],["Kaytron Allen (MIA)",55,55,55,75,"n"],["Greg Dulcich (MIA)",55,55,75,55,"n"],["Cole Turner (MIA)",55,55,74,55,"n"],["Chris Bell (MIA)",55,72,55,55,"n"],["Ryan Miller (MIA)",55,72,55,55,"n"],["Jalen Reagor (MIA)",55,70,55,55,"n"],["Malik Washington (MIA)",55,69,55,55,"n"],["Malik Willis (MIA)",69,55,55,55,"n"],["Kyle McCord (MIA)",68,55,55,55,"n"],["Justin Jefferson (MIN)",61,99,61,61,"n"],["T.J. Hockenson (MIN)",60,60,97,60,"n"],["Kyler Murray (MIN)",96,60,60,60,"n"],["Aaron Jones (MIN)",58,58,58,94,"n"],["Jordan Addison (MIN)",56,90,56,56,"n"],["Jauan Jennings (MIN)",55,89,55,55,"n"],["Jordan Mason (MIN)",55,55,55,89,"n"],["J.J. McCarthy (MIN)",84,55,55,55,"n"],["Dillon Bell (MIN)",55,79,55,55,"n"],["Gavin Bartholomew (MIN)",55,55,77,55,"n"],["Max Bredeson (MIN)",55,55,55,69,"n"],["A.J. Brown (NE)",61,99,61,61,"n"],["Drake Maye (NE)",99,61,61,61,"n"],["TreVeyon Henderson (NE)",60,60,60,97,"n"],["Hunter Henry (NE)",55,55,89,55,"n"],["Rhamondre Stevenson (NE)",55,55,55,86,"n"],["Romeo Doubs (NE)",55,84,55,55,"n"],["Behren Morton (NE)",79,55,55,55,"n"],["Hassan Haskins (NE)",55,55,55,77,"n"],["Cameron Latu (NE)",55,55,77,55,"n"],["Kyle Williams (NE)",55,76,55,55,"n"],["Chandler Brayboy (NE)",55,75,55,55,"n"],["Chris Olave (NO)",60,96,60,60,"n"],["Alvin Kamara (NO)",58,58,58,94,"n"],["Travis Etienne (NO)",58,58,58,94,"n"],["Juwan Johnson (NO)",55,55,84,55,"n"],["Cedric Tillman (NO)",55,81,55,55,"n"],["Spencer Rattler (NO)",79,55,55,55,"n"],["Mason Tipton (NO)",55,79,55,55,"n"],["Kevin Austin Jr. (NO)",55,77,55,55,"n"],["Kendre Miller (NO)",55,55,55,74,"n"],["Treyton Welch (NO)",55,55,74,55,"n"],["Tyler Shough (NO)",74,55,55,55,"n"],["Malik Nabers (NYG)",61,99,61,61,"n"],["Tyrone Tracy Jr. (NYG)",55,55,55,86,"n"],["Darnell Mooney (NYG)",55,84,55,55,"n"],["Calvin Austin III (NYG)",55,81,55,55,"n"],["Jaxson Dart (NYG)",81,55,55,55,"n"],["Theo Johnson (NYG)",55,55,79,55,"n"],["Jake Haener (NYG)",77,55,55,55,"n"],["Najee Harris (NYG)",55,55,55,77,"n"],["Patrick Ricard (NYG)",55,55,55,76,"n"],["Dontae Fleming (NYG)",55,75,55,55,"n"],["Chris Manhertz (NYG)",55,55,72,55,"n"],["Garrett Wilson (NYJ)",61,99,61,61,"n"],["Breece Hall (NYJ)",61,61,61,99,"n"],["Geno Smith (NYJ)",89,55,55,55,"n"],["Mason Taylor (NYJ)",55,55,81,55,"n"],["Chip Trayanum (NYJ)",55,55,55,77,"n"],["Kene Nwangwu (NYJ)",55,55,55,76,"n"],["Cody Hardy (NYJ)",55,55,75,55,"n"],["Bailey Zappe (NYJ)",75,55,55,55,"n"],["Tim Patrick (NYJ)",55,73,55,55,"n"],["Tyler Johnson (NYJ)",55,72,55,55,"n"],["Omar Cooper Jr. (NYJ)",55,71,55,55,"n"],["Saquon Barkley (PHI)",61,61,61,99,"n"],["Jalen Hurts (PHI)",99,61,61,61,"n"],["DeVonta Smith (PHI)",61,98,61,61,"n"],["Dallas Goedert (PHI)",57,57,92,57,"n"],["Zach Ertz (PHI)",55,55,81,55,"n"],["Darius Cooper (PHI)",55,79,55,55,"n"],["Makai Lemon (PHI)",55,79,55,55,"n"],["Tanner McKee (PHI)",79,55,55,55,"n"],["Elijah Mitchell (PHI)",55,55,55,79,"n"],["Erik Ezukanma (PHI)",55,77,55,55,"n"],["Tank Bigsby (PHI)",55,55,55,69,"n"],["DK Metcalf (PIT)",60,96,60,60,"n"],["Aaron Rodgers (PIT)",92,57,57,57,"n"],["Jaylen Warren (PIT)",57,57,57,92,"n"],["Pat Freiermuth (PIT)",55,55,86,55,"n"],["Drew Allar (PIT)",79,55,55,55,"n"],["Michael Pittman (PIT)",55,79,55,55,"n"],["Kaden Wetjen (PIT)",55,79,55,55,"n"],["Cole Burgess (PIT)",55,77,55,55,"n"],["Robert Tonyan (PIT)",55,55,77,55,"n"],["Max Hurleman (PIT)",55,55,55,74,"n"],["Rico Dowdle (PIT)",55,55,55,72,"n"],["Christian McCaffrey (SF)",61,61,61,99,"n"],["George Kittle (SF)",61,61,99,61,"n"],["Brock Purdy (SF)",99,61,61,61,"n"],["Mike Evans (SF)",61,99,61,61,"n"],["Christian Kirk (SF)",55,86,55,55,"n"],["Ricky Pearsall (SF)",55,86,55,55,"n"],["Brandin Cooks (SF)",55,77,55,55,"n"],["Khalil Dinkins (SF)",55,55,77,55,"n"],["Mac Jones (SF)",71,55,55,55,"n"],["Sincere McCormick (SF)",55,55,55,69,"n"],["Kaelon Black (SF)",55,55,55,64,"n"],["Jaxon Smith-Njigba (SEA)",61,99,61,61,"n"],["Sam Darnold (SEA)",97,60,60,60,"n"],["Cooper Kupp (SEA)",58,94,58,58,"n"],["Rashid Shaheed (SEA)",55,89,55,55,"n"],["AJ Barner (SEA)",55,55,79,55,"n"],["Montorie Foster Jr. (SEA)",55,79,55,55,"n"],["Brady Russell (SEA)",55,55,55,77,"n"],["Ben Sims (SEA)",55,55,77,55,"n"],["Velus Jones Jr. (SEA)",55,55,55,73,"n"],["Robbie Ouzts (SEA)",55,55,55,73,"n"],["Drew Lock (SEA)",70,55,55,55,"n"],["Baker Mayfield (TB)",99,61,61,61,"n"],["Emeka Egbuka (TB)",60,97,60,60,"n"],["Bucky Irving (TB)",58,58,58,94,"n"],["Cade Otton (TB)",55,55,81,55,"n"],["David Sills (TB)",55,77,55,55,"n"],["Payne Durham (TB)",55,55,76,55,"n"],["Chris Godwin Jr. (TB)",55,73,55,55,"n"],["Eric Rivers Jr. (TB)",55,73,55,55,"n"],["Josh Williams (TB)",55,55,55,73,"n"],["Sean Tucker (TB)",55,55,55,71,"n"],["Easton Stick (TB)",70,55,55,55,"n"],["Calvin Ridley (TEN)",57,92,57,57,"n"],["Tony Pollard (TEN)",55,55,55,89,"n"],["Wan'Dale Robinson (TEN)",55,84,55,55,"n"],["Cam Ward (TEN)",84,55,55,55,"n"],["Chimere Dike (TEN)",55,77,55,55,"n"],["Elic Ayomanor (TEN)",55,76,55,55,"n"],["Joel Wilson (TEN)",55,55,76,55,"n"],["Hendon Hooker (TEN)",75,55,55,55,"n"],["Daniel Bellinger (TEN)",55,55,74,55,"n"],["Michael Carter (TEN)",55,55,55,70,"n"],["Julius Chestnut (TEN)",55,55,55,69,"n"],["Jayden Daniels (WAS)",99,61,61,61,"n"],["Terry McLaurin (WAS)",61,98,61,61,"n"],["Stefon Diggs (WAS)",55,89,55,55,"n"],["Austin Ekeler (WAS)",55,55,55,81,"n"],["Chig Okonkwo (WAS)",55,55,81,55,"n"],["Antonio Williams (WAS)",55,77,55,55,"n"],["Sam Hartman (WAS)",75,55,55,55,"n"],["Jaylin Lane (WAS)",55,74,55,55,"n"],["Colson Yankoff (WAS)",55,55,72,55,"n"],["Jeremy McNichols (WAS)",55,55,55,71,"n"],["Rachaad White (WAS)",55,55,55,67,"n"]]; /* [name, QB, WR, TE, RB, 'k' kid | 'n' NFL] */
const LG_POS=['QB','WR','TE','RB'], LG_SLOTS=['QB','RB','WR','WR','TE'], LG_W=[.30,.18,.18,.18,.16], LG_ROUNDS=7, LG_GAP=4*3600000, LG_PICK=6*3600000;
const lgOvr=i=>{ const p=LG_POOL[i]; return Math.max(p[1],p[2],p[3],p[4]); }, lgPos=i=>{ const p=LG_POOL[i]; let b=0; for(let k=1;k<4;k++) if(p[k+1]>p[b+1]) b=k; return LG_POS[b]; };
const lgRate=(i,pos)=>LG_POOL[i][1+LG_POS.indexOf(pos)];
const lgRng=seed=>{ let x=seed>>>0||1; return ()=>{ x^=x<<13; x>>>=0; x^=x>>>17; x^=x<<5; x>>>=0; return x/4294967296; }; };
const lgHash=str=>{ let h=2166136261; for(const c of String(str)) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; };
function lgAutoLine(roster){ /* best total of weighted ratings over every way to fill QB, RB, WR, WR, TE */ let best=null, bv=-1; const R=roster.slice(0,12), n=R.length, cur=[], used=new Array(n).fill(false);
  const rec=(k,v)=>{ if(k===5){ if(v>bv){ bv=v; best=cur.slice(); } return; } for(let j=0;j<n;j++){ if(used[j]) continue; if(k===3&&cur[2]>R[j]) continue; used[j]=true; cur.push(R[j]); rec(k+1,v+lgRate(R[j],LG_SLOTS[k])*LG_W[k]); cur.pop(); used[j]=false; } };
  if(n>=5) rec(0,0); return best||R.slice(0,5); }
function lgStrength(t){ const line=(t.line&&t.line.length===5&&t.line.every(i=>t.roster.includes(i)))?t.line:lgAutoLine(t.roster); return line.reduce((s,i,k)=>s+lgRate(i,LG_SLOTS[k])*LG_W[k],0); }
function lgSim(L,g){ const A=L.teams[g.a], B=L.teams[g.b], r=lgRng(lgHash(L.code+':'+g.r+':'+g.a+':'+g.b)); const sa=lgStrength(A), sb=lgStrength(B);
  const pts=(s,o)=>{ let tds=0, fgs=0; const drives=11; for(let d=0;d<drives;d++){ const x=r()*100+(s-o)*.9; if(x>78) tds++; else if(x>64) fgs++; } return tds*7+fgs*3; };
  let pa=pts(sa,sb), pb=pts(sb,sa); if(pa===pb){ if(r()<sa/(sa+sb)) pa+=3; else pb+=3; }
  const star=(t,p)=>{ const line=(t.line&&t.line.length===5)?t.line:lgAutoLine(t.roster); const i=line[Math.floor(r()*line.length)]; return {i,n:LG_POOL[i][0],pos:LG_SLOTS[line.indexOf(i)],td:Math.max(0,Math.round(p/7*.6))}; };
  g.sa=pa; g.sb=pb; g.done=1; g.star=[star(A,pa),star(B,pb)]; }
function lgSchedule(L,start){ const n=L.teams.length, ids=L.teams.map((_,i)=>i); const rounds=[]; const arr=ids.slice(); if(n%2) arr.push(-1);
  for(let r=0;r<arr.length-1;r++){ const R=[]; for(let i=0;i<arr.length/2;i++){ const a=arr[i], b=arr[arr.length-1-i]; if(a>=0&&b>=0) R.push(r%2?[b,a]:[a,b]); } rounds.push(R); arr.splice(1,0,arr.pop()); }
  const all=n<=6?rounds.concat(rounds.map(R=>R.map(([a,b])=>[b,a]))):rounds; L.games=[]; all.forEach((R,k)=>R.forEach(([a,b])=>L.games.push({r:k,a,b,at:start+k*LG_GAP}))); L.reg=all.length; }
function lgTable(L){ const T=L.teams.map((t,i)=>({i,w:0,l:0,pf:0,pa:0})); for(const g of L.games) if(g.done&&g.r<L.reg){ const A=T[g.a],B=T[g.b]; A.pf+=g.sa; A.pa+=g.sb; B.pf+=g.sb; B.pa+=g.sa; if(g.sa>g.sb){ A.w++; B.l++; } else { B.w++; A.l++; } }
  return T.sort((x,y)=>y.w-x.w||(y.pf-y.pa)-(x.pf-x.pa)||y.pf-x.pf); }
function lgAdvance(L,now){ let ch=false;
  if(L.state==='draft'){ for(let guard=0;guard<500&&L.state==='draft';guard++){ const n=L.teams.length, k=L.picks.length, round=Math.floor(k/n), idx=round%2?n-1-(k%n):k%n, t=L.teams[idx];
      if(!(t.cpu||now-(L.turnAt||now)>=LG_PICK)) break; const taken=new Set(L.picks.map(p=>p.i)); const need=LG_SLOTS.filter(pos=>!t.roster.some(i=>lgPos(i)===pos)||(pos==='WR'&&t.roster.filter(i=>lgPos(i)==='WR').length<2));
      let best=-1, bv=-1; for(let i=0;i<LG_POOL.length;i++){ if(taken.has(i)) continue; const v=lgOvr(i)+(need.includes(lgPos(i))?12:0)+(t.cpu?(lgHash(L.code+i)%7):0); if(v>bv){ bv=v; best=i; } }
      L.picks.push({t:idx,i:best,auto:1}); t.roster.push(best); L.turnAt=now; ch=true; if(L.picks.length>=n*LG_ROUNDS){ for(const tt of L.teams) tt.line=lgAutoLine(tt.roster); L.state='season'; lgSchedule(L,now+600000); } } }
  if(L.state==='season'||L.state==='playoffs'){ for(const g of L.games) if(!g.done&&g.at<=now){ lgSim(L,g); ch=true; }
    if(L.state==='season'&&L.games.every(g=>g.done)){ const T=lgTable(L), top=T.slice(0,Math.min(4,T.length)).map(x=>x.i), last=Math.max(...L.games.map(g=>g.at));
      if(top.length>=4){ L.games.push({r:L.reg,a:top[0],b:top[3],at:last+LG_GAP,po:'Semifinal'},{r:L.reg,a:top[1],b:top[2],at:last+LG_GAP,po:'Semifinal'}); L.state='playoffs'; }
      else { L.games.push({r:L.reg,a:top[0],b:top[1],at:last+LG_GAP,po:'Championship'}); L.state='playoffs'; } ch=true; }
    if(L.state==='playoffs'){ const po=L.games.filter(g=>g.po); if(po.every(g=>g.done)){ const fin=po.find(g=>g.po==='Championship');
        if(fin){ L.champ=fin.sa>fin.sb?fin.a:fin.b; L.state='done'; ch=true; } else { const w=po.map(g=>g.sa>g.sb?g.a:g.b); L.games.push({r:L.reg+1,a:w[0],b:w[1],at:Math.max(...po.map(g=>g.at))+LG_GAP,po:'Championship'}); ch=true; } } } }
  return ch; }

function lgSwap(L,T){ const A=L.teams[T.from], B=L.teams[T.to]; A.roster=A.roster.filter(i=>!T.give.includes(i)).concat(T.get); B.roster=B.roster.filter(i=>!T.get.includes(i)).concat(T.give); for(const t of [A,B]) if(!t.line.every(i=>t.roster.includes(i))) t.line=lgAutoLine(t.roster); }
/* Rival Esports: daily cups in the 2-player online games. Brackets fill in by themselves; players report results. */
const ES_GAMES=[['cards','🃏','Rival Cards'],['chess','♟️','Chess'],['pool','🎱','Pool'],['darts','🎯','Darts'],['curling','🥌','Curling'],['football','🏈','Football'],['armwrestling','💪','Arm Wrestling'],['axe','🪓','Axe Throwing'],['protag','🏃','Pro Tag']];
const ES_TIMES=[[16,0],[19,30]], ES_MAX=16, ES_REPORT=15*60000, ES_NOSHOW=40*60000;
function esET(now,h,m,dayOff){ /* a clock time in New York on a given day, as a timestamp */ const d=new Date(now+dayOff*864e5); const ymd=d.toLocaleDateString('en-CA',{timeZone:'America/New_York'});
  const guess=Date.parse(ymd+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00Z'); const off=new Date(guess).toLocaleString('en-US',{timeZone:'America/New_York',hour:'numeric',hour12:false}); const diff=(+off%24)-h; return guess-(diff>12?diff-24:diff<-12?diff+24:diff)*3600000; }
const esRoom=()=>'E'+Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');
function esRank(p){ return p>=1000?['Legend','👑']:p>=700?['Diamond','💎']:p>=450?['Platinum','🔷']:p>=250?['Gold','🥇']:p>=100?['Silver','🥈']:['Bronze','🥉']; }

export default {
  /* nightly chat wipe at 10 p.m. Toronto time. Cron runs at 02:00 and 03:00 UTC, and only the one that lands on 22:00 local (EST or EDT) clears */
  async scheduled(ev, env, ctx){
    const hr=+new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',hour:'numeric',hourCycle:'h23'}).format(new Date(ev.scheduledTime||Date.now()));
    if(hr!==22) return;
    const chat=env.CHAT.get(env.CHAT.idFromName('SITE'));
    ctx.waitUntil(chat.fetch(new Request('https://do/admin',{method:'POST',headers:{'content-type':'application/json','x-admin-role':'full'},body:JSON.stringify({op:'clear'})})));
  },
  async fetch(req, env){
    /* requests that came through the site's backup route (rink-rivals.pages.dev/rr): trust the player's real IP and network it passes on */
    let RCF=null; if(env.RELAY_KEY&&req.headers.get('x-rr-relay')===env.RELAY_KEY){ const h=new Headers(req.headers), ip=h.get('x-rr-r-ip'); if(ip) h.set('cf-connecting-ip',ip); RCF={asn:+(h.get('x-rr-r-asn')||0),asOrganization:h.get('x-rr-r-aso')||'',country:h.get('x-rr-r-cc')||''}; for(const k of ['x-rr-relay','x-rr-r-ip','x-rr-r-asn','x-rr-r-aso','x-rr-r-cc']) h.delete(k); req=new Request(req,{headers:h}); }
    const url=new URL(req.url);
    const m=url.pathname.match(/^\/room\/([A-Z0-9]{4,8})$/);
    if(m){
      if(req.headers.get('Upgrade')!=='websocket') return new Response('Expected a WebSocket',{status:426});
      const id=env.ROOMS.idFromName(m[1]);
      return env.ROOMS.get(id).fetch(req);
    }
    if(url.pathname==='/espn/day'||url.pathname==='/espn/replay'){ /* Watch real NBA / NFL games in Arcade Rivals: ESPN's free public scoreboard and play-by-play, trimmed */
      const P=url.pathname, q=url.searchParams, LG={nba:'basketball/nba',nfl:'football/nfl'}[q.get('lg')]; if(!LG) return J({err:'bad'},400);
      let key, src, ttl=8;
      if(P==='/espn/day'){ const d=/^\d{8}$/.test(q.get('d')||'')?q.get('d'):''; key=q.get('lg')+'/day/'+d; src='https://site.api.espn.com/apis/site/v2/sports/'+LG+'/scoreboard'+(d?'?dates='+d:''); ttl=30; }
      else { const id=String(q.get('id')||'').replace(/\D/g,'').slice(0,14); if(id.length<6) return J({err:'bad'},400); key=q.get('lg')+'/rp/'+id; src='https://site.api.espn.com/apis/site/v2/sports/'+LG+'/summary?event='+id; }
      const c=caches.default, ck=new Request('https://espn.cache/w1/'+key); let r=await c.match(ck);
      if(!r){ const up=await fetch(src,{headers:{'user-agent':'ArcadeRivals/1.0'}}).catch(()=>null); if(!up||!up.ok) return J({err:'espn'},502); const d=await up.json(); let out;
        const side=(comp)=>{ const s={}; for(const x of (comp&&comp.competitors)||[]) s[x.team.id]=x.homeAway==='away'?0:1; return s; };
        if(P==='/espn/day') out={games:(d.events||[]).map(e=>{ const cp=(e.competitions||[])[0]||{}, A=(cp.competitors||[]).find(x=>x.homeAway==='away')||{team:{}}, H=(cp.competitors||[]).find(x=>x.homeAway==='home')||{team:{}};
          return {id:e.id,state:((e.status||{}).type||{}).state,det:((e.status||{}).type||{}).shortDetail,start:e.date,away:{ab:A.team.abbreviation,score:A.score},home:{ab:H.team.abbreviation,score:H.score}}; })};
        else { const cp=((d.header||{}).competitions||[])[0]||{}, S=side(cp), A=(cp.competitors||[]).find(x=>x.homeAway==='away')||{team:{}}, H=(cp.competitors||[]).find(x=>x.homeAway==='home')||{team:{}};
          const sec=v=>{ v=String(v||'0'); if(v.includes(':')){ const m=v.split(':'); return (+m[0]||0)*60+(+m[1]||0); } return +v||0; };
          const ros=[]; for(const tb of ((d.boxscore||{}).players||[])){ const s=S[tb.team.id]; const seen=new Set(); for(const st of tb.statistics||[]) for(const a of st.athletes||[]){ const at=a.athlete||{}; if(seen.has(at.id)) continue; seen.add(at.id); ros.push([at.id,s,+at.jersey||0,(at.position||{}).abbreviation||'',at.displayName||'',a.starter?1:0]); } }
          const cat=p=>{ const t=(p.type||{}).text||''; if(/^Substitution/.test(t)) return 'sub'; if(/Free Throw/.test(t)) return 'ft'; if(/Rebound/.test(t)) return 'reb'; if(/Turnover/.test(t)) return 'to'; if(/Foul/.test(t)) return 'foul'; if(/End Period/.test(t)) return 'endp'; if(/End Game/.test(t)) return 'endg'; if(/Jump ?ball/i.test(t)) return 'jump'; if(/Timeout/.test(t)) return 'tmo'; if(p.shootingPlay) return 'shot'; return ''; };
          let plays;
          if(q.get('lg')==='nba') plays=(d.plays||[]).map(p=>{ const k=cat(p); if(!k) return null; const co=p.coordinate||{}, pa=p.participants||[], ok=co.x>=0&&co.x<=50&&co.y>=0&&co.y<=94;
            return {k,ty:(p.type||{}).text,p:(p.period||{}).number,c:sec((p.clock||{}).displayValue),tm:p.team&&S[p.team.id]!=null?S[p.team.id]:null,pl:pa[0]&&pa[0].athlete.id,p2:pa[1]&&pa[1].athlete.id,p3:pa[2]&&pa[2].athlete.id,x:ok?co.x:null,y:ok?co.y:null,mk:p.scoringPlay?1:0,pv:p.scoreValue||0,pa:p.pointsAttempted||0,a:p.awayScore,h:p.homeScore,tx:p.text||''}; }).filter(Boolean);
          else { plays=[]; const dr=((d.drives||{}).previous||[]).concat((d.drives||{}).current?[d.drives.current]:[]); const seen=new Set();
            const nk=t=>{ if(/Kickoff/.test(t)) return 'ko'; if(/Punt/.test(t)) return 'punt'; if(/Field Goal/.test(t)) return 'fg'; if(/Interception/.test(t)) return 'int'; if(/Sack/.test(t)) return 'sack'; if(/Incompletion/.test(t)) return 'inc'; if(/Pass|Reception/.test(t)) return 'pass'; if(/Rush/.test(t)) return 'run'; if(/Fumble/.test(t)) return 'run'; if(/Penalty/.test(t)) return 'pen'; if(/Timeout|warning/i.test(t)) return 'tmo'; if(/End of Game/.test(t)) return 'endg'; if(/End (Period|of Half)/.test(t)) return 'endp'; if(/Extra Point|Two-Point|Conversion/i.test(t)) return 'pat'; return ''; };
            for(const D of dr) for(const p of D.plays||[]){ if(seen.has(p.id)) continue; seen.add(p.id); const ty=(p.type||{}).text||'', k=nk(ty); if(!k) continue; const st=p.start||{}, en=p.end||{};
              plays.push({k,ty,p:(p.period||{}).number,c:sec((p.clock||{}).displayValue),tm:st.team&&S[st.team.id]!=null?S[st.team.id]:(D.team&&S[D.team.id]!=null?S[D.team.id]:null),los:st.yardsToEndzone!=null?100-st.yardsToEndzone:null,dn:st.down||1,dist:st.distance||10,g:p.statYardage||0,elos:en.yardsToEndzone!=null?100-en.yardsToEndzone:null,etm:en.team&&S[en.team.id]!=null?S[en.team.id]:null,sc:p.scoringPlay?1:0,td:/Touchdown/.test(ty)||/TOUCHDOWN/.test(p.text||'')?1:0,a:p.awayScore,h:p.homeScore,tx:p.text||''}); } }
          out={id:q.get('id'),lg:q.get('lg'),state:((cp.status||{}).type||{}).state,away:{ab:A.team.abbreviation,score:+A.score||0,name:A.team.displayName},home:{ab:H.team.abbreviation,score:+H.score||0,name:H.team.displayName},ros,plays};
          if(out.state==='post') ttl=86400; }
        r=new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'max-age='+ttl}}); await c.put(ck,r.clone()); }
      const h=new Headers(r.headers); for(const k in CORS) h.set(k,CORS[k]); return new Response(r.body,{headers:h}); }
    if(url.pathname==='/mlb/day'||url.pathname==='/mlb/replay'){ /* Watch real MLB games in Arcade Rivals baseball: MLB's free public schedule and pitch-by-pitch feed, trimmed */
      const P=url.pathname, q=url.searchParams, UA={headers:{'user-agent':'ArcadeRivals/1.0'}};
      let key, src, ttl=8;
      if(P==='/mlb/day'){ const d=/^\d{4}-\d{2}-\d{2}$/.test(q.get('d')||'')?q.get('d'):new Date(Date.now()-7*3600e3).toISOString().slice(0,10); key='day/'+d; src='https://statsapi.mlb.com/api/v1/schedule?sportId=1&hydrate=team&date='+d; ttl=30; }
      else { const id=String(q.get('id')||'').replace(/\D/g,'').slice(0,9); if(id.length<5) return J({err:'bad'},400); key='rp/'+id; src='https://statsapi.mlb.com/api/v1.1/game/'+id+'/feed/live'; }
      const c=caches.default, ck=new Request('https://mlb.cache/w1/'+key); let r=await c.match(ck);
      if(!r){ const up=await fetch(src,UA).catch(()=>null); if(!up||!up.ok) return J({err:'mlb'},502); const d=await up.json(); let out;
        const st=s=>{ s=(s||{}).abstractGameState; return s==='Live'?'in':s==='Final'?'post':'pre'; };
        if(P==='/mlb/day'){ const gs=[]; for(const dt of d.dates||[]) for(const g of dt.games||[]){ const A=g.teams.away, H=g.teams.home; gs.push({id:g.gamePk,state:st(g.status),det:(g.status||{}).detailedState,start:g.gameDate,away:{ab:(A.team||{}).abbreviation,score:A.score},home:{ab:(H.team||{}).abbreviation,score:H.score}}); }
          out={date:q.get('d')||'',games:gs}; }
        else { const gd=d.gameData||{}, ld=d.liveData||{}, bx=(ld.boxscore||{}).teams||{}, T=gd.teams||{};
          const ros=[], lu=[[],[]], sp=[0,0];
          ['away','home'].forEach((k,s)=>{ const t=bx[k]||{}; for(const pid in t.players||{}){ const p=t.players[pid]; ros.push([p.person.id,s,+p.jerseyNumber||0,(p.position||{}).abbreviation||'',p.person.fullName||'']); } lu[s]=(t.battingOrder||[]).slice(0,9); sp[s]=(t.pitchers||[])[0]||0; });
          const B={'1B':0,'2B':1,'3B':2}, TY={FF:0,FA:0,FT:4,SI:4,CU:1,KC:1,CS:1,SV:3,EP:1,KN:2,CH:2,SC:2,FO:5,FS:5,SL:3,ST:3,FC:6};
          const r2=v=>v==null?null:Math.round(v*100)/100;
          let prevOn=[0,0,0], prevKey='';
          const pas=((ld.plays||{}).allPlays||[]).map(p=>{ const ab=p.about||{}, m=p.matchup||{}, ev=p.playEvents||[], res=p.result||{}, k=ab.inning+(ab.isTopInning?'t':'b');
            const pre=k===prevKey?prevOn.slice():[0,0,0]; let fin=-1; for(let i=ev.length-1;i>=0;i--) if(ev[i].isPitch){ fin=ev[i].index; break; }
            const runs=(p.runners||[]).slice().sort((a,b)=>(a.details.playIndex||0)-(b.details.playIndex||0));
            if(k!==prevKey) for(const x of runs){ const ob=x.movement.originBase; if(ob&&B[ob]!=null&&x.details.runner.id!==m.batter.id&&!pre.includes(x.details.runner.id)) pre[B[ob]]=x.details.runner.id; }
            for(const x of runs){ if((x.details.playIndex??99)>=fin&&fin>=0) continue; const mv=x.movement, id=x.details.runner.id; if(mv.start&&B[mv.start]!=null&&pre[B[mv.start]]===id) pre[B[mv.start]]=0; if(!mv.isOut&&mv.end&&B[mv.end]!=null) pre[B[mv.end]]=id; }
            const on=[m.postOnFirst,m.postOnSecond,m.postOnThird].map(x=>x?x.id:0);
            const ps=[], acts=[]; let hit=null;
            for(const e of ev){ const dt=e.details||{};
              if(e.isPitch){ const pd=e.pitchData||{}, co=pd.coordinates||{}, cn=e.count||{};
                ps.push([(dt.call||{}).code||dt.code||'',r2(co.pX),r2(co.pZ),r2(pd.strikeZoneTop),r2(pd.strikeZoneBottom),Math.round(pd.startSpeed||0),TY[(dt.type||{}).code]??0,cn.balls||0,cn.strikes||0]);
                if(e.hitData){ const h=e.hitData, hc=h.coordinates||{}; hit={ls:h.launchSpeed||null,la:h.launchAngle??null,x:hc.coordX??null,y:hc.coordY??null,tr:h.trajectory||'',d:h.totalDistance||null}; } }
              else if(dt.description&&e.type!=='pitch') acts.push([ps.length,dt.description,dt.eventType||'']); }
            if(k!==prevKey) prevKey=k; prevOn=on;
            return {i:ab.inning,h:ab.isTopInning?0:1,c:ab.isComplete?1:0,b:m.batter.id,pt:m.pitcher.id,ev:res.eventType||'',e:res.event||'',tx:res.description||'',o:(p.count||{}).outs||0,a:res.awayScore||0,hm:res.homeScore||0,pre,on,ps,hit,acts}; });
          out={id:q.get('id'),state:st(gd.status),det:(gd.status||{}).detailedState,away:{ab:(T.away||{}).abbreviation,name:(T.away||{}).name},home:{ab:(T.home||{}).abbreviation,name:(T.home||{}).name},ros,lu,sp,pas};
          if(out.state==='post') ttl=86400; }
        r=new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'max-age='+ttl}}); await c.put(ck,r.clone()); }
      const h=new Headers(r.headers); for(const k in CORS) h.set(k,CORS[k]); return new Response(r.body,{headers:h}); }
    if(url.pathname==='/nhl/day'||url.pathname==='/nhl/replay'){ /* Watch real NHL games in Arcade Rivals hockey: a day's games and one game's full public play-by-play */
      const P=url.pathname, q=url.searchParams, UA={headers:{'user-agent':'ArcadeRivals/1.0'}};
      let key, src, ttl=60;
      if(P==='/nhl/day'){ const d=/^\d{4}-\d{2}-\d{2}$/.test(q.get('d')||'')?q.get('d'):new Date(Date.now()-5*3600e3).toISOString().slice(0,10); key='day/'+d; src='https://api-web.nhle.com/v1/score/'+d; }
      else { const id=String(q.get('id')||'').replace(/\D/g,'').slice(0,12); if(id.length<10) return J({err:'bad'},400); key='rp/'+id; src='https://api-web.nhle.com/v1/gamecenter/'+id+'/play-by-play'; ttl=8; }
      const c=caches.default, ck=new Request('https://nhl.cache/w4/'+key); let r=await c.match(ck);
      if(!r){ const up=await fetch(src,UA).catch(()=>null); if(!up||!up.ok) return J({err:'nhl'},502); const d=await up.json(); let out;
        if(P==='/nhl/day'){ out={date:d.currentDate,prev:d.prevDate,next:d.nextDate,games:(d.games||[]).map(g=>({id:g.id,state:g.gameState,start:g.startTimeUTC,away:{ab:g.awayTeam.abbrev,score:g.awayTeam.score},home:{ab:g.homeTeam.abbrev,score:g.homeTeam.score},per:(g.periodDescriptor||{}).number||0}))}; }
        else { const sec=t=>{ const m=String(t||'0:0').split(':'); return (+m[0]||0)*60+(+m[1]||0); };
          const KEEP={'goal':1,'shot-on-goal':1,'missed-shot':1,'blocked-shot':1,'hit':1,'penalty':1,'faceoff':1,'giveaway':1,'takeaway':1,'period-start':1,'period-end':1,'game-end':1,'stoppage':1};
          const plays=(d.plays||[]).filter(p=>KEEP[p.typeDescKey]).map(p=>{ const x=p.details||{}, pd=p.periodDescriptor||{}; return {k:p.typeDescKey,p:pd.number,pt:pd.periodType,t:sec(p.timeInPeriod),x:x.xCoord,y:x.yCoord,tm:x.eventOwnerTeamId,ds:p.homeTeamDefendingSide,dur:x.duration,st:x.shotType||x.reason||x.descKey||'',h:x.homeScore,a:x.awayScore,pl:x.scoringPlayerId||x.shootingPlayerId||x.hittingPlayerId||x.winningPlayerId||x.committedByPlayerId||x.playerId,p2:x.assist1PlayerId||x.blockingPlayerId||x.hitteePlayerId||x.losingPlayerId||x.drawnByPlayerId,p3:x.assist2PlayerId}; });
          const ros=(d.rosterSpots||[]).map(r=>[r.playerId,r.teamId,r.sweaterNumber,r.positionCode,((r.firstName||{}).default||'')+' '+((r.lastName||{}).default||'')]);
          let sh=[]; try{ const sr=await fetch('https://api.nhle.com/stats/rest/en/shiftcharts?cayenneExp=gameId='+d.id,UA); if(sr.ok){ const sj=await sr.json(); sh=(sj.data||[]).filter(z=>z.typeCode===517&&z.startTime&&z.endTime).map(z=>[z.playerId,z.period,sec(z.startTime),sec(z.endTime)]); } }catch(e){}
          out={id:d.id,state:d.gameState,date:d.gameDate,venue:(d.venue||{}).default||'',home:{id:d.homeTeam.id,ab:d.homeTeam.abbrev,score:d.homeTeam.score},away:{id:d.awayTeam.id,ab:d.awayTeam.abbrev,score:d.awayTeam.score},plays,ros,sh};
          if(/^(OFF|FINAL)$/.test(d.gameState)) ttl=86400; }
        r=new Response(JSON.stringify(out),{headers:{'content-type':'application/json','cache-control':'max-age='+ttl}}); await c.put(ck,r.clone()); }
      const h=new Headers(r.headers); for(const k in CORS) h.set(k,CORS[k]); return new Response(r.body,{headers:h}); }
    if(url.pathname==='/nhl/game'){ /* one game's live play-by-play for the rink tracker (cached 8 s) */
      const id=String(url.searchParams.get('id')||'').replace(/\D/g,'').slice(0,12); if(id.length<8) return J({err:'bad'},400);
      const c=caches.default, key=new Request('https://nhl.cache/game/'+id); let r=await c.match(key);
      if(!r){ const up=await fetch('https://api-web.nhle.com/v1/gamecenter/'+id+'/play-by-play',{headers:{'user-agent':'ArcadeRivals/1.0'}}).catch(()=>null); if(!up||!up.ok) return J({err:'nhl'},502);
        const d=await up.json(), who={}; for(const p of d.rosterSpots||[]) who[p.playerId]=((p.firstName||{}).default||'')[0]+'. '+((p.lastName||{}).default||'')+' #'+p.sweaterNumber;
        const T=t=>({id:t.id,ab:t.abbrev,name:(t.commonName||t.name||{}).default||t.abbrev,logo:t.logo,score:t.score,sog:t.sog});
        const KEEP={'goal':1,'shot-on-goal':1,'missed-shot':1,'blocked-shot':1,'hit':1,'penalty':1,'faceoff':1,'giveaway':1,'takeaway':1,'period-start':1,'period-end':1,'stoppage':0};
        const plays=(d.plays||[]).filter(p=>KEEP[p.typeDescKey]).slice(-80).map(p=>{ const x=p.details||{}, pid=x.scoringPlayerId||x.shootingPlayerId||x.hittingPlayerId||x.committedByPlayerId||x.winningPlayerId||x.playerId;
          return {k:p.typeDescKey,p:(p.periodDescriptor||{}).number,t:p.timeInPeriod,x:x.xCoord,y:x.yCoord,tm:x.eventOwnerTeamId,who:pid?who[pid]||'':'',st:x.shotType||x.descKey||'',a1:x.assist1PlayerId?who[x.assist1PlayerId]||'':'',h:x.homeScore,a:x.awayScore}; });
        r=new Response(JSON.stringify({id:d.id,state:d.gameState,venue:(d.venue||{}).default||'',period:(d.periodDescriptor||{}).number||0,ptype:(d.periodDescriptor||{}).periodType||'',clock:(d.clock||{}).timeRemaining||'',inter:!!(d.clock||{}).inIntermission,away:T(d.awayTeam),home:T(d.homeTeam),tv:(d.tvBroadcasts||[]).map(b=>b.network).slice(0,6),plays}),{headers:{'content-type':'application/json','cache-control':'max-age=8'}}); await c.put(key,r.clone()); }
      const h=new Headers(r.headers); for(const k in CORS) h.set(k,CORS[k]); return new Response(r.body,{headers:h}); }
    if(url.pathname==='/nfl/bucs'){ /* Buc Den: the Bucs' live schedule and scores plus every team's record, from ESPN's public feed (cached 10 min) */
      const c=caches.default, key=new Request('https://nfl.cache/bucs-v1'); let r=url.searchParams.get('fresh')?null:await c.match(key);
      if(!r){ const H={headers:{'user-agent':'ArcadeRivals/1.0'}};
        const [su,st]=await Promise.all([fetch('https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/tb/schedule',H).catch(()=>null),fetch('https://site.api.espn.com/apis/v2/sports/football/nfl/standings',H).catch(()=>null)]);
        if(!su||!su.ok||!st||!st.ok) return J({err:'nfl'},502);
        const sd=await su.json(), sn=await st.json(), ET='America/New_York';
        const short=t=>{ const loc=t.location||'', nm=t.name||t.shortDisplayName||t.nickname||String(t.displayName||'').split(' ').pop(); if(loc==='Los Angeles') return 'L.A. '+nm; if(loc==='New York') return 'N.Y. '+nm; return loc||t.displayName; };
        const byWeek={};
        for(const e of sd.events||[]){ const comp=(e.competitions||[])[0]; if(!comp) continue; const me=comp.competitors.find(x=>x.team&&x.team.abbreviation==='TB'), op=comp.competitors.find(x=>x!==me); if(!me||!op) continue;
          const st2=(comp.status||{}).type||{}, done=st2.completed===true||st2.name==='STATUS_FINAL', sc=x=>{ const v=x.score; const n=v==null?null:+((typeof v==='object')?(v.value!=null?v.value:v.displayValue):v); return isFinite(n)?n:null; };
          const d=new Date(e.date), tbd=!!e.timeValid===false&&e.timeValid!==undefined;
          const day=d.toLocaleDateString('en-US',{timeZone:ET,month:'short',day:'numeric'}), time=tbd?'TBD':d.toLocaleTimeString('en-US',{timeZone:ET,hour:'numeric',minute:'2-digit'});
          const tv=((comp.broadcasts||[])[0]||{}).media; const net=tv&&tv.shortName?tv.shortName.replace('Prime Video','Amazon').replace('Fox','FOX'):'TBD';
          const ot=/OT/.test(st2.detail||st2.shortDetail||'')?' (OT)':'';
          const live=!done&&st2.state==='in';
          byWeek[(e.week||{}).number]=[(e.week||{}).number,day,me.homeAway==='home'?'vs':'at',short(op.team)+ot,done||live?sc(me):null,done||live?sc(op):null,time,net,e.date,live?(st2.shortDetail||'Live'):''];
        }
        const weeks=Object.keys(byWeek).map(Number).filter(Boolean), last=Math.max(18,...weeks), sch=[];
        for(let w=1;w<=last;w++) sch.push(byWeek[w]||[w,'','','Bye']);
        const lg={}; for(const conf of sn.children||[]) for(const en of (conf.standings||{}).entries||[]){ const S={}; for(const x of en.stats||[]) S[x.name]=x; const v=k=>+((S[k]||{}).value||0);
          lg[en.team.displayName]=[v('wins'),v('losses'),v('ties'),v('pointsFor'),v('pointsAgainst'),(S.divisionRecord||{}).displayValue||'-']; }
        const rec=((sd.team||{}).recordSummary)||'';
        r=new Response(JSON.stringify({updated:Date.now(),season:(sd.season||{}).year,record:rec,sch,lg}),{headers:{'content-type':'application/json','cache-control':'max-age=300'}});
        await c.put(key,r.clone()); }
      const h=new Headers(r.headers); for(const k in CORS) h.set(k,CORS[k]); return new Response(r.body,{headers:h}); }
    if(url.pathname==='/nhl'){ /* live NHL scoreboard, passed through from the NHL's public score feed (cached 30 s) */
      const c=caches.default, key=new Request('https://nhl.cache/score-now'); let r=await c.match(key);
      if(!r){ const up=await fetch('https://api-web.nhle.com/v1/score/now',{headers:{'user-agent':'ArcadeRivals/1.0'}}).catch(()=>null); if(!up||!up.ok) return J({err:'nhl'},502);
        const d=await up.json(); const T=t=>({ab:t.abbrev,name:(t.name||{}).default||t.abbrev,logo:t.logo,score:t.score,sog:t.sog});
        const games=(d.games||[]).map(g=>({id:g.id,state:g.gameState,start:g.startTimeUTC,period:(g.periodDescriptor||{}).number||g.period||0,ptype:(g.periodDescriptor||{}).periodType||'',clock:(g.clock||{}).timeRemaining||'',inter:!!(g.clock||{}).inIntermission,away:T(g.awayTeam),home:T(g.homeTeam),
          goals:(g.goals||[]).slice(-6).map(x=>({p:(x.periodDescriptor||{}).number||x.period,t:x.timeInPeriod,who:(x.name||{}).default||'',team:(x.teamAbbrev&&x.teamAbbrev.default)||x.teamAbbrev||''}))}));
        /* is the NHL's YouTube channel streaming live right now? */
        let yt=null; try{ const lh=await (await fetch('https://www.youtube.com/@NHL/live',{headers:{'user-agent':'Mozilla/5.0','accept-language':'en-US'}})).text(); const vid=(lh.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})"/)||[])[1];
          if(vid&&/"isLiveNow":true|"isLive":true/.test(lh)){ const tt=(lh.match(/<meta name="title" content="([^"]{0,140})"/)||[])[1]||'NHL live'; yt={id:vid,title:tt.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"')}; } }catch(e){}
        r=new Response(JSON.stringify({date:d.currentDate,games,yt}),{headers:{'content-type':'application/json','cache-control':'max-age=30'}}); await c.put(key,r.clone()); }
      const h=new Headers(r.headers); for(const k in CORS) h.set(k,CORS[k]); return new Response(r.body,{headers:h}); }
    if(url.pathname==='/gd/sum'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); const d=await gdSum(url.searchParams.get('l')||'',url.searchParams.get('id')||''); if(!d) return J({err:'espn'},502); return new Response(JSON.stringify(d),{headers:{...CORS,'content-type':'application/json','cache-control':'public, max-age=8'}}); }
    if(url.pathname==='/sc/board'||url.pathname==='/sc/stand'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); const lg=url.searchParams.get('l')||'nba';
      const d=url.pathname==='/sc/board'?await scBoard(lg,url.searchParams.get('d')||''):await scStand(lg); if(!d) return J({err:'espn'},502);
      return new Response(JSON.stringify(d),{headers:{...CORS,'content-type':'application/json','cache-control':'public, max-age=15'}}); }
    if(url.pathname==='/netnew'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return netNew(); }
    if(url.pathname==='/live'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return liveNow(env,false,0); }
    if(url.pathname==='/radio'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return radioList(url); }
    if(url.pathname==='/live/hl'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return highlights(env); }
    if(url.pathname==='/yts'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return ytSearch(url,env); }
    if(url.pathname==='/ws'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return webSearch(url); }
    if(url.pathname==='/itch'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return itchList(url); }
    if(url.pathname==='/itchplay'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return itchPlay(url); }
    if(url.pathname==='/fc'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return frameCheck(url); }
    if(url.pathname==='/ai'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); if(req.method!=='POST') return J({err:'method'},405); return rrAI(req,env,RCF); }
    if(url.pathname==='/acct'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return env.ACCT.get(env.ACCT.idFromName('ACCT')).fetch(req); }
    if(url.pathname==='/site'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return env.SITE.get(env.SITE.idFromName('SITE')).fetch(req); }
    if(url.pathname==='/tourney'||url.pathname==='/streak'||url.pathname==='/promo'||url.pathname==='/rulesok'||url.pathname==='/play'||url.pathname==='/popular'||url.pathname==='/daily'||url.pathname==='/like'||url.pathname==='/review'||url.pathname==='/vote'||url.pathname==='/namecheck'||url.pathname.startsWith('/feed/')||url.pathname.startsWith('/net/')||url.pathname==='/glitch'||url.pathname==='/ownread'||url.pathname==='/sc/pick'||url.pathname==='/sc/my'||url.pathname==='/sc/lb'||url.pathname==='/gd/vote'||url.pathname.startsWith('/mkt/')||url.pathname.startsWith('/lg/')||url.pathname.startsWith('/es/')||url.pathname.startsWith('/st/')||url.pathname.startsWith('/cd/')||url.pathname.startsWith('/ap/')||url.pathname.startsWith('/pk/')||url.pathname.startsWith('/md/')||url.pathname.startsWith('/bet/')||url.pathname.startsWith('/gs/')||url.pathname.startsWith('/cg/')||url.pathname.startsWith('/rs/')||url.pathname.startsWith('/cr/')||url.pathname.startsWith('/ln/')||url.pathname.startsWith('/cl/')||url.pathname.startsWith('/ptw/')||url.pathname.startsWith('/tp/')||url.pathname.startsWith('/sh/')||url.pathname.startsWith('/ct/')||url.pathname.startsWith('/tr/')||url.pathname.startsWith('/au/')||url.pathname.startsWith('/ft/')||url.pathname.startsWith('/rw/')){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); const cf=RCF||req.cf||{}, h=new Headers(req.headers); h.set('x-rr-asn',String(cf.asn||'')); h.set('x-rr-aso',String(cf.asOrganization||'').slice(0,80)); h.set('x-rr-cc',String(cf.country||'')); return env.SITE.get(env.SITE.idFromName('SITE')).fetch(new Request(req,{headers:h})); }
    const lb=url.pathname.match(/^\/lb\/([a-z0-9]{2,16})$/);
    if(lb){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); return env.BOARDS.get(env.BOARDS.idFromName(lb[1])).fetch(req); }
    const pm=url.pathname.match(/^\/party\/([A-Z0-9]{4,8})$/);
    if(pm){ if(req.headers.get('Upgrade')!=='websocket') return new Response('Expected a WebSocket',{status:426}); return env.PARTY.get(env.PARTY.idFromName(pm[1])).fetch(req); }
    if(url.pathname==='/chat'){
      if(req.headers.get('Upgrade')!=='websocket') return new Response('Expected a WebSocket',{status:426});
      return env.CHAT.get(env.CHAT.idFromName('SITE')).fetch(req);
    }
    /* site owner tools: clean leaderboards and chat. Needs the ADMIN_KEY secret. */
    const ad=url.pathname.match(/^\/admin\/(lb|chat|site|sec|who|acct)(?:\/([a-z0-9]{2,16}))?$/);
    /* admin sign-in: the password is only ever checked here, on the server (it's a Cloudflare secret, never in the page).
       Wrong guesses are rate-limited per IP; a right one is swapped for a random session token that expires. */
    if(url.pathname==='/admin/login'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS}); if(req.method!=='POST') return J({err:'method'},405);
      const ip=req.headers.get('cf-connecting-ip')||'?', chat=env.CHAT.get(env.CHAT.idFromName('SITE')), call=o=>chat.fetch(new Request('https://do/sec',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)})).then(r=>r.json());
      const gate=await call({op:'check',ip}); if(gate.blocked) return J({err:'locked',wait:gate.wait},429);
      let pw='', code=''; try{ const b=await req.json(); pw=String(b.pw||''); code=String(b.code||'').replace(/\D/g,''); }catch(e){} await new Promise(r=>setTimeout(r,350));   /* slow every guess down */
      const cfg=await call({op:'authcfg'}), ua=(req.headers.get('user-agent')||'').slice(0,300);
      const ok=cfg.pwh?(await pbkdf(pw,cfg.pwh.salt))===cfg.pwh.hash:((env.ADMIN_KEY&&await sameSecret(pw,env.ADMIN_KEY))||(env.SITE_ADMIN_KEY&&await sameSecret(pw,env.SITE_ADMIN_KEY)));
      if(!ok){ const f=await call({op:'fail',ip,why:'wrong password',ua}); return J({err:'wrong',left:f.left},403); }
      if(cfg.totp){ if(!code) return J({err:'code'},401); const v=await call({op:'totpCheck',code}); if(!v.ok){ const f=await call({op:'fail',ip,why:'wrong 2-step code',ua}); return J({err:'badcode',left:f.left},403); } }
      await call({op:'ok',ip,ua}); const t=await call({op:'newtok',role:'full',ua,ip}); return J({token:t.token,exp:t.exp}); }
    if(ad){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS});
      let role=null; const chat=env.CHAT.get(env.CHAT.idFromName('SITE')), call=o=>chat.fetch(new Request('https://do/sec',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)})).then(r=>r.json());
      const tok=req.headers.get('x-admin-token'), pid=req.headers.get('x-admin-pid');
      const ua=(req.headers.get('user-agent')||'').slice(0,300), ip=req.headers.get('cf-connecting-ip')||'?';
      if(tok){ try{ const d=await call({op:'tok',token:tok,ua}); if(d&&d.role) role=d.role; }catch(e){} }
      else if(pid){ try{ const ar=await chat.fetch(new Request('https://do/authpid',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'authpid',pid})})); const d=await ar.json(); if(d&&d.lvl) role=d.lvl; }catch(e){} }
      if(!role) return J({err:'forbidden'},403);
      if(ad[1]==='who') return J({role,how:tok?'password':'device'});   /* lets the /hq gate check that this device or sign-in is the owner's */
      if((role==='arcade'||role==='news')&&ad[1]!=='site'&&ad[1]!=='chat') return J({err:'forbidden'},403);
      if(role==='helper'){ let op=''; try{ op=String(JSON.parse(await req.clone().text()||'{}').op||''); }catch(e){} if(!((ad[1]==='chat'&&/^(who|recent|muted|mute|smute|unmute|msgs|msearch|reports)$/.test(op))||(ad[1]==='site'&&op==='get'))) return J({err:'forbidden'},403); }
      const body=await req.text(); const u=new URL(req.url); u.pathname='/admin';
      /* the security centre needs a real password sign-in (not just an approved device), and a password change re-checks the old one */
      if(ad[1]==='sec'){ if(!tok||role!=='full') return J({err:'needpw'},403); let bj={}; try{ bj=JSON.parse(body||'{}'); }catch(e){}
        if(bj.op==='setPw'){ const cfg=await call({op:'authcfg'}), old=String(bj.oldPw||''); const ok=cfg.pwh?(await pbkdf(old,cfg.pwh.salt))===cfg.pwh.hash:((env.ADMIN_KEY&&await sameSecret(old,env.ADMIN_KEY))||(env.SITE_ADMIN_KEY&&await sameSecret(old,env.SITE_ADMIN_KEY))); if(!ok){ await call({op:'fail',ip,why:'wrong old password (change)',ua}); return J({err:'oldpw'},403); } } }
      const h=new Headers(); h.set('content-type','application/json'); h.set('x-admin-role',role); if(tok) h.set('x-admin-th',await sha(tok));
      /* every change is written to the activity log (reads are not) */
      try{ const bj=JSON.parse(body||'{}'), op=String(bj.op||''); if(op&&!/^(get|players|who|recent|list|daily|stats|tags|bans|muted|grants|sbans|msgs|secStatus|auditLog|loginLog|sessions|lockstatus|player|liveStats|notes|polls|pinfo|export|reports|gameStats|econ|warns|warnsAll)$/.test(op)){ const d2={...bj}; for(const k of ['pw','oldPw','newPw','code','token']) delete d2[k]; await call({op:'audit',role:tok?role+' (password)':role+' (device)',ip,what:ad[1]+'/'+op,detail:JSON.stringify(d2).slice(0,300)}); } }catch(e){}
      const r2=new Request(u,{method:'POST',headers:h,body});
      if(ad[1]==='acct'){ if(role!=='full') return J({err:'forbidden'},403); return env.ACCT.get(env.ACCT.idFromName('ACCT')).fetch(new Request('https://do/admin',{method:'POST',headers:h,body})); }
      if(ad[1]==='lb'&&ad[2]) return env.BOARDS.get(env.BOARDS.idFromName(ad[2])).fetch(r2);
      if(ad[1]==='chat'||ad[1]==='sec') return env.CHAT.get(env.CHAT.idFromName('SITE')).fetch(r2);
      if(ad[1]==='site'){ const res=await env.SITE.get(env.SITE.idFromName('SITE')).fetch(r2); try{ const bj=JSON.parse(body||'{}'); if(/^(reserve|unreserve|reservePid)$/.test(bj.op)){ const d=await res.clone().json(); if(d&&d.reserved){ const h2=new Headers(); h2.set('content-type','application/json'); h2.set('x-admin-role','full'); await chat.fetch(new Request('https://do/admin',{method:'POST',headers:h2,body:JSON.stringify({op:'reservedSet',list:d.reserved})})); } } }catch(e){} return res; }
      return J({err:'bad'},400); }
    if(url.pathname==='/lobby'){
      if(req.headers.get('Upgrade')!=='websocket') return new Response('Expected a WebSocket',{status:426});
      return env.LOBBY.get(env.LOBBY.idFromName('SITE')).fetch(req);
    }
    return new Response('Arcade Rivals rooms',{headers:{'content-type':'text/plain'}});
  }
};
export class Room {
  constructor(ctx){ this.ctx=ctx; }
  peers(){ return this.ctx.getWebSockets().map(ws=>ws.deserializeAttachment()).filter(Boolean); }
  send(ws,obj){ try{ ws.send(JSON.stringify(obj)); }catch(e){} }
  broadcast(obj,except){ for(const ws of this.ctx.getWebSockets()){ if(ws!==except&&ws.deserializeAttachment()) this.send(ws,obj); } }
  async fetch(req){
    const socks=this.ctx.getWebSockets();
    const pair=new WebSocketPair(); const [client,server]=Object.values(pair);
    this.ctx.acceptWebSocket(server);
    if(socks.length>=MAX){ this.send(server,{t:'full'}); server.close(1000,'Room full'); return new Response(null,{status:101,webSocket:client}); }
    return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(ws,raw){
    let msg; try{ msg=JSON.parse(raw); }catch(e){ return; }
    if(typeof raw==='string'&&raw.length>16000) return;
    const me=ws.deserializeAttachment();
    if(msg.t==='hello'&&!me){
      const used=new Set(this.peers().map(p=>p.seat)); let seat=0; while(used.has(seat)) seat++;
      const info={id:crypto.randomUUID().slice(0,8),seat,name:String(msg.name||'Player').slice(0,24),game:String(msg.game||'').slice(0,16),extra:msg.extra||null};
      ws.serializeAttachment(info);
      this.send(ws,{t:'welcome',...info,peers:this.peers().filter(p=>p.id!==info.id)});
      this.broadcast({t:'join',...info},ws);
      return;
    }
    if(!me) return;
    msg.from=me.id; msg.seat=me.seat;
    if(msg.to){ for(const s of this.ctx.getWebSockets()){ const a=s.deserializeAttachment(); if(a&&a.id===msg.to) this.send(s,msg); } }
    else this.broadcast(msg,ws);
  }
  async webSocketClose(ws){ const me=ws.deserializeAttachment(); if(me) this.broadcast({t:'leave',id:me.id,seat:me.seat},ws); try{ ws.close(); }catch(e){} }
  async webSocketError(ws){ return this.webSocketClose(ws); }
}

/* The site lobby: every open game page says which game it is on, so anyone can see who else is around and get matched
   with them. Quick Match pairs players looking for the same game and hands them a fresh room code. */
const QCODE=()=>{ const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s='Q'; for(let i=0;i<5;i++) s+=A[Math.floor(Math.random()*A.length)]; return s; };
export class Lobby {
  constructor(ctx){ this.ctx=ctx; }
  all(){ return this.ctx.getWebSockets().map(ws=>[ws,ws.deserializeAttachment()]).filter(([,a])=>a); }
  send(ws,obj){ try{ ws.send(JSON.stringify(obj)); }catch(e){} }
  counts(){ const games={}, seeking={}; for(const [,a] of this.all()){ games[a.game]=(games[a.game]||0)+1; if(a.seek){ (seeking[a.game]=seeking[a.game]||[]).push(a.name); } } return {t:'counts',games,seeking,total:this.all().length}; }
  push(){ const c=JSON.stringify(this.counts()); for(const ws of this.ctx.getWebSockets()) try{ ws.send(c); }catch(e){} }
  async fetch(req){ const pair=new WebSocketPair(); const [client,server]=Object.values(pair); this.ctx.acceptWebSocket(server); return new Response(null,{status:101,webSocket:client}); }
  match(game){ const q=this.all().filter(([,a])=>a.game===game&&a.seek).sort((x,y)=>x[1].since-y[1].since); if(q.length<2) return;
    const max=Math.max(2,Math.min(8,...q.map(([,a])=>a.want||2))); const grp=q.slice(0,max), code=QCODE();
    for(const [ws,a] of grp){ a.seek=false; ws.serializeAttachment(a); this.send(ws,{t:'match',code,n:grp.length,names:grp.map(([,b])=>b.name)}); } }
  async webSocketMessage(ws,raw){ if(typeof raw!=='string'||raw.length>2000) return; let m; try{ m=JSON.parse(raw); }catch(e){ return; }
    const a=ws.deserializeAttachment()||{game:'home',name:'Player',seek:false,since:0};
    if(m.t==='here'){ a.game=String(m.game||'home').replace(/[^a-z0-9]/g,'').slice(0,16)||'home'; a.name=String(m.name||'Player').slice(0,20); a.seek=false; ws.serializeAttachment(a); this.push(); return; }
    if(m.t==='name'){ a.name=String(m.name||'Player').slice(0,20); ws.serializeAttachment(a); this.push(); return; }
    if(m.t==='seek'){ a.seek=true; a.since=Date.now(); a.want=Math.max(2,Math.min(8,+m.want||2)); if(m.name) a.name=String(m.name).slice(0,20); ws.serializeAttachment(a); this.match(a.game); this.push(); return; }
    if(m.t==='unseek'){ a.seek=false; ws.serializeAttachment(a); this.push(); return; }
    if(m.t==='ping'){ this.send(ws,{t:'pong'}); return; } }
  async webSocketClose(ws){ try{ ws.serializeAttachment(null); ws.close(); }catch(e){} this.push(); }
  async webSocketError(ws){ return this.webSocketClose(ws); }
}

/* Leaderboards: one Durable Object per game, a SQLite table of each player's record on each board */
/* where the admin page lives. Not linked anywhere public: the chat only shows it to people the server has granted access. */
/* bump this to make the server forget any password set from the admin page and go back to the ADMIN_KEY secret */
const PW_RESET='2026-11-20b';
/* the admin page's address changes every hour; /hq is the stable entry that forwards owner devices to the current one */
const ADMIN_URL='/hq';
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type,x-admin-token,x-admin-pid,x-pid,x-name,x-cap,x-fp','Access-Control-Expose-Headers':'content-length,content-range,accept-ranges,x-sources'};
/* SHA-256 as hex, and a comparison that takes the same time whether the guess is close or not */
async function sha(x){ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(x))); return [...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join(''); }
/* reserved names: "Aiden", "A1den", "aiden_99", "AIDEN pro"… all count as Aiden. Only the devices it's reserved for may use it. */
/* networks that are data centres, VPNs or proxy services rather than homes, schools or phone carriers */
const PROXY_ORG=/(amazon|aws|google cloud|google llc|microsoft|azure|digitalocean|linode|akamai|vultr|choopa|ovh|hetzner|contabo|oracle|alibaba|tencent|leaseweb|m247|datacamp|cdn77|packet|equinix|hostinger|hostwinds|ionos|scaleway|upcloud|kamatera|psychz|quadranet|colocrossing|buyvm|frantech|zenlayer|g-core|gcore|cogent|hurricane electric|nordvpn|surfshark|expressvpn|mullvad|proton|private internet access|cyberghost|ipvanish|windscribe|hide\.me|tunnelbear|hotspot shield|psiphon|vpn|proxy|hosting|\bservers?\b|\bcloud\b|data ?cent(er|re)|\bcolo(cation)?\b|vercel|netlify|render|fly\.io|heroku|replit|fastly)/i;
const PROXY_ASN=new Set(['13335','209242','16509','14618','15169','396982','8075','14061','63949','20473','16276','24940','51167','31898','45102','132203','60068','9009','212238','208091','174','6939','36352','53667','46844','62240','19318','30633','54825','25369','35916','40021','394380','397423','20278','64267']);
/* school web filters route whole schools through their cloud: never treat those as a proxy */
const SCHOOL_OK=/(zscaler|iboss|securly|lightspeed|goguardian|contentkeeper|netsweeper|umbrella|opendns|fortinet|palo alto|sophos|smoothwall|linewize|forcepoint|barracuda|school|district|education|k12|universit|college|academ)/i;
const isProxyNet=(asn,aso)=>!SCHOOL_OK.test(String(aso||''))&&(PROXY_ASN.has(String(asn))||PROXY_ORG.test(String(aso||'')));
/* Dec 22, owner's call: VPNs are allowed, proxies are not. A network counts as a VPN when it is a consumer VPN company,
   or one of the hosting networks that VPN companies rent their exit servers from (M247, Datacamp/CDN77). Cloud, serverless
   and other hosting networks still count as proxies, because that is where web proxies and unblocker sites run. */
const VPN_ORG=/(nordvpn|nord security|surfshark|expressvpn|express vpn|mullvad|proton|private internet access|cyberghost|ipvanish|windscribe|hide\.me|tunnelbear|hotspot shield|pango|\bvpn\b|m247|datacamp|cdn77)/i;
const VPN_ASN=new Set(['9009','60068','212238','209854','207137','136787','147049','13335','36183','54113']);   /* + Cloudflare WARP and iCloud Private Relay (Cloudflare, Akamai 36183, Fastly) */
const isVpnNet=(asn,aso)=>VPN_ASN.has(String(asn))||VPN_ORG.test(String(aso||''));
/* an unblocker or web-proxy site loads our pages from its own address, so the browser's Origin is not ours */
const OUR_ORIGIN=o=>!o||o==='null'||/^https:\/\/([a-z0-9-]+\.)?(rink-rivals|arcade-rivals)\.pages\.dev$/i.test(o)||/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(o);
const nameKey=n=>String(n||'').toLowerCase().replace(/[0@4]/g,c=>({'0':'o','@':'a','4':'a'}[c])).replace(/[1!|]/g,'i').replace(/3/g,'e').replace(/[5$]/g,'s').replace(/7/g,'t').replace(/[^a-z]/g,'');
function reservedFor(name,pid,list){ const k=nameKey(name); for(const r of list||[]){ if(r&&r.n&&k.startsWith(r.n)&&!(r.pids||[]).includes(pid)) return r; } return null; }
const devOf=u=>{ u=String(u||''); return /CrOS/.test(u)?'Chromebook':/iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows PC':/Macintosh|Mac OS/.test(u)?'Mac':/Linux/.test(u)?'Linux PC':'Unknown'; };
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc(bytes){ let bits=0, v=0, out=''; for(const b of bytes){ v=(v<<8)|b; bits+=8; while(bits>=5){ out+=B32[(v>>>(bits-5))&31]; bits-=5; } } if(bits>0) out+=B32[(v<<(5-bits))&31]; return out; }
function b32dec(str){ const s=String(str).toUpperCase().replace(/[^A-Z2-7]/g,''); let bits=0, v=0; const out=[]; for(const ch of s){ v=(v<<5)|B32.indexOf(ch); bits+=5; if(bits>=8){ out.push((v>>>(bits-8))&255); bits-=8; } } return new Uint8Array(out); }
async function totpAt(secret,step){ const key=await crypto.subtle.importKey('raw',b32dec(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']); const msg=new Uint8Array(8); let x=step; for(let i=7;i>=0;i--){ msg[i]=x&255; x=Math.floor(x/256); }
  const h=new Uint8Array(await crypto.subtle.sign('HMAC',key,msg)), o=h[19]&15, n=((h[o]&127)<<24)|(h[o+1]<<16)|(h[o+2]<<8)|h[o+3]; return String(n%1000000).padStart(6,'0'); }
async function pbkdf(pw,salt){ const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(pw)),'PBKDF2',false,['deriveBits']); const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},k,256); return [...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join(''); }
async function sameSecret(a,b){ const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(a))),crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(b)))]); return crypto.subtle.timingSafeEqual(x,y); }
const J=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{...CORS,'content-type':'application/json','cache-control':'no-store'}});
const BAD=/fuck|shit|cunt|nigg|fag|bitch|whore|slut|rape|hitler|nazi|dick|pussy|cock/i;
export class Board {
  constructor(ctx){ this.ctx=ctx; this.sql=ctx.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS s(b TEXT, pid TEXT, name TEXT, score REAL, txt TEXT, ts INTEGER, PRIMARY KEY(b,pid))'); try{ this.sql.exec('CREATE INDEX IF NOT EXISTS s_bs ON s(b,score)'); }catch(e){} this.rate=new Map(); }
  cfgI(){ if(this.cOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)'); this.sql.exec('CREATE TABLE IF NOT EXISTS cheat(pid TEXT PRIMARY KEY, ts INTEGER)'); this.cOk=1; }
  isFrozen(){ if(this.frozen===undefined){ const r=this.sql.exec("SELECT v FROM cfg WHERE k='frozen'").toArray()[0]; this.frozen=!!(r&&r.v); } return this.frozen; }
  top(b,dir,n){ return this.sql.exec(`SELECT pid,name,score,txt,ts FROM s WHERE b=? ORDER BY score ${dir==='asc'?'ASC':'DESC'}, ts ASC LIMIT ?`,b,n).toArray(); }
  async fetch(req){ const url=new URL(req.url);
    if(url.pathname==='/admin'){ let m={}; try{ m=await req.json(); }catch(e){}
      if(m.op==='list') return J({rows:this.sql.exec('SELECT b,pid,name,score,txt,ts FROM s ORDER BY b,score DESC').toArray()});
      if(m.op==='del'&&Array.isArray(m.pids)){ let n=0; for(const p of m.pids){ n+=this.sql.exec('DELETE FROM s WHERE pid=?',String(p)).rowsWritten||0; } return J({ok:true,n}); }
      if(m.op==='clearall'){ this.sql.exec('DELETE FROM s'); return J({ok:true}); }
      if(m.op==='clearb'&&m.b){ this.sql.exec('DELETE FROM s WHERE b=?',String(m.b)); return J({ok:true}); }
      if(m.op==='delrow'&&m.b&&m.pid){ this.sql.exec('DELETE FROM s WHERE b=? AND pid=?',String(m.b),String(m.pid)); return J({ok:true}); }
      /* HQ: freeze a board (no new scores), ban a cheater from every board in this game */
      if(m.op==='freeze'){ this.cfgI(); this.sql.exec('INSERT OR REPLACE INTO cfg(k,v) VALUES(?,?)','frozen',m.on?'1':''); this.frozen=!!m.on; return J({ok:true,frozen:this.frozen}); }
      if(m.op==='cheat'&&m.pid){ this.cfgI(); const pid=String(m.pid).replace(/[^a-z0-9]/gi,'').slice(0,24); this.sql.exec('INSERT OR IGNORE INTO cheat(pid,ts) VALUES(?,?)',pid,Date.now()); const n=this.sql.exec('DELETE FROM s WHERE pid=?',pid).rowsWritten||0; return J({ok:true,n}); }
      if(m.op==='uncheat'&&m.pid){ this.cfgI(); this.sql.exec('DELETE FROM cheat WHERE pid=?',String(m.pid)); return J({ok:true}); }
      if(m.op==='state'){ this.cfgI(); return J({frozen:this.isFrozen(),cheats:this.sql.exec('SELECT pid,ts FROM cheat').toArray()}); }
      return J({err:'op'},400); }
    if(req.method==='GET'){ const b=String(url.searchParams.get('b')||'').slice(0,40), dir=url.searchParams.get('dir')==='asc'?'asc':'desc', n=Math.min(50,+url.searchParams.get('n')||20), pid=String(url.searchParams.get('pid')||'').slice(0,24);
      const rows=this.top(b,dir,n); let me=null; if(pid){ const r=this.sql.exec('SELECT name,score,txt FROM s WHERE b=? AND pid=?',b,pid).toArray()[0]; if(r){ const rank=this.sql.exec(`SELECT COUNT(*) AS c FROM s WHERE b=? AND score ${dir==='asc'?'<':'>'} ?`,b,r.score).toArray()[0].c+1; me={...r,rank}; } }
      const total=this.sql.exec('SELECT COUNT(*) AS c FROM s WHERE b=?',b).toArray()[0].c;
      return J({rows:rows.map(r=>({name:r.name,score:r.score,txt:r.txt,me:r.pid===pid})),me,total}); }
    if(req.method==='POST'){ let m; try{ m=await req.json(); }catch(e){ return J({err:'bad json'},400); }
      { this.cfgI(); const cp=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24); if(this.isFrozen()) return J({ok:true,frozen:true}); if(cp&&this.sql.exec('SELECT 1 FROM cheat WHERE pid=?',cp).toArray().length) return J({ok:true,blocked:true}); }
      const b=String(m.b||'').slice(0,40), pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24), mode=['max','min','sum'].includes(m.mode)?m.mode:'max', score=+m.score;
      let name=String(m.name||'Player').replace(/[<>]/g,'').trim().slice(0,20)||'Player'; if(BAD.test(name)) name='Player';
      if(!b||pid.length<8||!isFinite(score)||Math.abs(score)>1e9) return J({err:'bad'},400);
      const now=Date.now(), rl=(this.rate.get(pid)||[]).filter(t=>now-t<60000); if(rl.length>40) return J({err:'slow down'},429); rl.push(now); this.rate.set(pid,rl);
      const old=this.sql.exec('SELECT score FROM s WHERE b=? AND pid=?',b,pid).toArray()[0];
      let nv=score, improved=true; if(old){ if(mode==='sum') nv=old.score+score; else if(mode==='max') { improved=score>old.score; nv=Math.max(old.score,score); } else { improved=score<old.score; nv=Math.min(old.score,score); } }
      const txt=String(m.txt||'').slice(0,40);
      if(improved||mode==='sum') this.sql.exec('INSERT INTO s(b,pid,name,score,txt,ts) VALUES(?,?,?,?,?,?) ON CONFLICT(b,pid) DO UPDATE SET name=excluded.name, score=excluded.score, txt=excluded.txt, ts=excluded.ts',b,pid,name,nv,mode==='sum'?String(nv):txt,now);
      else this.sql.exec('UPDATE s SET name=? WHERE b=? AND pid=?',name,b,pid);
      const dir=mode==='min'?'<':'>', rank=this.sql.exec(`SELECT COUNT(*) AS c FROM s WHERE b=? AND score ${dir} ?`,b,nv).toArray()[0].c+1;
      return J({ok:true,improved,score:nv,rank}); }
    return J({err:'method'},405); }
}

/* The site chat: one room for the whole site. Short history, gentle rate limits, filters for swearing, links and
   personal details, and community reports: three different people reporting a message hides it for everyone. */
const CHAT_BAD=[/f+[\W_]*[u\*v]+[\W_]*c+[\W_]*k+/gi,/\bsh+[i1!\*]+[\W_]*t+(?!\w*(ake|e))/gi,/\bc+[\W_]*u+[\W_]*n+[\W_]*t+/gi,/\bn+[\W_]*[i1!]+[\W_]*g+[\W_]*g+/gi,/\bf+[a@4]+g+/gi,/b+[i1!]+t+c+h+/gi,/wh+o+r+e+/gi,/\bsluts?\b/gi,/\br+[a@4]+p+e+/gi,/h+[i1]+t+l+e+r+/gi,/n+[a@4]+z+[i1]+/gi,/\bd+[i1!]+c+k+\b/gi,/p+u+s+s+y+/gi,/\bc+o+c+k+s?\b/gi,/\ba+s+s+h+o+l+e+/gi,/\bkys\b/gi,/kill\s*your\s*self/gi,/\bretard/gi,/\bporn/gi,/\bsexy?\b/gi,/\bbastard/gi];
const LINK=/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|gg|io|xyz|ly|me|tv|co|app|link|ru|info)\b|discord|snapchat|insta(gram)?|tiktok|@[a-z0-9_]{3,})/i;
/* keyboard mashing: random letters ("asdfjkl", "fjdkslajf") read as spam. Words, numbers and links are fine */
const URLRE=/(https?:\/\/\S+|www\.\S+|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|gg|io|xyz|ly|me|tv|co|app|link|ca|uk|dev|info|edu|gov)(\/\S*)?)/gi;
const ROWS=['qwertyuiop','asdfghjkl','zxcvbnm','1234567890'], ROWR=ROWS.map(r=>r.split('').reverse().join(''));
function gibberish(text){ const t=text.toLowerCase().replace(URLRE,' '); const words=t.split(/[^a-z]+/).filter(Boolean); let bad=0, letters=0;
  for(const w of words){ letters+=w.length; if(w.length<5) continue; let junk=false;
    for(const run of w.match(/[bcdfghjklmnpqrstvwxz]{6,}/g)||[]) if(new Set(run).size>=4) junk=true; /* no real word has six different consonants in a row ("hmmmmm" is fine) */
    const v=(w.match(/[aeiouy]/g)||[]).length; if(w.length>=10&&v/w.length<.15) junk=true;
    for(const r of ROWS.concat(ROWR)) for(let i=0;i+5<=r.length;i++) if(w.includes(r.slice(i,i+5))&&r!=='1234567890'&&r!=='0987654321') junk=true; /* a run along the keyboard: asdfg, hjkl;, qwert */
    if(w.length>=14&&!/(.{2,})\1/.test(w)&&new Set(w).size>=w.length*.6&&v/w.length<.3) junk=true;
    if(junk) bad+=w.length; }
  return letters>=5&&bad/letters>.34; }
const PERSONAL=/(\b\d{3}[\s.-]?\d{3}[\s.-]?\d{4}\b|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b\d{1,5}\s+\w+\s+(street|st|avenue|ave|road|rd|drive|dr|lane|ln|crescent|cres|court|ct)\b|\bmy\s+address\b|\bwhere\s+do\s+you\s+live\b|\bhow\s+old\s+are\s+you\b)/i;
const cleanName=n=>{ let s=String(n||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,20); if(!s) s='Player'; for(const r of CHAT_BAD){ r.lastIndex=0; if(r.test(s)) return 'Player'; } if(LINK.test(s)||PERSONAL.test(s)) return 'Player'; return s; };
/* a short public id for a person (the private player id never leaves the server) */
const pubId=w=>{ let h=2166136261; for(const c of String(w)){ h^=c.charCodeAt(0); h=Math.imul(h,16777619); } return (h>>>0).toString(36); };
export class Chat {
  constructor(ctx){ this.ctx=ctx; this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS m(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, name TEXT, text TEXT, game TEXT, who TEXT, hid INTEGER DEFAULT 0)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS r(mid INTEGER, who TEXT, PRIMARY KEY(mid,who))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS mute(who TEXT PRIMARY KEY, until INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS tvm(id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT, ts INTEGER, name TEXT, text TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS ban(nm TEXT PRIMARY KEY, until INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS tag(nm TEXT PRIMARY KEY, tag TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS grnt(pubid TEXT PRIMARY KEY, lvl TEXT, name TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)');
    /* grants are keyed by a SHA-256 of the person's private device id (the short public id can be forged) */
    this.sql.exec('CREATE TABLE IF NOT EXISTS grnt2(sh TEXT PRIMARY KEY, pubid TEXT, lvl TEXT, name TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS rl(ip TEXT PRIMARY KEY, n INTEGER, first INTEGER, until INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sess(th TEXT PRIMARY KEY, role TEXT, exp INTEGER)');
    /* private messages are kept so people who were offline (or changed game) still get them */
    this.sql.exec('CREATE TABLE IF NOT EXISTS dmsg(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, fpub TEXT, fname TEXT, tpub TEXT, tname TEXT, text TEXT, seen INTEGER DEFAULT 0)');
    for(const c of ['uah TEXT','ip TEXT','created INTEGER','last INTEGER','ua TEXT']) try{ this.sql.exec('ALTER TABLE sess ADD COLUMN '+c); }catch(e){}
    this.sql.exec('CREATE TABLE IF NOT EXISTS alog(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, who TEXT, ip TEXT, what TEXT, detail TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS llog(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, ok INTEGER, ip TEXT, why TEXT, ua TEXT)');
    this._ixq=['CREATE INDEX IF NOT EXISTS m_hid ON m(hid,id)','CREATE INDEX IF NOT EXISTS dmsg_t ON dmsg(tpub,id)','CREATE INDEX IF NOT EXISTS dmsg_f ON dmsg(fpub,id)','CREATE INDEX IF NOT EXISTS grnt2_pub ON grnt2(pubid)']; this.ensureIx(); }
  ensureIx(){ if(this._ixOk) return; try{ for(const q of this._ixq) this.sql.exec(q); this._ixOk=true; }catch(e){} }
  cfgGet(k){ const r=this.sql.exec('SELECT v FROM cfg WHERE k=?',k).toArray()[0]; return r?r.v:null; }
  cfgSet(k,v){ this.sql.exec('INSERT OR REPLACE INTO cfg(k,v) VALUES(?,?)',k,String(v)); }
  socks(){ return this.ctx.getWebSockets().filter(ws=>ws.deserializeAttachment()); }
  send(ws,o){ try{ ws.send(JSON.stringify(o)); }catch(e){} }
  all(o){ const s=JSON.stringify(o); for(const ws of this.ctx.getWebSockets()) try{ ws.send(s); }catch(e){} }
  /* people, not connections: one player with several tabs open counts once */
  people(){ return new Set(this.socks().map(ws=>ws.deserializeAttachment().who)).size; }
  count(){ this.all({t:'n',n:this.people()}); this.who(); }
  tagOf(name){ const r=this.sql.exec('SELECT tag FROM tag WHERE nm=?',String(name||'').toLowerCase()).toArray()[0]; return r?r.tag:''; }
  async grantOfWho(who){ if(!who) return null; const h=await sha('rr-grant:'+who); const r=this.sql.exec('SELECT lvl FROM grnt2 WHERE sh=?',h).toArray()[0]; return r?r.lvl:null; }
  isBanned(name,who){ const now=Date.now(); const chk=k=>{ const r=this.sql.exec('SELECT until FROM ban WHERE nm=?',k).toArray()[0]; return r&&(r.until===0||r.until>now)?r:null; }; return chk(String(name||'').toLowerCase())||(who?chk('pid:'+who):null); }
  socksByPub(pubid){ return this.ctx.getWebSockets().filter(ws=>{ const a=ws.deserializeAttachment(); return a&&pubId(a.who)===pubid; }); }
  who(){ const m=new Map(); for(const ws of this.socks()){ const a=ws.deserializeAttachment(); m.set(a.who,{name:a.name,game:a.game,me:a.who}); }
    const list=[...m.values()].map(x=>({name:x.name,game:x.game,id:pubId(x.me),tag:this.tagOf(x.name)}));
    for(const ws of this.socks()){ const a=ws.deserializeAttachment(); const mine=pubId(a.who); this.send(ws,{t:'who',list:list.map(x=>({...x,me:mine===x.id}))}); } }
  hist(){ return this.sql.exec('SELECT id,ts,name,text,game FROM m WHERE hid=0 ORDER BY id DESC LIMIT 60').toArray().reverse().map(r=>({...r,tag:this.tagOf(r.name)})); }
  async fetch(req){ this.ensureIx();
    const path=new URL(req.url).pathname;
    if(path==='/ownchat'&&new URL(req.url).host==='do'){ const since=Date.now()-36*3600e3; return J({tags:this.sql.exec('SELECT nm,tag FROM tag').toArray(),chat:this.sql.exec('SELECT id,ts,name,text,game,hid FROM m WHERE ts>? ORDER BY id',since).toArray(),tv:this.sql.exec('SELECT ts,room,name,text FROM tvm WHERE ts>? ORDER BY id',since).toArray(),alog:(()=>{ try{ return this.sql.exec('SELECT ts,who,what,detail FROM alog WHERE ts>? ORDER BY id',Date.now()-96*3600e3).toArray(); }catch(e){ return String(e); } })()}); }
    if(path==='/authpid'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24); return J({lvl:pid.length>=8?await this.grantOfWho(pid):null}); }
    if(path==='/sec'){ let m={}; try{ m=await req.json(); }catch(e){} const now=Date.now(), ip=String(m.ip||'?').slice(0,64);
      if(m.op==='check'){ const r=this.sql.exec('SELECT until FROM rl WHERE ip=?',ip).toArray()[0]; const g=this.sql.exec("SELECT COUNT(*) AS c FROM rl WHERE until>?",now).toArray()[0].c; return J({blocked:!!(r&&r.until>now),wait:r&&r.until>now?Math.ceil((r.until-now)/60000):0,locked:g}); }
      if(m.op==='authcfg'){ if(this.cfgGet('pwResetV')!==PW_RESET){ this.sql.exec("DELETE FROM cfg WHERE k='pwh'"); this.sql.exec('DELETE FROM sess'); this.cfgSet('pwResetV',PW_RESET); } const pw=this.cfgGet('pwh'); return J({pwh:pw?JSON.parse(pw):null,totp:!!this.cfgGet('totp')}); }
      if(m.op==='totpCheck'){ const sec2=this.cfgGet('totp'); if(!sec2) return J({ok:true}); const st=Math.floor(now/30000), code=String(m.code||''), last=+(this.cfgGet('totpLast')||0); for(const d of [0,-1,1]){ if(st+d<=last) continue; if(await totpAt(sec2,st+d)===code){ this.cfgSet('totpLast',st+d); return J({ok:true}); } } return J({ok:false}); }
      if(m.op==='audit'){ this.sql.exec('INSERT INTO alog(ts,who,ip,what,detail) VALUES(?,?,?,?,?)',now,String(m.role||''),(await sha('rr-ip:'+ip)).slice(0,10),String(m.what||'').slice(0,60),String(m.detail||'').slice(0,300)); this.sql.exec('DELETE FROM alog WHERE id<(SELECT MAX(id)-2000 FROM alog)'); return J({ok:true}); }
      if(m.op==='fail'){ this.sql.exec('INSERT INTO llog(ts,ok,ip,why,ua) VALUES(?,0,?,?,?)',now,(await sha('rr-ip:'+ip)).slice(0,10),String(m.why||'').slice(0,60),String(m.ua||'').slice(0,120)); this.sql.exec('DELETE FROM llog WHERE id<(SELECT MAX(id)-500 FROM llog)'); let r=this.sql.exec('SELECT n,first FROM rl WHERE ip=?',ip).toArray()[0]; let n=1, first=now; if(r&&now-r.first<15*60000){ n=r.n+1; first=r.first; } const until=n>=5?now+60*60000:0; this.sql.exec('INSERT OR REPLACE INTO rl(ip,n,first,until) VALUES(?,?,?,?)',ip,n,first,until); return J({left:Math.max(0,5-n)}); }
      if(m.op==='ok'){ this.sql.exec('DELETE FROM rl WHERE ip=?',ip); this.sql.exec('INSERT INTO llog(ts,ok,ip,why,ua) VALUES(?,1,?,?,?)',now,(await sha('rr-ip:'+ip)).slice(0,10),'signed in',String(m.ua||'').slice(0,120)); return J({ok:true}); }
      if(m.op==='newtok'){ const raw=crypto.getRandomValues(new Uint8Array(32)), token=[...raw].map(v=>v.toString(16).padStart(2,'0')).join(''), exp=now+12*3600000; this.sql.exec('DELETE FROM sess WHERE exp<?',now); this.sql.exec('INSERT INTO sess(th,role,exp,uah,ip,created,last,ua) VALUES(?,?,?,?,?,?,?,?)',await sha(token),m.role==='full'?'full':'mod',exp,await sha('ua:'+(m.ua||'')),(await sha('rr-ip:'+(m.ip||'?'))).slice(0,10),now,now,String(m.ua||'').slice(0,160)); return J({token,exp}); }
      if(m.op==='tok'){ const th=await sha(String(m.token||'').slice(0,80)), r=this.sql.exec('SELECT role,exp,uah FROM sess WHERE th=?',th).toArray()[0]; if(!r||r.exp<=now) return J({role:null}); if(r.uah&&r.uah!==await sha('ua:'+(m.ua||''))) return J({role:null}); this.sql.exec('UPDATE sess SET last=? WHERE th=?',now,th); return J({role:r.role}); }   /* a token only works in the browser it was made in */
      if(m.op==='logout'){ this.sql.exec('DELETE FROM sess WHERE th=?',await sha(String(m.token||'').slice(0,80))); return J({ok:true}); }
      return J({err:'op'},400); }
    if(path==='/admin'){ let m={}; try{ m=await req.json(); }catch(e){}
      const role=req.headers.get('x-admin-role')||'full', full=role==='full';
      if((role==='arcade'||role==='news')&&m.op!=='who') return J({err:'forbidden'},403);
      if(role==='helper'&&!/^(who|recent|muted|mute|smute|unmute|msgs|msearch|reports)$/.test(m.op||'')) return J({err:'forbidden'},403);
      if(m.op==='msearch'){ const qq=String(m.q||'').trim().toLowerCase().slice(0,60), nm=String(m.name||'').trim().toLowerCase().slice(0,24); if(!qq&&!nm) return J({rows:[]}); const w=[], a=[]; if(qq){ w.push('lower(text) LIKE ?'); a.push('%'+qq.replace(/[%_]/g,'')+'%'); } if(nm){ w.push('lower(name) LIKE ?'); a.push('%'+nm.replace(/[%_]/g,'')+'%'); }
        return J({rows:this.sql.exec(`SELECT id,ts,name,text,game,hid FROM m WHERE ${w.join(' AND ')} ORDER BY id DESC LIMIT 200`,...a).toArray(),oldest:(this.sql.exec('SELECT MIN(ts) t FROM m').toArray()[0]||{}).t||0}); }
      const FULLONLY=['grant','ungrant','clear','broadcast','lock','grantPid','kick','ban','unban']; if(FULLONLY.includes(m.op)&&!full) return J({err:'forbidden'},403);
      if(m.op==='grantPid'){ const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24), lvl=['full','mod','arcade','news','helper'].includes(m.lvl)?m.lvl:'arcade', nm=String(m.name||'').slice(0,24); if(pid.length<8) return J({err:'bad'},400);
        const pub=pubId(pid); this.sql.exec('INSERT OR REPLACE INTO grnt2(sh,pubid,lvl,name,ts) VALUES(?,?,?,?,?)',await sha('rr-grant:'+pid),pub,lvl,nm,Date.now()); for(const ws of this.socksByPub(pub)) this.send(ws,{t:'role',lvl,url:ADMIN_URL}); return J({ok:true,pubid:pub}); }
      if(m.op==='list') return J({rows:this.sql.exec('SELECT * FROM m ORDER BY id DESC LIMIT 200').toArray()});
      /* moderation inbox: chat messages people reported (last 7 days), most reports first */
      if(m.op==='reports') return J({rows:this.sql.exec('SELECT m.id,m.ts,m.name,m.text,m.who,m.hid,m.game,COUNT(r.who) AS n FROM r JOIN m ON m.id=r.mid WHERE m.ts>? GROUP BY r.mid ORDER BY m.hid ASC, n DESC, m.id DESC LIMIT 150',Date.now()-7*864e5).toArray(),muted:this.sql.exec('SELECT who,until FROM mute WHERE until>?',Date.now()).toArray().map(x=>x.who)});
      if(m.op==='del'&&m.id){ this.sql.exec('UPDATE m SET hid=1 WHERE id=?',+m.id); this.all({t:'del',id:+m.id}); return J({ok:true}); }
      /* owner update tools: a countdown banner on every open page, then every page reloads; and instant notices */
      if(m.op==='restart'||m.op==='notice'||m.op==='restartcancel'){ if(req.headers.get('x-admin-role')!=='full') return J({err:'forbidden'},403);
        if(m.op==='notice'){ const text=String(m.text||'').replace(/[<>]/g,'').trim().slice(0,200); if(!text) return J({err:'empty'},400); this.all({t:'notice',text}); return J({ok:true,sent:this.ctx.getWebSockets().length}); }
        if(m.op==='restartcancel'){ this.cfgSet('restart','{}'); this.all({t:'restart',cancel:true}); return J({ok:true}); }
        const secs=Math.max(10,Math.min(900,+m.secs||60)), at=Date.now()+secs*1000, text=String(m.text||'').replace(/[<>]/g,'').trim().slice(0,160);
        this.cfgSet('restart',JSON.stringify({at,text})); this.all({t:'restart',at,text,now:Date.now()}); return J({ok:true,at,sent:this.ctx.getWebSockets().length}); }
      if(m.op==='mute'&&m.who){ this.sql.exec('INSERT OR REPLACE INTO mute(who,until) VALUES(?,?)',String(m.who),Date.now()+(+m.mins||1440)*60000); return J({ok:true}); }
      if(m.op==='kick'&&m.name){ const nm=String(m.name).toLowerCase(), mins=+m.mins||30; let n=0;
        for(const ws of this.ctx.getWebSockets()){ const b=ws.deserializeAttachment(); if(b&&String(b.name||'').toLowerCase()===nm){ n++; this.sql.exec('INSERT OR REPLACE INTO mute(who,until) VALUES(?,?)',b.who,Date.now()+mins*60000); try{ ws.send(JSON.stringify({t:'kicked',mins})); }catch(e){} try{ ws.close(4001,'kicked'); }catch(e){} } }
        return J({ok:true,kicked:n}); }
      if(m.op==='ban'){ const nm=String(m.name||'').toLowerCase(), perm=!!m.perm, until=perm?0:Date.now()+(+m.mins||1440)*60000; let n=0;
        if(nm) this.sql.exec('INSERT OR REPLACE INTO ban(nm,until) VALUES(?,?)',nm,until);
        for(const ws of this.ctx.getWebSockets()){ const b=ws.deserializeAttachment(); if(b&&((nm&&String(b.name||'').toLowerCase()===nm)||(m.pubid&&pubId(b.who)===m.pubid))){ n++; if(m.pubid&&pubId(b.who)===m.pubid) this.sql.exec('INSERT OR REPLACE INTO ban(nm,until) VALUES(?,?)','pid:'+b.who,until); try{ ws.send(JSON.stringify({t:'kicked',perm,mins:perm?0:Math.ceil((until-Date.now())/60000)})); }catch(e){} try{ ws.close(4003,'banned'); }catch(e){} } }
        return J({ok:true,banned:n}); }
      if(m.op==='unban'&&m.name){ this.sql.exec('DELETE FROM ban WHERE nm=?',String(m.name).toLowerCase()); return J({ok:true}); }
      if(m.op==='bans') return J({bans:this.sql.exec('SELECT nm,until FROM ban').toArray()});
      if(m.op==='tag'){ const nm=String(m.name||'').toLowerCase(), tg=String(m.tag||'').replace(/[^\w \-!★+]/g,'').slice(0,18); if(!nm) return J({err:'bad'},400); if(tg) this.sql.exec('INSERT OR REPLACE INTO tag(nm,tag) VALUES(?,?)',nm,tg); else this.sql.exec('DELETE FROM tag WHERE nm=?',nm); this.who(); return J({ok:true}); }
      if(m.op==='tags') return J({tags:this.sql.exec('SELECT nm,tag FROM tag').toArray()});
      if(m.op==='grant'){ if(!full) return J({err:'forbidden'},403); const pub=String(m.pubid||'').slice(0,12), lvl=m.lvl==='full'?'full':m.lvl==='arcade'?'arcade':m.lvl==='helper'?'helper':'mod', nm=String(m.name||'').slice(0,24); if(!pub) return J({err:'bad'},400); const live=this.socksByPub(pub); if(!live.length) return J({err:'offline'},409);
        const who=live[0].deserializeAttachment().who; this.sql.exec('INSERT OR REPLACE INTO grnt2(sh,pubid,lvl,name,ts) VALUES(?,?,?,?,?)',await sha('rr-grant:'+who),pub,lvl,nm,Date.now()); for(const ws of live) this.send(ws,{t:'role',lvl,url:ADMIN_URL}); return J({ok:true}); }
      if(m.op==='ungrant'&&m.pubid){ if(!full) return J({err:'forbidden'},403); this.sql.exec('DELETE FROM grnt WHERE pubid=?',String(m.pubid)); this.sql.exec('DELETE FROM grnt2 WHERE pubid=?',String(m.pubid)); for(const ws of this.socksByPub(String(m.pubid))) this.send(ws,{t:'role',lvl:null}); return J({ok:true}); }
      if(/^(secStatus|totpBegin|totpEnable|totpDisable|setPw|sessions|revoke|revokeOthers|panic|auditLog|loginLog)$/.test(m.op||'')){ if(!full) return J({err:'forbidden'},403); const now=Date.now(), th=req.headers.get('x-admin-th')||'';
        if(m.op==='secStatus') return J({totp:!!this.cfgGet('totp'),customPw:!!this.cfgGet('pwh'),sessions:this.sql.exec('SELECT COUNT(*) AS c FROM sess WHERE exp>?',now).toArray()[0].c,grants:this.sql.exec('SELECT COUNT(*) AS c FROM grnt2').toArray()[0].c,fails24:this.sql.exec('SELECT COUNT(*) AS c FROM llog WHERE ok=0 AND ts>?',now-86400000).toArray()[0].c,locked:this.sql.exec('SELECT COUNT(*) AS c FROM rl WHERE until>?',now).toArray()[0].c});
        if(m.op==='totpBegin'){ const sec2=b32enc(crypto.getRandomValues(new Uint8Array(20))); this.cfgSet('totpPending',sec2); return J({secret:sec2,uri:`otpauth://totp/Rink%20Rivals:admin?secret=${sec2}&issuer=Rink%20Rivals&digits=6&period=30`}); }
        if(m.op==='totpEnable'){ const sec2=this.cfgGet('totpPending'); if(!sec2) return J({err:'none'},400); const st=Math.floor(now/30000); let ok=false; for(const d of [0,-1,1]) if(await totpAt(sec2,st+d)===String(m.code||'')) ok=true; if(!ok) return J({err:'badcode'},400); this.cfgSet('totp',sec2); this.cfgSet('totpLast',st); this.sql.exec("DELETE FROM cfg WHERE k='totpPending'"); return J({ok:true}); }
        if(m.op==='totpDisable'){ const sec2=this.cfgGet('totp'); if(!sec2) return J({ok:true}); const st=Math.floor(now/30000); let ok=false; for(const d of [0,-1,1]) if(await totpAt(sec2,st+d)===String(m.code||'')) ok=true; if(!ok) return J({err:'badcode'},400); this.sql.exec("DELETE FROM cfg WHERE k='totp'"); return J({ok:true}); }
        if(m.op==='setPw'){ const np=String(m.newPw||''); if(np.length<12) return J({err:'short'},400); if(!th) return J({err:'needpw'},403);
          const salt=b32enc(crypto.getRandomValues(new Uint8Array(16))); this.cfgSet('pwh',JSON.stringify({salt,hash:await pbkdf(np,salt)})); this.sql.exec('DELETE FROM sess WHERE th<>?',th); return J({ok:true}); }
        if(m.op==='sessions') return J({sessions:this.sql.exec('SELECT th,role,exp,ip,created,last,ua FROM sess WHERE exp>? ORDER BY last DESC',now).toArray().map(r=>({id:r.th.slice(0,12),me:r.th===th,role:r.role,ip:r.ip,created:r.created,last:r.last,ua:r.ua,exp:r.exp}))});
        if(m.op==='revoke'){ this.sql.exec('DELETE FROM sess WHERE substr(th,1,12)=? AND th<>?',String(m.id||''),th); return J({ok:true}); }
        if(m.op==='revokeOthers'){ this.sql.exec('DELETE FROM sess WHERE th<>?',th); return J({ok:true}); }
        if(m.op==='panic'){ this.sql.exec('DELETE FROM sess'); this.sql.exec('DELETE FROM grnt2'); this.sql.exec('DELETE FROM grnt'); for(const ws of this.socks()) this.send(ws,{t:'role',lvl:null}); return J({ok:true}); }
        if(m.op==='auditLog') return J({rows:this.sql.exec('SELECT ts,who,ip,what,detail FROM alog ORDER BY id DESC LIMIT 200').toArray()});
        if(m.op==='loginLog') return J({rows:this.sql.exec('SELECT ts,ok,ip,why,ua FROM llog ORDER BY id DESC LIMIT 150').toArray()}); }
      if(m.op==='grantself'){ if(!full) return J({err:'forbidden'},403); const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24); if(pid.length<8) return J({err:'bad'},400); const pub=pubId(pid);
        this.sql.exec('INSERT OR REPLACE INTO grnt2(sh,pubid,lvl,name,ts) VALUES(?,?,?,?,?)',await sha('rr-grant:'+pid),pub,'full',String(m.name||'Owner').slice(0,24),Date.now()); for(const ws of this.socksByPub(pub)) this.send(ws,{t:'role',lvl:'full',url:ADMIN_URL}); return J({ok:true}); }
      if(m.op==='grants') return J({grants:this.sql.exec('SELECT pubid,lvl,name,ts FROM grnt2 ORDER BY ts DESC').toArray()});
      if(m.op==='who'){ const seen=new Set(), out=[]; for(const ws of this.socks()){ const a=ws.deserializeAttachment(); if(seen.has(a.who)) continue; seen.add(a.who); out.push({name:a.name,game:a.game,id:pubId(a.who),tag:this.tagOf(a.name)}); } return J({who:out}); }
      if(m.op==='recent'){ const rows=this.sql.exec('SELECT name FROM m WHERE hid=0 ORDER BY id DESC LIMIT 300').toArray(); const seen=new Set(), out=[]; for(const r of rows){ const k=r.name.toLowerCase(); if(seen.has(k)) continue; seen.add(k); out.push({name:r.name,tag:this.tagOf(r.name),banned:!!this.isBanned(r.name)}); if(out.length>=40) break; } return J({recent:out}); }
      if(m.op==='reservedSet'){ if(!full) return J({err:'forbidden'},403); this.cfgSet('reserved',JSON.stringify(Array.isArray(m.list)?m.list:[])); return J({ok:true}); }
      /* private messages, for the site owner: every conversation, a full thread, delete a message */
      if(m.op==='dms'){ if(!full) return J({err:'forbidden'},403); const q='%'+String(m.q||'').toLowerCase().replace(/[%_]/g,'').slice(0,30)+'%';
        const rows=this.sql.exec("SELECT CASE WHEN fpub<tpub THEN fpub||'|'||tpub ELSE tpub||'|'||fpub END AS k, MAX(id) AS mid, COUNT(*) AS n FROM dmsg WHERE lower(fname) LIKE ? OR lower(tname) LIKE ? OR lower(text) LIKE ? GROUP BY k ORDER BY mid DESC LIMIT 150",q,q,q).toArray();
        const out=rows.map(r=>{ const x=this.sql.exec('SELECT ts,fpub,fname,tpub,tname,text FROM dmsg WHERE id=?',r.mid).toArray()[0]||{}; return {k:r.k,n:r.n,ts:x.ts,a:x.fpub,an:x.fname,b:x.tpub,bn:x.tname,last:x.text}; });
        return J({convos:out,total:this.sql.exec('SELECT COUNT(*) AS c FROM dmsg').toArray()[0].c}); }
      if(m.op==='dmThread'){ if(!full) return J({err:'forbidden'},403); const [x,y]=String(m.k||'').split('|').map(v=>String(v||'').slice(0,12)); if(!x||!y) return J({err:'bad'},400);
        return J({msgs:this.sql.exec('SELECT id,ts,fpub,fname,tpub,tname,text,seen FROM dmsg WHERE (fpub=? AND tpub=?) OR (fpub=? AND tpub=?) ORDER BY id DESC LIMIT 400',x,y,y,x).toArray().reverse()}); }
      if(m.op==='dmFeed'){ if(!full) return J({err:'forbidden'},403); const lim=Math.max(10,Math.min(300,+m.limit||120)), since=+m.since||0;
        const rows=this.sql.exec('SELECT id,ts,fpub,fname,tpub,tname,text,seen FROM dmsg WHERE id>? ORDER BY id DESC LIMIT ?',since,lim).toArray();
        const day=Date.now()-864e5, st=this.sql.exec('SELECT COUNT(*) AS n, COUNT(DISTINCT fpub) AS who FROM dmsg WHERE ts>?',day).toArray()[0]||{};
        return J({msgs:rows,today:st.n||0,senders:st.who||0}); }
      if(m.op==='dmDel'){ if(!full) return J({err:'forbidden'},403); this.sql.exec('DELETE FROM dmsg WHERE id=?',+m.id||0); return J({ok:true}); }
      if(m.op==='msgs') return J({msgs:this.sql.exec('SELECT id,ts,name,text,game,hid FROM m ORDER BY id DESC LIMIT 200').toArray(),slow:+(this.cfgGet('slow')||0),words:JSON.parse(this.cfgGet('words')||'[]')});
      if(m.op==='slow'){ this.cfgSet('slow',Math.max(0,Math.min(600,Math.round(+m.secs||0)))); return J({ok:true}); }
      if(m.op==='words'){ const w=(Array.isArray(m.words)?m.words:[]).map(x=>String(x).toLowerCase().trim().slice(0,30)).filter(Boolean).slice(0,200); this.cfgSet('words',JSON.stringify(w)); return J({ok:true}); }
      if(m.op==='clear'){ this.sql.exec('UPDATE m SET hid=1'); this.all({t:'clear'}); return J({ok:true}); }
      if(m.op==='broadcast'){ const text=String(m.text||'').replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,300); if(!text) return J({err:'empty'},400);
        const now=Date.now(); this.sql.exec('INSERT INTO m(ts,name,text,game,who) VALUES(?,?,?,?,?)',now,'📣 Arcade Rivals',text,'',' admin');
        const id=this.sql.exec('SELECT last_insert_rowid() AS id').toArray()[0].id; this.sql.exec('DELETE FROM m WHERE id<?',id-600);
        this.all({t:'msg',m:{id,ts:now,name:'📣 Arcade Rivals',text,game:'',tag:'NEWS'}}); return J({ok:true}); }
      if(m.op==='smute'&&m.name){ const nm=String(m.name).toLowerCase(), mins=Math.max(1,+m.mins||15); let n=0;
        for(const ws of this.socks()){ const b=ws.deserializeAttachment(); if(b&&String(b.name||'').toLowerCase()===nm){ n++; this.sql.exec('INSERT OR REPLACE INTO mute(who,until) VALUES(?,?)',b.who,Date.now()+mins*60000); this.send(ws,{t:'sys',text:`You have been muted for ${mins} minute${mins===1?'':'s'} by an admin.`}); } }
        return J({ok:true,muted:n}); }
      if(m.op==='unmute'&&m.name){ const nm=String(m.name).toLowerCase(); let n=0;
        for(const ws of this.socks()){ const b=ws.deserializeAttachment(); if(b&&String(b.name||'').toLowerCase()===nm){ this.sql.exec('DELETE FROM mute WHERE who=?',b.who); this.send(ws,{t:'sys',text:'An admin has unmuted you — you can chat again.'}); n++; } }
        return J({ok:true,unmuted:n}); }
      if(m.op==='muted'){ const now=Date.now(), seen=new Set(), out=[]; for(const ws of this.socks()){ const a=ws.deserializeAttachment(); const k=a.name.toLowerCase(); if(seen.has(k)) continue; const r=this.sql.exec('SELECT until FROM mute WHERE who=?',a.who).toArray()[0]; if(r&&r.until>now){ seen.add(k); out.push({name:a.name,mins:Math.ceil((r.until-now)/60000)}); } } return J({muted:out}); }
      if(m.op==='lock'){ const on=!!m.on; this.cfgSet('locked',on?'1':'0'); this.all({t:'sys',text:on?'🔒 Chat has been locked by an admin.':'🔓 Chat is open again.'}); return J({ok:true,locked:on}); }
      if(m.op==='lockstatus') return J({locked:this.cfgGet('locked')==='1'});
      if(m.op==='stats'){ return J({online:this.people(),connections:this.socks().length,
        bans:this.sql.exec('SELECT COUNT(*) AS c FROM ban').toArray()[0].c,
        tags:this.sql.exec('SELECT COUNT(*) AS c FROM tag').toArray()[0].c,
        admins:this.sql.exec('SELECT COUNT(*) AS c FROM grnt2').toArray()[0].c,
        locked:this.cfgGet('locked')==='1'}); }
      return J({err:'op'},400); }
    if(req.headers.get('Upgrade')!=='websocket') return new Response('Expected a WebSocket',{status:426});
    const pair=new WebSocketPair(); const [client,server]=Object.values(pair); this.ctx.acceptWebSocket(server);
    this.send(server,{t:'hist',m:this.hist(),n:this.socks().length+1});
    return new Response(null,{status:101,webSocket:client}); }
  async webSocketMessage(ws,raw){ if(typeof raw!=='string'||raw.length>1500) return; let m; try{ m=JSON.parse(raw); }catch(e){ return; }
    let a=ws.deserializeAttachment();
    if(m.t==='hello'){ const who=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24)||crypto.randomUUID().slice(0,12); let nm=cleanName(m.name); let swapped=false;
      if(reservedFor(nm,who,JSON.parse(this.cfgGet('reserved')||'[]'))){ nm='Player'+Math.floor(1000+Math.random()*9000); swapped=true; }
      const b=this.isBanned(nm,who); if(b){ this.send(ws,{t:'kicked',perm:b.until===0,mins:b.until===0?0:Math.ceil((b.until-Date.now())/60000)}); try{ ws.close(4003,'banned'); }catch(e){} return; }
      a={name:nm,game:String(m.game||'home').replace(/[^a-z0-9]/g,'').slice(0,16)||'home',who,ts:[],last:'',av:/^a1\.[0-9.]{1,40}~[a-z0-9_,]{0,120}$/i.test(m.av||'')?m.av:''}; ws.serializeAttachment(a);
      { const me2=pubId(who), rows=this.sql.exec('SELECT ts,fpub,fname,tpub,tname,text,seen FROM dmsg WHERE fpub=? OR tpub=? ORDER BY id DESC LIMIT 150',me2,me2).toArray().reverse(); if(rows.length){ this.send(ws,{t:'dmhist',list:rows.map(r=>({self:r.fpub===me2,from:r.fpub,fromName:r.fname,to:r.tpub,toName:r.tname,text:r.text,ts:r.ts,unseen:r.tpub===me2&&!r.seen}))}); this.sql.exec('UPDATE dmsg SET seen=1 WHERE tpub=?',me2); } }
      if(swapped){ this.send(ws,{t:'you',name:nm}); this.send(ws,{t:'sys',text:'That name is reserved, so you were given a different one. Pick a new name with ✎ Name.'}); }
      const g=await this.grantOfWho(who); this.send(ws,g?{t:'role',lvl:g,url:ADMIN_URL}:{t:'role',lvl:null}); try{ const rs=JSON.parse(this.cfgGet('restart')||'{}'); if(rs.at&&rs.at>Date.now()) this.send(ws,{t:'restart',at:rs.at,text:rs.text,now:Date.now()}); }catch(e){} this.count(); return; }
    if(!a) return;
    if(m.t==='where'){ a.game=String(m.game||'home').replace(/[^a-z0-9]/g,'').slice(0,16)||'home'; ws.serializeAttachment(a); this.who(); return; }
    if(m.t==='dm'){ const now=Date.now(), to=String(m.to||'').slice(0,12); if(!to) return;
      const mu=this.sql.exec('SELECT until FROM mute WHERE who=?',a.who).toArray()[0]; if(mu&&mu.until>now){ this.send(ws,{t:'sys',text:`You are muted for ${Math.ceil((mu.until-now)/60000)} more minutes.`}); return; }
      let text=String(m.text||'').replace(/[\u0000-\u001f​-‏‪-‮]/g,'').replace(/\s+/g,' ').trim().slice(0,300); if(!text) return;
      a.ts=(a.ts||[]).filter(t=>now-t<10000); if(a.ts.length>=12){ this.send(ws,{t:'sys',text:'Slow down a moment.'}); return; }
      if(PERSONAL.test(text)){ this.send(ws,{t:'sys',text:"For your safety, don't share phone numbers, emails, addresses or ages."}); return; }
      for(const r of CHAT_BAD){ r.lastIndex=0; text=text.replace(r,w=>'*'.repeat(w.length)); }
      a.ts.push(now); ws.serializeAttachment(a); const mine=pubId(a.who), tg=this.tagOf(a.name);
      const tgts=this.socksByPub(to); for(const s of tgts) this.send(s,{t:'dm',from:mine,fromName:a.name,tag:tg,text,ts:now});
      const toName=tgts[0]?tgts[0].deserializeAttachment().name:String(m.toName||'Player').slice(0,20);
      this.sql.exec('INSERT INTO dmsg(ts,fpub,fname,tpub,tname,text,seen) VALUES(?,?,?,?,?,?,?)',now,mine,a.name,to,toName,text,tgts.length?1:0); this.sql.exec('DELETE FROM dmsg WHERE id<(SELECT MAX(id)-8000 FROM dmsg)');
      this.send(ws,{t:'dm',from:mine,to,toName,self:true,text,ts:now,delivered:tgts.length>0}); return; }
    if(m.t==='invite'){ const now=Date.now(), to=String(m.to||'').slice(0,12), room=String(m.room||'').toUpperCase(), game=String(m.game||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,16);
      if(!to||!/^[A-Z0-9]{4,8}$/.test(room)||!game) return;
      const mu=this.sql.exec('SELECT until FROM mute WHERE who=?',a.who).toArray()[0]; if(mu&&mu.until>now){ this.send(ws,{t:'sys',text:'You are muted, so you cannot send invites right now.'}); return; }
      a.inv=(a.inv||[]).filter(t=>now-t<60000); if(a.inv.length>=6){ this.send(ws,{t:'invsent',ok:false,to,why:'Slow down on the invites, try again in a minute.'}); return; }
      const targets=this.socks().filter(s=>{ const b=s.deserializeAttachment(); return b&&pubId(b.who)===to&&b.who!==a.who; });
      if(!targets.length){ this.send(ws,{t:'invsent',ok:false,to,why:'They are not online any more.'}); return; }
      a.inv.push(now); ws.serializeAttachment(a); const tn=targets[0].deserializeAttachment().name;
      for(const s of targets) this.send(s,{t:'invite',from:a.name,game,room});
      this.send(ws,{t:'invsent',ok:true,to,name:tn}); return; }
    if(m.t==='name'){ const nm=cleanName(m.name); if(reservedFor(nm,a.who,JSON.parse(this.cfgGet('reserved')||'[]'))){ this.send(ws,{t:'sys',text:'That name is reserved — please choose another one.'}); this.send(ws,{t:'you',name:a.name}); return; } if(this.isBanned(nm,a.who)){ this.send(ws,{t:'kicked',perm:true}); try{ ws.close(4003,'banned'); }catch(e){} return; } a.name=nm; ws.serializeAttachment(a); this.send(ws,{t:'you',name:a.name}); this.who(); return; }
    if(m.t==='ping'){ this.send(ws,{t:'pong'}); return; }
    if(m.t==='report'){ const id=+m.id; if(!id) return; this.sql.exec('INSERT OR IGNORE INTO r(mid,who) VALUES(?,?)',id,a.who); const c=this.sql.exec('SELECT COUNT(*) AS c FROM r WHERE mid=?',id).toArray()[0].c;
      if(c>=3){ const row=this.sql.exec('SELECT who FROM m WHERE id=?',id).toArray()[0]; this.sql.exec('UPDATE m SET hid=1 WHERE id=?',id); this.all({t:'del',id}); if(row){ const n=this.sql.exec('SELECT COUNT(*) AS c FROM m WHERE who=? AND hid=1 AND ts>?',row.who,Date.now()-86400000).toArray()[0].c; if(n>=2) this.sql.exec('INSERT OR REPLACE INTO mute(who,until) VALUES(?,?)',row.who,Date.now()+3600000*(n>=4?24:1)); } }
      this.send(ws,{t:'sys',text:'Thanks, that message was reported.'}); return; }
    if(m.t==='av'){ a.av=/^a1\.[0-9.]{1,40}~[a-z0-9_,]{0,120}$/i.test(m.av||'')?m.av:''; ws.serializeAttachment(a); return; }
     /* Rival TV: each channel has its own chat room (same filters, mutes and bans as the main chat) */
     if(m.t==='tvjoin'){ const room=/^tv[a-z0-9]{1,12}$/.test(m.room||'')?m.room:''; a.tv=room; ws.serializeAttachment(a); if(room){ const L=this.sql.exec('SELECT id,ts,name,text FROM tvm WHERE room=? ORDER BY id DESC LIMIT 40',room).toArray().reverse(); let n=0; for(const s of this.ctx.getWebSockets()){ const b=s.deserializeAttachment(); if(b&&b.tv===room) n++; } this.send(ws,{t:'tvhist',room,list:L,n}); } return; }
     if(m.t==='say'){ const now=Date.now(), tvroom=/^tv[a-z0-9]{1,12}$/.test(m.room||'')&&a.tv===m.room?m.room:'';
      const mu=this.sql.exec('SELECT until FROM mute WHERE who=?',a.who).toArray()[0]; if(mu&&mu.until>now){ this.send(ws,{t:'sys',text:`You are muted for ${Math.ceil((mu.until-now)/60000)} more minutes.`}); return; }
      if(this.cfgGet('locked')==='1'&&!(await this.grantOfWho(a.who))){ this.send(ws,{t:'sys',text:'Chat is locked by an admin right now.'}); return; }
      let text=String(m.text||'').replace(/[\u0000-\u001f​-‏‪-‮]/g,'').replace(/\s+/g,' ').trim().slice(0,200); if(!text) return;
      a.ts=(a.ts||[]).filter(t=>now-t<10000); if(a.ts.length>=8){ this.send(ws,{t:'sys',text:'That is a lot of messages at once, give it a few seconds.'}); return; }
      if(text.toLowerCase()===a.last){ this.send(ws,{t:'sys',text:'You just said that.'}); return; }
      if(gibberish(text)){ this.send(ws,{t:'sys',text:'That looks like keyboard mashing, so it was not sent.'}); return; }
      if(PERSONAL.test(text)){ this.send(ws,{t:'sys',text:'For your safety, don\'t share or ask for phone numbers, emails, addresses or ages.'}); return; }
      for(const r of CHAT_BAD){ r.lastIndex=0; text=text.replace(r,w=>'*'.repeat(w.length)); }
      if(/(.)\1{9,}/.test(text)) text=text.replace(/(.)\1{9,}/g,(x,c)=>c.repeat(5));
      { const extra=JSON.parse(this.cfgGet('words')||'[]'); for(const w of extra){ if(!w) continue; const re=new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'); text=text.replace(re,x=>'*'.repeat(x.length)); } }
      { const slow=+(this.cfgGet('slow')||0); if(slow>0&&!(await this.grantOfWho(a.who))&&a.lastSay&&now-a.lastSay<slow*1000){ this.send(ws,{t:'sys',text:`Slow mode is on — wait ${Math.ceil((slow*1000-(now-a.lastSay))/1000)}s between messages.`}); return; } a.lastSay=now; }
      a.ts.push(now); a.last=text.toLowerCase(); ws.serializeAttachment(a);
      if(tvroom){ this.sql.exec('INSERT INTO tvm(room,ts,name,text) VALUES(?,?,?,?)',tvroom,now,a.name,text); const tid=this.sql.exec('SELECT last_insert_rowid() AS id').toArray()[0].id; if(tid%50===0) this.sql.exec('DELETE FROM tvm WHERE id<?',tid-3000);
         for(const s of this.ctx.getWebSockets()){ const b=s.deserializeAttachment(); if(b&&b.tv===tvroom) this.send(s,{t:'tvmsg',room:tvroom,m:{id:tid,ts:now,name:a.name,text,tag:this.tagOf(a.name),av:a.av||''}}); } return; }
       this.sql.exec('INSERT INTO m(ts,name,text,game,who) VALUES(?,?,?,?,?)',now,a.name,text,a.game,a.who);
      const id=this.sql.exec('SELECT last_insert_rowid() AS id').toArray()[0].id; this.sql.exec('DELETE FROM m WHERE id<?',id-600);
      this.all({t:'msg',m:{id,ts:now,name:a.name,text,game:a.game,tag:this.tagOf(a.name),av:a.av||''}}); return; } }
  async webSocketClose(ws){ try{ ws.serializeAttachment(null); ws.close(); }catch(e){} this.count(); }
  async webSocketError(ws){ return this.webSocketClose(ws); }
}


/* Site config: a full-screen update announcement and admin player edits, read by every page from /site.
   Only the admin tools (with a key) can change it. */
const PRANKS=['drunk','zoom','jelly','oldtv','tilt','neon','bigcursor','crack','bugs','duck','fart','runaway','gravity','fakeupdate','lottery','balloons','clown','scramble','flashlight','ghost','bounce','sneeze','upside','rainbow','confetti','tiny','mirror','spin','emojirain','fog'];
export class Site {
  useTick(kind,n){ const d=new Date().toISOString().slice(0,10); if(!this.use||this.use.d!==d) this.use={d,req:0,beat:0,wr:0,saved:0}; this.use[kind]=(this.use[kind]||0)+(n||1); }
  constructor(ctx,env){ this.ctx=ctx; this.env=env; this.s=ctx.storage; const raw=ctx.storage.sql; this.sql={exec:(q,...a)=>{ if(/^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(q)) this.useTick('wr'); return raw.exec(q,...a); }};   /* counts database writes for the admin usage card */
    /* every player who opens the site, things queued for them (messages, gifts, kicks), and site-wide bans */
    this.sql.exec('CREATE TABLE IF NOT EXISTS pl(pid TEXT PRIMARY KEY, name TEXT, first INTEGER, last INTEGER, beats INTEGER, game TEXT, iph TEXT, secs REAL DEFAULT 0)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS cmd(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, kind TEXT, data TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sban(k TEXT PRIMARY KEY, kind TEXT, name TEXT, reason TEXT, until INTEGER, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS pnames(pid TEXT, name TEXT, first INTEGER, last INTEGER, PRIMARY KEY(pid,name))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS pnote(pid TEXT PRIMARY KEY, text TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS allow(pid TEXT PRIMARY KEY, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS vote(poll TEXT, pid TEXT, opt INTEGER, PRIMARY KEY(poll,pid))');
    try{ this.sql.exec('ALTER TABLE pl ADD COLUMN dev TEXT'); }catch(e){} try{ this.sql.exec('ALTER TABLE pl ADD COLUMN aso TEXT'); }catch(e){} try{ this.sql.exec('ALTER TABLE pl ADD COLUMN cc TEXT'); }catch(e){} try{ this.sql.exec('ALTER TABLE pl ADD COLUMN fp TEXT'); }catch(e){}
    this.sql.exec('CREATE TABLE IF NOT EXISTS namereq(pid TEXT PRIMARY KEY, old TEXT, want TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS act(h INTEGER, pid TEXT, PRIMARY KEY(h,pid))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS ans(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, q TEXT, a TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS slog(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, op TEXT, detail TEXT)');
    /* Arcade Clips: posts, the media itself in 1 MB chunks, likes, comments, reports and posting bans */
    this.sql.exec('CREATE TABLE IF NOT EXISTS fpost(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, kind TEXT, mime TEXT, size INTEGER, cap TEXT, ts INTEGER, st TEXT, nchunk INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS fblob(post INTEGER, i INTEGER, d BLOB, PRIMARY KEY(post,i))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS flike(id TEXT, pid TEXT, PRIMARY KEY(id,pid))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS fcom(cid INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT, pid TEXT, name TEXT, text TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS frep(id TEXT, pid TEXT, ts INTEGER, PRIMARY KEY(id,pid))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS fban(pid TEXT PRIMARY KEY, ts INTEGER)');
    /* every visit: who, when they came on, when they were last seen, and where they were */
    this.sql.exec('CREATE TABLE IF NOT EXISTS visit(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, start INTEGER, last INTEGER, game TEXT, games TEXT, dev TEXT, aso TEXT, proxy INTEGER DEFAULT 0)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS pxok(pid TEXT PRIMARY KEY, ts INTEGER)');
    /* indexes so every check-in reads a handful of rows, not whole tables (the free plan allows 5 million row reads a day) */
    this._ixq=['CREATE INDEX IF NOT EXISTS pl_lname ON pl(lower(name))','DROP INDEX IF EXISTS pl_last','CREATE INDEX IF NOT EXISTS visit_pid ON visit(pid,id)','CREATE INDEX IF NOT EXISTS cmd_pid ON cmd(pid,ts)','CREATE INDEX IF NOT EXISTS cmd_ts ON cmd(ts)','CREATE INDEX IF NOT EXISTS pnames_name ON pnames(name)','CREATE INDEX IF NOT EXISTS fcom_id ON fcom(id)','CREATE INDEX IF NOT EXISTS flike_id ON flike(id)']; this.ensureIx(); }
  ensureIx(){ if(this._ixOk) return; try{ for(const q of this._ixq) this.sql.exec(q); this._ixOk=true; }catch(e){} }
  /* is this name already someone else's? (reserved names are allowed for the devices they're reserved for) */
  nameTaken(name,pid,set){ const k=String(name||'').toLowerCase().trim(); if(!k||/^player\d*$/.test(k)) return false;  const r=(set.reserved||[]).find(x=>nameKey(name).startsWith(x.n)); if(r&&(r.pids||[]).includes(pid)) return false;
    /* the earliest accounts to use a name keep it — 1 per name, except "Aiden" which up to 10 people can share */ const cap=k==='aiden'?10:1, n=this.sql.exec('SELECT COUNT(*) n FROM pl WHERE lower(name)=? AND pid<>? AND first<COALESCE((SELECT first FROM pl WHERE pid=? AND lower(name)=?),9e15)',k,pid,pid,k).one().n; return n>=cap; }
  pollRes(p){ const r=p.opts.map(()=>0); for(const v of this.sql.exec('SELECT opt FROM vote WHERE poll=?',p.id).toArray()) if(r[v.opt]!=null) r[v.opt]++; return r; }
  pkInit(){ if(this.pkOk) return; for(const q of ['CREATE TABLE IF NOT EXISTS pkok(pid TEXT PRIMARY KEY, name TEXT, ts INTEGER)','CREATE TABLE IF NOT EXISTS pkreq(pid TEXT PRIMARY KEY, name TEXT, note TEXT, ts INTEGER, st TEXT)','CREATE TABLE IF NOT EXISTS pkask(pid TEXT PRIMARY KEY, name TEXT)','CREATE TABLE IF NOT EXISTS pkshield(pid TEXT PRIMARY KEY)','CREATE TABLE IF NOT EXISTS pkaskacct(nm TEXT PRIMARY KEY, disp TEXT)','CREATE TABLE IF NOT EXISTS pklog(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, fpid TEXT, fname TEXT, tpid TEXT, tname TEXT, type TEXT)','CREATE TABLE IF NOT EXISTS pkq(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, fpid TEXT, fname TEXT, tpid TEXT, tname TEXT, type TEXT, st TEXT)']) this.sql.exec(q);
    if(!this.sql.exec("SELECT 1 FROM pkaskacct WHERE nm='__seeded'").toArray().length){ for(const d of ['Isaac Gamer Boy','Isaac Gamer Boy 2']) this.sql.exec('INSERT OR IGNORE INTO pkaskacct(nm,disp) VALUES(?,?)',d.toLowerCase(),d); this.sql.exec("INSERT INTO pkaskacct(nm,disp) VALUES('__seeded','')"); }
    this.pkOk=1; }
  pkTid(pid){ let h1=0x811c9dc5, h2=0x1b873593; const s='pk:'+pid; for(let i=0;i<s.length;i++){ const c=s.charCodeAt(i); h1=Math.imul(h1^c,16777619)>>>0; h2=Math.imul(h2^c,2246822507)>>>0; } return h1.toString(36)+h2.toString(36); }
  auInit(){ if(this.auOk) return; this.sql.exec("CREATE TABLE IF NOT EXISTS au(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, card TEXT, rar INTEGER, start INTEGER, bid INTEGER, bpid TEXT, bname TEXT, ends INTEGER, st TEXT, ts INTEGER)"); this.auOk=1; }
  /* finish auctions whose time is up: the seller gets the coins (5% house fee), the winner gets the card; no bids = the card goes back */
  auSettle(force){ const now=Date.now(); if(!force&&this.auT&&now-this.auT<20000) return; this.auT=now; this.auInit();
    for(const a of this.sql.exec("SELECT * FROM au WHERE st='open' AND ends<=? LIMIT 50",now).toArray()){ this.sql.exec("UPDATE au SET st='done' WHERE id=?",a.id); const nm=String(a.card).split(':')[1]||'your card';
      if(a.bpid){ this.queue(a.pid,'pay',{n:Math.floor(a.bid*.95),why:`🔨 Sold ${nm} at auction to ${a.bname} for ${a.bid.toLocaleString()} coins`}); this.queue(a.bpid,'card',{id:a.card,why:`🔨 You won ${nm} at auction!`}); }
      else this.queue(a.pid,'card',{id:a.card,why:`No bids on ${nm}, so it came back to you`}); } }
  ftInit(){ if(this.ftOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS ft(wk TEXT, pid TEXT, name TEXT, picks TEXT, ts INTEGER, paid INTEGER, PRIMARY KEY(wk,pid))'); this.ftOk=1; }
  /* pay last week's fantasy prizes once, the first time anyone opens fantasy in a new week */
  async ftSettle(pool){ const prev=ftWeek(Date.now()-7*864e5); if(this.ftPaidWk===prev) return; if(await this.s.get('ftPaid:'+prev)){ this.ftPaidWk=prev; return; } await this.s.put('ftPaid:'+prev,1); this.ftPaidWk=prev;
    const rows=this.sql.exec('SELECT pid,name,picks FROM ft WHERE wk=?',prev).toArray().map(r=>{ let s=0; for(const p of JSON.parse(r.picks||'[]')){ const t=pool[p.k]; if(t) s+=Math.max(0,t.w-p.w0)*(FT_PTS[t.lg]||10); } return {...r,pts:s}; }).sort((a,b)=>b.pts-a.pts);
    const PR=[5000,3000,2000,1000,1000,1000,1000,1000,1000,1000], win=[];
    rows.forEach((r,i)=>{ const n=(r.pts>0?(PR[i]||0):0)+Math.min(2000,r.pts); if(n>0) this.queue(r.pid,'pay',{n,why:`🏆 Fantasy week results: ${r.pts} points, #${i+1} of ${rows.length}. +${n.toLocaleString()} coins!`}); if(i<10) win.push({name:r.name,pts:r.pts,prize:n}); });
    await this.s.put('ftWin',{wk:prev,top:win}); }
  lnInit(){ if(this.lnOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS ln(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, amt INTEGER, owe INTEGER, due INTEGER, st TEXT, ts INTEGER, seized TEXT)'); this.sql.exec('CREATE TABLE IF NOT EXISTS lnc(pid TEXT PRIMARY KEY, score INTEGER)'); this.lnOk=1; }
  lnOpen(pid){ this.lnInit(); return this.sql.exec("SELECT * FROM ln WHERE pid=? AND st='open'",pid).toArray()[0]||null; }
  /* current prices of everything a loan can be backed by (game stocks count at 80% because selling them lowers the price) */
  async lnPrices(){ if(this.lnP&&Date.now()-this.lnP.t<30000) return this.lnP; const g=async p=>{ try{ return await (await this.fetch(new Request('https://do'+p))).json(); }catch(e){ return {}; } };
    const [gs,rs,cr]=await Promise.all([g('/gs/quotes'),g('/rs/quotes'),g('/cr/quotes')]), P={gs:{},rs:{},cr:{},t:Date.now()};
    for(const x of gs.q||[]) P.gs[x.id]={px:x.price,n:(x.ic||'🎮')+' '+x.n}; for(const x of rs.q||[]) P.rs[x.s]={px:x.px,n:x.ic+' '+x.n}; for(const x of cr.q||[]) P.cr[x.s]={px:x.px,n:x.ic+' '+x.n}; this.lnP=P; return P; }
  async lnHold(pid){ const P=await this.lnPrices(), out=[]; for(const [k,tbl] of [['gs','gsh'],['rs','rsh'],['cr','crh']]){ try{ for(const r of this.sql.exec(`SELECT sym,qty FROM ${tbl} WHERE pid=? AND qty>0.00000001`,pid)){ const p=P[k][r.sym]; if(p&&p.px>0) out.push({k,sym:r.sym,qty:r.qty,px:p.px,n:p.n,val:p.px*r.qty*(k==='gs'?.8:1)}); } }catch(e){} } return out.sort((a,b)=>b.val-a.val); }
  /* overdue loans: the bank takes stocks/crypto worth what you owe plus a 10% penalty, biggest holdings first */
  async lnSettle(force){ const now=Date.now(); if(!force&&this.lnT&&now-this.lnT<60000) return; this.lnT=now; this.lnInit();
    for(const L of this.sql.exec("SELECT * FROM ln WHERE st='open' AND due<? LIMIT 20",now).toArray()){ const H=await this.lnHold(L.pid); let need=Math.ceil(L.owe*1.1); const took=[];
      for(const h of H){ if(need<=0) break; const unit=h.val/h.qty; let q=h.qty; if(h.val>need) q=h.k==='cr'?+(need/unit).toFixed(8):Math.ceil(need/unit); q=Math.min(q,h.qty);
        this.sql.exec(`UPDATE ${{gs:'gsh',rs:'rsh',cr:'crh'}[h.k]} SET qty=qty-?, cost=CASE WHEN qty-?<=0.00000001 THEN 0 ELSE cost*(qty-?)/qty END WHERE pid=? AND sym=?`,q,q,q,L.pid,h.sym); need-=q*unit; took.push(`${h.k==='cr'?(+q).toFixed(4):q} ${h.n}`); }
      this.sql.exec("UPDATE ln SET st='seized',seized=? WHERE id=?",took.join(', ').slice(0,500),L.id); this.sql.exec('INSERT INTO lnc(pid,score) VALUES(?,450) ON CONFLICT(pid) DO UPDATE SET score=MAX(300,score-150)',L.pid);
      this.queue(L.pid,'note',{title:'🏦 The Rival Bank took your stocks!',text:`You didn't pay back your loan (${L.owe.toLocaleString()} coins) in time, so the bank took: ${took.join(', ')||'nothing (you had nothing left)'}. Your credit score went down.`}); } }
  clInit(){ if(this.clOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS cln(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, tag TEXT, emo TEXT, leader TEXT, bank INTEGER, ts INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS clm(pid TEXT PRIMARY KEY, cid INTEGER, name TEXT, role TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS clmp(wk TEXT, pid TEXT, cid INTEGER, pts REAL, PRIMARY KEY(wk,pid))'); this.sql.exec('CREATE TABLE IF NOT EXISTS cll(id INTEGER PRIMARY KEY AUTOINCREMENT, cid INTEGER, ts INTEGER, txt TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS clc(id INTEGER PRIMARY KEY AUTOINCREMENT, cid INTEGER, ts INTEGER, pid TEXT, name TEXT, txt TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS clbh(id INTEGER PRIMARY KEY AUTOINCREMENT, cid INTEGER, ts INTEGER, who TEXT, kind TEXT, n INTEGER, after INTEGER)'); try{ this.sql.exec("ALTER TABLE cln ADD COLUMN color TEXT DEFAULT ''"); }catch(e){} try{ this.sql.exec("ALTER TABLE cln ADD COLUMN bst TEXT DEFAULT '{}'"); }catch(e){} try{ this.sql.exec("ALTER TABLE cln ADD COLUMN pin TEXT DEFAULT ''"); }catch(e){}
    this.sql.exec('CREATE TABLE IF NOT EXISTS clt(cid INTEGER, k TEXT, ts INTEGER, txt TEXT, PRIMARY KEY(cid,k))'); this.sql.exec('CREATE TABLE IF NOT EXISTS clci(pid TEXT, day INTEGER, cid INTEGER, PRIMARY KEY(pid,day))');
    for(const c of ["dsc TEXT DEFAULT ''","recruit INTEGER DEFAULT 0","goal TEXT DEFAULT ''","goalN INTEGER DEFAULT 0"]) try{ this.sql.exec('ALTER TABLE cln ADD COLUMN '+c); }catch(e){}
    this.sql.exec('CREATE TABLE IF NOT EXISTS clq(cid INTEGER, wk TEXT, PRIMARY KEY(cid,wk))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS clx(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, prize INTEGER, start INTEGER, ends INTEGER, base TEXT, fin TEXT, st TEXT, win TEXT, ts INTEGER)'); this.clOk=1; }
  /* clan trophies: won once, kept forever */
  clTro(cid,k,txt){ try{ const r=this.sql.exec('INSERT OR IGNORE INTO clt(cid,k,ts,txt) VALUES(?,?,?,?)',cid,k,Date.now(),txt); if(r.rowsWritten) this.sql.exec('INSERT INTO cll(cid,ts,txt) VALUES(?,?,?)',cid,Date.now(),'🏆 New trophy: '+txt); }catch(e){} }
  clBst(cid){ try{ return JSON.parse((this.sql.exec('SELECT bst FROM cln WHERE id=?',cid).toArray()[0]||{}).bst||'{}')||{}; }catch(e){ return {}; } }
  /* the clan a player is in, with its active shop boosts and mining-pool bonus (+2% for every other member who collected mining today, up to +20%) */
  clOf(pid){ try{ this.clInit(); const r=this.sql.exec('SELECT cid FROM clm WHERE pid=?',pid).toArray()[0]; if(!r) return null; const b=this.clBst(r.cid), now=Date.now(), day=Math.floor((now-5*3600e3)/864e5);
    let pool=0; for(const m of this.sql.exec('SELECT c.rigs FROM clm m JOIN crr c ON c.pid=m.pid WHERE m.cid=? AND m.pid<>?',r.cid,pid)){ try{ if((JSON.parse(m.rigs||'{}')._sd||0)>=day) pool++; }catch(e){} }
    return {cid:r.cid,mine:(b.mine||0)>now,war:(b.war||0)>now,gym:(b.gym||0)>now,pool:Math.min(10,pool)}; }catch(e){ return null; } }
  /* clan bank history: every coin in or out (kind: in, out, bonus, prize, close) */
  clBH(cid,who,kind,n){ const b=(this.sql.exec('SELECT bank FROM cln WHERE id=?',cid).toArray()[0]||{bank:0}).bank; this.sql.exec('INSERT INTO clbh(cid,ts,who,kind,n,after) VALUES(?,?,?,?,?,?)',cid,Date.now(),String(who||'').slice(0,24),kind,Math.round(n),b);
    if(Math.random()<.03) this.sql.exec('DELETE FROM clbh WHERE id<(SELECT MAX(id)-30000 FROM clbh)'); if(Math.abs(n)>=100000&&kind!=='bonus') this.bigAlert('',who,`🏦 Clan bank ${kind==='in'?'deposit':kind==='out'?'payout':kind}: ${Math.round(n).toLocaleString()} (bank now ${b.toLocaleString()})`,n); }
  /* weekly play-time prize: the 3 players with the most minutes each week win coins (the owner sets the prizes in HQ) */
  ptInit(){ if(this.ptOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS ptw(wk TEXT, pid TEXT, name TEXT, secs REAL, PRIMARY KEY(wk,pid))'); this.ptOk=1; }
  ptAdd(pid,name,sec){ try{ this.ptInit(); this.sql.exec('INSERT INTO ptw(wk,pid,name,secs) VALUES(?,?,?,?) ON CONFLICT(wk,pid) DO UPDATE SET secs=secs+excluded.secs,name=excluded.name',ftWeek(Date.now()),pid,name,sec); }catch(e){} }
  async ptCfg(){ return (await this.s.get('ptPrize'))||{on:true,p:[5000,3000,2000]}; }
  ptTop(wk,n){ this.ptInit(); const own=this.ownerPids||new Set(); return this.sql.exec('SELECT pid,name,secs FROM ptw WHERE wk=? ORDER BY secs DESC LIMIT ?',wk,n+8).toArray().filter(r=>!own.has(r.pid)).slice(0,n); }
  async ptSettle(){ const prev=ftWeek(Date.now()-7*864e5); if(this.ptPaidWk===prev) return; this.ptPaidWk=prev; if(await this.s.get('ptPaid:'+prev)) return; await this.s.put('ptPaid:'+prev,1);
    const cfg=await this.ptCfg(); if(!cfg.on) return; const top=this.ptTop(prev,3).filter(r=>r.secs>=600), win=[];
    top.forEach((r,i)=>{ const n=Math.max(0,Math.floor(+cfg.p[i]||0)); if(!n) return; win.push({name:r.name,min:Math.round(r.secs/60),prize:n}); this.queue(r.pid,'pay',{n,why:`⏱ You came #${i+1} in last week's play-time prize with ${Math.round(r.secs/60).toLocaleString()} minutes!`}); });
    await this.s.put('ptWin',{wk:prev,top:win}); }
  /* PREMIUM: the owner hands it out in HQ after a player pays in person. tier 1 = ⭐ Star (25¢), tier 2 = 💎 Diamond (50¢) */
  prInit(){ if(this.prOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS prem(pid TEXT PRIMARY KEY, name TEXT, tier INTEGER, until INTEGER, ts INTEGER, days INTEGER DEFAULT 0)'); this.sql.exec('CREATE TABLE IF NOT EXISTS pchest(pid TEXT, day INTEGER, n INTEGER, PRIMARY KEY(pid,day))'); this.sql.exec('CREATE TABLE IF NOT EXISTS preq(pid TEXT PRIMARY KEY, name TEXT, tier INTEGER, note TEXT, ts INTEGER, st TEXT)'); try{ this.sql.exec('ALTER TABLE preq ADD COLUMN fr TEXT'); }catch(e){} this.sql.exec('CREATE TABLE IF NOT EXISTS prpay(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, name TEXT, tier INTEGER, cents INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS pweek(pid TEXT, wk TEXT, n INTEGER, PRIMARY KEY(pid,wk))'); this.prOk=1; }
  premOf(pid){ try{ this.prInit(); const r=this.sql.exec('SELECT tier,until,ts,days FROM prem WHERE pid=?',pid).toArray()[0]; if(!r||!r.tier) return null; if(r.until&&r.until<Date.now()) return null; return {t:r.tier,until:r.until||0,since:r.ts,days:this.sql.exec('SELECT COUNT(*) n FROM pchest WHERE pid=?',pid).toArray()[0]?.n||0}; }catch(e){ return null; } }
  /* weekly strongest lifter: the 3 players with the most strength this week win coins (same prizes setting style as play time) */
  stInit(){ if(this.stOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS strw(wk TEXT, pid TEXT, name TEXT, st REAL, PRIMARY KEY(wk,pid))'); this.stOk=1; }
  stAdd(pid,name,st){ try{ this.stInit(); this.sql.exec('INSERT INTO strw(wk,pid,name,st) VALUES(?,?,?,?) ON CONFLICT(wk,pid) DO UPDATE SET st=MAX(st,excluded.st),name=excluded.name',ftWeek(Date.now()),pid,name,st); }catch(e){} }
  stTop(wk,n){ this.stInit(); const own=this.ownerPids||new Set(); return this.sql.exec('SELECT pid,name,st FROM strw WHERE wk=? ORDER BY st DESC LIMIT ?',wk,n+8).toArray().filter(r=>!own.has(r.pid)).slice(0,n); }
  async stCfg(){ return (await this.s.get('stPrize'))||{on:true,p:[5000,3000,2000]}; }
  async stSettle(){ const prev=ftWeek(Date.now()-7*864e5); if(this.stPaidWk===prev) return; this.stPaidWk=prev; if(await this.s.get('stPaid:'+prev)) return; await this.s.put('stPaid:'+prev,1);
    const cfg=await this.stCfg(); if(!cfg.on) return; const win=[]; this.stTop(prev,3).forEach((r,i)=>{ const n=Math.max(0,Math.floor(+cfg.p[i]||0)); if(!n) return; win.push({name:r.name,st:r.st,prize:n}); this.queue(r.pid,'pay',{n,why:`💪 You were #${i+1} strongest lifter last week!`}); }); await this.s.put('stWin',{wk:prev,top:win}); }
  /* hourly airdrop: once an hour, one random player who is on right now gets free coins */
  async airdrop(){ const H=Math.floor(Date.now()/36e5); if(this.adH===H) return; this.adH=H; if((await this.s.get('adH'))===H) return; await this.s.put('adH',H);
    const now=Date.now(), own=this.ownerPids||new Set(), on=[...(this.live||new Map()).entries()].filter(([p,t])=>now-t<60000&&!own.has(p)).map(([p])=>p); if(!on.length) return;
    const pool=on.flatMap(x=>this.premOf(x)?[x,x]:[x]), p=pool[Math.floor(Math.random()*pool.length)], n=[200,300,500,750,1000][Math.floor(Math.random()*5)], nm=(this.sql.exec('SELECT name FROM pl WHERE pid=?',p).toArray()[0]||{}).name||'Someone';
    this.queue(p,'pay',{n,why:`🎁 HOURLY AIRDROP! You were picked out of ${on.length} player${on.length>1?'s':''} online!`}); await this.s.put('adLast',{name:nm,n,ts:now,of:on.length}); const AL=(await this.s.get('adL'))||[]; AL.unshift({name:nm,n,ts:now,of:on.length}); await this.s.put('adL',AL.slice(0,48)); }
  /* weekly coin lottery: buy tickets (coins are taken on the player's device), one winner per week takes the whole pot */
  lotInit(){ if(this.lotOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS lot(wk TEXT, pid TEXT, name TEXT, n INTEGER, PRIMARY KEY(wk,pid))'); this.lotOk=1; }
  async lotCfg(){ return Object.assign({on:true,price:100,seed:5000,max:50,minP:3},(await this.s.get('lotCfg'))||{}); }
  async lotCarry(){ return (await this.s.get('lotCarry'))||0; }
  async lotSettle(){ const wk=ftWeek(Date.now()); if(this.lotW===wk) return; this.lotW=wk; const done=await this.s.get('lotDone'); if(done===wk) return; this.lotInit();
    const prev=this.sql.exec('SELECT DISTINCT wk FROM lot WHERE wk<? ORDER BY wk DESC LIMIT 1',wk).toArray()[0]; await this.s.put('lotDone',wk); if(!prev) return;
    const rows=this.sql.exec('SELECT pid,name,n FROM lot WHERE wk=?',prev.wk).toArray(), cfg=await this.lotCfg(), tix=rows.reduce((a,r)=>a+r.n,0); if(!tix) return;
    const carry=await this.lotCarry(), pot=cfg.seed+carry+tix*cfg.price;
    /* jackpot rollover: with fewer than 3 players nobody wins, and the whole pot rolls into next week */
    if(rows.length<(cfg.minP||3)){ await this.s.put('lotCarry',Math.min(5e6,pot)); const H=(await this.s.get('lotH'))||[]; H.unshift({wk:prev.wk,name:'',roll:1,n:0,tix,pot,players:rows.length}); await this.s.put('lotH',H.slice(0,30));
      for(const r of rows) this.queue(r.pid,'note',{title:'🎟️ Lottery rolled over!',text:`Only ${rows.length} player${rows.length>1?'s':''} bought tickets last week, so nobody won. The ${pot.toLocaleString()} coin pot rolls into this week's jackpot!`}); return; }
    await this.s.put('lotCarry',0); let x=Math.random()*tix, w=rows[0]; for(const r of rows){ x-=r.n; if(x<0){ w=r; break; } }
    this.queue(w.pid,'pay',{n:pot,why:`🎟️ YOU WON THE WEEKLY LOTTERY! Your ${w.n} ticket${w.n>1?'s':''} beat ${tix} tickets. +${pot.toLocaleString()} coins!`}); this.queue(w.pid,'msg',{title:'🎟️ You won the lottery!',text:`You won the whole pot: ${pot.toLocaleString()} coins!`});
    const H=(await this.s.get('lotH'))||[]; H.unshift({wk:prev.wk,name:w.name,n:w.n,tix,pot,players:rows.length}); await this.s.put('lotH',H.slice(0,30)); }
  /* profile extras: about me, favorite game, frame, banner, pinned badges, views, likes, follows */
  pfInit(){ if(this.pfOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS pfx(pid TEXT PRIMARY KEY, about TEXT, fav TEXT, frame TEXT, banner TEXT, pins TEXT, own TEXT, views INTEGER DEFAULT 0)'); this.sql.exec('CREATE TABLE IF NOT EXISTS pfl(pid TEXT, liker TEXT, day INTEGER, PRIMARY KEY(pid,liker,day))'); this.sql.exec('CREATE TABLE IF NOT EXISTS fol(pid TEXT, tgt TEXT, ts INTEGER, PRIMARY KEY(pid,tgt))'); try{ this.sql.exec('ALTER TABLE pfx ADD COLUMN av TEXT'); }catch(e){} /* avatar code for profile pages */ this.pfOk=1; }
  pfGet(pid){ this.pfInit(); const r=this.sql.exec('SELECT about,fav,frame,banner,pins,own,views,av FROM pfx WHERE pid=?',pid).toArray()[0]||{}; let pins=[], own=[]; try{ pins=JSON.parse(r.pins||'[]'); own=JSON.parse(r.own||'[]'); }catch(e){} return {about:r.about||'',fav:r.fav||'',frame:r.frame||'',banner:r.banner||'',pins,own,views:r.views||0,av:r.av||''}; }
  /* player profile: public info anyone can see by tapping a name */
  async profile(u){ const r=this.sql.exec('SELECT pid,name,first,last,secs FROM pl WHERE lower(name)=lower(?) ORDER BY last DESC LIMIT 1',String(u||'').slice(0,24)).toArray()[0]; if(!r) return null; const wk=ftWeek(Date.now()), own=this.ownerPids&&this.ownerPids.has(r.pid);
    let clan=null; try{ this.clInit(); const m=this.sql.exec('SELECT m.cid,c.name,c.tag,c.emo,c.leader FROM clm m JOIN cln c ON c.id=m.cid WHERE m.pid=?',r.pid).toArray()[0]; if(m){ const ap=this.sql.exec('SELECT COALESCE(SUM(pts),0) p FROM clmp WHERE cid=?',m.cid).one().p; clan={id:m.cid,name:m.name,tag:m.tag,emo:m.emo,lv:clLevel(ap),lead:m.leader===r.pid}; } }catch(e){}
    let wmin=0, st=0, mlv=0; try{ this.ptInit(); wmin=Math.round(((this.sql.exec('SELECT secs FROM ptw WHERE wk=? AND pid=?',wk,r.pid).toArray()[0]||{}).secs||0)/60); }catch(e){} try{ this.stInit(); st=(this.sql.exec('SELECT MAX(st) s FROM strw WHERE pid=?',r.pid).one().s)||0; }catch(e){}
    try{ const c=this.sql.exec('SELECT rigs FROM crr WHERE pid=?',r.pid).toArray()[0]; if(c) mlv=Math.min(15,Math.floor(Math.log2((JSON.parse(c.rigs||'{}')._xp||0)/5000+1))); }catch(e){}
    const pw=(await this.s.get('ptWin'))||{}, sw=(await this.s.get('stWin'))||{}, mins=Math.round((r.secs||0)/60), B=[];
    if(own) B.push(['👑','Owner']); { const pr=this.premOf(r.pid); if(pr) B.push(pr.t>=2?['💎','Diamond Premium']:['⭐','Star Premium']); } if(clan&&clan.lead) B.push(['🛡️','Clan leader']); try{ const rb=(this.sql.exec('SELECT n FROM preb WHERE pid=?',r.pid).toArray()[0]||{}).n||0; if(rb>0) B.push(['⭐',`Gym prestige ×${rb}`]); }catch(e){} if((pw.top||[]).some(x=>x.name===r.name)) B.push(['⏱','Play-time winner']); if((sw.top||[]).some(x=>x.name===r.name)) B.push(['💪','Strongest lifter']);
    if(mlv>=5) B.push(['⛏️','Pro miner']); if(mins>=6000) B.push(['🔥','100+ hours played']); else if(mins>=600) B.push(['⏰','10+ hours played']); if(r.first&&Date.now()-r.first>30*864e5) B.push(['📅','Veteran (30+ days)']);
    const X=this.pfGet(r.pid), pr=this.premOf(r.pid), likes=this.sql.exec('SELECT COUNT(*) n FROM pfl WHERE pid=?',r.pid).one().n, fols=this.sql.exec('SELECT COUNT(*) n FROM fol WHERE tgt=?',r.pid).one().n, game=(this.sql.exec('SELECT game FROM pl WHERE pid=?',r.pid).toArray()[0]||{}).game||'';
    return {name:r.name,first:r.first,last:r.last,online:Date.now()-r.last<90000,mins,wmin,st,mlv,clan,badges:B.map(([i,t])=>({i,t})),about:X.about,fav:X.fav,av:X.av,frame:X.frame,banner:X.banner,pins:X.pins,views:X.views,likes,fols,prem:pr?pr.t:0,playing:Date.now()-r.last<90000?game:'',_pid:r.pid}; }
  /* owner alert when coins move by 100,000 or more */
  bigAlert(pid,name,what,n){ try{ if(!this.baOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS balert(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, pid TEXT, name TEXT, what TEXT, n INTEGER)'); this.baOk=1; }
    this.sql.exec('INSERT INTO balert(ts,pid,name,what,n) VALUES(?,?,?,?,?)',Date.now(),pid||'',String(name||'').slice(0,24),String(what).slice(0,200),Math.round(n)); if(Math.random()<.03) this.sql.exec('DELETE FROM balert WHERE id<(SELECT MAX(id)-3000 FROM balert)');
    for(const op of (this.ownerPids||new Set())) this.queue(op,'bigcoin',{name,what,n:Math.round(n)}); }catch(e){} }
  /* each clan's all-time points (used for contests: score = points now minus points when the contest started) */
  clTot(){ const o={}; for(const r of this.sql.exec('SELECT cid,SUM(pts) p FROM clmp GROUP BY cid').toArray()) o[r.cid]=r.p||0; return o; }
  clBoard(x){ const base=JSON.parse(x.base||'{}'), fin=x.st!=='open'&&x.fin?JSON.parse(x.fin):null, now=fin||this.clTot(); return this.sql.exec('SELECT id,name,tag,emo FROM cln').toArray().map(c=>({id:c.id,name:c.name,tag:c.tag,emo:c.emo,pts:Math.max(0,Math.round((now[c.id]||0)-(base[c.id]||0)))})).sort((a,b)=>b.pts-a.pts).slice(0,30); }
  /* 1 clan point per minute a member plays a game (counted from the 15-second heartbeats of a visible tab) */
  clBeat(pid,game){ if(!game||game==='index'||game==='home') return; const now=Date.now(), mp=this.clB||(this.clB=new Map()), lt=mp.get(pid)||0; if(now-lt<12000) return; mp.set(pid,now); if(now-lt>40000) return;
    this.clInit(); const r=this.sql.exec('SELECT cid FROM clm WHERE pid=?',pid).toArray()[0]; if(!r) return; this.sql.exec('INSERT INTO clmp(wk,pid,cid,pts) VALUES(?,?,?,?) ON CONFLICT(wk,pid) DO UPDATE SET pts=pts+excluded.pts,cid=excluded.cid',ftWeek(now),pid,r.cid,Math.min(.67,(now-lt)/60000)*((this.clBst(r.cid).war||0)>now?1.5:1)); }
  async clSettle(){ const prev=ftWeek(Date.now()-7*864e5); if(this.clPaidWk===prev) return; if(await this.s.get('clPaid:'+prev)){ this.clPaidWk=prev; return; } await this.s.put('clPaid:'+prev,1); this.clPaidWk=prev;
    const R=this.sql.exec('SELECT cid,SUM(pts) p FROM clmp WHERE wk=? GROUP BY cid ORDER BY p DESC LIMIT 3',prev).toArray(), win=[];
    R.forEach((r,i)=>{ const c=this.sql.exec('SELECT name,emo FROM cln WHERE id=?',r.cid).toArray()[0]; if(!c||r.p<1) return; win.push({name:c.emo+' '+c.name,pts:Math.round(r.p),prize:CL_PRIZE[i]});
      this.clInit(); this.clTro(r.cid,'war:'+prev,`${['🥇','🥈','🥉'][i]} #${i+1} in the clan war (week of ${prev})`);
      for(const mb of this.sql.exec('SELECT pid FROM clm WHERE cid=?',r.cid).toArray()) this.queue(mb.pid,'pay',{n:CL_PRIZE[i],why:`🛡️ Your clan ${c.name} came #${i+1} in the clan war! +${CL_PRIZE[i].toLocaleString()} coins`}); });
    await this.s.put('clWin',{wk:prev,top:win}); }
  /* the owner can stop some players from giving coins to others (gifts, clan bank payouts, coins in trades) */
  async noGift(pid,name){ const L=((await this.s.get('noGift'))??NOGIFT0).map(x=>String(x).toLowerCase()); if(!L.length) return false; if(L.includes(String(name||'').trim().toLowerCase())) return true;
    const r=this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]; return !!(r&&L.includes(String(r.name||'').trim().toLowerCase())); }
  tpInit(){ if(this.tpOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS tp(id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, aname TEXT, b TEXT, bname TEXT, give TEXT, want TEXT, st TEXT, ts INTEGER)'); this.tpOk=1; }
  /* trade offers expire after 2 days and the sender gets their side back */
  tpSettle(){ const now=Date.now(); if(this.tpT&&now-this.tpT<60000) return; this.tpT=now; this.tpInit(); for(const t of this.sql.exec("SELECT * FROM tp WHERE st='open' AND ts<? LIMIT 50",now-2*864e5).toArray()){ const G=JSON.parse(t.give); this.sql.exec("UPDATE tp SET st='expired' WHERE id=?",t.id); this.queue(t.a,'cards',{ids:G.cards,n:G.coins,why:`Your trade offer to ${t.bname} expired, so your side came back`}); } }
  shInit(){ if(this.shOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS shp(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, item TEXT, price INTEGER, st TEXT, ts INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS sho(pid TEXT PRIMARY KEY, title TEXT, emo TEXT)'); this.shOk=1; }
  ctInit(){ if(this.ctOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS ctc(pid TEXT, k TEXT, qty INTEGER, PRIMARY KEY(pid,k))'); this.sql.exec('CREATE TABLE IF NOT EXISTS cto(k TEXT, ts INTEGER)'); this.ctOk=1; }
  /* "wild" markets (owner's request, Dec 2026): on top of the real price, every coin and stock takes a big random step every 30 seconds.
     Each one gets its own daily limits, picked fresh every day (Toronto time): up to 1.5×–10× above and 1.5×–7.5× below that day's opening level,
     never past 10× up or 7.5× down. A gentle pull back toward the real price keeps it from drifting off forever over many days. */
  async wild(group,syms){ const STEP=30000, now=Date.now(), k=Math.floor(now/STEP), OFF=-5*3600e3, dayOf=t=>Math.floor((t+OFF)/864e5);
    let W=this['wild_'+group]; if(!W){ W=(await this.s.get('wild:'+group))||{k,s:{}}; this['wild_'+group]=W; }
    const hr=(t)=>{ let h=2166136261; for(const ch of t) h=Math.imul(h^ch.charCodeAt(0),16777619); return ((h>>>0)%100000)/100000; };   /* same limits all day, even after a restart */
    const caps=(sy,d)=>({up:+(1.5+hr(sy+'u'+d)*8.5).toFixed(2),dn:+(1.5+hr(sy+'d'+d)*6).toFixed(2)});
    let dirty=false; for(const sy of syms) if(!W.s[sy]){ const d=dayOf(now), c=caps(sy,d); W.s[sy]={x:0,x0:0,day:d,up:c.up,dn:c.dn,f:[1],h:[]}; dirty=true; }
    const gauss=()=>{ let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
    const n=Math.max(0,Math.min(k-(W.k||k),3000));
    for(let i=1;i<=n;i++){ const t=(k-n+i)*STEP, d=dayOf(t);
      for(const sy of syms){ const st=W.s[sy]; if(!st) continue;
        if(st.day!==d){ st.day=d; st.x0=st.x; const c=caps(sy,d); st.up=c.up; st.dn=c.dn; }
        let dx=.03*gauss()-.0004*st.x; if(Math.random()<.004) dx+=(Math.random()<.5?-1:1)*(.1+Math.random()*.3);   /* now and then a sudden jump */
        const lo=st.x0-Math.log(st.dn), hi=st.x0+Math.log(st.up); let x=st.x+dx; if(x>hi) x=hi-(x-hi); if(x<lo) x=lo+(lo-x); st.x=Math.max(lo,Math.min(hi,x));
        st.f.push(+Math.exp(st.x).toFixed(5)); if(st.f.length>120) st.f.splice(0,st.f.length-120);
        if((k-n+i)%10===0){ st.h.push([t,+Math.exp(st.x).toFixed(5)]); if(st.h.length>300) st.h.splice(0,st.h.length-300); } } }
    W.k=k; if(n>0||dirty){ try{ await this.s.put('wild:'+group,W); }catch(e){} }
    return W.s; }
  wInit(){ if(this.wOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS warn(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, text TEXT, ts INTEGER, ack INTEGER DEFAULT 0, by TEXT)'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_warn ON warn(pid)'); this.wOk=1; }
  queue(pid,kind,data,ts){ this.sql.exec('INSERT INTO cmd(pid,kind,data,ts) VALUES(?,?,?,?)',pid,kind,JSON.stringify(data||{}),ts||Date.now()); }
  banFor(pid,iph,name,fp){ const now=Date.now(); for(const k of ['p:'+pid,'n:'+String(name||'').toLowerCase(),...(fp?['f:'+fp]:[])]){ const r=this.sql.exec('SELECT reason,until FROM sban WHERE k=?',k).toArray()[0]; if(r&&(r.until===0||r.until>now)) return {reason:r.reason||'',until:r.until}; } return null; }
  async state(){ try{ await this.runSched(); }catch(e){} const poll=await this.s.get('poll'); return { poll: poll&&poll.open?{id:poll.id,q:poll.q,opts:poll.opts}:null, ann: await this.s.get('ann')||null, ov: await this.s.get('ov')||[], settings: await (async()=>{ const st=await this.s.get('settings')||{}, a=autoEv(Date.now()), ev={}; return {...st,wev:a.f,wevN:[...a.names,...Object.keys(EV_NAMES).filter(k=>ev[k]&&!a.f[k]).map(k=>EV_NAMES[k])]}; })(), tourneys: await this.s.get('tourneys')||[] }; }
  /* ---- daily play time + daily challenge ---- */
  day(){ try{ return new Date().toLocaleDateString('en-CA',{timeZone:'America/Toronto'}); }catch(e){ return new Date().toISOString().slice(0,10); } }
  promoInit(){ if(this.prOk2) return; this.sql.exec('CREATE TABLE IF NOT EXISTS promo(code TEXT PRIMARY KEY, coins INTEGER, uses INTEGER, used INTEGER, ends INTEGER, note TEXT, ts INTEGER, off INTEGER DEFAULT 0)'); this.sql.exec('CREATE TABLE IF NOT EXISTS promor(code TEXT, pid TEXT, name TEXT, ts INTEGER, PRIMARY KEY(code,pid))'); this.prOk2=1; }
  rulesInit(){ if(this.ruOk) return; this.sql.exec('CREATE TABLE IF NOT EXISTS rulesok(id TEXT, pid TEXT, ts INTEGER, PRIMARY KEY(id,pid))'); this.ruOk=1; }
  /* HQ scheduled changes: each one is a settings change (e.g. 2x coins on, maintenance off) that switches itself on at its time */
  async runSched(){ const now=Date.now(); if(this.schedNext&&now<this.schedNext) return; const L=(await this.s.get('xsched'))||[], due=L.filter(x=>x.at<=now); this.schedNext=Math.min(now+30000,...L.filter(x=>x.at>now).map(x=>x.at));
    if(!due.length) return; await this.s.put('xsched',L.filter(x=>x.at>now)); const done=(await this.s.get('xschedDone'))||[];
    for(const d of due){ try{ await this.fetch(new Request('https://do/admin',{method:'POST',headers:{'content-type':'application/json','x-admin-role':'full'},body:JSON.stringify({op:'settings',patch:d.patch})})); done.push({label:d.label,at:d.at,ran:now}); }catch(e){} }
    await this.s.put('xschedDone',done.slice(-40)); }
  async board(d){ const m=(await this.s.get('pt:'+d))||{}; return Object.entries(m).map(([pid,v])=>({pid,name:v.n,s:Math.round(v.s)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s); }
  async prevDay(d){ const days=(await this.s.get('ptDays'))||[]; const i=days.indexOf(d); return i>0?days[i-1]:(i<0&&days.length?days[days.length-1]:null); }
  async trackDay(d){ const days=(await this.s.get('ptDays'))||[]; if(days.includes(d)) return; days.push(d); while(days.length>10){ const old=days.shift(); await this.s.delete('pt:'+old); } await this.s.put('ptDays',days); }
  async addAch(pid,e){ const k='ach:'+pid, a=(await this.s.get(k))||[]; a.push({ts:Date.now(),...e}); await this.s.put(k,a.slice(-100)); }
  async archiveChal(){ const c=await this.s.get('chal'); if(!c) return; const h=(await this.s.get('chalHist'))||[]; h.push({day:c.day,game:c.game,goal:c.goal,winner:c.winner?c.winner.name:null,prize:c.pick?c.pick.prize:null}); await this.s.put('chalHist',h.slice(-30)); }
  async fetch(req){ this.ensureIx(); this.useTick('req'); if(new URL(req.url).pathname==='/play') this.useTick('beat');
    const url=new URL(req.url);
    const cleanPid=v=>String(v||'').replace(/[^a-z0-9]/gi,'').slice(0,24), cleanName=v=>String(v||'').replace(/[<>]/g,'').trim().slice(0,20)||'Player';

    /* ---------- Arcade Clips (the video feed) ---------- */
    if(url.pathname.startsWith('/feed/')){ const set=(await this.s.get('settings'))||{}, now=Date.now(), bad=t=>CHAT_BAD.some(r=>{ r.lastIndex=0; return r.test(t); });
      if(url.pathname.startsWith('/feed/media/')){ const id=+url.pathname.split('/').pop(), p=this.sql.exec('SELECT mime,size,nchunk,st FROM fpost WHERE id=?',id).toArray()[0]; if(!p||p.st==='gone') return new Response('Not found',{status:404,headers:CORS});
        const CH=1048576, rg=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||''); let a=0, b=p.size-1; if(rg){ if(rg[1]!=='') a=+rg[1]; if(rg[2]!=='') b=Math.min(p.size-1,+rg[2]); else b=Math.min(p.size-1,a+4*CH-1); if(rg[1]===''&&rg[2]!==''){ a=Math.max(0,p.size-+rg[2]); b=p.size-1; } }
        if(a>b||a>=p.size) return new Response(null,{status:416,headers:{...CORS,'content-range':`bytes */${p.size}`}});
        const out=new Uint8Array(b-a+1); let o=0; for(let i=Math.floor(a/CH);i<=Math.floor(b/CH);i++){ const r=this.sql.exec('SELECT d FROM fblob WHERE post=? AND i=?',id,i).toArray()[0]; if(!r) break; const d=new Uint8Array(r.d), s0=i*CH, from=Math.max(a,s0)-s0, to=Math.min(b,s0+d.length-1)-s0; out.set(d.subarray(from,to+1),o); o+=to-from+1; }
        return new Response(out,{status:rg?206:200,headers:{...CORS,'content-type':p.mime,'accept-ranges':'bytes','content-length':String(out.length),...(rg?{'content-range':`bytes ${a}-${b}/${p.size}`}:{}),'cache-control':'public,max-age=86400'}}); }
      if(req.method==='OPTIONS') return new Response(null,{headers:CORS});
      const iph=(await sha('rr-ip:'+(req.headers.get('cf-connecting-ip')||'?'))).slice(0,24);
      /* player movies: chunked upload (8 MB parts) so long videos fit; always waits for the owner to approve */
      if(url.pathname==='/feed/mvstart'||url.pathname==='/feed/mvpart'||url.pathname==='/feed/mvdone'){ const pid=cleanPid(req.headers.get('x-pid')), name=cleanName(decodeURIComponent(req.headers.get('x-name')||''));
        if(pid.length<8) return J({err:'bad'},400); if(set.feedOff||set.movieOff) return J({err:'off'}); if(this.banFor(pid,iph,name,'')||this.sql.exec('SELECT 1 FROM fban WHERE pid=?',pid).toArray().length) return J({err:'banned'});
        const MAXB=300e6, CH=1048576;
        if(url.pathname==='/feed/mvstart'){ const cap=decodeURIComponent(req.headers.get('x-cap')||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,80), mime=(req.headers.get('x-mime')||'').split(';')[0].toLowerCase(), size=+req.headers.get('x-size')||0;
          if(!/^video\/(mp4|webm|quicktime)$/.test(mime)) return J({err:'type'}); if(!cap) return J({err:'title'}); if(bad(cap)) return J({err:'words'}); if(size<=0||size>MAXB) return J({err:'big',max:MAXB});
          if(this.sql.exec("SELECT COUNT(*) n FROM fpost WHERE pid=? AND kind='movie' AND ts>?",pid,now-864e5).one().n>=3) return J({err:'slow'});
          const used=this.sql.exec("SELECT COALESCE(SUM(size),0) n FROM fpost WHERE kind='movie' AND st<>'gone'").one().n; if(used+size>3e9) return J({err:'full'});
          this.sql.exec("INSERT INTO fpost(pid,name,kind,mime,size,cap,ts,st,nchunk) VALUES(?,?,'movie',?,?,?,?,'uploading',?)",pid,name,mime,size,cap,now,Math.ceil(size/CH));
          return J({ok:true,id:this.sql.exec('SELECT last_insert_rowid() id').one().id,part:8*CH}); }
        const id=+url.searchParams.get('id'), p=this.sql.exec('SELECT pid,size,st FROM fpost WHERE id=?',id).toArray()[0]; if(!p||p.pid!==pid||p.st!=='uploading') return J({err:'bad'},400);
        if(url.pathname==='/feed/mvpart'){ const at=+url.searchParams.get('at')||0, buf=new Uint8Array(await req.arrayBuffer()); if(at%CH||!buf.length||at+buf.length>p.size) return J({err:'bad'},400);
          for(let o=0;o<buf.length;o+=CH) this.sql.exec('INSERT OR REPLACE INTO fblob(post,i,d) VALUES(?,?,?)',id,(at+o)/CH,buf.subarray(o,Math.min(buf.length,o+CH))); return J({ok:true}); }
        const got=this.sql.exec('SELECT COUNT(*) n FROM fblob WHERE post=?',id).one().n; if(got<Math.ceil(p.size/CH)) return J({err:'missing',got});
        this.sql.exec("UPDATE fpost SET st='pending' WHERE id=?",id); return J({ok:true,id,st:'pending'}); }
      if(url.pathname==='/feed/movies'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid);
        const list=this.sql.exec("SELECT id,name,cap,ts,size FROM fpost WHERE kind='movie' AND st='ok' ORDER BY id DESC LIMIT 200").toArray();
        const mine=pid?this.sql.exec("SELECT id,cap,st,ts FROM fpost WHERE kind='movie' AND pid=? AND st IN ('pending','uploading','hidden') ORDER BY id DESC LIMIT 20",pid).toArray():[];
        const likes={}; for(const r of this.sql.exec("SELECT id,COUNT(*) n FROM flike WHERE id LIKE 'p:%' GROUP BY id").toArray()) likes[r.id]=r.n;
        return J({list,mine,likes,off:!!(set.feedOff||set.movieOff)}); }
      if(url.pathname==='/feed/upload'){ const pid=cleanPid(req.headers.get('x-pid')), name=cleanName(decodeURIComponent(req.headers.get('x-name')||'')), cap=decodeURIComponent(req.headers.get('x-cap')||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,200), mime=(req.headers.get('content-type')||'').split(';')[0].toLowerCase();
        if(pid.length<8) return J({err:'bad'},400); if(set.feedOff) return J({err:'off'}); if(this.banFor(pid,iph,name,'')||this.sql.exec('SELECT 1 FROM fban WHERE pid=?',pid).toArray().length) return J({err:'banned'});
        const kind=/^video\/(mp4|webm|quicktime)$/.test(mime)?'video':/^image\/(jpeg|png|gif|webp)$/.test(mime)?'image':''; if(!kind) return J({err:'type'}); if(cap&&bad(cap)) return J({err:'words'});
        if(this.sql.exec('SELECT COUNT(*) n FROM fpost WHERE pid=? AND ts>?',pid,now-3600000).one().n>=5) return J({err:'slow'});
        const buf=new Uint8Array(await req.arrayBuffer()), max=kind==='video'?20e6:6e6; if(!buf.length) return J({err:'empty'}); if(buf.length>max) return J({err:'big',max});
        const st=set.feedApprove===false?'ok':'pending'; this.sql.exec('INSERT INTO fpost(pid,name,kind,mime,size,cap,ts,st,nchunk) VALUES(?,?,?,?,?,?,?,?,?)',pid,name,kind,mime,buf.length,cap,now,st,Math.ceil(buf.length/1048576));
        const id=this.sql.exec('SELECT last_insert_rowid() id').one().id; for(let i=0;i*1048576<buf.length;i++) this.sql.exec('INSERT INTO fblob(post,i,d) VALUES(?,?,?)',id,i,buf.subarray(i*1048576,Math.min(buf.length,(i+1)*1048576)));
        return J({ok:true,id,st}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid);
      if(url.pathname==='/feed/list'){ const posts=this.sql.exec("SELECT id,name,kind,cap,ts FROM fpost WHERE st='ok' AND kind<>'movie' ORDER BY id DESC LIMIT 300").toArray().map(p=>({...p,id:'p:'+p.id}));
        const likes={}, coms={}; for(const r of this.sql.exec('SELECT id,COUNT(*) n FROM flike GROUP BY id').toArray()) likes[r.id]=r.n; for(const r of this.sql.exec('SELECT id,COUNT(*) n FROM fcom GROUP BY id').toArray()) coms[r.id]=r.n;
        const mine=pid?this.sql.exec('SELECT id FROM flike WHERE pid=?',pid).toArray().map(r=>r.id):[], pend=pid?this.sql.exec("SELECT COUNT(*) n FROM fpost WHERE pid=? AND st='pending'",pid).one().n:0;
        return J({posts,likes,coms,mine,hide:set.feedHide||[],approve:set.feedApprove!==false,off:!!set.feedOff,pend}); }
      if(pid.length<8) return J({err:'bad'},400); const id=String(m.id||'').replace(/[^a-z0-9:]/gi,'').slice(0,40); if(!id) return J({err:'bad'},400);
      if(url.pathname==='/feed/like'){ if(m.on) this.sql.exec('INSERT OR IGNORE INTO flike(id,pid) VALUES(?,?)',id,pid); else this.sql.exec('DELETE FROM flike WHERE id=? AND pid=?',id,pid); return J({ok:true,n:this.sql.exec('SELECT COUNT(*) n FROM flike WHERE id=?',id).one().n}); }
      if(url.pathname==='/feed/comments') return J({list:this.sql.exec('SELECT cid,name,text,ts FROM fcom WHERE id=? ORDER BY cid DESC LIMIT 100',id).toArray()});
      if(url.pathname==='/feed/comment'){ const name=cleanName(m.name), text=String(m.text||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,200); if(!text) return J({err:'empty'});
        if(this.banFor(pid,iph,name,'')||this.sql.exec('SELECT 1 FROM fban WHERE pid=?',pid).toArray().length) return J({err:'banned'}); if(bad(text)) return J({err:'words'});
        if(this.sql.exec('SELECT COUNT(*) n FROM fcom WHERE pid=? AND ts>?',pid,now-600000).one().n>=15) return J({err:'slow'});
        this.sql.exec('INSERT INTO fcom(id,pid,name,text,ts) VALUES(?,?,?,?,?)',id,pid,name,text,now); if(Math.random()<.02) this.sql.exec('DELETE FROM fcom WHERE cid<(SELECT MAX(cid)-20000 FROM fcom)'); return J({ok:true}); }
      if(url.pathname==='/feed/report'){ this.sql.exec('INSERT OR IGNORE INTO frep(id,pid,ts) VALUES(?,?,?)',id,pid,now); const n=this.sql.exec('SELECT COUNT(*) n FROM frep WHERE id=?',id).one().n;
        /* two reports and a player's post is hidden until an admin looks at it */ if(id.startsWith('p:')&&n>=2) this.sql.exec("UPDATE fpost SET st='hidden' WHERE id=? AND st='ok'",+id.slice(2)); return J({ok:true}); }
      return J({err:'unknown'},404); }
    /* how popular each game is: visits in the last 14 days that played it (cached 10 minutes) */
    /* network games (Games page): play counts, thumbs up/down and "not working" reports; 3 reports from different players hide a game for 30 days */
    if(url.pathname.startsWith('/net/')){ const H={...CORS,'content-type':'application/json'}, now=Date.now(), day=Math.floor(now/864e5);
      if(!this.netOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS netplay(id TEXT, day INTEGER, n INTEGER, PRIMARY KEY(id,day))'); this.sql.exec('CREATE TABLE IF NOT EXISTS netvote(id TEXT, pid TEXT, v INTEGER, PRIMARY KEY(id,pid))'); this.sql.exec('CREATE TABLE IF NOT EXISTS netrep(id TEXT, pid TEXT, ts INTEGER, PRIMARY KEY(id,pid))'); this.netOk=1; this.netSeen=new Map(); }
      if(url.pathname==='/net/stats'){ if(!this.netC||now-this.netC.t>300000){ const top=this.sql.exec('SELECT id,SUM(n) s FROM netplay WHERE day>=? GROUP BY id ORDER BY s DESC LIMIT 400',day-14).toArray().map(r=>[r.id,r.s]);
          const hide=this.sql.exec('SELECT id FROM netrep WHERE ts>? GROUP BY id HAVING COUNT(*)>=3',now-30*864e5).toArray().map(r=>r.id);
          const rate={}; for(const r of this.sql.exec('SELECT id,SUM(CASE WHEN v>0 THEN 1 ELSE 0 END) u,SUM(CASE WHEN v<0 THEN 1 ELSE 0 END) d FROM netvote GROUP BY id')) rate[r.id]=[r.u,r.d];
          this.netC={t:now,body:JSON.stringify({top,hide,rate})}; if(Math.random()<.05){ this.sql.exec('DELETE FROM netplay WHERE day<?',day-60); this.sql.exec('DELETE FROM netrep WHERE ts<?',now-30*864e5); } }
        return new Response(this.netC.body,{headers:{...H,'cache-control':'public, max-age=120'}}); }
      if(req.method!=='POST') return J({err:'method'},405);
      let m={}; try{ m=await req.json(); }catch(e){} const id0=String(m.id||'').toLowerCase(), id=/^\d{1,8}$/.test(id0)||/^(g[dp]|hg|pg|fm|dx|os):[a-z0-9_-]{1,90}$/.test(id0)?id0:'', pid=cleanPid(m.pid);
      if(!id||pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/net/play'){ const k=pid+':'+id+':'+day; if(!this.netSeen.has(k)){ if(this.netSeen.size>50000) this.netSeen.clear(); this.netSeen.set(k,1); this.sql.exec('INSERT INTO netplay(id,day,n) VALUES(?,?,1) ON CONFLICT(id,day) DO UPDATE SET n=n+1',id,day); } return J({ok:true}); }
      if(url.pathname==='/net/vote'){ const v=Math.sign(+m.v||0); if(v) this.sql.exec('INSERT INTO netvote(id,pid,v) VALUES(?,?,?) ON CONFLICT(id,pid) DO UPDATE SET v=excluded.v',id,pid,v); else this.sql.exec('DELETE FROM netvote WHERE id=? AND pid=?',id,pid);
        const r=this.sql.exec('SELECT SUM(CASE WHEN v>0 THEN 1 ELSE 0 END) u,SUM(CASE WHEN v<0 THEN 1 ELSE 0 END) d FROM netvote WHERE id=?',id).one(); this.netC=null; return J({ok:true,u:r.u||0,d:r.d||0}); }
      if(url.pathname==='/net/report'){ this.sql.exec('INSERT OR IGNORE INTO netrep(id,pid,ts) VALUES(?,?,?)',id,pid,now); this.netC=null; return J({ok:true}); }
      return J({err:'nf'},404); }
    /* Rival Runway: a daily theme; players enter an avatar look and rate each other's; yesterday's top 3 win coins */
    if(url.pathname.startsWith('/rw/')){ const now=Date.now(), ymd=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'}), day=ymd(now), yday=ymd(now-864e5);
      const THEMES=['Superhero','Beach Day','Sports Star','Winter Vibes','Cute but Spooky','Royal','Neon Party','Gamer','Space Explorer','Rockstar','Picture Day','Camping Trip','Rainbow','Detective','Top Chef','Pirate','Robot','Jungle Explorer','Movie Star','Pajama Party','Hip Hop','Cowboy','Under the Sea','Future Tech','Fancy Dinner','Gym Day','Art Class','Snow Day','Summer Camp','Champion'];
      const theme=d=>THEMES[Math.floor(Date.parse(d+'T12:00:00Z')/864e5)%THEMES.length];
      if(!this.rwOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS rw(day TEXT, pid TEXT, name TEXT, code TEXT, sum INTEGER DEFAULT 0, n INTEGER DEFAULT 0, ts INTEGER, PRIMARY KEY(day,pid))'); this.sql.exec('CREATE TABLE IF NOT EXISTS rwv(day TEXT, voter TEXT, pid TEXT, PRIMARY KEY(day,voter,pid))'); this.sql.exec('CREATE TABLE IF NOT EXISTS rwpaid(day TEXT PRIMARY KEY)');
        this.sql.exec('CREATE TABLE IF NOT EXISTS mdc(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, kind TEXT, k TEXT, n INTEGER, why TEXT, ts INTEGER)'); this.rwOk=1; }
      const top=d=>this.sql.exec('SELECT pid,name,code,sum,n,CAST(sum AS REAL)/n avg FROM rw WHERE day=? AND n>=3 ORDER BY avg DESC, n DESC LIMIT 10',d).toArray();
      if(!this.sql.exec('SELECT 1 FROM rwpaid WHERE day=?',yday).toArray().length){ this.sql.exec('INSERT OR IGNORE INTO rwpaid(day) VALUES(?)',yday); top(yday).slice(0,3).forEach((r,i)=>this.sql.exec('INSERT INTO mdc(pid,kind,k,n,why,ts) VALUES(?,?,?,?,?,?)',r.pid,'coins','',[300,200,100][i],'Rival Runway #'+(i+1)+' ('+theme(yday)+')',now)); }
      const pub=r=>({name:r.name,code:r.code,avg:Math.round(r.avg*10)/10,n:r.n});
      let m={}; if(req.method==='POST'){ try{ m=await req.json(); }catch(e){} } const pid=cleanPid(m.pid||url.searchParams.get('pid'));
      if(url.pathname==='/rw/state'){ const mine=pid?this.sql.exec('SELECT code,sum,n FROM rw WHERE day=? AND pid=?',day,pid).toArray()[0]:null;
        return J({day,theme:theme(day),next:theme(ymd(now+864e5)),entries:this.sql.exec('SELECT COUNT(*) n FROM rw WHERE day=?',day).one().n,mine:mine?{code:mine.code,avg:mine.n?Math.round(mine.sum/mine.n*10)/10:0,n:mine.n}:null,top:top(day).map(pub),yesterday:{theme:theme(yday),top:top(yday).slice(0,3).map(pub)}}); }
      if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/rw/submit'){ const code=String(m.code||''); if(!/^a1\.[0-9.]{1,40}~[a-z0-9_,]{0,120}$/i.test(code)) return J({err:'bad'},400);
        this.sql.exec('INSERT INTO rw(day,pid,name,code,ts) VALUES(?,?,?,?,?) ON CONFLICT(day,pid) DO UPDATE SET code=excluded.code,name=excluded.name',day,pid,cleanName(m.name),code,now); return J({ok:true}); }
      if(url.pathname==='/rw/next'){ const L=this.sql.exec('SELECT pid,name,code FROM rw WHERE day=? AND pid!=? AND pid NOT IN (SELECT pid FROM rwv WHERE day=? AND voter=?) ORDER BY RANDOM() LIMIT 6',day,pid,day,pid).toArray();
        return J({list:L.map(r=>({id:pubId(r.pid),name:r.name,code:r.code}))}); }
      if(url.pathname==='/rw/vote'){ const st=Math.round(+m.stars||0); if(st<1||st>5) return J({err:'bad'},400); const row=this.sql.exec('SELECT pid FROM rw WHERE day=?',day).toArray().find(r=>pubId(r.pid)===String(m.id)); if(!row||row.pid===pid) return J({err:'nf'},400);
        if(this.sql.exec('SELECT 1 FROM rwv WHERE day=? AND voter=? AND pid=?',day,pid,row.pid).toArray().length) return J({err:'voted'},400);
        this.sql.exec('INSERT INTO rwv(day,voter,pid) VALUES(?,?,?)',day,pid,row.pid); this.sql.exec('UPDATE rw SET sum=sum+?,n=n+1 WHERE day=? AND pid=?',st,day,row.pid); return J({ok:true}); }
      return J({err:'nf'},404); }
    /* Rival Market Day: weekend marketplace for shop items and cards. Coins and things move through "claims" the player's device picks up. */
    if(url.pathname.startsWith('/md/')){ const now=Date.now();
      if(!this.mdOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS mdl(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, kind TEXT, k TEXT, label TEXT, price INTEGER, auc INTEGER, bid INTEGER, bpid TEXT, bname TEXT, ends INTEGER, st TEXT, ts INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS mdc(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, kind TEXT, k TEXT, n INTEGER, why TEXT, ts INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS mdp(k TEXT, price INTEGER, ts INTEGER)'); this.mdOk=1; }
      /* schedule: 8:00 AM to 4:15 PM ET, open 20 minutes then closed 5, over and over. The owner can force it open or closed in HQ. */
      if(this.mdMode===undefined) this.mdMode=(await this.s.get('mdMode'))||'auto';
      const et=new Date(new Date(now).toLocaleString('en-US',{timeZone:'America/New_York'})), mins=et.getHours()*60+et.getMinutes()+et.getSeconds()/60, MIN=60000;
      const inDay=mins>=480&&mins<975, cyc=((mins-480)%25+25)%25, autoOpen=inDay&&cyc<20;
      const nextDay=()=>{ const d=new Date(et); d.setHours(8,0,0,0); if(mins>=480) d.setDate(d.getDate()+1); return now+(d-et); };
      const open=this.mdMode==='open'?true:this.mdMode==='closed'?false:autoOpen;
      const closeAt=Math.round(now+(cyc<20?(20-cyc):(45-cyc))*MIN), openAt=this.mdMode==='closed'?0:Math.round(inDay&&mins<955?now+(25-cyc)*MIN:nextDay());
      const claim=(pid,kind,k,n,why)=>this.sql.exec('INSERT INTO mdc(pid,kind,k,n,why,ts) VALUES(?,?,?,?,?,?)',pid,kind,k,n,why,now);
      /* settle: when the market is closed, auctions go to the top bidder and unsold things go back */
      if(!this.mdSet||now-this.mdSet>30000){ this.mdSet=now; for(const l of this.sql.exec("SELECT * FROM mdl WHERE st='open'"+(open?' AND ends<?':''),...(open?[now]:[])).toArray()){
          if(l.auc&&l.bpid){ claim(l.bpid,l.kind,l.k,1,'Won the auction: '+l.label); if(l.pid!=='house') claim(l.pid,'coins','',l.bid,'Sold at auction: '+l.label); this.sql.exec("UPDATE mdl SET st='sold',price=? WHERE id=?",l.bid,l.id); this.sql.exec('INSERT INTO mdp(k,price,ts) VALUES(?,?,?)',l.k,l.bid,now); }
          else { if(l.pid!=='house') claim(l.pid,l.kind,l.k,1,'Not sold, back to you: '+l.label); this.sql.exec("UPDATE mdl SET st='back' WHERE id=?",l.id); } } }
      /* the house puts 3 things up for auction every time the market opens */
      if(open&&this.mdHouse!==closeAt&&this.sql.exec("SELECT COUNT(*) n FROM mdl WHERE pid='house' AND st='open'").one().n===0){ this.mdHouse=closeAt;
        const POOL=[['item','crown','👑 Gold crown',900],['item','caperoyal','Royal cape',700],['item','petrobo','Robo Dog pet',700],['item','petshark','Sky Shark pet',1200],['item','petalien','Little Alien pet',1800],['item','brknight','Golden Knight',700],['item','brdragon','Dragon Scale',700],['item','brgalaxy','Galaxy',600],['item','badgecrown','Crown badge',1500],
          ['card','hockey:Wayne Gretzky:L','🏒 Wayne Gretzky (Legend) · 99',800],['card','football:Tom Brady:L','🏈 Tom Brady (Legend) · 99',800],['card','basketball:Michael Jordan:L','🏀 Michael Jordan (Legend) · 99',800],['card','baseball:Babe Ruth:L','⚾ Babe Ruth (Legend) · 99',800],['card','soccer:Pelé:L','⚽ Pelé (Legend) · 99',800],['card','kid:Aiden Chad','🕹️ Aiden Chad (classmate) · 99',1000]];
        for(let i=POOL.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [POOL[i],POOL[j]]=[POOL[j],POOL[i]]; }
        for(const [kind,k,label,price] of POOL.slice(0,3)) this.sql.exec("INSERT INTO mdl(pid,name,kind,k,label,price,auc,bid,bpid,bname,ends,st,ts) VALUES('house','🏛️ Rival House',?,?,?,?,1,0,'','',?,'open',?)",kind,k,label,price,closeAt,now); }
      if(url.pathname==='/md/list'){ const L=this.sql.exec("SELECT id,name,kind,k,label,price,auc,bid,bname,ts FROM mdl WHERE st='open' ORDER BY id DESC LIMIT 400").toArray();
        const H={}; for(const r of this.sql.exec('SELECT k,price FROM mdp WHERE ts>? ORDER BY ts DESC LIMIT 3000',now-60*864e5)){ (H[r.k]=H[r.k]||[]).length<10&&H[r.k].push(r.price); }
        return J({open,openAt,closeAt,mode:this.mdMode,list:L,hist:H,now}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/md/claims'){ const C=this.sql.exec('SELECT id,kind,k,n,why FROM mdc WHERE pid=? ORDER BY id LIMIT 50',pid).toArray(); if(C.length) this.sql.exec('DELETE FROM mdc WHERE pid=? AND id<=?',pid,C[C.length-1].id);
        return J({claims:C,mine:this.sql.exec("SELECT id,kind,label,price,auc,bid,bname,st FROM mdl WHERE pid=? ORDER BY id DESC LIMIT 30",pid).toArray()}); }
      if(!open) return J({err:'closed',openAt},400);
      if(url.pathname==='/md/sell'){ const kind=m.kind==='card'?'card':m.kind==='item'?'item':''; const k=String(m.k||'').slice(0,80), label=String(m.label||'').replace(/[<>]/g,'').slice(0,60), price=Math.floor(+m.price||0);
        if(!kind||!k||price<1||price>100000) return J({err:'bad'},400); if(this.sql.exec("SELECT COUNT(*) n FROM mdl WHERE pid=? AND st='open'",pid).one().n>=10) return J({err:'many'},400);
        this.sql.exec("INSERT INTO mdl(pid,name,kind,k,label,price,auc,bid,bpid,bname,ends,st,ts) VALUES(?,?,?,?,?,?,?,0,'','',?, 'open',?)",pid,cleanName(m.name),kind,k,label,price,m.auc?1:0,closeAt,now); return J({ok:true}); }
      const l=this.sql.exec("SELECT * FROM mdl WHERE id=? AND st='open'",+m.id||0).toArray()[0]; if(!l) return J({err:'gone'},400);
      if(url.pathname==='/md/cancel'){ if(l.pid!==pid) return J({err:'no'},403); if(l.auc&&l.bpid) return J({err:'bids'},400); this.sql.exec("UPDATE mdl SET st='back' WHERE id=?",l.id); return J({ok:true,kind:l.kind,k:l.k}); }
      if(l.pid===pid) return J({err:'own'},400);
      if(url.pathname==='/md/buy'){ if(l.auc) return J({err:'auction'},400); if(+m.pay!==l.price) return J({err:'price',price:l.price},400);
        this.sql.exec("UPDATE mdl SET st='sold',bpid=?,bname=? WHERE id=?",pid,cleanName(m.name),l.id); claim(l.pid,'coins','',l.price,'Sold: '+l.label); this.sql.exec('INSERT INTO mdp(k,price,ts) VALUES(?,?,?)',l.k,l.price,now); return J({ok:true,kind:l.kind,k:l.k}); }
      if(url.pathname==='/md/bid'){ if(!l.auc) return J({err:'notauc'},400); const b=Math.floor(+m.pay||0), min=Math.max(l.price,l.bid?l.bid+Math.max(1,Math.ceil(l.bid*.05)):l.price); if(b<min) return J({err:'low',min},400);
        if(l.bpid) claim(l.bpid,'coins','',l.bid,'Outbid on '+l.label+', coins back'); this.sql.exec('UPDATE mdl SET bid=?,bpid=?,bname=? WHERE id=?',b,pid,cleanName(m.name),l.id); return J({ok:true}); }
      return J({err:'nf'},404); }
    /* Rival Studio: player-made games. Nothing is public until the owner approves it in HQ. */
    if(url.pathname.startsWith('/st/')){ const now=Date.now();
      if(!this.stOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS stg(id TEXT PRIMARY KEY, pid TEXT, name TEXT, title TEXT, kind TEXT, st TEXT, data TEXT, ts INTEGER, plays INTEGER DEFAULT 0, likes INTEGER DEFAULT 0)'); this.sql.exec('CREATE TABLE IF NOT EXISTS stl(id TEXT, pid TEXT, PRIMARY KEY(id,pid))'); this.stOk=1; }
      const KINDS=['platformer','obby','maze','shooter','racer'];
      if(url.pathname==='/st/list') return J({games:this.sql.exec("SELECT id,name,title,kind,plays,likes,ts FROM stg WHERE st='ok' ORDER BY ts DESC LIMIT 200").toArray()});
      if(url.pathname==='/st/get'){ const r=this.sql.exec('SELECT id,name,title,kind,st,data,plays,likes FROM stg WHERE id=?',String(url.searchParams.get('id')||'').slice(0,16)).toArray()[0]; if(!r||r.st==='no') return J({err:'nf'},404); return J({...r,data:JSON.parse(r.data)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid);
      if(url.pathname==='/st/play'){ this.sql.exec("UPDATE stg SET plays=plays+1 WHERE id=? AND st='ok'",String(m.id||'').slice(0,16)); return J({ok:true}); }
      if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/st/mine') return J({games:this.sql.exec('SELECT id,title,kind,st,plays,likes,ts FROM stg WHERE pid=? ORDER BY ts DESC LIMIT 50',pid).toArray()});
      if(url.pathname==='/st/like'){ const id=String(m.id||'').slice(0,16); const had=this.sql.exec('SELECT 1 FROM stl WHERE id=? AND pid=?',id,pid).toArray().length; if(had) this.sql.exec('DELETE FROM stl WHERE id=? AND pid=?',id,pid); else this.sql.exec('INSERT INTO stl(id,pid) VALUES(?,?)',id,pid);
        this.sql.exec('UPDATE stg SET likes=(SELECT COUNT(*) FROM stl WHERE id=?) WHERE id=?',id,id); return J({ok:true,liked:!had}); }
      if(url.pathname==='/st/submit'){ const g=m.game||{}; const raw=JSON.stringify(g); if(raw.length>12000) return J({err:'big'},400);
        const title=String(g.title||'').replace(/[<>]/g,'').trim().slice(0,40), kind=String(g.kind||''); if(!title||!KINDS.includes(kind)||!Array.isArray(g.map)||g.map.length!==14||!g.map.every(r=>typeof r==='string'&&r.length===24)) return J({err:'bad'},400);
        if(CHAT_BAD.some(r=>{ r.lastIndex=0; return r.test(title); })) return J({err:'title'},400);
        const recent=this.sql.exec("SELECT COUNT(*) n FROM stg WHERE pid=? AND ts>?",pid,now-864e5).one().n; if(recent>=5) return J({err:'many'},429);
        const id=Array.from({length:10},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
        this.sql.exec("INSERT INTO stg(id,pid,name,title,kind,st,data,ts) VALUES(?,?,?,?,?,'wait',?,?)",id,pid,cleanName(m.name),title,kind,raw,now); return J({ok:true,id}); }
      return J({err:'nf'},404); }
    /* Pranks: harmless screen pranks between players. Only people the owner allows can prank; the owner controls who may ask. */
    if(url.pathname.startsWith('/pk/')){ const now=Date.now(); this.pkInit();
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); const nm=cleanName(m.name);
      const cfg=(await this.s.get('pkcfg'))||{ask:'anyone'};
      const allowed=!!this.sql.exec('SELECT 1 FROM pkok WHERE pid=?',pid).toArray().length, shield=!!this.sql.exec('SELECT 1 FROM pkshield WHERE pid=?',pid).toArray().length;
      /* accounts on the owner's ask list (checked with the account's sign-in token, so a copied name doesn't work) may ask unless asking is turned off for everyone */
      let acctNm=null; if(m.atok){ try{ const r=await this.env.ACCT.get(this.env.ACCT.idFromName('ACCT')).fetch('https://do/acct',{method:'POST',body:JSON.stringify({op:'whoami',token:String(m.atok).slice(0,80)})}); const j=await r.json(); if(j.ok) acctNm=j.nm; }catch(e){} }
      const acctAsk=!!acctNm&&acctNm!=='__seeded'&&!!this.sql.exec('SELECT 1 FROM pkaskacct WHERE nm=?',acctNm).toArray().length;
      const canAsk=cfg.ask==='anyone'||(cfg.ask!=='nobody'&&acctAsk)||(cfg.ask==='invited'&&!!this.sql.exec('SELECT 1 FROM pkask WHERE pid=?',pid).toArray().length);
      if(url.pathname==='/pk/state'){ const rq=this.sql.exec('SELECT st FROM pkreq WHERE pid=?',pid).toArray()[0]; let players=[];
        if(allowed){ const sh=new Set(this.sql.exec('SELECT pid FROM pkshield').toArray().map(r=>r.pid)); players=this.sql.exec('SELECT pid,name,game FROM pl WHERE last>? AND pid<>? ORDER BY name LIMIT 200',now-100000,pid).toArray().filter(r=>!sh.has(r.pid)).map(r=>({t:this.pkTid(r.pid),name:r.name,game:r.game})); }
        const last=this.sql.exec('SELECT MAX(ts) t FROM pklog WHERE fpid=?',pid).one().t||0;
        this.sql.exec("UPDATE pkq SET st='old' WHERE st='wait' AND ts<?",now-900000);
        const mine=this.sql.exec('SELECT id,ts,tname,type,st FROM pkq WHERE fpid=? ORDER BY id DESC LIMIT 6',pid).toArray();
        return J({allowed,shield,canAsk,req:rq?rq.st:null,players,mine,wait:Math.max(0,Math.ceil((last+45000-now)/1000)),got:this.sql.exec('SELECT fname,type,ts FROM pklog WHERE tpid=? ORDER BY id DESC LIMIT 10',pid).toArray()}); }
      if(url.pathname==='/pk/shield'){ if(m.on) this.sql.exec('INSERT OR IGNORE INTO pkshield(pid) VALUES(?)',pid); else this.sql.exec('DELETE FROM pkshield WHERE pid=?',pid); return J({ok:true}); }
      if(url.pathname==='/pk/ask'){ if(allowed) return J({ok:true}); if(!canAsk) return J({err:'closed'},403); const note=String(m.note||'').replace(/[<>]/g,'').slice(0,140);
        if(CHAT_BAD.some(x=>{ x.lastIndex=0; return x.test(note); })) return J({err:'note'},400);
        const ex=this.sql.exec('SELECT st,ts FROM pkreq WHERE pid=?',pid).toArray()[0]; if(ex&&ex.st==='no'&&now-ex.ts<86400000) return J({err:'denied'},429);
        this.sql.exec('INSERT OR REPLACE INTO pkreq(pid,name,note,ts,st) VALUES(?,?,?,?,?)',pid,nm,note,now,'wait'); return J({ok:true}); }
      if(url.pathname==='/pk/send'){ if(!allowed) return J({err:'no'},403); const type=String(m.type||''); if(!PRANKS.includes(type)) return J({err:'bad'},400);
        const last=this.sql.exec('SELECT MAX(ts) t FROM pkq WHERE fpid=?',pid).one().t||0; if(now-last<45000) return J({err:'wait',wait:Math.ceil((last+45000-now)/1000)},429);
        const tgt=this.sql.exec('SELECT pid,name FROM pl WHERE last>? AND pid<>?',now-100000,pid).toArray().find(r=>this.pkTid(r.pid)===String(m.t||'')); if(!tgt) return J({err:'gone'},404);
        if(this.sql.exec('SELECT 1 FROM pkshield WHERE pid=?',tgt.pid).toArray().length) return J({err:'shield'},403);
        if(this.sql.exec('SELECT COUNT(*) n FROM pklog WHERE tpid=? AND ts>?',tgt.pid,now-300000).one().n>=2) return J({err:'full'},429);
        /* every prank needs the owner's OK first: it waits in the owner's list (15 minutes at most) */
        this.sql.exec("UPDATE pkq SET st='old' WHERE st='wait' AND ts<?",now-900000);
        if(this.sql.exec("SELECT 1 FROM pkq WHERE fpid=? AND st='wait'",pid).toArray().length) return J({err:'pending'},429);
        this.sql.exec("INSERT INTO pkq(ts,fpid,fname,tpid,tname,type,st) VALUES(?,?,?,?,?,?,'wait')",now,pid,nm,tgt.pid,tgt.name,type);
        if(Math.random()<.05){ this.sql.exec('DELETE FROM pklog WHERE ts<?',now-14*86400000); this.sql.exec('DELETE FROM pkq WHERE ts<?',now-14*86400000); } return J({ok:true,pending:true,to:tgt.name}); }
      return J({err:'nf'},404); }
    /* Rival PC App Store: apps players make (often with Rival AI Code), live only after owner approval */
    if(url.pathname.startsWith('/ap/')){ const now=Date.now();
      if(!this.apOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS apx(id TEXT PRIMARY KEY, pid TEXT, name TEXT, title TEXT, icon TEXT, descr TEXT, cat TEXT, st TEXT, files TEXT, size INTEGER, ts INTEGER, gets INTEGER DEFAULT 0, likes INTEGER DEFAULT 0)'); this.sql.exec('CREATE TABLE IF NOT EXISTS apl(id TEXT, pid TEXT, PRIMARY KEY(id,pid))'); this.apOk=1; }
      const aid=v=>String(v||'').replace(/[^a-z0-9]/g,'').slice(0,12);
      if(url.pathname==='/ap/list') return J({apps:this.sql.exec("SELECT id,name,title,icon,descr,cat,size,gets,likes,ts FROM apx WHERE st='ok' ORDER BY gets DESC, ts DESC LIMIT 500").toArray()});
      if(url.pathname==='/ap/mine'){ const p=cleanPid(url.searchParams.get('pid')); if(p.length<8) return J({apps:[]}); return J({apps:this.sql.exec('SELECT id,title,icon,st,gets,likes,ts FROM apx WHERE pid=? ORDER BY ts DESC LIMIT 50',p).toArray()}); }
      if(url.pathname==='/ap/get'){ const r=this.sql.exec('SELECT id,name,title,icon,descr,cat,st,files FROM apx WHERE id=?',aid(url.searchParams.get('id'))).toArray()[0]; if(!r||r.st==='no') return J({err:'nf'},404);
        if(r.st==='ok') this.sql.exec('UPDATE apx SET gets=gets+1 WHERE id=?',r.id); const {files,...rest}=r; return J({...rest,files:JSON.parse(files)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/ap/like'){ const id=aid(m.id); if(!this.sql.exec("SELECT 1 FROM apx WHERE id=? AND st='ok'",id).toArray().length) return J({err:'nf'},404); const had=this.sql.exec('SELECT 1 FROM apl WHERE id=? AND pid=?',id,pid).toArray().length; if(had) this.sql.exec('DELETE FROM apl WHERE id=? AND pid=?',id,pid); else this.sql.exec('INSERT INTO apl(id,pid) VALUES(?,?)',id,pid);
        this.sql.exec('UPDATE apx SET likes=(SELECT COUNT(*) FROM apl WHERE id=?) WHERE id=?',id,id); return J({ok:true,liked:!had}); }
      if(url.pathname==='/ap/submit'){ const a=m.app||{}; const F=a.files&&typeof a.files==='object'?a.files:{}; const files={}; let size=0, n=0;
        for(const [k,v] of Object.entries(F)){ const path=String(k).replace(/\\/g,'/').replace(/^\/+/,'').replace(/\.\.+/g,'.').slice(0,120); const body=String(v); if(!path||n>=60) continue; if(/^data:/.test(body)&&!/^data:image\/(png|jpe?g|gif|webp);/.test(body)) continue; size+=body.length; n++; files[path]=body; }
        if(!files['index.html']) return J({err:'noindex'},400); if(size>600000) return J({err:'big'},400);
        const title=String(a.title||'').replace(/[<>]/g,'').trim().slice(0,40), descr=String(a.desc||'').replace(/[<>]/g,'').trim().slice(0,240), icon=String(a.icon||'📦').replace(/[<>"&]/g,'').slice(0,8)||'📦', cat=['Games','3D','Apps','Websites','Music','Art','Learning'].includes(a.cat)?a.cat:'Apps';
        if(!title) return J({err:'bad'},400);
        if(CHAT_BAD.some(r=>{ r.lastIndex=0; return r.test(title+' '+descr); })) return J({err:'title'},400);
        const recent=this.sql.exec("SELECT COUNT(*) n FROM apx WHERE pid=? AND ts>?",pid,now-864e5).one().n; if(recent>=5) return J({err:'many'},429);
        const id=Array.from({length:10},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
        this.sql.exec("INSERT INTO apx(id,pid,name,title,icon,descr,cat,st,files,size,ts) VALUES(?,?,?,?,?,?,?,'wait',?,?,?)",id,pid,cleanName(m.name),title,icon,descr,cat,JSON.stringify(files),size,now); return J({ok:true,id}); }
      return J({err:'nf'},404); }
    /* Rival Code: games written by players, live only after owner approval */
    if(url.pathname.startsWith('/cd/')){ const now=Date.now();
      if(!this.cdOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS cdg(id TEXT PRIMARY KEY, pid TEXT, name TEXT, title TEXT, emoji TEXT, descr TEXT, st TEXT, code TEXT, remix TEXT, ts INTEGER, plays INTEGER DEFAULT 0, likes INTEGER DEFAULT 0)'); this.sql.exec('CREATE TABLE IF NOT EXISTS cdl(id TEXT, pid TEXT, PRIMARY KEY(id,pid))'); this.cdOk=1; }
      const cid=v=>String(v||'').replace(/[^a-z0-9]/g,'').slice(0,12);
      if(url.pathname==='/cd/list') return J({games:this.sql.exec("SELECT id,name,title,emoji,descr,plays,likes,ts FROM cdg WHERE st='ok' ORDER BY ts DESC LIMIT 500").toArray()});
      if(url.pathname==='/cd/get'){ const r=this.sql.exec('SELECT id,name,title,emoji,descr,st,code,remix,plays,likes FROM cdg WHERE id=?',cid(url.searchParams.get('id'))).toArray()[0]; if(!r||r.st==='no') return J({err:'nf'},404); const {code,...rest}=r; return J({...rest,code:JSON.parse(code)}); }
      if(url.pathname==='/cd/mine'){ const p=cleanPid(url.searchParams.get('pid')); if(p.length<8) return J({games:[]}); return J({games:this.sql.exec('SELECT id,title,emoji,st,plays,likes,ts FROM cdg WHERE pid=? ORDER BY ts DESC LIMIT 50',p).toArray()}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid);
      if(url.pathname==='/cd/play'){ this.sql.exec("UPDATE cdg SET plays=plays+1 WHERE id=? AND st='ok'",cid(m.id)); return J({ok:true}); }
      if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/cd/like'){ const id=cid(m.id); if(!this.sql.exec("SELECT 1 FROM cdg WHERE id=? AND st='ok'",id).toArray().length) return J({err:'nf'},404); const had=this.sql.exec('SELECT 1 FROM cdl WHERE id=? AND pid=?',id,pid).toArray().length; if(had) this.sql.exec('DELETE FROM cdl WHERE id=? AND pid=?',id,pid); else this.sql.exec('INSERT INTO cdl(id,pid) VALUES(?,?)',id,pid);
        this.sql.exec('UPDATE cdg SET likes=(SELECT COUNT(*) FROM cdl WHERE id=?) WHERE id=?',id,id); return J({ok:true,liked:!had}); }
      if(url.pathname==='/cd/submit'){ const g=m.game||{}; const code={html:String(g.html||''),css:String(g.css||''),js:String(g.js||'')}; if(code.html.length+code.css.length+code.js.length>150000) return J({err:'big'},400);
        const title=String(g.title||'').replace(/[<>]/g,'').trim().slice(0,40), descr=String(g.desc||'').replace(/[<>]/g,'').trim().slice(0,200), emoji=String(g.emoji||'🎮').replace(/[<>"&]/g,'').slice(0,8)||'🎮', remix=String(g.remixOf||'').replace(/[<>]/g,'').slice(0,40);
        if(!title) return J({err:'bad'},400);
        if(CHAT_BAD.some(r=>{ r.lastIndex=0; return r.test(title+' '+descr); })) return J({err:'title'},400);
        const recent=this.sql.exec("SELECT COUNT(*) n FROM cdg WHERE pid=? AND ts>?",pid,now-864e5).one().n; if(recent>=5) return J({err:'many'},429);
        const id=Array.from({length:10},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
        this.sql.exec("INSERT INTO cdg(id,pid,name,title,emoji,descr,st,code,remix,ts) VALUES(?,?,?,?,?,?,'wait',?,?,?)",id,pid,cleanName(m.name),title,emoji,descr,JSON.stringify(code),remix,now); return J({ok:true,id}); }
      return J({err:'nf'},404); }
    /* Rival Esports */
    if(url.pathname.startsWith('/es/')){ const now=Date.now(), season=new Date(now).toISOString().slice(0,7);
      if(!this.esOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS es(id TEXT PRIMARY KEY, at INTEGER, data TEXT)'); this.sql.exec('CREATE TABLE IF NOT EXISTS esr(pid TEXT PRIMARY KEY, name TEXT, season TEXT, pts INTEGER, w INTEGER, l INTEGER, cups INTEGER)'); this.esOk=1; }
      const getC=id=>{ const r=this.sql.exec('SELECT data FROM es WHERE id=?',String(id||'').slice(0,20)).toArray()[0]; return r?JSON.parse(r.data):null; }, putC=C=>this.sql.exec('INSERT OR REPLACE INTO es(id,at,data) VALUES(?,?,?)',C.id,C.at,JSON.stringify(C));
      const rate=(pid,name,dw,dl,cup)=>{ const r=this.sql.exec('SELECT * FROM esr WHERE pid=?',pid).toArray()[0]; let pts=r&&r.season===season?r.pts:0, w=r&&r.season===season?r.w:0, l=r&&r.season===season?r.l:0; const cups=(r?r.cups:0)+(cup?1:0);
        pts=Math.max(0,pts+dw*25-dl*10+(cup?100:0)); this.sql.exec('INSERT OR REPLACE INTO esr(pid,name,season,pts,w,l,cups) VALUES(?,?,?,?,?,?,?)',pid,name,season,pts,w+dw,l+dl,cups); };
      const ptsOf=pid=>{ const r=this.sql.exec('SELECT pts,season FROM esr WHERE pid=?',pid).toArray()[0]; return r&&r.season===season?r.pts:0; };
      /* make sure the next few cups exist */
      if(!this.esSched||now-this.esSched>60000){ this.esSched=now; for(let d=0;d<2;d++) for(const [h,m] of ES_TIMES){ const at=esET(now,h,m,d); if(at<now-6*3600000) continue; const id='c'+at;
          if(!getC(id)){ const k=Math.floor(at/(12*3600000))%ES_GAMES.length, g=ES_GAMES[k]; putC({id,at,game:g[0],icon:g[1],gname:g[2],name:g[2]+' Cup',st:'open',players:[],rounds:[]}); } } }
      const step=C=>{ let ch=false;
        if(C.st==='open'&&now>=C.at){ ch=true; if(C.players.length<2){ C.st='cancelled'; } else { const P=C.players.slice().sort((a,b)=>b.pts-a.pts); let n=1; while(n<P.length) n*=2; const seeds=[];
            const order=(n)=>{ let o=[0]; while(o.length<n){ const m=o.length*2; o=o.flatMap(x=>[x,m-1-x]); } return o; }; for(const i of order(n)) seeds.push(P[i]||null);
            const R0=[]; for(let i=0;i<n;i+=2) R0.push({a:seeds[i],b:seeds[i+1],room:esRoom(),open:now,rep:{}}); C.rounds=[R0]; C.st='live'; } }
        if(C.st==='live'){ const R=C.rounds[C.rounds.length-1];
          for(const m of R){ if(m.win) continue; if(!m.a||!m.b){ m.win=(m.a||m.b)?(m.a||m.b).pid:null; m.bye=1; ch=true; continue; }
            const ra=m.rep[m.a.pid], rb=m.rep[m.b.pid];
            const decide=w=>{ m.win=w; const W=w===m.a.pid?m.a:m.b, L=w===m.a.pid?m.b:m.a; rate(W.pid,W.name,1,0,false); rate(L.pid,L.name,0,1,false); ch=true; };
            if(ra&&rb){ if(ra!==rb){ decide(ra==='w'?m.a.pid:m.b.pid); } else { m.rep={}; m.room=esRoom(); m.open=now; m.replays=(m.replays||0)+1; ch=true; if(m.replays>=3) decide(Math.random()<.5?m.a.pid:m.b.pid); } }
            else if((ra||rb)&&now-(m.repAt||now)>ES_REPORT){ const who=ra?m.a:m.b, said=ra||rb; decide(said==='w'?who.pid:(who===m.a?m.b.pid:m.a.pid)); }
            else if(!ra&&!rb&&now-m.open>ES_NOSHOW){ const ca=m.chk&&m.chk[m.a.pid], cb=m.chk&&m.chk[m.b.pid]; decide(ca&&!cb?m.a.pid:cb&&!ca?m.b.pid:(Math.random()<.5?m.a.pid:m.b.pid)); } }
          if(R.every(m=>m.win!==undefined)){ const W=R.map(m=>m.win?(m.a&&m.a.pid===m.win?m.a:m.b):null);
            if(R.length===1){ C.st='done'; C.champ=W[0]; if(W[0]){ rate(W[0].pid,W[0].name,0,0,true); const hof=JSON.parse((this.sql.exec("SELECT data FROM es WHERE id='hof'").toArray()[0]||{}).data||'[]'); hof.unshift({name:W[0].name,cup:C.name,icon:C.icon,at:C.at}); this.sql.exec("INSERT OR REPLACE INTO es(id,at,data) VALUES('hof',0,?)",JSON.stringify(hof.slice(0,60))); } }
            else { const N=[]; for(let i=0;i<W.length;i+=2) N.push({a:W[i],b:W[i+1],room:esRoom(),open:now,rep:{}}); C.rounds.push(N); } ch=true; } }
        return ch; };
      const pub=C=>({id:C.id,at:C.at,game:C.game,icon:C.icon,gname:C.gname,name:C.name,st:C.st,n:C.players.length,max:ES_MAX,champ:C.champ?C.champ.name:''});
      if(url.pathname==='/es/list'){ const pid=cleanPid(url.searchParams.get('pid')); const L=this.sql.exec("SELECT data FROM es WHERE id!='hof' AND at>? ORDER BY at LIMIT 12",now-3*864e5).toArray().map(r=>JSON.parse(r.data));
        for(const C of L) if(step(C)) putC(C);
        const me=pid?this.sql.exec('SELECT * FROM esr WHERE pid=?',pid).toArray()[0]:null; const mp=me&&me.season===season?me.pts:0;
        return J({cups:L.map(C=>({...pub(C),in:!!(pid&&C.players.some(p=>p.pid===pid))})),me:me?{pts:mp,w:me.season===season?me.w:0,l:me.season===season?me.l:0,cups:me.cups,rank:esRank(mp)}:{pts:0,w:0,l:0,cups:0,rank:esRank(0)},season,now}); }
      if(url.pathname==='/es/lb'){ const L=this.sql.exec('SELECT name,pts,w,l,cups FROM esr WHERE season=? ORDER BY pts DESC LIMIT 30',season).toArray().map(r=>({...r,rank:esRank(r.pts)})); const hof=JSON.parse((this.sql.exec("SELECT data FROM es WHERE id='hof'").toArray()[0]||{}).data||'[]'); return J({lb:L,hof,season}); }
      if(url.pathname==='/es/cup'){ const C=getC(url.searchParams.get('id')); if(!C) return J({err:'nf'},404); if(step(C)) putC(C); const pid=cleanPid(url.searchParams.get('pid'));
        const strip=p=>p?{name:p.name,pts:p.pts,me:p.pid===pid,id:p.pid===pid?p.pid:pubId(p.pid)}:null;
        return J({...pub(C),players:C.players.map(strip),rounds:C.rounds.map(R=>R.map(m=>({a:strip(m.a),b:strip(m.b),win:m.win===undefined?undefined:m.win===null?null:(m.a&&m.win===m.a.pid?'a':'b'),bye:m.bye||0,room:(pid&&((m.a&&m.a.pid===pid)||(m.b&&m.b.pid===pid)))?m.room:'',mine:!!(pid&&((m.a&&m.a.pid===pid)||(m.b&&m.b.pid===pid))),myRep:pid?m.rep[pid]||'':'',theyRep:pid&&m.a&&m.b?(m.a.pid===pid?m.rep[m.b.pid]:m.rep[m.a.pid])||'':'',replays:m.replays||0}))),now}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); const C=getC(m.id); if(!C) return J({err:'nf'},404); step(C);
      if(url.pathname==='/es/join'){ if(C.st!=='open') return J({err:'closed'},400); if(C.players.some(p=>p.pid===pid)){ putC(C); return J({ok:true}); } if(C.players.length>=ES_MAX) return J({err:'full'},400);
        C.players.push({pid,name:cleanName(m.name),pts:ptsOf(pid)}); putC(C); return J({ok:true}); }
      if(url.pathname==='/es/leave'){ if(C.st==='open') C.players=C.players.filter(p=>p.pid!==pid); putC(C); return J({ok:true}); }
      const R=C.rounds[C.rounds.length-1]||[], mt=R.find(x=>x.win===undefined&&((x.a&&x.a.pid===pid)||(x.b&&x.b.pid===pid)));
      if(!mt||C.st!=='live') return J({err:'nomatch'},400);
      if(url.pathname==='/es/check'){ mt.chk=mt.chk||{}; mt.chk[pid]=1; putC(C); return J({ok:true,room:mt.room}); }
      if(url.pathname==='/es/report'){ if(m.res!=='w'&&m.res!=='l') return J({err:'bad'},400); mt.rep[pid]=m.res; mt.repAt=mt.repAt||now; step(C); putC(C); return J({ok:true}); }
      return J({err:'nf'},404); }
    /* Rival League */
    if(url.pathname.startsWith('/lg/')){ const now=Date.now(); if(!this.lgOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS lgs(code TEXT PRIMARY KEY, data TEXT, upd INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS lgm(pid TEXT, code TEXT, PRIMARY KEY(pid,code))'); this.lgOk=1; }
      if(url.pathname==='/lg/pool') return new Response(JSON.stringify({pool:LG_POOL}),{headers:{...CORS,'content-type':'application/json','cache-control':'public, max-age=86400'}});
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      const tname=String(m.team||'').replace(/[<>]/g,'').trim().slice(0,22)||cleanName(m.name)+"'s Team";
      const get=code=>{ const r=this.sql.exec('SELECT data FROM lgs WHERE code=?',String(code||'').toUpperCase().slice(0,8)).toArray()[0]; return r?JSON.parse(r.data):null; };
      const put=L=>this.sql.exec('INSERT OR REPLACE INTO lgs(code,data,upd) VALUES(?,?,?)',L.code,JSON.stringify(L),now);
      const view=L=>{ const me=L.teams.findIndex(t=>t.pid===pid); const pub=JSON.parse(JSON.stringify(L)); pub.teams.forEach(t=>{ delete t.pid; }); pub.me=me; pub.table=L.games&&L.games.length?lgTable(L):null; pub.now=now; return pub; };
      if(url.pathname==='/lg/my'){ const codes=this.sql.exec('SELECT code FROM lgm WHERE pid=?',pid).toArray().map(r=>r.code); return J({leagues:codes.map(get).filter(Boolean).map(L=>({code:L.code,name:L.name,state:L.state,teams:L.teams.length,me:L.teams.findIndex(t=>t.pid===pid)}))}); }
      if(url.pathname==='/lg/create'){ const n=this.sql.exec('SELECT COUNT(*) n FROM lgm WHERE pid=?',pid).one().n; if(n>=10) return J({err:'many'},400);
        let code; do{ code=Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join(''); }while(get(code));
        const L={code,name:String(m.lname||'').replace(/[<>]/g,'').trim().slice(0,30)||'Rival League',owner:pid,state:'lobby',made:now,teams:[{pid,mgr:cleanName(m.name),name:tname,roster:[],line:[]}],picks:[],games:[],trades:[]};
        put(L); this.sql.exec('INSERT OR IGNORE INTO lgm(pid,code) VALUES(?,?)',pid,code); return J({ok:true,code}); }
      const L=get(m.code); if(!L) return J({err:'nolg'},404); if(lgAdvance(L,now)) put(L); const me=L.teams.findIndex(t=>t.pid===pid);
      if(url.pathname==='/lg/get') return J(view(L));
      if(url.pathname==='/lg/join'){ if(me>=0) return J({ok:true,code:L.code}); if(L.state!=='lobby') return J({err:'started'},400); if(L.teams.length>=10) return J({err:'full'},400);
        L.teams.push({pid,mgr:cleanName(m.name),name:tname,roster:[],line:[]}); put(L); this.sql.exec('INSERT OR IGNORE INTO lgm(pid,code) VALUES(?,?)',pid,L.code); return J({ok:true,code:L.code}); }
      if(me<0) return J({err:'notin'},403);
      if(url.pathname==='/lg/start'){ if(L.owner!==pid||L.state!=='lobby') return J({err:'no'},400); const CPU=['Robo Rams','Byte Bears','Pixel Panthers','Turbo Titans','Glitch Gators','Circuit Colts','Laser Lions','Neon Knights'];
        let k=0; while(L.teams.length<4||L.teams.length%2) L.teams.push({cpu:1,mgr:'CPU',name:CPU[k++%CPU.length],roster:[],line:[]});
        for(let i=L.teams.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [L.teams[i],L.teams[j]]=[L.teams[j],L.teams[i]]; }
        L.state='draft'; L.turnAt=now; lgAdvance(L,now); put(L); return J(view(L)); }
      if(url.pathname==='/lg/pick'){ if(L.state!=='draft') return J({err:'nodraft'},400); const n=L.teams.length, k=L.picks.length, round=Math.floor(k/n), idx=round%2?n-1-(k%n):k%n; if(idx!==me) return J({err:'turn'},400);
        const i=+m.player; if(!(i>=0&&i<LG_POOL.length)||L.picks.some(p=>p.i===i)) return J({err:'taken'},400); L.picks.push({t:me,i}); L.teams[me].roster.push(i); L.turnAt=now;
        if(L.picks.length>=n*LG_ROUNDS){ for(const tt of L.teams) tt.line=lgAutoLine(tt.roster); L.state='season'; lgSchedule(L,now+600000); } lgAdvance(L,now); put(L); return J(view(L)); }
      if(url.pathname==='/lg/lineup'){ const line=(m.line||[]).map(Number); const t=L.teams[me]; if(line.length!==5||new Set(line).size!==5||!line.every(i=>t.roster.includes(i))) return J({err:'bad'},400); t.line=line; put(L); return J(view(L)); }
      if(url.pathname==='/lg/trade'){ if(L.state==='done'||L.state==='lobby'||L.state==='draft') return J({err:'no'},400); const to=+m.to, give=(m.give||[]).map(Number), getp=(m.get||[]).map(Number);
        if(!(to>=0&&to<L.teams.length)||to===me||!give.length||!getp.length||give.length>3||getp.length>3||!give.every(i=>L.teams[me].roster.includes(i))||!getp.every(i=>L.teams[to].roster.includes(i))) return J({err:'bad'},400);
        const id=(L.trades.length?L.trades[L.trades.length-1].id:0)+1; const T={id,from:me,to,give,get:getp,st:'open',at:now};
        if(L.teams[to].cpu){ const val=a=>a.reduce((s,i)=>s+lgOvr(i),0); T.st=val(give)>=val(getp)+2?'yes':'no'; if(T.st==='yes') lgSwap(L,T); }
        L.trades.push(T); if(L.trades.length>60) L.trades.splice(0,L.trades.length-60); put(L); return J(view(L)); }
      if(url.pathname==='/lg/answer'){ const T=L.trades.find(x=>x.id===+m.id&&x.st==='open'); if(!T) return J({err:'none'},400);
        if(m.cancel&&T.from===me){ T.st='cancel'; put(L); return J(view(L)); } if(T.to!==me) return J({err:'no'},403);
        if(m.ok){ if(!T.give.every(i=>L.teams[T.from].roster.includes(i))||!T.get.every(i=>L.teams[T.to].roster.includes(i))){ T.st='no'; } else { T.st='yes'; lgSwap(L,T); } } else T.st='no'; put(L); return J(view(L)); }
      return J({err:'nf'},404); }
    /* Rival Market: team "stocks" priced from real records and streaks; holdings kept here, coins move on the player's device */
    if(!this.ceOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS cearn(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, src TEXT, who TEXT, amt INTEGER)'); this.ceOk=1; this.ownerPids=new Set((await this.s.get('ownerPids'))||[]); }
    const earn=(src,who,amt,p)=>{ amt=Math.round(+amt||0); if(amt>0&&!this.ownerPids.has(p)) this.sql.exec('INSERT INTO cearn(ts,src,who,amt) VALUES(?,?,?,?)',Date.now(),String(src).slice(0,60),String(who||'').slice(0,40),amt); };
    /* maintenance: when the owner switches a feature off in HQ, its trades are refused for everyone but the owner */
    if(req.method==='POST'&&/^\/(mkt|gs|rs|cg)\//.test(url.pathname)&&!/\/(quotes|hist|lb|me|find|info)$/.test(url.pathname)){ const st=(await this.s.get('settings'))||{}, off=st.off||[], f=url.pathname.split('/')[1], pg={mkt:'market',gs:'stocks',rs:'stocks',cg:'gift'}[f];
      if(st.maint||off.includes(pg)){ let bp=''; try{ bp=cleanPid((await req.clone().json()).pid); }catch(e){} const own=new Set((await this.s.get('ownerPids'))||[]); if(!own.has(bp)) return J({err:'maint',msg:'This is down for maintenance right now. Try again later!'},503); } }
    if(url.pathname.startsWith('/mkt/')){ const now=Date.now(), day=new Date(now).toISOString().slice(0,10);
      if(!this.mkOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS mkh(pid TEXT, name TEXT, sym TEXT, qty INTEGER, cost INTEGER, PRIMARY KEY(pid,sym))'); this.sql.exec('CREATE TABLE IF NOT EXISTS mkp(sym TEXT, day TEXT, price INTEGER, PRIMARY KEY(sym,day))');
        try{ this.sql.exec('ALTER TABLE mkh ADD COLUMN dday TEXT'); }catch(e){}
        this.sql.exec('CREATE TABLE IF NOT EXISTS mkc(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, n INTEGER, why TEXT, ts INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS mkn(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, txt TEXT)'); this.sql.exec('CREATE TABLE IF NOT EXISTS mko(sym TEXT PRIMARY KEY, safe INTEGER)');
        /* shares are now capped at 500 per team: trim anyone holding more than that (only possible under the old rules) */ this.sql.exec('UPDATE mkh SET cost=CAST(cost*500.0/qty AS INTEGER), qty=500 WHERE qty>500'); this.mkOk=1; }
      if(!this.mkClean){ this.mkClean=1; try{ this.sql.exec("DELETE FROM mkh WHERE name IN ('MkTest','MkTest2') OR name GLOB 'Mk[0-9][0-9]*'"); this.sql.exec("DELETE FROM pick WHERE name='ScTest'"); }catch(e){} } /* remove test players left by setup checks */
      const SH=500, FEE=.02;
      const unit=(base,k)=>Math.max(1,Math.round(base*(1+1.2*Math.pow(Math.max(0,k)/SH,1.5))));   /* price of the next share when k shares are already owned by players */
      const costBuy=(base,held,n)=>{ let c=0; for(let k=held;k<held+n;k++) c+=unit(base,k); return c; }, gotSell=(base,held,n)=>{ let c=0; for(let k=held-1;k>=held-n;k--) c+=unit(base,k); return c; };
      const claim=(p,n,why)=>{ if(n>0) this.sql.exec('INSERT INTO mkc(pid,n,why,ts) VALUES(?,?,?,?)',p,Math.round(n),why,now); };
      const news=t=>{ this.sql.exec('INSERT INTO mkn(ts,txt) VALUES(?,?)',now,String(t).slice(0,160)); if(Math.random()<.1) this.sql.exec('DELETE FROM mkn WHERE id<(SELECT MAX(id)-60 FROM mkn)'); };
      const base=async()=>{ if(this.mkQ&&now-this.mkQ.t<600000) return this.mkQ.q; const q={};
        for(const lg of ['nfl','nba','nhl','mlb']){ const st=await scStand(lg); if(!st) continue; for(const g of st.groups) for(const t of g.teams){ const w=+t.w||0, l=+t.l||0, x=+t.t||0, gp=w+l+x; if(!gp&&lg!=='mlb') continue;
          const pct=lg==='nhl'?((+t.pts||0)/Math.max(1,2*gp)):gp?(w+.5*x)/gp:.5; const sm=String(t.strk||'').match(/^([WL])(\d+)/), sk=sm?(sm[1]==='W'?1:-1)*Math.min(+sm[2],8):0;
          q[lg+':'+t.ab]={sym:lg+':'+t.ab,lg,ab:t.ab,name:t.name,logo:t.logo,rec:w+'-'+l+(x?'-'+x:''),base:Math.max(5,Math.min(250,Math.round(10+190*pct+sk*3)))}; } }
        if(Object.keys(q).length) this.mkQ={t:now,q}; else if(this.mkQ) return this.mkQ.q; return q; };
      /* live quotes: performance price × demand from how many shares players own, plus who owns each team */
      const quotes=async()=>{ const B=await base(), q={}; const held={}, top={};
        for(const r of this.sql.exec('SELECT sym,SUM(qty) h FROM mkh WHERE qty>0 GROUP BY sym')) held[r.sym]=r.h;
        for(const r of this.sql.exec('SELECT sym,pid,name,qty FROM mkh WHERE qty>250')) top[r.sym]=r;
        for(const k in B){ const h=held[k]||0, o=top[k]; q[k]={...B[k],held:h,price:unit(B[k].base,h),owner:o?{name:o.name,qty:o.qty,full:o.qty>=SH}:null}; }
        if(this.mkPD!==day+':'+Math.floor(now/3600000)){ this.mkPD=day+':'+Math.floor(now/3600000); for(const k in q) this.sql.exec('INSERT OR REPLACE INTO mkp(sym,day,price) VALUES(?,?,?)',k,day,q[k].price); if(Math.random()<.1) this.sql.exec('DELETE FROM mkp WHERE day<?',new Date(now-60*864e5).toISOString().slice(0,10)); }
        const prev={}; for(const r of this.sql.exec('SELECT sym,price FROM mkp WHERE day=?',new Date(now-864e5).toISOString().slice(0,10))) prev[r.sym]=r.price;
        for(const k in q) q[k].chg=prev[k]!=null?q[k].price-prev[k]:0; return q; };
      if(url.pathname==='/mkt/quotes'){ const q=await quotes(); return new Response(JSON.stringify({q:Object.values(q),sh:SH,fee:FEE,news:this.sql.exec('SELECT ts,txt FROM mkn ORDER BY id DESC LIMIT 15').toArray()}),{headers:{...CORS,'content-type':'application/json','cache-control':'public, max-age=20'}}); }
      if(url.pathname==='/mkt/hist'){ const sym=String(url.searchParams.get('s')||'').slice(0,12); return J({h:this.sql.exec('SELECT day,price FROM mkp WHERE sym=? ORDER BY day DESC LIMIT 30',sym).toArray().reverse(),holders:this.sql.exec('SELECT name,qty FROM mkh WHERE sym=? AND qty>0 ORDER BY qty DESC LIMIT 8',sym).toArray()}); }
      if(url.pathname==='/mkt/lb'){ const q=await quotes(); const by={}; for(const r of this.sql.exec('SELECT pid,name,sym,qty,cost FROM mkh WHERE qty>0')){ const v=(q[r.sym]?q[r.sym].price:0)*r.qty; const b=by[r.pid]||(by[r.pid]={name:r.name,value:0,cost:0}); b.value+=v; b.cost+=r.cost; b.name=r.name; }
        const L=Object.values(by).map(b=>({name:b.name,value:b.value,profit:b.value-b.cost}));
        const own=Object.values(q).filter(x=>x.owner).map(x=>({name:x.owner.name,team:x.name,logo:x.logo,full:x.owner.full,qty:x.owner.qty})).sort((a,b)=>b.qty-a.qty);
        return J({rich:L.slice().sort((a,b)=>b.value-a.value).slice(0,25),best:L.filter(x=>x.profit>0).sort((a,b)=>b.profit-a.profit).slice(0,25),owners:own.slice(0,40)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); const nm=cleanName(m.name);
      if(url.pathname==='/mkt/claims'){ const C=this.sql.exec('SELECT id,n,why FROM mkc WHERE pid=? ORDER BY id LIMIT 50',pid).toArray(); if(C.length) this.sql.exec('DELETE FROM mkc WHERE pid=? AND id<=?',pid,C[C.length-1].id); return J({claims:C}); }
      if(url.pathname==='/mkt/me'){ const q=await quotes(); const H=this.sql.exec('SELECT sym,qty,cost,dday FROM mkh WHERE pid=? AND qty>0',pid).toArray(); let div=0; const lines=[];
        /* daily dividends: 0.4% of the performance price per share per day (up to 7 days at a time); owners get 1.5×, full owners 2× */
        for(const h of H){ const x=q[h.sym]; if(!x){ continue; } const last=h.dday||day; const days=Math.min(7,Math.max(0,Math.round((Date.parse(day)-Date.parse(last))/864e5))); if(!h.dday||days>0) this.sql.exec('UPDATE mkh SET dday=? WHERE pid=? AND sym=?',day,pid,h.sym);
          if(days>0){ const mult=h.qty>=SH?2:h.qty>250?1.5:1; const d=Math.round(h.qty*x.base*.004*days*mult); if(d>0){ div+=d; lines.push(x.ab+' +'+d); } } }
        return J({h:H.map(r=>({sym:r.sym,qty:r.qty,cost:r.cost,price:q[r.sym]?q[r.sym].price:0})),div,divWhy:lines.join(', ')}); }
      const q=await quotes(), sym=String(m.sym||''), qt=q[sym]; if(!qt) return J({err:'bad'},400);
      const cur=this.sql.exec('SELECT qty,cost FROM mkh WHERE pid=? AND sym=?',pid,sym).toArray()[0]||{qty:0,cost:0};
      const ownerRow=this.sql.exec('SELECT pid,name,qty FROM mkh WHERE sym=? AND qty>250',sym).toArray()[0];
      const payOwner=(amt,who)=>{ if(ownerRow&&ownerRow.pid!==pid){ const f=Math.round(amt*FEE); if(f>0) claim(ownerRow.pid,f,`👑 ${f} owner fee: ${who} traded ${qt.ab}`); return f; } return 0; };
      if(url.pathname==='/mkt/bquote'||url.pathname==='/mkt/buyout'){ const others=this.sql.exec('SELECT pid,name,qty FROM mkh WHERE sym=? AND qty>0 AND pid<>?',sym,pid).toArray(); const oth=others.reduce((t,r)=>t+r.qty,0);
        const free=SH-qt.held, full=others.find(r=>r.qty>=SH), prem=full?1.5:1.25; const safe=this.sql.exec('SELECT safe FROM mko WHERE sym=?',sym).toArray()[0];
        const fromMkt=costBuy(qt.base,qt.held,free), fromPl=others.map(r=>({...r,pay:Math.round(r.qty*qt.price*prem)})), total=fromMkt+fromPl.reduce((t,r)=>t+r.pay,0);
        const info={free,fromMkt,players:fromPl.map(r=>({name:r.name,qty:r.qty,pay:r.pay})),premium:prem,total,mine:cur.qty,safeUntil:safe&&safe.safe>now&&full?safe.safe:0};
        if(cur.qty>=SH) return J({...info,err:'own'});
        if(url.pathname==='/mkt/bquote') return J(info);
        if(info.safeUntil) return J({...info,err:'safe'},409); if(total>(+m.max||0)) return J({...info,err:'price'},409);
        for(const r of fromPl){ claim(r.pid,r.pay,`💰 ${nm} bought out the ${qt.name}: your ${r.qty} share${r.qty>1?'s':''} sold for 🪙 ${r.pay.toLocaleString()}`); this.sql.exec('DELETE FROM mkh WHERE pid=? AND sym=?',r.pid,sym); }
        this.sql.exec('INSERT INTO mkh(pid,name,sym,qty,cost,dday) VALUES(?,?,?,?,?,?) ON CONFLICT(pid,sym) DO UPDATE SET qty=?,cost=cost+?,name=excluded.name',pid,nm,sym,SH,total,day,SH,total);
        this.sql.exec('INSERT OR REPLACE INTO mko(sym,safe) VALUES(?,?)',sym,now+12*3600000);
        earn('Team buyout: '+qt.name,nm,fromMkt,pid); news(`🏆 ${nm} bought out the ${qt.name} for 🪙 ${total.toLocaleString()}${full?' (hostile takeover!)':''}`); return J({ok:true,paid:total}); }
      const n=Math.floor(+m.qty||0); if(n<1||n>SH) return J({err:'bad'},400);
      if(url.pathname==='/mkt/buy'){ if(qt.held+n>SH) return J({err:'left',left:SH-qt.held},409); const cost=costBuy(qt.base,qt.held,n); if(cost>(+m.max||0)) return J({err:'price',cost},409);
        const wasOwner=cur.qty>250; this.sql.exec('INSERT INTO mkh(pid,name,sym,qty,cost,dday) VALUES(?,?,?,?,?,?) ON CONFLICT(pid,sym) DO UPDATE SET qty=qty+excluded.qty,cost=cost+excluded.cost,name=excluded.name',pid,nm,sym,n,cost,day); payOwner(cost,nm); earn('Team shares: '+qt.name,nm,cost,pid);
        const nq=cur.qty+n; if(!wasOwner&&nq>250) news(`👑 ${nm} is now the majority owner of the ${qt.name}!`); else if(nq>=SH) news(`🏆 ${nm} owns 100% of the ${qt.name}!`); else if(n>=50) news(`📈 ${nm} bought ${n} shares of ${qt.ab}`);
        return J({ok:true,paid:cost}); }
      if(url.pathname==='/mkt/sell'){ if(cur.qty<n) return J({err:'qty'},400); const gross=gotSell(qt.base,qt.held,n), fee=0, got=gross;   /* no fee when you sell */ const avg=cur.qty?cur.cost/cur.qty:0;
        if(cur.qty===n) this.sql.exec('DELETE FROM mkh WHERE pid=? AND sym=?',pid,sym); else this.sql.exec('UPDATE mkh SET qty=qty-?,cost=? WHERE pid=? AND sym=?',n,Math.round(cur.cost-avg*n),pid,sym);
        if(cur.qty>250&&cur.qty-n<=250) news(`📉 ${nm} is no longer the owner of the ${qt.name}`); else if(n>=50) news(`📉 ${nm} sold ${n} shares of ${qt.ab}`);
        return J({ok:true,got}); }
      return J({err:'nf'},404); }
    /* Game Day "who scores next?": votes for the current score; returns how everyone voted */
    if(url.pathname==='/gd/vote'){ let m={}; try{ m=await req.json(); }catch(e){} if(!this.gdOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS gdvote(gid TEXT, state TEXT, pid TEXT, side TEXT, ts INTEGER, PRIMARY KEY(gid,state,pid))'); this.gdOk=1; }
      const gid=String(m.gid||'').replace(/\D/g,'').slice(0,14), state=String(m.state||'').replace(/[^0-9-]/g,'').slice(0,9), pid=cleanPid(m.pid), side=m.side==='h'||m.side==='a'?m.side:'';
      if(!gid||!state) return J({err:'bad'},400); if(side&&pid.length>=8) this.sql.exec('INSERT INTO gdvote(gid,state,pid,side,ts) VALUES(?,?,?,?,?) ON CONFLICT(gid,state,pid) DO UPDATE SET side=excluded.side',gid,state,pid,side,Date.now());
      if(Math.random()<.01) this.sql.exec('DELETE FROM gdvote WHERE ts<?',Date.now()-3*864e5);
      const r=this.sql.exec("SELECT SUM(CASE WHEN side='h' THEN 1 ELSE 0 END) h,SUM(CASE WHEN side='a' THEN 1 ELSE 0 END) a FROM gdvote WHERE gid=? AND state=?",gid,state).one(); return J({h:r.h||0,a:r.a||0}); }
    /* Sports Center pick'em: pick a winner before the game starts; settled from the final scores */
    /* one-time fix (Dec 2026): Max (maxbtheking, "gg" in the team market) got coins from two bugs (selling strength with no limit,
       and pumping a game stock then selling). Undo it: every team he bought goes to the owner, his game stocks are removed,
       his coins go back to what he had before the bugs, then he gets 100,000 coins as a present from the owner. */
    if(!this.fixMax2){ this.fixMax2=1; if(!(await this.s.get('fixMax2'))){ await this.s.put('fixMax2',{started:Date.now()}); const M=new Map(), out={teams:[],names:[]};
        try{ for(const r of this.sql.exec("SELECT pid,name FROM pl WHERE lower(replace(name,' ','')) IN ('max','maxbtheking','maxbetheking')")) M.set(r.pid,r.name); }catch(e){}
        try{ for(const r of this.sql.exec("SELECT DISTINCT pid,name FROM gsh WHERE lower(name) IN ('max','maxbtheking','maxbetheking')")) if(!M.has(r.pid)) M.set(r.pid,r.name); }catch(e){}
        const ownerOk=async p=>{ try{ const r=await this.env.CHAT.get(this.env.CHAT.idFromName('SITE')).fetch('https://do/authpid',{method:'POST',body:JSON.stringify({pid:p})}); return (await r.json()).lvl==='full'; }catch(e){ return false; } };
        let owner=null; try{ for(const r of this.sql.exec("SELECT pid,SUM(qty) q FROM mkh WHERE lower(name)='aiden' GROUP BY pid ORDER BY q DESC").toArray()) if(await ownerOk(r.pid)){ owner=r.pid; break; } }catch(e){}
        for(const [p,n] of M){ out.names.push(n);
          try{ this.sql.exec('DELETE FROM gsh WHERE pid=?',p); }catch(e){}
          if(owner){ try{ for(const r of this.sql.exec('SELECT sym,qty FROM mkh WHERE pid=? AND qty>0',p).toArray()){
              const cur=this.sql.exec('SELECT qty FROM mkh WHERE pid=? AND sym=?',owner,r.sym).toArray()[0];
              if(cur) this.sql.exec('UPDATE mkh SET qty=MIN(500,qty+?) WHERE pid=? AND sym=?',r.qty,owner,r.sym); else this.sql.exec("INSERT INTO mkh(pid,name,sym,qty,cost,dday) VALUES(?,'aiden',?,?,0,'')",owner,r.sym,r.qty);
              this.sql.exec('DELETE FROM mkh WHERE pid=? AND sym=?',p,r.sym); this.sql.exec('DELETE FROM mko WHERE sym=?',r.sym); out.teams.push(r.sym); } }catch(e){ out.err=String(e).slice(0,120); } }
          this.queue(p,'coinfix',{}); }
        if(owner) try{ this.sql.exec("DELETE FROM mkc WHERE pid=? AND why LIKE '%gg bought out%'",owner); }catch(e){}
        const main=[...M.entries()].find(([p,n])=>/maxb/i.test(n.replace(/\s/g,'')))||[...M.entries()][0];
        if(main) this.queue(main[0],'gift',{what:'coins',n:100000,note:'A present from the owner 🎁'});
        await this.s.put('fixMax2',{ts:Date.now(),people:M.size,names:out.names,teams:out.teams,ownerFound:!!owner,gift:main?main[1]:null,err:out.err||null}); } }
    /* one-time follow-up (Dec 2026): the owner keeps only the 5 teams Max took from him (Bills, 49ers, Vikings, Oilers, Lakers);
       every other team Max had bought is released so nobody owns it. Teams Max bought again afterwards stay his. */
    if(!this.fixMax3){ this.fixMax3=1; if(!(await this.s.get('fixMax3'))){ await this.s.put('fixMax3',{started:Date.now()}); const out={freed:[],kept:[]};
      try{ const info=(await this.s.get('fixMax2'))||{}, KEEP=new Set(['nfl:BUF','nfl:SF','nfl:MIN','nhl:EDM','nba:LAL']);
        const o=this.sql.exec("SELECT pid FROM mkh WHERE sym='nfl:BUF' AND qty>0 AND lower(name)='aiden'").toArray()[0];
        if(o) for(const sym of info.teams||[]){ if(KEEP.has(sym)){ out.kept.push(sym); continue; } const r=this.sql.exec('SELECT qty FROM mkh WHERE pid=? AND sym=?',o.pid,sym).toArray()[0];
          if(r){ this.sql.exec('DELETE FROM mkh WHERE pid=? AND sym=?',o.pid,sym); this.sql.exec('DELETE FROM mko WHERE sym=?',sym); out.freed.push(sym); } }
        else out.err='owner not found'; }catch(e){ out.err=String(e).slice(0,120); }
      await this.s.put('fixMax3',{ts:Date.now(),...out}); } }
    if(url.pathname==='/gs/fixinfo3') return J((await this.s.get('fixMax3'))||{});
    if(url.pathname==='/gs/fixinfo') return J((await this.s.get('fixMax2'))||{});
    /* Rival Stocks: always open. Prices follow how many people play each game (last day and last 2 weeks), drift up and down on their own, and rise when players buy */
    /* one-time (Dec 2026): the owner keeps only the Montreal Canadiens; every other team and game stock he holds is removed */
    if(!this.fixOwn1){ this.fixOwn1=1; if(!(await this.s.get('fixOwn1'))){ await this.s.put('fixOwn1',{started:Date.now()}); const out={pids:[],teams:0,stocks:0};
      try{ const ok=async p=>{ try{ const r=await this.env.CHAT.get(this.env.CHAT.idFromName('SITE')).fetch('https://do/authpid',{method:'POST',body:JSON.stringify({pid:p})}); return (await r.json()).lvl==='full'; }catch(e){ return false; } };
        const cand=new Set(); for(const t of ['mkh','gsh']) try{ for(const r of this.sql.exec(`SELECT DISTINCT pid FROM ${t} WHERE lower(name)='aiden'`)) cand.add(r.pid); }catch(e){}
        for(const p of cand) if(await ok(p)){ out.pids.push(p);
          try{ out.stocks+=this.sql.exec('SELECT COUNT(*) c FROM gsh WHERE pid=?',p).toArray()[0].c; this.sql.exec('DELETE FROM gsh WHERE pid=?',p); }catch(e){}
          try{ out.teams+=this.sql.exec("SELECT COUNT(*) c FROM mkh WHERE pid=? AND sym<>'nhl:MTL'",p).toArray()[0].c; this.sql.exec("DELETE FROM mkh WHERE pid=? AND sym<>'nhl:MTL'",p); }catch(e){} }
        await this.s.put('ownerPids',out.pids); }catch(e){ out.err=String(e).slice(0,120); }
      await this.s.put('fixOwn1',{ts:Date.now(),...out}); } }
    /* one-time restore (Dec 11 2026): undo this morning's buyouts made with money from the stock-pump glitch.
       Max keeps only the Bears and Lions, Lucas's teams are freed, Ashton gets 35 Hurricanes shares, people who were bought out get their shares back,
       and game stocks bought with glitch money are removed. */
    if(!this.fixRst1){ this.fixRst1=1; if(!(await this.s.get('fixRst1'))){ await this.s.put('fixRst1',{started:Date.now()}); const out={freed:0,restored:[],err:null}; const day=new Date().toISOString().slice(0,10);
      try{ const pidOf=n=>{ const r=this.sql.exec('SELECT pid FROM mkh WHERE lower(name)=? LIMIT 1',n).toArray()[0]||this.sql.exec('SELECT pid FROM pl WHERE lower(name)=? ORDER BY last DESC LIMIT 1',n).toArray()[0]; return r&&r.pid; };
        const put=(p,n,sym,q)=>{ if(!p) return; const cur=this.sql.exec('SELECT qty FROM mkh WHERE pid=? AND sym=?',p,sym).toArray()[0]; if(cur) this.sql.exec('UPDATE mkh SET qty=? WHERE pid=? AND sym=?',Math.max(cur.qty,q),p,sym); else this.sql.exec('INSERT INTO mkh(pid,name,sym,qty,cost,dday) VALUES(?,?,?,?,0,?)',p,n,sym,q,day); out.restored.push(n+' '+sym+' '+q); };
        const max=pidOf('maxbtheking'), lucas=pidOf('lucas');
        if(max){ out.freed+=this.sql.exec("SELECT COUNT(*) c FROM mkh WHERE pid=? AND sym NOT IN ('nfl:CHI','nfl:DET')",max).toArray()[0].c; this.sql.exec("DELETE FROM mkh WHERE pid=? AND sym NOT IN ('nfl:CHI','nfl:DET')",max); this.sql.exec("DELETE FROM gsh WHERE pid=?",max); }
        if(lucas){ out.freed+=this.sql.exec('SELECT COUNT(*) c FROM mkh WHERE pid=?',lucas).toArray()[0].c; this.sql.exec('DELETE FROM mkh WHERE pid=?',lucas); }
        const isaac=pidOf('isaacgameboii'); if(isaac) this.sql.exec('DELETE FROM gsh WHERE pid=?',isaac);
        put(pidOf('ashton safonov'),'ashton safonov','nhl:CAR',35);
        put(pidOf('olivia'),'olivia','nhl:DET',4); put(pidOf('carcos'),'carcos','mlb:TB',4); put(pidOf('carcos'),'carcos','nhl:TOR',2); put(pidOf('sam'),'Sam','nba:DET',7);
        const k=this.sql.exec("SELECT p.pid,p.name FROM pl p WHERE p.pid LIKE 'k70iyk%' LIMIT 1").toArray()[0]; if(k){ put(k.pid,k.name,'nba:DET',10); put(k.pid,k.name,'nba:WSH',1); put(k.pid,k.name,'mlb:SEA',1); }
        const since=Date.parse('2026-12-11T05:00:00Z'); out.reset=[]; for(const p of [max,lucas,isaac]) if(p){ this.queue(p,'coinreset',{since,cap:150000,msg:'Your coins were put back to how they were before today’s market glitch. Thanks for your patience!'}); out.reset.push(p.slice(0,6)); }
        this.sql.exec("DELETE FROM mko"); }catch(e){ out.err=String(e).slice(0,160); }
      await this.s.put('fixRst1',{ts:Date.now(),...out}); } }
    if(url.pathname==='/gs/fixrst') return J((await this.s.get('fixRst1'))||{});
    /* remove Isaac's (isaacgameboii) team-share records from the morning of Dec 11 (ET) */
    if(!this.fixIsa1){ this.fixIsa1=1; if(!(await this.s.get('fixIsa1'))){ const out={news:0,held:0}; try{ const r=this.sql.exec("SELECT pid FROM pl WHERE lower(name)='isaacgameboii' ORDER BY last DESC").toArray(); const a=Date.parse('2026-12-11T05:00:00Z'), b=Date.parse('2026-12-11T17:00:00Z');
        out.news=this.sql.exec("SELECT COUNT(*) c FROM mkn WHERE lower(txt) LIKE '%isaacgameboii%' AND ts>=? AND ts<?",a,b).toArray()[0].c; this.sql.exec("DELETE FROM mkn WHERE lower(txt) LIKE '%isaacgameboii%' AND ts>=? AND ts<?",a,b);
        for(const x of r){ out.held+=this.sql.exec('SELECT COUNT(*) c FROM mkh WHERE pid=?',x.pid).toArray()[0].c; this.sql.exec('DELETE FROM mkh WHERE pid=?',x.pid); this.sql.exec('DELETE FROM mkc WHERE pid=? AND ts>=? AND ts<?',x.pid,a,b); } }catch(e){ out.err=String(e).slice(0,120); }
      await this.s.put('fixIsa1',{ts:Date.now(),...out}); } }
    if(url.pathname==='/gs/fixisa') return J((await this.s.get('fixIsa1'))||{});
    if(url.pathname==='/gs/fixown') { const f=(await this.s.get('fixOwn1'))||{}; return J({ts:f.ts,teams:f.teams,stocks:f.stocks,owners:(f.pids||[]).length,err:f.err||null}); }
    /* the owner made the game, so coins other players spend in the team market and game stocks are counted as his earnings */
    /* coin gifts between players: find someone by name and send them coins (the sender's device takes them away first) */
    if(url.pathname==='/cg/find'){ const q=String(url.searchParams.get('q')||'').trim().toLowerCase().replace(/[%_]/g,'').slice(0,24); if(q.length<2) return J({list:[]});
      return J({list:this.sql.exec("SELECT name, MAX(last) last FROM pl WHERE lower(name) LIKE ? AND last>? AND name<>'' GROUP BY lower(name) ORDER BY last DESC LIMIT 10",q+'%',Date.now()-30*864e5).toArray()}); }
    if(url.pathname==='/promo'&&req.method==='POST'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), code=String(m.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,16); if(pid.length<8||!code) return J({err:'bad',msg:'Type a code'},400);
      this.promoInit(); const now=Date.now(); this.prTry=this.prTry||new Map(); const t=this.prTry.get(pid)||[]; const t2=t.filter(x=>now-x<600000); if(t2.length>=10) return J({err:'slow',msg:'Too many tries. Wait a few minutes.'},429); t2.push(now); this.prTry.set(pid,t2);
      const c=this.sql.exec('SELECT * FROM promo WHERE code=?',code).toArray()[0]; if(!c||c.off) return J({err:'nf',msg:'That code doesn\'t work.'},404); if(c.ends&&c.ends<now) return J({err:'ended',msg:'That code has ended.'},410); if(c.uses&&c.used>=c.uses) return J({err:'used',msg:'That code has been used up.'},410);
      if(this.sql.exec('SELECT 1 FROM promor WHERE code=? AND pid=?',code,pid).toArray().length) return J({err:'again',msg:'You already used this code.'},409);
      const nm=cleanName(m.name); this.sql.exec('INSERT INTO promor(code,pid,name,ts) VALUES(?,?,?,?)',code,pid,nm,now); this.sql.exec('UPDATE promo SET used=used+1 WHERE code=?',code); this.queue(pid,'gift',{what:'coins',n:c.coins,note:'Code '+code}); return J({ok:true,coins:c.coins}); }
    if(url.pathname==='/rulesok'&&req.method==='POST'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), id=String(m.id||'').slice(0,20); if(pid.length<8||!id) return J({err:'bad'},400); this.rulesInit(); this.sql.exec('INSERT OR IGNORE INTO rulesok(id,pid,ts) VALUES(?,?,?)',id,pid,Date.now()); return J({ok:true}); }
    if(url.pathname==='/cg/send'&&req.method==='POST'){ let m={}; try{ m=await req.json(); }catch(e){} const now=Date.now(), pid=String(m.pid||'').slice(0,40), from=String(m.name||'Someone').replace(/[<>]/g,'').slice(0,24)||'Someone';
      const to=String(m.to||'').trim().toLowerCase().slice(0,24), n=Math.floor(+m.n||0), msg=String(m.msg||'').replace(/[<>]/g,'').slice(0,80);
      { const ld=((await this.s.get('settings'))||{}).lockdown; if(ld&&ld.on) return J({err:'lockdown',msg:'Coin gifts are paused by the admin for a little while.'},423); }
      if(!this.cgOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS cgift(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, fpid TEXT, fname TEXT, tpid TEXT, tname TEXT, n INTEGER, msg TEXT)'); this.cgOk=1; }
      if(!pid||!to||n<1) return J({err:'bad'},400);
      if(await this.noGift(pid,from)) return J({err:'nogift',msg:'The owner turned off giving coins for your account.'},403);
      const own=this.ownerPids.has(pid); if(n>(own?10000000:100000)) return J({err:'max',max:own?10000000:100000},400);
      if(!own){ const d=this.sql.exec('SELECT COUNT(*) c, COALESCE(SUM(n),0) s FROM cgift WHERE fpid=? AND ts>?',pid,now-864e5).toArray()[0]; if(d.c>=10) return J({err:'many'},429); if(d.s+n>250000) return J({err:'daycap',left:Math.max(0,250000-d.s)},429); }
      const t=this.sql.exec('SELECT pid,name FROM pl WHERE lower(name)=? ORDER BY last DESC LIMIT 1',to).toArray()[0]; if(!t) return J({err:'nouser'},404); if(t.pid===pid) return J({err:'self'},400);
      this.sql.exec('INSERT INTO cgift(ts,fpid,fname,tpid,tname,n,msg) VALUES(?,?,?,?,?,?,?)',now,pid,from,t.pid,t.name,n,msg); this.queue(t.pid,'coingift',{n,from,msg});
      return J({ok:true,to:t.name}); }
    /* Real-company stocks (parody names, real prices from Yahoo, 1 coin = $1). Player trades never move these prices. */
    /* ---------- Rival Bank loans: borrow coins against your stocks and crypto. Don't pay back in time and the bank takes your stocks. ---------- */
    if(url.pathname.startsWith('/ln/')){ const now=Date.now(); this.lnInit(); await this.lnSettle(true);
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      const score=(this.sql.exec('SELECT score FROM lnc WHERE pid=?',pid).toArray()[0]||{score:600}).score, ltv=+(.3+Math.max(0,score-300)/550*.4).toFixed(3);
      const H=await this.lnHold(pid), col=Math.floor(H.reduce((a,h)=>a+h.val,0)), max=Math.max(0,Math.min(200000,Math.floor(col*ltv/50)*50)), L=this.lnOpen(pid);
      if(url.pathname==='/ln/me') return J({score,ltv,col,max,loan:L,hold:H.slice(0,15).map(h=>({n:h.n,qty:h.qty,val:Math.round(h.val),k:h.k})),hist:this.sql.exec("SELECT amt,owe,due,st,ts,seized FROM ln WHERE pid=? AND st!='open' ORDER BY id DESC LIMIT 10",pid).toArray(),terms:LN_TERMS,now});
      if(url.pathname==='/ln/take'){ if(L) return J({err:'have',msg:'You already have a loan. Pay it back first.'},400); const amt=Math.floor(+m.amt||0), d=LN_TERMS[m.days]?+m.days:3;
        if(amt<100) return J({err:'min',msg:'Borrow at least 100 coins'},400); if(amt>max) return J({err:'max',msg:`You can borrow up to ${max.toLocaleString()} right now`},400);
        const owe=Math.ceil(amt*(1+LN_TERMS[d])), due=now+d*864e5; this.sql.exec("INSERT INTO ln(pid,name,amt,owe,due,st,ts,seized) VALUES(?,?,?,?,?,'open',?,'')",pid,nmP,amt,owe,due,now); return J({ok:true,amt,owe,due}); }
      if(url.pathname==='/ln/repay'){ if(!L) return J({err:'none',msg:'You have no loan to pay back'},400); if(Math.floor(+m.n||0)!==L.owe) return J({err:'amt',owe:L.owe,msg:'Pay back exactly '+L.owe.toLocaleString()},400);
        this.sql.exec("UPDATE ln SET st='paid' WHERE id=?",L.id); this.sql.exec('INSERT INTO lnc(pid,score) VALUES(?,630) ON CONFLICT(pid) DO UPDATE SET score=MIN(850,score+30)',pid); return J({ok:true}); }
      return J({err:'nf'},404); }
    /* ---------- Clans: team up, share a clan bank, and win the weekly clan war (1 point per minute members spend playing games) ---------- */
    if(url.pathname.startsWith('/cl/')){ const now=Date.now(); this.clInit(); const wk=ftWeek(now); await this.clSettle();
      const pts=cid=>Math.round(this.sql.exec('SELECT COALESCE(SUM(pts),0) p FROM clmp WHERE wk=? AND cid=?',wk,cid).one().p);
      const allPts=cid=>Math.round(this.sql.exec('SELECT COALESCE(SUM(pts),0) p FROM clmp WHERE cid=?',cid).one().p);
      const info=c=>{ const ap=allPts(c.id), lv=clLevel(ap); return {id:c.id,name:c.name,tag:c.tag,emo:c.emo,bank:c.bank,n:this.sql.exec('SELECT COUNT(*) n FROM clm WHERE cid=?',c.id).one().n,pts:pts(c.id),lv,all:ap,next:CL_LV[lv]||null,cur:CL_LV[lv-1],cap:clCap(lv)+Math.min(20,(JSON.parse(c.bst||'{}').slots||0)*5),color:c.color||'',desc:c.dsc||'',recruit:!!c.recruit,goal:c.goal||'',goalN:c.goalN||0,tro:this.sql.exec('SELECT COUNT(*) n FROM clt WHERE cid=?',c.id).one().n,on:this.sql.exec('SELECT COUNT(*) n FROM clm m JOIN pl p ON p.pid=m.pid WHERE m.cid=? AND p.last>?',c.id,now-90000).one().n}; };
      const ciStreak=cid=>{ const day=Math.floor((now-5*3600e3)/864e5), C={}; for(const r of this.sql.exec('SELECT day,COUNT(*) n FROM clci WHERE cid=? AND day>? GROUP BY day',cid,day-120)) C[r.day]=r.n; let d=(C[day]||0)>=3?day:day-1, n=0; while((C[d]||0)>=3){ n++; d--; } return n; };
      const quest=(c,mem)=>{ const goal=Math.max(300,mem*100), got=pts(c.id), done=!!this.sql.exec('SELECT 1 FROM clq WHERE cid=? AND wk=?',c.id,wk).toArray().length;
        if(!done&&got>=goal){ this.sql.exec('INSERT OR IGNORE INTO clq(cid,wk) VALUES(?,?)',c.id,wk); this.sql.exec('UPDATE cln SET bank=bank+50000 WHERE id=?',c.id); this.clBH(c.id,'Weekly quest','bonus',50000); clog(c.id,'🗺️ Weekly quest done! +50,000 coins in the clan bank'); return {goal,got,done:true,r:50000}; }
        return {goal,got,done,r:50000}; };
      const clog=(cid,t)=>{ this.sql.exec('INSERT INTO cll(cid,ts,txt) VALUES(?,?,?)',cid,now,String(t).slice(0,160)); if(Math.random()<.1) this.sql.exec('DELETE FROM cll WHERE id<(SELECT MAX(id)-500 FROM cll)'); };
      /* clan banks grow once a day (US Eastern midnight): under 1,000,000 they double (but doubling stops at 1,000,000); from 1,000,000 they grow 40% a day up to 10,000,000; at 10,000,000+ they only grow when members add coins */
      { const day=Math.floor((now-5*3600e3)/864e5), last=(await this.s.get('clDbl'))||0;
        if(day>last){ await this.s.put('clDbl',day); if(last) for(const c of this.sql.exec('SELECT id,bank FROM cln WHERE bank>0').toArray()){ const add=c.bank<1e6?Math.min(c.bank,1e6-c.bank):c.bank<1e7?Math.min(Math.floor(c.bank*.4),1e7-c.bank):0; if(add<=0) continue; this.sql.exec('UPDATE cln SET bank=bank+? WHERE id=?',add,c.id); this.clBH(c.id,'Daily bonus','bonus',add); clog(c.id,`📈 Daily bonus: the clan bank grew by ${add.toLocaleString()} coins!`); } } }
      const full=c=>{ clAward(c); const I=info(c); return {...I,quest:quest(c,I.n),streak:ciStreak(c.id),members:this.sql.exec('SELECT pid,name,role,ts,(SELECT last FROM pl WHERE pl.pid=clm.pid) last FROM clm WHERE cid=? ORDER BY ts',c.id).toArray().map(r=>({name:r.name,lead:r.pid===c.leader,ts:r.ts,last:r.last||0,pts:Math.round((this.sql.exec('SELECT pts FROM clmp WHERE wk=? AND pid=? AND cid=?',wk,r.pid,c.id).toArray()[0]||{pts:0}).pts)})).sort((a,b)=>b.pts-a.pts),log:this.sql.exec('SELECT ts,txt FROM cll WHERE cid=? ORDER BY id DESC LIMIT 15',c.id).toArray(),bh:this.sql.exec('SELECT ts,who,kind,n,after FROM clbh WHERE cid=? ORDER BY id DESC LIMIT 30',c.id).toArray(),tro:this.sql.exec('SELECT k,ts,txt FROM clt WHERE cid=? ORDER BY ts DESC',c.id).toArray(),bst:JSON.parse(c.bst||'{}'),pin:c.pin||'',shop:CL_SHOP}; };
      /* contests the owner runs: when time is up the scores freeze and the owner decides who gets the prize */
      for(const x of this.sql.exec("SELECT id FROM clx WHERE st='open' AND ends<?",now).toArray()) this.sql.exec("UPDATE clx SET st='ended', fin=? WHERE id=?",JSON.stringify(this.clTot()),x.id);
      const cxView=x=>({id:x.id,title:x.title,prize:x.prize,start:x.start,ends:x.ends,st:x.st,win:x.win?JSON.parse(x.win):null,board:this.clBoard(x)});
      if(url.pathname==='/cl/contests') return J({now,list:this.sql.exec("SELECT * FROM clx WHERE st='open' OR ts>? ORDER BY id DESC LIMIT 6",now-14*864e5).toArray().map(cxView)});
      /* automatic trophies: levels, bank size, members */
      function clAward(c){ const ap=allPts(c.id), lv=clLevel(ap), n=this2.sql.exec('SELECT COUNT(*) n FROM clm WHERE cid=?',c.id).one().n;
        for(const L of [2,3,5,7,10]) if(lv>=L) this2.clTro(c.id,'lv'+L,`⭐ Reached clan level ${L}`);
        for(const [b,t] of [[1e6,'💰 Clan bank reached 1,000,000'],[1e7,'💎 Clan bank reached 10,000,000']]) if(c.bank>=b) this2.clTro(c.id,'bank'+b,t);
        for(const k of [5,10,20]) if(n>=k) this2.clTro(c.id,'mem'+k,`👥 ${k} members`);
        const B=JSON.parse(c.bst||'{}'); if(lv>(B.lvSeen||1)){ for(let L=(B.lvSeen||1)+1;L<=lv;L++) clog(c.id,`🎉 LEVEL UP! The clan reached level ${L}!`); B.lvSeen=lv; c.bst=JSON.stringify(B); this2.sql.exec('UPDATE cln SET bst=? WHERE id=?',c.bst,c.id); } }
      const this2=this;
      if(url.pathname==='/cl/list') return J({wk,clans:this.sql.exec('SELECT * FROM cln').toArray().map(info).sort((a,b)=>b.pts-a.pts||b.n-a.n).slice(0,60),last:(await this.s.get('clWin'))||null,ends:Date.parse(wk+'T00:00:00Z')+7*864e5,prizes:CL_PRIZE});
      if(url.pathname==='/cl/get'){ const c=this.sql.exec('SELECT * FROM cln WHERE id=?',+url.searchParams.get('id')||0).toArray()[0]; if(!c) return J({err:'nf'},404); return J({clan:full(c)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      const me=this.sql.exec('SELECT cid,role FROM clm WHERE pid=?',pid).toArray()[0], my=me&&this.sql.exec('SELECT * FROM cln WHERE id=?',me.cid).toArray()[0];
      const chat=cid=>this.sql.exec('SELECT id,ts,name,txt FROM clc WHERE cid=? ORDER BY id DESC LIMIT 50',cid).toArray().reverse();
      if(url.pathname==='/cl/me') return J({clan:my?full(my):null,lead:my?my.leader===pid:false,chat:my?chat(my.id):[]});
      if(url.pathname==='/cl/create'){ if(my) return J({err:'in',msg:'Leave your clan first'},400); const nm=String(m.cname||'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,20), tag=String(m.tag||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4), emo=[...String(m.emo||'🛡️')].slice(0,2).join('');
        if(nm.length<3||tag.length<2) return J({err:'bad',msg:'Clan name needs 3+ letters and the tag 2–4 letters'},400); if(CHAT_BAD.some(r=>{ r.lastIndex=0; return r.test(nm+' '+tag); })) return J({err:'bad',msg:'Pick a different name'},400);
        if(this.sql.exec('SELECT 1 FROM cln WHERE lower(name)=lower(?) OR tag=?',nm,tag).toArray().length) return J({err:'taken',msg:'That name or tag is taken'},400);
        this.sql.exec('INSERT INTO cln(name,tag,emo,leader,bank,ts) VALUES(?,?,?,?,0,?)',nm,tag,emo,pid,now); const id=this.sql.exec('SELECT last_insert_rowid() id').one().id; this.sql.exec("INSERT INTO clm(pid,cid,name,role,ts) VALUES(?,?,?,'lead',?)",pid,id,nmP,now); clog(id,`${emo} ${nmP} started the clan!`); return J({ok:true,id}); }
      if(url.pathname==='/cl/join'){ if(my) return J({err:'in',msg:'Leave your clan first'},400); const c=this.sql.exec('SELECT * FROM cln WHERE id=?',+m.id||0).toArray()[0]; if(!c) return J({err:'nf',msg:'Clan not found'},400);
        { const cap=clCap(clLevel(allPts(c.id)))+Math.min(20,(this.clBst(c.id).slots||0)*5); if(this.sql.exec('SELECT COUNT(*) n FROM clm WHERE cid=?',c.id).one().n>=cap) return J({err:'full',msg:`That clan is full (${cap} members)`},400); } this.sql.exec("INSERT INTO clm(pid,cid,name,role,ts) VALUES(?,?,?,'mem',?)",pid,c.id,nmP,now); clog(c.id,`👋 ${nmP} joined`); return J({ok:true}); }
      if(!my) return J({err:'none',msg:"You're not in a clan"},400);
      if(url.pathname==='/cl/leave'){ this.sql.exec('DELETE FROM clm WHERE pid=?',pid); clog(my.id,`🚪 ${nmP} left`);
        if(my.leader===pid){ const nx=this.sql.exec('SELECT pid,name FROM clm WHERE cid=? ORDER BY ts LIMIT 1',my.id).toArray()[0]; if(nx){ this.sql.exec('UPDATE cln SET leader=? WHERE id=?',nx.pid,my.id); this.sql.exec("UPDATE clm SET role='lead' WHERE pid=?",nx.pid); clog(my.id,`👑 ${nx.name} is the new leader`); }
          else { if(my.bank>0) this.queue(pid,'pay',{n:my.bank,why:`Your clan ${my.name} closed, so its bank came to you`}); this.sql.exec('DELETE FROM cln WHERE id=?',my.id); } } return J({ok:true}); }
      /* clan chat: only clan members see it; every message also pops up for the owner */
      if(url.pathname==='/cl/chat'){ if(m.txt==null) return J({chat:chat(my.id)}); let txt=String(m.txt||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,200); if(!txt) return J({err:'bad'},400);
        const lt=this.sql.exec('SELECT MAX(ts) t FROM clc WHERE pid=?',pid).one().t||0; if(now-lt<2000) return J({err:'fast',msg:'Slow down a little'},429);
        for(const r of CHAT_BAD){ r.lastIndex=0; txt=txt.replace(r,w=>'*'.repeat(w.length)); }
        this.sql.exec('INSERT INTO clc(cid,ts,pid,name,txt) VALUES(?,?,?,?,?)',my.id,now,pid,nmP,txt); if(Math.random()<.05) this.sql.exec('DELETE FROM clc WHERE id<(SELECT MAX(id)-20000 FROM clc)');
        const own=this.ownerPids||new Set(); if(!own.has(pid)) for(const op of own) this.queue(op,'clchat',{clan:my.emo+' '+my.name,tag:my.tag,name:nmP,txt});
        return J({ok:true,chat:chat(my.id)}); }
      /* daily check-in: every member can check in once a day and the clan bank gets 500 coins */
      if(url.pathname==='/cl/checkin'){ const day=Math.floor((now-5*3600e3)/864e5); const r=this.sql.exec('INSERT OR IGNORE INTO clci(pid,day,cid) VALUES(?,?,?)',pid,day,my.id); if(!r.rowsWritten) return J({err:'done',msg:'You already checked in today. Come back tomorrow!'},400);
        const ciN=(this.premOf(pid)?1000:500)*((this.clBst(my.id).ci2||0)>now?2:1); this.sql.exec('UPDATE cln SET bank=bank+? WHERE id=?',ciN,my.id); this.clBH(my.id,nmP+' (check-in)','in',ciN); const tot=this.sql.exec('SELECT COUNT(*) n FROM clci WHERE cid=?',my.id).one().n; for(const k of [25,100,500]) if(tot>=k) this.clTro(my.id,'ci'+k,`✅ ${k} member check-ins`); return J({ok:true,today:this.sql.exec('SELECT COUNT(*) n FROM clci WHERE cid=? AND day=?',my.id,day).one().n}); }
      if(url.pathname==='/cl/donate'){ const n=Math.floor(+m.n||0); if(n<1||n>1000000) return J({err:'bad'},400); this.sql.exec('UPDATE cln SET bank=bank+? WHERE id=?',n,my.id); this.clBH(my.id,nmP,'in',n); clog(my.id,`🪙 ${nmP} put ${n.toLocaleString()} in the clan bank`); return J({ok:true}); }
      if(my.leader!==pid) return J({err:'lead',msg:'Only the clan leader can do that'},400);
      const tgt=this.sql.exec('SELECT pid,name FROM clm WHERE cid=? AND name=?',my.id,cleanName(m.who)).toArray()[0];
      /* clan shop: the leader spends the clan bank on boosts for the whole clan */
      if(url.pathname==='/cl/buy'){ const it=CL_SHOP.find(x=>x.k===m.k); if(!it) return J({err:'bad'},400); if(my.bank<it.cost) return J({err:'bank',msg:`The clan bank needs ${it.cost.toLocaleString()} coins`},400);
        const b=this.clBst(my.id); if(it.k==='slots'){ if((b.slots||0)>=4) return J({err:'max',msg:'Your clan already has all the extra slots'},400); b.slots=(b.slots||0)+1; } else if(it.k==='emo'){ const e=[...String(m.emo||'')].slice(0,2).join(''); if(!e) return J({err:'bad'},400); this.sql.exec('UPDATE cln SET emo=? WHERE id=?',e,my.id); }
          else if(it.k==='rain'){ const on=this.sql.exec('SELECT m.pid FROM clm m JOIN pl p ON p.pid=m.pid WHERE m.cid=? AND p.last>?',my.id,now-90000).toArray(); if(!on.length) return J({err:'none',msg:'Nobody in the clan is online right now'},400); for(const r of on) this.queue(r.pid,'pay',{n:2000,why:`🌧️ COIN RAIN from your clan ${my.name}!`}); } else b[it.k]=Math.max(now,b[it.k]||0)+864e5;
        this.sql.exec('UPDATE cln SET bank=bank-?, bst=? WHERE id=?',it.cost,JSON.stringify(b),my.id); this.clBH(my.id,nmP+' bought '+it.n,'out',-it.cost); clog(my.id,`🛒 ${nmP} bought ${it.ic} ${it.n}`); this.clTro(my.id,'shop','🛒 First clan shop purchase'); return J({ok:true}); }
      if(url.pathname==='/cl/desc'){ const cl=v=>{ let t=String(v||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim(); for(const r of CHAT_BAD){ r.lastIndex=0; t=t.replace(r,w=>'*'.repeat(w.length)); } return t; };
        const d=m.desc!=null?cl(m.desc).slice(0,200):(my.dsc||''), g=m.goal!=null?cl(m.goal).slice(0,40):(my.goal||''), gN=m.goalN!=null?Math.max(0,Math.min(1e9,Math.floor(+m.goalN||0))):(my.goalN||0), rc=m.recruit!=null?(m.recruit?1:0):(my.recruit||0);
        this.sql.exec('UPDATE cln SET dsc=?,goal=?,goalN=?,recruit=? WHERE id=?',d,g,gN,rc,my.id); return J({ok:true}); }
      if(url.pathname==='/cl/lead'){ if(!tgt||tgt.pid===pid) return J({err:'nf',msg:'Member not found'},400); this.sql.exec('UPDATE cln SET leader=? WHERE id=?',tgt.pid,my.id); this.sql.exec("UPDATE clm SET role='mem' WHERE pid=?",pid); this.sql.exec("UPDATE clm SET role='lead' WHERE pid=?",tgt.pid); clog(my.id,`👑 ${nmP} made ${tgt.name} the new leader`); return J({ok:true}); }
      if(url.pathname==='/cl/pin'){ let t=String(m.txt||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,140); for(const r of CHAT_BAD){ r.lastIndex=0; t=t.replace(r,w=>'*'.repeat(w.length)); } this.sql.exec('UPDATE cln SET pin=? WHERE id=?',t,my.id); clog(my.id,t?`📌 ${nmP} pinned a message`:`📌 ${nmP} removed the pinned message`); return J({ok:true}); }
      if(url.pathname==='/cl/color'){ const col=String(m.color||''); const need=CL_COL[col]; if(!need) return J({err:'bad'},400); const lv=clLevel(allPts(my.id)); if(lv<need) return J({err:'lv',msg:`Your clan needs level ${need} for that color`},400); this.sql.exec('UPDATE cln SET color=? WHERE id=?',col,my.id); clog(my.id,`🎨 ${nmP} changed the clan color`); return J({ok:true}); }
      if(url.pathname==='/cl/kick'){ if(!tgt||tgt.pid===pid) return J({err:'nf',msg:'Member not found'},400); this.sql.exec('DELETE FROM clm WHERE pid=?',tgt.pid); clog(my.id,`👢 ${tgt.name} was removed`); return J({ok:true}); }
      if(url.pathname==='/cl/give'){ const n=Math.floor(+m.n||0); if(await this.noGift(pid,nmP)) return J({err:'nogift',msg:'The owner turned off giving coins for your account.'},403); if(!tgt) return J({err:'nf',msg:'Member not found'},400); if(n<1||n>my.bank) return J({err:'bank',msg:'The clan bank only has '+my.bank.toLocaleString()},400);
        this.sql.exec('UPDATE cln SET bank=bank-? WHERE id=?',n,my.id); this.clBH(my.id,nmP+' → '+tgt.name,'out',-n); this.queue(tgt.pid,'pay',{n,why:`🛡️ Your clan leader gave you ${n.toLocaleString()} coins from the ${my.name} bank`}); clog(my.id,`🎁 ${tgt.name} got ${n.toLocaleString()} from the bank`); return J({ok:true}); }
      return J({err:'nf'},404); }
    /* ---------- Trading post: offer cards + coins for another player's cards + coins. Your side is held until they answer. ---------- */
    if(url.pathname.startsWith('/tp/')){ const now=Date.now(); this.tpInit(); this.tpSettle();
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      const side=x=>({cards:(Array.isArray(x&&x.cards)?x.cards:[]).map(c=>String(c).slice(0,80)).filter(Boolean).slice(0,10),coins:Math.max(0,Math.min(1000000,Math.floor(+(x&&x.coins)||0)))});
      const row=r=>({id:r.id,a:r.aname,b:r.bname,give:JSON.parse(r.give),want:JSON.parse(r.want),st:r.st,ts:r.ts});
      if(url.pathname==='/tp/me') return J({inc:this.sql.exec("SELECT * FROM tp WHERE b=? AND (st='open' OR ts>?) ORDER BY id DESC LIMIT 20",pid,now-864e5).toArray().map(row),out:this.sql.exec("SELECT * FROM tp WHERE a=? AND (st='open' OR ts>?) ORDER BY id DESC LIMIT 20",pid,now-864e5).toArray().map(row)});
      if(url.pathname==='/tp/new'){ const g=side(m.give), w=side(m.want); if(g.coins&&await this.noGift(pid,nmP)) return J({err:'nogift',msg:'The owner turned off giving coins for your account.'},403); if(!g.cards.length&&!g.coins) return J({err:'bad',msg:'Add something to give'},400); if(!w.cards.length&&!w.coins) return J({err:'bad',msg:'Add something you want back'},400);
        const b=this.sql.exec('SELECT pid,name FROM pl WHERE lower(name)=lower(?) ORDER BY last DESC LIMIT 1',cleanName(m.to)).toArray()[0]; if(!b) return J({err:'who',msg:'No player with that name'},400); if(b.pid===pid) return J({err:'self',msg:"You can't trade with yourself"},400);
        if(this.sql.exec("SELECT COUNT(*) n FROM tp WHERE a=? AND st='open'",pid).one().n>=10) return J({err:'max',msg:'You have 10 offers waiting already'},400);
        this.sql.exec("INSERT INTO tp(a,aname,b,bname,give,want,st,ts) VALUES(?,?,?,?,?,?,'open',?)",pid,nmP,b.pid,b.name,JSON.stringify(g),JSON.stringify(w),now); this.queue(b.pid,'note',{title:'🤝 Trade offer!',text:`${nmP} sent you a trade offer. Open the Trading Post to see it.`}); return J({ok:true,to:b.name}); }
      const t=this.sql.exec("SELECT * FROM tp WHERE id=? AND st='open'",Math.floor(+m.id||0)).toArray()[0]; if(!t) return J({err:'gone',msg:'That offer is gone'},400); const G=JSON.parse(t.give), Wt=JSON.parse(t.want);
      if(url.pathname==='/tp/accept'){ if(t.b!==pid) return J({err:'bad'},400); this.sql.exec("UPDATE tp SET st='done',ts=? WHERE id=?",now,t.id); this.queue(t.a,'cards',{ids:Wt.cards,n:Wt.coins,why:`🤝 ${nmP} accepted your trade!`}); return J({ok:true,give:G}); }
      if(url.pathname==='/tp/decline'){ if(t.b!==pid) return J({err:'bad'},400); this.sql.exec("UPDATE tp SET st='declined',ts=? WHERE id=?",now,t.id); this.queue(t.a,'cards',{ids:G.cards,n:G.coins,why:`${nmP} said no to your trade, so your side came back`}); return J({ok:true}); }
      if(url.pathname==='/tp/cancel'){ if(t.a!==pid) return J({err:'bad'},400); this.sql.exec("UPDATE tp SET st='cancel',ts=? WHERE id=?",now,t.id); return J({ok:true,give:G}); }
      return J({err:'nf'},404); }
    /* ---------- Player shops: list cards and crates at your own price; buyers pay, sellers get 97% ---------- */
    if(url.pathname.startsWith('/sh/')){ const now=Date.now(); this.shInit(); this.ctInit();
      const title=p=>this.sql.exec('SELECT title,emo FROM sho WHERE pid=?',p).toArray()[0];
      if(url.pathname==='/sh/list'){ const L=this.sql.exec("SELECT id,pid,name,item,price,ts FROM shp WHERE st='open' ORDER BY id DESC LIMIT 400").toArray(), T={};
        for(const r of L) if(!T[r.pid]) T[r.pid]=title(r.pid)||null; return J({items:L.map(r=>({id:r.id,name:r.name,item:r.item,price:r.price,shop:T[r.pid]?T[r.pid].emo+' '+T[r.pid].title:r.name+"'s shop",ts:r.ts}))}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/sh/me') return J({shop:title(pid)||null,items:this.sql.exec("SELECT id,item,price,st,ts FROM shp WHERE pid=? AND (st='open' OR ts>?) ORDER BY id DESC LIMIT 40",pid,now-3*864e5).toArray()});
      if(url.pathname==='/sh/name'){ const t=String(m.title||'').replace(/[<>]/g,'').trim().slice(0,24), e=[...String(m.emo||'🏪')].slice(0,2).join(''); if(t.length<3) return J({err:'bad',msg:'Shop name needs 3+ letters'},400); if(CHAT_BAD.some(r=>{ r.lastIndex=0; return r.test(t); })) return J({err:'bad',msg:'Pick a different name'},400);
        this.sql.exec('INSERT INTO sho(pid,title,emo) VALUES(?,?,?) ON CONFLICT(pid) DO UPDATE SET title=excluded.title,emo=excluded.emo',pid,t,e); return J({ok:true}); }
      if(url.pathname==='/sh/sell'){ const item=String(m.item||'').slice(0,90), price=Math.floor(+m.price||0); if(!/^(card|crate):/.test(item)||price<1||price>5000000) return J({err:'bad',msg:'Price must be 1 to 5,000,000'},400);
        if(this.sql.exec("SELECT COUNT(*) n FROM shp WHERE pid=? AND st='open'",pid).one().n>=12) return J({err:'max',msg:'Your shop is full (12 items)'},400);
        if(item.startsWith('crate:')){ const k=item.slice(6); if(!CRT[k]) return J({err:'bad'},400); const h=this.sql.exec('SELECT qty FROM ctc WHERE pid=? AND k=?',pid,k).toArray()[0]; if(!h||h.qty<1) return J({err:'have',msg:"You don't have that crate"},400); this.sql.exec('UPDATE ctc SET qty=qty-1 WHERE pid=? AND k=?',pid,k); }
        this.sql.exec("INSERT INTO shp(pid,name,item,price,st,ts) VALUES(?,?,?,?,'open',?)",pid,nmP,item,price,now); return J({ok:true}); }
      const it=this.sql.exec("SELECT * FROM shp WHERE id=? AND st='open'",Math.floor(+m.id||0)).toArray()[0]; if(!it) return J({err:'gone',msg:'Someone already bought that'},400);
      const nmI=it.item.startsWith('crate:')?(CRT[it.item.slice(6)]||{n:'crate'}).n:it.item.split(':')[2]||'a card';
      if(url.pathname==='/sh/buy'){ if(it.pid===pid) return J({err:'own',msg:"That's your own item"},400); if(Math.floor(+m.n||0)!==it.price) return J({err:'price',msg:'The price changed',price:it.price},409);
        this.sql.exec("UPDATE shp SET st='sold',ts=? WHERE id=?",now,it.id); this.queue(it.pid,'pay',{n:Math.floor(it.price*.97),why:`🏪 ${nmP} bought ${nmI} from your shop for ${it.price.toLocaleString()} coins`});
        if(it.item.startsWith('crate:')) this.sql.exec('INSERT INTO ctc(pid,k,qty) VALUES(?,?,1) ON CONFLICT(pid,k) DO UPDATE SET qty=qty+1',pid,it.item.slice(6)); return J({ok:true,item:it.item}); }
      if(url.pathname==='/sh/unlist'){ if(it.pid!==pid) return J({err:'bad'},400); this.sql.exec("UPDATE shp SET st='gone',ts=? WHERE id=?",now,it.id); if(it.item.startsWith('crate:')) this.sql.exec('INSERT INTO ctc(pid,k,qty) VALUES(?,?,1) ON CONFLICT(pid,k) DO UPDATE SET qty=qty+1',pid,it.item.slice(6)); return J({ok:true,item:it.item}); }
      return J({err:'nf'},404); }
    /* ---------- Mystery crates: sealed crates of cards. Prices rise as more people hold them, and as more get opened (fewer left sealed). ---------- */
    if(url.pathname.startsWith('/ct/')){ const now=Date.now(); this.ctInit(); this.shInit();
      const held=k=>this.sql.exec('SELECT COALESCE(SUM(qty),0) n FROM ctc WHERE k=?',k).one().n+this.sql.exec("SELECT COUNT(*) n FROM shp WHERE st='open' AND item=?",'crate:'+k).toArray()[0].n, op=k=>this.sql.exec('SELECT COUNT(*) n FROM cto WHERE k=? AND ts>?',k,now-864e5).one().n;
      const pr=(k,h,o)=>Math.round(CRT[k].b*(1+h/200)*(1+o/400));
      const Q=()=>Object.entries(CRT).map(([k,c])=>{ const h=held(k), o=op(k); return {k,e:c.e,n:c.n,cards:c.cards,odds:c.odds,price:pr(k,h,o),sell:Math.floor(pr(k,Math.max(0,h-1),o)*.88),held:h,opened:o,base:c.b}; });
      if(url.pathname==='/ct/quotes') return J({q:Q()});
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      const inv=()=>Object.fromEntries(this.sql.exec('SELECT k,qty FROM ctc WHERE pid=? AND qty>0',pid).toArray().map(r=>[r.k,r.qty]));
      if(url.pathname==='/ct/me') return J({inv:inv()});
      const k=String(m.k||''); if(!CRT[k]) return J({err:'bad'},400); const n=Math.max(1,Math.min(10,Math.floor(+m.n||1))), h=held(k), o=op(k), have=(inv()[k]||0);
      if(url.pathname==='/ct/buy'){ let c=0; for(let i=0;i<n;i++) c+=pr(k,h+i,o); if(c>(+m.max||0)) return J({err:'price',cost:c,msg:'The price just moved. Try again!'},409); if(have+n>50) return J({err:'max',msg:'You can hold 50 of each crate'},400);
        this.sql.exec('INSERT INTO ctc(pid,k,qty) VALUES(?,?,?) ON CONFLICT(pid,k) DO UPDATE SET qty=qty+excluded.qty',pid,k,n); return J({ok:true,cost:c,inv:inv(),q:Q()}); }
      if(url.pathname==='/ct/sell'){ if(have<n) return J({err:'have',msg:"You don't have that many"},400); let g=0; for(let i=1;i<=n;i++) g+=Math.floor(pr(k,Math.max(0,h-i),o)*.88); this.sql.exec('UPDATE ctc SET qty=qty-? WHERE pid=? AND k=?',n,pid,k); return J({ok:true,got:g,inv:inv(),q:Q()}); }
      if(url.pathname==='/ct/open'){ if(have<1) return J({err:'have',msg:"You don't have that crate"},400); this.sql.exec('UPDATE ctc SET qty=qty-1 WHERE pid=? AND k=?',pid,k); this.sql.exec('INSERT INTO cto(k,ts) VALUES(?,?)',k,now); if(Math.random()<.05) this.sql.exec('DELETE FROM cto WHERE ts<?',now-3*864e5);
        return J({ok:true,k,cards:CRT[k].cards,odds:CRT[k].odds,inv:inv()}); }
      return J({err:'nf'},404); }
    /* ---------- Trophy rooms: each player's best cards and stats, for friends to visit ---------- */
    if(url.pathname.startsWith('/tr/')){ const now=Date.now(); if(!this.trOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS trp(pid TEXT PRIMARY KEY, name TEXT, data TEXT, score REAL, ts INTEGER)'); this.trOk=1; }
      if(url.pathname==='/tr/list') return J({top:this.sql.exec('SELECT name,score,ts FROM trp ORDER BY score DESC LIMIT 40').toArray(),recent:this.sql.exec('SELECT name,score,ts FROM trp ORDER BY ts DESC LIMIT 20').toArray()});
      if(url.pathname==='/tr/get'){ const r=this.sql.exec('SELECT name,data,score,ts FROM trp WHERE lower(name)=lower(?) ORDER BY ts DESC LIMIT 1',cleanName(url.searchParams.get('u'))).toArray()[0]; if(!r) return J({err:'nf'},404); return J({name:r.name,data:JSON.parse(r.data),score:r.score,ts:r.ts}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/tr/save'){ const raw=JSON.stringify(m.data||{}); if(raw.length>9000) return J({err:'big'},400); const sc=Math.max(0,Math.min(1e12,+((m.data||{}).score)||0));
        this.sql.exec('INSERT INTO trp(pid,name,data,score,ts) VALUES(?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET name=excluded.name,data=excluded.data,score=excluded.score,ts=excluded.ts',pid,nmP,raw,sc,now); return J({ok:true}); }
      return J({err:'nf'},404); }
    /* ---------- Rival Crypto: joke coins that follow real crypto prices, plus hype events and mining rigs ---------- */
    if(url.pathname.startsWith('/cr/')){ const now=Date.now(), FEE=.015;
      if(!this.crOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS crh(pid TEXT, name TEXT, sym TEXT, qty REAL, cost REAL, PRIMARY KEY(pid,sym))'); this.sql.exec('CREATE TABLE IF NOT EXISTS crlog(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, pid TEXT, name TEXT, sym TEXT, qty REAL, px REAL, side TEXT)'); this.sql.exec('CREATE TABLE IF NOT EXISTS crr(pid TEXT PRIMARY KEY, name TEXT, rigs TEXT, last INTEGER, acc REAL, oc INTEGER, ocn INTEGER, off INTEGER)'); this.crOk=1; }
      const CL=[['BTC','Bitcorn','🌽','BTC-USD',1/50,'The OG coin'],['ETH','Etherium','💠','ETH-USD',1/2,'Smart coin'],['DOGE','Doggocoin','🐶','DOGE-USD',4000,'Much wow'],['SOL','Solarana','☀️','SOL-USD',5,'Super fast'],['XRP','Ripplez','🌊','XRP-USD',300,'Bank coin'],['ADA','Cardanya','🃏','ADA-USD',1500,'Science coin'],['SHIB','Shibu Inu','🦊','SHIB-USD',5e7,'Doggo’s cousin'],['LTC','Litecorn','🪶','LTC-USD',6,'Lighter Bitcorn'],['DOT','Polkadoodle','🎯','DOT-USD',400,'Connects chains'],['LINK','Chainlinky','🔗','LINK-USD',30,'Data coin'],['AVAX','Avalanch','🏔️','AVAX-USD',40,'Snowy coin'],['BNB','Binancy','🟡','BNB-USD',2,'Exchange coin'],['TRX','Tronix','🔺','TRX-USD',2000,'Fast tokens'],['TON','Tonkoin','💎','TON11419-USD',800,'Chat app coin'],['XLM','Stellur','✨','XLM-USD',5000,'Space money'],['UNI','Unicorny','🦄','UNI7083-USD',150,'Trading coin'],['NEAR','Nearby','📍','NEAR-USD',200,'Easy apps'],['ATOM','Atomz','⚛️','ATOM-USD',500,'Chain of chains'],['PEPE','Pepper','🐸','PEPE24478-USD',1e8,'Meme frog'],['BCH','Bitcorn Cash','💵','BCH-USD',3,'Bitcorn’s twin'],['HBAR','Hashbar','🍫','HBAR-USD',10000,'Sweet ledger'],['ETC','Etherium Classic','🏛️','ETC-USD',100,'The old Etherium'],['APT','Aptoz','🛸','APT21794-USD',1500,'Spaceship speed'],['FIL','File Cabinet','🗄️','FIL-USD',1200,'Cloud storage'],['ICP','Internet Cookie','🍪','ICP-USD',300,'Web computer'],['SUI','Suishi','🍣','SUI20947-USD',800,'Speedy sushi'],['RIV','Rival Coin','🕹️','RIV-SYN',1,'Our own Arcade Rivals money. Moves slowly and always stays between 75,000 and 85,000']];
      const load=async()=>{ if(this.crQ&&now-this.crQ.t<60000) return this.crQ; let q=null;
        try{ const grp=[]; for(let i=0;i<CL.length;i+=15) grp.push(CL.slice(i,i+15).map(x=>x[3]).join(','));
          const res=await Promise.all(grp.map(g=>fetch('https://query1.finance.yahoo.com/v7/finance/spark?symbols='+g+'&range=1d&interval=15m',{headers:{'user-agent':'Mozilla/5.0'}}).then(r=>r.json()).catch(()=>({})))); q={};
          for(const it of res.flatMap(d=>(d.spark&&d.spark.result)||[])){ const R=(it.response||[])[0]; if(!R||!R.meta) continue; const px=+R.meta.regularMarketPrice; if(!(px>0)) continue; const cl=((R.indicators||{}).quote||[{}])[0].close||[];
            q[it.symbol]={px,prev:+(R.meta.chartPreviousClose||px),pts:cl.filter(v=>v!=null).slice(-48)}; } }catch(e){}
        if(q&&Object.keys(q).length>=5){ if(this.crQ&&this.crQ.q) for(const k2 in this.crQ.q) if(!q[k2]) q[k2]=this.crQ.q[k2]; this.crQ={t:now,q}; await this.s.put('crQ',this.crQ); return this.crQ; }
        return this.crQ||(this.crQ=(await this.s.get('crQ'))||{t:0,q:{}}); };
      /* Rival Coin: our own money, not a real coin. It drifts slowly and always stays between 75,000 and 85,000 (moves every 30 seconds, the same for everyone) */
      const rivPx=t=>{ const k=Math.floor(t/30000), T=k*30000, h=x=>{ const y=Math.sin(x*12.9898+78.233)*43758.5453; return y-Math.floor(y); };
        return Math.round(80000+2300*Math.sin(T/19080000*6.2832+.7)+1100*Math.sin(T/4260000*6.2832+2.1)+450*Math.sin(T/780000*6.2832+.3)+240*(h(k)-.5)); };
      const Q={...(await load()).q,'RIV-SYN':{px:rivPx(now),prev:rivPx(now-864e5),pts:Array.from({length:48},(_,i)=>rivPx(now-864e5+i*1800000))}}, WX=await this.wild('cr',CL.filter(c=>Q[c[3]]&&c[0]!=='RIV').map(c=>c[0])), wm=sy=>WX[sy]?Math.exp(WX[sy].x):1;
      /* hype events: every 40 minutes there is a 70% chance one coin gets a hype event. Everyone sees the same one (seeded by the time slot).
         The price ramps for 6 minutes, holds for 8, then slowly drifts back to the real price over 40 minutes. */
      const SLOT=900000, rnd=s=>{ let x=Math.sin(s*9301+49297)*233280; return x-Math.floor(x); };
      const evOf=sl=>{ if(rnd(sl)>.85) return null; const i=Math.floor(rnd(sl+.1)*(CL.length-1)), r=rnd(sl+.2), kind=r<.3?'moon':r<.55?'crash':r<.7?'rocket':r<.85?'flash':'rumor';
        const amt=kind==='moon'?.25+rnd(sl+.3)*.55:kind==='crash'?-(.2+rnd(sl+.3)*.25):kind==='rocket'?.6+rnd(sl+.3)*.9:kind==='flash'?-(.35+rnd(sl+.3)*.25):-.3+rnd(sl+.3)*.8, start=sl*SLOT+Math.floor(rnd(sl+.4)*600000);
        const c=CL[i], txt=kind==='moon'?[`${c[2]} ${c[1]} TO THE MOON! 🚀`,`Everyone is talking about ${c[1]}! ${c[2]}🚀`,`A famous gamer just bought ${c[1]}! ${c[2]}`][Math.floor(rnd(sl+.5)*3)]:kind==='crash'?[`${c[1]} CRASH! ${c[2]}📉`,`Uh oh, ${c[1]} whales are selling! 🐋📉`,`${c[1]} servers had a hiccup! ${c[2]}💥`][Math.floor(rnd(sl+.5)*3)]:kind==='rocket'?[`🚀🚀 ${c[1]} IS GOING PARABOLIC! ${c[2]}`,`A secret billionaire is buying ALL the ${c[1]}! ${c[2]}💰`][Math.floor(rnd(sl+.5)*2)]:kind==='flash'?[`⚡ FLASH CRASH on ${c[1]}! ${c[2]} Buy the dip?`,`${c[1]} fell off a cliff! ${c[2]}🪂`][Math.floor(rnd(sl+.5)*2)]:`Rumor: big news coming for ${c[1]}… up or down? ${c[2]}❓`;
        return {sym:c[0],kind,amt,start,txt}; };
      const hypeF=e=>{ const t=now-e.start; if(t<0) return 0; if(e.kind==='flash'){ if(t<30000) return t/30000; if(t<120000) return 1; if(t<420000) return 1-(t-120000)/300000; return 0; } if(t<120000) return t/120000; if(t<360000) return 1; if(t<900000) return 1-(t-360000)/540000; return 0; };
      const events=()=>{ const sl=Math.floor(now/SLOT), out=[]; for(let k=sl-2;k<=sl;k++){ const e=evOf(k); if(e&&e.start<=now) out.push(e); } return out; }, EV0=events();
      const EVS=await (async()=>{ const st=(await this.s.get('settings'))||{}; return {}; })(); /* world events are switched off */
      if(EVS.hype){ const S2=600000, k0=Math.floor(now/S2); for(let k=k0-5;k<=k0;k++){ const e=evOf(k*S2/SLOT+.5); if(e){ e.start=k*S2+60000; if(e.start<=now) EV0.push(e); } } }
      const EV=EV0, mult=s=>{ let m=1; for(const e of EV) if(e.sym===s) m*=1+e.amt*hypeF(e); return m; };
      { const PS=await this.s.get('pxSet'); if(PS&&PS.cr&&Object.keys(PS.cr).length){ for(const sy in PS.cr){ const c=CL.find(x=>x[0]===sy), r=c&&Q[c[3]], w=WX[sy]; if(r&&w){ w.x=w.x0=Math.log(PS.cr[sy]/(r.px*c[4]*mult(sy))); w.f.push(+Math.exp(w.x).toFixed(5)); } delete PS.cr[sy]; } await this.s.put('pxSet',PS); try{ await this.s.put('wild:cr',this.wild_cr); }catch(e){} } }
      const cap=s=>{ const w=WX[s], f=mult(s)*wm(s); if(!w) return f; const o=Math.exp(w.x0); return Math.min(o*w.up,Math.max(o/w.dn,f)); };   /* hype can't push a coin past the day's limits */
      const px=s=>{ const c=CL.find(x=>x[0]===s); const r=c&&Q[c[3]]; return r?+(r.px*c[4]*cap(s)).toFixed(4):0; };
      const quotes=()=>CL.filter(c=>Q[c[3]]).map(c=>{ const r=Q[c[3]], p=px(c[0]), w=WX[c[0]], pr=r.prev*c[4]*(w?Math.exp(w.x0):1), e=EV.find(x=>x.sym===c[0]&&hypeF(x)>0), base=r.px*c[4]*mult(c[0]);
        return {s:c[0],n:c[1],ic:c[2],what:c[5],px:p,chg:+((p-pr)/pr*100).toFixed(2),pts:w?w.f.slice(-60).map(v=>+(base*v).toFixed(4)):r.pts.map(v=>+(v*c[4]).toFixed(4)).concat([p]),cap:w?{up:w.up,dn:w.dn}:null,hype:e?{kind:e.kind,txt:e.txt,pct:+(e.amt*hypeF(e)*100).toFixed(1)}:null}; });
      const RIGS=[['potato','🥔','Potato PC',500,20],['laptop','💻','Gaming Laptop',2000,90],['gpu','🖥️','GPU Tower',8000,400],['farm','🏭','Mining Farm',30000,1600],['quantum','⚛️','Quantum Rig',120000,7000],['ice','🧊','Ice Cave Rig',500000,30000],['volcano','🌋','Volcano Power Plant',2000000,125000],['moon','🌙','Moon Base Miner',8000000,520000],['mars','🔴','Mars Colony Rig',30000000,2000000],['star','⭐','Star Forge',120000000,8500000],['hole','🕳️','Black Hole Reactor',500000000,36000000]];
      /* one-time mining upgrades, kept inside the rigs JSON as R._u */
      const UPG=[['fans','🌀','Cooling fans',25000,'Overclocking only overheats 5% of the time (was 15%)'],['drive','💾','Big hard drive',40000,'Storage holds 16 hours of mining instead of 8'],['chips','🔌','Super chips',100000,'+25% mining speed'],['turbo','🚀','Turbo overclock',150000,'Overclock gives 3x speed instead of 2x'],['solar','☀️','Solar roof',300000,'+50% mining speed'],['lucky','🍀','Lucky charm',400000,'Lucky blocks happen 15% of the time (was 7%)'],['cryo','❄️','Cryo cooler',600000,'Overclock is ready again after 1 hour (was 2)'],['battery','🔋','Mega battery',750000,'Storage holds 24 hours of mining'],['diamond','💎','Diamond chips',1500000,'+100% mining speed']];
      const mLvl=xp=>Math.min(15,Math.floor(Math.log2((xp||0)/5000+1)));
      const rigCost=(k,have)=>{ const r=RIGS.find(x=>x[0]===k); return r?Math.round(r[3]*(1+.5*(have||0))):0; };
      if(url.pathname==='/cr/quotes') return new Response(JSON.stringify({q:quotes(),fee:FEE,rigs:RIGS,upg:UPG,ts:this.crQ&&this.crQ.t,now}),{headers:{...CORS,'content-type':'application/json','cache-control':'public, max-age=15'}});
      if(url.pathname==='/cr/news'){ const out=[]; for(let k=Math.floor(now/SLOT)-12;k<=Math.floor(now/SLOT);k++){ const e=evOf(k); if(e&&e.start<=now) out.push({ic:e.kind==='moon'||e.kind==='rocket'?'🚀':e.kind==='crash'?'📉':e.kind==='flash'?'⚡':'❓',t:e.txt,ts:e.start,k:'hype',s:e.sym,live:hypeF(e)>0}); }
        const nm=s=>{ const c=CL.find(x=>x[0]===s); return c?c[2]+' '+c[1]:s; };
        for(const r of this.sql.exec('SELECT ts,name,sym,qty,px,side FROM crlog WHERE ts>? AND qty*px>=3000 ORDER BY id DESC LIMIT 15',now-2*864e5)) out.push({ic:r.qty*r.px>=10000?'🐋':r.side==='buy'?'💰':'💸',t:`${r.qty*r.px>=10000?'WHALE ALERT! ':''}${r.name} ${r.side==='buy'?'bought':r.side==='mine'?'mined':'sold'} ${(+r.qty).toLocaleString(undefined,{maximumFractionDigits:4})} ${nm(r.sym)} (${Math.round(r.qty*r.px).toLocaleString()} 🪙)`,ts:r.ts,k:'trade',s:r.sym});
        return J({news:out.sort((a,b)=>b.ts-a.ts).slice(0,30)}); }
      if(url.pathname==='/cr/lb'){ const by={}; for(const r of this.sql.exec('SELECT pid,name,sym,qty,cost FROM crh WHERE qty>0')){ const p=px(r.sym); if(!p) continue; const b=by[r.pid]||(by[r.pid]={name:r.name,value:0,cost:0}); b.value+=p*r.qty; b.cost+=r.cost; b.name=r.name; }
        const mine={}; for(const r of this.sql.exec('SELECT name,rigs FROM crr')){ let n=0; try{ const R=JSON.parse(r.rigs||'{}'); for(const x of RIGS) n+=(R[x[0]]||0)*x[4]; }catch(e){} if(n) mine[r.name]=Math.max(mine[r.name]||0,n); }
        return J({top:Object.values(by).map(b=>({name:b.name,value:Math.round(b.value),gain:Math.round(b.value-b.cost)})).sort((a,b)=>b.value-a.value).slice(0,25),miners:Object.entries(mine).map(([name,rate])=>({name,rate})).sort((a,b)=>b.rate-a.rate).slice(0,10)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      const hold=s=>this.sql.exec('SELECT qty,cost FROM crh WHERE pid=? AND sym=?',pid,s).toArray()[0]||{qty:0,cost:0};
      const addH=(s,q,c)=>this.sql.exec('INSERT INTO crh(pid,name,sym,qty,cost) VALUES(?,?,?,?,?) ON CONFLICT(pid,sym) DO UPDATE SET qty=qty+excluded.qty,cost=cost+excluded.cost,name=excluded.name',pid,nmP,s,q,c);
      const logT=(s,q,p,side)=>this.sql.exec('INSERT INTO crlog(ts,pid,name,sym,qty,px,side) VALUES(?,?,?,?,?,?,?)',now,pid,nmP,s,q,p,side);
      /* mining: rigs mine Bitcorn value every hour, even while you're away, until their storage is full (8 hours) */
      const CLB=this.clOf(pid), PRM=this.premOf(pid);
      const rig=()=>{ const r=this.sql.exec('SELECT rigs,last,acc,oc,ocn,off FROM crr WHERE pid=?',pid).toArray()[0]; let R={}; try{ R=JSON.parse((r&&r.rigs)||'{}'); }catch(e){}
        const U=R._u||{}, lv=mLvl(R._xp), dayN=Math.floor((now-5*3600e3)/864e5), st=(R._sd||0)>=dayN-1?Math.min(30,R._st||0):0, rate=Math.round(RIGS.reduce((a,x)=>a+(R[x[0]]||0)*x[4],0)*(EVS.mine2x?2:1)*(1+(U.chips?.25:0)+(U.solar?.5:0)+(U.diamond?1:0)+lv*.02+st*.01+(CLB&&CLB.mine?.2:0)+(CLB?CLB.pool*.02:0)+(PRM?(PRM.t>=2?.2:.1):0))), o={R,U,lv,st,dayN,rate,clb:CLB,last:r?r.last:now,acc:r?r.acc:0,oc:r?r.oc||0:0,ocn:r?r.ocn||0:0,off:r?r.off||0:0};
        /* seconds of mining since last time: none while overheated, double while overclocked */
        const seg=(a,b)=>Math.max(0,Math.min(b,now)-Math.max(a,o.last)); const span=now-o.last, offMs=seg(o.off-2700000,o.off), ocMs=seg(o.oc-1200000,o.oc);
        const hrs=U.battery?24:U.drive?16:8; o.acc=Math.min(rate*hrs,o.acc+rate*Math.max(0,span-offMs+ocMs*(U.turbo?2:1))/3600000); o.last=now; o.cap=rate*hrs; return o; };
      const saveRig=o=>this.sql.exec('INSERT INTO crr(pid,name,rigs,last,acc,oc,ocn,off) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET name=excluded.name,rigs=excluded.rigs,last=excluded.last,acc=excluded.acc,oc=excluded.oc,ocn=excluded.ocn,off=excluded.off',pid,nmP,JSON.stringify(o.R),o.last,o.acc,o.oc,o.ocn,o.off);
      const rigOut=o=>({clb:o.clb,rigs:o.R,up:o.U,lv:o.lv,st:o.st,hrs:o.U.battery?24:o.U.drive?16:8,luck:o.U.lucky?15:7,ocCd:o.U.cryo?1:2,xp:Math.floor(o.R._xp||0),nx:5000*(2**(o.lv+1)-1),coin:o.R._c||'BTC',ocx:o.U.turbo?3:2,rate:o.rate,acc:Math.floor(o.acc),cap:o.cap,oc:o.oc>now?o.oc:0,ocn:o.ocn,off:o.off>now?o.off:0,cost:Object.fromEntries(RIGS.map(x=>[x[0],rigCost(x[0],o.R[x[0]])]))});
      /* staking: lock coins for 1, 3 or 7 days and get bonus coins of the same kind back */
      if(!this.csOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS crs(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, sym TEXT, qty REAL, cost REAL, start INTEGER, ends INTEGER, rate REAL, st TEXT)'); this.csOk=1; }
      const STK={1:.005,3:.02,7:.06}, stakes=()=>this.sql.exec("SELECT id,sym,qty,start,ends,rate FROM crs WHERE pid=? AND st='on' ORDER BY ends",pid).toArray();
      if(url.pathname==='/cr/stake'){ const s=String(m.s||'').toUpperCase(), d=+m.days, h=hold(s); if(!px(s)||!STK[d]) return J({err:'bad'},400); let q=m.all?h.qty:+m.q||0; if(q>h.qty&&q<=h.qty*1.000001) q=h.qty; if(!(q>0)||q>h.qty) return J({err:'have',msg:"You don't have that much"},400);
        if(this.sql.exec("SELECT COUNT(*) n FROM crs WHERE pid=? AND st='on'",pid).one().n>=10) return J({err:'max',msg:'You can have 10 stakes at once'},400);
        const left=h.qty-q, cp=h.cost*q/h.qty; this.sql.exec('UPDATE crh SET qty=?,cost=? WHERE pid=? AND sym=?',left<1e-8?0:left,left<1e-8?0:h.cost-cp,pid,s);
        this.sql.exec("INSERT INTO crs(pid,sym,qty,cost,start,ends,rate,st) VALUES(?,?,?,?,?,?,?,'on')",pid,s,q,cp,now,now+d*864e5,STK[d]); return J({ok:true,stakes:stakes()}); }
      if(url.pathname==='/cr/unstake'){ const k=this.sql.exec("SELECT * FROM crs WHERE id=? AND pid=? AND st='on'",Math.floor(+m.id||0),pid).toArray()[0]; if(!k) return J({err:'gone'},400); const done=now>=k.ends, q=done?+(k.qty*(1+k.rate)).toFixed(8):k.qty;
        addH(k.sym,q,k.cost); this.sql.exec("UPDATE crs SET st=? WHERE id=?",done?'done':'early',k.id); return J({ok:true,qty:q,bonus:done?+(k.qty*k.rate).toFixed(8):0,sym:k.sym,stakes:stakes()}); }
      if(url.pathname==='/cr/me'){ const o=rig(); saveRig(o); return J({stakes:stakes(),stk:STK,h:this.sql.exec('SELECT sym,qty,cost FROM crh WHERE pid=? AND qty>0.00000001',pid).toArray(),log:this.sql.exec('SELECT ts,sym,qty,px,side FROM crlog WHERE pid=? ORDER BY id DESC LIMIT 20',pid).toArray(),rig:rigOut(o)}); }
      if(url.pathname==='/cr/buy'){ const s=String(m.s||'').toUpperCase(), c=Math.floor(+m.c||0), p=px(s); if(!p) return J({err:'bad'},400); if(c<10||c>500000) return J({err:'amt',msg:'Spend between 10 and 500,000 coins'},400);
        const q=+(c/(p*(1+FEE))).toFixed(8); addH(s,q,c); logT(s,q,p,'buy'); return J({ok:true,qty:q,px:p,cost:c}); }
      if(url.pathname==='/cr/sell'){ if(this.lnOpen(pid)) return J({err:'loan',msg:'🏦 You have a Rival Bank loan. Pay it back before selling stocks or crypto.'},400); const s=String(m.s||'').toUpperCase(), p=px(s), h=hold(s); if(!p) return J({err:'bad'},400); let q=m.all?h.qty:+m.q||0; if(q>h.qty&&q<=h.qty*1.000001) q=h.qty; if(!(q>0)||q>h.qty) return J({err:'have',have:h.qty,msg:"You don't have that much"},400);
        const got=Math.floor(q*p), left=h.qty-q;   /* no fee when you sell */ this.sql.exec('UPDATE crh SET qty=?,cost=? WHERE pid=? AND sym=?',left<1e-8?0:left,left<1e-8?0:h.cost*left/h.qty,pid,s); logT(s,q,p,'sell'); return J({ok:true,got,px:p,qty:q}); }
      if(url.pathname==='/cr/swap'){ if(this.lnOpen(pid)) return J({err:'loan',msg:'🏦 You have a Rival Bank loan. Pay it back before selling stocks or crypto.'},400); const a=String(m.a||'').toUpperCase(), b=String(m.b||'').toUpperCase(), pa=px(a), pb=px(b), h=hold(a); if(!pa||!pb||a===b) return J({err:'bad'},400); let q=m.all?h.qty:+m.q||0; if(q>h.qty&&q<=h.qty*1.000001) q=h.qty; if(!(q>0)||q>h.qty) return J({err:'have',msg:"You don't have that much"},400);
        const val=q*pa, qb=+(val*(1-FEE)/pb).toFixed(8), left=h.qty-q, moved=h.cost*q/h.qty; this.sql.exec('UPDATE crh SET qty=?,cost=? WHERE pid=? AND sym=?',left<1e-8?0:left,left<1e-8?0:h.cost-moved,pid,a); addH(b,qb,moved); logT(a,q,pa,'swap'); return J({ok:true,got:qb,sym:b}); }
      if(url.pathname==='/cr/rigbuy'){ const k=String(m.k||''), o=rig(); if(!RIGS.some(x=>x[0]===k)) return J({err:'bad'},400); if((o.R[k]||0)>=5) return J({err:'max',msg:'You can own 5 of each rig'},400); const c=rigCost(k,o.R[k]); if(c>(+m.max||0)) return J({err:'price',cost:c},409);
        o.R[k]=(o.R[k]||0)+1; saveRig(o); const o2=rig(); return J({ok:true,cost:c,rig:rigOut(o2)}); }
      if(url.pathname==='/cr/upbuy'){ const k=String(m.k||''), u=UPG.find(x=>x[0]===k), o=rig(); if(!u) return J({err:'bad'},400); if(o.U[k]) return J({err:'have',msg:'You already have that upgrade'},400); if(u[3]>(+m.max||0)) return J({err:'price',cost:u[3]},409);
        o.R._u={...o.U,[k]:1}; saveRig(o); const o2=rig(); return J({ok:true,cost:u[3],rig:rigOut(o2)}); }
      /* collect as any coin you pick; 7% lucky block adds +50%; everything you mine adds to your mining level (+2% speed each, up to 15) */
      if(url.pathname==='/cr/claim'){ const o=rig(), v=Math.floor(o.acc); let sym=String(m.s||o.R._c||'BTC').toUpperCase(); if(!px(sym)) sym='BTC'; const p=px(sym); if(v<1||!p) return J({err:'none',msg:'Nothing mined yet'},400);
        const lucky=v>=100&&Math.random()<(o.U.lucky?.15:.07), tot=lucky?Math.floor(v*1.5):v, q=+(tot/p).toFixed(8), lv0=o.lv; addH(sym,q,v); o.acc-=v; o.R._c=sym; { const sd=o.R._sd||0; if(sd===o.dayN-1) o.R._st=Math.min(30,(o.R._st||0)+1); else if(sd!==o.dayN) o.R._st=1; o.R._sd=o.dayN; } o.R._xp=(o.R._xp||0)+tot; saveRig(o); logT(sym,q,p,'mine'); const o2=rig(); return J({ok:true,qty:q,val:tot,sym,lucky,lvUp:o2.lv>lv0?o2.lv:0,rig:rigOut(o2)}); }
      if(url.pathname==='/cr/oc'){ const o=rig(); if(!o.rate) return J({err:'none',msg:'Buy a rig first'},400); if(o.ocn>now) return J({err:'cd',msg:'Your rigs are cooling down'},400); if(o.off>now) return J({err:'hot',msg:'Your rigs are overheated'},400);
        const hot=Math.random()<(o.U.fans?.05:.15); if(hot) o.off=now+2700000; else o.oc=now+1200000; o.ocn=now+(o.U.cryo?3600000:7200000); saveRig(o); return J({ok:true,hot,rig:rigOut(o)}); }
      return J({err:'nf'},404); }
    /* ---------- Auction house: players sell Pack Rip cards to the highest bidder ---------- */
    if(url.pathname.startsWith('/au/')){ const now=Date.now(); this.auInit(); this.auSettle(true);
      if(url.pathname==='/au/list') return J({open:this.sql.exec("SELECT id,name,card,rar,start,bid,bname,ends,pid FROM au WHERE st='open' ORDER BY ends LIMIT 120").toArray().map(r=>({...r,pid:undefined,me:undefined})),done:this.sql.exec("SELECT id,name,card,rar,bid,bname,ends FROM au WHERE st='done' AND bid>0 ORDER BY ends DESC LIMIT 12").toArray()});
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/au/me') return J({mine:this.sql.exec("SELECT id,card,rar,start,bid,bname,ends,st FROM au WHERE pid=? ORDER BY id DESC LIMIT 20",pid).toArray(),bids:this.sql.exec("SELECT id,card,rar,bid,ends,st FROM au WHERE bpid=? AND ends>? ORDER BY ends LIMIT 20",pid,now-864e5).toArray()});
      if(url.pathname==='/au/new'){ const card=String(m.card||'').slice(0,80), rar=Math.max(0,Math.min(5,Math.floor(+m.rar||0))), st=Math.floor(+m.start||0), mins=[15,60,240,1440].includes(+m.mins)?+m.mins:60;
        if(!card||st<10||st>1000000) return J({err:'bad',msg:'Starting price must be 10 to 1,000,000'},400);
        if(this.sql.exec("SELECT COUNT(*) n FROM au WHERE pid=? AND st='open'",pid).one().n>=5) return J({err:'max',msg:'You can have 5 auctions at once'},400);
        this.sql.exec("INSERT INTO au(pid,name,card,rar,start,bid,bpid,bname,ends,st,ts) VALUES(?,?,?,?,?,0,'','',?,'open',?)",pid,nmP,card,rar,st,now+mins*60000,now); return J({ok:true}); }
      if(url.pathname==='/au/bid'){ const a=this.sql.exec("SELECT * FROM au WHERE id=? AND st='open'",Math.floor(+m.id||0)).toArray()[0], n=Math.floor(+m.n||0); if(!a||a.ends<=now) return J({err:'gone',msg:'That auction has ended'},400); if(a.pid===pid) return J({err:'own',msg:"You can't bid on your own card"},400);
        if(a.bpid===pid) return J({err:'top',msg:"You're already the top bidder"},400); const min=a.bid?a.bid+Math.max(5,Math.ceil(a.bid*.05)):a.start; if(n<min) return J({err:'low',min,msg:'Bid at least '+min.toLocaleString()},400);
        if(a.bpid) this.queue(a.bpid,'pay',{n:a.bid,why:`Outbid on ${String(a.card).split(':')[1]||'a card'} — your ${a.bid.toLocaleString()} coins came back`});
        this.sql.exec('UPDATE au SET bid=?,bpid=?,bname=?,ends=? WHERE id=?',n,pid,nmP,a.ends-now<60000?now+60000:a.ends,a.id); return J({ok:true,n}); }
      if(url.pathname==='/au/cancel'){ const a=this.sql.exec("SELECT * FROM au WHERE id=? AND pid=? AND st='open'",Math.floor(+m.id||0),pid).toArray()[0]; if(!a) return J({err:'gone'},400); if(a.bid) return J({err:'bids',msg:"Someone already bid, so it can't be cancelled"},400);
        this.sql.exec("UPDATE au SET st='cancel' WHERE id=?",a.id); return J({ok:true,card:a.card}); }
      return J({err:'nf'},404); }
    /* ---------- Fantasy teams: pick 5 real teams each week under a salary cap; every real win scores points ---------- */
    if(url.pathname.startsWith('/ft/')){ const now=Date.now(); this.ftInit(); const wk=ftWeek(now), CAP=450;
      const pool=await ftPool(); await this.ftSettle(pool);
      if(url.pathname==='/ft/pool') return J({wk,cap:CAP,pts:FT_PTS,teams:Object.values(pool),ends:Date.parse(wk+'T00:00:00Z')+7*864e5});
      const score=row=>{ let s=0; const P=JSON.parse(row.picks||'[]'); for(const p of P){ const t=pool[p.k]; if(t) s+=Math.max(0,t.w-p.w0)*(FT_PTS[t.lg]||10); } return s; };
      if(url.pathname==='/ft/lb'){ const rows=this.sql.exec('SELECT name,picks FROM ft WHERE wk=?',wk).toArray().map(r=>({name:r.name,pts:score(r),picks:JSON.parse(r.picks||'[]').map(p=>p.k)})).sort((a,b)=>b.pts-a.pts).slice(0,50);
        return J({wk,top:rows,last:(await this.s.get('ftWin'))||null}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), nmP=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/ft/me'){ const r=this.sql.exec('SELECT picks,ts FROM ft WHERE wk=? AND pid=?',wk,pid).toArray()[0]; return J({wk,picks:r?JSON.parse(r.picks):null,pts:r?score(r):0}); }
      if(url.pathname==='/ft/pick'){ if(this.sql.exec('SELECT 1 FROM ft WHERE wk=? AND pid=?',wk,pid).toArray().length) return J({err:'locked',msg:'Your team is locked in for this week'},400);
        const ks=[...new Set((Array.isArray(m.picks)?m.picks:[]).map(String))]; if(ks.length!==5||ks.some(k=>!pool[k])) return J({err:'bad',msg:'Pick exactly 5 teams'},400);
        const sal=ks.reduce((a,k)=>a+pool[k].sal,0); if(sal>CAP) return J({err:'cap',msg:`Over the salary cap (${sal}/${CAP})`},400);
        this.sql.exec('INSERT INTO ft(wk,pid,name,picks,ts,paid) VALUES(?,?,?,?,?,0)',wk,pid,nmP,JSON.stringify(ks.map(k=>({k,w0:pool[k].w}))),now); return J({ok:true}); }
      return J({err:'nf'},404); }
    if(url.pathname.startsWith('/rs/')){ const now=Date.now(), FEE=.01;
      if(!this.rsOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS rsh(pid TEXT, name TEXT, sym TEXT, qty INTEGER, cost INTEGER, PRIMARY KEY(pid,sym))'); this.sql.exec('CREATE TABLE IF NOT EXISTS rslog(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, pid TEXT, name TEXT, sym TEXT, qty INTEGER, px REAL, side TEXT)'); this.rsOk=1; }
      const LIST=[['AMZN','Amazin','📦','Online shopping'],['AAPL','Pear','🍐','Phones & laptops'],['MSFT','Microsorta','🪟','Computers & games'],['GOOGL','Goggle','🔍','Search & videos'],['TSLA','Teslo','⚡','Electric cars'],['NVDA','Nvidio','🎮','Graphics chips'],['NFLX','Netflicks','🍿','Streaming'],['META','Metta','👓','Social apps'],['DIS','Dizney','🏰','Movies & parks'],['NKE','Nikey','👟','Sneakers'],['SBUX','Starbacks','☕','Coffee'],['MCD',"McDougal's",'🍔','Burgers'],['KO','Koka-Kola','🥤','Soda'],['RBLX','Robloxy','🧱','Kids games'],['NTDOY','Nintenda','🍄','Game consoles'],['SONY','Sonny','🎧','PlayStation & TVs'],['WMT','Wallmert','🛒','Stores'],['SPOT','Spotifly','🎵','Music'],['UBER','Ubber','🚗','Rides'],['AMD','AMDee','💻','Computer chips'],['RY','Royal Bank of Rivals','🏦','Canadian bank'],['BNS','Royal Bank of Arcade','🏛️','Canadian bank'],['TD','Toronto Arcade Bank','🏦','Canadian bank'],['SHOP','Shopifly','🛍️','Online stores'],['QSR','Tim Hortonz','🍩','Coffee & donuts'],['EA','Electronic Arcs','🎮','Video games'],['HSY',"Hershy's",'🍫','Chocolate'],['MAT','Mattle','🧸','Toys'],['HAS','Hasbru','🎲','Board games & toys'],['COST','Costgo','🛒','Big warehouse stores'],['CMG','Chipotlay','🌯','Burritos'],['PYPL','PayPail','🪣','Online payments'],['ADBE','Adobi','🎨','Art & photo apps'],['INTC','Intell','🧠','Computer chips'],['PEP','Pepsy','🥤','Soda & snacks'],['TGT','Targit','🎯','Stores'],['TTWO','Take-Three','🕹️','Video games'],['F','Fjord','🚙','Trucks & cars'],['GM','General Motorz','🚗','Cars'],['BA','Boing','✈️','Airplanes'],['V','Vizza','💳','Credit cards'],['MA','MasterCart','💳','Credit cards'],['LULU','Lululime','🧘','Sportswear'],['PINS','Pinterust','📌','Idea boards'],['SNAP','Snapchap','👻','Photo app'],['ABNB','AirBnBee','🏠','Places to stay'],['CROX','Crocz','🐊','Comfy shoes'],['DPZ','Dominoz','🍕','Pizza'],['YUM','Yum Yum Brands','🍗','Fast food'],['HMC','Hondo','🏍️','Cars & bikes']];
      const load=async()=>{ if(this.rsQ&&now-this.rsQ.t<60000) return this.rsQ; let q=null;
        try{ const grp=[]; for(let i=0;i<LIST.length;i+=15) grp.push(LIST.slice(i,i+15).map(x=>x[0]).join(','));
          const res=await Promise.all(grp.map(g=>fetch('https://query1.finance.yahoo.com/v7/finance/spark?symbols='+g+'&range=5d&interval=1h',{headers:{'user-agent':'Mozilla/5.0'}}).then(r=>r.json()).catch(()=>({})))); q={};
          for(const it of res.flatMap(d=>(d.spark&&d.spark.result)||[])){ const R=(it.response||[])[0]; if(!R||!R.meta) continue; const m=R.meta, ts=R.timestamp||[], cl=((R.indicators||{}).quote||[{}])[0].close||[], reg=(m.currentTradingPeriod||{}).regular||{};
            const pts=[]; let prev=null; for(let i=0;i<ts.length;i++){ if(cl[i]==null) continue; pts.push(+cl[i].toFixed(2)); if(ts[i]<reg.start) prev=cl[i]; }
            const px=+m.regularMarketPrice; if(!(px>0)) continue; prev=prev||m.previousClose||m.chartPreviousClose||px; const t=now/1000;
            q[it.symbol]={px:+px.toFixed(2),prev:+(+prev).toFixed(2),pts:pts.slice(-40),open:t>=reg.start&&t<reg.end}; } }catch(e){}
        if(q&&Object.keys(q).length>=5){ if(this.rsQ&&this.rsQ.q) for(const k2 in this.rsQ.q) if(!q[k2]) q[k2]=this.rsQ.q[k2]; this.rsQ={t:now,q}; await this.s.put('rsQ',this.rsQ); return this.rsQ; }
        return this.rsQ||(this.rsQ=(await this.s.get('rsQ'))||{t:0,q:{}}); };
      const Q0=(await load()).q, WX=await this.wild('rs',LIST.filter(([s])=>Q0[s]).map(([s])=>s)), Q={};
      { const PS=await this.s.get('pxSet'); if(PS&&PS.rs&&Object.keys(PS.rs).length){ for(const sy in PS.rs){ const r=Q0[sy], w=WX[sy]; if(r&&w){ w.x=w.x0=Math.log(PS.rs[sy]/r.px); w.f.push(+Math.exp(w.x).toFixed(5)); } delete PS.rs[sy]; } await this.s.put('pxSet',PS); try{ await this.s.put('wild:rs',this.wild_rs); }catch(e){} } }
      for(const sy in Q0){ const r=Q0[sy], w=WX[sy]; Q[sy]=w?{...r,real:r.px,px:Math.max(.01,+(r.px*Math.exp(w.x)).toFixed(2)),prev:Math.max(.01,+(r.prev*Math.exp(w.x0)).toFixed(2)),pts:w.f.slice(-60).map(v=>+(r.px*v).toFixed(2)),cap:{up:w.up,dn:w.dn}}:r; }
      const quotes=()=>LIST.filter(([s])=>Q[s]).map(([s,n,ic,what])=>({s,n,ic,what,cap:Q[s].cap||null,px:Q[s].px,chg:+((Q[s].px-Q[s].prev)/Q[s].prev*100).toFixed(2),pts:Q[s].pts,open:Q[s].open}));
      /* price history for the chart: 1 day, 5 days, 1 month or 1 year */
      if(url.pathname==='/rs/hist'){ const sym=String(url.searchParams.get('s')||'').toUpperCase(), r=String(url.searchParams.get('r')||'5d'); if(!LIST.some(x=>x[0]===sym)) return J({err:'nf'},404);
        const RG={'1d':['1d','5m',120000],'5d':['5d','30m',600000],'1mo':['1mo','1d',1800000],'1y':['1y','1wk',3600000]}[r]; if(!RG) return J({err:'bad'},400);
        const w=WX[sym], qq=Q0[sym]; if(w&&qq&&r==='1d'&&w.h.length>4){ const pts=w.h.map(([t,v])=>+(qq.px*v).toFixed(2)).concat([Q[sym].px]), tt=w.h.map(([t])=>t).concat([now]); return J({s:sym,r,pts,ts:tt,hi:Math.max(...pts),lo:Math.min(...pts)}); }
        const scl=(d)=>{ if(!w||!d||!d.pts||!d.pts.length) return d; const f=Q[sym].px/d.pts[d.pts.length-1]; const pts=d.pts.map(v=>+(v*f).toFixed(2)); return {...d,pts,hi:Math.max(...pts),lo:Math.min(...pts)}; };
        this.rsH=this.rsH||new Map(); const key=sym+'|'+r, c=this.rsH.get(key); if(c&&now-c.t<RG[2]) return J(scl(c.d));
        try{ const res=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=${RG[0]}&interval=${RG[1]}`,{headers:{'user-agent':'Mozilla/5.0'}}); const d=await res.json(), R0=d.chart.result[0], ts=R0.timestamp||[], cl=R0.indicators.quote[0].close||[];
          const pts=[], tt=[]; for(let i=0;i<ts.length;i++) if(cl[i]!=null){ pts.push(+cl[i].toFixed(2)); tt.push(ts[i]*1000); } const out={s:sym,r,pts,ts:tt,hi:Math.max(...pts),lo:Math.min(...pts)};
          if(pts.length){ this.rsH.set(key,{t:now,d:out}); if(this.rsH.size>300) this.rsH.clear(); } return J(scl(out)); }catch(e){ return c?J(scl(c.d)):J({err:'net'},502); } }
      /* market news: real-company movers, big player trades and team-market headlines */
      if(url.pathname==='/rs/news'){ const Lq=quotes(), out=[]; const nm=s=>{ const x=LIST.find(y=>y[0]===s); return x?x[2]+' '+x[1]:s; };
        for(const x of [...Lq].sort((a,b)=>b.chg-a.chg).slice(0,3)) if(x.chg>0) out.push({ic:'🚀',t:`${x.ic} ${x.n} is up ${x.chg.toFixed(1)}% today, now ${x.px} 🪙`,ts:this.rsQ.t,k:'up',s:x.s});
        for(const x of [...Lq].sort((a,b)=>a.chg-b.chg).slice(0,3)) if(x.chg<0) out.push({ic:'📉',t:`${x.ic} ${x.n} is down ${Math.abs(x.chg).toFixed(1)}% today, now ${x.px} 🪙`,ts:this.rsQ.t,k:'down',s:x.s});
        for(const r of this.sql.exec('SELECT ts,name,sym,qty,px,side FROM rslog WHERE ts>? AND qty*px>=2000 ORDER BY id DESC LIMIT 12',now-3*864e5)) out.push({ic:r.side==='buy'?'💰':'💸',t:`${r.name} ${r.side==='buy'?'bought':'sold'} ${r.qty.toLocaleString()} ${nm(r.sym)} (${Math.round(r.qty*r.px).toLocaleString()} 🪙)`,ts:r.ts,k:'trade',s:r.sym});
        try{ for(const r of this.sql.exec('SELECT ts,txt FROM mkn ORDER BY id DESC LIMIT 10')) out.push({ic:'🏟️',t:r.txt,ts:r.ts,k:'team'}); }catch(e){}
        return J({news:out.sort((a,b)=>b.ts-a.ts).slice(0,30),open:Lq.some(x=>x.open)}); }
      if(url.pathname==='/rs/quotes') return J({q:quotes(),fee:FEE,ts:this.rsQ.t,open:quotes().some(x=>x.open)});
      if(url.pathname==='/rs/lb'){ const by={}; for(const r of this.sql.exec('SELECT pid,name,sym,qty,cost FROM rsh WHERE qty>0')){ if(!Q[r.sym]) continue; const b=by[r.pid]||(by[r.pid]={name:r.name,value:0,cost:0}); b.value+=Q[r.sym].px*r.qty; b.cost+=r.cost; b.name=r.name; }
        return J({top:Object.values(by).map(b=>({name:b.name,value:Math.round(b.value),gain:Math.round(b.value-b.cost)})).sort((a,b)=>b.value-a.value).slice(0,25)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      /* dividends: every company pays a little each day on the shares you hold (collect them, up to 7 days saved up) */
      if(!this.rdOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS rsd(pid TEXT PRIMARY KEY, last INTEGER, acc REAL)'); this.rdOk=1; }
      const accrue=()=>{ const r=this.sql.exec('SELECT last,acc FROM rsd WHERE pid=?',pid).toArray()[0]; let acc=r?r.acc:0; if(r){ const days=Math.min(7,Math.max(0,now-r.last)/864e5); for(const h of this.sql.exec('SELECT sym,qty FROM rsh WHERE pid=? AND qty>0',pid)){ const q=Q[h.sym]; if(q) acc+=h.qty*q.px*(RS_DIV[h.sym]||.001)*days; } acc=Math.min(acc,5e6); }
        this.sql.exec('INSERT INTO rsd(pid,last,acc) VALUES(?,?,?) ON CONFLICT(pid) DO UPDATE SET last=excluded.last,acc=excluded.acc',pid,now,acc); return acc; };
      if(url.pathname==='/rs/div'){ const acc=accrue(), got=Math.floor(acc); if(got<1) return J({err:'none',msg:'No dividends to collect yet. Hold shares and come back later!'},400); this.sql.exec('UPDATE rsd SET acc=acc-? WHERE pid=?',got,pid); return J({ok:true,got}); }
      if(url.pathname==='/rs/me') return J({div:Math.floor(accrue()),divs:RS_DIV,h:this.sql.exec('SELECT sym,qty,cost FROM rsh WHERE pid=? AND qty>0',pid).toArray(),log:this.sql.exec('SELECT ts,sym,qty,px,side FROM rslog WHERE pid=? ORDER BY id DESC LIMIT 15',pid).toArray()});
      const sym=String(m.s||'').toUpperCase().slice(0,8), n=Math.floor(+m.n||0), q=Q[sym]; if(!q||!LIST.some(x=>x[0]===sym)||n<1||n>5000) return J({err:'bad'},400);
      const row=this.sql.exec('SELECT qty,cost FROM rsh WHERE pid=? AND sym=?',pid,sym).toArray()[0]||{qty:0,cost:0};
      if(url.pathname==='/rs/buy'||url.pathname==='/rs/sell') accrue();
      if(url.pathname==='/rs/buy'){ const cost=Math.ceil(q.px*n*(1+FEE)); if(cost>(+m.max||0)) return J({err:'price',px:q.px},409); if(row.qty+n>20000) return J({err:'cap',msg:'You can own at most 20,000 shares of one company'},400);
        this.sql.exec('INSERT INTO rsh(pid,name,sym,qty,cost) VALUES(?,?,?,?,?) ON CONFLICT(pid,sym) DO UPDATE SET qty=qty+excluded.qty,cost=cost+excluded.cost,name=excluded.name',pid,cleanName(m.name),sym,n,cost);
        this.sql.exec('INSERT INTO rslog(ts,pid,name,sym,qty,px,side) VALUES(?,?,?,?,?,?,?)',now,pid,cleanName(m.name),sym,n,q.px,'buy'); return J({ok:true,cost,px:q.px}); }
      if(url.pathname==='/rs/sell'){ if(this.lnOpen(pid)) return J({err:'loan',msg:'🏦 You have a Rival Bank loan. Pay it back before selling stocks or crypto.'},400); if(row.qty<n) return J({err:'have',have:row.qty},400); const got=Math.max(0,Math.floor(q.px*n));   /* no fee when you sell */
        this.sql.exec('UPDATE rsh SET qty=qty-?,cost=? WHERE pid=? AND sym=?',n,Math.round(row.cost*(row.qty-n)/row.qty),pid,sym);
        this.sql.exec('INSERT INTO rslog(ts,pid,name,sym,qty,px,side) VALUES(?,?,?,?,?,?,?)',now,pid,cleanName(m.name),sym,n,q.px,'sell'); return J({ok:true,got,px:q.px}); }
      return J({err:'nf'},404); }
    if(url.pathname.startsWith('/gs/')){ const now=Date.now(), H=Math.floor(now/3600000), TK=Math.floor(now/20000)*20000; /* prices tick every 20 seconds */
      if(!this.gsOv) this.gsOv=(await this.s.get('gsOv'))||{}; { const PS=await this.s.get('pxSet'); if(PS&&PS.gs&&Object.keys(PS.gs).length){ this.gsPS={...(this.gsPS||{}),...PS.gs}; await this.s.put('pxSet',{...PS,gs:{}}); } }
      if(!this.gsOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS gsh(pid TEXT, name TEXT, sym TEXT, qty INTEGER, cost INTEGER, PRIMARY KEY(pid,sym))'); this.sql.exec('CREATE TABLE IF NOT EXISTS gsp(sym TEXT, h INTEGER, price INTEGER, PRIMARY KEY(sym,h))'); this.gsOk=1; }
      const players=()=>{ if(this.gsP&&now-this.gsP.t<600000) return this.gsP; const d1={}, d14={};
        for(const r of this.sql.exec('SELECT games,last FROM visit WHERE last>?',now-14*864e5)) for(const g of String(r.games||'').split(',')){ if(!g) continue; d14[g]=(d14[g]||0)+1; if(r.last>now-864e5) d1[g]=(d1[g]||0)+1; }
        return this.gsP={t:now,d1,d14}; };
      const hsh=(s,k)=>{ let h=2166136261^k; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return ((h>>>0)%10000)/10000*Math.PI*2; };
      const wave=(s,t)=>1+.10*Math.sin(t/(7*3600e3)+hsh(s,1))+.06*Math.sin(t/(2.3*3600e3)+hsh(s,2))+.03*Math.sin(t/(37*60e3)+hsh(s,3))+.015*Math.sin(t/(6*60e3)+hsh(s,4));
      const GSK=4000, FEE=.03, area=(bw,h,n)=>bw*(n+(2*h*n+n*n)/(2*GSK)); /* total cost of n shares when h are already owned: the price climbs share by share */
      /* IPO of the week: one game stock starts the week 20% cheaper and climbs back to normal over 2 days */
      if(this.ipoPick===undefined) this.ipoPick=(await this.s.get('ipoPick'))||null;
      const IPO=(()=>{ const wk=ftWeek(now), ws=Date.parse(wk+'T00:00:00Z'); let h=0; for(const c of wk) h=(h*31+c.charCodeAt(0))>>>0; const pk=this.ipoPick&&this.ipoPick.wk===wk?GS_LIST.find(g=>g[0]===this.ipoPick.id):null, it=pk||GS_LIST[h%GS_LIST.length]; return {id:it[0],n:it[1],ic:it[2],until:ws+2*864e5,f:1-.2*Math.max(0,1-(now-ws)/(2*864e5))}; })();
      const quotes=()=>{ const P=players(), held={}; for(const r of this.sql.exec('SELECT sym,SUM(qty) h FROM gsh WHERE qty>0 GROUP BY sym')) held[r.sym]=r.h;
        const q={}; for(const [id,n,ic] of GS_LIST){ const p14=P.d14[id]||0, p1=P.d1[id]||0, base=8+6*Math.sqrt(p14)+14*Math.sqrt(p1), h=held[id]||0;
          const PSg=this.gsPS&&this.gsPS[id]; if(PSg){ this.gsOv[id]=PSg/(base*wave(id,TK)*(1+h/GSK)); delete this.gsPS[id]; this.gsDirty=1; }
          const bw=base*wave(id,TK)*(this.gsOv[id]||1)*(id===IPO.id?IPO.f:1); q[id]={id,n,ic,p1,p14,held:h,base,bw:+bw.toFixed(4),price:Math.max(1,Math.round(bw*(1+h/GSK)))}; }
        if(this.gsDirty){ this.gsDirty=0; this.s.put('gsOv',this.gsOv).catch(()=>{}); }
        if(this.gsH!==H){ this.gsH=H; for(const k in q) this.sql.exec('INSERT OR REPLACE INTO gsp(sym,h,price) VALUES(?,?,?)',k,H,q[k].price); if(Math.random()<.2) this.sql.exec('DELETE FROM gsp WHERE h<?',H-24*14); }
        const prev={}; for(const r of this.sql.exec('SELECT sym,price FROM gsp WHERE h=?',H-24)) prev[r.sym]=r.price;
        for(const k in q){ const pv=prev[k]!=null?prev[k]:Math.max(1,Math.round(q[k].base*wave(k,now-864e5))); q[k].chg=+((q[k].price-pv)/pv*100).toFixed(1); } return q; };
      if(url.pathname==='/gs/quotes'){ const q=quotes(); return J({q:Object.values(q).map(({base,...x})=>x),k:GSK,fee:FEE,ts:now,next:TK+20000,ipo:{id:IPO.id,n:IPO.n,ic:IPO.ic,until:IPO.until,off:Math.round((1-IPO.f)*100)}}); }
      if(url.pathname==='/gs/hist'){ const id=String(url.searchParams.get('s')||'').slice(0,24), q=quotes()[id]; if(!q) return J({err:'nf'},404);
        const have={}; for(const r of this.sql.exec('SELECT h,price FROM gsp WHERE sym=? AND h>?',id,H-72)) have[r.h]=r.price;
        const pts=[]; for(let h=H-71;h<=H;h++) pts.push(h===H?q.price:have[h]!=null?have[h]:Math.max(1,Math.round(q.base*wave(id,h*3600000))));
        return J({id,pts,holders:this.sql.exec('SELECT name,qty FROM gsh WHERE sym=? AND qty>0 ORDER BY qty DESC LIMIT 5',id).toArray()}); }
      if(url.pathname==='/gs/lb'){ const q=quotes(), by={}; for(const r of this.sql.exec('SELECT pid,name,sym,qty,cost FROM gsh WHERE qty>0')){ const b=by[r.pid]||(by[r.pid]={name:r.name,value:0,cost:0}); b.value+=(q[r.sym]?q[r.sym].price:0)*r.qty; b.cost+=r.cost; b.name=r.name; }
        return J({top:Object.values(by).map(b=>({name:b.name,value:Math.round(b.value),gain:Math.round(b.value-b.cost)})).sort((a,b)=>b.value-a.value).slice(0,25)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/gs/me') return J({h:this.sql.exec('SELECT sym,qty,cost FROM gsh WHERE pid=? AND qty>0',pid).toArray()});
      const id=String(m.id||'').slice(0,24), n=Math.floor(+m.n||0), q=quotes()[id]; if(!q||n<1||n>1e9) return J({err:'bad'},400);
      const row=this.sql.exec('SELECT qty,cost FROM gsh WHERE pid=? AND sym=?',pid,id).toArray()[0]||{qty:0,cost:0};
      if(url.pathname==='/gs/buy'){ /* caps stop anyone pumping a price to the moon (the Dec 11 glitch) */ if(n>1000) return J({err:'cap',msg:'Max 1,000 shares per order'},400); if(row.qty+n>3000) return J({err:'cap',msg:'You can own at most 3,000 shares of one game'},400); if(q.held+n>2*GSK) return J({err:'cap',msg:'This stock is sold out right now'},400); const cost=Math.max(n,Math.ceil(area(q.bw,q.held,n))); if(cost>(+m.max||0)) return J({err:'price',price:q.price},409);
        this.sql.exec('INSERT INTO gsh(pid,name,sym,qty,cost) VALUES(?,?,?,?,?) ON CONFLICT(pid,sym) DO UPDATE SET qty=qty+excluded.qty,cost=cost+excluded.cost,name=excluded.name',pid,cleanName(m.name),id,n,cost); earn('Game stock: '+q.n,cleanName(m.name),cost,pid); return J({ok:true,cost,price:q.price}); }
      if(url.pathname==='/gs/sell'){ if(this.lnOpen(pid)) return J({err:'loan',msg:'🏦 You have a Rival Bank loan. Pay it back before selling stocks or crypto.'},400); if(row.qty<n) return J({err:'have',have:row.qty},400); const got=Math.max(0,Math.floor(area(q.bw,Math.max(0,q.held-n),n)));   /* no fee when you sell */
        this.sql.exec('UPDATE gsh SET qty=qty-?,cost=? WHERE pid=? AND sym=?',n,Math.round(row.cost*(row.qty-n)/row.qty),pid,id); return J({ok:true,got,price:q.price}); }
      return J({err:'nf'},404); }
    /* Rival Sportsbook: bet coins on real games, paid out from the real final score */
    if(url.pathname.startsWith('/bet/')){ const now=Date.now();
      if(!this.btOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS bet(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, name TEXT, lg TEXT, gid TEXT, team TEXT, opp TEXT, day TEXT, gts INTEGER, amt INTEGER, mult REAL, ts INTEGER, res INTEGER DEFAULT 0, paid INTEGER DEFAULT 0)'); this.sql.exec('CREATE INDEX IF NOT EXISTS bet_pid ON bet(pid,id)'); this.sql.exec('CREATE INDEX IF NOT EXISTS bet_res ON bet(res,gts)'); this.btOk=1; }
      const settle=async()=>{ if(this.btSet&&now-this.btSet<60000) return; this.btSet=now; for(const p of this.sql.exec('SELECT DISTINCT lg,day FROM bet WHERE res=0 AND gts<? LIMIT 12',now-90*60000).toArray()){ const b=await scBoard(p.lg,p.day); if(!b) continue;
          for(const g of b.games){ if(g.st!=='post') continue; const hs=+g.home.score, as=+g.away.score; const win=hs>as?g.home.ab:as>hs?g.away.ab:'';
            this.sql.exec("UPDATE bet SET res=CASE WHEN ?='' THEN 2 WHEN team=? THEN 1 ELSE -1 END WHERE gid=? AND res=0",win,win,g.id); } } };
      if(url.pathname==='/bet/odds'){ const lg=url.searchParams.get('l')||'nba'; const b=await scBoard(lg,url.searchParams.get('d')||''); if(!b) return J({err:'espn'},502);
        return J({lg,date:b.date,games:b.games.map(g=>({...g,odds:betOdds(g),open:g.st==='pre'&&Date.parse(g.date)>now}))}); }
      if(url.pathname==='/bet/lb'){ await settle(); const wk=now-((new Date(now).getUTCDay()+6)%7)*864e5-(now%864e5);
        const q=since=>this.sql.exec('SELECT name,SUM(CASE WHEN res=1 THEN CAST(amt*mult AS INTEGER)-amt WHEN res=-1 THEN -amt ELSE 0 END) net,SUM(CASE WHEN res=1 THEN 1 ELSE 0 END) w,COUNT(*) n FROM bet WHERE gts>=? AND res IN (1,-1) GROUP BY pid HAVING net>0 ORDER BY net DESC LIMIT 25',since).toArray();
        return J({week:q(wk),all:q(0)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      /* the owner's own devices (approved in HQ) can bet any amount, up to 100 trillion */
      const isOwnerPid=async p=>{ try{ const r=await this.env.CHAT.get(this.env.CHAT.idFromName('SITE')).fetch('https://do/authpid',{method:'POST',body:JSON.stringify({pid:p})}); return (await r.json()).lvl==='full'; }catch(e){ return false; } };
      /* the owner asked for 100 trillion on the Habs (Sat Dec 12 at Columbus): placed once, on the first owner device that opens the Sportsbook */
      const OB={lg:'nhl',gid:'401892910',team:'MTL',opp:'CBJ',day:'20261212',gts:Date.parse('2026-12-12T18:00Z'),amt:1e14,mult:1.95};
      if(url.pathname==='/bet/my'&&now<OB.gts&&!(await this.s.get('ownerBet:'+OB.gid))&&await isOwnerPid(pid)){ await this.s.put('ownerBet:'+OB.gid,pid);
        this.sql.exec('INSERT INTO bet(pid,name,lg,gid,team,opp,day,gts,amt,mult,ts) VALUES(?,?,?,?,?,?,?,?,?,?,?)',pid,cleanName(m.name),OB.lg,OB.gid,OB.team,OB.opp,OB.day,OB.gts,OB.amt,OB.mult,now); }
      if(url.pathname==='/bet/my'){ await settle(); const due=this.sql.exec('SELECT id,res,amt,mult,team,opp FROM bet WHERE pid=? AND res!=0 AND paid=0',pid).toArray(); let pay=0; const notes=[];
        for(const b of due){ const n=b.res===1?Math.floor(b.amt*b.mult):b.res===2?b.amt:0; pay+=n; if(n) notes.push(b.res===1?`✅ ${b.team} beat ${b.opp}: +${n}`:`↩️ ${b.team} vs ${b.opp} tied: ${n} back`); this.sql.exec('UPDATE bet SET paid=1 WHERE id=?',b.id); }
        return J({pay,notes,bets:this.sql.exec('SELECT id,lg,team,opp,gts,amt,mult,res FROM bet WHERE pid=? ORDER BY id DESC LIMIT 60',pid).toArray()}); }
      if(url.pathname==='/bet/place'){ const lg=String(m.lg||''), gid=String(m.gid||'').replace(/\D/g,'').slice(0,14), day=String(m.day||'').replace(/\D/g,'').slice(0,8), amt=Math.floor(+m.amt||0);
        if(!SC_LG[lg]||!gid||amt<10||amt>1e14||(amt>100000&&!(await isOwnerPid(pid)))) return J({err:amt>100000?'max':'bad'},400);
        const b=await scBoard(lg,day); const g=b&&b.games.find(x=>x.id===gid); if(!g) return J({err:'nogame'},404);
        if(g.st!=='pre'||Date.parse(g.date)<=now) return J({err:'locked'},400); const team=String(m.team||''); if(team!==g.home.ab&&team!==g.away.ab) return J({err:'team'},400);
        if(this.sql.exec('SELECT COUNT(*) n FROM bet WHERE pid=? AND ts>?',pid,now-864e5).one().n>=40) return J({err:'limit'},429);
        const mult=betOdds(g)[team], opp=team===g.home.ab?g.away.ab:g.home.ab;
        this.sql.exec('INSERT INTO bet(pid,name,lg,gid,team,opp,day,gts,amt,mult,ts) VALUES(?,?,?,?,?,?,?,?,?,?,?)',pid,cleanName(m.name),lg,gid,team,opp,new Date(g.date).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,''),Date.parse(g.date),amt,mult,now);
        return J({ok:true,mult,win:Math.floor(amt*mult)}); }
      return J({err:'nf'},404); }
    if(url.pathname==='/sc/pick'||url.pathname==='/sc/my'||url.pathname==='/sc/lb'){ const now=Date.now();
      if(!this.scOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS pick(pid TEXT, name TEXT, lg TEXT, gid TEXT, team TEXT, day TEXT, gts INTEGER, ts INTEGER, res INTEGER DEFAULT 0, PRIMARY KEY(pid,gid))'); this.sql.exec('CREATE INDEX IF NOT EXISTS pick_res ON pick(res,gts)'); this.scOk=1; }
      const settle=async()=>{ if(this.scSet&&now-this.scSet<90000) return; this.scSet=now; const pend=this.sql.exec('SELECT DISTINCT lg,day FROM pick WHERE res=0 AND gts<? LIMIT 12',now-2*3600000).toArray();
        for(const p of pend){ const b=await scBoard(p.lg,p.day); if(!b) continue; for(const g of b.games){ if(g.st!=='post') continue; const hs=+g.home.score, as=+g.away.score; const win=hs>as?g.home.ab:as>hs?g.away.ab:'';
          this.sql.exec('UPDATE pick SET res=CASE WHEN ?=\'\' THEN 2 WHEN team=? THEN 1 ELSE -1 END WHERE gid=? AND res=0',win,win,g.id); } } };
      if(url.pathname==='/sc/lb'){ await settle(); const wk=now-((new Date(now).getUTCDay()+6)%7)*864e5-(now%864e5);
        const q=since=>this.sql.exec('SELECT name,SUM(CASE WHEN res=1 THEN 1 ELSE 0 END) w,SUM(CASE WHEN res=-1 THEN 1 ELSE 0 END) l FROM pick WHERE gts>=? GROUP BY pid HAVING w>0 ORDER BY w DESC,l ASC LIMIT 25',since).toArray();
        return J({week:q(wk),all:q(0)}); }
      let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      if(url.pathname==='/sc/my'){ await settle(); return J({picks:this.sql.exec('SELECT lg,gid,team,day,gts,res FROM pick WHERE pid=? ORDER BY gts DESC LIMIT 200',pid).toArray()}); }
      const lg=String(m.lg||''), gid=String(m.gid||'').replace(/\D/g,'').slice(0,14), day=String(m.day||'').replace(/\D/g,'').slice(0,8); if(!SC_LG[lg]||!gid) return J({err:'bad'},400);
      const b=await scBoard(lg,day); const g=b&&b.games.find(x=>x.id===gid); if(!g) return J({err:'nogame'},404);
      if(g.st!=='pre'||Date.parse(g.date)<=now) return J({err:'locked'},400); const team=String(m.team||''); if(team!==g.home.ab&&team!==g.away.ab) return J({err:'team'},400);
      const cnt=this.sql.exec('SELECT COUNT(*) n FROM pick WHERE pid=? AND ts>?',pid,now-864e5).one().n; if(cnt>=60) return J({err:'limit'},429);
      this.sql.exec('INSERT INTO pick(pid,name,lg,gid,team,day,gts,ts,res) VALUES(?,?,?,?,?,?,?,?,0) ON CONFLICT(pid,gid) DO UPDATE SET team=excluded.team,ts=excluded.ts,name=excluded.name',pid,cleanName(m.name),lg,gid,team,new Date(g.date).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,''),Date.parse(g.date),now);
      return J({ok:true}); }
    /* glitch reports: errors caught on players' pages plus "report a glitch" notes, for the owner's HQ page */
    /* owner-only data read for maintenance (needs the server's private relay key) */
    if(url.pathname==='/ownread'&&this.env.RELAY_KEY&&req.headers.get('x-own-key')===this.env.RELAY_KEY){ const since=Date.now()-36*3600e3, o={}, q=(k,sql,...a)=>{ try{ o[k]=this.sql.exec(sql,...a).toArray(); }catch(e){ o[k]=String(e); } }; q('online','SELECT pid,name,game,last FROM pl WHERE last>? ORDER BY last DESC LIMIT 60',Date.now()-600000);
      q('ptot','SELECT COUNT(*) n, SUM(secs) s, SUM(beats) b, MIN(first) f FROM pl'); q('ptop','SELECT name,secs,beats,first FROM pl ORDER BY secs DESC LIMIT 2000'); q('vtot','SELECT COUNT(*) n, SUM(last-start) ms, MIN(start) f FROM visit'); q('glitch','SELECT ts,kind,page,msg,name FROM glitch WHERE ts>? ORDER BY id',since); q('news','SELECT ts,txt FROM mkn ORDER BY id'); q('mkh','SELECT pid,name,sym,qty,cost FROM mkh WHERE qty>0 ORDER BY name');
      q('gsh','SELECT pid,name,sym,qty FROM gsh WHERE qty>0 ORDER BY name'); q('mkc','SELECT ts,pid,n,why FROM mkc ORDER BY id DESC LIMIT 80'); q('cgift','SELECT * FROM cgift'); q('ans','SELECT ts,name,q,a FROM ans WHERE ts>? ORDER BY id',since);
      try{ const r=await this.env.CHAT.get(this.env.CHAT.idFromName('SITE')).fetch('https://do/ownchat'); Object.assign(o,await r.json()); }catch(e){ o.chatErr=String(e); }
      { const who=url.searchParams.get('who'); if(who){ const L='%'+who.toLowerCase().slice(0,30)+'%'; q('pids','SELECT pid,name,first,last,beats FROM pl WHERE lower(name) LIKE ? ORDER BY last DESC LIMIT 20',L); q('holds','SELECT pid,name,sym,qty,cost FROM gsh WHERE lower(name) LIKE ?',L); q('vis','SELECT pid,name,start,last,dev FROM visit WHERE lower(name) LIKE ? ORDER BY id DESC LIMIT 30',L); try{ q('crh','SELECT pid,name,sym,qty,cost FROM crh WHERE lower(name) LIKE ?',L); q('rsh','SELECT * FROM rsh WHERE lower(name) LIKE ?',L); }catch(e){} } }
      if(url.searchParams.get('more')){ const wk=Date.now()-10*864e5; q('glitch7','SELECT ts,kind,page,msg,name FROM glitch WHERE ts>? AND kind!=? ORDER BY id',wk,'error'); q('errs7','SELECT page,msg,MAX(src) src,COUNT(*) n,MAX(ts) last FROM glitch WHERE ts>? AND kind=? GROUP BY page,msg ORDER BY n DESC LIMIT 40',wk,'error'); q('ans7','SELECT ts,name,q,a FROM ans WHERE ts>? ORDER BY id',wk); q('netrep','SELECT id,COUNT(*) n FROM netrep GROUP BY id ORDER BY n DESC LIMIT 30'); try{ q('posts','SELECT ts,name,kind,cap,st FROM fpost WHERE ts>? ORDER BY id DESC LIMIT 40',wk); }catch(e){} }
      try{ this.lnInit(); q('loans','SELECT id,name,amt,owe,due,st,ts,seized FROM ln ORDER BY id DESC LIMIT 40'); }catch(e){}
      { const an=url.searchParams.get('acct'); if(an){ try{ const r=await this.env.ACCT.get(this.env.ACCT.idFromName('ACCT')).fetch('https://do/ownacct?n='+encodeURIComponent(an)); Object.assign(o,await r.json()); }catch(e){ o.acctErr=String(e); } } }
      return J(o); }
    /* 🔥 login streak (Dec 2026): the server counts the days (Toronto time) so nobody can change their clock to skip ahead.
       Rewards: day 2 5K · day 3 10K · day 4 30K · day 5 100K · day 6 300K · day 10 1,000,000. Paid once per day. */
    if(url.pathname==='/streak'){ if(req.method!=='POST') return J({err:'method'},405); let m={}; try{ m=await req.json(); }catch(e){}
      const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      if(!this.lsOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS lst(pid TEXT PRIMARY KEY, name TEXT, d TEXT, n INTEGER, best INTEGER, paid TEXT)'); this.lsOk=1; }
      const dOf=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/Toronto'}), now=Date.now(), d=dOf(now), y=dOf(now-864e5), y2=dOf(now-2*864e5);
      const R=((await this.s.get('settings'))||{}).streakRew||{2:5000,3:10000,4:30000,5:100000,6:300000,10:1000000};
      let row=this.sql.exec('SELECT * FROM lst WHERE pid=?',pid).toArray()[0], saved=false, n;
      if(row&&row.d===d) n=row.n;
      else { if(!row) n=Math.max(1,Math.min(9,Math.floor(+m.n||1)));   /* first time: carry over the streak they already had on this device */
        else if(row.d===y) n=row.n+1; else if(row.d===y2&&m.saver){ n=row.n+1; saved=true; } else n=1;
        this.sql.exec('INSERT INTO lst(pid,name,d,n,best,paid) VALUES(?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET name=excluded.name,d=excluded.d,n=excluded.n,best=MAX(best,excluded.n)',pid,cleanName(m.name),d,n,n,row?row.paid:''); row=this.sql.exec('SELECT * FROM lst WHERE pid=?',pid).toArray()[0]; }
      let reward=0, fresh=false; if(row.paid!==d&&m.claim){ fresh=true; reward=R[n]||0; this.sql.exec('UPDATE lst SET paid=? WHERE pid=?',d,pid); }
      return J({ok:true,n,best:row.best,reward,fresh,paidToday:row.paid===d||fresh,saved,rewards:R}); }
    if(url.pathname==='/glitch'){ if(req.method!=='POST') return J({err:'method'},405); let m={}; try{ m=await req.json(); }catch(e){}
      if(!this.glOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS glitch(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT, page TEXT, msg TEXT, src TEXT, ua TEXT, pid TEXT, name TEXT)'); this.glOk=1; this.glRate=new Map(); }
      const pid=cleanPid(m.pid), now=Date.now(), k=pid||'anon'; const r=(this.glRate.get(k)||[]).filter(t=>now-t<600000); if(r.length>=20) return J({ok:false}); r.push(now); this.glRate.set(k,r); if(this.glRate.size>5000) this.glRate.clear();
      const cl=(v,n)=>String(v||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n);
      this.sql.exec('INSERT INTO glitch(ts,kind,page,msg,src,ua,pid,name) VALUES(?,?,?,?,?,?,?,?)',now,m.kind==='user'?'user':'error',cl(m.page,40),cl(m.msg,m.kind==='user'?1000:400),cl(m.src,160),cl(m.ua,120),pid,cleanName(m.name));
      if(Math.random()<.05) this.sql.exec('DELETE FROM glitch WHERE id<(SELECT MAX(id)-5000 FROM glitch)'); return J({ok:true}); }
    if(url.pathname==='/popular'){ if(req.method==='OPTIONS') return new Response(null,{headers:CORS});
      const now=Date.now(); if(!this.popIx){ try{ this.sql.exec('CREATE INDEX IF NOT EXISTS visit_last ON visit(last)'); }catch(e){} this.popIx=1; } if(!this.popC||now-this.popC.t>600000){ const cnt={}; for(const r of this.sql.exec('SELECT games FROM visit WHERE last>?',now-14*86400000)) for(const g of String(r.games||'').split(',')){ if(g&&g!=='home'&&/^[a-z0-9-]{1,24}$/.test(g)) cnt[g]=(cnt[g]||0)+1; } this.popC={t:now,g:cnt}; }
      return new Response(JSON.stringify({ok:true,days:14,g:this.popC.g}),{headers:{...CORS,'content-type':'application/json','cache-control':'public, max-age=300'}}); }
    /* owner asked (Dec 16): give Max back every coin he put into a clan bank (taken out of that clan's bank) */
    if(url.pathname==='/play'&&!this.fixMax1){ this.fixMax1=1; if(!(await this.s.get('fixMax1'))){ await this.s.put('fixMax1',{ts:Date.now()}); try{ this.clInit(); const NM=['maxbtheking','max home account'], out=[];
      for(const c of this.sql.exec('SELECT id,name,bank FROM cln').toArray()){ let bank=c.bank;
        for(const nm of NM){ let a=0, b=0; for(const r of this.sql.exec('SELECT txt FROM cll WHERE cid=?',c.id).toArray()){ const mm=String(r.txt).match(/^🪙 (.+) put ([\d,]+) in the clan bank$/); if(mm&&mm[1].toLowerCase()===nm) a+=+mm[2].replace(/,/g,''); }
          for(const r of this.sql.exec("SELECT who,n FROM clbh WHERE cid=? AND kind='in'",c.id).toArray()) if(String(r.who).toLowerCase()===nm&&r.n>0) b+=r.n;
          const n=Math.min(Math.max(a,b),bank); if(n<1) continue; const who=this.sql.exec('SELECT pid,name FROM pl WHERE lower(name)=? ORDER BY last DESC LIMIT 1',nm).toArray()[0]; if(!who) continue;
          bank-=n; this.sql.exec('UPDATE cln SET bank=? WHERE id=?',bank,c.id); this.clBH(c.id,who.name+' (refund)','out',-n); this.sql.exec('INSERT INTO cll(cid,ts,txt) VALUES(?,?,?)',c.id,Date.now(),`💸 The owner gave ${who.name} back the ${n.toLocaleString()} coins they put in the clan bank`);
          this.queue(who.pid,'pay',{n,why:`💸 You got back the ${n.toLocaleString()} coins you put in the ${c.name} clan bank`}); out.push({clan:c.name,who:who.name,n}); } }
      await this.s.put('fixMax1',{ts:Date.now(),out}); for(const o of (this.ownerPids||[])) this.queue(o,'note',{title:'💸 Max refund',text:(out.length?out.map(x=>`${x.who} got ${x.n.toLocaleString()} from ${x.clan}`).join(', '):'no clan deposits found')}); }catch(e){} } }

    if(url.pathname==='/play'&&!this.fixAid1){ this.fixAid1=1; if(!(await this.s.get('fixAid1'))){ /* owner asked: max out the Gym on "Aiden home account" */ this.queue('hvhvaului2iiztqb3n9d','setstr',{n:1e100,reb:1000,gym:'w100'}); await this.s.put('fixAid1',{ts:Date.now()}); } }
    if(url.pathname==='/play'){ try{ this.auSettle(); }catch(e){} try{ await this.ptSettle(); }catch(e){} }
    if(url.pathname==='/play'){ try{ await this.stSettle(); }catch(e){} }
    if(url.pathname==='/ptw/str'){ const wk=ftWeek(Date.now()), cfg=await this.stCfg(); return J({on:cfg.on,prizes:cfg.p,ends:Date.parse(wk+'T00:00:00Z')+7*864e5,top:this.stTop(wk,10).map(r=>({name:r.name,st:r.st})),last:(await this.s.get('stWin'))||null}); }
    if(url.pathname==='/ptw/drop') return J((await this.s.get('adLast'))||{});
    if(url.pathname==='/ptw/lot'||url.pathname==='/ptw/lotbuy'){ this.lotInit(); try{ await this.lotSettle(); }catch(e){} const wk=ftWeek(Date.now()), cfg=await this.lotCfg();
      let m={}; if(req.method==='POST'){ try{ m=await req.json(); }catch(e){} } const pid=cleanPid(m.pid||url.searchParams.get('pid'));
      if(url.pathname==='/ptw/lotbuy'){ if(!cfg.on) return J({err:'off',msg:'The lottery is closed right now'},400); if(pid.length<8) return J({err:'bad'},400); const n=Math.max(1,Math.min(cfg.max,Math.floor(+m.n||1))), had=(this.sql.exec('SELECT n FROM lot WHERE wk=? AND pid=?',wk,pid).toArray()[0]||{n:0}).n;
        if(had+n>cfg.max) return J({err:'max',msg:`You can have up to ${cfg.max} tickets a week`},400); const pl=this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]; if(!pl) return J({err:'nouser',msg:'Play a game first'},400);
        this.sql.exec('INSERT INTO lot(wk,pid,name,n) VALUES(?,?,?,?) ON CONFLICT(wk,pid) DO UPDATE SET n=n+excluded.n,name=excluded.name',wk,pid,pl.name,n); }
      const tix=this.sql.exec('SELECT COALESCE(SUM(n),0) t, COUNT(*) c FROM lot WHERE wk=?',wk).one(), mine=pid.length>=8?(this.sql.exec('SELECT n FROM lot WHERE wk=? AND pid=?',wk,pid).toArray()[0]||{n:0}).n:0;
      const carry=await this.lotCarry(); return J({ok:true,on:cfg.on,price:cfg.price,max:cfg.max,minP:cfg.minP||3,carry,pot:cfg.seed+carry+tix.t*cfg.price,tix:tix.t,players:tix.c,mine,ends:Date.parse(wk+'T00:00:00Z')+7*864e5,hist:((await this.s.get('lotH'))||[]).slice(0,8)}); }
    /* Rival Bank savings: lock coins for 3 days (+5%) or 7 days (+15%). The coins leave the player's device when they save and come back with interest */
    if(url.pathname==='/ptw/sav'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      this.sql.exec('CREATE TABLE IF NOT EXISTS sav(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, amt INTEGER, rate REAL, ts INTEGER, until INTEGER, st TEXT)'); const now=Date.now(), PL={3:.05,7:.15};
      const list=()=>this.sql.exec("SELECT id,amt,rate,ts,until FROM sav WHERE pid=? AND st='on' ORDER BY until",pid).toArray().map(r=>({...r,get:Math.floor(r.amt*(1+r.rate)),ready:r.until<=now}));
      if(m.op==='dep'){ const amt=Math.floor(+m.amt||0), d=+m.days===7?7:3; if(amt<100||amt>1000000) return J({err:'amt',msg:'Save between 100 and 1,000,000 coins'},400); if(list().length>=3) return J({err:'max',msg:'You can have 3 savings at once'},400);
        this.sql.exec("INSERT INTO sav(pid,amt,rate,ts,until,st) VALUES(?,?,?,?,?,'on')",pid,amt,PL[d],now,now+d*864e5); return J({ok:true,list:list()}); }
      if(m.op==='claim'){ const r=this.sql.exec("SELECT * FROM sav WHERE id=? AND pid=? AND st='on'",Math.floor(+m.id||0),pid).toArray()[0]; if(!r) return J({err:'nf'},400); if(r.until>now) return J({err:'early',msg:'Not ready yet'},400);
        this.sql.exec("UPDATE sav SET st='done' WHERE id=?",r.id); return J({ok:true,n:Math.floor(r.amt*(1+r.rate)),list:list()}); }
      return J({ok:true,list:list(),plans:[{d:3,r:5},{d:7,r:15}]}); }
    /* scratch cards: 500 coins each (paid on the device), up to 10 a day. The server picks the prize */
    if(url.pathname==='/ptw/scratch'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
      this.sql.exec('CREATE TABLE IF NOT EXISTS scr(pid TEXT, day INTEGER, n INTEGER, won INTEGER, PRIMARY KEY(pid,day))'); const day=Math.floor((Date.now()-5*3600e3)/864e5), row=this.sql.exec('SELECT n FROM scr WHERE pid=? AND day=?',pid,day).toArray()[0], used=row?row.n:0, MAX=10;
      const P=[[0,55],[250,20],[500,12],[1000,8],[2500,4],[10000,1]];
      if(m.check) return J({left:MAX-used,price:500,prizes:P});
      if(used>=MAX) return J({err:'max',msg:'That\'s 10 scratch cards today. Come back tomorrow!'},400);
      let x=Math.random()*100, i=0; for(;i<P.length-1;i++){ x-=P[i][1]; if(x<0) break; } const n=P[i][0], SY=['🍒','⭐','💎','🍀','🔔','👑'];
      /* the card: 9 boxes. A win shows 3 of the prize symbol; a loss never shows 3 of anything */
      let grid=[]; if(n){ const s=SY[i]; grid=[s,s,s]; const o=SY.filter(z=>z!==s); while(grid.length<9){ const z=o[Math.floor(Math.random()*o.length)]; if(grid.filter(q=>q===z).length<2) grid.push(z); } }
      else { while(grid.length<9){ const z=SY[Math.floor(Math.random()*SY.length)]; if(grid.filter(q=>q===z).length<2) grid.push(z); } }
      for(let k=grid.length-1;k>0;k--){ const j=Math.floor(Math.random()*(k+1)); [grid[k],grid[j]]=[grid[j],grid[k]]; }
      this.sql.exec('INSERT INTO scr(pid,day,n,won) VALUES(?,?,1,?) ON CONFLICT(pid,day) DO UPDATE SET n=n+1,won=won+excluded.won',pid,day,n);
      if(n>=2500){ const nm=(this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]||{}).name||'Someone', L=(await this.s.get('sbigL'))||[]; L.unshift({name:nm,n,ts:Date.now(),scr:1}); await this.s.put('sbigL',L.slice(0,30)); }
      return J({ok:true,n,grid,sym:n?SY[i]:'',left:MAX-used-1}); }
    /* weekly competitions: Sky Hopper daily race (best score on today's map) and the Tower Stack weekly cup */
    if(url.pathname==='/ptw/comp'){ const C={skyrace:{per:'day',p:[3000,2000,1000],n:'☁️ Sky Hopper daily race'},towercup:{per:'week',p:[10000,6000,3000],n:'🏗️ Tower Stack weekly cup'}}; let m={}; if(req.method==='POST'){ try{ m=await req.json(); }catch(e){} }
      const g=String(m.g||url.searchParams.get('g')||''), cf=C[g]; if(!cf) return J({err:'bad'},400); this.sql.exec('CREATE TABLE IF NOT EXISTS comp(g TEXT, per TEXT, pid TEXT, name TEXT, sc INTEGER, PRIMARY KEY(g,per,pid))');
      const now=Date.now(), perOf=t=>cf.per==='day'?String(Math.floor((t-5*3600e3)/864e5)):ftWeek(t), per=perOf(now), prev=perOf(cf.per==='day'?now-864e5:now-7*864e5), own=this.ownerPids||new Set();
      const top=pr=>this.sql.exec('SELECT pid,name,sc FROM comp WHERE g=? AND per=? ORDER BY sc DESC LIMIT 20',g,pr).toArray().filter(r=>!own.has(r.pid));
      { const k='comp:'+g+':'+prev; if(this.compDone!==k&&!(await this.s.get(k))){ await this.s.put(k,1); const W=top(prev).slice(0,3), win=[]; W.forEach((r,i)=>{ this.queue(r.pid,'pay',{n:cf.p[i],why:`${['🥇','🥈','🥉'][i]} ${cf.n}: you came #${i+1} with ${r.sc.toLocaleString()} points!`}); win.push({name:r.name,sc:r.sc,prize:cf.p[i]}); }); await this.s.put('compW:'+g,{per:prev,top:win}); } this.compDone=k; }
      if(req.method==='POST'){ const pid=cleanPid(m.pid), sc=Math.max(0,Math.min(1e7,Math.floor(+m.sc||0))); if(pid.length<8||!sc) return J({err:'bad'},400); const pl=this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]; if(!pl) return J({err:'nouser'},400);
        this.sql.exec('INSERT INTO comp(g,per,pid,name,sc) VALUES(?,?,?,?,?) ON CONFLICT(g,per,pid) DO UPDATE SET sc=MAX(sc,excluded.sc),name=excluded.name',g,per,pid,pl.name,sc); }
      const T=top(per), pid=cleanPid(m.pid||url.searchParams.get('pid')||''), mine=pid?(this.sql.exec('SELECT sc FROM comp WHERE g=? AND per=? AND pid=?',g,per,pid).toArray()[0]||{}).sc||0:0;
      const ends=cf.per==='day'?(Math.floor((now-5*3600e3)/864e5)+1)*864e5+5*3600e3:Date.parse(ftWeek(now)+'T00:00:00Z')+7*864e5;
      return J({ok:true,g,name:cf.n,prizes:cf.p,ends,top:T.slice(0,10).map(r=>({name:r.name,sc:r.sc})),mine,rank:mine?T.findIndex(r=>r.pid===pid)+1:0,last:(await this.s.get('compW:'+g))||null}); }
    /* weekly market report: the week's biggest movers and the richest traders */
    if(url.pathname==='/ptw/mreport'){ if(this.mrC&&Date.now()-this.mrC.t<300000) return J(this.mrC.d); const g=async p=>{ try{ return await (await this.fetch(new Request('https://do'+p))).json(); }catch(e){ return {}; } };
      const [gs,cr,gl,cl]=await Promise.all([g('/gs/quotes'),g('/cr/quotes'),g('/gs/lb'),g('/cr/lb')]); const own=new Set(); for(const p of this.ownerPids||[]){ const n=(this.sql.exec('SELECT name FROM pl WHERE pid=?',p).toArray()[0]||{}).name; if(n) own.add(n); }
      const q=(gs.q||[]).filter(x=>isFinite(x.chg)), c=(cr.q||[]).filter(x=>isFinite(x.chg)), up=a=>a.slice().sort((x,y)=>y.chg-x.chg), tr=a=>(a||[]).filter(x=>!own.has(x.name));
      const d={wk:ftWeek(Date.now()),sUp:up(q).slice(0,3).map(x=>({ic:x.ic,n:x.n,chg:x.chg,px:x.price})),sDn:up(q).reverse().slice(0,3).map(x=>({ic:x.ic,n:x.n,chg:x.chg,px:x.price})),cUp:up(c).slice(0,3).map(x=>({ic:x.ic,n:x.n,s:x.s,chg:x.chg})),cDn:up(c).reverse().slice(0,2).map(x=>({ic:x.ic,n:x.n,s:x.s,chg:x.chg})),
        gTop:tr(gl.top).slice(0,3).map(x=>({name:x.name,value:x.value,gain:x.gain})),cTop:tr(cl.top).slice(0,3).map(x=>({name:x.name,value:x.value,gain:x.gain}))};
      this.mrC={t:Date.now(),d}; return J(d); }
    if(url.pathname==='/ptw/home'){ if(this.homeC&&Date.now()-this.homeC.t<20000) return J(this.homeC.d); const wk=ftWeek(Date.now()), g=async p=>{ try{ return await (await this.fetch(new Request('https://do'+p))).json(); }catch(e){ return {}; } };
      const [gs,cr,cl]=await Promise.all([g('/gs/quotes'),g('/cr/quotes'),g('/cl/list')]); let lot={}; try{ this.lotInit(); const c=await this.lotCfg(), t=this.sql.exec('SELECT COALESCE(SUM(n),0) t FROM lot WHERE wk=?',wk).one().t; lot={on:c.on,pot:c.seed+(await this.lotCarry())+t*c.price}; }catch(e){}
      const mv=(a,k)=>{ a=(a||[]).filter(x=>isFinite(x.chg)); a.sort((x,y)=>Math.abs(y.chg)-Math.abs(x.chg)); return a.slice(0,k); };
      const d={drop:(await this.s.get('adLast'))||null,spin:((await this.s.get('sbigL'))||[])[0]||null,lot,
        clans:(cl.clans||[]).slice(0,3).map(c=>({emo:c.emo,tag:c.tag,name:c.name,pts:c.pts})),pt:this.ptTop(wk,3).map(r=>({name:r.name,min:Math.round(r.secs/60)})),st:this.stTop(wk,3).map(r=>({name:r.name,st:r.st})),
        gs:mv(gs.q,3).map(x=>({ic:x.ic,n:x.n,chg:x.chg,px:x.price})),cr:mv(cr.q,2).map(x=>({ic:x.ic,n:x.n,s:x.s,chg:x.chg,px:x.px}))};
      this.homeC={t:Date.now(),d}; return J(d); }
    if(url.pathname==='/ptw/pf'){ const p=await this.profile(url.searchParams.get('u')); if(!p) return J({err:'nf'},404); const me=cleanPid(url.searchParams.get('me')); this.pfInit();
      if(me&&me!==p._pid){ this.sql.exec('INSERT OR IGNORE INTO pfx(pid) VALUES(?)',p._pid); this.sql.exec('UPDATE pfx SET views=views+1 WHERE pid=?',p._pid); p.views++; }
      const day=Math.floor((Date.now()-5*3600e3)/864e5); p.liked=!!(me&&this.sql.exec('SELECT 1 FROM pfl WHERE pid=? AND liker=? AND day=?',p._pid,me,day).toArray().length); p.following=!!(me&&this.sql.exec('SELECT 1 FROM fol WHERE pid=? AND tgt=?',me,p._pid).toArray().length); p.mine=me===p._pid; if(p.mine) p.own=this.pfGet(me).own; delete p._pid; return J(p); }
    if(url.pathname==='/ptw/pfs'){ const q=String(url.searchParams.get('q')||'').replace(/[%_]/g,'').slice(0,20); if(q.length<2) return J({list:[]}); return J({list:this.sql.exec("SELECT name FROM pl WHERE name LIKE ? AND name NOT LIKE 'Player%' ORDER BY last DESC LIMIT 8",q+'%').toArray().map(r=>r.name)}); }
    if(['/ptw/pfset','/ptw/like','/ptw/follow','/ptw/following','/ptw/pweek','/ptw/pfbuy'].includes(url.pathname)){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); this.pfInit();
      const tgt=u=>this.sql.exec('SELECT pid,name FROM pl WHERE lower(name)=lower(?) ORDER BY last DESC LIMIT 1',String(u||'').slice(0,24)).toArray()[0];
      if(url.pathname==='/ptw/pfset'){ const X=this.pfGet(pid), clean=v=>{ let t=String(v||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,100); for(const r of CHAT_BAD){ r.lastIndex=0; t=t.replace(r,w=>'*'.repeat(w.length)); } return t; };
        const pr=this.premOf(pid), PF=PF_ITEMS, ok=k=>!k||X.own.includes(k)||(PF[k]&&PF[k].prem&&pr&&pr.t>=PF[k].prem);
        const about=m.about!=null?clean(m.about):X.about, fav=m.fav!=null?String(m.fav).replace(/[^a-z0-9\-]/gi,'').slice(0,30):X.fav, frame=m.frame!=null&&ok(m.frame)?String(m.frame):X.frame, banner=m.banner!=null&&ok(m.banner)?String(m.banner):X.banner, pins=Array.isArray(m.pins)?m.pins.slice(0,3).map(x=>String(x).slice(0,40)):X.pins;
        const av=m.av!=null&&/^a1\.[0-9.]{1,40}~[a-z0-9_,]{0,120}$/i.test(String(m.av))?String(m.av):X.av;
        this.sql.exec('INSERT INTO pfx(pid,about,fav,frame,banner,pins,own,av) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET about=excluded.about,fav=excluded.fav,frame=excluded.frame,banner=excluded.banner,pins=excluded.pins,av=excluded.av',pid,about,fav,frame,banner,JSON.stringify(pins),JSON.stringify(X.own),av); return J({ok:true,about}); }
      if(url.pathname==='/ptw/pfbuy'){ const k=String(m.k||''), it=PF_ITEMS[k]; if(!it||it.prem) return J({err:'bad'},400); const X=this.pfGet(pid); if(!X.own.includes(k)) X.own.push(k); this.sql.exec('INSERT INTO pfx(pid,own) VALUES(?,?) ON CONFLICT(pid) DO UPDATE SET own=excluded.own',pid,JSON.stringify(X.own)); return J({ok:true,own:X.own}); }
      if(url.pathname==='/ptw/like'){ const t=tgt(m.u); if(!t||t.pid===pid) return J({err:'bad'},400); const day=Math.floor((Date.now()-5*3600e3)/864e5); const r=this.sql.exec('INSERT OR IGNORE INTO pfl(pid,liker,day) VALUES(?,?,?)',t.pid,pid,day); return J({ok:true,new:!!r.rowsWritten}); }
      if(url.pathname==='/ptw/follow'){ const t=tgt(m.u); if(!t||t.pid===pid) return J({err:'bad'},400); if(m.on===false) this.sql.exec('DELETE FROM fol WHERE pid=? AND tgt=?',pid,t.pid); else { if(this.sql.exec('SELECT COUNT(*) n FROM fol WHERE pid=?',pid).one().n>=100) return J({err:'max',msg:'You can follow up to 100 players'},400); this.sql.exec('INSERT OR IGNORE INTO fol(pid,tgt,ts) VALUES(?,?,?)',pid,t.pid,Date.now()); } return J({ok:true}); }
      if(url.pathname==='/ptw/following'){ const now=Date.now(); return J({list:this.sql.exec('SELECT p.name,p.last,p.game FROM fol f JOIN pl p ON p.pid=f.tgt WHERE f.pid=? ORDER BY p.last DESC LIMIT 100',pid).toArray().map(r=>({name:r.name,on:now-r.last<90000,game:now-r.last<90000?r.game:'',last:r.last}))}); }
      if(url.pathname==='/ptw/pweek'){ const pr=this.premOf(pid); if(!pr) return J({err:'noprem'},400); const wk=ftWeek(Date.now()), had=this.sql.exec('SELECT n FROM pweek WHERE pid=? AND wk=?',pid,wk).toArray()[0]; if(m.check) return J({ready:!had,wk,since:pr.since||0}); if(had) return J({err:'done',msg:'Already collected this week. Come back Monday!'}); const n=pr.t>=2?10000:5000; this.sql.exec('INSERT INTO pweek(pid,wk,n) VALUES(?,?,?)',pid,wk,n); return J({ok:true,n}); } }
    /* daily spin: one free spin a day (US Eastern day) */
    if(url.pathname==='/ptw/spin'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); this.sql.exec('CREATE TABLE IF NOT EXISTS spin(pid TEXT, day INTEGER, n INTEGER, PRIMARY KEY(pid,day))');
      const day=Math.floor((Date.now()-5*3600e3)/864e5), pr=this.premOf(pid); this.sql.exec('CREATE TABLE IF NOT EXISTS spinb(pid TEXT, day INTEGER, n INTEGER, PRIMARY KEY(pid,day))'); const tot=1+(pr?pr.t:0)+((this.sql.exec('SELECT n FROM spinb WHERE pid=? AND day=?',pid,day).toArray()[0]||{n:0}).n), used=this.sql.exec('SELECT COUNT(*) n FROM spin WHERE pid=? AND (day=? OR (day>=? AND day<?))',pid,day,day*10,day*10+10).one().n, had=used>=tot?{n:0}:null;
      if(m.check) return J({done:!!had,left:Math.max(0,tot-used),tot,prizes:SPIN});
      if(had) return J({err:'done',msg:tot>1?`You used all ${tot} spins today. Come back tomorrow!`:'You already spun today. Come back tomorrow!'});
      let x=Math.random()*SPIN.reduce((a,p)=>a+p[1],0), i=0; for(;i<SPIN.length-1;i++){ x-=SPIN[i][1]; if(x<0) break; } this.sql.exec('INSERT INTO spin(pid,day,n) VALUES(?,?,?)',pid,used?day*10+used:day,SPIN[i][0]);
      if(SPIN[i][0]>=2500){ const nm=(this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]||{}).name||'Someone', L=(await this.s.get('sbigL'))||[]; L.unshift({name:nm,n:SPIN[i][0],ts:Date.now()}); await this.s.put('sbigL',L.slice(0,30)); }
      return J({ok:true,i,n:SPIN[i][0],prizes:SPIN,left:tot-used-1}); }
    /* premium request: a player asks the owner for premium (they pay in person); the owner approves or says no in HQ */
    if(url.pathname==='/ptw/preq'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); this.prInit();
      const cur=this.sql.exec('SELECT tier,ts,st FROM preq WHERE pid=?',pid).toArray()[0];
      if(m.check) return J({req:cur&&cur.st==='wait'?{tier:cur.tier,ts:cur.ts,fr:cur.fr||''}:null,last:cur&&cur.st!=='wait'?cur.st:null});
      if(m.cancel){ this.sql.exec("DELETE FROM preq WHERE pid=? AND st='wait'",pid); return J({ok:true}); }
      const tier=+m.tier===2?2:1, pr=this.premOf(pid); if(!m.fr&&pr&&pr.t>=tier) return J({err:'have',msg:'You already have that premium'},400);
      if(cur&&cur.st==='no'&&Date.now()-cur.ts<864e5) return J({err:'wait',msg:'The owner said no. You can ask again tomorrow.'},400);
      const pl=this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]; if(!pl) return J({err:'nouser',msg:'Play a game first so the owner can find you'},400);
      let note=String(m.note||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,120); for(const r of CHAT_BAD){ r.lastIndex=0; note=note.replace(r,w=>'*'.repeat(w.length)); }
      const fr=String(m.fr||'').replace(/[<>]/g,'').trim().slice(0,24); if(fr&&!this.sql.exec('SELECT 1 FROM pl WHERE lower(name)=lower(?)',fr).toArray().length) return J({err:'nofr',msg:'Nobody called '+fr+' has played yet'},400);
      this.sql.exec("INSERT OR REPLACE INTO preq(pid,name,tier,note,ts,st,fr) VALUES(?,?,?,?,?,'wait',?)",pid,pl.name,tier,note,Date.now(),fr||null);
      for(const o of (this.ownerPids||[])) this.queue(o,'clchat',{hdr:'⭐ Premium request',name:pl.name,txt:`wants ${tier>=2?'💎 Diamond (50¢)':'⭐ Star (25¢)'}${fr?' for '+fr:''}${note?' · "'+note+'"':''}`});
      return J({ok:true}); }
    /* premium daily chest: Star 1,000 · Diamond 3,000, +10% for every day in a row you open it (up to double) */
    if(url.pathname==='/ptw/chest'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400); const pr=this.premOf(pid); if(!pr) return J({err:'noprem',msg:'Premium only'},400);
      this.sql.exec('CREATE TABLE IF NOT EXISTS pchest(pid TEXT, day INTEGER, n INTEGER, PRIMARY KEY(pid,day))'); const day=Math.floor((Date.now()-5*3600e3)/864e5);
      if(this.sql.exec('SELECT 1 FROM pchest WHERE pid=? AND day=?',pid,day).toArray().length) return J({err:'done',msg:'You already opened today\'s chest. Come back tomorrow!',check:1});
      let st=0; for(let d=day-1; this.sql.exec('SELECT 1 FROM pchest WHERE pid=? AND day=?',pid,d).toArray().length && st<10; d--) st++;
      if(m.check) return J({ok:true,ready:true,streak:st});
      const lvl=Math.min(10,Math.floor((pr.days||0)/3)), n=Math.round((pr.t>=2?3000:1000)*(1+st*.1)*(1+lvl*.05)); this.sql.exec('INSERT INTO pchest(pid,day,n) VALUES(?,?,?)',pid,day,n); return J({ok:true,n,streak:st+1}); }
    if(url.pathname==='/ptw/board'){ const wk=ftWeek(Date.now()), cfg=await this.ptCfg(); return J({on:cfg.on,prizes:cfg.p,ends:Date.parse(wk+'T00:00:00Z')+7*864e5,top:this.ptTop(wk,10).map(r=>({name:r.name,min:Math.round(r.secs/60)})),last:(await this.s.get('ptWin'))||null}); }
    if(url.pathname==='/play'){ let m={}; try{ m=await req.json(); }catch(e){}
      const pid=cleanPid(m.pid), name=cleanName(m.name); if(pid.length<8) return J({err:'bad'},400);
      if(m.wack){ this.wInit(); this.sql.exec('UPDATE warn SET ack=? WHERE id=? AND pid=? AND ack=0',Date.now(),+m.wack,pid); return J({ok:true}); }   /* tapped "I understand" on a warning */
      if(m.leave){ this.sql.exec('UPDATE pl SET last=MIN(last,?) WHERE pid=?',Date.now()-70000,pid); return J({ok:true}); }   /* tab closed: show offline right away */
      /* coin backup: a player's coins and Coin Bank are kept on their own device, so we note them now and then.
         Lets the owner see (in HQ) what someone had before they report "my coins/bank got reset", and give it back. */
      if(Array.isArray(m.cb)&&m.cb.length===2){ try{ if(!this.cbOk){ this.sql.exec('CREATE TABLE IF NOT EXISTS cbh(pid TEXT, ts INTEGER, c INTEGER, b INTEGER)'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_cbh ON cbh(pid,ts)'); this.cbOk=1; }
        const c=Math.max(0,Math.round(+m.cb[0]||0)), b=Math.max(0,Math.round(+m.cb[1]||0)), lst=this.sql.exec('SELECT ts,c,b FROM cbh WHERE pid=? ORDER BY ts DESC LIMIT 1',pid).toArray()[0], nw=Date.now();
        const big=lst&&(Math.abs(c-lst.c)>Math.max(5000,lst.c*.3)||Math.abs(b-lst.b)>Math.max(5000,lst.b*.3));
        const dT=lst?(c+b)-(lst.c+lst.b):0, huge=lst&&nw-lst.ts<1200000&&Math.abs(dT)>=100000&&!(this.ownerPids&&this.ownerPids.has(pid));
        if(huge) this.bigAlert(pid,cleanName(m.name),`Coins + bank ${dT>0?'went UP':'went DOWN'} by ${Math.abs(dT).toLocaleString()} in ${Math.max(1,Math.round((nw-lst.ts)/60000))} min (now ${c.toLocaleString()} coins, ${b.toLocaleString()} in the bank)`,dT);
        if(!lst||nw-lst.ts>600000||big||huge){ this.sql.exec('INSERT INTO cbh VALUES(?,?,?,?)',pid,nw,c,b); if(Math.random()<.02) this.sql.exec('DELETE FROM cbh WHERE ts<?',nw-14*864e5); } }catch(e){} }
      const now0=Date.now(), iph=(await sha('rr-ip:'+(req.headers.get('cf-connecting-ip')||'?'))).slice(0,24), game=String(m.game||'').replace(/[^a-z0-9-]/g,'').slice(0,24);
      const fp=String(m.fp||'').replace(/[^a-z0-9]/gi,'').slice(0,24), set0=(await this.s.get('settings'))||{};
      try{ this.clBeat(pid,game); this.tpSettle(); await this.lnSettle(); }catch(e){}
      const ex=this.sql.exec('SELECT last,name,beats FROM pl WHERE pid=?',pid).toArray()[0], gap=ex?now0-ex.last:0; let name2=name, forced=null;
      try{ const rb=Math.max(0,Math.min(100000,Math.floor(+m.rb||0))); if(rb>0){ this.sql.exec('CREATE TABLE IF NOT EXISTS preb(pid TEXT PRIMARY KEY, n INTEGER)'); this.sql.exec('INSERT INTO preb(pid,n) VALUES(?,?) ON CONFLICT(pid) DO UPDATE SET n=excluded.n',pid,rb); } }catch(e){}
      try{ if(this.watchL===undefined) this.watchL=(await this.s.get('watchL'))||[]; if(ex&&gap>300000&&this.watchL.includes(String(ex.name||'').toLowerCase())&&!(this.ownerPids&&this.ownerPids.has(pid))) for(const op of this.ownerPids||[]) this.queue(op,'clchat',{hdr:'👀 Watch list',name:ex.name,txt:'just came online'+(game?' ('+game+')':'')}); }catch(e){}
      try{ if(!this.annST||now0-this.annST>20000){ this.annST=now0; const S=await this.s.get('annSched'); if(S&&S.at<=now0){ await this.s.put('ann',{...S.ann,id:now0.toString(36),ts:now0}); await this.s.delete('annSched'); } } }catch(e){}
      /* name lock: once you have a name you keep it, unless an admin approves a change */
      if(ex&&set0.nameLock&&ex.name&&ex.name.toLowerCase()!==name.toLowerCase()&&!/^player\d*$/i.test(ex.name)&&!/^player\d*$/i.test(name)){ this.sql.exec('INSERT OR REPLACE INTO namereq(pid,old,want,ts) VALUES(?,?,?,?)',pid,ex.name,name,now0); name2=ex.name; forced={name:ex.name,why:'locked',was:name}; }
      /* unique names: if someone else already has it, you get a different one */
      else if(this.nameTaken(name,pid,set0)){ name2='Player'+Math.floor(1000+Math.random()*9000); forced={name:name2,why:'taken',was:name}; }
      if(forced) this.queue(pid,'rename',forced);
      /* still called "Player" after a minute of playing: send them back to the name screen */
      else if(ex&&ex.beats>=2&&/^(player|guest|you|anonymous|user|unknown|name|me)\s*\d*$/i.test(name2)){ this.genT=this.genT||{}; if(now0-(this.genT[pid]||0)>90000){ this.genT[pid]=now0; this.queue(pid,'rename',{name:name2,why:'generic'}); } }
      const asn=req.headers.get('x-rr-asn')||'', aso=req.headers.get('x-rr-aso')||'', onVpn=isVpnNet(asn,aso), onPx=(isProxyNet(asn,aso)&&!onVpn)||!OUR_ORIGIN(req.headers.get('origin')||''), dev0=devOf(req.headers.get('user-agent')), aso2=(onPx?'⚠️ ':onVpn?'🛡️ VPN · ':'')+aso, cc0=req.headers.get('x-rr-cc')||'';
      if(ex) this.sql.exec('UPDATE pl SET name=?,last=?,beats=beats+1,game=?,iph=?,fp=?,secs=secs+?,dev=?,aso=?,cc=? WHERE pid=?',name2,now0,game,iph,fp,gap>0&&gap<=90000?gap/1000:0,dev0,aso2,cc0,pid);
      else { this.sql.exec('INSERT INTO pl(pid,name,first,last,beats,game,iph,secs,fp,dev,aso,cc) VALUES(?,?,?,?,1,?,?,0,?,?,?,?)',pid,name2,now0,now0,game,iph,fp,dev0,aso2,cc0); if(set0&&set0.startCoins>0) this.queue(pid,'gift',{what:'coins',n:set0.startCoins,note:set0.startMsg||'Welcome to Arcade Rivals!'}); }
      if(ex&&gap>0&&gap<=90000) this.ptAdd(pid,name2,gap/1000);
      if(m.st!=null&&isFinite(+m.st)&&+m.st>0&&+m.st<1e300&&!(this.ownerPids&&this.ownerPids.has(pid))) this.stAdd(pid,name2,+m.st);
      try{ await this.airdrop(); }catch(e){}
      this.live=this.live||new Map(); this.live.set(pid,now0);
      const set=set0;
      /* a reserved name used by anyone else is swapped for a random one on the spot */ if(reservedFor(name,pid,set.reserved)){ const nn='Player'+Math.floor(1000+Math.random()*9000); this.queue(pid,'rename',{name:nn,why:'reserved',was:name}); this.sql.exec('UPDATE pl SET name=? WHERE pid=?',nn,pid); }
      else if(!ex||ex.name!==name2||ex.beats%60===0) this.sql.exec('INSERT INTO pnames(pid,name,first,last) VALUES(?,?,?,?) ON CONFLICT(pid,name) DO UPDATE SET last=excluded.last',pid,name2,now0,now0);
      /* blocked words in names: renamed on the spot */ const nb=(set.nameBlock||[]).find(w=>w&&name.toLowerCase().includes(w)); if(nb){ const nn='Player'+Math.floor(1000+Math.random()*9000); this.queue(pid,'rename',{name:nn}); this.sql.exec('UPDATE pl SET name=? WHERE pid=?',nn,pid); }
      if(Array.isArray(m.ans)) for(const x of m.ans.slice(0,5)){ const q=String(x&&x.q||'').slice(0,240), a1=String(x&&x.a||'').slice(0,500); if(q) this.sql.exec('INSERT INTO ans(pid,name,q,a,ts) VALUES(?,?,?,?,?)',pid,name2,q,a1,now0); }
      { const h=Math.floor(now0/3600000); this.actSeen=this.actSeen||new Map(); if(this.actSeen.get(pid)!==h){ this.actSeen.set(pid,h); this.sql.exec('INSERT OR IGNORE INTO act(h,pid) VALUES(?,?)',h,pid); if(Math.random()<.01) this.sql.exec('DELETE FROM act WHERE h<?',h-24*14); }
        let on=0; for(const [k,t] of this.live){ if(now0-t<100000) on++; else if(now0-t>300000) this.live.delete(k); } this.peakN=this.peakN??(((await this.s.get('peak'))||{n:0}).n); if(on>this.peakN){ this.peakN=on; await this.s.put('peak',{n:on,ts:now0}); } }
      if(!ex&&set.welcome) this.queue(pid,'msg',{title:'👋 Welcome to Arcade Rivals!',text:set.welcome});
      { const sc=(await this.s.get('sched'))||[]; if(sc.length&&sc.some(x=>x.at<=now0)){ for(const x of sc.filter(x=>x.at<=now0)) this.queue('*','msg',{title:x.title||'📣 Announcement',text:x.text},now0-1); await this.s.put('sched',sc.filter(x=>x.at>now0)); } }
      { this.vis=this.vis||new Map(); let v=this.vis.get(pid); if(!v){ v=this.sql.exec('SELECT id,last,games FROM visit WHERE pid=? ORDER BY id DESC LIMIT 1',pid).toArray()[0]; if(v) this.vis.set(pid,v); } const dv=dev0;
        if(v&&now0-v.last<180000&&now0-v.last<85000&&String(v.games||'').split(',').includes(game)&&!onPx){ /* nothing new: skip the write */ }
        else if(v&&now0-v.last<180000){ const gs=new Set(String(v.games||'').split(',').filter(Boolean)); if(game) gs.add(game); v.games=[...gs].slice(-12).join(',');v.last=now0;this.sql.exec('UPDATE visit SET last=?,name=?,game=?,games=?,proxy=MAX(proxy,?) WHERE id=?',now0,name2,game,v.games,onPx?1:0,v.id); }
        else { this.sql.exec('INSERT INTO visit(pid,name,start,last,game,games,dev,aso,proxy) VALUES(?,?,?,?,?,?,?,?,?)',pid,name2,now0,now0,game,game,dv,aso,onPx?1:0); this.vis.set(pid,{id:this.sql.exec('SELECT last_insert_rowid() id').one().id,last:now0,games:game}); if(Math.random()<.02) this.sql.exec('DELETE FROM visit WHERE id<(SELECT MAX(id)-20000 FROM visit)'); } }
      let ban=this.banFor(pid,iph,name,fp);
      if(!ban&&onPx&&set.proxyBlock!==false&&!this.sql.exec('SELECT 1 FROM pxok WHERE pid=?',pid).toArray().length) ban={reason:'Proxies and unblocker sites are not allowed on Arcade Rivals (a VPN is fine). Turn the proxy off, then reload the page.',until:now0+60000,proxy:true};
      /* invite-only: accounts first seen after the lock was switched on wait for approval */
      if(!ban&&set.newLock&&set.newLockAt){ const f=this.sql.exec('SELECT first FROM pl WHERE pid=?',pid).toArray()[0]; if(f&&f.first>set.newLockAt&&!this.sql.exec('SELECT 1 FROM allow WHERE pid=?',pid).toArray().length) ban={reason:'Arcade Rivals is invite-only right now. Ask an admin to let you in.',until:0,invite:true}; }
      const cmds=this.sql.exec("SELECT id,kind,data FROM cmd WHERE pid=? OR (pid='*' AND ts>?) ORDER BY id",pid,ex?ex.last:now0).toArray().map(c=>({id:c.id,kind:c.kind,data:JSON.parse(c.data||'{}')}));
      if(cmds.some(c=>true)) this.sql.exec('DELETE FROM cmd WHERE pid=?',pid); if(Math.random()<.02) this.sql.exec("DELETE FROM cmd WHERE pid='*' AND ts<?",now0-3600000);
      const extra={ban,cmds}; { const pr=this.premOf(pid); extra.prem=pr||0; } try{ if(!this.vipSet) this.vipSet=new Set(((await this.s.get('xvip'))||[]).map(v=>v.pid)); if(this.vipSet.has(pid)) extra.vip=1; }catch(e){}
      const d=this.day(), k='pt:'+d, map=(this.ptDirty&&this.ptDirty[k])||(this.ptCache&&this.ptCache.k===k?this.ptCache.m:null)||(await this.s.get(k))||{}, now=Date.now(), r=map[pid]||{n:name,s:0,l:0};
      if(r.l&&now-r.l<30000) return J({ok:true,s:Math.round(r.s),...extra});        /* too soon: ignore */
      const inc=r.l&&now-r.l<=90000?Math.min(75,(now-r.l)/1000):0;          /* only count time between live beats */
      r.s+=inc; r.l=now; r.n=name; map[pid]=r; this.ptDirty=this.ptDirty||{}; this.ptDirty[k]=map; this.ptCache={k,m:map};
      if(inc){ this.ptaMap=this.ptaMap||((await this.s.get('pta'))||{}); const a=this.ptaMap[pid]||{n:name,s:0}; a.s+=inc; a.n=name; this.ptaMap[pid]=a; this.ptaDirty=true; }
      if(!this.ptFlush||now-this.ptFlush>60000){ this.ptFlush=now; for(const kk in this.ptDirty) await this.s.put(kk,this.ptDirty[kk]); this.ptDirty={}; if(this.use){ const prev=(await this.s.get('use:'+this.use.d))||{req:0,beat:0,wr:0}; const add=k2=>(prev[k2]||0)+(this.use[k2]||0)-(this.use['_'+k2]||0); const nx={req:add('req'),beat:add('beat'),wr:add('wr')}; for(const k2 of ['req','beat','wr']) this.use['_'+k2]=this.use[k2]; await this.s.put('use:'+this.use.d,nx); } if(this.ptaDirty){ await this.s.put('pta',this.ptaMap); this.ptaDirty=false; } await this.trackDay(d); }
      return J({ok:true,s:Math.round(r.s),...extra}); }
    if(url.pathname==='/namecheck'){ let m={}; try{ m=await req.json(); }catch(e){} const set=(await this.s.get('settings'))||{}; const pid=cleanPid(m.pid), name=cleanName(m.name); if(reservedFor(name,pid,set.reserved)) return J({taken:true,why:'reserved'}); return J({taken:this.nameTaken(name,pid,set)}); }
    if(url.pathname==='/vote'){ let m={}; try{ m=await req.json(); }catch(e){} const pid=cleanPid(m.pid), poll=await this.s.get('poll'); if(!poll||!poll.open||poll.id!==m.id||pid.length<8) return J({err:'closed'},400); const o=Math.round(+m.opt); if(!(o>=0&&o<poll.opts.length)) return J({err:'bad'},400);
      this.sql.exec('INSERT OR REPLACE INTO vote(poll,pid,opt) VALUES(?,?,?)',poll.id,pid,o); return J({ok:true}); }
    /* likes: one per player per game; the count is public */
    if(url.pathname==='/like'){ let m={}; try{ m=await req.json(); }catch(e){}
      const pid=cleanPid(m.pid);
      if(m.op==='many'){ const res={}; for(const g0 of (Array.isArray(m.games)?m.games:[]).slice(0,60)){ const g=String(g0||'').replace(/[^a-z0-9]/g,'').slice(0,16); if(!g) continue; const mp=(await this.s.get('lk:'+g))||{}; res[g]={n:Object.keys(mp).length,me:!!(pid&&mp[pid])}; } return J({ok:true,res}); }
      const game=String(m.game||'').replace(/[^a-z0-9]/g,'').slice(0,16); if(!game) return J({err:'bad'},400);
      const k='lk:'+game, map=(await this.s.get(k))||{};
      if((m.op==='like'||m.op==='unlike')&&pid.length>=8){ if(m.op==='like') map[pid]=1; else delete map[pid]; await this.s.put(k,map); }
      return J({ok:true,n:Object.keys(map).length,me:!!(pid&&map[pid])}); }
    /* star reviews: one per player per game (posting again replaces yours) */
    if(url.pathname==='/review'){ let m={}; try{ m=await req.json(); }catch(e){}
      const pid=cleanPid(m.pid), gid=g=>String(g||'').replace(/[^a-z0-9]/g,'').slice(0,16);
      if(m.op==='sum'){ const res={}; for(const g0 of (Array.isArray(m.games)?m.games:[]).slice(0,60)){ const g=gid(g0); if(!g) continue; const L=(await this.s.get('rv:'+g))||[]; res[g]={n:L.length,avg:L.length?L.reduce((a,r)=>a+r.stars,0)/L.length:0}; } return J({ok:true,res}); }
      const game=gid(m.game); if(!game) return J({err:'bad'},400); const k='rv:'+game; let L=(await this.s.get(k))||[];
      if(m.op==='add'&&pid.length>=8){ const stars=Math.max(1,Math.min(5,Math.round(+m.stars||0))); if(!(+m.stars>=1)) return J({err:'stars'},400);
        L=L.filter(r=>r.pid!==pid); L.unshift({pid,name:cleanName(m.name)||'Player',stars,text:String(m.text||'').replace(/[<>]/g,'').slice(0,300),at:Date.now()}); L=L.slice(0,200); await this.s.put(k,L); }
      if(m.op==='del'&&pid.length>=8){ L=L.filter(r=>r.pid!==pid); await this.s.put(k,L); }
      return J({ok:true,list:L.slice(0,60).map(r=>({name:r.name,stars:r.stars,text:r.text,at:r.at,me:r.pid===pid}))}); }
    if(url.pathname==='/daily'){ let m={}; try{ m=await req.json(); }catch(e){}
      const pid=cleanPid(m.pid), name=cleanName(m.name), d=this.day(); const c=await this.s.get('chal'); const live=c&&c.day===d?c:null;
      if(m.op==='get'){ const b=await this.board(d), i=b.findIndex(x=>x.pid===pid), pd=await this.prevDay(d), yb=pd?await this.board(pd):[];
        const hist=(await this.s.get('chalHist'))||[], last=hist.length?hist[hist.length-1]:null;
        return J({day:d, board:b.slice(0,10).map(x=>({name:x.name,s:x.s})), mine:{s:i>=0?b[i].s:0,rank:i>=0?i+1:null,players:b.length},
          yTop:yb[0]?{name:yb[0].name,s:yb[0].s}:null,
          chal:live?{game:live.game,page:live.page,goal:live.goal,prizes:live.prizes,winner:live.winner?live.winner.name:null,prize:live.pick?live.pick.prize:null,
            claimed:!!(live.claims||[]).find(x=>x.pid===pid),youWon:!!(live.winner&&live.winner.pid===pid),claims:(live.claims||[]).length}:null,
          champs:[...(live&&live.winner?[{name:live.winner.name,game:live.game,day:live.day}]:[]),...hist.filter(h=>h.winner).slice(-8).reverse().map(h=>({name:h.winner,game:h.game,day:h.day}))].slice(0,8),
          lastChal:c&&c.day!==d?{game:c.game,goal:c.goal,winner:c.winner?c.winner.name:null,prize:c.pick?c.pick.prize:null}:(last?{game:last.game,goal:last.goal,winner:last.winner,prize:last.prize}:null)}); }
      if(m.op==='claim'){ if(!live) return J({err:'none'},400); if(live.winner) return J({err:'done'},400); if(pid.length<8) return J({err:'bad'},400);
        live.claims=(live.claims||[]).filter(x=>x.pid!==pid); live.claims.push({pid,name,ts:Date.now()}); live.claims=live.claims.slice(-300); await this.s.put('chal',live); return J({ok:true}); }
      if(m.op==='pick'){ if(!live||!live.winner||live.winner.pid!==pid) return J({err:'forbidden'},403); if(live.pick) return J({ok:true,prize:live.pick.prize});
        const prize=(live.prizes||[])[+m.i]; if(!prize) return J({err:'bad'},400);
        live.pick={prize,ts:Date.now()}; await this.s.put('chal',live);
        await this.addAch(pid,{title:'Daily challenge prize',detail:prize+' (awarded)',game:live.game}); return J({ok:true,prize}); }
      return J({err:'op'},400); }
    if(url.pathname==='/site'){ const st=await this.state(); return new Response(JSON.stringify(st),{headers:{...CORS,'content-type':'application/json','cache-control':'public,max-age=10'}}); }
    if(url.pathname==='/tourney'){ let m={}; try{ m=await req.json(); }catch(e){}
      if(m.op==='join'&&m.id){ const arr=(await this.s.get('tourneys'))||[]; const t=arr.find(x=>x.id===m.id); if(!t) return J({err:'gone'},404);
        const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24), name=String(m.name||'Player').replace(/[<>]/g,'').trim().slice(0,20)||'Player';
        const occ=String(m.occ||'').replace(/[^0-9]/g,'').slice(0,8); t.joins=(t.joins||[]).filter(j=>!(j.pid===pid&&(j.occ||'')===occ)); t.joins.push({name,pid,ts:Date.now(),occ}); t.joins=t.joins.slice(-500);
        await this.s.put('tourneys',arr); return J({ok:true,joined:t.joins.filter(j=>(j.occ||'')===occ).length}); }
      if(m.op==='leave'&&m.id){ const arr=(await this.s.get('tourneys'))||[]; const t=arr.find(x=>x.id===m.id); if(t){ const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24); const occ=String(m.occ||'').replace(/[^0-9]/g,'').slice(0,8); t.joins=(t.joins||[]).filter(j=>!(j.pid===pid&&(j.occ||'')===occ)); await this.s.put('tourneys',arr); } return J({ok:true}); }
      return J({err:'op'},400); }
    if(url.pathname==='/admin'){ let m={}; try{ m=await req.json(); }catch(e){}
      const role=req.headers.get('x-admin-role')||'full', full=role==='full';
      if(m.op==='get') return J({...await this.state(),role});
      /* ---- HQ Plus (Dec 2026): promo codes, gift center, alt finder, bug board, live map, daily report, scheduled changes, presets, VIP, coin restore, rules, lockdown, AI helper ---- */
      if(/^x[A-Z]/.test(m.op||'')){ if(!full) return J({err:'forbidden'},403); const q=(s,...a)=>{ try{ return this.sql.exec(s,...a).toArray(); }catch(e){ return []; } }, n1=(s,...a)=>{ try{ return +(this.sql.exec(s,...a).toArray()[0]||{}).n||0; }catch(e){ return 0; } }, now=Date.now();
        if(m.op==='xPromoList'){ this.promoInit(); return J({rows:q('SELECT * FROM promo ORDER BY ts DESC LIMIT 100')}); }
        if(m.op==='xPromoSave'){ this.promoInit(); const code=String(m.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,16), coins=Math.max(1,Math.min(1e7,Math.round(+m.coins||0))), uses=Math.max(0,Math.min(1e6,Math.round(+m.uses||0))), ends=+m.ends>now?+m.ends:0;
          if(code.length<3) return J({err:'code',msg:'Codes need at least 3 letters or numbers'},400); if(!(+m.coins>0)) return J({err:'coins',msg:'Pick how many coins it gives'},400);
          const ex=q('SELECT used FROM promo WHERE code=?',code)[0]; this.sql.exec('INSERT OR REPLACE INTO promo(code,coins,uses,used,ends,note,ts,off) VALUES(?,?,?,?,?,?,?,0)',code,coins,uses,ex?ex.used:0,ends,String(m.note||'').slice(0,120),now); return J({ok:true,code,isNew:!ex}); }
        if(m.op==='xPromoOff'){ this.promoInit(); this.sql.exec('UPDATE promo SET off=? WHERE code=?',m.off?1:0,String(m.code||'')); return J({ok:true}); }
        if(m.op==='xPromoDel'){ this.promoInit(); this.sql.exec('DELETE FROM promo WHERE code=?',String(m.code||'')); return J({ok:true}); }
        if(m.op==='xPromoWho'){ this.promoInit(); return J({rows:q('SELECT pid,name,ts FROM promor WHERE code=? ORDER BY ts DESC LIMIT 200',String(m.code||''))}); }
        if(m.op==='xGift'){ const n=Math.max(1,Math.min(1e7,Math.round(+m.n||0))), note=String(m.note||'').slice(0,120); if(!(+m.n>0)) return J({err:'n',msg:'Pick how many coins'},400);
          let pids=[]; if(m.to==='all') pids=['*']; else if(m.to==='online') pids=q('SELECT pid FROM pl WHERE last>?',now-150000).map(r=>r.pid); else if(m.to==='clan'){ try{ this.clInit(); }catch(e){} pids=q('SELECT pid FROM clm WHERE cid=?',+m.cid).map(r=>r.pid); } else pids=[cleanPid(m.pid)].filter(x=>x.length>=8);
          if(!pids.length) return J({err:'none',msg:'Nobody to send it to'},400); for(const p of pids) this.queue(p,'gift',{what:'coins',n,note}); return J({ok:true,n:pids[0]==='*'?'everyone':pids.length}); }
        if(m.op==='xAlts'){ const out=[]; for(const [col,why] of [['fp','same device fingerprint'],['iph','same internet connection']]){ for(const g of q(`SELECT ${col} k,COUNT(*) n FROM pl WHERE ${col}!='' AND ${col} IS NOT NULL GROUP BY ${col} HAVING n>1 ORDER BY MAX(last) DESC LIMIT 40`)) out.push({why,n:g.n,players:q(`SELECT pid,name,last,first,dev FROM pl WHERE ${col}=? ORDER BY last DESC LIMIT 12`,g.k)}); } return J({groups:out}); }
        if(m.op==='xBugs'){ const since=now-(+m.days||7)*864e5; return J({rows:q("SELECT msg,page,kind,COUNT(*) hits,COUNT(DISTINCT pid) players,MAX(ts) last,MIN(ts) first FROM glitch WHERE ts>? GROUP BY msg,page ORDER BY players DESC,hits DESC LIMIT 60",since)}); }
        if(m.op==='xGames'){ const since=now-(+m.days||7)*864e5, G={}; for(const r of q('SELECT pid,start,last,games FROM visit WHERE last>?',since)){ const gs=String(r.games||'').split(',').filter(Boolean), dur=Math.max(0,(r.last-r.start)/60000); for(const g of gs){ const x=G[g]=G[g]||{game:g,visits:0,players:new Set(),mins:0,quick:0}; x.visits++; x.players.add(r.pid); x.mins+=dur/gs.length; if(gs.length===1&&dur<1) x.quick++; } }
          return J({rows:Object.values(G).map(x=>({game:x.game,visits:x.visits,players:x.players.size,avgMin:Math.round(x.mins/x.visits*10)/10,quickPct:Math.round(x.quick/x.visits*100)})).sort((a,b)=>b.players-a.players)}); }
        if(m.op==='xMap'){ const rows=q('SELECT pid,name,game,dev,last FROM pl WHERE last>? ORDER BY game,name',now-150000), g={}; for(const r of rows){ const k=r.game||'home'; (g[k]=g[k]||[]).push({pid:r.pid,name:r.name,dev:r.dev||'',last:r.last}); } return J({games:Object.entries(g).map(([game,players])=>({game,players})).sort((a,b)=>b.players.length-a.players.length),total:rows.length}); }
        if(m.op==='xReport'){ const tz=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/Toronto'}), d0=(()=>{ let t=now; const d=tz(now); while(tz(t-3600e3)===d) t-=3600e3; return Math.floor(t/3600e3)*3600e3; })(), day=(a,b)=>({
            newPlayers:n1('SELECT COUNT(*) n FROM pl WHERE first>=? AND first<?',a,b), played:n1('SELECT COUNT(DISTINCT pid) n FROM act WHERE h>=? AND h<?',Math.floor(a/36e5),Math.floor(b/36e5)),
            peakHour:(q('SELECT h,COUNT(*) n FROM act WHERE h>=? AND h<? GROUP BY h ORDER BY n DESC LIMIT 1',Math.floor(a/36e5),Math.floor(b/36e5))[0]||null),
            coinsEarned:n1('SELECT COALESCE(SUM(amt),0) n FROM cearn WHERE ts>=? AND ts<?',a,b), gifts:n1('SELECT COALESCE(SUM(n),0) n FROM cgift WHERE ts>=? AND ts<?',a,b), bigMoves:n1('SELECT COUNT(*) n FROM balert WHERE ts>=? AND ts<?',a,b),
            bugs:n1('SELECT COUNT(*) n FROM glitch WHERE ts>=? AND ts<?',a,b), promos:n1('SELECT COUNT(*) n FROM promor WHERE ts>=? AND ts<?',a,b), warnings:n1('SELECT COUNT(*) n FROM warn WHERE ts>=? AND ts<?',a,b) });
          return J({today:day(d0,now+1),yesterday:day(d0-864e5,d0),dayStart:d0,topGames:q('SELECT game,COUNT(*) n FROM pl WHERE last>? GROUP BY game ORDER BY n DESC LIMIT 8',now-864e5),total:n1('SELECT COUNT(*) n FROM pl')}); }
        if(m.op==='xSched'){ const L=(await this.s.get('xsched'))||[];
          if(m.add){ const a=m.add, at=+a.at; if(!(at>now-60000)) return J({err:'time',msg:'Pick a time in the future'},400); const p=a.patch&&typeof a.patch==='object'?a.patch:null; if(!p) return J({err:'bad'},400); L.push({id:now.toString(36)+Math.random().toString(36).slice(2,5),at,label:String(a.label||'').slice(0,100),patch:p,grp:String(a.grp||'').slice(0,20)}); }
          if(m.del){ const k=String(m.del); for(let i=L.length-1;i>=0;i--) if(L[i].id===k||L[i].grp===k) L.splice(i,1); }
          if(m.add||m.del) await this.s.put('xsched',L.sort((a,b)=>a.at-b.at).slice(0,60)); return J({rows:L,done:((await this.s.get('xschedDone'))||[]).slice(-15).reverse()}); }
        if(m.op==='xPresets'){ const P=(await this.s.get('xpresets'))||{}; if(m.save){ const nm=String(m.save).slice(0,40); if(!nm||!m.patch||typeof m.patch!=='object') return J({err:'bad'},400); P[nm]={patch:m.patch,ts:now}; await this.s.put('xpresets',P); } if(m.del){ delete P[String(m.del)]; await this.s.put('xpresets',P); } return J({presets:P}); }
        if(m.op==='xVip'){ const V=(await this.s.get('xvip'))||[]; if(m.pid){ const pid=cleanPid(m.pid); const i=V.findIndex(v=>v.pid===pid); if(m.on&&i<0){ const r=q('SELECT name FROM pl WHERE pid=?',pid)[0]; V.push({pid,name:r?r.name:String(m.name||'?').slice(0,20),ts:now}); } if(!m.on&&i>=0) V.splice(i,1); await this.s.put('xvip',V.slice(-200)); this.vipSet=null;
            if(m.on&&+m.bonus>0) this.queue(pid,'gift',{what:'coins',n:Math.min(1e6,Math.round(+m.bonus)),note:'⭐ You are now a VIP!'}); }
          return J({vip:V.map(v=>({...v,last:(q('SELECT last FROM pl WHERE pid=?',v.pid)[0]||{}).last||0}))}); }
        if(m.op==='xCoinHist'){ const pid=cleanPid(m.pid); return J({rows:q('SELECT ts,c,b FROM cbh WHERE pid=? ORDER BY ts DESC LIMIT 60',pid)}); }
        if(m.op==='xRestore'){ const pid=cleanPid(m.pid), r=q('SELECT ts,c,b FROM cbh WHERE pid=? AND ts=?',pid,+m.ts)[0]; if(!r) return J({err:'none',msg:'That backup was not found'},404); this.queue(pid,'setcoins',{n:r.c}); return J({ok:true,coins:r.c,bank:r.b}); }
        if(m.op==='xRules'){ this.rulesInit(); const set=(await this.s.get('settings'))||{}, r=set.rules||null; return J({rules:r,agreed:r?n1('SELECT COUNT(*) n FROM rulesok WHERE id=?',r.id):0,players:n1('SELECT COUNT(*) n FROM pl WHERE last>?',now-7*864e5)}); }
        if(m.op==='xLockdown'){ const set=(await this.s.get('settings'))||{}; if('on' in m){ set.lockdown=m.on?{on:true,at:now,msg:String(m.msg||'').slice(0,200)}:null; await this.s.put('settings',set);
            try{ const h=new Headers({'content-type':'application/json','x-admin-role':'full'}); await this.env.CHAT.get(this.env.CHAT.idFromName('SITE')).fetch(new Request('https://do/admin',{method:'POST',headers:h,body:JSON.stringify({op:'lock',on:!!m.on})})); }catch(e){} }
          return J({lockdown:set.lockdown||null}); }
        if(m.op==='xAi'){ const ask=String(m.q||'').slice(0,600); if(!ask) return J({err:'bad'},400); if(!this.env.AI) return J({err:'noai',msg:'The AI is not set up on the game server.'},503);
          const set=(await this.s.get('settings'))||{}, on=q('SELECT name,game FROM pl WHERE last>? LIMIT 60',now-150000), snap={time:new Date(now).toLocaleString('en-CA',{timeZone:'America/Toronto'}),
            players:{total:n1('SELECT COUNT(*) n FROM pl'),onlineNow:on.length,playedToday:n1('SELECT COUNT(*) n FROM pl WHERE last>?',now-864e5),newToday:n1('SELECT COUNT(*) n FROM pl WHERE first>?',now-864e5),newThisWeek:n1('SELECT COUNT(*) n FROM pl WHERE first>?',now-7*864e5)},
            online:on.map(r=>r.name+' ('+(r.game||'home')+')'), topGamesToday:q('SELECT game,COUNT(*) n FROM pl WHERE last>? GROUP BY game ORDER BY n DESC LIMIT 10',now-864e5).map(r=>(r.game||'home')+': '+r.n),
            newest:q('SELECT name,first FROM pl ORDER BY first DESC LIMIT 10').map(r=>r.name), mostTime:q('SELECT name,secs FROM pl ORDER BY secs DESC LIMIT 10').map(r=>r.name+' '+Math.round(r.secs/3600)+'h'),
            bigCoinMoves:q('SELECT name,what,ts FROM balert ORDER BY id DESC LIMIT 8').map(r=>r.name+': '+r.what), giftsBetweenPlayers:q('SELECT fname,tname,n FROM cgift ORDER BY id DESC LIMIT 8').map(r=>r.fname+' gave '+r.tname+' '+r.n),
            bugs:q('SELECT msg,page,COUNT(DISTINCT pid) p FROM glitch WHERE ts>? GROUP BY msg,page ORDER BY p DESC LIMIT 6',now-3*864e5).map(r=>r.page+': '+String(r.msg).slice(0,90)+' ('+r.p+' players)'),
            warningsThisWeek:n1('SELECT COUNT(*) n FROM warn WHERE ts>?',now-7*864e5), siteBans:n1('SELECT COUNT(*) n FROM sban WHERE until=0 OR until>?',now),
            clans:(()=>{ try{ this.clInit(); return q('SELECT name,bank FROM cln ORDER BY bank DESC LIMIT 8').map(r=>r.name+' (bank '+r.bank+')'); }catch(e){ return []; } })(),
            settings:{maintenance:!!set.maint,chatOff:!!set.chatOff,lockdown:!!(set.lockdown&&set.lockdown.on),events:set.events||{},featured:set.featured||'',gamesOff:set.off||[],screenEffect:set.effect||'',inviteOnly:!!set.newLock} };
          const sys='You are the HQ helper for Aiden, the owner of Arcade Rivals, a games website for school kids. Answer his questions about the site using ONLY the live data below. Be short, friendly and clear: a few sentences or a short list. If the data does not say, say you can\'t tell from HQ data. '+
            'You cannot change anything yourself: when an action would help (mute, ban, gift coins, announcement, switch a game off), say which HQ tool to use and what to type. Never invent players or numbers. When asked to draft an announcement or message, write it kid-friendly, under 200 characters.\n\nLIVE DATA:\n'+JSON.stringify(snap).slice(0,9000);
          const hist=(Array.isArray(m.hist)?m.hist:[]).slice(-6).map(h=>({role:h.r==='a'?'assistant':'user',content:String(h.t||'').slice(0,800)}));
          try{ const r=await this.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages:[{role:'system',content:sys},...hist,{role:'user',content:ask}],max_tokens:600}); return J({a:String((r&&(r.response||r.result&&r.result.response))||'').trim()||'(no answer)'}); }catch(e){ return J({err:'ai',msg:'The AI did not answer. Try again in a moment.'},502); }
        }
        return J({err:'bad'},400); }
      if(m.op==='cearn'){ if(!full) return J({err:'role'},403); try{ const day=Date.now()-864e5; const tot=this.sql.exec('SELECT COALESCE(SUM(amt),0) s, COUNT(*) c FROM cearn').toArray()[0], td=this.sql.exec('SELECT COALESCE(SUM(amt),0) s FROM cearn WHERE ts>?',day).toArray()[0];
          let gifts=[]; try{ gifts=this.sql.exec('SELECT ts,fname,tname,n,msg FROM cgift ORDER BY id DESC LIMIT 40').toArray(); }catch(e){}
          return J({total:tot.s,count:tot.c,today:td.s,recent:this.sql.exec('SELECT ts,src,who,amt FROM cearn ORDER BY id DESC LIMIT 40').toArray(),gifts}); }catch(e){ return J({total:0,today:0,recent:[],gifts:[]}); } }
      if(m.op==='mdMode'){ if(m.mode&&/^(auto|open|closed)$/.test(m.mode)){ if(!full) return J({err:'role'},403); this.mdMode=m.mode; await this.s.put('mdMode',m.mode); } return J({ok:true,mode:this.mdMode||(await this.s.get('mdMode'))||'auto'}); }
      if(m.op==='usage'&&role==='full'){ const d=new Date(), t=d.toISOString().slice(0,10), y=new Date(d-864e5).toISOString().slice(0,10), mem=this.use&&this.use.d===t?this.use:null, sv=(await this.s.get('use:'+t))||{req:0,beat:0,wr:0}, live=k=>(sv[k]||0)+(mem?(mem[k]||0)-(mem['_'+k]||0):0);
        let on=0; for(const [,tt] of (this.live||new Map())) if(Date.now()-tt<100000) on++;
        return J({today:{req:live('req'),beat:live('beat'),wr:live('wr')},yesterday:(await this.s.get('use:'+y))||null,online:on,limits:{req:333000,wr:1000000,paid:true},resetIn:Math.round((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+1)-d)/60000)}); }
      /* spectate: owner and moderators can watch any player's screen. The player is told to connect to the watcher and sees "An admin is watching you". */
      if((full||role==='mod')&&m.op==='warnsAll'){ this.wInit(); return J({rows:this.sql.exec('SELECT id,pid,name,text,ts,ack,by FROM warn ORDER BY id DESC LIMIT 40').toArray()}); }
      if((full||role==='mod')&&(m.op==='warn'||m.op==='warns')){ this.wInit(); const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
        if(m.op==='warn'){ const text=String(m.text||'').trim().slice(0,400); if(!text) return J({err:'bad'},400); const nm=(this.sql.exec('SELECT name FROM pl WHERE pid=?',pid).toArray()[0]||{}).name||'';
          this.sql.exec('INSERT INTO warn(pid,name,text,ts,ack,by) VALUES(?,?,?,?,0,?)',pid,nm,text,Date.now(),full?'owner':'mod'); const id=this.sql.exec('SELECT last_insert_rowid() AS i').one().i, n=this.sql.exec('SELECT COUNT(*) c FROM warn WHERE pid=?',pid).one().c;
          this.queue(pid,'warn',{id,text,n}); return J({ok:true,n}); }
        return J({rows:this.sql.exec('SELECT id,text,ts,ack,by FROM warn WHERE pid=? ORDER BY id DESC LIMIT 50',pid).toArray()}); }
      if((full||role==='mod')&&(m.op==='watchList'||m.op==='watchReq'||m.op==='watchStop')){ const now=Date.now();
        if(m.op==='watchList'&&m.pv){ const pid=cleanPid(m.pv); let cb=[]; try{ cb=this.sql.exec('SELECT ts,c,b FROM cbh WHERE pid=? ORDER BY ts DESC LIMIT 60',pid).toArray(); }catch(e){} return J({visits:this.sql.exec('SELECT start,last,game,games,dev FROM visit WHERE pid=? ORDER BY id DESC LIMIT 30',pid).toArray(),cb}); }   /* a player's recent visits (player file) */
        if(m.op==='watchList') return J({now,players:this.sql.exec('SELECT pid,name,game,last,dev,cc FROM pl WHERE last>? ORDER BY last DESC LIMIT 300',now-75000).toArray()});
        const pid=cleanPid(m.pid); if(pid.length<8) return J({err:'bad'},400);
        if(m.op==='watchStop'){ this.queue(pid,'watchstop',{}); return J({ok:true}); }
        const peer=String(m.peer||'').replace(/[^a-z0-9-]/gi,'').slice(0,64); if(!/^arcrivw-/.test(peer)) return J({err:'bad'},400);
        this.queue(pid,'watchme',{peer,exp:now+45*60000}); this.sql.exec('INSERT INTO slog(ts,op,detail) VALUES(?,?,?)',now,'watch',JSON.stringify({pid,role}).slice(0,200)); return J({ok:true}); }
      if(role==='arcade'){ const now=Date.now();
        if(m.op==='arcadePlayers') return J({players:this.sql.exec("SELECT pid,name,game,last,dev FROM pl WHERE game LIKE 'sa-%' AND last>? ORDER BY last DESC LIMIT 200",now-90000).toArray()});
        if(m.op==='pcmd'){ const kind=String(m.kind||''); if(!['msg','confetti','emoji','award','sagift'].includes(kind)) return J({err:'forbidden'},403);
          const pids=(Array.isArray(m.pids)?m.pids:[m.pid]).map(cleanPid).filter(x=>x.length>=8).slice(0,100); const ok=pids.filter(pid=>{ const r=this.sql.exec('SELECT game,last FROM pl WHERE pid=?',pid).toArray()[0]; return r&&/^sa-/.test(r.game||'')&&now-r.last<90000; });
          if(!ok.length) return J({err:'none',msg:'Only players who are in the Sports Arcade right now'});
          const data={}; if(kind==='msg'){ data.text=String(m.text||'').slice(0,300); data.title='🏟️ Message from the Sports Arcade'; if(!data.text) return J({err:'bad'},400); }
          if(kind==='award'){ data.text=String(m.text||'').slice(0,160); if(!data.text) return J({err:'bad'},400); } if(kind==='emoji'){ data.e=[...String(m.e||'🏆')].slice(0,3).join(''); data.secs=12; }
          if(kind==='sagift'){ data.what='puck'; data.n=Math.max(1,Math.min(1e7,Math.round(+m.n||0))); }
          for(const pid of ok) this.queue(pid,kind,data); this.sql.exec('INSERT INTO slog(ts,op,detail) VALUES(?,?,?)',now,'arcade:'+kind,JSON.stringify({n:ok.length,...data}).slice(0,300)); return J({ok:true,n:ok.length}); }
        return J({err:'forbidden'},403); }
      if(!full&&!(role==='news'&&(m.op==='ann'||m.op==='annClear'))) return J({err:'forbidden'},403);
      if(!['players','pinfo','sbans','reserved','namereqs','activity','answers','slog','feedAll','visits','playtime','clAdmin','ptAdmin','balerts','stAdmin','premList','pfAdmin','lotAdmin','histAdmin','qstats','ipoList','daySum','watchGet','annSchedGet','backup','pxList','stats','liveStats','daily','export','polls','list'].includes(m.op)&&!(m.op==='notes'&&typeof m.text!=='string')&&!(m.op==='sched'&&!m.add&&!m.del)){ const d={...m}; delete d.op; if(d.patch&&d.patch.reserved) delete d.patch.reserved; this.sql.exec('INSERT INTO slog(ts,op,detail) VALUES(?,?,?)',Date.now(),String(m.op).slice(0,24),JSON.stringify(d).slice(0,300)); if(Math.random()<.02) this.sql.exec('DELETE FROM slog WHERE id<(SELECT MAX(id)-3000 FROM slog)'); }
      if(m.op==='ann'){ const title=String(m.title||'').slice(0,120), body=String(m.body||'').slice(0,2000); if(!title&&!body) return J({err:'empty'},400);
        const icon=String(m.icon||'').slice(0,6), theme=String(m.theme||'').replace(/[^a-z]/g,'').slice(0,12);
        const btn=String(m.btn||'').slice(0,40), link=String(m.link||'').trim().slice(0,300);
        await this.s.put('ann',{id:Date.now().toString(36),title,body,icon,theme,btn,link:/^https?:\/\//.test(link)?link:'',ts:Date.now()}); return J({ok:true}); }
      if(m.op==='annClear'){ await this.s.delete('ann'); return J({ok:true}); }
      if(m.op==='ov'){ const e=m.entry||{}; const lg=String(e.lg||''), name=String(e.name||'').slice(0,40); if(!lg||!name) return J({err:'bad'},400);
        const ov=(await this.s.get('ov'))||[]; const clean={lg,name,edit:true}; if(e.ovr!=null&&e.ovr!=='') clean.ovr=Math.max(1,Math.min(99,Math.round(+e.ovr))); if(e.tid) clean.tid=String(e.tid).slice(0,12); if(e.pos) clean.pos=String(e.pos).slice(0,4);
        if(e.skills&&typeof e.skills==='object'){ clean.skills={}; for(const k of Object.keys(e.skills).slice(0,16)){ const v=+e.skills[k]; if(v>=1&&v<=99) clean.skills[String(k).slice(0,6)]=Math.round(v); } }
        const i=ov.findIndex(x=>x.lg===lg&&x.name===name); if(i>=0) ov[i]=clean; else ov.push(clean); await this.s.put('ov',ov.slice(-200)); return J({ok:true}); }
      if(m.op==='ovDel'){ const ov=((await this.s.get('ov'))||[]).filter(x=>!(x.lg===m.lg&&x.name===m.name)); await this.s.put('ov',ov); return J({ok:true}); }
      if(m.op==='ovClear'){ await this.s.delete('ov'); return J({ok:true}); }
      if(m.op==='settings'){ const cur=(await this.s.get('settings'))||{}, p=m.patch||{}, next={...cur};
        if('bannerOn' in p) next.bannerOn=!!p.bannerOn;
        if('hours' in p){ const h=p.hours||{}, tm=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v))?String(v):null; next.hours={on:!!h.on,open:tm(h.open)||'07:00',close:tm(h.close)||'21:00',days:(Array.isArray(h.days)?h.days:[0,1,2,3,4,5,6]).map(Number).filter(d=>d>=0&&d<=6).slice(0,7),msg:String(h.msg||'').slice(0,200)}; }
        if('maint' in p) next.maint=!!p.maint; if('maintMsg' in p) next.maintMsg=String(p.maintMsg||'').slice(0,300);
        if('off' in p) next.off=(Array.isArray(p.off)?p.off:[]).map(x=>String(x).replace(/[^a-z0-9-]/g,'').slice(0,24)).filter(Boolean).slice(0,100);
        if('hidden' in p) next.hidden=(Array.isArray(p.hidden)?p.hidden:[]).map(x=>String(x).replace(/[^a-z0-9-]/g,'').slice(0,24)).filter(Boolean).slice(0,100);
        if('events' in p){ const e=p.events||{}; next.events={cash2x:!!e.cash2x,str2x:!!e.str2x,coin2x:!!e.coin2x,mine2x:!!e.mine2x,hype:!!e.hype,card25:!!e.card25}; }
        if('chatOff' in p) next.chatOff=!!p.chatOff;
        if('countdown' in p){ const c=p.countdown; next.countdown=c&&c.title&&+c.at?{title:String(c.title).slice(0,100),at:+c.at,page:String(c.page||'').replace(/[^a-z0-9-]/g,'').slice(0,24)}:null; }
        if('effect' in p) next.effect=['snow','confetti','hearts','leaves','stars',''].includes(p.effect)?p.effect:'';
        if('featured' in p) next.featured=String(p.featured||'').replace(/[^a-z0-9-]/g,'').slice(0,24);
        if('motd' in p) next.motd=String(p.motd||'').slice(0,300);
        if('newLock' in p){ next.newLock=!!p.newLock; if(p.newLock&&!cur.newLock) next.newLockAt=Date.now(); }
        if('nameLock' in p) next.nameLock=!!p.nameLock;
        if('shared' in p) next.shared=(Array.isArray(p.shared)?p.shared:[]).map(x=>String(x).toLowerCase().trim().slice(0,20)).filter(Boolean).slice(0,100);
        if('welcome' in p) next.welcome=String(p.welcome||'').slice(0,400);
        if('pin' in p) next.pin=String(p.pin||'').slice(0,200);
        if('proxyBlock' in p) next.proxyBlock=!!p.proxyBlock;
        if('feedApprove' in p) next.feedApprove=!!p.feedApprove; if('feedOff' in p) next.feedOff=!!p.feedOff; if('movieOff' in p) next.movieOff=!!p.movieOff;
        if('nameBlock' in p) next.nameBlock=(Array.isArray(p.nameBlock)?p.nameBlock:[]).map(x=>String(x).toLowerCase().trim().slice(0,30)).filter(Boolean).slice(0,200);
        if('banner' in p){ const b=p.banner||{}; next.banner={text:String(b.text||'').slice(0,160),theme:String(b.theme||'').replace(/[^a-z]/g,'').slice(0,12)}; next.bannerId=Date.now().toString(36); }
        if('rules' in p){ const r=p.rules; next.rules=r&&String(r.text||'').trim()?{id:(cur.rules&&cur.rules.text===String(r.text).slice(0,1500)&&cur.rules.title===String(r.title||'').slice(0,80))?cur.rules.id:Date.now().toString(36),title:String(r.title||'Site rules').slice(0,80),text:String(r.text).slice(0,1500)}:null; }
        if('streakRew' in p){ const R={}; for(const [k,v] of Object.entries(p.streakRew||{})){ const d=Math.round(+k), c=Math.round(+v); if(d>=1&&d<=365&&c>=0&&c<=1e7) R[d]=c; } next.streakRew=Object.keys(R).length?R:null; }
        if('startCoins' in p) next.startCoins=Math.max(0,Math.min(1e6,Math.round(+p.startCoins||0))); if('startMsg' in p) next.startMsg=String(p.startMsg||'').slice(0,200);
        if('prices' in p){ const P={}; for(const [k,v] of Object.entries(p.prices||{})){ const kk=String(k).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,32), c=Math.round(+v); if(kk&&c>=0&&c<=1e9) P[kk]=c; } next.prices=P; }
        if('lockdown' in p) next.lockdown=p.lockdown&&p.lockdown.on?{on:true,at:Date.now(),msg:String(p.lockdown.msg||'').slice(0,200)}:null;
        await this.s.put('settings',next); return J({ok:true,settings:next}); }
      if(m.op==='tourneyAdd'){ const t=m.t||{}, name=String(t.name||'').slice(0,80); if(!name) return J({err:'bad'},400);
        const row={id:Date.now().toString(36),name,game:String(t.game||'').slice(0,40),page:String(t.page||'').replace(/[^a-z0-9-]/g,'').slice(0,16),time:String(t.time||'').slice(0,40),rep:['daily','weekdays','weekends','weekly'].includes(t.rep)?t.rep:'',desc:String(t.desc||'').slice(0,600),joins:[],ts:Date.now()};
        const arr=(await this.s.get('tourneys'))||[]; arr.push(row); await this.s.put('tourneys',arr.slice(-20)); return J({ok:true,id:row.id}); }
      if(m.op==='tourneyDel'&&m.id){ const arr=((await this.s.get('tourneys'))||[]).filter(x=>x.id!==m.id); await this.s.put('tourneys',arr); return J({ok:true}); }
      if(m.op==='daily'){ const d=this.day(), b=await this.board(d), c=await this.s.get('chal');
        return J({day:d, board:b.slice(0,30), chal:c||null, live:!!(c&&c.day===d), hist:((await this.s.get('chalHist'))||[]).slice(-10).reverse()}); }
      if(m.op==='chalSet'){ const x=m.c||{}, goal=String(x.goal||'').slice(0,200); if(!goal) return J({err:'bad'},400);
        const prizes=(Array.isArray(x.prizes)?x.prizes:[]).map(p=>String(p||'').trim().slice(0,80)).filter(Boolean).slice(0,8); if(!prizes.length) return J({err:'noprize'},400);
        await this.archiveChal();
        await this.s.put('chal',{day:this.day(),game:String(x.game||'').slice(0,40),page:String(x.page||'').replace(/[^a-z0-9-]/g,'').slice(0,16),goal,prizes,claims:[],winner:null,pick:null,ts:Date.now()}); return J({ok:true}); }
      if(m.op==='chalWinner'){ const c=await this.s.get('chal'); if(!c) return J({err:'none'},400); const pid=cleanPid(m.pid); if(!pid) return J({err:'bad'},400);
        const cl=(c.claims||[]).find(x=>x.pid===pid); c.winner={pid,name:cleanName(m.name||(cl&&cl.name))}; c.pick=null; await this.s.put('chal',c);
        await this.addAch(pid,{title:'Won the daily challenge',detail:c.goal,game:c.game}); return J({ok:true}); }
      if(m.op==='chalClear'){ await this.archiveChal(); await this.s.delete('chal'); return J({ok:true}); }
      if(m.op==='players'&&!(await this.s.get('plSeeded'))){ const all=(await this.s.get('pta'))||{}, days=(await this.s.get('ptDays'))||[]; for(const d of days){ const mp=(await this.s.get('pt:'+d))||{}; for(const [p2,v] of Object.entries(mp)) if(!all[p2]) all[p2]={n:v.n,s:v.s,l:v.l}; }
        for(const [p2,v] of Object.entries(all)){ if(String(p2).length<8) continue; this.sql.exec('INSERT OR IGNORE INTO pl(pid,name,first,last,beats,game,iph,secs) VALUES(?,?,?,?,0,?,?,?)',p2,String(v.n||'Player').slice(0,20),v.l||0,v.l||0,'','',+v.s||0); } await this.s.put('plSeeded',1); }
      if(m.op==='players'){ const q=String(m.q||'').trim().toLowerCase(), now=Date.now(), sort={last:'last DESC',first:'first DESC',time:'secs DESC',name:'name COLLATE NOCASE'}[m.sort]||'last DESC', lim=Math.min(500,Math.max(10,+m.limit||200));
        const rows=q?this.sql.exec(`SELECT pid,name,first,last,beats,game,secs,iph,dev,aso FROM pl WHERE lower(name) LIKE ? OR pid=? ORDER BY ${sort} LIMIT ?`,'%'+q+'%',q,lim).toArray():this.sql.exec(`SELECT pid,name,first,last,beats,game,secs,iph,dev,aso FROM pl ORDER BY ${sort} LIMIT ?`,lim).toArray();
        const bans=new Set(this.sql.exec('SELECT k FROM sban WHERE until=0 OR until>?',now).toArray().map(r=>r.k));
        const tot=this.sql.exec('SELECT COUNT(*) AS c FROM pl').toArray()[0].c, online=this.sql.exec('SELECT COUNT(*) AS c FROM pl WHERE last>?',now-50000).toArray()[0].c, today=this.sql.exec('SELECT COUNT(*) AS c FROM pl WHERE last>?',now-86400000).toArray()[0].c, newToday=this.sql.exec('SELECT COUNT(*) AS c FROM pl WHERE first>?',now-86400000).toArray()[0].c;
        return J({total:tot,online,today,newToday,players:rows.map(r=>({pid:r.pid,dev:r.dev||'',name:r.name,first:r.first,last:r.last,beats:r.beats,game:r.game,mins:Math.round(r.secs/60),on:now-r.last<150000,banned:bans.has('p:'+r.pid)||bans.has('i:'+r.iph)||bans.has('n:'+String(r.name).toLowerCase()),same:r.iph?this.sql.exec('SELECT COUNT(*) AS c FROM pl WHERE iph=?',r.iph).toArray()[0].c:1}))}); }
      if(m.op==='pxSet'){ const g=String(m.grp||''), sym=String(m.sym||'').slice(0,24), price=+m.price; if(!['cr','rs','gs'].includes(g)||!/^[A-Za-z0-9-]{1,24}$/.test(sym)) return J({err:'bad'},400);
        const PS=(await this.s.get('pxSet'))||{}; PS[g]=PS[g]||{};
        if(m.reset&&g==='gs'){ const ov=(await this.s.get('gsOv'))||{}; delete ov[sym]; await this.s.put('gsOv',ov); this.gsOv=ov; delete PS[g][sym]; await this.s.put('pxSet',PS); return J({ok:true}); }
        if(!(price>0&&price<1e12)) return J({err:'price',msg:'Pick a price above 0'},400); PS[g][sym]=price; await this.s.put('pxSet',PS); return J({ok:true}); }
      if(m.op==='pcmd'){ const kind=String(m.kind||''); if(!['msg','gift','kick','reload','rename','goto','setcash','givecar','givegun','resetcity','setstr','setcoins','coinfix','freeze','flip','confetti','shake','invert','mirror','rainbow','spin','blur','comic','tiny','disco','upside','airhorn','say','emoji','heal','wanted','ask','award','jumpcash','sagift','sfx','sticker','fireworks','weather','toast','banner','quiz','vibe','bg','spotlight','go321','typewriter','magic8','dice','coinflip','wheel','cheer','party','calm','marquee','burst','rainbowtext','drunk','zoom','jelly','oldtv','tilt','neon','bigcursor','crack','bugs','duck','fart','runaway','gravity','fakeupdate','lottery','balloons','clown','scramble','flashlight','ghost','bounce','sneeze'].includes(kind)) return J({err:'bad'},400); const data={};
        if(kind==='goto'){ data.page=String(m.page||'').replace(/[^a-z0-9-]/g,'').slice(0,24); const q=String(m.q||'').replace(/[^a-zA-Z0-9=&_-]/g,'').slice(0,60); if(q) data.q=q; } if(kind==='setcash') data.n=Math.max(0,Math.min(1e9,Math.round(+m.n||0))); if(kind==='givecar') data.model=String(m.model||'').replace(/[^a-z0-9]/g,'').slice(0,16); if(kind==='givegun') data.gun=String(m.gun||'').replace(/[^a-z]/g,'').slice(0,12); if(kind==='setstr'){ data.n=Math.max(0,Math.min(1e300,Math.round(+m.n||0))); if(m.reb!=null&&m.reb!=='') data.reb=Math.max(0,Math.min(1e6,Math.floor(+m.reb||0))); if(m.gym) data.gym=String(m.gym).replace(/[^a-z0-9]/g,'').slice(0,8); } if(kind==='setcoins') data.n=Math.max(0,Math.min(1e6,Math.round(+m.n||0))); if(['freeze','flip','shake','invert','mirror','rainbow','spin','blur','comic','tiny','disco','upside','emoji','drunk','zoom','jelly','oldtv','tilt','neon','bigcursor','crack','bugs','duck','fart','runaway','gravity','fakeupdate','lottery','balloons','clown','scramble','flashlight','ghost','bounce','sneeze'].includes(kind)) data.secs=Math.max(3,Math.min(120,Math.round(+m.secs||10))); if(kind==='freeze') data.text=String(m.text||'').slice(0,120);
        if(kind==='say'||kind==='ask'||kind==='award'){ data.text=String(m.text||'').slice(0,240); if(!data.text) return J({err:'bad'},400); } if(kind==='emoji') data.e=[...String(m.e||'🎉')].slice(0,3).join(''); if(kind==='wanted') data.n=Math.max(0,Math.min(5,Math.round(+m.n||0))); if(kind==='sagift'){ data.what='puck'; data.n=Math.max(1,Math.min(1e7,Math.round(+m.n||0))); }
        if(['sfx','sticker','fireworks','weather','toast','banner','quiz','vibe','bg','spotlight','go321','typewriter','magic8','dice','coinflip','wheel','cheer','party','calm','marquee','burst','rainbowtext'].includes(kind)){ data.secs=Math.max(2,Math.min(120,Math.round(+m.secs||10))); if(m.text) data.text=String(m.text).slice(0,240); if(m.e) data.e=[...String(m.e)].slice(0,3).join(''); if(m.s) data.s=String(m.s).replace(/[^a-z0-9-]/g,'').slice(0,16); if(Array.isArray(m.opts)) data.opts=m.opts.slice(0,8).map(x=>String(x).slice(0,60)); if(m.n!=null) data.n=Math.max(0,Math.min(1e6,Math.round(+m.n||0))); }
        if(kind==='msg'){ data.text=String(m.text||'').slice(0,500); data.title=String(m.title||'Message from the admin').slice(0,80); if(!data.text) return J({err:'bad'},400); }
        if(kind==='gift'){ data.what=['cash','str','coins'].includes(m.what)?m.what:'cash'; data.n=Math.max(1,Math.min(data.what==='str'?1e300:10000000,Math.round(+m.n||0))); data.note=String(m.note||'').slice(0,120); }
        if(kind==='kick'){ data.text=String(m.text||'You were kicked by an admin.').slice(0,200); }
        if(kind==='rename'){ data.name=cleanName(m.name); }
        const targets=m.pid==='*'?['*']:(Array.isArray(m.pids)?m.pids:[m.pid]).map(cleanPid).filter(x=>x.length>=8).slice(0,500); if(!targets.length) return J({err:'bad'},400);
        for(const t of targets){ this.queue(t,kind,data); if(kind==='rename'&&t!=='*') this.sql.exec('UPDATE pl SET name=? WHERE pid=?',data.name,t); } return J({ok:true,n:targets.length}); }
      if(m.op==='sban'){ const pid=cleanPid(m.pid), r=this.sql.exec('SELECT name,iph,fp FROM pl WHERE pid=?',pid).toArray()[0]; if(!r) return J({err:'none'},404); const until=+m.mins>0?Date.now()+(+m.mins)*60000:0, reason=String(m.reason||'').slice(0,160), now=Date.now();
        const add=(k,kind)=>this.sql.exec('INSERT OR REPLACE INTO sban(k,kind,name,reason,until,ts) VALUES(?,?,?,?,?,?)',k,kind,r.name,reason,until,now); add('p:'+pid,'device'); /* connection (IP) bans are switched off: they caught everyone on the same wifi */ if(m.byName) add('n:'+String(r.name).toLowerCase(),'name'); if(m.fp===true&&r.fp) add('f:'+r.fp,'device fingerprint');
        this.queue(pid,'reload',{}); return J({ok:true}); }
      if(m.op==='sunban'){ if(m.k) this.sql.exec('DELETE FROM sban WHERE k=?',String(m.k)); if(m.pid){ const pid=cleanPid(m.pid), r=this.sql.exec('SELECT name,iph,fp FROM pl WHERE pid=?',pid).toArray()[0]; this.sql.exec('DELETE FROM sban WHERE k=?','p:'+pid); if(r){ this.sql.exec('DELETE FROM sban WHERE k=?','i:'+r.iph); if(r.fp) this.sql.exec('DELETE FROM sban WHERE k=?','f:'+r.fp); this.sql.exec('DELETE FROM sban WHERE k=?','n:'+String(r.name).toLowerCase()); } } return J({ok:true}); }
      if(m.op==='sbans'){ const now=Date.now(); return J({bans:this.sql.exec('SELECT k,kind,name,reason,until,ts FROM sban WHERE until=0 OR until>? ORDER BY ts DESC',now).toArray()}); }
      if(m.op==='reserve'||m.op==='unreserve'||m.op==='reservePid'){ const set=(await this.s.get('settings'))||{}; let list=set.reserved||[];
        if(m.op==='reserve'){ const n=nameKey(m.name); if(n.length<3) return J({err:'short'},400); const holders=new Set(); for(const r of this.sql.exec('SELECT pid,name FROM pl').toArray()) if(nameKey(r.name).startsWith(n)) holders.add(r.pid); for(const r of this.sql.exec('SELECT pid,name FROM pnames').toArray()) if(nameKey(r.name).startsWith(n)) holders.add(r.pid);
          list=list.filter(r=>r.n!==n); list.push({n,label:String(m.name).slice(0,20),pids:[...holders].slice(0,20),ts:Date.now()}); }
        if(m.op==='unreserve') list=list.filter(r=>r.n!==String(m.n));
        if(m.op==='reservePid'){ const r=list.find(x=>x.n===String(m.n)), pid=cleanPid(m.pid); if(r&&pid){ r.pids=(r.pids||[]).filter(x=>x!==pid); if(m.on!==false) r.pids.push(pid); } }
        set.reserved=list; await this.s.put('settings',set); return J({ok:true,reserved:list}); }
      if(m.op==='reserved'){ const set=(await this.s.get('settings'))||{}; const list=(set.reserved||[]).map(r=>({...r,holders:(r.pids||[]).map(p2=>{ const x=this.sql.exec('SELECT pid,name,last,dev,iph FROM pl WHERE pid=?',p2).toArray()[0]; return x?{pid:x.pid,name:x.name,last:x.last,dev:x.dev||'',conn:(x.iph||'').slice(0,6)}:{pid:p2,name:'?',last:0,dev:'',conn:''}; })})); return J({reserved:list}); }
      if(m.op==='activity'){ const h=Math.floor(Date.now()/3600000), rows=this.sql.exec('SELECT h,COUNT(*) n FROM act WHERE h>? GROUP BY h',h-48).toArray(), mp={}; for(const r of rows) mp[r.h]=r.n; const days=this.sql.exec('SELECT h/24 d,COUNT(DISTINCT pid) n FROM act WHERE h>? GROUP BY h/24 ORDER BY d',h-24*14).toArray();
        return J({hours:Array.from({length:48},(_,i)=>({h:(h-47+i)*3600000,n:mp[h-47+i]||0})),days:days.map(d=>({d:d.d*86400000,n:d.n})),peak:(await this.s.get('peak'))||{n:0},online:this.sql.exec('SELECT COUNT(*) n FROM pl WHERE last>?',Date.now()-70000).one().n}); }
      if(m.op==='answers') return J({rows:this.sql.exec('SELECT id,pid,name,q,a,ts FROM ans ORDER BY id DESC LIMIT 200').toArray()});
      if(m.op==='ansClear'){ this.sql.exec('DELETE FROM ans'); return J({ok:true}); }
      if(m.op==='notes'){ if(typeof m.text==='string') await this.s.put('notes',{text:m.text.slice(0,20000),ts:Date.now()}); return J({ok:true,...((await this.s.get('notes'))||{text:''})}); }
      if(m.op==='sched'){ let sc=(await this.s.get('sched'))||[]; if(m.add){ const text=String(m.add.text||'').slice(0,500), at=+m.add.at; if(!text||!(at>Date.now())) return J({err:'bad'},400); sc.push({id:Date.now().toString(36),at,title:String(m.add.title||'').slice(0,80),text}); } if(m.del) sc=sc.filter(x=>x.id!==m.del); sc=sc.sort((a,b)=>a.at-b.at).slice(0,50); await this.s.put('sched',sc); return J({ok:true,list:sc}); }
      if(m.op==='slog') return J({rows:this.sql.exec('SELECT ts,op,detail FROM slog ORDER BY id DESC LIMIT 300').toArray()});
      if(m.op==='peakReset'){ await this.s.delete('peak'); return J({ok:true}); }
      /* moderation inbox: reported clips, comments and web games */
      if(m.op==='reports'){ const q=(sql,...x)=>{ try{ return this.sql.exec(sql,...x).toArray(); }catch(e){ return []; } };
        const posts=q("SELECT p.id,p.pid,p.name,p.kind,p.cap,p.ts,p.st,COUNT(r.pid) n FROM frep r JOIN fpost p ON r.id='p:'||p.id WHERE p.st<>'gone' GROUP BY p.id ORDER BY n DESC LIMIT 100");
        const coms=q("SELECT c.cid,c.id,c.pid,c.name,c.text,c.ts,COUNT(r.pid) n FROM frep r JOIN fcom c ON r.id='c:'||c.cid GROUP BY c.cid ORDER BY n DESC LIMIT 100");
        const net=q('SELECT id,COUNT(*) n,MAX(ts) ts FROM netrep WHERE ts>? GROUP BY id ORDER BY n DESC LIMIT 60',Date.now()-30*864e5);
        return J({posts,coms,net,hide:((await this.s.get('settings'))||{}).feedHide||[]}); }
      /* stats: how many visits played each game in the last 1, 7 and 30 days (from the visit log) */
      if(m.op==='gameStats'){ const now=Date.now(), d1={}, d7={}, d30={}, days=[];
        for(const r of this.sql.exec('SELECT games,last FROM visit WHERE last>?',now-30*864e5)) for(const g of String(r.games||'').split(',')){ if(!g) continue; d30[g]=(d30[g]||0)+1; if(r.last>now-7*864e5) d7[g]=(d7[g]||0)+1; if(r.last>now-864e5) d1[g]=(d1[g]||0)+1; }
        for(let i=13;i>=0;i--){ const a=now-(i+1)*864e5, b2=now-i*864e5; days.push({day:new Date(b2).toLocaleDateString('en-CA',{timeZone:'America/Toronto'}),players:this.sql.exec('SELECT COUNT(DISTINCT pid) c FROM visit WHERE last>? AND start<=?',a,b2).one().c,visits:this.sql.exec('SELECT COUNT(*) c FROM visit WHERE start>? AND start<=?',a,b2).one().c}); }
        const tot=this.sql.exec('SELECT COUNT(*) c FROM pl').one().c, oldest=this.sql.exec('SELECT MIN(start) t FROM visit').one().t;
        return J({d1,d7,d30,days,tot,oldest}); }
      if(m.op==='feedAll'){ const posts=this.sql.exec('SELECT p.id,p.pid,p.name,p.kind,p.mime,p.size,p.cap,p.ts,p.st,(SELECT COUNT(*) FROM frep r WHERE r.id=\'p:\'||p.id) reps,(SELECT COUNT(*) FROM flike l WHERE l.id=\'p:\'||p.id) likes FROM fpost p WHERE p.st<>\'gone\' ORDER BY p.id DESC LIMIT 300').toArray();
        const coms=this.sql.exec('SELECT cid,id,pid,name,text,ts FROM fcom ORDER BY cid DESC LIMIT 200').toArray(), reps=this.sql.exec("SELECT id,COUNT(*) n FROM frep WHERE id NOT LIKE 'p:%' GROUP BY id ORDER BY n DESC LIMIT 100").toArray(), bans=this.sql.exec('SELECT f.pid,(SELECT name FROM pl WHERE pl.pid=f.pid) name FROM fban f').toArray();
        const set=(await this.s.get('settings'))||{}; return J({posts,coms,reps,bans,hide:set.feedHide||[],approve:set.feedApprove!==false,off:!!set.feedOff,movieOff:!!set.movieOff}); }
      if(m.op==='feedSet'){ const st=['ok','hidden','pending'].includes(m.st)?m.st:'hidden'; this.sql.exec('UPDATE fpost SET st=? WHERE id=?',st,+m.id); if(st==='ok') this.sql.exec('DELETE FROM frep WHERE id=?','p:'+(+m.id)); return J({ok:true}); }
      if(m.op==='feedDel'){ const id=+m.id; this.sql.exec('DELETE FROM fblob WHERE post=?',id); this.sql.exec("UPDATE fpost SET st='gone',size=0 WHERE id=?",id); this.sql.exec('DELETE FROM fcom WHERE id=?','p:'+id); this.sql.exec('DELETE FROM flike WHERE id=?','p:'+id); this.sql.exec('DELETE FROM frep WHERE id=?','p:'+id); return J({ok:true}); }
      if(m.op==='feedComDel'){ this.sql.exec('DELETE FROM fcom WHERE cid=?',+m.cid); return J({ok:true}); }
      if(m.op==='feedBan'){ const pid=cleanPid(m.pid); if(m.on){ this.sql.exec('INSERT OR REPLACE INTO fban(pid,ts) VALUES(?,?)',pid,Date.now()); if(m.wipe){ for(const r of this.sql.exec("SELECT id FROM fpost WHERE pid=? AND st<>'gone'",pid).toArray()){ this.sql.exec('DELETE FROM fblob WHERE post=?',r.id); this.sql.exec("UPDATE fpost SET st='gone',size=0 WHERE id=?",r.id); } this.sql.exec('DELETE FROM fcom WHERE pid=?',pid); } } else this.sql.exec('DELETE FROM fban WHERE pid=?',pid); return J({ok:true}); }
      if(m.op==='feedHide'){ const set=(await this.s.get('settings'))||{}, id=String(m.cid||'').slice(0,40); let h=set.feedHide||[]; h=m.on?[...new Set([...h,id])]:h.filter(x=>x!==id); set.feedHide=h.slice(-1000); if(!m.on) this.sql.exec('DELETE FROM frep WHERE id=?',id); await this.s.put('settings',set); return J({ok:true,hide:set.feedHide}); }
      if(m.op&&m.op.startsWith('pk')){ if(role!=='full') return J({err:'owner only'},403); this.pkInit(); const now=Date.now(), P=String(m.pid||'').slice(0,64);
        if(m.op==='pkAdmin'){ const cfg=(await this.s.get('pkcfg'))||{ask:'anyone'}; this.sql.exec("UPDATE pkq SET st='old' WHERE st='wait' AND ts<?",now-900000); return J({cfg,pq:this.sql.exec("SELECT id,ts,fname,tname,type FROM pkq WHERE st='wait' ORDER BY id").toArray(),ok:this.sql.exec('SELECT pid,name,ts FROM pkok ORDER BY name').toArray(),reqs:this.sql.exec("SELECT pid,name,note,ts FROM pkreq WHERE st='wait' ORDER BY ts").toArray(),ask:this.sql.exec('SELECT pid,name FROM pkask ORDER BY name').toArray(),askAcct:this.sql.exec("SELECT nm,disp FROM pkaskacct WHERE nm<>'__seeded' ORDER BY disp").toArray(),log:this.sql.exec('SELECT ts,fname,tname,type FROM pklog ORDER BY id DESC LIMIT 60').toArray(),players:this.sql.exec('SELECT pid,name,last FROM pl WHERE last>? ORDER BY last DESC LIMIT 300',now-14*86400000).toArray()}); }
        if(m.op==='pkCfg'){ const a=['anyone','invited','nobody'].includes(m.ask)?m.ask:'anyone'; await this.s.put('pkcfg',{ask:a}); return J({ok:true}); }
        const who=P&&this.sql.exec('SELECT name FROM pl WHERE pid=?',P).toArray()[0]; const wn=who?who.name:String(m.name||'?').slice(0,40);
        if(m.op==='pkGrant'){ this.sql.exec('INSERT OR REPLACE INTO pkok(pid,name,ts) VALUES(?,?,?)',P,wn,now); this.sql.exec('DELETE FROM pkreq WHERE pid=?',P); this.queue(P,'msg',{title:'😂 You can prank now!',text:'The owner gave you prank power. Go to /pranks to use it. Keep it fun and friendly!'}); return J({ok:true}); }
        if(m.op==='pkQOk'||m.op==='pkQNo'){ const q=this.sql.exec("SELECT * FROM pkq WHERE id=? AND st='wait'",Math.floor(+m.id||0)).toArray()[0]; if(!q) return J({err:'gone',msg:'That prank request is gone or too old.'});
          if(m.op==='pkQNo'){ this.sql.exec("UPDATE pkq SET st='no' WHERE id=?",q.id); this.queue(q.fpid,'msg',{title:'🙅 Prank not allowed',text:`The owner said no to your ${q.type} prank on ${q.tname}.`}); return J({ok:true}); }
          if(this.sql.exec('SELECT 1 FROM pkshield WHERE pid=?',q.tpid).toArray().length){ this.sql.exec("UPDATE pkq SET st='no' WHERE id=?",q.id); return J({err:'shield',msg:q.tname+' turned on their Prank Shield.'}); }
          this.queue(q.tpid,q.type,{secs:10,from:q.fname}); this.sql.exec('INSERT INTO pklog(ts,fpid,fname,tpid,tname,type) VALUES(?,?,?,?,?,?)',now,q.fpid,q.fname,q.tpid,q.tname,q.type); this.sql.exec("UPDATE pkq SET st='ok' WHERE id=?",q.id);
          this.queue(q.fpid,'msg',{title:'😂 Prank approved!',text:`The owner said yes. Your ${q.type} prank is on its way to ${q.tname}.`}); return J({ok:true}); }
        if(m.op==='pkRevoke'){ this.sql.exec('DELETE FROM pkok WHERE pid=?',P); return J({ok:true}); }
        if(m.op==='pkDeny'){ this.sql.exec("UPDATE pkreq SET st='no',ts=? WHERE pid=?",now,P); return J({ok:true}); }
        if(m.op==='pkAskAdd'){ this.sql.exec('INSERT OR REPLACE INTO pkask(pid,name) VALUES(?,?)',P,wn); return J({ok:true}); }
        if(m.op==='pkAskAcctAdd'){ const d=String(m.acct||'').trim().replace(/[^\w .\-]/g,'').slice(0,20); if(d.length<2) return J({err:'name'},400); this.sql.exec('INSERT OR REPLACE INTO pkaskacct(nm,disp) VALUES(?,?)',d.toLowerCase(),d); return J({ok:true}); }
        if(m.op==='pkAskAcctDel'){ this.sql.exec("DELETE FROM pkaskacct WHERE nm=? AND nm<>'__seeded'",String(m.acct||'').toLowerCase()); return J({ok:true}); }
        if(m.op==='pkAskDel'){ this.sql.exec('DELETE FROM pkask WHERE pid=?',P); return J({ok:true}); }
        return J({err:'bad'},400); }
      if(m.op==='stPending'){ try{ this.sql.exec('CREATE TABLE IF NOT EXISTS stg(id TEXT PRIMARY KEY, pid TEXT, name TEXT, title TEXT, kind TEXT, st TEXT, data TEXT, ts INTEGER, plays INTEGER DEFAULT 0, likes INTEGER DEFAULT 0)'); }catch(e){} return J({wait:this.sql.exec("SELECT id,name,title,kind,ts FROM stg WHERE st='wait' ORDER BY ts LIMIT 100").toArray(),live:this.sql.exec("SELECT id,name,title,kind,plays,likes FROM stg WHERE st='ok' ORDER BY ts DESC LIMIT 100").toArray()}); }
      if(m.op==='apPending'){ try{ this.sql.exec('CREATE TABLE IF NOT EXISTS apx(id TEXT PRIMARY KEY, pid TEXT, name TEXT, title TEXT, icon TEXT, descr TEXT, cat TEXT, st TEXT, files TEXT, size INTEGER, ts INTEGER, gets INTEGER DEFAULT 0, likes INTEGER DEFAULT 0)'); }catch(e){} return J({wait:this.sql.exec("SELECT id,name,title,icon,descr,cat,size,ts FROM apx WHERE st='wait' ORDER BY ts LIMIT 100").toArray(),live:this.sql.exec("SELECT id,name,title,icon,gets,likes FROM apx WHERE st='ok' ORDER BY ts DESC LIMIT 100").toArray()}); }
      if(m.op==='apSet'){ const st=m.st==='ok'?'ok':m.st==='no'?'no':''; if(!st) return J({err:'bad'},400); this.sql.exec('UPDATE apx SET st=? WHERE id=?',st,String(m.id||'').slice(0,12)); return J({ok:true}); }
      if(m.op==='cdPending'){ try{ this.sql.exec('CREATE TABLE IF NOT EXISTS cdg(id TEXT PRIMARY KEY, pid TEXT, name TEXT, title TEXT, emoji TEXT, descr TEXT, st TEXT, code TEXT, remix TEXT, ts INTEGER, plays INTEGER DEFAULT 0, likes INTEGER DEFAULT 0)'); }catch(e){} return J({wait:this.sql.exec("SELECT id,name,title,emoji,descr,remix,length(code) size,ts FROM cdg WHERE st='wait' ORDER BY ts LIMIT 100").toArray(),live:this.sql.exec("SELECT id,name,title,emoji,plays,likes FROM cdg WHERE st='ok' ORDER BY ts DESC LIMIT 100").toArray()}); }
      if(m.op==='cdSet'){ const st=m.st==='ok'?'ok':m.st==='no'?'no':''; if(!st) return J({err:'bad'},400); this.sql.exec('UPDATE cdg SET st=? WHERE id=?',st,String(m.id||'').slice(0,12)); return J({ok:true}); }
      if(m.op==='stSet'){ const st=m.st==='ok'?'ok':m.st==='no'?'no':''; if(!st) return J({err:'bad'},400); this.sql.exec('UPDATE stg SET st=? WHERE id=?',st,String(m.id||'').slice(0,16)); return J({ok:true}); }
      if(m.op==='glitches'){ try{ this.sql.exec('CREATE TABLE IF NOT EXISTS glitch(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT, page TEXT, msg TEXT, src TEXT, ua TEXT, pid TEXT, name TEXT)'); }catch(e){} const since=Date.now()-(+m.days||3)*864e5;
        const groups=this.sql.exec("SELECT page,msg,kind,COUNT(*) n,COUNT(DISTINCT pid) people,MAX(ts) last,MAX(src) src,MAX(ua) ua FROM glitch WHERE ts>? AND kind='error' GROUP BY page,msg ORDER BY n DESC LIMIT 100",since).toArray();
        const notes=this.sql.exec("SELECT ts,page,msg,name,ua FROM glitch WHERE ts>? AND kind='user' ORDER BY id DESC LIMIT 100",since).toArray(); return J({groups,notes,now:Date.now()}); }
      if(m.op==='glitchclear'){ try{ this.sql.exec('DELETE FROM glitch'); }catch(e){} return J({ok:true}); }
      /* clans: see every clan (bank, members, log, chat), run contests, choose who wins, and stop players from giving coins */
      if(m.op==='clAdmin'){ this.clInit(); const wk=ftWeek(Date.now()); const pn=p=>(this.sql.exec('SELECT name FROM pl WHERE pid=?',p).toArray()[0]||{}).name||'';
        const clans=this.sql.exec('SELECT * FROM cln ORDER BY bank DESC').toArray().map(c=>({id:c.id,name:c.name,tag:c.tag,emo:c.emo,bank:c.bank,ts:c.ts,leader:pn(c.leader),
          pts:Math.round(this.sql.exec('SELECT COALESCE(SUM(pts),0) p FROM clmp WHERE wk=? AND cid=?',wk,c.id).one().p),
          members:this.sql.exec('SELECT pid,name,ts FROM clm WHERE cid=? ORDER BY ts',c.id).toArray().map(r=>({name:r.name,pid:r.pid,lead:r.pid===c.leader,ts:r.ts,pts:Math.round((this.sql.exec('SELECT pts FROM clmp WHERE wk=? AND pid=?',wk,r.pid).toArray()[0]||{pts:0}).pts)})),
          log:this.sql.exec('SELECT ts,txt FROM cll WHERE cid=? ORDER BY id DESC LIMIT 25',c.id).toArray(),
          chat:this.sql.exec('SELECT ts,name,txt FROM clc WHERE cid=? ORDER BY id DESC LIMIT 60',c.id).toArray().reverse(),
          bh:this.sql.exec('SELECT ts,who,kind,n,after FROM clbh WHERE cid=? ORDER BY id DESC LIMIT 60',c.id).toArray(), lv:clLevel(this.sql.exec('SELECT COALESCE(SUM(pts),0) p FROM clmp WHERE cid=?',c.id).one().p), tro:this.sql.exec('SELECT txt,ts FROM clt WHERE cid=? ORDER BY ts DESC',c.id).toArray(), pin:c.pin||''}));
        for(const x of this.sql.exec("SELECT id FROM clx WHERE st='open' AND ends<?",Date.now()).toArray()) this.sql.exec("UPDATE clx SET st='ended', fin=? WHERE id=?",JSON.stringify(this.clTot()),x.id);
        const contests=this.sql.exec('SELECT * FROM clx ORDER BY id DESC LIMIT 12').toArray().map(x=>({id:x.id,title:x.title,prize:x.prize,start:x.start,ends:x.ends,st:x.st,win:x.win?JSON.parse(x.win):null,board:this.clBoard(x)}));
        return J({clans,contests,noGift:(await this.s.get('noGift'))??NOGIFT0,now:Date.now()}); }
      if(m.op==='clxNew'){ this.clInit(); const title=String(m.title||'').replace(/[<>]/g,'').trim().slice(0,60)||'Clan contest', prize=Math.max(0,Math.min(1e9,Math.floor(+m.prize||0))), days=Math.max(1,Math.min(30,+m.days||7)), now=Date.now();
        this.sql.exec("INSERT INTO clx(title,prize,start,ends,base,fin,st,win,ts) VALUES(?,?,?,?,?,'','open','',?)",title,prize,now,now+days*864e5,JSON.stringify(this.clTot()),now); return J({ok:true}); }
      if(m.op==='clxEnd'){ this.clInit(); this.sql.exec("UPDATE clx SET st='ended', ends=?, fin=? WHERE id=? AND st='open'",Date.now(),JSON.stringify(this.clTot()),Math.floor(+m.id||0)); return J({ok:true}); }
      if(m.op==='clxDel'){ this.clInit(); this.sql.exec('DELETE FROM clx WHERE id=?',Math.floor(+m.id||0)); return J({ok:true}); }
      if(m.op==='clxNo'){ this.clInit(); this.sql.exec("UPDATE clx SET st='nopay', win=? WHERE id=? AND st='ended'",JSON.stringify({none:1}),Math.floor(+m.id||0)); return J({ok:true}); }
      if(m.op==='clxPay'){ this.clInit(); const x=this.sql.exec("SELECT * FROM clx WHERE id=? AND st='ended'",Math.floor(+m.id||0)).toArray()[0]; if(!x) return J({err:'st',msg:'End the contest first (or it was already decided).'});
        const c=this.sql.exec('SELECT * FROM cln WHERE id=?',Math.floor(+m.cid||0)).toArray()[0]; if(!c) return J({err:'nf',msg:'Clan not found'}); const n=Math.max(0,Math.min(1e9,Math.floor(m.n!=null?+m.n:x.prize)));
        this.sql.exec('UPDATE cln SET bank=bank+? WHERE id=?',n,c.id); this.clBH(c.id,'Owner (contest prize)','prize',n); this.clTro(c.id,'cx:'+x.id,`🏆 Won the contest "${x.title}"`); this.sql.exec("UPDATE clx SET st='paid', win=? WHERE id=?",JSON.stringify({cid:c.id,name:c.emo+' '+c.name,n}),x.id);
        this.sql.exec('INSERT INTO cll(cid,ts,txt) VALUES(?,?,?)',c.id,Date.now(),`🏆 Won "${x.title}"! The owner put ${n.toLocaleString()} coins in the clan bank`);
        for(const mb of this.sql.exec('SELECT pid FROM clm WHERE cid=?',c.id).toArray()) this.queue(mb.pid,'note',{title:'🏆 Your clan won!',text:`${c.emo} ${c.name} won "${x.title}"! The owner put ${n.toLocaleString()} coins in your clan bank.`}); return J({ok:true}); }
      if(m.op==='ptAdmin'){ const wk=ftWeek(Date.now()); return J({cfg:await this.ptCfg(),top:this.ptTop(wk,20).map(r=>({name:r.name,min:Math.round(r.secs/60)})),last:(await this.s.get('ptWin'))||null,ends:Date.parse(wk+'T00:00:00Z')+7*864e5}); }
      if(m.op==='daySum'){ const now=Date.now(), d0=Math.floor((now-5*3600e3)/864e5)*864e5+5*3600e3, one=(q,...a)=>{ try{ return this.sql.exec(q,...a).one().n; }catch(e){ return 0; } }, rows=(q,...a)=>{ try{ return this.sql.exec(q,...a).toArray(); }catch(e){ return []; } };
        const drops=((await this.s.get('adL'))||[]).filter(x=>x.ts>=d0), spins=((await this.s.get('sbigL'))||[]).filter(x=>x.ts>=d0);
        return J({since:d0,players:one('SELECT COUNT(*) n FROM pl WHERE last>=?',d0),fresh:one('SELECT COUNT(*) n FROM pl WHERE first>=?',d0),mins:Math.round(one('SELECT COALESCE(SUM(secs),0) n FROM ptw WHERE wk=?',ftWeek(now))/60),
          games:rows("SELECT game,COUNT(*) n FROM pl WHERE last>=? AND game!='' GROUP BY game ORDER BY n DESC LIMIT 6",d0),top:rows("SELECT name,secs FROM ptw WHERE wk=? ORDER BY secs DESC LIMIT 5",ftWeek(now)).map(r=>({name:r.name,min:Math.round(r.secs/60)})),
          prem:one('SELECT COUNT(*) n FROM prpay WHERE ts>=?',d0),cents:one('SELECT COALESCE(SUM(cents),0) n FROM prpay WHERE ts>=?',d0),reqs:one("SELECT COUNT(*) n FROM preq WHERE st='wait'"),names:one('SELECT COUNT(*) n FROM namereq'),
          bugs:one("SELECT COUNT(*) n FROM glitch WHERE ts>=?",d0),drops:drops.length,spins:spins.length,scratch:one('SELECT COALESCE(SUM(n),0) n FROM scr WHERE day=?',Math.floor((now-5*3600e3)/864e5)),scratchWon:one('SELECT COALESCE(SUM(won),0) n FROM scr WHERE day=?',Math.floor((now-5*3600e3)/864e5)),
          saved:one("SELECT COALESCE(SUM(amt),0) n FROM sav WHERE st='on'"),lotTix:one('SELECT COALESCE(SUM(n),0) n FROM lot WHERE wk=?',ftWeek(now))}); }
      if(m.op==='watchGet') return J({list:(await this.s.get('watchL'))||[]});
      if(m.op==='watchSet'){ const L=[...new Set((Array.isArray(m.list)?m.list:[]).map(x=>String(x||'').trim().toLowerCase()).filter(Boolean))].slice(0,50); await this.s.put('watchL',L); this.watchL=L; return J({ok:true,list:L}); }
      if(m.op==='annSchedGet') return J({sched:(await this.s.get('annSched'))||null});
      if(m.op==='annSched'){ if(m.clear){ await this.s.delete('annSched'); return J({ok:true}); } const at=Math.floor(+m.at||0), title=String(m.title||'').slice(0,120), body=String(m.body||'').slice(0,2000); if(at<Date.now()-60000||(!title&&!body)) return J({err:'bad',msg:'Pick a time in the future and write something'},400);
        await this.s.put('annSched',{at,ann:{title,body,icon:String(m.icon||'').slice(0,6),theme:'',btn:'',link:''}}); return J({ok:true}); }
      if(m.op==='backup'){ const out={at:Date.now(),tables:{}}; for(const t of ['pl','prem','prpay','preq','cln','clm','clt','clbh','pfx','fol','lot','sav','preb','comp','warn','namereq']){ try{ out.tables[t]=this.sql.exec('SELECT * FROM '+t+' LIMIT 50000').toArray(); }catch(e){} }
        for(const k of ['settings','lotCfg','lotH','lotCarry','stPrize','ptCfg','adL','sbigL','watchL','ipoPick']){ try{ out[k]=await this.s.get(k); }catch(e){} } return J(out); }
      if(m.op==='qstats'){ const now=Date.now(), d0=now-864e5; this.prInit(); this.clInit(); this.lotInit(); const one=(q,...a)=>{ try{ return this.sql.exec(q,...a).one().n; }catch(e){ return 0; } };
        return J({today:one('SELECT COUNT(*) n FROM pl WHERE last>?',d0),week:one('SELECT COUNT(*) n FROM pl WHERE last>?',now-7*864e5),online:one('SELECT COUNT(*) n FROM pl WHERE last>?',now-90000),newToday:one('SELECT COUNT(*) n FROM pl WHERE first>?',d0),
          prem:one('SELECT COUNT(*) n FROM prem WHERE tier>0 AND (until=0 OR until IS NULL OR until>?)',now),reqs:one("SELECT COUNT(*) n FROM preq WHERE st='wait'"),clans:one('SELECT COUNT(*) n FROM cln'),inClans:one('SELECT COUNT(*) n FROM clm'),lotTix:one('SELECT COALESCE(SUM(n),0) n FROM lot WHERE wk=?',ftWeek(now)),cents:one('SELECT COALESCE(SUM(cents),0) n FROM prpay')}); }
      if(m.op==='stSet'){ const c=await this.stCfg(); if(m.on!=null) c.on=!!m.on; if(Array.isArray(m.p)) c.p=m.p.slice(0,3).map(x=>Math.max(0,Math.min(1e7,Math.floor(+x||0)))); await this.s.put('stPrize',c); return J({ok:true,cfg:c}); }
      if(m.op==='spinGive'){ const w=this.sql.exec('SELECT pid,name FROM pl WHERE lower(name)=lower(?) ORDER BY last DESC LIMIT 1',String(m.name||'')).toArray()[0]; if(!w) return J({err:'nf',msg:'Player not found'}); const n=Math.max(1,Math.min(20,Math.floor(+m.n||1))), day=Math.floor((Date.now()-5*3600e3)/864e5);
        this.sql.exec('CREATE TABLE IF NOT EXISTS spinb(pid TEXT, day INTEGER, n INTEGER, PRIMARY KEY(pid,day))'); this.sql.exec('INSERT INTO spinb(pid,day,n) VALUES(?,?,?) ON CONFLICT(pid,day) DO UPDATE SET n=n+excluded.n',w.pid,day,n); this.queue(w.pid,'note',{title:'🎡 Bonus spins!',text:`The owner gave you ${n} extra spin${n>1?'s':''} for today! Go to the home page to spin.`}); return J({ok:true,name:w.name}); }
      if(m.op==='ipoList'){ const wk=ftWeek(Date.now()), pk=(await this.s.get('ipoPick'))||null; return J({list:GS_LIST.map(g=>({id:g[0],n:g[1],ic:g[2]})),pick:pk&&pk.wk===wk?pk.id:''}); }
      if(m.op==='ipoSet'){ const id=String(m.id||''); if(id&&!GS_LIST.some(g=>g[0]===id)) return J({err:'bad'}); const v=id?{wk:ftWeek(Date.now()),id}:null; await this.s.put('ipoPick',v); this.ipoPick=v; return J({ok:true}); }
      if(m.op==='clTroGive'){ this.clInit(); const cid=Math.floor(+m.cid||0), txt=String(m.txt||'').replace(/[<>]/g,'').trim().slice(0,60); if(!cid||!txt) return J({err:'bad'}); this.clTro(cid,'own'+Date.now(),'🎖️ '+txt); return J({ok:true}); }
      if(m.op==='clBoost'){ this.clInit(); const cid=Math.floor(+m.cid||0), k=String(m.k||''); if(!['mine','gym','war','ci2'].includes(k)) return J({err:'bad'}); const b=this.clBst(cid), now=Date.now(); b[k]=Math.max(now,b[k]||0)+864e5; this.sql.exec('UPDATE cln SET bst=? WHERE id=?',JSON.stringify(b),cid); this.sql.exec('INSERT INTO cll(cid,ts,txt) VALUES(?,?,?)',cid,now,'🎁 The owner gave the clan a free 24-hour boost!'); return J({ok:true}); }
      if(m.op==='lotAdmin'){ this.lotInit(); const wk=ftWeek(Date.now()), c=await this.lotCfg(); return J({cfg:c,wk,carry:await this.lotCarry(),rows:this.sql.exec('SELECT name,n FROM lot WHERE wk=? ORDER BY n DESC',wk).toArray(),hist:(await this.s.get('lotH'))||[]}); }
      if(m.op==='lotSet'){ const c=await this.lotCfg(); if(m.on!=null) c.on=!!m.on; if(m.price) c.price=Math.max(10,Math.min(10000,Math.floor(+m.price))); if(m.seed!=null) c.seed=Math.max(0,Math.min(1e6,Math.floor(+m.seed||0))); if(m.max) c.max=Math.max(1,Math.min(500,Math.floor(+m.max))); await this.s.put('lotCfg',c); return J({ok:true,cfg:c}); }
      if(m.op==='histAdmin'){ return J({drops:(await this.s.get('adL'))||[],spins:(await this.s.get('sbigL'))||[]}); }
      if(m.op==='dropNow'){ this.adH=null; await this.s.put('adH',-1); await this.airdrop(); return J({ok:true,last:(await this.s.get('adLast'))||null}); }
      if(m.op==='pfAdmin'){ this.pfInit(); return J({liked:this.sql.exec('SELECT p.name,COUNT(*) n FROM pfl l JOIN pl p ON p.pid=l.pid GROUP BY l.pid ORDER BY n DESC LIMIT 15').toArray(),followed:this.sql.exec('SELECT p.name,COUNT(*) n FROM fol f JOIN pl p ON p.pid=f.tgt GROUP BY f.tgt ORDER BY n DESC LIMIT 15').toArray(),abouts:this.sql.exec("SELECT p.name,x.about FROM pfx x JOIN pl p ON p.pid=x.pid WHERE x.about!='' ORDER BY p.last DESC LIMIT 40").toArray()}); }
      if(m.op==='pfClear'){ this.pfInit(); const w=this.sql.exec('SELECT pid FROM pl WHERE lower(name)=lower(?) ORDER BY last DESC LIMIT 1',String(m.name||'')).toArray()[0]; if(!w) return J({err:'nf'},404); this.sql.exec("UPDATE pfx SET about='' WHERE pid=?",w.pid); return J({ok:true}); }
      if(m.op==='premList'){ this.prInit(); return J({pays:this.sql.exec('SELECT ts,name,tier,cents FROM prpay ORDER BY id DESC LIMIT 100').toArray(),cents:this.sql.exec('SELECT COALESCE(SUM(cents),0) c FROM prpay').one().c,reqs:this.sql.exec("SELECT pid,name,tier,note,ts,fr FROM preq WHERE st='wait' ORDER BY ts DESC").toArray(),rows:this.sql.exec('SELECT pid,name,tier,until,ts FROM prem WHERE tier>0 ORDER BY ts DESC').toArray()}); }
      if(m.op==='premSet'){ this.prInit(); const nm=String(m.name||'').trim().toLowerCase(), tier=Math.max(0,Math.min(2,Math.floor(+m.tier||0))), days=Math.max(0,Math.min(3650,Math.floor(+m.days||0)));
        const who=m.pid?this.sql.exec('SELECT pid,name FROM pl WHERE pid=?',String(m.pid)).toArray()[0]:this.sql.exec('SELECT pid,name FROM pl WHERE lower(name)=? ORDER BY last DESC LIMIT 1',nm).toArray()[0];
        if(!who) return J({err:'nouser',msg:'Nobody by that name has played'},404);
        if(!tier){ this.sql.exec('DELETE FROM prem WHERE pid=?',who.pid); this.queue(who.pid,'prem',{t:0}); return J({ok:true,name:who.name}); }
        const now=Date.now(); this.sql.exec('INSERT OR REPLACE INTO prem(pid,name,tier,until,ts) VALUES(?,?,?,?,?)',who.pid,who.name,tier,days?now+days*864e5:0,now);
        if(tier>=2){ try{ this.pkInit(); this.sql.exec('INSERT OR REPLACE INTO pkok(pid,name,ts) VALUES(?,?,?)',who.pid,who.name,now); }catch(e){} }
        this.sql.exec("UPDATE preq SET st='yes',ts=? WHERE pid=?",now,m.rq?String(m.rq):who.pid); if(m.paid!==false) this.sql.exec('INSERT INTO prpay(ts,name,tier,cents) VALUES(?,?,?,?)',now,who.name,tier,tier>=2?50:25); this.queue(who.pid,'prem',{t:tier,until:days?now+days*864e5:0,news:1}); return J({ok:true,name:who.name}); }
      if(m.op==='premDeny'){ this.prInit(); const r=this.sql.exec('SELECT pid,name FROM preq WHERE pid=?',String(m.pid||'')).toArray()[0]; if(!r) return J({err:'nf'},404); this.sql.exec("UPDATE preq SET st='no',ts=? WHERE pid=?",Date.now(),r.pid); this.queue(r.pid,'msg',{title:'⭐ Premium request',text:'The owner said no to your premium request this time.'}); return J({ok:true}); }
      if(m.op==='stAdmin'){ const wk=ftWeek(Date.now()); return J({cfg:await this.stCfg(),top:this.stTop(wk,20).map(r=>({name:r.name,st:r.st})),last:(await this.s.get('stWin'))||null}); }
      if(m.op==='stSet'){ const p=(Array.isArray(m.p)?m.p:[]).slice(0,3).map(x=>Math.max(0,Math.min(1e8,Math.floor(+x||0)))); while(p.length<3) p.push(0); await this.s.put('stPrize',{on:!!m.on,p}); return J({ok:true}); }
      if(m.op==='ptSet'){ const p=(Array.isArray(m.p)?m.p:[]).slice(0,3).map(x=>Math.max(0,Math.min(1e8,Math.floor(+x||0)))); while(p.length<3) p.push(0); await this.s.put('ptPrize',{on:!!m.on,p}); return J({ok:true}); }
      if(m.op==='balerts'){ try{ return J({rows:this.sql.exec('SELECT * FROM balert ORDER BY id DESC LIMIT 150').toArray()}); }catch(e){ return J({rows:[]}); } }
      if(m.op==='noGiftSet'){ const L=[...new Set((Array.isArray(m.list)?m.list:[]).map(x=>String(x).trim().toLowerCase().slice(0,24)).filter(Boolean))].slice(0,100); await this.s.put('noGift',L); return J({ok:true,noGift:L}); }
      if(m.op==='playtime'){ const rows=this.sql.exec('SELECT pid,name,secs,last FROM pl WHERE secs>=30 ORDER BY secs DESC LIMIT 3000').toArray(), t=this.sql.exec('SELECT COUNT(*) n, SUM(secs) s FROM pl').one(); return J({rows,total:t.s||0,players:t.n}); }
      if(m.op==='visits'){ const since=+m.since||0, rows=this.sql.exec('SELECT id,pid,name,start,last,game,games,dev,aso,proxy FROM visit WHERE id>? ORDER BY id DESC LIMIT ?',since,Math.min(300,+m.limit||150)).toArray(); return J({rows,now:Date.now()}); }
      if(m.op==='pxList') return J({rows:this.sql.exec("SELECT pid,name,last,aso,cc,dev FROM pl WHERE aso LIKE '⚠️%' ORDER BY last DESC LIMIT 200").toArray(),ok:this.sql.exec('SELECT p.pid,(SELECT name FROM pl WHERE pl.pid=p.pid) name FROM pxok p').toArray()});
      if(m.op==='pxAllow'){ const pid=cleanPid(m.pid); if(m.on) this.sql.exec('INSERT OR REPLACE INTO pxok(pid,ts) VALUES(?,?)',pid,Date.now()); else this.sql.exec('DELETE FROM pxok WHERE pid=?',pid); return J({ok:true}); }
      if(m.op==='namereqs') return J({rows:this.sql.exec('SELECT pid,old,want,ts FROM namereq ORDER BY ts DESC LIMIT 100').toArray()});
      if(m.op==='nameOk'||m.op==='nameNo'){ const pid=cleanPid(m.pid), r=this.sql.exec('SELECT want FROM namereq WHERE pid=?',pid).toArray()[0]; this.sql.exec('DELETE FROM namereq WHERE pid=?',pid);
        if(m.op==='nameOk'&&r){ const set=(await this.s.get('settings'))||{}; if(this.nameTaken(r.want,pid,set)) return J({err:'taken'}); this.sql.exec('UPDATE pl SET name=? WHERE pid=?',r.want,pid); this.queue(pid,'rename',{name:r.want,why:'approved'}); } return J({ok:true}); }
      if(m.op==='pinfo'){ const pid=cleanPid(m.pid), r=this.sql.exec('SELECT iph FROM pl WHERE pid=?',pid).toArray()[0];
        return J({names:this.sql.exec('SELECT name,first,last FROM pnames WHERE pid=? ORDER BY last DESC LIMIT 30',pid).toArray(),note:(this.sql.exec('SELECT text FROM pnote WHERE pid=?',pid).toArray()[0]||{}).text||'',
          same:r&&r.iph?this.sql.exec('SELECT pid,name,last FROM pl WHERE iph=? AND pid<>? ORDER BY last DESC LIMIT 20',r.iph,pid).toArray():[],allowed:!!this.sql.exec('SELECT 1 FROM allow WHERE pid=?',pid).toArray().length}); }
      if(m.op==='pnote'){ const pid=cleanPid(m.pid); this.sql.exec('INSERT OR REPLACE INTO pnote(pid,text,ts) VALUES(?,?,?)',pid,String(m.text||'').slice(0,1000),Date.now()); return J({ok:true}); }
      if(m.op==='allow'){ const pid=cleanPid(m.pid); if(m.on===false) this.sql.exec('DELETE FROM allow WHERE pid=?',pid); else this.sql.exec('INSERT OR REPLACE INTO allow(pid,ts) VALUES(?,?)',pid,Date.now()); return J({ok:true}); }
      if(m.op==='pending'){ const set=(await this.s.get('settings'))||{}; if(!set.newLock) return J({rows:[]}); return J({rows:this.sql.exec('SELECT pid,name,first,last FROM pl WHERE first>? AND pid NOT IN (SELECT pid FROM allow) ORDER BY first DESC LIMIT 100',set.newLockAt||0).toArray()}); }
      if(m.op==='liveStats'){ const now=Date.now(); const byGame=this.sql.exec('SELECT game,COUNT(*) AS n FROM pl WHERE last>? GROUP BY game ORDER BY n DESC',now-150000).toArray(), day=this.sql.exec('SELECT game,COUNT(*) AS n FROM pl WHERE last>? GROUP BY game ORDER BY n DESC LIMIT 15',now-86400000).toArray();
        const days=[]; for(let i=6;i>=0;i--){ const a=now-(i+1)*86400000, b=now-i*86400000; days.push({n:this.sql.exec('SELECT COUNT(*) AS c FROM pl WHERE first>? AND first<=?',a,b).toArray()[0].c,act:this.sql.exec('SELECT COUNT(*) AS c FROM pl WHERE last>? AND last<=?',a,b).toArray()[0].c,day:new Date(b).toLocaleDateString('en-CA',{timeZone:'America/Toronto'})}); }
        const top=this.sql.exec('SELECT name,secs FROM pl ORDER BY secs DESC LIMIT 10').toArray().map(r=>({name:r.name,mins:Math.round(r.secs/60)})); return J({byGame,day,days,top}); }
      if(m.op==='export') return J({rows:this.sql.exec('SELECT pid,name,first,last,beats,game,secs FROM pl ORDER BY last DESC').toArray()});
      if(m.op==='pollNew'){ const q=String(m.q||'').slice(0,160), opts=(Array.isArray(m.opts)?m.opts:[]).map(x=>String(x).trim().slice(0,60)).filter(Boolean).slice(0,6); if(!q||opts.length<2) return J({err:'bad'},400); const old=await this.s.get('poll'); if(old){ const h=(await this.s.get('pollHist'))||[]; h.push({...old,open:false,res:this.pollRes(old)}); await this.s.put('pollHist',h.slice(-10)); }
        await this.s.put('poll',{id:Date.now().toString(36),q,opts,open:true,ts:Date.now()}); return J({ok:true}); }
      if(m.op==='pollClose'){ const p2=await this.s.get('poll'); if(p2){ p2.open=false; await this.s.put('poll',p2); } return J({ok:true}); }
      if(m.op==='polls'){ const p2=await this.s.get('poll'); return J({poll:p2?{...p2,res:this.pollRes(p2)}:null,hist:((await this.s.get('pollHist'))||[]).slice().reverse()}); }
      if(m.op==='pdel'){ const pid=cleanPid(m.pid); this.sql.exec('DELETE FROM pl WHERE pid=?',pid); return J({ok:true}); }
      if(m.op==='player'){ const q=String(m.q||'').trim().toLowerCase(); if(!q) return J({err:'bad'},400);
        const all=(await this.s.get('pta'))||{}, today=(await this.s.get('pt:'+this.day()))||{};
        const pids=Object.keys({...all,...today}).filter(p=>p===q||String((all[p]||today[p]).n||'').toLowerCase()===q||String((all[p]||today[p]).n||'').toLowerCase().includes(q)).slice(0,10);
        const out=[]; for(const p of pids){ const ach=(await this.s.get('ach:'+p))||[]; out.push({pid:p,name:(all[p]||today[p]).n,today:Math.round((today[p]||{}).s||0),total:Math.round((all[p]||{}).s||0),wins:ach.filter(a=>a.title==='Won the daily challenge').length,ach:ach.slice().reverse()}); }
        return J({players:out}); }
      if(m.op==='achAdd'){ const pid=cleanPid(m.pid), title=String(m.title||'').slice(0,60); if(!pid||!title) return J({err:'bad'},400); await this.addAch(pid,{title,detail:String(m.detail||'').slice(0,120),game:String(m.game||'').slice(0,40),byAdmin:true}); return J({ok:true}); }
      if(m.op==='achDel'){ const pid=cleanPid(m.pid), k='ach:'+pid, a=((await this.s.get(k))||[]).filter(x=>x.ts!==+m.ts); await this.s.put(k,a); return J({ok:true}); }
      return J({err:'op'},400); }
    return J({err:'path'},404);
  }
}

/* Parties: a group of up to 8 that hangs out in the lobby or any game, votes on what to play,
   and launches together. One object per party code. Members stay in the party for a few minutes
   while their page changes (e.g. after GO everyone reloads into the new game). */
const partyPage=g=>String(g||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,16);
const topVote=v=>{ const c={}; for(const g of Object.values(v||{})) c[g]=(c[g]||0)+1; const e=Object.entries(c).sort((a,b)=>b[1]-a[1]); return e.length?e[0][0]:null; };
export class Party {
  constructor(ctx){ this.ctx=ctx; this.s=ctx.storage; }
  socks(){ return this.ctx.getWebSockets().filter(ws=>ws.deserializeAttachment()); }
  send(ws,o){ try{ ws.send(JSON.stringify(o)); }catch(e){} }
  all(o){ const s=JSON.stringify(o); for(const ws of this.socks()) try{ ws.send(s); }catch(e){} }
  async st(){ return (await this.s.get('p'))||{leader:null,members:{},votes:{},pick:null,launch:null,chat:[]}; }
  online(){ const on=new Set(); for(const ws of this.socks()) on.add(ws.deserializeAttachment().pid); return on; }
  prune(p){ const on=this.online(), now=Date.now();
    for(const [pid,m] of Object.entries(p.members)) if(!on.has(pid)&&now-(m.seen||0)>180000){ delete p.members[pid]; delete p.votes[pid]; }
    if(!p.leader||!p.members[p.leader]){ const ids=Object.entries(p.members).sort((a,b)=>a[1].joined-b[1].joined).map(x=>x[0]); p.leader=ids.find(id=>on.has(id))||ids[0]||null; } }
  view(p){ const on=this.online(); return {t:'state',leader:p.leader,pick:p.pick,launch:p.launch,votes:p.votes,chat:p.chat.slice(-30),
    members:Object.entries(p.members).map(([pid,m])=>({pid,name:m.name,page:m.page,on:on.has(pid),joined:m.joined})).sort((a,b)=>a.joined-b.joined)}; }
  async push(p){ this.prune(p); if(Object.keys(p.members).length) await this.s.put('p',p); else await this.s.delete('p'); this.all(this.view(p)); }
  async fetch(req){ if(req.headers.get('Upgrade')!=='websocket') return new Response('Expected a WebSocket',{status:426});
    const pair=new WebSocketPair(); const [client,server]=Object.values(pair); this.ctx.acceptWebSocket(server); return new Response(null,{status:101,webSocket:client}); }
  async webSocketMessage(ws,raw){ if(typeof raw!=='string'||raw.length>1500) return; let m; try{ m=JSON.parse(raw); }catch(e){ return; }
    if(m.t==='ping'){ this.send(ws,{t:'pong'}); return; }
    const p=await this.st(), now=Date.now(); let a=ws.deserializeAttachment();
    if(m.t==='hello'){ const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24); if(pid.length<8) return;
      this.prune(p); if(!p.members[pid]&&Object.keys(p.members).length>=8){ this.send(ws,{t:'full'}); try{ ws.close(4000,'full'); }catch(e){} return; }
      a={pid,name:cleanName(m.name),ts:[]}; ws.serializeAttachment(a);
      const mem=p.members[pid]||{joined:now}; mem.name=a.name; mem.page=partyPage(m.page)||'home'; mem.seen=now; p.members[pid]=mem; if(!p.leader) p.leader=pid;
      this.send(ws,{t:'you',pid}); await this.push(p); return; }
    if(!a) return; const me=a.pid;
    if(!p.members[me]){ this.send(ws,{t:'gone'}); ws.serializeAttachment(null); try{ ws.close(1000,'gone'); }catch(e){} return; }
    p.members[me].seen=now; const lead=p.leader===me||!this.online().has(p.leader);   /* if the leader is away, anyone can launch */
    if(m.t==='where'){ p.members[me].page=partyPage(m.page)||'home'; await this.push(p); return; }
    if(m.t==='vote'){ const g=partyPage(m.game); if(g) p.votes[me]=g; else delete p.votes[me]; await this.push(p); return; }
    if(m.t==='go'&&lead){ const g=partyPage(m.game)||p.pick||topVote(p.votes); if(!g) return; p.pick=g; p.launch={game:g,ts:now,by:a.name}; p.votes={}; await this.push(p); this.all({t:'go',game:g,by:a.name}); return; }
    if(m.t==='chat'){ let text=String(m.text||'').replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,160); if(!text) return;
      if(PERSONAL.test(text)){ this.send(ws,{t:'sys',text:"For your safety, don't share personal info."}); return; }
      for(const r of CHAT_BAD){ r.lastIndex=0; text=text.replace(r,w=>'*'.repeat(w.length)); }
      a.ts=(a.ts||[]).filter(x=>now-x<10000); if(a.ts.length>=6){ this.send(ws,{t:'sys',text:'Slow down a moment.'}); return; } a.ts.push(now); ws.serializeAttachment(a);
      p.chat.push({name:a.name,text,ts:now}); p.chat=p.chat.slice(-30); await this.push(p); return; }
    if(m.t==='leave'){ delete p.members[me]; delete p.votes[me]; if(p.leader===me) p.leader=null; ws.serializeAttachment(null); await this.push(p); try{ ws.close(1000,'left'); }catch(e){} return; }
    if((m.t==='kick'||m.t==='promote')&&p.leader===me){ const k=String(m.pid||''); if(!k||k===me||!p.members[k]) return;
      if(m.t==='promote') p.leader=k;
      else { delete p.members[k]; delete p.votes[k]; for(const s of this.socks()) if(s.deserializeAttachment().pid===k){ this.send(s,{t:'kicked'}); s.serializeAttachment(null); try{ s.close(1000,'kicked'); }catch(e){} } }
      await this.push(p); return; } }
  async webSocketClose(ws){ const a=ws.deserializeAttachment(); try{ ws.serializeAttachment(null); ws.close(); }catch(e){}
    if(a){ const p=await this.st(); if(p.members[a.pid]) p.members[a.pid].seen=Date.now(); await this.push(p); } }
  async webSocketError(ws){ return this.webSocketClose(ws); }
}

/* ---------- player accounts: your progress on every device, plus crews ----------
   One object for the whole site. A device logs in once with name + PIN and keeps a token, so it never asks again. */
const BOT_ACCTS=new Set(['testing online']);   /* test bots: always shown online (the site shows a pebble when you video call it) */
const OWNER_ACCTS=new Set(['aiden']);   /* accounts that are the site owner on every device they log in on */
export class Acct {
  /* HQ lockdown button: trades and gifts stop while it is on (read from the site settings, checked at most every 15 s) */
  async lockedDown(){ const now=Date.now(); if(this.ldAt&&now-this.ldAt<15000) return this.ld; this.ldAt=now; try{ const r=await this.env.SITE.get(this.env.SITE.idFromName('SITE')).fetch(new Request('https://do/site')); const d=await r.json(); this.ld=!!(d&&d.settings&&d.settings.lockdown&&d.settings.lockdown.on); }catch(e){ this.ld=false; } return this.ld; }
  constructor(state,env){ this.state=state; this.env=env; this.s=state.storage; this.sql=state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS acct(nm TEXT PRIMARY KEY, disp TEXT, salt TEXT, ph TEXT, data TEXT, ver INTEGER, ts INTEGER, crew TEXT, life INTEGER, str INTEGER, fails INTEGER, lockt INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS tok(th TEXT PRIMARY KEY, nm TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS crew(tag TEXT PRIMARY KEY, name TEXT, owner TEXT, code TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS trade(id INTEGER PRIMARY KEY AUTOINCREMENT, frm TEXT, too TEXT, give TEXT, want TEXT, msg TEXT, st TEXT, claimed INTEGER, ts INTEGER)');
    for(const col of ['pub TEXT','seen INTEGER','pg TEXT']){ try{ this.sql.exec('ALTER TABLE acct ADD COLUMN '+col); }catch(e){} }
    this.sql.exec('CREATE TABLE IF NOT EXISTS fr(a TEXT, b TEXT, st TEXT, ts INTEGER, PRIMARY KEY(a,b))'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_fr_b ON fr(b)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS gift(id INTEGER PRIMARY KEY AUTOINCREMENT, frm TEXT, too TEXT, what TEXT, msg TEXT, st TEXT, ts INTEGER)'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_gift_too ON gift(too,st)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS mt(id INTEGER PRIMARY KEY AUTOINCREMENT, game TEXT, b TEXT, bn TEXT, mode TEXT, host TEXT, fee INTEGER, ends INTEGER, claimed INTEGER DEFAULT 0, ts INTEGER)'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_mt ON mt(game,ends)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS mtp(id INTEGER, nm TEXT, score REAL, txt TEXT, rf INTEGER DEFAULT 0, PRIMARY KEY(id,nm))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS vg(pid TEXT PRIMARY KEY, nm TEXT, disp TEXT, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS cwpts(wk INTEGER, nm TEXT, crew TEXT, pts INTEGER, PRIMARY KEY(wk,nm))'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_cw ON cwpts(wk,crew)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS ix_trade_too ON trade(too,st)'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_trade_frm ON trade(frm,claimed)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS ix_acct_crew ON acct(crew)'); this.sql.exec('CREATE INDEX IF NOT EXISTS ix_tok_nm ON tok(nm)'); }
  async who(token){ if(!token) return null; const th=await sha('rr-acct:'+String(token).slice(0,80)); const r=this.sql.exec('SELECT nm FROM tok WHERE th=?',th).toArray()[0]; return r?r.nm:null; }
  async newTok(nm){ const raw=crypto.getRandomValues(new Uint8Array(32)), token=[...raw].map(v=>v.toString(16).padStart(2,'0')).join(''); this.sql.exec('INSERT INTO tok(th,nm,ts) VALUES(?,?,?)',await sha('rr-acct:'+token),nm,Date.now()); return token; }
  crewOf(tag){ if(!tag) return null; const c=this.sql.exec('SELECT tag,name,owner,code FROM crew WHERE tag=?',tag).toArray()[0]; if(!c) return null;
    const mem=this.sql.exec('SELECT disp,life,str FROM acct WHERE crew=? ORDER BY life DESC LIMIT 50',tag).toArray(); return {...c,members:mem,total:mem.reduce((a,m)=>a+(m.life||0),0)}; }
  async fetch(req){
    if(req.method==='OPTIONS') return new Response(null,{headers:CORS});
    /* owner-only look at a few accounts' coin history, for checking bug reports (only reachable from inside the worker) */
    if(new URL(req.url).host==='do'&&new URL(req.url).pathname==='/ownacct'){ const names=new URL(req.url).searchParams.get('n')||'', out=[];
      for(const nm of names.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).slice(0,8)) for(const r of this.sql.exec("SELECT nm,disp,data,ver,ts FROM acct WHERE nm LIKE ? LIMIT 3",'%'+nm+'%')){ let d={}; try{ d=JSON.parse(r.data||'{}'); }catch(e){} let log=[]; try{ log=JSON.parse(d.rrCoinLog||'[]'); }catch(e){}
        out.push({nm:r.disp||r.nm,ts:r.ts,ver:r.ver,coins:d.rrCoins,bank:d.rrCoinBank,econ:d.rrEcon,log:log.slice(-60)}); }
      return J({acct:out}); }
    let m={}; try{ m=JSON.parse(await req.text()); }catch(e){ return J({err:'bad'},400); }
    const now=Date.now(), clean=s=>String(s||'').trim().replace(/[^\w .\-]/g,'').slice(0,20), key=s=>clean(s).toLowerCase(), pinOk=p=>/^\d{4,8}$/.test(String(p||''));
    if(new URL(req.url).pathname==='/admin'){ if(req.headers.get('x-admin-role')!=='full') return J({err:'forbidden'},403);
      if(m.op==='econ'){ const num=v=>{ const x=parseFloat(String(v==null?'':v).replace(/[^\d.\-]/g,'')); return isFinite(x)?Math.floor(x):0; };
        const rows=this.sql.exec("SELECT nm,disp,ts,CASE WHEN json_valid(data) THEN json_extract(data,'$.rrCoins') END c,CASE WHEN json_valid(data) THEN json_extract(data,'$.rrCoinBank') END b,length(data) sz FROM acct").toArray().filter(r=>!OWNER_ACCTS.has(r.nm)).map(r=>({name:r.disp,coins:num(r.c),bank:(()=>{ try{ return num(JSON.parse(r.b||'{}').a); }catch(e){ return 0; } })(),ts:r.ts,sz:r.sz}));
        const tot=rows.reduce((a,r)=>a+r.coins+r.bank,0), sorted=rows.map(r=>r.coins+r.bank).sort((a,b)=>a-b), med=sorted.length?sorted[sorted.length>>1]:0, wk=Date.now()-7*864e5;
        const buckets=[[0,1000],[1000,10000],[10000,50000],[50000,250000],[250000,1e6],[1e6,Infinity]].map(([lo,hi])=>({lo,hi:hi===Infinity?null:hi,n:sorted.filter(v=>v>=lo&&v<hi).length}));
        const top=rows.slice().sort((a,b)=>(b.coins+b.bank)-(a.coins+a.bank)).slice(0,25);
        return J({accounts:rows.length,active7:rows.filter(r=>r.ts>wk).length,total:tot,median:med,avg:rows.length?Math.round(tot/rows.length):0,buckets,top}); }
      return J({err:'op'},400); }
    /* owner devices (marked full admin on the server when you sign into the admin page) sign straight into the owner account — no PIN */
    if(m.op==='ownerAuto'){ const pid=String(m.pid||'').replace(/[^a-z0-9]/gi,'').slice(0,24); if(pid.length<8) return J({err:'no'},403);
      let lvl=null; try{ const r=await this.env.CHAT.get(this.env.CHAT.idFromName('SITE')).fetch('https://do/authpid',{method:'POST',body:JSON.stringify({pid})}); lvl=(await r.json()).lvl; }catch(e){}
      if(lvl!=='full') return J({err:'no'},403); const onm=[...OWNER_ACCTS][0], r=this.sql.exec('SELECT disp,data,ver,crew FROM acct WHERE nm=?',onm).toArray()[0]; if(!r) return J({err:'nouser'},404);
      return J({ok:true,name:r.disp,token:await this.newTok(onm),data:r.data,ver:r.ver,crew:r.crew,owner:true}); }
    if(m.op==='check'){ const nm=key(m.name); return J({taken:!!this.sql.exec('SELECT 1 FROM acct WHERE nm=?',nm).toArray()[0]}); }
    if(m.op==='create'){ const disp=clean(m.name), nm=disp.toLowerCase(); if(nm.length<2) return J({err:'name'},400); if(!pinOk(m.pin)) return J({err:'pin'},400);
      if(this.sql.exec('SELECT 1 FROM acct WHERE nm=?',nm).toArray()[0]) return J({err:'taken'},409);
      const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(v=>v.toString(16).padStart(2,'0')).join(''), ph=await pbkdf(String(m.pin),salt), data=String(m.data||'{}').slice(0,600000);
      this.sql.exec('INSERT INTO acct(nm,disp,salt,ph,data,ver,ts,crew,life,str,fails,lockt) VALUES(?,?,?,?,?,1,?,NULL,?,?,0,0)',nm,disp,salt,ph,data,now,+m.life||0,+m.str||0);
      return J({ok:true,name:disp,token:await this.newTok(nm),ver:1}); }
    if(m.op==='login'){ const nm=key(m.name), r=this.sql.exec('SELECT * FROM acct WHERE nm=?',nm).toArray()[0]; if(!r) return J({err:'nouser'},404);
      if(r.lockt>now) return J({err:'locked',mins:Math.ceil((r.lockt-now)/60000)},429);
      if(!pinOk(m.pin)||(await pbkdf(String(m.pin),r.salt))!==r.ph){ const f=(r.fails||0)+1; this.sql.exec('UPDATE acct SET fails=?, lockt=? WHERE nm=?',f>=5?0:f,f>=5?now+10*60000:0,nm); return J({err:'pin',left:Math.max(0,5-f)},403); }
      this.sql.exec('UPDATE acct SET fails=0 WHERE nm=?',nm); return J({ok:true,name:r.disp,token:await this.newTok(nm),data:r.data,ver:r.ver,crew:r.crew,owner:OWNER_ACCTS.has(nm)}); }
    /* crew wars: points this week per crew (public, so the Hub can show the champions) */
    if(m.op==='crewWar'){ const wk=Math.floor((now/864e5+3)/7), q=w=>this.sql.exec('SELECT p.crew AS tag, c.name AS name, SUM(p.pts) AS pts, COUNT(*) AS n FROM cwpts p LEFT JOIN crew c ON c.tag=p.crew WHERE p.wk=? GROUP BY p.crew ORDER BY pts DESC LIMIT 20',w).toArray();
      let mine=0; if(m.token){ const me=await this.who(m.token); if(me){ const r=this.sql.exec('SELECT pts FROM cwpts WHERE wk=? AND nm=?',wk,me).toArray()[0]; mine=r?r.pts:0; } }
      const last=q(wk-1)[0]||null; return J({ok:true,wk,rows:q(wk),last,mine,ends:((wk+1)*7-3)*864e5,now}); }
    const nm=await this.who(m.token); if(!nm) return J({err:'auth'},401);
    if(m.op==='whoami') return J({ok:true,nm});
    if(m.op==='pull'){ const r=this.sql.exec('SELECT disp,data,ver,crew FROM acct WHERE nm=?',nm).toArray()[0]; if(!r) return J({err:'auth'},401); const ow=OWNER_ACCTS.has(nm); return J(m.since!=null&&+m.since>=r.ver?{ok:true,ver:r.ver,same:true,crew:r.crew,name:r.disp,owner:ow}:{ok:true,ver:r.ver,data:r.data,crew:r.crew,name:r.disp,owner:ow}); }
    if(m.op==='push'){ const data=String(m.data||''); if(data.length>600000) return J({err:'big'},413); const r=this.sql.exec('SELECT ver FROM acct WHERE nm=?',nm).toArray()[0]; const ver=(r?r.ver:0)+1;
      this.sql.exec('UPDATE acct SET data=?, ver=?, ts=?, life=?, str=?, pub=?, seen=?, pg=? WHERE nm=?',data,ver,now,Math.max(0,+m.life||0),Math.max(0,+m.str||0),String(m.pub||'').slice(0,6000),now,String(m.pg||'').replace(/[^a-z0-9-]/g,'').slice(0,24),nm);
      { const wk=Math.floor((now/864e5+3)/7); if(+m.cwk===wk&&+m.cw>0){ const c=this.sql.exec('SELECT crew FROM acct WHERE nm=?',nm).toArray()[0]; if(c&&c.crew) this.sql.exec('INSERT OR REPLACE INTO cwpts(wk,nm,crew,pts) VALUES(?,?,?,?)',wk,nm,c.crew,Math.max(0,Math.min(500000,Math.floor(+m.cw)))); } }
      return J({ok:true,ver}); }
    if(m.op==='ping'){ this.sql.exec('UPDATE acct SET seen=?, pg=? WHERE nm=?',now,String(m.pg||'').replace(/[^a-z0-9-]/g,'').slice(0,24),nm); return J({ok:true}); }
    if(m.op==='logout'){ this.sql.exec('DELETE FROM tok WHERE th=?',await sha('rr-acct:'+String(m.token||'').slice(0,80))); return J({ok:true}); }
    if(m.op==='setpin'){ if(!pinOk(m.pin)) return J({err:'pin'},400); const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(v=>v.toString(16).padStart(2,'0')).join(''); this.sql.exec('UPDATE acct SET salt=?, ph=? WHERE nm=?',salt,await pbkdf(String(m.pin),salt),nm); return J({ok:true}); }
    /* crews */
    const me=this.sql.exec('SELECT disp,crew FROM acct WHERE nm=?',nm).toArray()[0];
    if(m.op==='crewCreate'){ if(me.crew) return J({err:'increw'},409); const tag=String(m.tag||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6), name=clean(m.name); if(tag.length<2||name.length<2) return J({err:'bad'},400);
      if(this.sql.exec('SELECT 1 FROM crew WHERE tag=?',tag).toArray()[0]) return J({err:'taken'},409); const code=[...crypto.getRandomValues(new Uint8Array(6))].map(v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('');
      this.sql.exec('INSERT INTO crew(tag,name,owner,code,ts) VALUES(?,?,?,?,?)',tag,name,nm,code,now); this.sql.exec('UPDATE acct SET crew=? WHERE nm=?',tag,nm); return J({ok:true,crew:this.crewOf(tag)}); }
    if(m.op==='crewJoin'){ if(me.crew) return J({err:'increw'},409); const c=this.sql.exec('SELECT tag FROM crew WHERE code=?',String(m.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'')).toArray()[0]; if(!c) return J({err:'nocrew'},404);
      const n=this.sql.exec('SELECT COUNT(*) AS c FROM acct WHERE crew=?',c.tag).toArray()[0].c; if(n>=30) return J({err:'full'},409); this.sql.exec('UPDATE acct SET crew=? WHERE nm=?',c.tag,nm); return J({ok:true,crew:this.crewOf(c.tag)}); }
    if(m.op==='crewLeave'){ const tag=me.crew; if(!tag) return J({ok:true}); this.sql.exec('UPDATE acct SET crew=NULL WHERE nm=?',nm); const c=this.sql.exec('SELECT owner FROM crew WHERE tag=?',tag).toArray()[0];
      const left=this.sql.exec('SELECT nm FROM acct WHERE crew=? ORDER BY life DESC LIMIT 1',tag).toArray()[0]; if(!left) this.sql.exec('DELETE FROM crew WHERE tag=?',tag); else if(c&&c.owner===nm) this.sql.exec('UPDATE crew SET owner=? WHERE tag=?',left.nm,tag); return J({ok:true}); }
    if(m.op==='crewInfo'){ const c=this.crewOf(me.crew); if(!c) return J({ok:true,crew:null}); if(c.owner!==nm) delete c.code; c.mine=true; return J({ok:true,crew:c}); }
    /* trading: the sender's items are held by their device until the trade is answered */
    const pack=o=>{ const it=(Array.isArray(o&&o.items)?o.items:[]).map(x=>String(x).replace(/[^\w]/g,'').slice(0,24)).filter(Boolean).slice(0,10); return JSON.stringify({items:[...new Set(it)],coins:Math.max(0,Math.min(1e7,Math.floor(+(o&&o.coins)||0)))}); };
    if(m.op==='tradeSend'){ { if(await this.lockedDown()) return J({err:'lockdown',msg:'Trading is paused by the admin for a little while.'},423); } const to=key(m.to); if(!to||to===nm) return J({err:'who'},400); const t=this.sql.exec('SELECT disp FROM acct WHERE nm=?',to).toArray()[0]; if(!t) return J({err:'nouser'},404);
      const open=this.sql.exec("SELECT COUNT(*) AS c FROM trade WHERE frm=? AND st='open'",nm).toArray()[0].c; if(open>=10) return J({err:'many'},429);
      this.sql.exec("INSERT INTO trade(frm,too,give,want,msg,st,claimed,ts) VALUES(?,?,?,?,?,'open',0,?)",nm,to,pack(m.give),pack(m.want),String(m.msg||'').replace(/[<>]/g,'').slice(0,80),now); return J({ok:true,to:t.disp}); }
    if(m.op==='tradeList'){ this.sql.exec('UPDATE acct SET seen=? WHERE nm=?',now,nm); const name=n=>{ const r=this.sql.exec('SELECT disp FROM acct WHERE nm=?',n).toArray()[0]; return r?r.disp:n; };
      const inc=this.sql.exec("SELECT id,frm,give,want,msg,ts FROM trade WHERE too=? AND st='open' ORDER BY id DESC LIMIT 20",nm).toArray().map(r=>({...r,frm:name(r.frm)}));
      const out=this.sql.exec('SELECT id,too,give,want,msg,st,ts FROM trade WHERE frm=? AND claimed=0 ORDER BY id DESC LIMIT 20',nm).toArray().map(r=>({...r,too:name(r.too)})); return J({ok:true,inc,out}); }
    if(m.op==='tradeRespond'){ const r=this.sql.exec("SELECT id FROM trade WHERE id=? AND too=? AND st='open'",+m.id,nm).toArray()[0]; if(!r) return J({err:'gone'},404); this.sql.exec('UPDATE trade SET st=? WHERE id=?',m.accept?'accepted':'declined',+m.id); return J({ok:true}); }
    if(m.op==='tradeCancel'){ this.sql.exec("UPDATE trade SET st='cancelled' WHERE id=? AND frm=? AND st='open'",+m.id,nm); return J({ok:true}); }
    if(m.op==='tradeClaim'){ this.sql.exec("UPDATE trade SET claimed=1 WHERE id=? AND frm=? AND st<>'open'",+m.id,nm); return J({ok:true}); }
    /* friends: a request becomes a friendship when the other person accepts (or asks back) */
    const disp=n=>{ const r=this.sql.exec('SELECT disp,crew,seen,pg FROM acct WHERE nm=?',n).toArray()[0]; return r?{name:r.disp,crew:r.crew,seen:r.seen||0,pg:r.pg||''}:null; };
    if(m.op==='friendAdd'){ const to=key(m.to); if(!to||to===nm) return J({err:'who'},400); if(!this.sql.exec('SELECT 1 FROM acct WHERE nm=?',to).toArray()[0]) return J({err:'nouser'},404);
      const back=this.sql.exec('SELECT st FROM fr WHERE a=? AND b=?',to,nm).toArray()[0]; if(back){ this.sql.exec("UPDATE fr SET st='ok' WHERE a=? AND b=?",to,nm); return J({ok:true,now:'friends'}); }
      this.sql.exec("INSERT OR IGNORE INTO fr(a,b,st,ts) VALUES(?,?,'pending',?)",nm,to,now); return J({ok:true,now:'sent'}); }
    if(m.op==='friendAccept'){ this.sql.exec("UPDATE fr SET st='ok' WHERE a=? AND b=?",key(m.name),nm); return J({ok:true}); }
    if(m.op==='friendRemove'){ const o=key(m.name); this.sql.exec('DELETE FROM fr WHERE (a=? AND b=?) OR (a=? AND b=?)',nm,o,o,nm); return J({ok:true}); }
    /* who's online right now (seen in the last 5 minutes); asking also marks you as online */
    /* live view (spectate): the owner grants, the watched player checks — the video itself is peer-to-peer (no Cloudflare bandwidth) */
    /* owner resets a player's PIN to a temporary one (the old PIN can never be read — it's a one-way hash) */
    if(m.op==='adminSetPin'){ if(!OWNER_ACCTS.has(nm)) return J({err:'no'},403); const t=key(m.name); if(!t) return J({err:'who'},400); if(!pinOk(m.pin)) return J({err:'pin'},400);
      const r=this.sql.exec('SELECT nm FROM acct WHERE nm=?',t).toArray()[0]; if(!r) return J({err:'nouser'},404);
      const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(v=>v.toString(16).padStart(2,'0')).join(''), ph=await pbkdf(String(m.pin),salt);
      this.sql.exec('UPDATE acct SET salt=?, ph=?, fails=0, lockt=0 WHERE nm=?',salt,ph,t); return J({ok:true}); }
    if(m.op==='watchGrant'){ if(!OWNER_ACCTS.has(nm)) return J({err:'no'},403); const t=key(m.name); if(!t) return J({err:'who'},400);
      await this.s.put('wg:'+t,{by:nm,exp:now+2*3600000}); return J({ok:true}); }
    if(m.op==='watchStop'){ if(!OWNER_ACCTS.has(nm)) return J({err:'no'},403); await this.s.delete('wg:'+key(m.name)); return J({ok:true}); }
    if(m.op==='watchChk'){ const g=await this.s.get('wg:'+nm); const ok=!!(g&&g.exp>now); return J({ok,by:ok?g.by:''}); }
    if(m.op==='online'){ this.sql.exec('UPDATE acct SET seen=?, pg=? WHERE nm=?',now,String(m.pg||'').replace(/[^a-z0-9-]/g,'').slice(0,24),nm);
      const rows=this.sql.exec('SELECT nm,disp,crew,pg,seen FROM acct WHERE seen>? AND nm<>? ORDER BY seen DESC LIMIT 60',now-3*60000,nm).toArray().map(r=>({name:r.disp,crew:r.crew,pg:r.pg||'',seen:r.seen,bot:BOT_ACCTS.has(r.nm)}));
      for(const b of BOT_ACCTS){ if(b===nm||rows.some(r=>r.name.toLowerCase()===b)) continue; const r=this.sql.exec('SELECT disp,crew FROM acct WHERE nm=?',b).toArray()[0]; if(r) rows.unshift({name:r.disp,crew:r.crew,pg:'hub',seen:now,bot:true}); }
      return J({ok:true,list:rows,now}); }
    /* the group video chat: who's in it (each browser checks in every 10 s; gone after 30 s) */
    if(m.op==='vgJoin'||m.op==='vgLeave'){ const pid=String(m.pid||'').replace(/[^\w-]/g,'').slice(0,40); this.sql.exec('DELETE FROM vg WHERE ts<?',now-30000);
      if(m.op==='vgLeave'){ this.sql.exec('DELETE FROM vg WHERE pid=? OR nm=?',pid,nm); return J({ok:true}); }
      const n=this.sql.exec('SELECT COUNT(*) AS c FROM vg WHERE pid<>?',pid).toArray()[0].c; const inIt=this.sql.exec('SELECT 1 FROM vg WHERE pid=?',pid).toArray()[0];
      if(!inIt&&n>=15) return J({err:'full',list:[]},409);
      if(pid){ this.sql.exec('DELETE FROM vg WHERE nm=? AND pid<>?',nm,pid); const d=this.sql.exec('SELECT disp FROM acct WHERE nm=?',nm).toArray()[0]; this.sql.exec('INSERT OR REPLACE INTO vg(pid,nm,disp,ts) VALUES(?,?,?,?)',pid,nm,d?d.disp:nm,now); this.sql.exec('UPDATE acct SET seen=? WHERE nm=?',now,nm); }
      return J({ok:true,list:this.sql.exec('SELECT pid,disp AS name FROM vg WHERE pid<>? ORDER BY ts',pid).toArray()}); }
    if(m.op==='vgList'){ this.sql.exec('DELETE FROM vg WHERE ts<?',now-30000); return J({ok:true,list:this.sql.exec('SELECT disp AS name FROM vg ORDER BY ts').toArray()}); }
    if(m.op==='friendList'){ this.sql.exec('UPDATE acct SET seen=? WHERE nm=?',now,nm); const ok=this.sql.exec("SELECT a,b FROM fr WHERE (a=? OR b=?) AND st='ok' LIMIT 200",nm,nm).toArray().map(r=>disp(r.a===nm?r.b:r.a)).filter(Boolean);
      const inc=this.sql.exec("SELECT a FROM fr WHERE b=? AND st='pending' LIMIT 50",nm).toArray().map(r=>disp(r.a)).filter(Boolean), out=this.sql.exec("SELECT b FROM fr WHERE a=? AND st='pending' LIMIT 50",nm).toArray().map(r=>disp(r.b)).filter(Boolean);
      const gifts=this.sql.exec("SELECT id,frm,what,msg,ts FROM gift WHERE too=? AND st='open' ORDER BY id DESC LIMIT 30",nm).toArray().map(g=>({...g,frm:(disp(g.frm)||{name:g.frm}).name}));
      return J({ok:true,friends:ok,inc,out,gifts,now}); }
    /* gifts: coins, items or a crate — the sender's device takes them away first */
    if(m.op==='giftSend'){ { if(await this.lockedDown()) return J({err:'lockdown',msg:'Trading is paused by the admin for a little while.'},423); } const to=key(m.to); if(!to||to===nm) return J({err:'who'},400); if(!this.sql.exec('SELECT 1 FROM acct WHERE nm=?',to).toArray()[0]) return J({err:'nouser'},404);
      const w=m.what||{}, what=JSON.stringify({items:(Array.isArray(w.items)?w.items:[]).map(x=>String(x).replace(/[^\w]/g,'').slice(0,24)).slice(0,10),coins:Math.max(0,Math.min(1e7,Math.floor(+w.coins||0))),crate:String(w.crate||'').replace(/[^a-z]/g,'').slice(0,12)});
      const n=this.sql.exec("SELECT COUNT(*) AS c FROM gift WHERE frm=? AND ts>?",nm,now-864e5).toArray()[0].c; if(n>=20) return J({err:'many'},429);
      this.sql.exec("INSERT INTO gift(frm,too,what,msg,st,ts) VALUES(?,?,?,?,'open',?)",nm,to,what,String(m.msg||'').replace(/[<>]/g,'').slice(0,80),now); return J({ok:true}); }
    if(m.op==='giftOpen'){ const g=this.sql.exec("SELECT what FROM gift WHERE id=? AND too=? AND st='open'",+m.id,nm).toArray()[0]; if(!g) return J({err:'gone'},404); this.sql.exec("UPDATE gift SET st='opened' WHERE id=?",+m.id); return J({ok:true,what:g.what}); }
    /* public profile: card, gear, records */
    if(m.op==='profile'){ const o=key(m.name), r=this.sql.exec('SELECT disp,crew,pub,seen,pg FROM acct WHERE nm=?',o).toArray()[0]; if(!r) return J({err:'nouser'},404);
      const fr=this.sql.exec("SELECT st FROM fr WHERE (a=? AND b=?) OR (a=? AND b=?)",nm,o,o,nm).toArray()[0]; return J({ok:true,bot:BOT_ACCTS.has(o),name:r.disp,crew:r.crew,pub:r.pub||'{}',seen:BOT_ACCTS.has(o)?now:(r.seen||0),pg:r.pg||'',friend:fr?fr.st:'',now}); }
    /* mini-tournaments: up to 8 players, best score on one leaderboard before the clock runs out takes the whole pot */
    const mtRow=id=>this.sql.exec('SELECT * FROM mt WHERE id=?',+id).toArray()[0];
    const mtPl=t=>this.sql.exec('SELECT p.nm AS nm, a.disp AS name, p.score AS score, p.txt AS txt, p.rf AS rf FROM mtp p LEFT JOIN acct a ON a.nm=p.nm WHERE p.id=?',t.id).toArray().sort((x,y)=>(y.score==null?-Infinity:y.score)-(x.score==null?-Infinity:x.score));
    const mtOut=t=>{ const pl=mtPl(t); return {id:t.id,game:t.game,b:t.b,bn:t.bn,mode:t.mode,host:t.host,fee:t.fee,ends:t.ends,claimed:t.claimed,pot:t.fee*pl.length,pl:pl.map(p=>({name:p.name||p.nm,me:p.nm===nm,score:p.score,txt:p.txt,rf:p.rf})),open:t.ends>now}; };
    if(m.op==='mtCreate'){ const game=String(m.game||'').replace(/[^a-z0-9-]/g,'').slice(0,24), b=String(m.b||'').replace(/[^\w-]/g,'').slice(0,24); if(!game||!b) return J({err:'bad'},400);
      if(this.sql.exec('SELECT 1 FROM mt WHERE host=? AND ends>?',nm,now).toArray()[0]) return J({err:'busy'},409);
      const fee=[0,10,50,100,250,500,1000,5000].includes(+m.fee)?+m.fee:100, mins=Math.max(5,Math.min(60,Math.round(+m.mins||15)));
      this.sql.exec('INSERT INTO mt(game,b,bn,mode,host,fee,ends,ts) VALUES(?,?,?,?,?,?,?,?)',game,b,String(m.bn||b).replace(/[<>]/g,'').slice(0,40),m.mode==='sum'?'sum':'max',nm,fee,now+mins*60000,now);
      const id=this.sql.exec('SELECT last_insert_rowid() AS id').toArray()[0].id; this.sql.exec('INSERT INTO mtp(id,nm) VALUES(?,?)',id,nm); return J({ok:true,t:mtOut(mtRow(id))}); }
    if(m.op==='mtList'){ const game=String(m.game||'').replace(/[^a-z0-9-]/g,'').slice(0,24);
      const open=this.sql.exec('SELECT * FROM mt WHERE game=? AND ends>? ORDER BY ends LIMIT 10',game,now).toArray(), mine=this.sql.exec('SELECT t.* FROM mt t JOIN mtp p ON p.id=t.id WHERE p.nm=? AND t.ends>? ORDER BY t.ends DESC LIMIT 6',nm,now-6*36e5).toArray();
      const seen=new Set(), all=[]; for(const t of mine.concat(open)){ if(seen.has(t.id)) continue; seen.add(t.id); all.push(mtOut(t)); } return J({ok:true,list:all,now}); }
    if(m.op==='mtJoin'){ const t=mtRow(m.id); if(!t||t.ends<=now) return J({err:'closed'},409); const n=this.sql.exec('SELECT COUNT(*) AS c FROM mtp WHERE id=?',t.id).toArray()[0].c; if(n>=8) return J({err:'full'},409);
      if(this.sql.exec('SELECT 1 FROM mtp WHERE id=? AND nm=?',t.id,nm).toArray()[0]) return J({err:'in'},409); this.sql.exec('INSERT INTO mtp(id,nm) VALUES(?,?)',t.id,nm); return J({ok:true,t:mtOut(t)}); }
    if(m.op==='mtScore'){ const t=mtRow(m.id); if(!t||t.ends+30000<=now) return J({err:'closed'},409); const p=this.sql.exec('SELECT score FROM mtp WHERE id=? AND nm=?',t.id,nm).toArray()[0]; if(!p) return J({err:'notin'},403);
      const sc=+m.score; if(!isFinite(sc)) return J({err:'bad'},400); const nv=t.mode==='sum'?(p.score||0)+sc:(p.score==null||sc>p.score?sc:p.score);
      if(nv!==p.score) this.sql.exec('UPDATE mtp SET score=?, txt=? WHERE id=? AND nm=?',nv,t.mode==='sum'?String(Math.round(nv*100)/100):String(m.txt||sc).slice(0,30),t.id,nm); return J({ok:true,score:nv}); }
    if(m.op==='mtClaim'){ const t=mtRow(m.id); if(!t) return J({err:'gone'},404); if(t.ends>now) return J({err:'open'},409); const pl=mtPl(t), me=pl.find(p=>p.nm===nm); if(!me) return J({err:'notin'},403);
      if(pl[0].score==null){ if(me.rf) return J({err:'done'},409); this.sql.exec('UPDATE mtp SET rf=1 WHERE id=? AND nm=?',t.id,nm); return J({ok:true,refund:t.fee}); }
      if(pl[0].nm!==nm) return J({err:'notwinner'},403); if(t.claimed) return J({err:'done'},409); this.sql.exec('UPDATE mt SET claimed=1 WHERE id=?',t.id); return J({ok:true,pot:t.fee*pl.length}); }
    if(m.op==='crewTop'){ const rows=this.sql.exec('SELECT c.tag AS tag, c.name AS name, COUNT(a.nm) AS n, SUM(a.life) AS total FROM crew c JOIN acct a ON a.crew=c.tag GROUP BY c.tag ORDER BY total DESC LIMIT 25').toArray(); return J({ok:true,rows}); }
    return J({err:'op'},400); } }
