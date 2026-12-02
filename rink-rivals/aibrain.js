/* Rival AI brain: long-term memory (saved in this browser) + the game tester that test-drives what the AI makes */
(function(){
  /* ---------------- memory ---------------- */
  const K='rrAIMemory';
  const load=()=>{ try{ const v=JSON.parse(localStorage.getItem(K)||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } };
  const store=v=>{ try{ localStorage.setItem(K,JSON.stringify(v.slice(-40))); }catch(e){} };
  /* never keep private stuff, even if the AI suggests it */
  const PRIV=/@|\d{3}[-. ]?\d{3,4}|\b(password|passcode|address|street|phone|school|years? old|i'?m \d|age \d|birthday|last name)\b/i;
  const norm=t=>String(t||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').trim();
  const RRMEM={
    list:load,
    notes:()=>load().slice(-15).map(x=>x.t),
    add(t){ t=String(t||'').replace(/\s+/g,' ').trim().slice(0,140); if(t.length<4||PRIV.test(t)) return false; const L=load(), n=norm(t);
      if(L.some(x=>{ const m=norm(x.t); return m===n||m.includes(n)||n.includes(m); })) return false; L.push({t,ts:Date.now()}); store(L);
      try{ RRMEM.onchange&&RRMEM.onchange(); }catch(e){} return true; },
    del(i){ const L=load(); L.splice(i,1); store(L); },
    clear(){ store([]); },
    /* a friendly panel that shows what the AI remembers, with forget buttons */
    panel(){ document.getElementById('rrMemP')&&document.getElementById('rrMemP').remove();
      const P=document.createElement('div'); P.id='rrMemP';
      P.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#0008;display:flex;align-items:center;justify-content:center;font:14px system-ui,sans-serif';
      const draw=()=>{ const L=load(); P.innerHTML=`<div style="background:#111827;color:#e5e7eb;border:1px solid #ffffff22;border-radius:16px;padding:18px;width:min(440px,92vw);max-height:80vh;overflow:auto;box-shadow:0 20px 60px #000a">
        <h3 style="margin:0 0 4px">🧠 What the AI remembers</h3><p style="margin:0 0 12px;color:#9ca3af;font-size:12.5px">It learns what you like and what you're building, so next time it already knows. This is saved only on this device. It never saves names, ages, schools or addresses.</p>
        ${L.length?L.map((x,i)=>`<div style="display:flex;gap:8px;align-items:center;padding:7px 9px;border-radius:9px;background:#ffffff0d;margin-bottom:6px"><span style="flex:1">${x.t.replace(/[<>&]/g,'')}</span><button data-d="${i}" title="Forget" style="border:0;background:none;cursor:pointer;font-size:15px">🗑️</button></div>`).join(''):'<p style="color:#9ca3af">Nothing yet. Chat with the AI and it will start remembering.</p>'}
        <div style="display:flex;gap:8px;margin-top:12px"><input id="rrMemIn" placeholder="Teach it something (e.g. I like racing games)" style="flex:1;padding:8px 10px;border-radius:9px;border:1px solid #ffffff22;background:#0b1020;color:inherit"><button data-a="add" style="padding:8px 12px;border-radius:9px;border:0;background:#7c3aed;color:#fff;font-weight:700;cursor:pointer">Add</button></div>
        <div style="display:flex;gap:8px;margin-top:10px;justify-content:space-between">${L.length?'<button data-a="clear" style="padding:7px 12px;border-radius:9px;border:0;background:#ef444433;color:#fca5a5;cursor:pointer">Forget everything</button>':'<span></span>'}<button data-a="close" style="padding:7px 14px;border-radius:9px;border:0;background:#ffffff1a;color:inherit;cursor:pointer">Done</button></div></div>`; };
      P.onclick=e=>{ if(e.target===P) return P.remove(); const d=e.target.closest('[data-d]'), a=e.target.closest('[data-a]');
        if(d){ RRMEM.del(+d.dataset.d); draw(); } else if(a){ const k=a.dataset.a; if(k==='close') P.remove(); if(k==='clear'&&confirm('Make the AI forget everything it remembers about you?')){ RRMEM.clear(); draw(); } if(k==='add'){ const v=P.querySelector('#rrMemIn').value; if(RRMEM.add(v)) draw(); else alert('That one can\'t be saved (it is too short, already saved, or looks private).'); } } };
      draw(); document.body.appendChild(P); }
  };
  /* saved chat logs, so the AI and you can pick up where you left off */
  RRMEM.chat={ get(k){ try{ const v=JSON.parse(localStorage.getItem('rrAIChat:'+k)||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } },
    set(k,L,n=30){ for(let m=n;m>=4;m=m>>1){ try{ localStorage.setItem('rrAIChat:'+k,JSON.stringify(L.slice(-m))); return; }catch(e){} } } };
  window.RRMEM=RRMEM;

  /* ---------------- game tester ----------------
     PROBE runs inside the game (first script on the page). It watches for errors, then test-drives the game:
     clicks Play, presses the movement keys, and checks the screen really draws, the player moves,
     and (for Rival 3D games) that the player bumps into things instead of walking through them. */
  const PROBE=`/*rrprobe*/(()=>{ if(window.__rrProbe) return; window.__rrProbe=1; const rep={errs:[],warn:[],info:[]}; let raf=0;
const oraf=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=f=>{ raf++; return oraf(f); };
const ogc=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ const r=ogc.call(this,t,...a); if(r) this.__rrCtx=String(t); return r; };
addEventListener('error',e=>{ if(e.message) rep.errs.push(String(e.message).slice(0,200)); },true);
addEventListener('unhandledrejection',e=>{ const r=e.reason; rep.errs.push('Promise error: '+String(r&&r.message||r).slice(0,200)); });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tgt=()=>{ const a=document.activeElement; return a&&a!==document.documentElement?a:document.body; };
const KEYS={Space:' ',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Enter:'Enter'};
const key=async(code,ms)=>{ const k=KEYS[code]||(code.startsWith('Key')?code.slice(3).toLowerCase():code); const o={code,key:k,keyCode:k===' '?32:k.length===1?k.toUpperCase().charCodeAt(0):({ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,Enter:13})[k]||0,bubbles:true,cancelable:true}; const t=tgt(); t.dispatchEvent(new KeyboardEvent('keydown',o)); await sleep(ms); t.dispatchEvent(new KeyboardEvent('keyup',o)); };
const click=(el,x,y)=>{ for(const ty of ['pointerdown','mousedown','pointerup','mouseup','click']){ try{ el.dispatchEvent(new (ty[0]==='p'?PointerEvent:MouseEvent)(ty,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,pointerType:'mouse'})); }catch(e){} } };
const vis=el=>{ const r=el.getBoundingClientRect(), s=getComputedStyle(el); return r.width>2&&r.height>2&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05; };
const look2d=()=>{ const out=[]; for(const c of document.querySelectorAll('canvas')){ if(c.__rrCtx!=='2d'||!c.width||!c.height) continue; try{ const g=ogc.call(c,'2d'); const set=new Set(); let sig=0; for(let i=1;i<10;i++) for(let j=1;j<10;j++){ const d=g.getImageData(Math.floor(c.width*i/10),Math.floor(c.height*j/10),1,1).data; const v=d[0]<<16|d[1]<<8|d[2]; set.add(v); sig=(sig*31+v+d[3])|0; } out.push({colors:set.size,sig}); }catch(e){} } return out; };
const r3=()=>window.__R3&&window.__R3.game?window.__R3:null;
const P=c=>{ try{ const p=c.pos(); return {x:p.x,y:p.y,z:p.z}; }catch(e){ return null; } };
(async()=>{ await sleep(900);
  const before=look2d(); const R=r3(); const startPos=R?R.ctrls.map(P):[];
  /* press Play / Start like a player would */
  const btn=[...document.querySelectorAll('button,[role=button],.btn,a')].filter(vis).find(b=>/\\b(play|start|begin|go|ready|new game|let'?s go)\\b/i.test(b.textContent||''));
  if(btn){ const r=btn.getBoundingClientRect(); click(btn,r.left+r.width/2,r.top+r.height/2); rep.info.push('clicked '+(btn.textContent||'').trim().slice(0,20)); await sleep(400); }
  const cv=[...document.querySelectorAll('canvas')].filter(vis).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
  if(cv&&cv.__rrCtx==='2d'){ const r=cv.getBoundingClientRect(); click(cv,r.left+r.width/2,r.top+r.height/2); try{ cv.focus(); }catch(e){} await sleep(200); }
  const p0=R?R.ctrls.map(P):[];
  for(const k of ['KeyW','ArrowUp']) await key(k,450);
  for(const k of ['KeyD','ArrowRight','Space','KeyA','ArrowLeft','KeyS','ArrowDown']) await key(k,200);
  await sleep(600);
  const after=look2d(), R2=r3();
  /* ---- checks ---- */
  const hasStuff=[...document.querySelectorAll('canvas,svg,img,button,input,h1,h2,h3,p,div')].some(e=>vis(e)&&(e.tagName==='CANVAS'||e.tagName==='SVG'||e.tagName==='IMG'||(e.textContent||'').trim().length>1));
  if(!hasStuff) rep.warn.push('The screen is empty: nothing shows up when the game starts.');
  after.forEach((a,i)=>{ const b=before[i]; if(a.colors<=1&&(!b||b.colors<=1)) rep.warn.push('The game canvas stays one flat color, so nothing is being drawn on it (check the draw code and that the game loop runs).'); });
  const gl=[...document.querySelectorAll('canvas')].some(c=>/webgl/.test(c.__rrCtx||''));
  if((gl||after.length)&&raf<5) rep.warn.push('The game loop is not running (requestAnimationFrame was barely called), so the game is frozen.');
  if(R2){ const g=R2.game; try{ if(g.renderer&&g.renderer.info&&g.renderer.info.render.calls===0&&!g.paused) rep.warn.push('The 3D scene draws nothing: the camera might be inside something or pointing at nothing.'); }catch(e){}
    let meshes=0; try{ g.scene.traverse(o=>{ if(o.isMesh||o.isInstancedMesh) meshes++; }); }catch(e){}
    R2.ctrls.forEach((c,i)=>{ const a=p0[i], b=P(c);
      if(c.colliders===0&&meshes>12) rep.warn.push('The player ('+c.kind+') has no colliders, so they can walk straight through walls and objects. Call R3.solid(game, mesh) on every wall, building, crate and obstacle (or pass their colliders to R3.'+c.kind+').');
      if(b&&(!isFinite(b.x)||!isFinite(b.y)||!isFinite(b.z))) rep.warn.push('The player position became NaN (not a number) after moving: some math divides by zero or uses an undefined value.');
      else if(b&&b.y<-60) rep.warn.push('The player fell through the world (y = '+b.y.toFixed(0)+'): the ground or platforms are missing under them.');
      else if(a&&b&&!g.paused&&Math.hypot(b.x-a.x,b.z-a.z)<0.05) rep.warn.push('Pressing W / arrow keys does not move the player ('+c.kind+').'); }); }
  rep.raf=raf; rep.errs=[...new Set(rep.errs)].slice(0,6); rep.warn=[...new Set(rep.warn)].slice(0,4);
  try{ parent.postMessage({rrprobe:1,rep},'*'); }catch(e){} })(); })();`;
  /* wait for the probe in a given frame window */
  const listen=(win,ms=14000)=>new Promise(res=>{ let done=false; const h=e=>{ if(e.source!==win||!e.data||e.data.rrprobe!==1) return; fin(e.data.rep); };
    const fin=r=>{ if(done) return; done=true; removeEventListener('message',h); res(r||{errs:[],warn:['The game took too long to start (over '+Math.round(ms/1000)+' seconds) or froze.'],timeout:true}); };
    addEventListener('message',h); setTimeout(()=>fin(null),ms); });
  window.RRTEST={PROBE,listen};
})();
