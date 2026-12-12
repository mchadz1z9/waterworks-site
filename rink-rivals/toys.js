/* Arcade Rivals Toy Box: little fidget toys you can open from the ✨ palette.
   Bubble wrap, mini piano, drum pad, doodle board, fidget spinner, emoji quiz. Loaded only when opened. */
(function(){ if(window.RRTOYS) return;
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LSg=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, LSs=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
  let AC=null; const ac=()=>{ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); if(AC.state==='suspended') AC.resume(); }catch(e){} return AC; };
  function tone(f,d,type,vol){ const a=ac(); if(!a) return; const o=a.createOscillator(), g=a.createGain(); o.type=type||'sine'; o.frequency.value=f; g.gain.setValueAtTime(vol||.18,a.currentTime); g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+(d||.4)); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime+(d||.4)+.02); }
  function noise(d,vol,hp){ const a=ac(); if(!a) return; const n=a.sampleRate*d, b=a.createBuffer(1,n,a.sampleRate), x=b.getChannelData(0); for(let i=0;i<n;i++) x[i]=(Math.random()*2-1)*(1-i/n); const s=a.createBufferSource(), g=a.createGain(), f=a.createBiquadFilter(); f.type='highpass'; f.frequency.value=hp||1000; s.buffer=b; g.gain.value=vol||.3; s.connect(f).connect(g).connect(a.destination); s.start(); }

  const css=document.createElement('style'); css.textContent=`
  #rrToys{position:fixed;inset:0;z-index:99995;background:#020617d0;backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:12px;font:600 14px system-ui;color:#e2e8f0}
  #rrToys .bx{width:min(640px,100%);max-height:94vh;overflow:auto;background:#0f172a;border:1px solid #6d28d9;border-radius:20px;box-shadow:0 30px 80px #000b;padding:14px}
  #rrToys .rrTabs{display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;margin-bottom:12px;align-items:center;padding-bottom:4px;scrollbar-width:none}
  #rrToys .rrTabs button{border:1px solid #475569;background:#1e293b;color:#fff;border-radius:999px;padding:7px 12px;font:800 13px system-ui;cursor:pointer;white-space:nowrap;flex:0 0 auto;width:auto;height:auto;min-width:0;margin:0}
  #rrToys .rrTabs button.on{background:linear-gradient(135deg,#7c3aed,#db2777);border-color:#fde68a}
  #rrToys .x{margin-left:auto;position:sticky;right:0;flex:0 0 34px!important;background:#334155!important;border-radius:50%!important;width:34px;height:34px;padding:0!important}
  #rrToys .area{min-height:320px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;user-select:none;-webkit-user-select:none;touch-action:manipulation}
  .rrBub{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;width:100%;max-width:440px}
  .rrBub i{aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff9,#7dd3fc55 40%,#0ea5e933);border:1px solid #7dd3fc88;cursor:pointer;transition:transform .08s}
  .rrBub i:active{transform:scale(.9)}.rrBub i.p{background:#1e293b;border-color:#334155;cursor:default;transform:scale(.86)}
  .rrPiano{display:flex;position:relative;height:170px;width:100%;max-width:520px}
  .rrPiano b{flex:1;background:linear-gradient(#fff,#e2e8f0);border:1px solid #94a3b8;border-radius:0 0 8px 8px;color:#475569;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;font:800 11px system-ui;cursor:pointer}
  .rrPiano b.dn{background:linear-gradient(#c4b5fd,#a78bfa)}
  .rrPiano s{position:absolute;top:0;width:6.5%;height:62%;background:linear-gradient(#334155,#0f172a);border-radius:0 0 6px 6px;z-index:2;text-decoration:none;cursor:pointer;color:#94a3b8;font:800 9px system-ui;display:flex;align-items:flex-end;justify-content:center;padding-bottom:4px}
  .rrPiano s.dn{background:#7c3aed}
  .rrDrums{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;width:100%;max-width:420px}
  .rrDrums button{aspect-ratio:1.2;border-radius:16px;border:0;font:900 15px system-ui;color:#fff;cursor:pointer;box-shadow:inset 0 -6px 0 #0004;transition:transform .06s,filter .06s}
  .rrDrums button.dn{transform:scale(.94);filter:brightness(1.5)}
  .rrDoodle{background:#fff;border-radius:14px;touch-action:none;cursor:crosshair;width:100%;max-width:560px;aspect-ratio:16/10}
  .rrSw{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}.rrSw button{width:30px;height:30px;border-radius:50%;border:2px solid #fff3;cursor:pointer}.rrSw button.on{border-color:#fff;transform:scale(1.15)}
  .rrSpin{width:220px;height:220px;cursor:grab;touch-action:none}
  .rrQ{font-size:clamp(40px,10vw,64px);letter-spacing:6px;text-align:center}.rrQo{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;max-width:420px}
  .rrQo button{border:1px solid #475569;background:#1e293b;color:#fff;border-radius:12px;padding:12px;font:800 14px system-ui;cursor:pointer}.rrQo button.ok{background:#15803d;border-color:#4ade80}.rrQo button.no{background:#991b1b;border-color:#f87171}
  .rrMini{color:#94a3b8;font-size:12px;text-align:center}`;
  document.head.appendChild(css);

  const TABS=[['bubble','🫧 Bubble wrap'],['piano','🎹 Piano'],['drums','🥁 Drums'],['doodle','🖍️ Doodle'],['spin','🌀 Spinner'],['quiz','❓ Emoji quiz'],['sounds','🌧️ Sounds'],['beats','🎵 Beats'],['wrapped','🎁 Wrapped']];
  let root=null, cleanup=null;
  function open(tab){ close(); root=document.createElement('div'); root.id='rrToys'; root.innerHTML=`<div class="bx"><div class="rrTabs">${TABS.map(([k,n])=>`<button data-rrt="${k}">${n}</button>`).join('')}<button class="x" aria-label="Close">✕</button></div><div class="area"></div></div>`;
    document.body.appendChild(root); root.onclick=e=>{ if(e.target===root) close(); const t=e.target.closest('[data-rrt]'); if(t) show(t.dataset.rrt); if(e.target.closest('.x')) close(); };
    show(tab||LSg('rrToyTab','bubble')); }
  function close(){ if(cleanup){ cleanup(); cleanup=null; } if(root){ root.remove(); root=null; } }
  addEventListener('keydown',e=>{ if(e.key==='Escape'&&root) close(); });
  function show(t){ if(cleanup){ cleanup(); cleanup=null; } LSs('rrToyTab',t); root.querySelectorAll('[data-rrt]').forEach(b=>b.classList.toggle('on',b.dataset.rrt===t)); const A=root.querySelector('.area'); A.innerHTML=''; (T[t]||T.bubble)(A); }

  const T={
    bubble(A){ let popped=0; const tot=LSg('rrBubTot',0); A.innerHTML=`<div class="rrBub">${'<i></i>'.repeat(48)}</div><div class="rrMini"><span id="rrBubN">0</span> popped · <span id="rrBubT">${tot}</span> all time</div><button class="rrNew" style="border:0;background:#334155;color:#fff;border-radius:10px;padding:7px 14px;font:800 13px system-ui;cursor:pointer">🔄 New sheet</button>`;
      A.querySelector('.rrBub').addEventListener('pointerdown',e=>{ const i=e.target.closest('i'); if(!i||i.classList.contains('p')) return; i.classList.add('p'); popped++; noise(.06,.5,1800+Math.random()*1200); tone(300+Math.random()*200,.05,'square',.04); const n=LSg('rrBubTot',0)+1; LSs('rrBubTot',n); A.querySelector('#rrBubN').textContent=popped; A.querySelector('#rrBubT').textContent=n; if(navigator.vibrate) try{ navigator.vibrate(8); }catch(x){} });
      A.querySelector('.rrNew').onclick=()=>show('bubble'); },
    piano(A){ const W=[['C',261.63,'A'],['D',293.66,'S'],['E',329.63,'D'],['F',349.23,'F'],['G',392,'G'],['A',440,'H'],['B',493.88,'J'],['C',523.25,'K'],['D',587.33,'L'],['E',659.25,';']], B=[[0,277.18,'W'],[1,311.13,'E'],[3,369.99,'T'],[4,415.3,'Y'],[5,466.16,'U'],[7,554.37,'O'],[8,622.25,'P']];
      A.innerHTML=`<div class="rrPiano">${W.map((w,i)=>`<b data-f="${w[1]}" data-k="${w[2]}">${w[0]}<br>${w[2]}</b>`).join('')}${B.map(b=>`<s data-f="${b[1]}" data-k="${b[2]}" style="left:${(b[0]+1)*10-3.25}%">${b[2]}</s>`).join('')}</div><div class="rrMini">Tap the keys or use your keyboard (A S D F G H J K, black keys W E T Y U O P)</div>`;
      const play=el=>{ const f=+el.dataset.f; tone(f,.9,'triangle',.22); tone(f*2,.5,'sine',.05); el.classList.add('dn'); setTimeout(()=>el.classList.remove('dn'),160); };
      A.querySelector('.rrPiano').addEventListener('pointerdown',e=>{ const k=e.target.closest('[data-f]'); if(k) play(k); });
      const kd=e=>{ if(e.repeat) return; const k=e.key.toUpperCase(), el=A.querySelector(`[data-k="${CSS.escape(k)}"]`); if(el){ play(el); e.preventDefault(); } }; addEventListener('keydown',kd); cleanup=()=>removeEventListener('keydown',kd); },
    drums(A){ const P=[['Kick','#ef4444',()=>{ const a=ac(); if(!a) return; const o=a.createOscillator(), g=a.createGain(); o.frequency.setValueAtTime(150,a.currentTime); o.frequency.exponentialRampToValueAtTime(40,a.currentTime+.25); g.gain.setValueAtTime(.8,a.currentTime); g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.3); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime+.32); },'Q'],
      ['Snare','#f97316',()=>{ noise(.18,.5,1500); tone(190,.1,'triangle',.2); },'W'],['Hi-hat','#eab308',()=>noise(.05,.35,7000),'E'],
      ['Clap','#22c55e',()=>{ noise(.03,.5,1200); setTimeout(()=>noise(.03,.5,1200),25); setTimeout(()=>noise(.12,.45,1200),50); },'A'],['Tom','#3b82f6',()=>tone(140,.35,'sine',.5),'S'],['Cowbell','#a855f7',()=>{ tone(560,.25,'square',.06); tone(845,.25,'square',.06); },'D'],
      ['Zap','#ec4899',()=>{ const a=ac(); if(!a) return; const o=a.createOscillator(), g=a.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(1200,a.currentTime); o.frequency.exponentialRampToValueAtTime(80,a.currentTime+.3); g.gain.setValueAtTime(.08,a.currentTime); g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.3); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime+.32); },'Z'],
      ['Crash','#14b8a6',()=>noise(1.1,.3,4000),'X'],['Bass','#6366f1',()=>tone(55,.6,'sawtooth',.18),'C']];
      A.innerHTML=`<div class="rrDrums">${P.map((p,i)=>`<button data-i="${i}" style="background:${p[1]}">${p[0]}<br><small style="opacity:.7">${p[3]}</small></button>`).join('')}</div><div class="rrMini">Tap the pads, or press Q W E / A S D / Z X C</div>`;
      const hit=i=>{ P[i][2](); const b=A.querySelector(`[data-i="${i}"]`); b.classList.add('dn'); setTimeout(()=>b.classList.remove('dn'),90); };
      A.querySelector('.rrDrums').addEventListener('pointerdown',e=>{ const b=e.target.closest('[data-i]'); if(b) hit(+b.dataset.i); });
      const kd=e=>{ if(e.repeat) return; const i=P.findIndex(p=>p[3]===e.key.toUpperCase()); if(i>=0){ hit(i); e.preventDefault(); } }; addEventListener('keydown',kd); cleanup=()=>removeEventListener('keydown',kd); },
    doodle(A){ const C=['#0f172a','#ef4444','#f97316','#eab308','#22c55e','#3b82f6','#a855f7','#ec4899','#ffffff']; let col=C[0], size=6;
      A.innerHTML=`<canvas class="rrDoodle" width="1120" height="700"></canvas><div class="rrSw">${C.map((c,i)=>`<button data-c="${c}" class="${i?'':'on'}" style="background:${c}" aria-label="colour"></button>`).join('')}<button data-s="3" style="background:#334155;color:#fff;font:900 10px system-ui">S</button><button data-s="8" style="background:#334155;color:#fff;font:900 12px system-ui">M</button><button data-s="18" style="background:#334155;color:#fff;font:900 14px system-ui">L</button><button data-clear style="width:auto;padding:0 10px;border-radius:10px;background:#334155;color:#fff;font:800 12px system-ui">🧽 Clear</button><button data-save style="width:auto;padding:0 10px;border-radius:10px;background:#334155;color:#fff;font:800 12px system-ui">💾 Save</button></div>`;
      const cv=A.querySelector('canvas'), g=cv.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,cv.width,cv.height); try{ const old=localStorage.getItem('rrDoodle'); if(old){ const im=new Image(); im.onload=()=>g.drawImage(im,0,0); im.src=old; } }catch(e){}
      let last=null; const pt=e=>{ const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*cv.width,(e.clientY-r.top)/r.height*cv.height]; };
      cv.onpointerdown=e=>{ cv.setPointerCapture(e.pointerId); last=pt(e); g.fillStyle=col; g.beginPath(); g.arc(last[0],last[1],size/2*1.6,0,7); g.fill(); };
      cv.onpointermove=e=>{ if(!last) return; const p=pt(e); g.strokeStyle=col; g.lineWidth=size*1.6; g.lineCap=g.lineJoin='round'; g.beginPath(); g.moveTo(last[0],last[1]); g.lineTo(p[0],p[1]); g.stroke(); last=p; };
      const up=()=>{ if(!last) return; last=null; try{ localStorage.setItem('rrDoodle',cv.toDataURL('image/webp',.6)); }catch(e){} }; cv.onpointerup=cv.onpointercancel=up;
      A.querySelector('.rrSw').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.c){ col=b.dataset.c; A.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x===b)); } if(b.dataset.s) size=+b.dataset.s; if(b.hasAttribute('data-clear')){ g.fillStyle='#fff'; g.fillRect(0,0,cv.width,cv.height); try{ localStorage.removeItem('rrDoodle'); }catch(x){} } if(b.hasAttribute('data-save')){ const a=document.createElement('a'); a.download='my-doodle.png'; a.href=cv.toDataURL('image/png'); a.click(); } }; },
    spin(A){ A.innerHTML=`<canvas class="rrSpin" width="440" height="440"></canvas><div class="rrMini">Flick it to spin! Best: <b id="rrSpB">${LSg('rrSpinBest',0)}</b> spins · This one: <b id="rrSpN">0</b></div>`;
      const cv=A.querySelector('canvas'), g=cv.getContext('2d'); let ang=0, v=0, drag=null, turns=0, run=true;
      const draw=()=>{ g.clearRect(0,0,440,440); g.save(); g.translate(220,220); g.rotate(ang); for(let i=0;i<3;i++){ g.save(); g.rotate(i*2.094); g.fillStyle=['#a855f7','#ec4899','#22d3ee'][i]; g.beginPath(); g.arc(0,-120,62,0,7); g.fill(); g.fillStyle='#0f172a'; g.beginPath(); g.arc(0,-120,30,0,7); g.fill(); g.fillStyle=['#a855f7','#ec4899','#22d3ee'][i]; g.fillRect(-26,-120,52,90); g.restore(); } g.fillStyle='#fde68a'; g.beginPath(); g.arc(0,0,48,0,7); g.fill(); g.fillStyle='#f59e0b'; g.beginPath(); g.arc(0,0,22,0,7); g.fill(); g.restore(); };
      let lt=performance.now(); const loop=t=>{ if(!run) return; const dt=Math.min(.05,(t-lt)/1000); lt=t; if(!drag){ ang+=v*dt; turns+=Math.abs(v*dt)/6.283; v*=Math.pow(.6,dt); if(Math.abs(v)<.05) v=0; } A.querySelector('#rrSpN').textContent=Math.floor(turns); if(v===0&&turns>0){ const b=LSg('rrSpinBest',0); if(Math.floor(turns)>b){ LSs('rrSpinBest',Math.floor(turns)); A.querySelector('#rrSpB').textContent=Math.floor(turns); } } draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      const an=e=>{ const r=cv.getBoundingClientRect(); return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2); };
      cv.onpointerdown=e=>{ cv.setPointerCapture(e.pointerId); drag={a:an(e),t:performance.now(),w:0}; v=0; turns=0; };
      cv.onpointermove=e=>{ if(!drag) return; const a=an(e); let d=a-drag.a; if(d>Math.PI) d-=6.283; if(d<-Math.PI) d+=6.283; const t=performance.now(); drag.w=d/Math.max(.008,(t-drag.t)/1000); ang+=d; drag.a=a; drag.t=t; };
      cv.onpointerup=cv.onpointercancel=()=>{ if(drag){ v=Math.max(-60,Math.min(60,drag.w)); drag=null; } };
      cleanup=()=>{ run=false; }; },
    quiz(A){ const Q=[['🕷️🧑','A spider person'],['❄️👸','An ice queen'],['🦁👑','A lion king'],['🐠🔍','Finding a fish'],['🧸🤠🚀','Toys come to life'],['🍫🏭','A chocolate factory'],['🦖🏝️','Dinosaur island'],['🧙‍♂️💍🌋','A ring and a volcano'],['🚗⚡🏁','Talking race cars'],['🐼🥋','A kung-fu panda'],['👻👻👻🚫','Ghost busting'],['🏠🎈🎈🎈','A house lifted by balloons'],['🐟🧜‍♀️🦀','A mermaid and a crab'],['🤖🌱🚀','A little robot and a plant'],['🐉🧒🔥','Training a dragon'],['🐭👨‍🍳🍲','A rat who cooks']];
      const qs=Q.map(q=>[q[0],q[q.length-1]]); let score=0, n=0; const best=LSg('rrQuizBest',0);
      const next=()=>{ if(n>=8){ A.innerHTML=`<div style="font-size:54px">${score>=6?'🏆':score>=4?'🎉':'🙂'}</div><h3 style="margin:0">You got ${score} / 8</h3><div class="rrMini">Best: ${Math.max(best,score)} / 8</div><button style="border:0;background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff;border-radius:12px;padding:10px 18px;font:900 14px system-ui;cursor:pointer">Play again</button>`; if(score>best) LSs('rrQuizBest',score); A.querySelector('button').onclick=()=>show('quiz'); return; }
        const pool=qs.slice().sort(()=>Math.random()-.5), q=pool[0], opts=[q[1],...pool.slice(1).filter(x=>x[1]!==q[1]).slice(0,3).map(x=>x[1])].sort(()=>Math.random()-.5);
        A.innerHTML=`<div class="rrMini">Question ${n+1} of 8 · Score ${score}</div><div class="rrQ">${q[0]}</div><div class="rrMini">What story do these emoji tell?</div><div class="rrQo">${opts.map(o=>`<button>${esc(o)}</button>`).join('')}</div>`;
        A.querySelector('.rrQo').onclick=e=>{ const b=e.target.closest('button'); if(!b||A.dataset.lock) return; A.dataset.lock=1; const ok=b.textContent===q[1]; if(ok){ score++; tone(660,.15,'triangle'); setTimeout(()=>tone(880,.2,'triangle'),110); } else tone(180,.3,'sawtooth',.08); A.querySelectorAll('.rrQo button').forEach(x=>{ if(x.textContent===q[1]) x.classList.add('ok'); else if(x===b) x.classList.add('no'); }); n++; setTimeout(()=>{ delete A.dataset.lock; next(); },900); }; };
      next(); }
  };
  /* ambient sounds: filtered noise loops */
  T.sounds=A=>{ const a=ac(); const S=[['rain','🌧️ Rain',800,'highpass',.5,0],['ocean','🌊 Ocean',500,'lowpass',.6,.12],['wind','🍃 Wind',400,'bandpass',.5,.07],['fire','🔥 Campfire',2500,'highpass',.25,0],['night','🦗 Night crickets',0,'',0,0]], live={};
    A.innerHTML=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:440px">${S.map(x=>`<button data-s="${x[0]}" style="border:1px solid #475569;background:#1e293b;color:#fff;border-radius:16px;padding:18px 8px;font:800 15px system-ui;cursor:pointer">${x[1]}</button>`).join('')}</div><div class="rrMini">Mix sounds to relax. Tap again to stop.</div>`;
    function start(x){ if(!a) return null; const out=a.createGain(); out.gain.value=0; out.connect(a.destination); out.gain.linearRampToValueAtTime(x[4]||.3,a.currentTime+1);
      if(x[0]==='night'){ const iv=setInterval(()=>{ for(let i=0;i<3;i++) setTimeout(()=>{ const o=a.createOscillator(), g=a.createGain(); o.frequency.value=4200+Math.random()*400; g.gain.setValueAtTime(.025,a.currentTime); g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.05); o.connect(g).connect(out); o.start(); o.stop(a.currentTime+.06); },i*70); },500+Math.random()*400); out.gain.value=1; return {stop(){ clearInterval(iv); out.disconnect(); }}; }
      const n=a.sampleRate*4, b=a.createBuffer(1,n,a.sampleRate), d=b.getChannelData(0); let l=0; for(let i=0;i<n;i++){ const w=Math.random()*2-1; l=x[0]==='ocean'||x[0]==='wind'?(l+.02*w)/1.02:w; d[i]=x[0]==='fire'&&Math.random()<.0008?(Math.random()*2-1)*6:l*(x[0]==='ocean'||x[0]==='wind'?3.5:1); }
      const src=a.createBufferSource(); src.buffer=b; src.loop=true; const f=a.createBiquadFilter(); f.type=x[3]; f.frequency.value=x[2]; src.connect(f).connect(out); src.start();
      let lfo=null; if(x[5]){ lfo=a.createOscillator(); const lg=a.createGain(); lfo.frequency.value=x[5]; lg.gain.value=(x[4]||.3)*.8; lfo.connect(lg).connect(out.gain); lfo.start(); }
      return {stop(){ try{ out.gain.cancelScheduledValues(a.currentTime); out.gain.setValueAtTime(out.gain.value,a.currentTime); out.gain.linearRampToValueAtTime(0,a.currentTime+.6); setTimeout(()=>{ try{ src.stop(); lfo&&lfo.stop(); out.disconnect(); }catch(e){} },700); }catch(e){} }}; }
    A.firstChild.onclick=e=>{ const b=e.target.closest('[data-s]'); if(!b) return; const k=b.dataset.s; if(live[k]){ live[k].stop(); delete live[k]; b.style.background='#1e293b'; b.style.borderColor='#475569'; } else { live[k]=start(S.find(x=>x[0]===k)); b.style.background='linear-gradient(135deg,#0e7490,#6d28d9)'; b.style.borderColor='#67e8f9'; } };
    cleanup=()=>{ for(const k in live) live[k].stop(); }; };
  /* chill beats: a tiny step sequencer that plays a mellow loop */
  T.beats=A=>{ const a=ac(); const CH=[[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66],[164.81,196,246.94]]; let step=0, timer=0, bpm=78, on=false;
    A.innerHTML=`<div style="font-size:64px" id="rrBtV">🎧</div><button id="rrBtP" style="border:0;background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff;border-radius:14px;padding:12px 26px;font:900 16px system-ui;cursor:pointer">▶ Play</button><label class="rrMini">Speed <input id="rrBtS" type="range" min="60" max="110" value="78"></label><div class="rrMini">A calm loop to play along with, made live in your browser</div>`;
    const kick=t=>{ const o=a.createOscillator(), g=a.createGain(); o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(40,t+.2); g.gain.setValueAtTime(.5,t); g.gain.exponentialRampToValueAtTime(.001,t+.25); o.connect(g).connect(a.destination); o.start(t); o.stop(t+.26); };
    const hat=(t,v)=>{ const n=a.sampleRate*.04, b=a.createBuffer(1,n,a.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n); const s=a.createBufferSource(), f=a.createBiquadFilter(), g=a.createGain(); f.type='highpass'; f.frequency.value=7000; g.gain.value=v; s.buffer=b; s.connect(f).connect(g).connect(a.destination); s.start(t); };
    const pad=(t,ch,dur)=>{ for(const fq of ch){ const o=a.createOscillator(), g=a.createGain(), f=a.createBiquadFilter(); o.type='triangle'; o.frequency.value=fq; f.type='lowpass'; f.frequency.value=900; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.05,t+.3); g.gain.linearRampToValueAtTime(0,t+dur); o.connect(f).connect(g).connect(a.destination); o.start(t); o.stop(t+dur+.05); } };
    const tick=()=>{ if(!on||!a) return; const t=a.currentTime+.05, s16=60/bpm/4; const bar=Math.floor(step/16)%4, s=step%16; if(s===0) pad(t,CH[bar],s16*16); if(s===0||s===10) kick(t); if(s%2===0) hat(t,s%4===2?.12:.06); if(s===4||s===12) hat(t,.25); if(s%4===0) A.querySelector('#rrBtV').style.transform=`scale(${s===0?1.18:1.08})`; else A.querySelector('#rrBtV').style.transform='scale(1)'; step++; timer=setTimeout(tick,s16*1000); };
    A.querySelector('#rrBtP').onclick=e=>{ on=!on; e.target.textContent=on?'⏸ Pause':'▶ Play'; clearTimeout(timer); if(on){ ac(); tick(); } };
    A.querySelector('#rrBtS').oninput=e=>{ bpm=+e.target.value; };
    cleanup=()=>{ on=false; clearTimeout(timer); }; };
  /* year wrapped: a little story of your year on the site */
  T.wrapped=A=>{ const y=new Date().getFullYear(), J=k=>LSg(k,null);
    const tried=new Set([...(J('rrTried')||[]),...(J('rrRecent')||[])]).size, fav=(J('rrFav')||[]).length, pb=J('rrPB')||{}, pbs=Object.keys(pb).length, ach=Object.keys(J('rrAch3d')||{}).length, stars=(J('rrStars')||[]).length, bub=J('rrBubTot')||0, quiz=J('rrQuizBest')||0, visits=J('rrVisits')||0;
    let coins=null; try{ coins=window.RRCOIN&&RRCOIN.bal; }catch(e){}
    const top=Object.keys(pb).map(k=>k.split('|')[0]).reduce((m,g)=>(m[g]=(m[g]||0)+1,m),{}), fave=Object.entries(top).sort((a,b)=>b[1]-a[1])[0];
    const S=[['🎁',`Your ${y}<br>in Arcade Rivals`,'Tap to see your year'],
      ['🕹️',`You tried <b>${tried}</b> different games`,tried>50?'An explorer! 🧭':tried>15?'You like variety!':'Lots more to discover!'],
      ['🏅',`You set <b>${pbs}</b> personal bests`,fave?`Most bests in: <b>${esc(fave[0])}</b>`:'Go set some records!'],
      ['🪙',coins!=null?`You have <b>${Number(coins).toLocaleString()}</b> coins`:'Coins, coins, coins',fav?`and <b>${fav}</b> favourite games ⭐`:'Tap ☆ on a game to make it a favourite'],
      ['🧊',`<b>${ach}</b> 3D badges · <b>${stars}</b> / 10 hidden stars`,stars<10?'Some stars are still hiding… ⭐':'Star Hunt champion! 🌟'],
      ['🫧',`<b>${bub.toLocaleString()}</b> bubbles popped`,quiz?`Best emoji quiz: <b>${quiz}</b> / 8`:'Try the emoji quiz in the Toy Box!'],
      ['🎉',`Thanks for playing in ${y}!`,`${visits?`Home page visits counted: <b>${visits}</b> · `:''}See you in ${y+1}! 🎆`]];
    let i=0; const draw=()=>{ const s=S[i]; A.innerHTML=`<div style="width:100%;max-width:440px;min-height:300px;border-radius:22px;padding:26px 18px;text-align:center;background:linear-gradient(${140+i*30}deg,#4c1d95,#be185d,#f59e0b);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;cursor:pointer;box-shadow:0 20px 50px #0008"><div style="font-size:72px;animation:rrWr .5s ease-out">${s[0]}</div><div style="font:900 26px system-ui;line-height:1.25">${s[1]}</div><div style="font:700 15px system-ui;color:#fde68a">${s[2]}</div></div><div style="display:flex;gap:6px">${S.map((_,n)=>`<i style="width:${n===i?22:8}px;height:8px;border-radius:9px;background:${n===i?'#fde68a':'#475569'};transition:width .2s"></i>`).join('')}</div><div class="rrMini">${i<S.length-1?'Tap the card for the next one':'Tap to start again'}</div>`;
      A.firstChild.onclick=()=>{ i=(i+1)%S.length; tone(520+i*60,.15,'triangle',.1); draw(); }; };
    if(!document.getElementById('rrWrK')){ const k=document.createElement('style'); k.id='rrWrK'; k.textContent='@keyframes rrWr{from{transform:scale(.3) rotate(-20deg);opacity:0}to{transform:none;opacity:1}}'; document.head.appendChild(k); }
    draw(); };
  window.RRTOYS={open,close};
})();
