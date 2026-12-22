/* Arcade Rivals replays: record up to 30 seconds of the game you're playing, watch it back,
   save it to your device or post it to Clips. site.js loads this on game pages only, a few seconds
   after the game has started, and only where the browser can record a canvas. Nothing records until
   you press the 🎬 button, so it costs the game nothing while you play. */
(function(){ if(window.RRREPLAY) return;
  const C=HTMLCanvasElement.prototype; if(!C.captureStream||!window.MediaRecorder) return;
  const MAX=30, ls=k=>{ try{ return localStorage.getItem(k)||''; }catch(e){ return ''; } };
  const SERVER=(()=>{ try{ if(localStorage.getItem('rrSrv')==='relay') return location.origin+'/rr'; }catch(e){} return 'https://rink-rivals-rooms.mitchellchad2026.workers.dev'; })();
  const PAGE=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* the game's own canvas: the biggest one on screen (never the lobby picture behind the game) */
  function gameCanvas(){ let best=null, ba=0; for(const c of document.querySelectorAll('canvas')){ if(c.id==='arena'||c.id==='rrSceneCv'||c.classList.contains('rrBg')) continue; const cs=getComputedStyle(c); if(cs.pointerEvents==='none'||cs.visibility==='hidden'||cs.display==='none') continue; const r=c.getBoundingClientRect(); const a=Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0)); if(a>ba){ ba=a; best=c; } } return ba>=200*140?best:null; }
  const MIME=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>{ try{ return MediaRecorder.isTypeSupported(t); }catch(e){ return false; } })||'';

  const css=document.createElement('style'); css.textContent=`
#rrRpB{position:fixed;left:62px;bottom:14px;z-index:9989;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(15,23,42,.85);color:#fff;font:19px system-ui;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.4);padding:0;touch-action:manipulation}
body:has(#joy) #rrRpB{left:12px;top:62px;bottom:auto}
html.rrPlay #rrRpB{opacity:.08;transition:opacity .5s}
#rrRpS{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:100002;border:0;border-radius:999px;padding:8px 16px;background:#dc2626;color:#fff;font:800 15px system-ui;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.45);animation:rrRpA 1s ease-in-out infinite;touch-action:manipulation}
@keyframes rrRpA{50%{box-shadow:0 0 0 7px rgba(220,38,38,.35)}}
#rrRpP{position:fixed;inset:0;z-index:100003;display:flex;align-items:center;justify-content:center;background:rgba(3,4,12,.82);padding:14px}
#rrRpP .bx{width:min(560px,100%);max-height:100%;overflow:auto;background:linear-gradient(170deg,#1a1033,#0b1022);border:1px solid rgba(168,85,247,.5);border-radius:18px;padding:14px;color:#e5e7eb;font:500 14px/1.4 system-ui,sans-serif}
#rrRpP h3{margin:0 0 10px;font:900 20px system-ui} #rrRpP video{width:100%;max-height:52vh;border-radius:12px;background:#000;display:block}
#rrRpP .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px} #rrRpP button{flex:1;min-width:120px;border:0;border-radius:11px;padding:11px;font:800 15px system-ui;color:#fff;background:rgba(255,255,255,.12);cursor:pointer}
#rrRpP button.pri{background:linear-gradient(135deg,#7c3aed,#db2777)} #rrRpP input{width:100%;margin-top:10px;box-sizing:border-box;background:#0b1022;color:#fff;border:1px solid #3b2a63;border-radius:10px;padding:10px;font:600 15px system-ui}
#rrRpP .msg{margin-top:8px;color:#a5b4fc;min-height:20px}`;
  document.head.appendChild(css);

  let btn=null, pill=null, rec=null, chunks=[], t0=0, tick=0, stream=null, blob=null;
  function ui(){ if(btn||!gameCanvas()) return; btn=document.createElement('button'); btn.id='rrRpB'; btn.type='button'; btn.title='Record a replay (up to 30 seconds)'; btn.setAttribute('aria-label','Record a replay'); btn.textContent='🎬';
    btn.addEventListener('click',e=>{ e.stopPropagation(); rec?stop():start(); }); btn.addEventListener('keydown',e=>e.stopPropagation()); document.body.appendChild(btn); }
  function start(){ const cv=gameCanvas(); if(!cv){ say('Start the game first, then tap 🎬 to record.'); return; }
    try{ stream=cv.captureStream(30); rec=new MediaRecorder(stream,Object.assign({videoBitsPerSecond:2500000},MIME?{mimeType:MIME}:{})); }catch(e){ rec=null; stopTracks(); say('This browser can\u2019t record this game.'); return; }
    chunks=[]; rec.ondataavailable=e=>{ if(e.data&&e.data.size) chunks.push(e.data); }; rec.onstop=done; rec.start(1000); t0=Date.now(); btn.textContent='⏺';
    pill=document.createElement('button'); pill.id='rrRpS'; pill.type='button'; pill.addEventListener('click',e=>{ e.stopPropagation(); stop(); }); pill.addEventListener('keydown',e=>e.stopPropagation()); document.body.appendChild(pill);
    const upd=()=>{ const s=Math.floor((Date.now()-t0)/1000); pill.textContent=`⏺ Recording ${s}s · Stop`; if(s>=MAX) stop(); }; upd(); tick=setInterval(upd,500); }
  function stopTracks(){ try{ stream&&stream.getTracks().forEach(t=>t.stop()); }catch(e){} stream=null; }
  function stop(){ clearInterval(tick); try{ rec&&rec.state!=='inactive'&&rec.stop(); }catch(e){ done(); } }
  function done(){ const r=rec; rec=null; stopTracks(); if(btn) btn.textContent='🎬'; if(pill){ pill.remove(); pill=null; }
    const type=(r&&r.mimeType)||MIME||'video/webm'; blob=chunks.length?new Blob(chunks,{type:type.split(';')[0]}):null; chunks=[];
    if(!blob||blob.size<2000){ say('Nothing was recorded. Try again while the game is moving.'); return; } sheet(); }
  function say(t){ const d=document.createElement('div'); d.textContent=t; d.style.cssText='position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100004;background:#1a1033;color:#fff;border:1px solid rgba(168,85,247,.6);border-radius:12px;padding:10px 16px;font:700 15px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.5)'; document.body.appendChild(d); setTimeout(()=>d.remove(),3500); }
  const ext=()=>/mp4/.test(blob.type)?'mp4':'webm', fname=()=>`arcade-rivals-${PAGE||'replay'}-${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.${ext()}`;
  function sheet(){ const url=URL.createObjectURL(blob), mb=(blob.size/1e6).toFixed(1), canPost=!!ls('rrPid')&&blob.size<=20e6;
    const p=document.createElement('div'); p.id='rrRpP'; p.innerHTML=`<div class="bx"><h3>🎬 Your replay</h3><video src="${url}" controls playsinline autoplay muted loop></video>
      <div class="row"><button data-a="save">💾 Save to my device</button><button data-a="close">🗑️ Delete</button></div>
      ${canPost?`<input data-i="cap" maxlength="120" placeholder="Say something about it (optional)"><div class="row"><button class="pri" data-a="post">📤 Post to Clips</button></div>`:''}
      <div class="msg">${mb} MB${canPost?' · Clips posts are checked by an admin before everyone can see them.':''}</div></div>`;
    p.addEventListener('keydown',e=>e.stopPropagation()); document.body.appendChild(p);
    const msg=t=>{ p.querySelector('.msg').textContent=t; }, close=()=>{ p.remove(); URL.revokeObjectURL(url); blob=null; };
    p.addEventListener('click',async e=>{ if(e.target===p){ close(); return; } const b=e.target.closest('[data-a]'); if(!b) return; const a=b.dataset.a;
      if(a==='close') close();
      else if(a==='save'){ const f=new File([blob],fname(),{type:blob.type});
        if(navigator.canShare&&navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f],title:'My Arcade Rivals replay'}); msg('Saved ✓'); }catch(e){} return; }
        const a2=document.createElement('a'); a2.href=url; a2.download=fname(); document.body.appendChild(a2); a2.click(); a2.remove(); msg('Saved to your downloads ✓'); }
      else if(a==='post'){ b.disabled=true; msg('Uploading…'); const cap=(p.querySelector('[data-i="cap"]').value||'').trim();
        const x=new XMLHttpRequest(); x.open('POST',SERVER+'/feed/upload'); x.setRequestHeader('content-type',blob.type); x.setRequestHeader('x-pid',ls('rrPid')); x.setRequestHeader('x-name',encodeURIComponent(ls('rrOnlineName')||'Player')); x.setRequestHeader('x-cap',encodeURIComponent(cap||'🎬 Replay'));
        x.timeout=120000; x.upload.onprogress=e=>{ if(e.lengthComputable) msg('Uploading… '+Math.round(e.loaded/e.total*100)+'%'); };
        x.onload=()=>{ let r={}; try{ r=JSON.parse(x.responseText); }catch(e){} if(r.ok){ msg(r.st==='pending'?'✅ Posted! An admin will check it, then everyone can see it in Clips.':'✅ Posted to Clips!'); b.textContent='✓ Posted'; }
          else { b.disabled=false; msg({big:'That replay is too big to post. Save it instead.',type:'Clips can\u2019t take this video type. Save it instead.',words:'Please keep the caption friendly.',banned:'You can\u2019t post right now.',slow:'That\u2019s a lot of posts! Try again in an hour.',off:'Posting is switched off right now.'}[r.err]||'Upload failed. Try again.'); } };
        x.onerror=x.ontimeout=()=>{ b.disabled=false; msg('Upload failed. Check your connection and try again.'); }; x.send(blob); } }); }
  window.RRREPLAY={ start, stop, get recording(){ return !!rec; } };
  /* games often draw their canvas a moment after loading, so look again for a little while */
  let n=0; const look=()=>{ ui(); if(!btn&&++n<10) setTimeout(look,2000); }; look();
})();
