/* Arcade Rivals backdrops: neon scenes drawn in code. The home page animates them; game pages get a still frame (costs the game nothing).
   Pick one with the 🌆 button. "arcade" keeps the original 3D arcade lobby (lobby3d.js). */
(function(){ if(window.RRSCENE) return;
  const LIST=[['city','🌆','Neon City'],['grid','🟦','Cyber Grid'],['galaxy','🌌','Galaxy'],['sunset','🌴','Neon Sunset'],['arcade','🕹️','Arcade']];
  const get=()=>{ try{ return localStorage.getItem('rrScene')||'city'; }catch(e){ return 'city'; } };
  let cur=get(); if(!LIST.some(l=>l[0]===cur)) cur='city';
  const R=(s=>()=>{ s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5>>>0; let t=Math.imul(s^s>>>7,61|s)^s; return ((t^t>>>14)>>>0)/4294967296; });
  /* ---------- the scenes: each draws one frame at time t (seconds) on a W×H 2D context ---------- */
  const cache={};
  function prep(name,W,H){ const k=name+W+'x'+H; if(cache[k]) return cache[k]; const r=R(7), o={};
    o.stars=Array.from({length:Math.round(W*H/2600)},()=>({x:r()*W,y:r()*H,s:r()*1.6+.3,p:r()*6.28,l:r()}));
    if(name==='city'){ const hz=H*.62; o.hz=hz; const b=[]; let x=-20; while(x<W+40){ const w=24+r()*70, h=H*(.08+r()*.3)*(1-Math.abs(x/W-.5)*.6), win=[]; for(let yy=hz-h+8;yy<hz-6;yy+=9) for(let xx=x+5;xx<x+w-5;xx+=8) if(r()<.32) win.push([xx,yy,['#22d3ee','#f472b6','#fde047','#a78bfa'][Math.floor(r()*4)],r()*6.28]); b.push({x,w,h,win,ant:r()<.25,sign:r()<.16?['GAME ON','RIVALS','24/7','PLAY','NEON','WIN'][Math.floor(r()*6)]:null,sc:['#f472b6','#22d3ee','#fde047','#a3e635'][Math.floor(r()*4)]}); x+=w+(r()<.2?14:2); } o.b=b;
      o.mt=[0,1].map(l=>{ const p=[]; for(let xx=0;xx<=W+40;xx+=40) p.push([xx,hz-(l?60:30)-r()*(l?90:60)]); return p; }); }
    if(name==='grid'){ o.sh=Array.from({length:14},()=>({x:r()*W,y:r()*H*.8,z:.4+r()*1.2,k:Math.floor(r()*3),rot:r()*6.28,sp:(r()-.5)*.6,c:['#22d3ee','#f472b6','#a78bfa','#34d399'][Math.floor(r()*4)]})); }
    if(name==='galaxy'){ o.neb=Array.from({length:7},()=>({x:r()*W,y:r()*H,r:(.25+r()*.4)*Math.max(W,H),c:['rgba(168,85,247,','rgba(59,130,246,','rgba(236,72,153,','rgba(20,184,166,'][Math.floor(r()*4)],sp:.02+r()*.04,ph:r()*6.28})); o.stars2=Array.from({length:Math.round(W*H/9000)},()=>({x:r()*W,y:r()*H,s:r()*2+1,p:r()*6.28})); }
    if(name==='sunset'){ o.hz=H*.6; o.palms=[[W*.08,1.1],[W*.17,.8],[W*.86,1.2],[W*.94,.85]]; }
    return cache[k]=o; }
  const glow=(g,c,b)=>{ g.shadowColor=c; g.shadowBlur=b; };
  function stars(g,o,t,a){ for(const s of o.stars){ const tw=.5+.5*Math.sin(t*2+s.p); g.globalAlpha=(.3+.7*tw)*a*s.l; g.fillStyle='#fff'; g.fillRect(s.x,s.y,s.s,s.s); } g.globalAlpha=1; }
  function sun(g,cx,cy,rad,t,stripes){ const gr=g.createLinearGradient(0,cy-rad,0,cy+rad); gr.addColorStop(0,'#fde047'); gr.addColorStop(.5,'#fb7185'); gr.addColorStop(1,'#c026d3'); g.save(); glow(g,'#fb7185',60); g.fillStyle=gr; g.beginPath(); g.arc(cx,cy,rad,0,Math.PI*2); g.fill(); g.restore();
    if(stripes){ g.save(); g.globalCompositeOperation='destination-out'; for(let i=0;i<7;i++){ const yy=cy+rad*.05+((i*rad*.16+t*8)%(rad*1.1)); const hh=2+i*1.4*(yy-cy)/rad*2; if(yy>cy&&yy<cy+rad) g.fillRect(cx-rad,yy,rad*2,Math.max(1.5,hh)); } g.restore(); } }
  function gridFloor(g,W,H,hz,t,col,speed){ g.save(); g.strokeStyle=col; glow(g,col,12); g.lineWidth=1.4; const vx=W/2;
    for(let i=-24;i<=24;i++){ g.beginPath(); g.moveTo(vx+i*14,hz); g.lineTo(vx+i*(W/7),H); g.stroke(); }
    for(let i=0;i<16;i++){ const p=((i+(t*speed)%1)/16), yy=hz+(H-hz)*p*p; g.globalAlpha=Math.min(1,p*3); g.beginPath(); g.moveTo(0,yy); g.lineTo(W,yy); g.stroke(); } g.restore(); }
  const SCENES={
    city(g,W,H,t){ const o=prep('city',W,H), hz=o.hz; const sky=g.createLinearGradient(0,0,0,hz); sky.addColorStop(0,'#05010f'); sky.addColorStop(.55,'#2a0845'); sky.addColorStop(1,'#ff2a6d'); g.fillStyle=sky; g.fillRect(0,0,W,hz); stars(g,o,t,.9);
      sun(g,W/2,hz-H*.09,Math.min(W,H)*.2,t,true);
      for(const [l,col,line] of [[1,'#1e0b3b','#7c3aed'],[0,'#2a0e4d','#22d3ee']]){ const p=o.mt[l]; g.beginPath(); g.moveTo(0,hz); for(const q of p) g.lineTo(q[0],q[1]); g.lineTo(W,hz); g.closePath(); g.fillStyle=col; g.fill(); g.save(); g.strokeStyle=line; glow(g,line,10); g.lineWidth=1.5; g.beginPath(); p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.stroke(); g.restore(); }
      for(const b of o.b){ g.fillStyle='#0a0618'; g.fillRect(b.x,hz-b.h,b.w,b.h); if(b.ant){ g.fillRect(b.x+b.w/2-1,hz-b.h-18,2,18); g.fillStyle=Math.sin(t*3+b.x)>0?'#ef4444':'#450a0a'; g.beginPath(); g.arc(b.x+b.w/2,hz-b.h-18,2.5,0,6.28); g.fill(); }
        for(const w of b.win){ g.globalAlpha=.55+.45*Math.sin(t*.7+w[3]); g.fillStyle=w[2]; g.fillRect(w[0],w[1],3,4); } g.globalAlpha=1;
        if(b.sign&&b.w>40){ const on=Math.sin(t*5+b.x)>-.85; g.save(); g.font=`900 ${Math.min(14,b.w/5)}px system-ui,sans-serif`; g.textAlign='center'; g.fillStyle=on?b.sc:'#3b0764'; if(on) glow(g,b.sc,14); g.fillText(b.sign,b.x+b.w/2,hz-b.h+20); g.restore(); } }
      const fl=g.createLinearGradient(0,hz,0,H); fl.addColorStop(0,'#1a0533'); fl.addColorStop(1,'#05010f'); g.fillStyle=fl; g.fillRect(0,hz,W,H-hz);
      { const hg=g.createRadialGradient(W/2,hz,0,W/2,hz,W*.45); hg.addColorStop(0,'rgba(251,113,133,.35)'); hg.addColorStop(1,'rgba(251,113,133,0)'); g.fillStyle=hg; g.fillRect(0,hz-4,W,(H-hz)*.6); }
      gridFloor(g,W,H,hz,t,'#f0abfc',.35);
      for(let i=0;i<3;i++){ const p=((t*.12+i/3)%1); const y=hz+(H-hz)*(.25+i*.18), x=p*W*1.3-W*.15; g.save(); glow(g,i%2?'#22d3ee':'#f472b6',18); g.fillStyle=i%2?'#a5f3fc':'#fbcfe8'; g.fillRect(x,y,26,2); g.restore(); } },
    grid(g,W,H,t){ const o=prep('grid',W,H); const bg=g.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.max(W,H)*.7); bg.addColorStop(0,'#0b1b3a'); bg.addColorStop(1,'#020617'); g.fillStyle=bg; g.fillRect(0,0,W,H);
      const hz=H*.5; gridFloor(g,W,H,hz+40,t,'#22d3ee',.5); g.save(); g.translate(0,hz*2-40); g.scale(1,-1); gridFloor(g,W,H,hz+40,t,'#a78bfa',.5); g.restore();
      const hg=g.createLinearGradient(0,hz-60,0,hz+60); hg.addColorStop(0,'rgba(34,211,238,0)'); hg.addColorStop(.5,'rgba(244,114,182,.55)'); hg.addColorStop(1,'rgba(34,211,238,0)'); g.fillStyle=hg; g.fillRect(0,hz-60,W,120);
      for(const s of o.sh){ const x=s.x+Math.sin(t*.3+s.rot)*30, y=s.y+Math.cos(t*.4+s.rot)*20, sz=26*s.z, a=s.rot+t*s.sp; g.save(); g.translate(x,y); g.rotate(a); g.strokeStyle=s.c; glow(g,s.c,16); g.lineWidth=2; g.beginPath();
        if(s.k===0){ g.moveTo(0,-sz); g.lineTo(sz*.87,sz/2); g.lineTo(-sz*.87,sz/2); g.closePath(); } else if(s.k===1) g.rect(-sz/2,-sz/2,sz,sz); else g.arc(0,0,sz/2,0,Math.PI*2); g.stroke(); g.restore(); }
      const sy=(t*80)%H; const sl=g.createLinearGradient(0,sy-40,0,sy); sl.addColorStop(0,'rgba(34,211,238,0)'); sl.addColorStop(1,'rgba(34,211,238,.10)'); g.fillStyle=sl; g.fillRect(0,sy-40,W,40); },
    galaxy(g,W,H,t){ const o=prep('galaxy',W,H); g.fillStyle='#03010a'; g.fillRect(0,0,W,H);
      g.globalCompositeOperation='lighter'; for(const n of o.neb){ const x=n.x+Math.sin(t*n.sp+n.ph)*60, y=n.y+Math.cos(t*n.sp+n.ph)*40; const gr=g.createRadialGradient(x,y,0,x,y,n.r); gr.addColorStop(0,n.c+'.32)'); gr.addColorStop(.5,n.c+'.10)'); gr.addColorStop(1,n.c+'0)'); g.fillStyle=gr; g.fillRect(0,0,W,H); } g.globalCompositeOperation='source-over';
      stars(g,o,t,1); for(const s of o.stars2){ const tw=.5+.5*Math.sin(t*1.5+s.p); g.save(); glow(g,'#c4b5fd',8); g.globalAlpha=.4+.6*tw; g.fillStyle='#fff'; g.beginPath(); g.arc(s.x,s.y,s.s*.6,0,6.28); g.fill(); g.restore(); }
      const px=W*.8, py=H*.28, pr=Math.min(W,H)*.09; const pg=g.createRadialGradient(px-pr*.4,py-pr*.4,pr*.1,px,py,pr); pg.addColorStop(0,'#f0abfc'); pg.addColorStop(.6,'#7c3aed'); pg.addColorStop(1,'#1e1b4b'); g.save(); glow(g,'#a855f7',40); g.fillStyle=pg; g.beginPath(); g.arc(px,py,pr,0,6.28); g.fill(); g.restore();
      g.save(); g.translate(px,py); g.rotate(-.35); g.strokeStyle='rgba(244,114,182,.75)'; glow(g,'#f472b6',12); g.lineWidth=3; g.beginPath(); g.ellipse(0,0,pr*1.9,pr*.45,0,0,Math.PI*2); g.stroke(); g.restore();
      const k=(t*.35)%3; if(k<1){ const x0=W*(.1+((Math.floor(t*.35/3)*.37)%.6)), y0=H*.15, d=k*W*.4; g.save(); const sg=g.createLinearGradient(x0+d-120,y0+d*.45-55,x0+d,y0+d*.45); sg.addColorStop(0,'rgba(255,255,255,0)'); sg.addColorStop(1,'rgba(255,255,255,.9)'); g.strokeStyle=sg; g.lineWidth=2; g.beginPath(); g.moveTo(x0+d-120,y0+d*.45-55); g.lineTo(x0+d,y0+d*.45); g.stroke(); g.restore(); } },
    sunset(g,W,H,t){ const o=prep('sunset',W,H), hz=o.hz; const sky=g.createLinearGradient(0,0,0,hz); sky.addColorStop(0,'#1e0538'); sky.addColorStop(.6,'#be185d'); sky.addColorStop(1,'#fb923c'); g.fillStyle=sky; g.fillRect(0,0,W,hz); stars(g,o,t,.5);
      sun(g,W/2,hz-6,Math.min(W,H)*.22,t,true);
      const sea=g.createLinearGradient(0,hz,0,H); sea.addColorStop(0,'#4c0519'); sea.addColorStop(1,'#0c0a1f'); g.fillStyle=sea; g.fillRect(0,hz,W,H-hz);
      for(let i=0;i<28;i++){ const yy=hz+4+i*i*.55, w=(Math.min(W,H)*.22)*(1-i/40)*(1+.15*Math.sin(t*2+i)); g.fillStyle=`rgba(253,186,116,${.55-i*.018})`; g.fillRect(W/2-w+Math.sin(t+i)*6,yy,w*2,1.6+i*.08); }
      for(let i=0;i<10;i++){ const yy=hz+20+i*(H-hz)/10+Math.sin(t+i)*2; g.strokeStyle=`rgba(244,114,182,${.12+i*.015})`; g.lineWidth=1; g.beginPath(); for(let x=0;x<=W;x+=20) g.lineTo(x,yy+Math.sin(x*.02+t*1.5+i)*3); g.stroke(); }
      for(const [x,s] of o.palms){ const by=hz+30*s, top=by-170*s, sway=Math.sin(t*.8+x)*6*s; g.save(); g.strokeStyle='#0b0418'; g.lineWidth=9*s; g.lineCap='round'; g.beginPath(); g.moveTo(x,by); g.quadraticCurveTo(x+20*s,(by+top)/2,x+sway,top); g.stroke();
        g.strokeStyle='#22d3ee'; glow(g,'#22d3ee',10); g.lineWidth=2.5*s; for(let k=0;k<7;k++){ const a=-Math.PI/2+(k-3)*.5+Math.sin(t+k)*.05, L=80*s; g.beginPath(); g.moveTo(x+sway,top); g.quadraticCurveTo(x+sway+Math.cos(a)*L*.6,top+Math.sin(a)*L*.6-18*s,x+sway+Math.cos(a)*L,top+Math.sin(a)*L+30*s); g.stroke(); } g.restore(); } } };
  /* ---------- run on a canvas ---------- */
  function run(cv,name,still,dim){ cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:-2;display:block;pointer-events:none'; const g=cv.getContext('2d'); let W=0,H=0,raf=0,last=0;
    const fit=()=>{ const d=Math.min(devicePixelRatio||1,1.5); W=innerWidth; H=innerHeight; cv.width=W*d; cv.height=H*d; g.setTransform(d,0,0,d,0,0); };
    const frame=now=>{ raf=still?0:requestAnimationFrame(frame); if(!still&&now-last<33) return; last=now; if(document.hidden) return; SCENES[name](g,W,H,now/1000); if(dim){ g.fillStyle=`rgba(3,4,12,${dim})`; g.fillRect(0,0,W,H); } };
    fit(); addEventListener('resize',()=>{ fit(); if(still) frame(performance.now()); }); frame(performance.now()); }
  function preview(cv,name){ const g=cv.getContext('2d'), W=cv.width, H=cv.height; if(name==='arcade'){ const gr=g.createLinearGradient(0,0,W,H); gr.addColorStop(0,'#1e1b4b'); gr.addColorStop(1,'#7c2d12'); g.fillStyle=gr; g.fillRect(0,0,W,H); g.font='900 22px system-ui'; g.textAlign='center'; g.fillStyle='#f0abfc'; g.shadowColor='#f0abfc'; g.shadowBlur=14; g.fillText('ARCADE RIVALS',W/2,H/2+8); return; }
    let t=Math.random()*10, k=0; const tick=()=>{ if(!cv.isConnected) return; SCENES[name](g,W,H,t); t+=.05; if(++k<400) requestAnimationFrame(tick); }; tick(); }
  /* ---------- picker ---------- */
  function picker(){ let o=document.getElementById('rrScenePick'); if(o){ o.remove(); return; } o=document.createElement('div'); o.id='rrScenePick'; o.style.cssText='position:fixed;inset:0;z-index:2147483300;display:flex;align-items:center;justify-content:center;background:rgba(2,4,12,.7);padding:16px;font-family:system-ui,sans-serif';
    o.innerHTML=`<div style="background:#0b1020;border:1px solid #2a3556;border-radius:20px;padding:18px;max-width:760px;width:100%;color:#fff;max-height:90vh;overflow:auto"><div style="font:900 24px system-ui;margin-bottom:4px">🌆 Pick your vibe</div><div style="color:#9aa8c4;font-size:14px;margin-bottom:12px">The background behind the whole site. Games keep a calm still version.</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px">${LIST.map(([k,ic,n])=>`<button data-s="${k}" style="border:3px solid ${k===cur?'#f472b6':'#2a3556'};background:#05070f;border-radius:14px;padding:0;overflow:hidden;cursor:pointer;color:#fff;text-align:left"><canvas width="420" height="240" style="width:100%;display:block"></canvas><div style="padding:8px 10px;font:800 15px system-ui">${ic} ${n}${k===cur?' · <span style="color:#f472b6">on</span>':''}</div></button>`).join('')}</div></div>`;
    document.body.appendChild(o); o.querySelectorAll('[data-s]').forEach(b=>preview(b.querySelector('canvas'),b.dataset.s));
    o.onclick=e=>{ if(e.target===o){ o.remove(); return; } const b=e.target.closest('[data-s]'); if(!b) return; try{ localStorage.setItem('rrScene',b.dataset.s); }catch(e2){} location.reload(); }; }
  window.RRSCENE={list:LIST,current:cur,picker};
  /* the home page and game pages draw on <canvas id="arena">; for any scene but "arcade" we take it over so lobby3d.js stays off */
  const cv=document.getElementById('arena'); if(cv&&cur!=='arcade'){ cv.id='rrSceneCv'; run(cv,cur,cv.dataset.still==='1'||(matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches),+cv.dataset.dim||0); }
})();
