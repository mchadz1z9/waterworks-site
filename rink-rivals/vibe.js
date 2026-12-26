/* Arcade Rivals "vibe pack": a tidy dock for the floating buttons, a spotlight carousel and glow on the home page,
   lighter snow, and an optional chill vibe radio (music made in code, off unless you turn it on). */
(function(){ if(window.__rrVibe) return; window.__rrVibe=1;
  const PAGE=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'')||'index';
  const HOME=PAGE==='index'||PAGE==='';
  const HUB=HOME||['more','free-games','market','marketday','league','esports','sports','avatar','studio','code','pranks','cards','runway','live'].includes(PAGE);
  const ls={get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }};
  const css=document.createElement('style'); css.id='rrVibeCss';
  css.textContent=`
  #rrWx{opacity:.4!important}
  .rrDockPill{position:fixed!important;margin:0!important;transition:left .25s,bottom .25s,opacity .2s}
  #rrDockT{position:fixed;z-index:2147482501;width:40px;height:40px;border:0;border-radius:999px;background:rgba(15,23,42,.88);color:#fff;font:900 18px system-ui;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45);display:none}
  #rrVibeB{position:fixed;z-index:2147482500;height:40px;min-width:40px;border:0;border-radius:999px;padding:0 12px;background:rgba(15,23,42,.82);color:#fff;font:800 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45);backdrop-filter:blur(6px);display:flex;align-items:center;gap:6px}
  #rrVibeB.on{background:linear-gradient(135deg,#a855f7,#ec4899);box-shadow:0 0 18px rgba(236,72,153,.6)}
  #rrVibeB .eq{display:none;gap:2px;align-items:flex-end;height:14px}#rrVibeB.on .eq{display:flex}#rrVibeB .eq i{width:3px;background:#fff;border-radius:2px;animation:rrEq .8s ease-in-out infinite}#rrVibeB .eq i:nth-child(2){animation-delay:.2s}#rrVibeB .eq i:nth-child(3){animation-delay:.4s}
  @keyframes rrEq{0%,100%{height:4px}50%{height:14px}}
  ${HOME?`
  .hero{position:relative;background:linear-gradient(160deg,rgba(9,13,28,.86),rgba(18,10,36,.82))!important;border:1px solid rgba(255,255,255,.09);border-radius:26px;padding:16px!important;margin:12px 0 16px!important;box-shadow:0 20px 60px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);overflow:hidden;text-align:left!important}
  .hero::before{content:'';position:absolute;inset:-40%;background:conic-gradient(from 0deg,transparent,rgba(168,85,247,.16),transparent,rgba(14,165,233,.14),transparent,rgba(236,72,153,.14),transparent);animation:rrSpinBg 18s linear infinite;pointer-events:none;z-index:0}
  .hero>*{position:relative;z-index:1}
  @keyframes rrSpinBg{to{transform:rotate(360deg)}}
  .hero #ticket{display:block;margin:12px 0 0!important;border-radius:16px!important;max-width:none!important}
  .hero .cta{display:flex!important;flex-wrap:wrap;gap:8px;justify-content:flex-start!important;margin-top:12px!important}
  .hero .cta .btn{transition:transform .15s,box-shadow .15s}.hero .cta .btn:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(0,0,0,.45)}
  #rrFeat{margin:12px 0 0!important;background:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.1)!important;border-radius:16px!important;padding:10px 14px!important;font-size:14px!important;box-shadow:none!important;backdrop-filter:none!important}
  #rrFeat a,#rrFeat button{font-size:14px!important}
  #rrSpot{position:relative;border-radius:20px;overflow:hidden;min-height:230px;display:grid}
  #rrSpot .sl{grid-area:1/1;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:center;gap:10px;padding:26px 28px;border-radius:20px;opacity:0;transform:scale(.985);transition:opacity .7s,transform .7s;pointer-events:none}
  #rrSpot .sl.on{opacity:1;transform:none;pointer-events:auto}
  #rrSpot .ey{font:800 12px system-ui;letter-spacing:.18em;color:rgba(255,255,255,.8);text-transform:uppercase}
  #rrSpot h2{margin:6px 0 8px;font:900 clamp(30px,4.6vw,54px)/1.02 system-ui,sans-serif;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.45)}
  #rrSpot p{margin:0 0 16px;font:500 16px/1.45 system-ui,sans-serif;color:rgba(255,255,255,.88);max-width:520px}
  #rrSpot .go{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#0b1020;border-radius:999px;padding:12px 22px;font:900 16px system-ui;text-decoration:none;box-shadow:0 10px 30px rgba(0,0,0,.35);transition:transform .15s}#rrSpot .go:hover{transform:scale(1.05)}
  #rrSpot .art{font-size:clamp(90px,13vw,170px);text-align:center;filter:drop-shadow(0 18px 30px rgba(0,0,0,.45));animation:rrFloat 4s ease-in-out infinite}
  @keyframes rrFloat{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-12px) rotate(3deg)}}
  #rrSpot .dots{position:absolute;right:18px;bottom:14px;display:flex;gap:6px;z-index:2}#rrSpot .dots b{width:9px;height:9px;border-radius:999px;background:rgba(255,255,255,.4);cursor:pointer;transition:width .3s,background .3s}#rrSpot .dots b.on{width:26px;background:#fff}
  @media(max-width:640px){#rrSpot .sl{grid-template-columns:1fr;padding:20px}#rrSpot .art{position:absolute;right:6px;top:4px;font-size:64px;opacity:.35}#rrSpot{min-height:250px}#rrSpot h2{font-size:28px}#rrSpot p{font-size:14px}}
  main a.card,main .fgrid>a,main .grid>a,main .tile{transition:transform .18s ease,box-shadow .18s ease,filter .18s ease!important}
  main a.card:hover,main .fgrid>a:hover,main .grid>a:hover,main .tile:hover{transform:translateY(-6px) scale(1.03)!important;box-shadow:0 16px 34px rgba(0,0,0,.55),0 0 0 2px rgba(255,255,255,.18),0 0 26px rgba(168,85,247,.45)!important;filter:brightness(1.08) saturate(1.1);z-index:2}
  .sec .sh h2,.sh h2{background:linear-gradient(90deg,#fff 30%,#c4b5fd 70%,#f0abfc);-webkit-background-clip:text;background-clip:text;color:transparent!important}
  /* (no rise-in on sections: this file loads after the page shows, so it made them vanish and come back) */
  `:''}`;
  (document.head||document.documentElement).appendChild(css);
  /* ---------- the dock: one tidy row for all the floating buttons, bottom-left ---------- */
  const DOCK=['rrPhotoB','rrEmoB','rrSceneB','rrVibeB','rrSndB','rrFavB','rrpF','rrRpB','rrMtB','rrCoin','rrAcctB'];
  let dockOpen=false;
  function dock(){ const side=document.getElementById('rrSide'), sw=side&&getComputedStyle(side).display!=='none'&&side.getBoundingClientRect().height>300?Math.min(side.offsetWidth,80):0;
    const narrow=innerWidth<700, navH=narrow?64:0, y=12+navH;
    let tg=document.getElementById('rrDockT'); if(!tg){ tg=document.createElement('button'); tg.id='rrDockT'; tg.title='More buttons'; tg.textContent='⋯'; tg.onclick=()=>{ dockOpen=!dockOpen; dock(); }; document.body.appendChild(tg); }
    const els=DOCK.map(id=>document.getElementById(id)).filter(e=>e&&!e.hidden&&getComputedStyle(e).display!=='none');
    if(narrow){ /* phones: coins stay out, everything else folds into the ⋯ button and pops up as a column */
      tg.style.display='block'; tg.style.left='12px'; tg.style.bottom=y+'px'; tg.textContent=dockOpen?'✕':'⋯'; let up=y+48;
      for(const e of els){ e.classList.add('rrDockPill'); e.style.setProperty('margin-left','0','important'); e.style.setProperty('margin-right','0','important'); e.style.right='auto'; e.style.top='auto';
        if(e.id==='rrCoin'){ e.style.left='60px'; e.style.bottom=(y+3)+'px'; e.style.visibility=''; continue; }
        e.style.left='12px'; e.style.bottom=up+'px'; e.style.visibility=dockOpen?'':'hidden'; e.style.opacity=dockOpen?'1':'0'; up+=(e.offsetHeight||40)+8; }
      const acct=document.getElementById('rrAcctB'); if(acct&&!acct.dataset.short){ acct.dataset.short=1; acct.dataset.full=acct.innerHTML; acct.textContent='👤 Save'; } }
    else { tg.style.display='none'; let x=sw+12; for(const e of els){ e.classList.add('rrDockPill'); e.style.setProperty('margin-left','0','important'); e.style.setProperty('margin-right','0','important'); e.style.visibility=''; e.style.opacity=''; e.style.left=x+'px'; e.style.top='auto'; e.style.right='auto'; e.style.bottom=y+'px'; x+=e.offsetWidth+8; }
      const acct=document.getElementById('rrAcctB'); if(acct&&acct.dataset.short){ acct.innerHTML=acct.dataset.full; delete acct.dataset.short; } }
    document.documentElement.classList.add('rrDockOn');
    const t=document.getElementById('rrCoinT'); if(t){ t.style.left=(sw+12)+'px'; t.style.top='auto'; t.style.bottom=(y+(narrow?50:52))+'px'; } }
  /* ---------- vibe radio: chill lo-fi beats generated live (no downloads) ---------- */
  let AC=null, master=null, timer=null, step=0, nextT=0;
  const CH=[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,53,59]];   /* Cmaj7, Am7, Fmaj7, G7 (MIDI notes) */
  const mf=n=>440*Math.pow(2,(n-69)/12);
  function startRadio(){ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); if(AC.state==='suspended') AC.resume(); }catch(e){ return; }
    if(timer) return; master=AC.createGain(); master.gain.value=.0; master.gain.linearRampToValueAtTime(.55,AC.currentTime+1.5); const lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2400; master.connect(lp).connect(AC.destination); master._lp=lp;
    /* vinyl crackle */ const nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate), d=nb.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()<.0015?(Math.random()*2-1)*.6:(Math.random()*2-1)*.012; const cr=AC.createBufferSource(); cr.buffer=nb; cr.loop=true; const cg=AC.createGain(); cg.gain.value=.35; cr.connect(cg).connect(master); cr.start(); master._cr=cr;
    step=0; nextT=AC.currentTime+.1; timer=setInterval(sched,50); }
  function stopRadio(){ if(timer){ clearInterval(timer); timer=null; } if(master&&AC){ const m=master; m.gain.cancelScheduledValues(AC.currentTime); m.gain.setValueAtTime(m.gain.value,AC.currentTime); m.gain.linearRampToValueAtTime(0,AC.currentTime+.6); setTimeout(()=>{ try{ m._cr.stop(); m.disconnect(); }catch(e){} },800); master=null; } }
  const BEAT=60/78/2;   /* 78 bpm, eighth notes, a little swing */
  function sched(){ while(nextT<AC.currentTime+.3){ play(step,nextT+(step%2?BEAT*.12:0)); nextT+=BEAT; step=(step+1)%64; } }
  function env(g,t,a,peak,dec){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(.0001,t+a+dec); }
  function play(s,t){ if(!master) return; const bar=Math.floor(s/16)%4, st=s%16;
    if(st===0||st===10){ const o=AC.createOscillator(), g=AC.createGain(); o.frequency.setValueAtTime(110,t); o.frequency.exponentialRampToValueAtTime(42,t+.25); env(g,t,.005,.9,.35); o.connect(g).connect(master); o.start(t); o.stop(t+.45); }
    if(st===4||st===12){ const b=AC.createBuffer(1,AC.sampleRate*.25,AC.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3); const n=AC.createBufferSource(), f=AC.createBiquadFilter(), g=AC.createGain(); n.buffer=b; f.type='bandpass'; f.frequency.value=1800; g.gain.value=.35; n.connect(f).connect(g).connect(master); n.start(t); }
    if(st%2===0){ const b=AC.createBuffer(1,AC.sampleRate*.05,AC.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,4); const n=AC.createBufferSource(), f=AC.createBiquadFilter(), g=AC.createGain(); n.buffer=b; f.type='highpass'; f.frequency.value=7000; g.gain.value=st%4?.06:.1; n.connect(f).connect(g).connect(master); n.start(t); }
    if(st===0){ for(const nn of CH[bar]){ for(const det of [-6,6]){ const o=AC.createOscillator(), g=AC.createGain(), f=AC.createBiquadFilter(); o.type='triangle'; o.frequency.value=mf(nn); o.detune.value=det; f.type='lowpass'; f.frequency.value=900; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.045,t+.4); g.gain.setValueAtTime(.045,t+BEAT*14); g.gain.linearRampToValueAtTime(0,t+BEAT*16); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t+BEAT*16+.05); } } }
    if(st===0||st===6||st===8||st===14){ const o=AC.createOscillator(), g=AC.createGain(); o.type='sine'; o.frequency.value=mf(CH[bar][0]-12); env(g,t,.01,.38,BEAT*1.8); o.connect(g).connect(master); o.start(t); o.stop(t+BEAT*2); }
    if((st===2||st===7||st===11)&&Math.random()<.7){ const sc=[0,2,4,7,9,12,14], nn=CH[bar][0]+12+sc[Math.floor(Math.random()*sc.length)], o=AC.createOscillator(), g=AC.createGain(); o.type='sine'; o.frequency.value=mf(nn); env(g,t,.01,.08,BEAT*2.5); o.connect(g).connect(master); o.start(t); o.stop(t+BEAT*3); } }
  function radioBtn(){ if(!HUB||document.getElementById('rrVibeB')) return; const b=document.createElement('button'); b.id='rrVibeB'; b.title='Vibe radio: chill music while you browse'; b.innerHTML='🎵<span class="eq"><i></i><i></i><i></i></span>'; document.body.appendChild(b);
    const set=on=>{ b.classList.toggle('on',on); ls.set('rrVibe',on); on?startRadio():stopRadio(); dock(); };
    b.onclick=()=>set(!b.classList.contains('on'));
    if(ls.get('rrVibe',false)){ b.classList.add('on'); const go=()=>{ startRadio(); removeEventListener('pointerdown',go); removeEventListener('keydown',go); }; addEventListener('pointerdown',go); addEventListener('keydown',go); } }
  /* ---------- home: spotlight carousel at the top of the hero ---------- */
  const SPOT=[
    {h:'city',ey:'🌍 Rival World',t:'One city. Every game.',p:'Drive through Rival City and walk into the hockey arena, the arcade, the docks and 50 more places, each with its own game.',a:'🏙️',bg:'linear-gradient(135deg,#0ea5e9,#6366f1 55%,#a855f7)'},
    {h:'rivalski',ey:'⛷️ New',t:'Rival Ski',p:'Corks, rodeos, grabs and rails on a real mountain. Slopestyle, Big Air and Superpipe.',a:'🎿',bg:'linear-gradient(135deg,#38bdf8,#818cf8 60%,#c084fc)'},
    {h:'./#pk',ey:'🎮 <span class="rrGN">200+</span> games',t:'Play anything.',p:'Our own games, made right here: 3D, racing, shooters, sports, puzzles and more, with a search that finds what you want.',a:'🎮',bg:'linear-gradient(135deg,#f97316,#ec4899 60%,#8b5cf6)'},
    {h:'br',ey:'🌪️ Battle royale',t:'Storm Royale',p:'Drop in, loot up, build fast and be the last one standing.',a:'🌪️',bg:'linear-gradient(135deg,#7c3aed,#db2777 60%,#f59e0b)'},
    {h:'market',ey:'📈 Rival Market',t:'Buy a whole team.',p:'Trade real teams with coins, become the owner and collect dividends every day.',a:'👑',bg:'linear-gradient(135deg,#16a34a,#0d9488 55%,#eab308)'},
    {h:'nights',ey:'🔥 Co-op survival',t:'Rival Nights',p:'Keep the campfire burning in a 3D forest. Survive the night with your friends.',a:'🌲',bg:'linear-gradient(135deg,#14532d,#9a3412 60%,#f97316)'},
    {h:'code',ey:'💻 Make your own',t:'Rival Code',p:'Write your own game, send it in, and if it\'s approved the whole school can play it.',a:'🧑‍💻',bg:'linear-gradient(135deg,#0f766e,#2563eb 60%,#7c3aed)'}];
  function spotlight(){ const hero=document.querySelector('.hero'), ph=document.getElementById('rrSpot'); if(!hero||(ph&&!ph.hasAttribute('data-ph'))) return; const box=document.createElement('div'); box.id='rrSpot';
    box.innerHTML=SPOT.map((s,i)=>`<div class="sl${i?'':' on'}" style="background:${s.bg}"><div><div class="ey">${s.ey}</div><h2>${s.t}</h2><p>${s.p}</p><a class="go" href="${s.h}">▶ Play now</a></div><div class="art">${s.a}</div></div>`).join('')+`<div class="dots">${SPOT.map((s,i)=>`<b data-i="${i}" class="${i?'':'on'}"></b>`).join('')}</div>`;
    if(ph) ph.replaceWith(box); else hero.insertBefore(box,hero.firstChild); let cur=0, t=0; const show=i=>{ cur=(i+SPOT.length)%SPOT.length; box.querySelectorAll('.sl').forEach((e,k)=>e.classList.toggle('on',k===cur)); box.querySelectorAll('.dots b').forEach((e,k)=>e.classList.toggle('on',k===cur)); };
    box.querySelector('.dots').onclick=e=>{ const d=e.target.closest('[data-i]'); if(d){ show(+d.dataset.i); t=0; } };
    let sx=null; box.addEventListener('pointerdown',e=>{ sx=e.clientX; }); box.addEventListener('pointerup',e=>{ if(sx!=null&&Math.abs(e.clientX-sx)>40){ show(cur+(e.clientX<sx?1:-1)); t=0; } sx=null; });
    let paused=false; box.onmouseenter=()=>paused=true; box.onmouseleave=()=>paused=false; setInterval(()=>{ if(paused||document.hidden) return; if(++t>=7){ t=0; show(cur+1); } },1000);
    { const gn=()=>{ const n=document.querySelectorAll('#pk a.card').length; if(n<20) return; document.querySelectorAll('.rrGN').forEach(e=>e.textContent=(Math.floor(n/100)*100).toLocaleString()+'+'); }; gn(); addEventListener('rr-hosted',gn); }
    /* the old hero text and spotlight are replaced by the carousel */ for(const sel of ['.eyebrow','h1','p','#spot']){ const e=hero.querySelector(':scope > '+sel); if(e) e.style.display='none'; } }
  function feat(){ const f=document.getElementById('rrFeat'), sp=document.getElementById('rrSpot'); if(f&&sp&&f.previousElementSibling!==sp) sp.after(f); }
  function sceneBtn(){ if(!HUB||document.getElementById('rrSceneB')) return; const b=document.createElement('button'); b.id='rrSceneB'; b.title='Change the background vibe'; b.textContent='🌆';
    b.style.cssText='position:fixed;z-index:2147482500;width:40px;height:40px;border:0;border-radius:999px;background:rgba(15,23,42,.82);color:#fff;font-size:18px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45)';
    b.onclick=()=>{ if(window.RRSCENE) RRSCENE.picker(); else { const s=document.createElement('script'); s.src='scenes.js'; s.onload=()=>RRSCENE.picker(); document.head.appendChild(s); } }; document.body.appendChild(b); }
  /* the backup address: same site on a second domain, in case the main one is ever down or blocked */
  const BACKUP='arcade-rivals.pages.dev';
  function backup(){ if(location.hostname===BACKUP){ if(!sessionStorage.getItem('rrBkSeen')){ sessionStorage.setItem('rrBkSeen','1'); const t=document.createElement('div'); t.style.cssText='position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483000;background:#0f172a;border:1px solid #22c55e;color:#fff;border-radius:12px;padding:9px 14px;font:700 14px system-ui'; t.textContent='🔁 You are on the Arcade Rivals backup address. Everything works the same!'; document.body.appendChild(t); setTimeout(()=>t.remove(),6000); } return; }
    if(!HOME) return; const cta=document.querySelector('.hero .cta'); if(!cta||document.getElementById('rrBkB')) return; const b=document.createElement('button'); b.id='rrBkB'; b.className='btn ghost'; b.type='button'; b.textContent='🔁 Backup address';
    b.onclick=()=>{ const u='https://'+BACKUP; (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>alert('Copied! Save this in case Arcade Rivals ever stops loading:\n\n'+u+'\n\nIt has all the same games. Log in with your account there to keep your progress.')).catch(()=>prompt('Save this backup address:',u)); }; cta.appendChild(b); }
  function boot(){ radioBtn(); sceneBtn(); backup(); if(HOME){ spotlight(); feat(); setInterval(feat,2000); } dock(); setInterval(dock,1500); addEventListener('resize',dock); }
  /* the home page's top parts go in right away so nothing slides around after the first paint; the rest can wait a moment */
  const early=()=>{ if(HOME){ try{ spotlight(); backup(); feat(); }catch(e){} } };
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',()=>{ early(); setTimeout(boot,300); }); else { early(); setTimeout(boot,300); }
})();
