/* Neon glow: adds a soft bloom over a game's main canvas, so bright things glow like Neon Drift.
   It copies a tiny, contrast-boosted version of the game picture each frame and lays it on top,
   blurred, with "screen" blending (black adds nothing, bright colours light up).
   A ✨ button turns it on/off (remembered per device). */
(function(){
  if(window.__neon) return; window.__neon=1;
  const KEY='rr_neon', S=.5;
  let on=true; try{ on=localStorage.getItem(KEY)!=='0'; }catch(e){}
  const ov=document.createElement('canvas'), oc=ov.getContext('2d');
  ov.setAttribute('aria-hidden','true');
  ov.style.cssText='position:fixed;pointer-events:none;mix-blend-mode:screen;filter:blur(8px) saturate(1.9) brightness(1.9);opacity:1;z-index:3;left:0;top:0;width:0;height:0';
  const btn=document.createElement('button'); btn.type='button'; btn.title='Neon glow on/off';
  btn.style.cssText='position:fixed;right:12px;top:58px;z-index:60;border:1px solid #ffffff44;border-radius:999px;padding:5px 10px;font:800 12px system-ui;color:#fff;cursor:pointer;background:rgba(20,6,40,.6);backdrop-filter:blur(4px)';
  const paint=()=>{ btn.textContent=on?'✨ Neon on':'✨ Neon off'; btn.style.boxShadow=on?'0 0 12px #e879f9':'none'; ov.style.display=on?'block':'none'; };
  btn.onclick=e=>{ e.stopPropagation(); on=!on; try{ localStorage.setItem(KEY,on?'1':'0'); }catch(err){} paint(); };
  let src=null, fr=0;
  const pick=()=>{ let best=null, ba=0; for(const c of document.querySelectorAll('canvas')){ if(c===ov||c.dataset.noNeon!=null||c.classList.contains('rrBg')) continue; const cs=getComputedStyle(c); if(cs.position==='fixed'&&cs.pointerEvents==='none') continue; if((parseInt(cs.zIndex)||0)<0) continue; const r=c.getBoundingClientRect(); const a=r.width*r.height; if(a>ba&&r.width>120&&r.height>120&&getComputedStyle(c).visibility!=='hidden'){ ba=a; best=c; } } src=best; };
  const start=()=>{ document.body.appendChild(ov); document.body.appendChild(btn); paint(); pick(); setInterval(pick,2000); requestAnimationFrame(loop); };
  const hasFilter='filter' in oc;
  function loop(){ requestAnimationFrame(loop); if(!on||!src||document.hidden) return;
    const r=src.getBoundingClientRect(); if(r.width<2||r.height<2){ ov.style.width='0'; return; }
    const w=Math.max(1,Math.round(r.width*S)), h=Math.max(1,Math.round(r.height*S)); if(ov.width!==w||ov.height!==h){ ov.width=w; ov.height=h; }
    const z=parseInt(getComputedStyle(src).zIndex)||0; ov.style.zIndex=String(z+1);
    ov.style.left=r.left+'px'; ov.style.top=r.top+'px'; ov.style.width=r.width+'px'; ov.style.height=r.height+'px';
    oc.clearRect(0,0,w,h); if(hasFilter) oc.filter='brightness(.62) contrast(2.6) saturate(1.8)';
    try{ oc.drawImage(src,0,0,w,h); oc.globalCompositeOperation='lighter'; oc.globalAlpha=.8; oc.drawImage(ov,0,0); oc.globalAlpha=1; oc.globalCompositeOperation='source-over'; }catch(e){} if(hasFilter) oc.filter='none';
    /* bright scenes (snow, ice, sky) would glare, so the glow fades out as the picture gets brighter */
    if(++fr%20===0){ try{ const d=oc.getImageData(0,0,w,h).data; let t=0,n=0; for(let i=0;i<d.length;i+=64){ t+=d[i]+d[i+1]+d[i+2]; n++; } const avg=t/(n*765); ov.style.opacity=String(Math.max(.12,Math.min(1,1.25-avg*2.2))); }catch(e){} } }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
