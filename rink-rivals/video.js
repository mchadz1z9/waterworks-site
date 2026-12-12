/* Video calls with PeerJS (free signalling; the video goes straight between the two browsers).
   - Call a player: Account → 🟢 Online → tap their name → 📹 Video call. They get a ring and can accept or decline.
   - Or a room code: one player starts a room and reads out the 5-letter code, the other types it in.
   - The test account "testing online" is a bot: calling it shows a pebble (it never sees your camera). */
(function(){ if(window.RRVIDEO) return;
  /* don't run the call line inside an embedded game (same account would clash with the page that embeds it) */
  try{ if(window.top!==window.self) return; }catch(e){ return; }
  const PAGE=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
  const ADMIN=(/^hq/.test(PAGE)||!!window.RR_ADMIN);
  const ROOM='arcriv-vc-', USER='arcrivu-', ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  /* relay servers: STUN finds your address, TURN relays the video when two networks can't connect directly
     (phone data ↔ home wifi, strict school/office routers). Without these, calls freeze or never connect. */
  const PCFG={ iceServers:[
    {urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},
    {urls:['turn:openrelay.metered.ca:80','turn:openrelay.metered.ca:443','turn:openrelay.metered.ca:443?transport=tcp'],username:'openrelayproject',credential:'openrelayproject'}
  ], sdpSemantics:'unified-plan' };
  const POPT=id=>({config:PCFG,debug:0});
  const NP=id=>id?new Peer(id,POPT()):new Peer(POPT());
  let mePeer=null, roomPeer=null, call=null, local=null, remote=null, box=null, ring=null, code='', who='', state='idle', micOn=true, camOn=true, msg='', bot=null, tmo=null;
  const $=(s,r)=>(r||document).querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const acct=()=>{ try{ const a=JSON.parse(localStorage.getItem('rrAcct')||'null'); return a&&a.name&&a.token?a:null; }catch(e){ return null; } };
  const uid=n=>USER+Array.from(new TextEncoder().encode(String(n).trim().toLowerCase())).map(b=>b.toString(16).padStart(2,'0')).join('');
  function loadPeer(){ return new Promise((ok,bad)=>{ if(window.Peer) return ok(); const s=document.createElement('script'); s.src='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; s.onload=()=>ok(); s.onerror=()=>bad(new Error('peerjs')); document.head.appendChild(s); }); }
  let voice=false;   /* voice call: microphone only, no camera */
  async function cam(){ if(local) return local; local=await navigator.mediaDevices.getUserMedia({video:voice?false:{width:{ideal:480},height:{ideal:360},facingMode:'user'},audio:{echoCancellation:true,noiseSuppression:true}}); return local; }
  function css(){ if($('#rrVcCss')) return; const st=document.createElement('style'); st.id='rrVcCss'; st.textContent=`
#rrVc,#rrRing{position:fixed;z-index:2147482950;background:#0f172a;border:1px solid #334155;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);color:#e2e8f0;font:600 14px system-ui,sans-serif;overflow:hidden}
#rrVc{right:14px;top:70px;width:min(340px,92vw);touch-action:none}
#rrRing{left:50%;top:18px;transform:translateX(-50%);width:min(340px,92vw);padding:14px;text-align:center;border-color:#22c55e;animation:rrRingP 1s ease-in-out infinite alternate}
@keyframes rrRingP{from{box-shadow:0 0 0 0 rgba(34,197,94,.5)}to{box-shadow:0 0 0 10px rgba(34,197,94,0)}}
#rrVc .hd{display:flex;align-items:center;gap:8px;padding:9px 12px;background:#111c33;cursor:move;user-select:none}#rrVc .hd b{flex:1}
#rrVc .x{background:#334155;color:#fff;border:0;border-radius:8px;padding:4px 9px;cursor:pointer}
#rrVc .bd{padding:12px}#rrVc .row,#rrRing .row{display:flex;gap:8px;margin-top:8px}
#rrVc button.b,#rrRing button.b{flex:1;border:0;border-radius:10px;padding:10px;font:800 14px system-ui;cursor:pointer;background:#1e293b;color:#fff}
#rrVc button.go,#rrRing button.go{background:linear-gradient(90deg,#22c55e,#16a34a);color:#052e16}#rrVc button.red,#rrRing button.red{background:#dc2626}
#rrVc input{flex:1;min-width:0;background:#0b1222;border:1px solid #334155;color:#fff;border-radius:10px;padding:10px;font:800 18px ui-monospace,monospace;letter-spacing:.2em;text-transform:uppercase}
#rrVc .vids{position:relative;background:#000;aspect-ratio:4/3}#rrVc .vids video{display:block;width:100%;height:100%;object-fit:cover;background:#000}
#rrVc .vids video.me{position:absolute;right:8px;bottom:8px;width:32%;height:auto;aspect-ratio:4/3;border:2px solid #fff;border-radius:8px;transform:scaleX(-1)}
#rrVc .vids.voice{aspect-ratio:auto;padding:20px 10px;text-align:center;background:radial-gradient(circle at 50% 30%,#1e3a8a,#0b1222)}#rrVc .vids.voice video{position:absolute;width:1px;height:1px;opacity:0;border:0}#rrVc .vids.voice .av{font-size:54px;animation:rrVoP 1.4s ease-in-out infinite alternate}#rrVc .vids.voice b{display:block;font-size:17px;margin-top:4px}@keyframes rrVoP{from{transform:scale(1)}to{transform:scale(1.12)}}
#rrVc .code{font:900 30px ui-monospace,monospace;letter-spacing:.25em;color:#fde68a;text-align:center;margin:6px 0}
#rrVc .m{color:#94a3b8;font-size:13px}#rrVc .err{color:#fca5a5;font-size:13px;margin-top:6px}
#rrVc,#rrRing{background:linear-gradient(180deg,#0d1430,#0a0f22);border:1px solid rgba(129,140,248,.35);border-radius:20px;box-shadow:0 22px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.03) inset}
#rrVc{transition:width .25s ease}#rrVc.big{width:min(760px,96vw)}#rrVc.big .vids:not(.voice){aspect-ratio:auto;height:min(540px,calc(100vh - 250px))}
#rrVc .hd{background:linear-gradient(120deg,var(--v1,#4f46e5),var(--v2,#7c3aed) 60%,var(--v3,#db2777));padding:10px 12px}
#rrVc .hd .tm{font:800 13px ui-monospace,monospace;background:rgba(0,0,0,.28);border-radius:999px;padding:2px 9px}
#rrVc .hd .x{background:rgba(255,255,255,.18);border-radius:999px;width:30px;height:30px;padding:0}
#rrVc .vids{border-radius:14px;overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.06);transition:box-shadow .15s}
#rrVc .vids.talk{box-shadow:0 0 0 3px #22c55e,0 0 24px rgba(34,197,94,.55)}
#rrVc .vids video.me{border-radius:12px;border:2px solid rgba(255,255,255,.85);box-shadow:0 6px 18px rgba(0,0,0,.5)}
#rrVc .ctl{display:flex;justify-content:center;gap:12px;margin-top:12px}
#rrVc .ctl button{width:52px;height:52px;border-radius:50%;border:0;font-size:21px;cursor:pointer;background:#1e293b;color:#fff;box-shadow:0 6px 16px rgba(0,0,0,.4);transition:transform .12s,filter .12s}
#rrVc .ctl button:hover{transform:translateY(-2px);filter:brightness(1.15)}
#rrVc .ctl button.off{background:#f1f5f9;color:#0f172a}
#rrVc .ctl button.red{background:linear-gradient(135deg,#ef4444,#b91c1c);width:60px}
#rrVc .ctl small{display:block}
#rrVc .lbl{display:flex;justify-content:center;gap:12px;margin-top:4px}#rrVc .lbl span{width:52px;text-align:center;font-size:10px;color:#94a3b8}#rrVc .lbl span.r{width:60px}
#rrVc .vids.voice .av{width:96px;height:96px;margin:6px auto;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--v1,#6366f1),var(--v3,#db2777));font:900 42px system-ui;color:#fff}
#rrRing{padding:18px 16px;border-color:#22c55e}
#rrRing .rav{width:70px;height:70px;margin:0 auto 6px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:900 30px system-ui;color:#fff;animation:rrRingS .9s ease-in-out infinite alternate}
@keyframes rrRingS{from{transform:rotate(-6deg) scale(1)}to{transform:rotate(6deg) scale(1.06)}}
#rrRing button.b{border-radius:999px;padding:12px}`; document.head.appendChild(st); }
  function open(){ css(); if(!box){ box=document.createElement('div'); box.id='rrVc'; document.body.appendChild(box); drag(box); box.addEventListener('click',onClick); box.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter'&&e.target.id==='vcIn') joinRoom(e.target.value); }); } render(); }
  function render(){ if(!box) return; const live=state==='live'; let bd='';
    if(state==='idle') bd=`<div class="m">To call a player: Account → 🟢 Online → tap their name → 📹 Video call. Or use a room code:</div>
      <div class="row"><button class="b go" data-v="start">Start a room</button></div><div class="row"><input id="vcIn" maxlength="5" placeholder="CODE" autocomplete="off"><button class="b" data-v="join">Join</button></div>`;
    else if(state==='wait') bd=`<div class="m">Your room code — tell your friend:</div><div class="code">${code}</div><div class="m">Waiting for them to join…</div><div class="row"><button class="b red" data-v="end">Cancel</button></div>`;
    else if(state==='calling') bd=`<div class="m" style="text-align:center;font-size:16px;margin:8px 0">📞 Calling <b>${esc(who)}</b>…</div>${voice?'':`<div class="vids"><video class="me" id="vcMe" autoplay playsinline muted style="position:static;width:100%;transform:scaleX(-1)"></video></div>`}<div class="row"><button class="b red" data-v="end">Hang up</button></div>`;
    else if(state==='connecting') bd=`<div class="m">Connecting to room <b>${code}</b>…</div><div class="row"><button class="b red" data-v="end">Cancel</button></div>`;
    else if(live) bd=`<div class="vids${voice?' voice':''}">${voice?`<div class="av">${esc(((who||'?').trim()[0]||'?').toUpperCase())}</div><b>${esc(who||'Voice call')}</b><span class="m">voice call · connected</span>`:''}<video id="vcThem" autoplay playsinline></video><video class="me" id="vcMe" autoplay playsinline muted></video></div><div class="ctl"><button data-v="mic" class="${micOn?'':'off'}" title="${micOn?'Mute':'Unmute'}">${micOn?'🎙️':'🔇'}</button>${voice?'':`<button data-v="cam" class="${camOn?'':'off'}" title="${camOn?'Camera off':'Camera on'}">${camOn?'📷':'🚫'}</button><button data-v="big" title="Bigger / smaller">${box.classList.contains('big')?'🗗':'⛶'}</button>`}<button class="red" data-v="end" title="Hang up">📞</button></div><div class="lbl"><span>${micOn?'Mute':'Unmute'}</span>${voice?'':`<span>Camera</span><span>${box.classList.contains('big')?'Smaller':'Bigger'}</span>`}<span class="r">Hang up</span></div><div class="m" style="margin-top:8px;text-align:center">${who?'With '+esc(who):'Room '+code} · the call ends if you leave this page</div>`;
    if(live&&!liveAt) liveAt=Date.now(); if(!live){ liveAt=0; talkStop(); } if(!live) box.classList.remove('big');
    box.innerHTML=`<div class="hd"><b>${voice?'📞':'📹'} ${live&&who?esc(who):voice?'Voice call':'Video call'}</b>${live?`<span class="tm">${fmtT()}</span>`:''}<button class="x" data-v="close" title="Close">✕</button></div><div class="bd">${bd}${msg?`<div class="err">${esc(msg)}</div>`:''}</div>`;
    const me=$('#vcMe',box); if(me&&local&&me.srcObject!==local) me.srcObject=local; const th=$('#vcThem',box); if(th&&remote&&th.srcObject!==remote){ th.srcObject=remote; th.play&&th.play().catch(()=>{}); } if(live&&remote) talkStart(remote); }
  /* call timer + "they're talking" glow + ringtone */
  let liveAt=0, talkAC=null, talkSrc=null, talkS=null, ringAC=null, ringT=null;
  const fmtT=()=>{ const s=liveAt?Math.floor((Date.now()-liveAt)/1000):0; return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };
  setInterval(()=>{ const t=box&&box.querySelector('.hd .tm'); if(t) t.textContent=fmtT(); },1000);
  function talkStart(st){ if(talkS===st) return; talkStop(); talkS=st; try{ if(!st.getAudioTracks().length) return; talkAC=talkAC||new (window.AudioContext||window.webkitAudioContext)(); if(talkAC.state==='suspended') talkAC.resume().catch(()=>{});
      const an=talkAC.createAnalyser(); an.fftSize=512; talkSrc=talkAC.createMediaStreamSource(st); talkSrc.connect(an); const buf=new Uint8Array(an.fftSize);
      const loop=()=>{ if(talkS!==st) return; an.getByteTimeDomainData(buf); let m=0; for(let i=0;i<buf.length;i+=4){ const v=Math.abs(buf[i]-128); if(v>m) m=v; } const v=box&&box.querySelector('.vids'); if(v) v.classList.toggle('talk',m>14); setTimeout(loop,120); }; loop(); }catch(e){} }
  function talkStop(){ talkS=null; try{ talkSrc&&talkSrc.disconnect(); }catch(e){} talkSrc=null; }
  function ringStart(){ ringStop(); try{ ringAC=ringAC||new (window.AudioContext||window.webkitAudioContext)(); if(ringAC.state==='suspended') ringAC.resume().catch(()=>{});
      const beep=()=>{ const t=ringAC.currentTime; for(const [f,d] of [[660,0],[880,.16],[660,.42],[880,.58]]){ const o=ringAC.createOscillator(), g=ringAC.createGain(); o.type='triangle'; o.frequency.value=f; g.gain.setValueAtTime(.0001,t+d); g.gain.exponentialRampToValueAtTime(.08,t+d+.02); g.gain.exponentialRampToValueAtTime(.0001,t+d+.15); o.connect(g); g.connect(ringAC.destination); o.start(t+d); o.stop(t+d+.16); } };
      beep(); ringT=setInterval(beep,2200); }catch(e){} }
  function ringStop(){ clearInterval(ringT); ringT=null; }
  const hueOf=s=>{ let h=0; for(const c of String(s)) h=(h*31+c.charCodeAt(0))>>>0; return h%360; };
  function fail(t){ msg=t; open(); }
  function onClick(e){ const b=e.target.closest('[data-v]'); if(!b) return; const v=b.dataset.v; msg='';
    if(v==='big'){ box.classList.toggle('big'); render(); return; } if(v==='close'){ if(state!=='idle') end(); box.remove(); box=null; return; } if(v==='start') startRoom(); if(v==='join') joinRoom($('#vcIn',box).value); if(v==='end') end();
    if(v==='mic'&&local){ micOn=!micOn; local.getAudioTracks().forEach(t=>t.enabled=micOn); render(); } if(v==='cam'&&local){ camOn=!camOn; local.getVideoTracks().forEach(t=>t.enabled=camOn); render(); } }
  const why=e=>{ const n=e&&(e.type||e.name||''); return n==='NotAllowedError'||n==='SecurityError'?(voice?'Microphone blocked — allow the microphone for this site, then try again.':'Camera blocked — allow camera and microphone for this site, then try again.'):n==='NotFoundError'?(voice?'No microphone found on this device.':'No camera found on this device.'):n==='peer-unavailable'?(who?`${who} isn't online right now.`:'No room with that code — check it with your friend.'):n==='unavailable-id'?'That code is busy — try again.':n==='network'||n==='server-error'||n==='socket-error'?'Could not reach the call server — check your internet.':e&&e.message==='peerjs'?'Could not load the video-call library.':'Something went wrong — try again.'; };
  /* your own line: while you're signed in, people can ring you */
  async function listen(){ const a=acct(); if(!a||mePeer) return; try{ await loadPeer(); }catch(e){ return; }
    const pr=NP(uid(a.name)); mePeer=pr; pr.__mine=1;
    pr.on('error',e=>{ if(e.type==='unavailable-id'||e.type==='invalid-id'){ try{ pr.destroy(); }catch(x){} if(mePeer===pr) mePeer=null; listenRetry(); } else if(call&&state!=='live'){ const m=why(e); end(); fail(m); } });
    hook(pr);
    pr.on('disconnected',()=>{ setTimeout(()=>{ try{ if(!pr.destroyed&&pr.disconnected) pr.reconnect(); }catch(e){} },1500); }); }
  /* the same account open in another tab (or a stale connection) holds your line: try again in a bit */
  let retries=0; function listenRetry(){ if(retries++>20) return; setTimeout(()=>{ if(mePeer&&!mePeer.__mine&&state==='idle'){ try{ mePeer.destroy(); }catch(e){} mePeer=null; } if(!mePeer) listen(); },20000); }
  const busy=()=>!!(call||state!=='idle'||(window.RRGROUP&&RRGROUP.inCall));
  /* little messages between the two browsers: declined, busy, cancelled, group invites */
  let ringPeer=null, ringClose=null;
  function note(peerId,t){ const p=mePeer; if(!p||!p.open||!peerId) return; try{ const cn=p.connect(peerId,{reliable:true}); if(cn) cn.on('open',()=>{ try{ cn.send({t}); }catch(e){} setTimeout(()=>{ try{ cn.close(); }catch(e){} },1500); }); }catch(e){} }
  function hook(p){ p.on('call',c=>{ const md=c.metadata||{}; if(md.watch){ handleWatch(c,md); return; } if(busy()){ note(c.peer,'busy'); setTimeout(()=>{ try{ c.close(); }catch(e){} },300); return; } incoming(c); });
    p.on('connection',cn=>{ cn.on('data',d=>{ const t=d&&d.t;
      if(t==='ginvite') groupInvite(String(d.from||'Someone').slice(0,20));
      else if((t==='decline'||t==='busy')&&state==='calling'&&call&&cn.peer===call.peer){ const nm=who||'They'; end(); fail(t==='busy'?`${nm} is busy right now — try again in a bit.`:`${nm} declined the call.`); }
      else if(t==='cancel'&&ringPeer===cn.peer&&ringClose) ringClose();
      setTimeout(()=>{ try{ cn.close(); }catch(e){} },500); }); }); }
  /* invites to the group video chat arrive straight through the call connection */
  function groupInvite(from){ css(); const el=document.createElement('div'); el.id='rrRing'; el.style.top='90px';
    el.innerHTML=`<div style="font-size:30px">👥</div><b style="font-size:17px">${esc(from)}</b> invited you to the group video call<div class="row"><button class="b go" data-g="yes">Join</button><button class="b" data-g="no">No thanks</button></div>`;
    document.body.appendChild(el); const t=setTimeout(()=>el.remove(),45000); try{ (window.RRCOIN&&RRCOIN.toast)&&RRCOIN.toast(`👥 ${from} invited you to the group video call`,'#4ade80'); }catch(e){}
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-g]'); if(!b) return; clearTimeout(t); el.remove(); if(b.dataset.g==='yes'){ if(PAGE==='call'&&window.RRGROUP) RRGROUP.join(); else location.href='call#join'; } }); }
  async function invite(name){ const a=acct(); if(!a) return 'Sign in first.'; try{ await loadPeer(); }catch(e){ return 'Could not load the video-call library.'; } const p=await anyPeer();
    return new Promise(res=>{ let done=false; const fin=v=>{ if(!done){ done=true; res(v); } }; const c=p.connect(uid(name),{reliable:true});
      if(!c) return fin(`Couldn't reach ${name}.`); c.on('open',()=>{ c.send({t:'ginvite',from:a.name}); setTimeout(()=>{ try{ c.close(); }catch(e){} },1500); fin(''); });
      c.on('error',()=>fin(`Couldn't reach ${name}.`)); setTimeout(()=>fin(`${name} isn't reachable right now (they may have just left).`),7000); }); }
  async function anyPeer(){ if(mePeer&&mePeer.open) return mePeer; if(mePeer&&!mePeer.destroyed) return new Promise(r=>{ mePeer.once('open',()=>r(mePeer)); setTimeout(()=>r(mePeer),4000); });
    await loadPeer(); mePeer=NP(); mePeer.on('error',e=>{ if(call&&state!=='live'){ const m=why(e); end(); fail(m); } }); hook(mePeer); return new Promise(r=>mePeer.once('open',()=>r(mePeer))); }
  function incoming(c){ css(); const from=String((c.metadata&&c.metadata.from)||'Someone').slice(0,20), vo=!!(c.metadata&&c.metadata.voice); if(ring) ring.remove(); ring=document.createElement('div'); ring.id='rrRing';
    ring.innerHTML=`<div class="rav" style="background:linear-gradient(135deg,hsl(${hueOf(from)},70%,52%),hsl(${(hueOf(from)+50)%360},70%,40%))">${esc((from.trim()[0]||'?').toUpperCase())}</div><b style="font-size:18px">${esc(from)}</b><div class="m" style="color:#94a3b8;margin-top:2px">${vo?'📞 Incoming voice call':'📹 Incoming video call'}</div><div class="row"><button class="b go" data-r="yes">Accept</button><button class="b red" data-r="no">Decline</button></div>`;
    document.body.appendChild(ring); ringStart(); let done=false; const close=()=>{ ringStop(); if(ring){ ring.remove(); ring=null; } ringPeer=null; ringClose=null; };
    ringPeer=c.peer; ringClose=()=>{ if(!done){ done=true; clearTimeout(t); close(); try{ c.close(); }catch(e){} } };
    const t=setTimeout(()=>{ if(!done){ done=true; close(); try{ c.close(); }catch(e){} } },30000); c.on('close',()=>{ if(!done){ done=true; clearTimeout(t); close(); } });
    try{ (window.RRCOIN&&RRCOIN.toast)&&RRCOIN.toast(`${vo?'📞':'📹'} ${from} is calling you`,'#4ade80'); }catch(e){}
    ring.addEventListener('click',async e=>{ const b=e.target.closest('[data-r]'); if(!b||done) return; done=true; clearTimeout(t); close();
      if(b.dataset.r==='no'){ note(c.peer,'decline'); setTimeout(()=>{ try{ c.close(); }catch(x){} },300); return; }
      if(local&&state==='idle'){ try{ local.getTracks().forEach(t=>t.stop()); }catch(x){} local=null; } voice=vo; try{ await cam(); }catch(x){ try{ c.close(); }catch(y){} return fail(why(x)); } call=c; who=from; c.answer(local); wire(c); state='live'; open(); }); }
  async function callUser(name,opts){ if(state!=='idle'){ open(); return; } if(window.RRGROUP&&RRGROUP.inCall&&!(opts&&opts.bot)){ fail('Leave the group call first — your camera is in use there.'); return; } const a=acct(); if(!a){ fail('Sign in to your account to video call people.'); return; }
    if(String(name).toLowerCase()===a.name.toLowerCase()) return; who=String(name).slice(0,20); msg='';
    if(opts&&opts.bot) return pebbleCall(who);
    if(local){ try{ local.getTracks().forEach(t=>t.stop()); }catch(x){} local=null; } voice=!!(opts&&opts.voice);
    try{ await loadPeer(); await cam(); }catch(e){ const m=why(e); end(); return fail(m); }
    state='calling'; open(); const p=await anyPeer(); if(state!=='calling') return;
    const c=p.call(uid(name),local,{metadata:{from:a.name,voice}}); if(!c){ end(); return fail('Could not start the call.'); } call=c; wire(c);
    tmo=setTimeout(()=>{ if(state==='calling'){ end(); fail(`${who} didn't answer.`); } },32000); }
  async function startRoom(tries){ try{ await loadPeer(); await cam(); }catch(e){ return fail(why(e)); }
    code=''; for(let i=0;i<5;i++) code+=ABC[Math.floor(Math.random()*ABC.length)]; state='wait'; who=''; render(); roomPeer=NP(ROOM+code);
    roomPeer.on('error',e=>{ if(e.type==='unavailable-id'&&(tries||0)<3){ roomPeer.destroy(); roomPeer=null; startRoom((tries||0)+1); return; } if(state!=='live'){ const m=why(e); end(); fail(m); } });
    roomPeer.on('call',c=>{ if(call){ c.close(); return; } call=c; c.answer(local); wire(c); }); }
  async function joinRoom(raw){ const c2=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5); if(c2.length!==5) return fail('Type the 5-letter code your friend sees.');
    try{ await loadPeer(); await cam(); }catch(e){ return fail(why(e)); } code=c2; who=''; state='connecting'; render(); const p=await anyPeer(); if(state!=='connecting') return;
    const c=p.call(ROOM+code,local,{metadata:{from:(acct()||{}).name||'Player'}}); if(!c){ end(); return fail('Could not start the call.'); } call=c; wire(c);
    tmo=setTimeout(()=>{ if(state==='connecting'){ end(); fail('No answer — check the code with your friend.'); } },20000); }
  function wire(c){ c.on('stream',s=>{ remote=s; state='live'; clearTimeout(tmo); render(); }); c.on('close',()=>{ if(state!=='idle'){ const was=state; end(); fail(was==='calling'?`${who||'They'} declined or ${who?'is':'are'} busy right now.`:'The call ended.'); } }); c.on('error',()=>{ if(state!=='idle'){ end(); fail('The call dropped.'); } }); }
  /* the test bot: a pebble on the sand, sent as a video stream */
  async function pebbleCall(name){ const cv=document.createElement('canvas'); cv.width=480; cv.height=360; const x=cv.getContext('2d'); const t0=performance.now();
    const spots=Array.from({length:40},(_,i)=>({a:Math.random()*6.28,r:Math.random(),s:1+Math.random()*2.5,c:Math.random()<.5?'rgba(40,40,45,.35)':'rgba(255,255,255,.25)'}));
    const draw=()=>{ if(!bot) return; const t=(performance.now()-t0)/1000; const g=x.createLinearGradient(0,0,0,360); g.addColorStop(0,'#e9d7a8'); g.addColorStop(1,'#c9ad73'); x.fillStyle=g; x.fillRect(0,0,480,360);
      for(let i=0;i<220;i++){ x.fillStyle=`rgba(${120+(i*37)%60},${100+(i*53)%50},${60+(i*29)%40},.35)`; x.fillRect((i*97)%480,(i*61)%360,2,2); }
      const cx=240+Math.sin(t*.7)*4, cy=200+Math.sin(t*1.3)*2, rx=120, ry=78;
      x.fillStyle='rgba(60,45,20,.35)'; x.beginPath(); x.ellipse(cx+14,cy+ry*.72,rx*.95,ry*.32,0,0,7); x.fill();
      const pg=x.createRadialGradient(cx-40,cy-35,10,cx,cy,rx*1.1); pg.addColorStop(0,'#c4c7cc'); pg.addColorStop(.55,'#8a8f98'); pg.addColorStop(1,'#4b5059'); x.fillStyle=pg; x.beginPath(); x.ellipse(cx,cy,rx,ry,-.08,0,7); x.fill();
      for(const s of spots){ x.fillStyle=s.c; x.beginPath(); x.arc(cx+Math.cos(s.a)*s.r*rx*.85,cy+Math.sin(s.a)*s.r*ry*.8,s.s,0,7); x.fill(); }
      x.fillStyle='rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(cx-42,cy-36,30,12,-.4,0,7); x.fill();
      /* two little eyes that blink, so it's clearly a friendly pebble */ const bl=(t%4)<.15?.15:1; x.fillStyle='#111'; for(const ex of [-24,24]){ x.beginPath(); x.ellipse(cx+ex,cy-6,6,9*bl,0,0,7); x.fill(); } x.strokeStyle='#111'; x.lineWidth=3; x.beginPath(); x.arc(cx,cy+12,14,.2,Math.PI-.2); x.stroke();
      x.fillStyle='rgba(15,23,42,.75)'; x.fillRect(0,320,480,40); x.fillStyle='#fff'; x.font='700 18px system-ui'; x.textAlign='left'; x.fillText(`🪨 ${name} — test bot`,12,346); x.textAlign='right'; x.fillText('LIVE ●',468,346);
      requestAnimationFrame(draw); };
    bot={cv}; state='calling'; open(); try{ await cam(); }catch(e){ local=null; } if(!bot) return;
    tmo=setTimeout(()=>{ if(!bot) return; remote=cv.captureStream(24); state='live'; draw(); render(); },1600); }
  function end(){ clearTimeout(tmo); if(state==='calling'&&call&&!bot) note(call.peer,'cancel'); try{ call&&call.close(); }catch(e){} try{ roomPeer&&roomPeer.destroy(); }catch(e){} call=null; roomPeer=null; bot=null; if(remote){ try{ remote.getTracks().forEach(t=>t.stop()); }catch(e){} } remote=null;
    if(local){ local.getTracks().forEach(t=>t.stop()); local=null; } state='idle'; code=''; micOn=camOn=true; render(); }
  function drag(el){ let sx=0, sy=0, ox=0, oy=0, on=false; el.addEventListener('pointerdown',e=>{ if(!e.target.closest('.hd')||e.target.closest('button')) return; on=true; const r=el.getBoundingClientRect(); sx=e.clientX; sy=e.clientY; ox=r.left; oy=r.top; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove',e=>{ if(!on) return; el.style.left=Math.max(0,Math.min(innerWidth-60,ox+e.clientX-sx))+'px'; el.style.top=Math.max(0,Math.min(innerHeight-40,oy+e.clientY-sy))+'px'; el.style.right='auto'; });
    el.addEventListener('pointerup',()=>{ on=false; }); }
  addEventListener('pagehide',()=>{ if(state!=='idle') end(); try{ mePeer&&mePeer.destroy(); }catch(e){} mePeer=null; });
  if(!ADMIN){ addEventListener('pageshow',e=>{ if(e.persisted) setTimeout(listen,1000); });
  setInterval(()=>{ if(document.hidden||state!=='idle') return; if(!mePeer||mePeer.destroyed) listen(); else if(mePeer.disconnected){ try{ mePeer.reconnect(); }catch(e){} } },60000); }
  /* ===== live view (spectate): stream this page's game canvas to a watcher, peer-to-peer ===== */
  const SERVER=(()=>{ try{ if(localStorage.getItem('rrSrv')==='relay') return location.origin+'/rr'; }catch(e){} return 'https://rink-rivals-rooms.mitchellchad2026.workers.dev'; })();
  const api=(op,b)=>fetch(SERVER+'/acct',{method:'POST',body:JSON.stringify({op,...(b||{})})}).then(r=>r.json()).catch(()=>({err:'net'}));
  let watchStream=null, watchTimer=null, watchers=0, watchChip=null, watchGL=null;
  function captureGame(){ if(watchStream) return watchStream;
    const off=document.createElement('canvas'); off.width=960; off.height=540; const x=off.getContext('2d');
    function pick(){ return [...document.querySelectorAll('canvas')].filter(c=>{ try{ const r=c.getBoundingClientRect(); return c.width>40&&c.height>40&&r.width>40&&r.height>40&&getComputedStyle(c).visibility!=='hidden'&&getComputedStyle(c).display!=='none'; }catch(e){ return false; } }); }
    /* 3D (WebGL) canvases read back blank outside their own draw call, so each one is read through its own live
       video stream instead; plain 2D canvases (HUD, menus) are copied directly */
    const glv=new Map(); watchGL=glv;
    const isGL=c=>{ if(c.__rrGL!==undefined) return c.__rrGL; let g=null; try{ g=c.getContext('webgl2'); }catch(e){} if(!g){ try{ g=c.getContext('webgl')||c.getContext('experimental-webgl'); }catch(e){} } return (c.__rrGL=!!g); };
    const srcOf=c=>{ if(!isGL(c)||!c.captureStream) return c; let v=glv.get(c); if(!v){ v=document.createElement('video'); v.muted=true; v.playsInline=true; v.setAttribute('playsinline',''); try{ v.srcObject=c.captureStream(15); v.play().catch(()=>{}); }catch(e){ return c; } glv.set(c,v); } return v.readyState>=2?v:null; };
    function frame(){ const cvs=pick(); x.fillStyle='#0a0f1e'; x.fillRect(0,0,off.width,off.height);
      if(!cvs.length){ x.fillStyle='#64748b'; x.font='600 26px system-ui'; x.textAlign='center'; x.fillText('On a menu (no game drawing right now)',480,270); return; }
      /* union box of all game canvases, in page pixels, mapped into the 960×540 frame */
      let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; const boxes=cvs.map(c=>{ const r=c.getBoundingClientRect(); x0=Math.min(x0,r.left); y0=Math.min(y0,r.top); x1=Math.max(x1,r.right); y1=Math.max(y1,r.bottom); return [c,r]; });
      const bw=Math.max(1,x1-x0), bh=Math.max(1,y1-y0), sc=Math.min(off.width/bw,off.height/bh), ox=(off.width-bw*sc)/2, oy=(off.height-bh*sc)/2;
      for(const [c,r] of boxes){ const s2=srcOf(c); if(!s2) continue; try{ x.drawImage(s2,ox+(r.left-x0)*sc,oy+(r.top-y0)*sc,r.width*sc,r.height*sc); }catch(e){} } }
    frame(); watchTimer=setInterval(frame,80);   /* ~12 fps — plenty to spectate, light on the device */
    watchStream=off.captureStream(12); return watchStream; }
  function stopCaptureIfIdle(){ if(watchers<=0){ clearInterval(watchTimer); watchTimer=null; if(watchStream){ try{ watchStream.getTracks().forEach(t=>t.stop()); }catch(e){} watchStream=null; } if(watchGL){ for(const v of watchGL.values()){ try{ v.srcObject.getTracks().forEach(t=>t.stop()); }catch(e){} v.srcObject=null; } watchGL=null; } if(watchChip){ watchChip.remove(); watchChip=null; } } }
  function showWatchChip(label){ if(watchChip) return; css(); watchChip=document.createElement('div'); watchChip.id='rrWatchChip';
    watchChip.style.cssText='position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:2147482400;background:rgba(220,38,38,.92);color:#fff;border-radius:999px;padding:5px 12px;font:800 12px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.4);pointer-events:none';
    watchChip.textContent='👁️ '+label; document.body.appendChild(watchChip); }
  function serveWatch(c,label){ let s; try{ s=captureGame(); }catch(e){ try{ c.close(); }catch(x){} return; } if(!s){ try{ c.close(); }catch(x){} return; }
    watchers++; showWatchChip(label); try{ c.answer(s); }catch(e){} c.on('close',()=>{ watchers=Math.max(0,watchers-1); stopCaptureIfIdle(); }); c.on('error',()=>{ watchers=Math.max(0,watchers-1); stopCaptureIfIdle(); }); }
  async function handleWatch(c,md){ const a=acct(); if(!a){ try{ c.close(); }catch(e){} return; }
    if(md.watch==='admin'){ const r=await api('watchChk',{token:a.token}); if(!r||!r.ok){ try{ c.close(); }catch(e){} return; } serveWatch(c,'An admin is watching you'); return; }
    /* a player wants to spectate — ask first */
    css(); const el=document.createElement('div'); el.id='rrRing'; el.style.top='90px'; const from=String(md.from||'Someone').slice(0,20);
    el.innerHTML=`<div style="font-size:30px">👁️</div><b style="font-size:17px">${esc(from)}</b> wants to watch your game<div class="row"><button class="b go" data-w="yes">Allow</button><button class="b red" data-w="no">No</button></div>`;
    document.body.appendChild(el); let done=false; const t=setTimeout(()=>{ if(!done){ done=true; el.remove(); try{ c.close(); }catch(e){} } },25000);
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-w]'); if(!b||done) return; done=true; clearTimeout(t); el.remove(); if(b.dataset.w==='yes') serveWatch(c,from+' is watching'); else { try{ c.close(); }catch(x){} } }); }
  /* the watcher side: start watching someone (admin page / call page). returns {stop}. onStream(stream), onEnd() */
  async function watch(name,opts,onStream,onEnd){ const a=acct(); if(!a) { onEnd&&onEnd('Sign in first.'); return null; } try{ await loadPeer(); }catch(e){ onEnd&&onEnd('Could not load the library.'); return null; }
    const p=await anyPeer();
    /* send a tiny blank track so WebRTC has something to negotiate — otherwise the return video never flows */
    let dummy; try{ const cv=document.createElement('canvas'); cv.width=cv.height=16; const cx=cv.getContext('2d'); cx.fillRect(0,0,16,16); setInterval(()=>{ cx.fillStyle=cx.fillStyle==='#000000'?'#010101':'#000000'; cx.fillRect(0,0,16,16); },1000); dummy=cv.captureStream(1); }catch(e){ dummy=null; }
    const c=p.call(uid(name),dummy||undefined,{metadata:{watch:(opts&&opts.admin)?'admin':'peer',from:a.name,by:a.name}});
    if(!c){ onEnd&&onEnd(`Couldn't reach ${name}.`); return null; } let ended=false; const stop=()=>{ if(ended) return; ended=true; try{ c.close(); }catch(e){} };
    const to=setTimeout(()=>{ if(!ended){ stop(); onEnd&&onEnd(`${name} isn't watchable right now (not online, or not in a game).`); } },15000);
    c.on('stream',s=>{ clearTimeout(to); onStream&&onStream(s); }); c.on('close',()=>{ clearTimeout(to); if(!ended){ ended=true; onEnd&&onEnd(); } }); c.on('error',()=>{ clearTimeout(to); if(!ended){ ended=true; onEnd&&onEnd(`${name} isn't watchable right now.`); } });
    return {stop}; }
  /* start listening a few seconds after the page loads, so games load first */
  if(!ADMIN) setTimeout(()=>{ if(!document.hidden) listen(); else addEventListener('visibilitychange',function v(){ if(!document.hidden){ removeEventListener('visibilitychange',v); listen(); } }); },2500);
  if(/[?&]test\b/.test(location.search)) window.__rrCap=()=>captureGame();
  /* ===== admin spectate of ANY page (home, stocks, messages, menus, games) =====
     HQ asks the server, the server tells this player (through the normal heartbeat) which watcher to connect to.
     This page then sends a live copy of itself every 1.5 s, plus a video of the game screen when there is one.
     The player always sees "An admin is watching you" while it runs. It follows them from page to page. */
  let wm=null, wmLeaving=false; const WMK='rrWatchMe'; addEventListener('pagehide',()=>{ wmLeaving=true; });
  function wmSnap(full){ const doc=document.documentElement, base={w:innerWidth,h:innerHeight,sx:Math.round(scrollX),sy:Math.round(scrollY),url:location.pathname.replace(/^.*\//,'')+location.search,title:document.title,page:PAGE||'home',vis:document.visibilityState,ts:Date.now()};
    let cl; try{ cl=doc.cloneNode(true); }catch(e){ return base; }
    const oc=[...doc.querySelectorAll('canvas')], cc=[...cl.querySelectorAll('canvas')];
    cc.forEach((c,i)=>{ const o=oc[i], img=document.createElement('img'); img.setAttribute('style',(o&&o.getAttribute('style')||'')+';object-fit:fill'); img.className=o&&o.className||''; let src='';
      try{ const r=o.getBoundingClientRect(); img.setAttribute('width',Math.round(r.width)); img.setAttribute('height',Math.round(r.height)); if(r.width>16&&r.height>16&&r.bottom>0&&r.top<innerHeight){ const sc=Math.min(1,420/Math.max(1,o.width)), t=document.createElement('canvas'); t.width=Math.max(1,Math.round(o.width*sc)); t.height=Math.max(1,Math.round(o.height*sc)); const x=t.getContext('2d'); x.drawImage(o,0,0,t.width,t.height);
          const px=x.getImageData(t.width>>1,t.height>>1,1,1).data, px2=x.getImageData(t.width>>2,t.height>>2,1,1).data; if(px[3]||px2[3]) src=t.toDataURL('image/jpeg',.5); } }catch(e){}
      if(src) img.setAttribute('src',src); else img.setAttribute('alt',''); c.replaceWith(img); });
    cl.querySelectorAll('script,noscript,#rrWatchChip,link[rel=preload],link[rel=modulepreload]').forEach(e=>e.remove());
    /* big drawings far off-screen are left out (keeps the copy small); an empty box of the same size holds their place */
    const os=[...doc.querySelectorAll('svg')], cs=[...cl.querySelectorAll('svg')]; if(os.length===cs.length) cs.forEach((c,i)=>{ const o=os[i]; if(o.parentNode&&o.parentNode.closest&&o.parentNode.closest('svg')) return; let r; try{ r=o.getBoundingClientRect(); }catch(e){ return; } if(r.bottom<-300||r.top>innerHeight+300||r.right<-300||r.left>innerWidth+300||r.width===0){ const ph=document.createElement('i'); ph.setAttribute('style',`display:inline-block;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px`); c.replaceWith(ph); } });
    cl.querySelectorAll('iframe,video').forEach(e=>{ const d=document.createElement('div'); d.setAttribute('style',(e.getAttribute('style')||'')+';background:#111827;color:#94a3b8;display:flex;align-items:center;justify-content:center;font:700 14px system-ui'); d.className=e.className; d.textContent=e.tagName==='IFRAME'?'📺 embedded game / page':'🎬 video'; e.replaceWith(d); });
    const oi=[...doc.querySelectorAll('input,textarea,select')], ci=[...cl.querySelectorAll('input,textarea,select')];
    ci.forEach((c,i)=>{ const o=oi[i]; if(!o) return; try{ if(o.type==='password') c.setAttribute('value','••••'); else if(o.tagName==='TEXTAREA') c.textContent=o.value; else if(o.tagName==='SELECT'){ const op=c.options[o.selectedIndex]; if(op) op.setAttribute('selected',''); } else if(o.type==='checkbox'||o.type==='radio'){ if(o.checked) c.setAttribute('checked',''); else c.removeAttribute('checked'); } else c.setAttribute('value',o.value); }catch(e){} });
    cl.querySelectorAll('[src],[href]').forEach(e=>{ for(const at of ['src','href']){ const v=e.getAttribute(at); if(v&&!/^(data:|blob:|#|javascript:|mailto:)/i.test(v)){ try{ e.setAttribute(at,new URL(v,location.href).href); }catch(x){} } } });
    let h=''; try{ h='<!doctype html>'+cl.outerHTML.replace(/url\((['"]?)(?!data:|https?:|blob:|#)([^'")]+)\1\)/g,(m,q,u)=>{ try{ return 'url('+q+new URL(u,location.href).href+q+')'; }catch(e){ return m; } }); }catch(e){}
    if(h.length>4e6) h=h.replace(/src="data:image\/jpeg[^"]*"/g,'');
    return {...base,html:h}; }
  function wmHash(t){ let a=0; const n=t.length, st=Math.max(1,Math.floor(n/4000)); for(let i=0;i<n;i+=st) a=(a*31+t.charCodeAt(i))|0; return n+':'+a; }
  function wmGame(){ return [...document.querySelectorAll('canvas')].some(c=>{ const r=c.getBoundingClientRect(); return r.width>=240&&r.height>=160&&getComputedStyle(c).display!=='none'; }); }
  function wmSend(){ const W=wm; if(!W||!W.c||!W.c.open) return; let s; try{ s=wmSnap(); }catch(e){ return; } const hh=s.html?wmHash(s.html):''; if(hh&&((hh===W.lh&&Date.now()-W.lf<15000)||(s.html.length>300000&&Date.now()-W.lf<3000))){ delete s.html; } else { W.lh=hh; W.lf=Date.now(); } s.game=!!W.call; try{ W.c.send(s); }catch(e){} }
  function wmVid(){ const W=wm; if(!W||W.call||!W.p||!wmGame()) return; let st; try{ st=captureGame(); }catch(e){ return; } if(!st) return; watchers++; let c; try{ c=W.p.call(W.peerId,st,{metadata:{wm:1}}); }catch(e){ c=null; } if(!c){ watchers=Math.max(0,watchers-1); return; } W.call=c;
    const done=()=>{ if(W.call===c){ W.call=null; watchers=Math.max(0,watchers-1); stopCaptureIfIdle(); } }; c.on('close',done); c.on('error',done); }
  function watchStop(keep){ const W=wm; wm=null; if(!keep&&!wmLeaving){ try{ sessionStorage.removeItem(WMK); }catch(e){} } if(W){ clearInterval(W.t); clearInterval(W.t2); try{ W.call&&W.call.close(); }catch(e){} try{ W.c&&W.c.close(); }catch(e){} try{ W.p&&W.p.destroy(); }catch(e){} }
    if(watchers<=0&&watchChip){ watchChip.remove(); watchChip=null; } }
  async function watchMe(d){ if(ADMIN) return; d=d||{}; const peerId=String(d.peer||''), exp=+d.exp||0; if(!/^arcrivw-[a-z0-9-]+$/i.test(peerId)||exp<Date.now()) return;
    try{ sessionStorage.setItem(WMK,JSON.stringify({peer:peerId,exp})); }catch(e){}
    if(wm&&wm.peerId===peerId) return; watchStop(true); const W=wm={peerId,tries:0};
    showWatchChip('An admin is watching you');
    try{ await loadPeer(); }catch(e){ return; } if(wm!==W) return;
    const go=()=>{ if(wm!==W) return; const p=W.p=NP(); 
      p.on('open',()=>{ if(wm!==W) return; const c=W.c=p.connect(peerId,{reliable:true});
        c.on('open',()=>{ W.tries=0; wmSend(); clearInterval(W.t); W.t=setInterval(wmSend,1500); clearInterval(W.t2); W.t2=setInterval(wmVid,4000); wmVid(); });
        c.on('data',m=>{ if(m&&m.stop) watchStop(); });
        c.on('close',()=>{ if(wm===W) watchStop(); }); });
      p.on('error',e=>{ if(wm!==W) return; if(e&&e.type==='peer-unavailable'){ watchStop(); return; } if(W.tries++<4){ try{ p.destroy(); }catch(x){} setTimeout(go,3000); } }); };
    go(); }
  /* keep being watched after moving to another page */
  setTimeout(()=>{ try{ const o=JSON.parse(sessionStorage.getItem(WMK)||'null'); if(o&&o.exp>Date.now()) watchMe(o); else sessionStorage.removeItem(WMK); }catch(e){} },400);
  window.RRVIDEO={ watchMe, watchStop, open, callUser, end, listen, invite, watch, get state(){ return state; }, get line(){ return mePeer?{id:mePeer.id,mine:!!mePeer.__mine,open:mePeer.open,disc:mePeer.disconnected,dead:mePeer.destroyed}:null; } };
})();
