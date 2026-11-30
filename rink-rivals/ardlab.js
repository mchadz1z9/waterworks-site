/* Rival Code 🔌 Arduino Lab: wire a virtual Arduino Uno to a TEA5767 FM radio module, upload real Arduino C++,
   and listen. The sketch really runs (JSCPP interpreter in a locked sandbox frame, with a pretend Arduino library),
   and tuning plays the real FM station on that frequency near you through its internet stream. */
(function(){
'use strict';
const LIB=location.origin+'/lib/';
const SRV=(()=>{ try{ if(localStorage.getItem('rrSrv')==='relay') return location.origin+'/rr'; }catch(e){} return 'https://rink-rivals-rooms.mitchellchad2026.workers.dev'; })();
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }};
const SKETCH=`#include <Wire.h>

// ---- settings ----
int station = 1011;          // the station in tenths of MHz: 1011 = 101.1 MHz
const bool USA = true;       // true in the USA/Canada, false in Europe/Australia
const int DOWN = 2, UP = 3;  // tuning buttons (other leg of each button goes to GND)
const int RADIO = 0x60;      // the TEA5767 chip's address

// Tell the chip which station to play. It wants a number called the PLL,
// plus settings, sent as 5 bytes.
bool tune(int tenths) {
  long hz = tenths * 100000L;                         // 1011 -> 101,100,000 Hz
  unsigned int pll = (4L * (hz + 225000L) + 16384L) / 32768L;  // rounded
  Wire.beginTransmission(RADIO);
  Wire.write(pll >> 8);              // byte 1: first half of the PLL
  Wire.write(pll & 0xFF);            // byte 2: second half
  Wire.write(0xB0);                  // byte 3: search up, high-side, stereo on
  Wire.write(0x10);                  // byte 4: 32.768 kHz crystal
  Wire.write(USA ? 0x40 : 0x00);     // byte 5: de-emphasis 75us (USA) or 50us
  return Wire.endTransmission() == 0;  // 0 means the chip answered
}

// Ask the chip how strong the signal is (0-15) and if it's in stereo.
void report() {
  delay(150);                        // give the chip time to lock on
  Wire.requestFrom(RADIO, 5);
  if (Wire.available() < 5) return;
  byte b[5];
  for (int i = 0; i < 5; i++) b[i] = Wire.read();
  int level = b[3] >> 4;             // signal level 0-15
  bool stereo = b[2] & 0x80;
  Serial.print("  signal ");
  Serial.print(level);
  Serial.print("/15");
  Serial.println(stereo ? "  stereo" : "  mono");
}

void show() {
  Serial.print("Tuned to ");
  Serial.print(station / 10);
  Serial.print(".");
  Serial.print(station % 10);
  Serial.println(" MHz");
  report();
}

void setup() {
  Serial.begin(9600);
  Wire.begin();
  pinMode(DOWN, INPUT_PULLUP);
  pinMode(UP, INPUT_PULLUP);
  if (!tune(station)) {
    Serial.println("Can't find the radio module! Check the 4 wires:");
    Serial.println("+5V to 5V, GND to GND, SDA to A4, SCL to A5.");
  }
  show();
}

void loop() {
  int step = 0;
  if (digitalRead(UP) == LOW) step = 1;
  if (digitalRead(DOWN) == LOW) step = -1;
  if (step != 0) {
    station += step;
    if (station > 1080) station = 875;   // wrap around the FM band
    if (station < 875) station = 1080;
    tune(station);
    show();
    delay(180);                          // hold the button to keep tuning
  }
}
`;
/* ---------------- the workbench: pins and where they are drawn ---------------- */
const P={ // id: [x, y, label, part]
  A_5V:[118,372,'5V','a'],A_3V3:[96,372,'3.3V','a'],A_GND1:[140,372,'GND','a'],A_GND2:[162,372,'GND','a'],A_VIN:[184,372,'VIN','a'],
  A_A0:[214,372,'A0','a'],A_A1:[234,372,'A1','a'],A_A2:[254,372,'A2','a'],A_A3:[274,372,'A3','a'],A_A4:[294,372,'A4','a'],A_A5:[314,372,'A5','a'],
  A_D2:[290,198,'2','a'],A_D3:[270,198,'3','a'],A_D4:[250,198,'4','a'],A_D5:[230,198,'5','a'],A_D13:[130,198,'13','a'],A_GND3:[110,198,'GND','a'],
  M_5V:[420,150,'+5V','m'],M_GND:[455,150,'GND','m'],M_SDA:[490,150,'SDA','m'],M_SCL:[525,150,'SCL','m'],M_ANT:[560,150,'ANT','m'],M_JACK:[575,62,'🎧 jack','m'],
  ANTW:[618,232,'antenna','x'],PH:[624,24,'headphones','x'],
  UP_a:[420,318,'','b'],UP_b:[460,318,'','b'],DN_a:[520,318,'','b'],DN_b:[560,318,'','b']};
const GNDS=['A_GND1','A_GND2','A_GND3'];
const COLORS=['#ef4444','#111827','#22c55e','#f59e0b','#3b82f6','#a855f7','#ec4899','#14b8a6','#eab308'];
const BUILD=[['M_5V','A_5V','Red wire: power. Module +5V → Arduino 5V.'],['M_GND','A_GND1','Black wire: ground. Module GND → Arduino GND.'],['M_SDA','A_A4','Green wire: data. Module SDA → Arduino A4.'],['M_SCL','A_A5','Yellow wire: clock. Module SCL → Arduino A5.'],['M_ANT','ANTW','Antenna: a 75 cm wire into ANT.'],['PH','M_JACK','Headphones into the module\'s jack.'],['UP_a','A_D3','Up button: one leg → pin 3.'],['UP_b','A_GND2','Up button: other leg → GND.'],['DN_a','A_D2','Down button: one leg → pin 2.'],['DN_b','A_GND3','Down button: other leg → GND.']];
const ST_US=['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','District of Columbia','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'];
const ST_CA=['Alberta','British Columbia','Manitoba','New Brunswick','Newfoundland and Labrador','Nova Scotia','Ontario','Prince Edward Island','Quebec','Saskatchewan'];
const COUNTRIES=[['US','🇺🇸 USA'],['CA','🇨🇦 Canada'],['GB','🇬🇧 UK'],['IE','🇮🇪 Ireland'],['AU','🇦🇺 Australia'],['NZ','🇳🇿 New Zealand'],['DE','🇩🇪 Germany'],['FR','🇫🇷 France'],['MX','🇲🇽 Mexico'],['IN','🇮🇳 India']];
const TZ={'America/Los_Angeles':['US','California'],'America/New_York':['US','New York'],'America/Chicago':['US','Illinois'],'America/Denver':['US','Colorado'],'America/Phoenix':['US','Arizona'],'America/Detroit':['US','Michigan'],'America/Anchorage':['US','Alaska'],'Pacific/Honolulu':['US','Hawaii'],'America/Toronto':['CA','Ontario'],'America/Vancouver':['CA','British Columbia'],'America/Edmonton':['CA','Alberta'],'America/Winnipeg':['CA','Manitoba'],'America/Halifax':['CA','Nova Scotia'],'Europe/London':['GB',''],'Europe/Dublin':['IE',''],'Australia/Sydney':['AU',''],'Australia/Melbourne':['AU',''],'Pacific/Auckland':['NZ',''],'Europe/Berlin':['DE',''],'Europe/Paris':['FR',''],'America/Mexico_City':['MX',''],'Asia/Kolkata':['IN','']};
/* ---------------- state ---------------- */
const saved=LS.get('rrArd',null)||{};
let wires=saved.wires||[], usb=!!saved.usb, code=saved.code||SKETCH, sel=null, area=saved.area||(()=>{ try{ const t=TZ[Intl.DateTimeFormat().resolvedOptions().timeZone]; if(t) return {cc:t[0],st:t[1]}; }catch(e){} return {cc:'US',st:'California'}; })();
let stations=[], running=false, frame=null, hw={}, tuned=null, vol=LS.get('rrArdVol',0.8), buddyLog=[], busy=false, building=false;
const save=()=>LS.set('rrArd',{wires,usb,code,area});
/* ---------------- nets: which pins are connected ---------------- */
function nets(){ const par={}; const f=x=>{ par[x]=par[x]??x; return par[x]===x?x:(par[x]=f(par[x])); }; const u=(a,b)=>{ par[f(a)]=f(b); };
  u('A_GND1','A_GND2'); u('A_GND2','A_GND3'); for(const [a,b] of wires) u(a,b); return f; }
function evalHW(){ const f=nets(), same=(a,b)=>f(a)===f(b);
  const short=same('A_5V','A_GND1')||same('A_3V3','A_GND1')||same('A_5V','A_3V3');
  const pw=same('M_5V','A_5V')||same('M_5V','A_3V3'), gnd=same('M_GND','A_GND1');
  const reversed=same('M_5V','A_GND1')&&(same('M_GND','A_5V')||same('M_GND','A_3V3'));
  const power=usb&&!short&&pw&&gnd&&!reversed;
  const i2c=same('M_SDA','A_A4')&&same('M_SCL','A_A5')&&!same('M_SDA','M_SCL');
  const swapped=same('M_SDA','A_A5')&&same('M_SCL','A_A4');
  const btn=(a,b,pin)=>(same(a,pin)&&same(b,'A_GND1'))||(same(b,pin)&&same(a,'A_GND1'));
  return {usb,short,power,reversed,i2c,swapped,pw,gnd,ant:same('M_ANT','ANTW'),phones:same('PH','M_JACK'),up:btn('UP_a','UP_b','A_D3'),dn:btn('DN_a','DN_b','A_D2')}; }
/* ---------------- sound: static from Web Audio + the real station stream ---------------- */
let AC=null, noiseG=null; const audio=new Audio(); audio.preload='none';
function initAudio(){ if(AC) return; try{ AC=new (window.AudioContext||window.webkitAudioContext)(); const len=AC.sampleRate*2, buf=AC.createBuffer(1,len,AC.sampleRate), d=buf.getChannelData(0); for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
  const src=AC.createBufferSource(); src.buffer=buf; src.loop=true; const bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=2500; bp.Q.value=.4; noiseG=AC.createGain(); noiseG.gain.value=0; src.connect(bp).connect(noiseG).connect(AC.destination); src.start(); }catch(e){} }
function setSound(){ const H=evalHW(); const on=running&&H.power&&H.i2c&&H.phones&&tuned&&!tuned.mute;
  let stat=0, sv=0; if(on){ const s=tuned.st, d=tuned.d; const strong=s&&d<.05, near=s&&d<.15; sv=strong?1:near?.35:0; if(!H.ant) sv*=.45; stat=strong?(H.ant?.02:.18):near?.22:.3; }
  if(noiseG) noiseG.gain.setTargetAtTime(on?stat*vol:0,AC.currentTime,.05);
  const want=on&&sv>0?tuned.st.u:null;
  if(want){ if(audio.dataset.u!==want){ audio.dataset.u=want; audio.src=want; audio.play().catch(()=>{ msg('⚠️ That station\'s stream would not play here (some schools block radio streams). Try another station.'); }); } else if(audio.paused) audio.play().catch(()=>{}); audio.volume=Math.min(1,sv*vol); }
  else { if(!audio.paused) audio.pause(); }
  drawRadio(); }
/* ---------------- the radio chip ---------------- */
function onI2C(b){ if(b.length<5) return; const pll=((b[0]&0x3f)<<8)|b[1], high=!!(b[2]&0x10); const hz=high?pll*8192-225000:pll*8192+225000; const f=Math.round(hz/1e4)/100;
  let best=null, bd=9; for(const s of stations){ const d=Math.abs(s.f-f); if(d<bd){ bd=d; best=s; } }
  const H=evalHW(); let lv=bd<.05?(H.ant?11+Math.floor(Math.random()*3):5+Math.floor(Math.random()*2)):bd<.15?(H.ant?6:3):(H.ant?2:1); if(f<87.5||f>108) lv=0;
  tuned={f,st:bd<.15?best:null,d:bd,lv,stereo:lv>=8,mute:!!(b[0]&0x80)||!!(b[3]&0x40)}; if(bd<.05&&H.ant&&H.phones) try{ window.RRXP&&RRXP.award('radio'); }catch(e){}
  post({hw:{status:[0x80|(b[0]&0x3f),b[1],(tuned.stereo?0x80:0)|0x31,lv<<4,0]}}); setSound(); }
/* ---------------- the sandbox that runs the sketch ---------------- */
function post(m){ try{ frame&&frame.contentWindow&&frame.contentWindow.postMessage(m,'*'); }catch(e){} }
function sendHW(){ const H=evalHW(); post({hw:{power:H.power,i2c:H.i2c,up:H.up,dn:H.dn}}); }
function runner(){ return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' ${LIB}"></head><body>
<script src="${LIB}lang/jscpp.js"><\/script><script src="${LIB}lang/ardlib.js"><\/script><script>
(function(){ var S={power:false,i2c:false,up:false,dn:false,pressUp:false,pressDn:false,status:[0,0,0,0,0]}, t0=performance.now(), sleep=0, dbg=null, modes={}, ser='', timer=null;
 var send=function(t,m){ parent.postMessage({ard:1,t:t,m:m},'*'); };
 var now=function(){ return performance.now()-t0; };
 var HW={ pinMode:function(p,m){ modes[p]=m; },
  digitalRead:function(p){ if(p===3&&S.up&&S.pressUp) return 0; if(p===2&&S.dn&&S.pressDn) return 0; if(modes[p]===2) return 1; return Math.random()<.5?0:1; },
  digitalWrite:function(p,v){ send('pin',[p,v]); }, delay:function(ms){ sleep=now()+Math.max(0,ms); }, millis:function(){ return Math.floor(now()); },
  serial:function(s){ ser+=s; }, serialBegin:function(){}, wireBegin:function(){},
  i2cWrite:function(a,b){ var ok=S.power&&S.i2c&&a===0x60; if(ok) send('i2c',b.slice()); return ok; },
  i2cRead:function(a,n){ if(!(S.power&&S.i2c&&a===0x60)) return []; return S.status.slice(0,n); } };
 addEventListener('message',function(e){ var d=e.data||{}; if(d.hw) for(var k in d.hw) S[k]=d.hw[k]; if(d.code!=null) start(d.code); });
 function start(src){ clearInterval(timer); ser=''; modes={}; t0=performance.now(); sleep=0;
  try{ dbg=JSCPP.run(ARDUINO_PREP(src),'',{debug:true,includes:ARDUINO_INCLUDES(HW),stdio:{write:function(s){ ser+=s; }},unsigned_overflow:'warn'}); dbg.setStopConditions({isStatement:true,positionChanged:true,lineChanged:false}); }
  catch(e){ send('cerr',String(e&&e.message||e)); return; }
  send('started',1);
  timer=setInterval(function(){ var n=0; try{ while(now()>=sleep&&n<2500){ var r=dbg.next(); n++; if(r!==false){ send('exit',r&&r.v); clearInterval(timer); break; } } }catch(e){ send('rerr',String(e&&e.message||e)); clearInterval(timer); }
   if(ser){ send('ser',ser); ser=''; } },15); }
 send('ready',1);
})();
<\/script></body></html>`; }
let onReady=null;
addEventListener('message',e=>{ const d=e.data; if(!d||d.ard!==1||!frame||e.source!==frame.contentWindow) return;
  if(d.t==='ready'&&onReady){ const f=onReady; onReady=null; f(); }
  if(d.t==='ser') serial(String(d.m).replace(/\u00a0/g,' '));
  if(d.t==='i2c') onI2C(d.m);
  if(d.t==='started'){ running=true; setSound(); }
  if(d.t==='cerr'){ running=false; serial('\nCompilation error:\n'+d.m+'\n','e'); setSound(); }
  if(d.t==='rerr'){ running=false; serial('\nThe program crashed: '+d.m+'\n','e'); setSound(); }
  if(d.t==='exit'){ running=false; setSound(); } });
/* ---------------- UI ---------------- */
let root=null;
const $=id=>root&&root.querySelector('#'+id);
function serial(s,cls){ const m=$('aSer'); if(!m) return; const sp=document.createElement('span'); if(cls) sp.className=cls; sp.textContent=s; m.appendChild(sp); while(m.childNodes.length>400) m.firstChild.remove(); m.scrollTop=m.scrollHeight; }
function msg(t){ const m=$('aMsg'); if(m) m.innerHTML=t; }
function render(el){ root=el; root.innerHTML=`<div class="card" style="padding:12px"><div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:17px">🔌 Arduino Lab · 📻 FM Radio</b><span class="note" style="flex:1;min-width:200px">Wire it, upload the code, then tune in to real stations near you. Your code really runs!</span>
    <select id="aCC" title="Country">${COUNTRIES.map(c=>`<option value="${c[0]}" ${c[0]===area.cc?'selected':''}>${c[1]}</option>`).join('')}</select><select id="aST" title="State or province"></select>
    <button class="btn" id="aBuild">🚀 Build it for me</button><button class="btn g" id="aClear">🧹 Start over</button></div><div class="note" id="aMsg" style="margin-top:8px"></div></div>
  <div class="ed"><div>
    <div class="card" style="padding:8px"><svg id="aSvg" viewBox="0 0 640 420" style="width:100%;display:block;touch-action:manipulation;user-select:none"></svg>
      <div class="note" style="margin-top:4px">Tap a pin, then another pin, to connect a wire. Tap a wire to remove it. Tap the ▲ ▼ buttons on the breadboard to press them.</div></div>
    <div class="card"><h3>✅ Checklist</h3><div id="aChk" class="note" style="line-height:1.9"></div></div></div>
  <div>
    <div class="card" style="padding:12px"><div class="radio"><div class="lcd"><span id="aFreq">--.-</span><small>MHz</small></div><div class="bars" id="aBars"></div><div class="rinfo" id="aInfo">Radio is off</div>
      <div class="row" style="gap:6px;margin-top:8px"><button class="btn" id="aDn">▼ Down</button><button class="btn" id="aUp">▲ Up</button><label class="note" style="display:flex;align-items:center;gap:6px">🔊 <input type="range" id="aVol" min="0" max="1" step="0.05" value="${vol}"></label></div></div></div>
    <div class="row" style="margin:10px 0 8px"><button class="btn" id="aUpl">⬆ Upload</button><button class="btn g" id="aStop">■ Stop</button><button class="btn g" id="aRst">↺ Original code</button><span class="note" style="flex:1"></span></div>
    <div class="code" style="height:330px"><div class="gut" id="aGut"></div><textarea id="aCode" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></div>
    <div class="note" style="margin:8px 0 4px">Serial Monitor (9600 baud)</div><pre id="aSer" class="sermon"></pre>
    <div class="card bud" style="margin-top:12px"><h3>🤖 Code Buddy <span class="note" style="font-weight:600">· knows Arduino</span></h3>
      <div class="row" style="gap:6px"><button class="btn bq" data-ab="explain">💡 Explain this code</button><button class="btn g bq" data-ab="fix">🐞 Why isn't it working?</button><button class="btn g bq" data-ab="idea">✨ Add a feature</button></div>
      <div id="aLog" class="blog"></div><div class="row" style="margin-top:8px;flex-wrap:nowrap"><textarea id="aAsk" rows="2" maxlength="1500" placeholder="Ask about the radio: “make it remember 3 favorite stations”, “what does the PLL mean?”" style="flex:1;resize:vertical"></textarea><button class="btn" id="aGo">Ask</button></div></div>
  </div></div><iframe id="aFrame" sandbox="allow-scripts" style="display:none" title="Arduino"></iframe>`;
  frame=$('aFrame');
  fillStates(); loadStations();
  $('aCC').onchange=()=>{ area={cc:$('aCC').value,st:''}; fillStates(); save(); loadStations(); };
  $('aST').onchange=()=>{ area.st=$('aST').value; save(); loadStations(); };
  const ta=$('aCode'), gut=$('aGut'); ta.value=code; ta.dataset.lang='cpp';
  const lines=()=>{ gut.textContent=Array.from({length:ta.value.split('\n').length},(_,i)=>i+1).join('\n'); gut.scrollTop=ta.scrollTop; }; lines();
  ta.oninput=()=>{ code=ta.value; save(); lines(); }; ta.onscroll=()=>{ gut.scrollTop=ta.scrollTop; };
  ta.onkeydown=e=>{ if(e.key==='Tab'){ e.preventDefault(); ta.setRangeText('  ',ta.selectionStart,ta.selectionEnd,'end'); ta.oninput(); } else if(e.key==='Enter'&&!e.ctrlKey){ const s=ta.selectionStart, ln=ta.value.slice(0,s).split('\n').pop(), ind=(ln.match(/^\s*/)||[''])[0]+(/[{(]\s*$/.test(ln)?'  ':''); e.preventDefault(); ta.setRangeText('\n'+ind,s,ta.selectionEnd,'end'); ta.oninput(); } else if(e.key==='Enter'){ e.preventDefault(); upload(); } };
  $('aUpl').onclick=upload; $('aStop').onclick=stop; $('aRst').onclick=()=>{ if(!confirm('Put back the original radio code?')) return; ta.value=SKETCH; ta.oninput(); };
  $('aBuild').onclick=buildForMe; $('aClear').onclick=()=>{ if(!confirm('Take every wire off and start over?')) return; stop(); wires=[]; usb=false; save(); drawBoard(); };
  $('aVol').oninput=e=>{ vol=+e.target.value; LS.set('rrArdVol',vol); setSound(); };
  const hold=(id,k)=>{ const b=$(id); const on=v=>{ hw[k]=v; post({hw:{[k]:v}}); drawBoard(); }; b.onpointerdown=e=>{ e.preventDefault(); on(true); }; ['pointerup','pointerleave','pointercancel'].forEach(t=>b.addEventListener(t,()=>on(false))); };
  hold('aUp','pressUp'); hold('aDn','pressDn');
  root.querySelectorAll('[data-ab]').forEach(b=>b.onclick=()=>ask(b.dataset.ab,$('aAsk').value.trim()));
  $('aGo').onclick=()=>{ const v=$('aAsk').value.trim(); if(!v) return; $('aAsk').value=''; ask('help',v); };
  $('aAsk').onkeydown=e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); $('aGo').click(); } };
  $('aLog').onclick=e=>{ const u=e.target.closest('[data-ause]'); if(!u) return; const c=buddyLog[+u.dataset.ause].code; if(c){ ta.value=c; ta.oninput(); msg('✅ Code Buddy\'s code is in. Press ⬆ Upload to try it.'); } };
  drawBoard(); drawBuddy(); drawRadio();
  if(!wires.length&&!LS.get('rrArdSeen',false)){ LS.set('rrArdSeen',true); msg('👋 New here? Press <b>🚀 Build it for me</b> to watch Rival Code wire it up and upload the code, or connect the wires yourself using the checklist.'); } }
function fillStates(){ const s=$('aST'); if(!s) return; const L=area.cc==='US'?ST_US:area.cc==='CA'?ST_CA:[]; s.style.display=L.length?'':'none'; if(L.length&&!L.includes(area.st)) area.st=L[0]; s.innerHTML=L.map(x=>`<option ${x===area.st?'selected':''}>${esc(x)}</option>`).join(''); }
async function loadStations(){ stations=[]; drawChk(); try{ const d=await fetch(SRV+'/radio?cc='+encodeURIComponent(area.cc)+'&st='+encodeURIComponent(area.cc==='US'||area.cc==='CA'?area.st:'')).then(r=>r.json()); stations=d.items||[]; }catch(e){} drawChk(); setSound(); }
/* ---------------- drawing ---------------- */
function drawBoard(){ const svg=$('aSvg'); if(!svg) return; const H=evalHW(); const press={up:!!hw.pressUp,dn:!!hw.pressDn};
  const pin=(id)=>{ const [x,y,l,part]=P[id]; const on=sel===id, used=wires.some(w=>w[0]===id||w[1]===id); const big=part==='x'||id==='M_JACK';
    const ly=part==='a'&&y>300?y+16:part==='a'?y-10:part==='m'&&id!=='M_JACK'?y+16:y+(big?24:16);
    return `<g data-pin="${id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${big?11:7}" fill="${on?'#facc15':used?'#e2e8f0':'#cbd5e1'}" stroke="${on?'#f59e0b':'#334155'}" stroke-width="${on?3:1.5}"/><circle cx="${x}" cy="${y}" r="${big?16:10}" fill="transparent"/>${l?`<text x="${part==='x'?x-16:x}" y="${part==='x'?y+4:ly}" text-anchor="${part==='x'?'end':'middle'}" font-size="${big?11:9.5}" font-weight="700" fill="${part==='a'?'#e0f2fe':part==='m'?'#dbeafe':'#e2e8f0'}">${esc(l)}</text>`:''}</g>`; };
  const wire=([a,b],i)=>{ const [x1,y1]=P[a], [x2,y2]=P[b]; const dy=Math.max(40,Math.abs(y2-y1)*.5); const c1=y1>300?y1+dy:y1<200&&a.startsWith('A_')?y1-dy:y1+dy*.6, c2=y2>300?y2+dy:y2<200&&b.startsWith('A_')?y2-dy:y2+dy*.6;
    const col=COLORS[i%COLORS.length]; return `<path data-wire="${i}" d="M${x1},${y1} C${x1},${c1} ${x2},${c2} ${x2},${y2}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" opacity=".92" style="cursor:pointer"/><path data-wire="${i}" d="M${x1},${y1} C${x1},${c1} ${x2},${c2} ${x2},${y2}" fill="none" stroke="transparent" stroke-width="14" style="cursor:pointer"/>`; };
  svg.innerHTML=`<defs><linearGradient id="ag" x1="0" x2="1"><stop offset="0" stop-color="#0e7490"/><stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
   <rect x="0" y="0" width="640" height="420" rx="14" fill="#1e293b"/>
   <rect x="392" y="250" width="220" height="100" rx="8" fill="#f1f5f9" opacity=".95"/>${Array.from({length:10},(_,i)=>`<line x1="402" x2="602" y1="${262+i*8}" y2="${262+i*8}" stroke="#cbd5e1" stroke-dasharray="2 6"/>`).join('')}<text x="502" y="345" text-anchor="middle" font-size="10" fill="#64748b" font-weight="700">breadboard</text>
   <g data-press="up" style="cursor:pointer"><rect x="424" y="268" width="32" height="32" rx="4" fill="#334155"/><circle cx="440" cy="284" r="10" fill="${press.up?'#ef4444':'#94a3b8'}"/><text x="440" y="262" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">▲ UP</text></g>
   <g data-press="dn" style="cursor:pointer"><rect x="524" y="268" width="32" height="32" rx="4" fill="#334155"/><circle cx="540" cy="284" r="10" fill="${press.dn?'#ef4444':'#94a3b8'}"/><text x="540" y="262" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">▼ DOWN</text></g>
   <rect x="40" y="180" width="300" height="210" rx="12" fill="url(#ag)" stroke="#0c4a6e" stroke-width="2"/>
   <text x="190" y="262" text-anchor="middle" font-size="22" font-weight="900" fill="#e0f2fe">ARDUINO</text><text x="190" y="282" text-anchor="middle" font-size="12" font-weight="700" fill="#bae6fd">UNO</text>
   <rect x="140" y="292" width="100" height="40" rx="3" fill="#0f172a"/><text x="190" y="317" text-anchor="middle" font-size="9" fill="#64748b">ATmega328P</text>
   <circle cx="300" cy="230" r="5" fill="${H.usb&&!H.short?'#22c55e':'#14532d'}"/><text x="300" y="248" text-anchor="middle" font-size="8" fill="#bae6fd">ON</text>
   <circle cx="320" cy="230" r="5" fill="${running&&tuned?'#fbbf24':'#422006'}"/><text x="320" y="248" text-anchor="middle" font-size="8" fill="#bae6fd">TX</text>
   <g data-usb="1" style="cursor:pointer"><rect x="18" y="206" width="36" height="34" rx="3" fill="#94a3b8"/>${usb?`<rect x="-30" y="212" width="50" height="22" rx="4" fill="#475569"/><path d="M-30,223 L-80,223" stroke="#475569" stroke-width="8"/>`:''}<text x="36" y="200" text-anchor="middle" font-size="10" font-weight="800" fill="${usb?'#86efac':'#fca5a5'}">${usb?'USB ✓':'USB ✕'}</text><text x="36" y="256" text-anchor="middle" font-size="8.5" fill="#cbd5e1">tap to ${usb?'unplug':'plug in'}</text></g>
   <rect x="400" y="40" width="200" height="110" rx="10" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/><rect x="430" y="62" width="70" height="44" rx="3" fill="#0f172a"/><text x="465" y="88" text-anchor="middle" font-size="10" fill="#93c5fd" font-weight="700">TEA5767</text>
   <rect x="560" y="50" width="30" height="24" rx="4" fill="#0f172a"/><text x="500" y="128" text-anchor="middle" font-size="10" fill="#dbeafe" font-weight="700">FM RADIO MODULE</text>
   <circle cx="585" cy="132" r="4" fill="${H.power?'#ef4444':'#450a0a'}"/>
   <path d="M618,232 C640,190 605,170 630,150 C650,130 610,110 628,90" stroke="#f59e0b" stroke-width="3" fill="none" stroke-dasharray="4 3"/><text x="618" y="258" text-anchor="middle" font-size="9" fill="#fcd34d">75 cm wire</text>
   <text x="624" y="16" text-anchor="middle" font-size="18">🎧</text>
   ${wires.map(wire).join('')}${Object.keys(P).map(pin).join('')}`;
  svg.onclick=e=>{ const w=e.target.closest('[data-wire]'), p=e.target.closest('[data-pin]'), u=e.target.closest('[data-usb]'), pr=e.target.closest('[data-press]');
    if(building) return;
    if(u){ usb=!usb; save(); if(!usb) stop(); drawBoard(); return; }
    if(pr) return;
    if(w&&!p){ wires.splice(+w.dataset.wire,1); save(); changed(); return; }
    if(p){ const id=p.dataset.pin; if(!sel){ sel=id; drawBoard(); return; } if(sel===id){ sel=null; drawBoard(); return; } if(!wires.some(x=>(x[0]===sel&&x[1]===id)||(x[0]===id&&x[1]===sel))) wires.push([sel,id]); sel=null; save(); changed(); } };
  svg.querySelectorAll('[data-press]').forEach(g=>{ const k=g.dataset.press==='up'?'pressUp':'pressDn'; const on=v=>{ if(hw[k]===v) return; hw[k]=v; post({hw:{[k]:v}}); const c=g.querySelector('circle'); if(c) c.setAttribute('fill',v?'#ef4444':'#94a3b8'); };
    g.onpointerdown=e=>{ e.preventDefault(); on(true); }; ['pointerup','pointerleave','pointercancel'].forEach(t=>g.addEventListener(t,()=>on(false))); });
  drawChk(); }
function changed(){ drawBoard(); sendHW(); if(tuned) setSound(); }
function drawChk(){ const c=$('aChk'); if(!c) return; const H=evalHW(); const ok=b=>b?'✅':'⬜'; if(H.pw&&H.gnd&&!H.reversed&&H.i2c&&H.ant&&H.phones&&H.up&&H.dn&&H.usb&&!building) try{ window.RRXP&&RRXP.award('wired'); }catch(e){}
  let h=`${ok(H.pw&&H.gnd&&!H.reversed)} <b>Power:</b> module +5V → Arduino 5V, module GND → GND<br>${ok(H.i2c)} <b>Data:</b> SDA → A4 and SCL → A5${H.swapped?' <span style="color:#fca5a5">(SDA and SCL are swapped!)</span>':''}<br>${ok(H.ant)} <b>Antenna</b> wire → ANT<br>${ok(H.phones)} <b>Headphones</b> → the module's jack<br>${ok(H.up&&H.dn)} <b>Buttons:</b> ▲ to pin 3 and GND, ▼ to pin 2 and GND (each button has 2 legs)<br>${ok(H.usb)} <b>USB</b> plugged in (tap the USB port)<br>${ok(running)} <b>Code uploaded</b> (⬆ Upload)`;
  if(H.short) h=`<div style="color:#fca5a5;font-weight:800;margin-bottom:6px">⚡ Short circuit! 5V is wired straight to GND. A real computer would switch the USB port off to protect itself. Take that wire off.</div>`+h;
  if(H.reversed) h=`<div style="color:#fca5a5;font-weight:800;margin-bottom:6px">🔥 Power is backwards (+5V and GND swapped). In real life this can burn out the module! Swap those two wires.</div>`+h;
  h+=`<div style="margin-top:10px"><b>📡 Stations near ${esc(area.st||COUNTRIES.find(x=>x[0]===area.cc)[1])}</b> <span class="note">(${stations.length})</span><div class="stl">${stations.length?stations.map(s=>`<span title="${esc(s.n)}${s.t?' · '+esc(s.t):''}"><b>${s.f.toFixed(1)}</b> ${esc(s.n.replace(/\s*[-|(].*$/,'').slice(0,22))}</span>`).join(''):'<span>Loading stations…</span>'}</div><div class="note" style="margin-top:4px">To start on one, change <code>station = 1011</code> in the code (98.7 → <code>987</code>), then ⬆ Upload.</div></div>`;
  c.innerHTML=h; }
function drawRadio(){ const fq=$('aFreq'); if(!fq) return; const H=evalHW(); const on=running&&H.power&&H.i2c&&tuned;
  fq.textContent=on?tuned.f.toFixed(1):'--.-'; const lv=on?tuned.lv:0; $('aBars').innerHTML=Array.from({length:15},(_,i)=>`<i style="height:${6+i*1.6}px;background:${i<lv?(lv>=8?'#22c55e':'#f59e0b'):'#1f2937'}"></i>`).join('');
  $('aInfo').innerHTML=!running?'Radio is off. Press ⬆ Upload.':!H.power?'No power to the module.':!H.i2c?'The Arduino can\'t talk to the module (check SDA/SCL).':!tuned?'Starting…':
    (tuned.st&&tuned.d<.15?`📻 ${esc(tuned.st.n)}${tuned.d>=.05?' (a little off: fine-tune it!)':''}${tuned.stereo?' · stereo':''}`:'🌫️ Static: no station here')+(!H.ant?' · <b>📡 add the antenna for a clear sound</b>':'')+(!H.phones?' · <b>🎧 plug in headphones to hear it</b>':''); }
/* ---------------- upload / stop ---------------- */
function upload(){ initAudio(); if(AC&&AC.state==='suspended') AC.resume(); const ta=$('aCode'); if(ta){ code=ta.value; save(); }
  const ser=$('aSer'); if(ser) ser.innerHTML='';
  if(!usb){ serial('Upload error: no board found. Plug in the USB cable (tap the USB port on the Arduino).\n','e'); return; }
  const H=evalHW(); if(H.short){ serial('Upload error: the USB port turned off because of a short circuit (5V touching GND).\n','e'); return; }
  try{ window.RRXP&&RRXP.ran('arduino',''); }catch(e){} serial('Compiling sketch…\n','in'); running=false; tuned=null; setSound();
  frame.srcdoc=runner(); onReady=()=>{ serial('Uploading… Done uploading.\n\n','in'); sendHW(); post({hw:{pressUp:false,pressDn:false}}); post({code}); }; }
function stop(){ running=false; tuned=null; if(frame) frame.srcdoc=''; setSound(); drawBoard(); }
/* ---------------- Rival Code builds it for you ---------------- */
async function buildForMe(){ if(building) return; building=true; stop(); wires=[]; usb=false; drawBoard(); initAudio();
  const steps=[...BUILD]; msg('🤖 <b>Rival Code is building your radio…</b>');
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  for(const [a,b,t] of steps){ wires.push([a,b]); save(); drawBoard(); msg('🤖 '+esc(t)); await sleep(650); }
  usb=true; save(); drawBoard(); msg('🤖 Plugging in the USB cable…'); await sleep(600);
  let start=stations[0]; for(const s of stations) if(/kiis|hits|pop|top 40|radio disney|kidz|family|npr|public/i.test(s.n+' '+s.t)){ start=s; break; }
  let src=SKETCH; if(start) src=src.replace('int station = 1011;','int station = '+Math.round(start.f*10)+';'); if(area.cc!=='US'&&area.cc!=='CA'&&area.cc!=='MX') src=src.replace('const bool USA = true;','const bool USA = false;');
  code=src; const ta=$('aCode'); if(ta){ ta.value=src; ta.oninput(); } msg('🤖 Writing the code'+(start?' and setting the station to '+start.f.toFixed(1)+' ('+esc(start.n)+')':'')+'…'); await sleep(700);
  building=false; upload(); msg('✅ <b>Done!</b> Use ▲ Up and ▼ Down (on the radio or the breadboard) to change stations. Try taking off a wire to see what happens!'); }
/* ---------------- Code Buddy (Arduino) ---------------- */
function drawBuddy(){ const g=$('aLog'); if(!g) return; const md=t=>esc(t).replace(/```[\w+#-]*\n([\s\S]*?)```/g,(a,c)=>`<pre>${c}</pre>`).replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>').replace(/<pre>([\s\S]*?)<\/pre>/g,(a,c)=>'<pre>'+c.replace(/<br>/g,'\n')+'</pre>');
  g.innerHTML=buddyLog.map((m,i)=>m.role==='user'?`<div class="bm u">${esc(m.show||m.content)}</div>`:`<div class="bm a">${md(m.content)}${m.code?`<div class="acts"><button class="btn bq" data-ause="${i}">✅ Use this code</button></div>`:''}</div>`).join('')+(busy?'<div class="bm a typing">🤖 Thinking</div>':'')||'<div class="note">Ask about the radio code, or have Code Buddy add features to it.</div>'; g.scrollTop=g.scrollHeight; }
async function ask(task,q){ if(busy) return; if(task==='idea'&&!q){ q=prompt('What should the radio do? (for example: “save 3 favorite stations”, “scan for the next strong station”, “blink the LED on pin 13 in stereo”)'); if(!q) return; }
  const H=evalHW(); const lastSer=($('aSer')||{}).textContent||'';
  const req={explain:'Explain how this Arduino radio code works, step by step, for a beginner.',fix:'My virtual radio is not working. Wiring check: power '+(H.pw&&H.gnd?'ok':'missing')+', SDA/SCL '+(H.i2c?'ok':H.swapped?'swapped':'missing')+', antenna '+(H.ant?'ok':'missing')+', headphones '+(H.phones?'ok':'missing')+', buttons '+(H.up&&H.dn?'ok':'missing')+', USB '+(H.usb?'plugged':'unplugged')+'. Serial Monitor shows: '+lastSer.slice(-400)+'. Tell me what to fix (wiring or code).',idea:'Change the code to add this feature, and give the complete sketch: '+q}[task]||q;
  try{ window.RRXP&&RRXP.award('buddy'); }catch(e){} buddyLog.push({role:'user',content:req,show:{explain:'💡 Explain this code',fix:'🐞 Why isn\'t it working?',idea:'✨ Add a feature: '+q}[task]||q}); busy=true; drawBuddy();
  let r=null; try{ r=await fetch(SRV+'/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'code',task:'lang',lang:'arduino',ask:req,code:{code:$('aCode').value},history:buddyLog.slice(-5,-1).map(m=>({role:m.role,content:m.content.slice(0,3000)}))})}).then(x=>x.json()); }catch(e){}
  busy=false; const t=r&&r.reply?r.reply:'😕 '+((r&&r.err)||'Code Buddy could not be reached. Try again.'); const m=t.match(/```[\w+#-]*\s*\n([\s\S]*?)```/); buddyLog.push({role:'assistant',content:t,code:m&&/void\s+setup\s*\(/.test(m[1])?m[1].replace(/\s+$/,'')+'\n':null}); drawBuddy(); }
window.ARDLAB={render,stop,SKETCH};
})();
