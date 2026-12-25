/* Console look for the home page: draws the soft glowing waves behind everything and the clock in the top bar.
   Runs only when <html> has the class rrCon. The waves are drawn small and scaled up (they're blurry on purpose),
   at most 30 frames a second, stop while the tab is hidden, and hold still for reduced motion. */
(function(){ const H0=document.documentElement; if(!H0.classList.contains('rrCon')||window.RRCON) return; window.RRCON=1;
  const PAL={ green:{bg:['#0b2412','#030a05','#010302'],a:[47,220,85],b:[18,122,49],h:[166,255,143]},
              blue:{bg:['#0a1c3a','#02060d','#010205'],a:[61,156,255],b:[24,70,168],h:[165,220,255]},
              purple:{bg:['#1d0c3b','#06030d','#020105'],a:[169,101,255],b:[79,31,160],h:[242,182,255]} };
  const P=PAL[H0.dataset.acc]||PAL.green, rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const cv=document.createElement('canvas'); cv.id='rrConBg'; cv.setAttribute('aria-hidden','true'); document.body.insertBefore(cv,document.body.firstChild);
  const g=cv.getContext('2d'); let W=0,H=0,raf=0,last=0;
  const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* a few slow particles, like dust in light */
  const R=(s=>()=>{ s=(s*16807)%2147483647; return s/2147483647; })(11);
  const dots=Array.from({length:34},()=>({x:R(),y:R(),r:.6+R()*1.6,s:.004+R()*.01,p:R()*6.28}));
  /* each wave: height on screen, size, speed, wave length, phase, colour mix, how bright */
  const WAV=[[.30,.22,.04,1.4,.6,'b',.45],[.42,.30,.05,1.15,0,'a',.5],[.56,.22,-.035,1.6,2.1,'b',.55],[.48,.14,.07,.9,4.2,'h',.22],[.70,.28,.025,2.1,1.3,'a',.38],[.84,.2,-.03,1.3,3.3,'h',.16]];
  function size(){ const big=Math.max(innerWidth,innerHeight); const k=big>1400?.45:big>900?.55:.7; W=Math.max(200,Math.round(innerWidth*k)); H=Math.max(200,Math.round(innerHeight*k)); cv.width=W; cv.height=H; }
  function wave(t,[y0,amp,sp,len,ph,col,al]){ const c=col==='a'?P.a:col==='b'?P.b:P.h, A=amp*H, cy=y0*H, k=6.283/(len*W);
    const top=x=>cy+Math.sin(x*k+t*sp*6+ph)*A*.5+Math.sin(x*k*2.3-t*sp*4+ph*1.7)*A*.18;
    const bot=x=>top(x)+A*(.55+.35*Math.sin(x*k*.7+t*sp*3+ph));
    /* the soft band */
    const gr=g.createLinearGradient(0,0,W,0); gr.addColorStop(0,rgba(c,0)); gr.addColorStop(.3,rgba(c,al)); gr.addColorStop(.7,rgba(c,al*.8)); gr.addColorStop(1,rgba(c,0));
    g.fillStyle=gr; g.beginPath(); g.moveTo(0,top(0)); for(let x=8;x<=W;x+=8) g.lineTo(x,top(x)); for(let x=W;x>=0;x-=8) g.lineTo(x,bot(x)); g.closePath(); g.fill();
    /* a thin bright edge along the top */
    const el=g.createLinearGradient(0,0,W,0); el.addColorStop(0,rgba(P.h,0)); el.addColorStop(.45,rgba(P.h,al*1.3)); el.addColorStop(1,rgba(P.h,0));
    g.strokeStyle=el; g.lineWidth=1.2; g.beginPath(); g.moveTo(0,top(0)); for(let x=8;x<=W;x+=8) g.lineTo(x,top(x)); g.stroke(); }
  function draw(t){ g.globalCompositeOperation='source-over';
    const bg=g.createRadialGradient(W*.72,H*.18,0,W*.6,H*.4,Math.max(W,H)*.95); bg.addColorStop(0,P.bg[0]); bg.addColorStop(.55,P.bg[1]); bg.addColorStop(1,P.bg[2]); g.fillStyle=bg; g.fillRect(0,0,W,H);
    const gx=W*(.72+Math.sin(t*.05)*.04), gy=H*(.22+Math.cos(t*.04)*.03), gl=g.createRadialGradient(gx,gy,0,gx,gy,Math.max(W,H)*.55); gl.addColorStop(0,rgba(P.a,.34)); gl.addColorStop(1,rgba(P.a,0)); g.fillStyle=gl; g.fillRect(0,0,W,H);
    g.globalCompositeOperation='lighter'; for(const w of WAV) wave(t,w);
    for(const d of dots){ const y=((d.y-t*d.s)%1+1)%1, x=d.x+Math.sin(t*.3+d.p)*.01, a=.25+.35*Math.sin(t*.8+d.p*3); g.fillStyle=rgba(P.h,Math.max(0,a)*.6); g.beginPath(); g.arc(x*W,y*H,d.r,0,6.283); g.fill(); }
    g.globalCompositeOperation='source-over';
    const vg=g.createLinearGradient(0,0,0,H); vg.addColorStop(0,'rgba(0,0,0,.25)'); vg.addColorStop(.45,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.45)'); g.fillStyle=vg; g.fillRect(0,0,W,H); }
  function loop(now){ raf=0; if(document.hidden) return; if(now-last>=33){ last=now; draw(now/1000); } raf=requestAnimationFrame(loop); }
  size(); draw(performance.now()/1000);
  addEventListener('resize',()=>{ size(); draw(performance.now()/1000); },{passive:true});
  if(!still){ raf=requestAnimationFrame(loop); document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&!raf) raf=requestAnimationFrame(loop); }); }
  /* clock in the top bar, like a console's home screen */
  const live=document.getElementById('liveN');
  if(live&&live.parentNode){ const ck=document.createElement('span'); ck.id='rrConClock'; live.parentNode.insertBefore(ck,live);
    const tick=()=>{ try{ ck.textContent=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); }catch(e){} }; tick(); setInterval(tick,15000); }
})();
