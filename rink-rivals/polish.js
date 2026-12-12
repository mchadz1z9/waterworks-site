/* Arcade Rivals polish: site-wide extras that make the site feel nicer.
   Command palette (Ctrl/Cmd+K), scroll progress bar, page-load bar + fade,
   cursor sparkles, click bursts, card tilt + shine, away-tab title, Konami egg,
   December snow, holiday countdown, shortcut help (?), idle screensaver, nicer
   scrollbars/selection. Everything can be switched off in the ✨ menu, and all
   motion respects "reduce motion". */
(function(){ if(window.RRPOLISH) return;
  const LSg=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, LSs=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const PAGE=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'')||'index', HOME=PAGE==='index'||PAGE==='';
  const RM=matchMedia('(prefers-reduced-motion: reduce)').matches, FINE=matchMedia('(pointer:fine)').matches;
  const DEF={blips:false,lucky:true,trail:true,burst:true,tilt:true,snow:true,progress:true,fade:true,away:true,saver:true};
  const opt=Object.assign({},DEF,LSg('rrPolish',{}));
  const on=k=>opt[k]&&!(RM&&['trail','burst','tilt','snow','fade','saver'].includes(k));
  // "content" pages scroll; full-screen games don't. Effects that could get in the way of play only run on content pages.
  const isContent=()=>HOME||document.documentElement.scrollHeight>innerHeight*1.25;

  const css=document.createElement('style'); css.textContent=`
  ::selection{background:#c026d3;color:#fff}
  html{scrollbar-color:#7c3aed #0f172a}
  ::-webkit-scrollbar{width:11px;height:11px}::-webkit-scrollbar-track{background:#0f172a}::-webkit-scrollbar-thumb{background:linear-gradient(#7c3aed,#db2777);border-radius:8px;border:2px solid #0f172a}
  #rrProg{position:fixed;left:0;top:0;height:3px;width:0;z-index:99990;background:linear-gradient(90deg,#22d3ee,#a855f7,#f472b6);box-shadow:0 0 8px #a855f7;pointer-events:none;transition:width .08s linear}
  #rrLoad{position:fixed;left:0;top:0;height:3px;width:0;z-index:99991;background:#fde68a;box-shadow:0 0 10px #fde68a;pointer-events:none;opacity:0}
  #rrLoad.go{opacity:1;animation:rrLoadA 2.2s cubic-bezier(.1,.7,.2,1) forwards}@keyframes rrLoadA{0%{width:0}100%{width:88%}}
  body.rrFade{animation:rrFadeIn .28s ease-out}@keyframes rrFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .rrSpark{position:fixed;pointer-events:none;z-index:99980;width:8px;height:8px;border-radius:50%;transform:translate(-50%,-50%);animation:rrSpk .7s ease-out forwards}
  @keyframes rrSpk{to{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(.2)}}
  .rrTiltOn a.card{transform:perspective(700px) rotateX(var(--rx,0)) rotateY(var(--ry,0)) translateY(var(--ty,0));transition:transform .15s ease-out}
  .rrTiltOn a.card::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),#ffffff40,transparent 55%);opacity:var(--go,0);transition:opacity .2s}
  #rrPal{position:fixed;inset:0;z-index:99995;background:#020617b3;backdrop-filter:blur(4px);display:flex;align-items:flex-start;justify-content:center;padding:9vh 12px 12px}
  #rrPal .bx{width:min(620px,100%);background:#0f172a;border:1px solid #6d28d9;border-radius:18px;box-shadow:0 30px 80px #000b,0 0 0 1px #a855f733;overflow:hidden;font:600 15px system-ui;color:#e2e8f0}
  #rrPal input{width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #334155;background:transparent;color:#fff;font:700 18px system-ui;padding:16px 18px;outline:none}
  #rrPal ul{list-style:none;margin:0;padding:6px;max-height:min(56vh,460px);overflow:auto}
  #rrPal li{display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:11px;cursor:pointer}
  #rrPal li .i{width:28px;text-align:center;font-size:19px}#rrPal li small{margin-left:auto;color:#94a3b8;font-weight:600;font-size:12px}
  #rrPal li.sel{background:linear-gradient(90deg,#6d28d9,#be185d)}#rrPal li.sel small{color:#fde68a}
  #rrPal .ft{padding:8px 14px;color:#94a3b8;font-size:12px;border-top:1px solid #1e293b;display:flex;gap:14px;flex-wrap:wrap}
  #rrPal kbd,#rrHelp kbd{background:#1e293b;border:1px solid #475569;border-bottom-width:2px;border-radius:6px;padding:1px 6px;font:700 12px ui-monospace,monospace;color:#fde68a}
  #rrSpBtn{position:absolute;right:6px;top:50%;transform:translateY(-50%);z-index:2;height:30px;padding:0 9px;border-radius:9px;border:1px solid #a855f788;background:#4c1d9588;color:#fde68a;font:800 12px system-ui;cursor:pointer;white-space:nowrap}
  #rrSpBtn:hover{background:#6d28d9}
  .search input{padding-right:84px!important}
  #rrHelp{position:fixed;inset:0;z-index:99994;background:#020617c4;display:flex;align-items:center;justify-content:center;padding:14px}
  #rrHelp .bx{background:#0f172a;border:1px solid #6d28d9;border-radius:18px;padding:18px 22px;color:#e2e8f0;font:600 14px system-ui;max-width:440px;width:100%}
  #rrHelp table{width:100%;border-collapse:collapse}#rrHelp td{padding:5px 4px;border-bottom:1px solid #1e293b}
  #rrSaver{position:fixed;inset:0;z-index:99993;background:#000;cursor:none;overflow:hidden}
  #rrSaver b{position:absolute;font:900 clamp(26px,5vw,48px) system-ui;white-space:nowrap;text-shadow:0 0 18px currentColor}
  #rrSaver small{position:absolute;left:0;right:0;bottom:18px;text-align:center;color:#64748b;font:600 13px system-ui}
  #rrHoli{display:inline-block;margin:8px auto 0;padding:5px 12px;border-radius:999px;background:linear-gradient(90deg,#14532d,#7f1d1d);border:1px solid #fde68a88;color:#fff;font:800 13px system-ui}
  html.rrRainbow{animation:rrRb 2.5s linear infinite}@keyframes rrRb{to{filter:hue-rotate(360deg)}}
  `; document.head.appendChild(css);

  /* ---------- toast ---------- */
  function toast(t,ms){ const d=document.createElement('div'); d.innerHTML=t; d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99996;background:#0f172af2;border:1px solid #a855f7;color:#fff;border-radius:14px;padding:9px 16px;font:700 14px system-ui;max-width:90vw;text-align:center;box-shadow:0 10px 30px #0009;pointer-events:none'; document.body.appendChild(d); setTimeout(()=>d.remove(),ms||2600); }

  /* ---------- scroll progress ---------- */
  const prog=document.createElement('div'); prog.id='rrProg';
  function upProg(){ const h=document.documentElement.scrollHeight-innerHeight; prog.style.width=(h>40?Math.min(100,scrollY/h*100):0)+'%'; }
  if(on('progress')){ document.body.appendChild(prog); addEventListener('scroll',upProg,{passive:true}); }

  /* ---------- page fade-in + load bar on internal links ---------- */
  const load=document.createElement('div'); load.id='rrLoad'; document.body.appendChild(load);
  if(on('fade')){ document.body.classList.add('rrFade'); setTimeout(()=>document.body.classList.remove('rrFade'),400); }
  addEventListener('click',e=>{ const a=e.target.closest&&e.target.closest('a[href]'); if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||a.target==='_blank'||a.hasAttribute('download')) return;
    let u; try{ u=new URL(a.href,location.href); }catch(x){ return; } if(u.origin!==location.origin||u.hash&&u.pathname===location.pathname) return; load.classList.remove('go'); void load.offsetWidth; load.classList.add('go'); });
  addEventListener('pageshow',()=>{ load.classList.remove('go'); });

  /* ---------- cursor sparkles + click bursts ---------- */
  const COLS=['#f472b6','#a855f7','#22d3ee','#fde68a','#4ade80'];
  function spark(x,y,dx,dy,size,c){ const s=document.createElement('i'); s.className='rrSpark'; s.style.left=x+'px'; s.style.top=y+'px'; s.style.background=c||COLS[(Math.random()*COLS.length)|0]; s.style.boxShadow='0 0 6px '+s.style.background; if(size){ s.style.width=s.style.height=size+'px'; } s.style.setProperty('--dx',dx+'px'); s.style.setProperty('--dy',dy+'px'); document.body.appendChild(s); setTimeout(()=>s.remove(),720); }
  let lastSp=0;
  addEventListener('pointermove',e=>{ if(!on('trail')||!FINE||e.pointerType!=='mouse'||!isContent()) return; const t=performance.now(); if(t-lastSp<28) return; lastSp=t; spark(e.clientX,e.clientY,(Math.random()-.5)*24,8+Math.random()*18,4+Math.random()*4); },{passive:true});
  addEventListener('pointerdown',e=>{ if(!on('burst')||!isContent()) return; const tg=e.target; if(tg&&tg.closest&&tg.closest('input,textarea,select,canvas,#rrPal')) return; for(let i=0;i<10;i++){ const a=i/10*Math.PI*2+Math.random()*.4, r=24+Math.random()*26; spark(e.clientX,e.clientY,Math.cos(a)*r,Math.sin(a)*r,5+Math.random()*4); } },{passive:true});

  /* ---------- card tilt + shine (home grid) ---------- */
  function tiltSetup(){ if(!HOME||!FINE) return; document.documentElement.classList.toggle('rrTiltOn',on('tilt')); }
  tiltSetup();
  addEventListener('pointermove',e=>{ if(!on('tilt')||!HOME||e.pointerType!=='mouse') return; const c=e.target.closest&&e.target.closest('a.card'); if(c!==tiltSetup.cur){ if(tiltSetup.cur){ const o=tiltSetup.cur.style; o.setProperty('--rx','0deg'); o.setProperty('--ry','0deg'); o.setProperty('--go','0'); o.setProperty('--ty','0'); } tiltSetup.cur=c; } if(!c) return;
    const r=c.getBoundingClientRect(), px=(e.clientX-r.left)/r.width, py=(e.clientY-r.top)/r.height, s=c.style; s.setProperty('--ry',((px-.5)*14).toFixed(1)+'deg'); s.setProperty('--rx',((.5-py)*14).toFixed(1)+'deg'); s.setProperty('--gx',(px*100).toFixed(0)+'%'); s.setProperty('--gy',(py*100).toFixed(0)+'%'); s.setProperty('--go','1'); s.setProperty('--ty','-3px'); },{passive:true});

  /* ---------- away-tab title ---------- */
  let realTitle=null;
  document.addEventListener('visibilitychange',()=>{ if(!on('away')) return; if(document.hidden){ realTitle=document.title; document.title='👀 Come back and play!'; } else if(realTitle!=null){ document.title=realTitle; realTitle=null; } });

  /* ---------- December snow (home) ---------- */
  let snowStop=null;
  function snow(){ if(snowStop){ snowStop(); snowStop=null; } const m=new Date().getMonth(), SEAS={1:['💗','💕','❤️'],2:['🌸','🍀'],3:['🌸','🌼'],4:['🌸','🌼','🦋'],8:['🍂','🍁'],9:['🍂','🎃','🦇','🍁'],10:['🍂','🍁']}, EMO=SEAS[m]; if(!HOME||!on('snow')||!EMO&&m!==11&&m!==0) return;
    const c=document.createElement('canvas'); c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'; document.body.appendChild(c); const g=c.getContext('2d'); let W,H; const rs=()=>{ W=c.width=innerWidth; H=c.height=innerHeight; }; rs(); addEventListener('resize',rs);
    const P=Array.from({length:EMO?(innerWidth<700?9:16):(innerWidth<700?28:55)},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.6,v:.3+Math.random()*.8,p:Math.random()*6,e:EMO?EMO[(Math.random()*EMO.length)|0]:0})); let go=true;
    const st=t=>{ if(!go) return; g.clearRect(0,0,W,H); g.fillStyle='#fff'; for(const f of P){ f.y+=f.v; f.x+=Math.sin(t/1400+f.p)*.35; if(f.y>H+4){ f.y=-4; f.x=Math.random()*W; } if(f.e){ g.globalAlpha=.55; g.font=(10+f.r*5)+'px sans-serif'; g.fillText(f.e,f.x,f.y); continue; } g.globalAlpha=.35+f.r/5; g.beginPath(); g.arc(f.x,f.y,f.r,0,7); g.fill(); } requestAnimationFrame(st); }; requestAnimationFrame(st);
    snowStop=()=>{ go=false; c.remove(); removeEventListener('resize',rs); }; }
  snow();

  /* ---------- holiday countdown (home) ---------- */
  function holiday(){ const now=new Date(), y=now.getFullYear(), day=864e5, today=new Date(y,now.getMonth(),now.getDate());
    const H=[['🎆','New Year',0,1],['💝',"Valentine's Day",1,14],['🍀',"St. Patrick's Day",2,17],['😎','Summer break',5,15],['🎃','Halloween',9,31],['🎄','Christmas',11,25]];
    let best=null; for(const [i,n,m,d] of H) for(const yy of [y,y+1]){ const t=new Date(yy,m,d), k=Math.round((t-today)/day); if(k>=0&&(!best||k<best.k)) best={i,n,k}; }
    if(!best) return ''; return best.k===0?`${best.i} Happy ${best.n}!`:`${best.i} ${best.k} day${best.k===1?'':'s'} until ${best.n}`; }
  if(HOME){ const h=document.getElementById('hello')||document.querySelector('header h1, h1'); const t=holiday(); if(h&&t){ const s=document.createElement('div'); s.style.textAlign='center'; s.innerHTML=`<span id="rrHoli">${esc(t)}</span>`; h.insertAdjacentElement('afterend',s); } }

  /* ---------- Konami code ---------- */
  const KON=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a']; let kp=0;
  addEventListener('keydown',e=>{ const k=e.key.length===1?e.key.toLowerCase():e.key; kp=(k===KON[kp])?kp+1:(k===KON[0]?1:0); if(kp===KON.length){ kp=0; rainbow(); } });
  function rainbow(){ document.documentElement.classList.add('rrRainbow'); for(let i=0;i<60;i++) setTimeout(()=>spark(Math.random()*innerWidth,Math.random()*innerHeight*.6,(Math.random()-.5)*80,40+Math.random()*80,6+Math.random()*6),i*25);
    setTimeout(()=>document.documentElement.classList.remove('rrRainbow'),10000);
    if(!LSg('rrKonami',0)){ LSs('rrKonami',1); try{ window.RRCOIN&&RRCOIN.add(100,'Secret code!'); }catch(e){} toast('🌈 You found the secret code! <b>+100 coins</b>',4000); } else toast('🌈 Rainbow mode!'); }

  /* ---------- idle screensaver (home) ---------- */
  let idleT=0, saver=null;
  const poke=()=>{ idleT=0; if(saver){ saver.stop(); saver=null; } };
  ['pointermove','pointerdown','keydown','wheel','touchstart','scroll'].forEach(ev=>addEventListener(ev,poke,{passive:true,capture:true}));
  setInterval(()=>{ if(!HOME||!on('saver')||document.hidden||saver||document.getElementById('rrPal')) return; idleT+=5; if(idleT>=120) startSaver(); },5000);
  function startSaver(){ const d=document.createElement('div'); d.id='rrSaver'; d.innerHTML='<b>🎮 Arcade Rivals</b><small>Move the mouse or tap to come back</small>'; document.body.appendChild(d);
    const b=d.querySelector('b'); let x=60,y=60,vx=2.2,vy=1.8,hue=280,go=true;
    const st=()=>{ if(!go) return; const w=b.offsetWidth,h=b.offsetHeight; x+=vx; y+=vy; if(x<0||x+w>innerWidth){ vx*=-1; hue=(hue+70)%360; x=Math.max(0,Math.min(innerWidth-w,x)); } if(y<0||y+h>innerHeight){ vy*=-1; hue=(hue+70)%360; y=Math.max(0,Math.min(innerHeight-h,y)); } b.style.left=x+'px'; b.style.top=y+'px'; b.style.color=`hsl(${hue} 90% 65%)`; requestAnimationFrame(st); }; st();
    saver={stop(){ go=false; d.remove(); }}; }

  /* ---------- shortcut help ---------- */
  function help(){ if(document.getElementById('rrHelp')) return; const d=document.createElement('div'); d.id='rrHelp';
    d.innerHTML=`<div class="bx"><h3 style="margin:0 0 10px;color:#fde68a">⌨️ Keyboard shortcuts</h3><table>
    <tr><td><kbd>Ctrl</kbd> <kbd>K</kbd></td><td>Quick search: games, pages, settings</td></tr>
    <tr><td><kbd>?</kbd></td><td>This help</td></tr><tr><td><kbd>G</kbd> then <kbd>H</kbd></td><td>Go home</td></tr><tr><td><kbd>G</kbd> then <kbd>R</kbd></td><td>Random game</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>Close popups</td></tr><tr><td>⬆⬆⬇⬇⬅➡⬅➡ <kbd>B</kbd> <kbd>A</kbd></td><td>🤫 a secret</td></tr></table>
    <p style="color:#94a3b8;margin:12px 0 0">Tap anywhere to close.</p></div>`; d.onclick=()=>d.remove(); document.body.appendChild(d); }

  /* ---------- command palette ---------- */
  let GAMES=null;
  async function games(){ if(GAMES) return GAMES; try{ const c=sessionStorage.getItem('rrPalGames2'); if(c) return GAMES=JSON.parse(c); }catch(e){}
    let html=''; if(HOME) html=document.documentElement.outerHTML; else { try{ html=await (await fetch('index.html')).text(); }catch(e){} }
    const out=[], seen=new Set(), re=/<a class="card[^"]*" href="([a-z0-9_-]+)"[^>]*?data-name="([^"]*)"[^>]*>(?:<span class="bg">([^<]*)<\/span>)?[\s\S]{0,200}?<b>([^<]+)<\/b>(?:<small>([^<]*)<\/small>)?/g, un=t=>String(t||'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"'); let m;
    while((m=re.exec(html))){ if(seen.has(m[1])) continue; seen.add(m[1]); out.push({t:un(m[4]),i:m[3]||'🎮',href:m[1],k:'game',kw:un(m[2]),sub:un(m[5])}); }
    try{ sessionStorage.setItem('rrPalGames2',JSON.stringify(out)); }catch(e){} return GAMES=out; }
  const PAGES=[['🏠','Home','index'],['🏆','Trophy Room','trophy'],['🤝','Player Shops','trade'],['🛒','Market','market'],['📊','Stocks','stocks'],['📈','Stock Exchange','exchange'],['💹','Crypto','crypto'],['🃏','Card Market','cardmarket'],['🏈','Fantasy','fantasy'],['🏦','Vault','vault'],['🏦','Rival Bank','bank'],['🛡️','Clans','clans'],['🎁','Mystery Crates','crates'],['🎟️','Season Pass','pass']];
  function actions(){ const tog=(k,n,i)=>({t:(opt[k]?'Turn off ':'Turn on ')+n,i,k:'setting',run(){ opt[k]=!opt[k]; LSs('rrPolish',opt); apply(); toast(`${i} ${n}: <b>${opt[k]?'on':'off'}</b>`); }});
    return [{t:'Random game',i:'🎲',k:'action',run(){ games().then(g=>{ const x=g[(Math.random()*g.length)|0]; if(x) location.href=x.href; }); }},
      {t:'Back to top',i:'⬆️',k:'action',run(){ scrollTo({top:0,behavior:'smooth'}); }},
      {t:'Copy link to this page',i:'🔗',k:'action',run(){ navigator.clipboard.writeText(location.href).then(()=>toast('🔗 Link copied!'),()=>prompt('Copy this link:',location.href)); }},
      {t:'Keyboard shortcuts',i:'⌨️',k:'action',run:help},
      {t:'Rainbow mode',i:'🌈',k:'action',run:rainbow},
      {t:'Screensaver',i:'🌙',k:'action',run(){ setTimeout(startSaver,150); }},
      {t:document.fullscreenElement?'Exit full screen':'Full screen',i:'⛶',k:'action',run(){ try{ document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(); }catch(e){ toast('Full screen is not available here'); } }},
      {t:"Today's fortune cookie",i:'🥠',k:'fun',run:fortune},
      {t:'Flip a coin',i:'🪙',k:'fun',run(){ toast(Math.random()<.5?'🪙 <b>Heads!</b>':'🪙 <b>Tails!</b>'); }},
      {t:'Roll a dice',i:'🎲',k:'fun',run(){ toast('🎲 You rolled a <b>'+(1+((Math.random()*6)|0))+'</b>'); }},
      {t:'Fun fact',i:'💡',k:'fun',run(){ toast('💡 '+FACTS[(Math.random()*FACTS.length)|0],5500); }},
      {t:'Set my birthday',i:'🎂',k:'action',run:setBday},
      ...[['bubble','Bubble wrap','🫧'],['piano','Mini piano','🎹'],['drums','Drum pad','🥁'],['doodle','Doodle board','🖍️'],['spin','Fidget spinner','🌀'],['quiz','Emoji quiz','❓']].map(([k,n,i])=>({t:'Toy Box: '+n,i,k:'toy',run(){ toys(k); }})),
      {t:breakT?'Cancel my break reminder':'Remind me to take a break in 30 minutes',i:'⏰',k:'action',run(){ if(breakT){ clearTimeout(breakT); breakT=0; LSs('rrBreakAt',0); toast('⏰ Break reminder cancelled'); } else { LSs('rrBreakAt',Date.now()+30*60000); armBreak(); toast('⏰ OK! I will remind you in 30 minutes.'); } }},
      {t:'Battery saver: turn off all effects',i:'🔋',k:'setting',run(){ for(const k of ['trail','burst','tilt','snow','fade','saver','blips','progress']) opt[k]=false; LSs('rrPolish',opt); apply(); toast('🔋 Battery saver on. All effects off.'); }},
      {t:'Turn all effects back on',i:'✨',k:'setting',run(){ Object.assign(opt,DEF); LSs('rrPolish',opt); apply(); toast('✨ Effects back on!'); }},
      tog('trail','cursor sparkles','✨'),tog('burst','click bursts','💥'),tog('tilt','card tilt','🃏'),tog('snow','seasonal effects','❄️'),tog('blips','hover sounds','🔊'),tog('lucky','lucky coin drops','🪙'),tog('progress','scroll bar','📏'),tog('fade','page fade','🌫️'),tog('away','"come back" tab title','👀'),tog('saver','idle screensaver','🌙')]; }
  function score(q,t){ t=t.toLowerCase(); if(!q) return 1; const i=t.indexOf(q); if(i===0) return 100-t.length/50; if(i>0) return (t[i-1]===' '?80:60)-i/10; let j=0,s=0; for(const ch of t){ if(ch===q[j]){ j++; s++; if(j===q.length) return 20+s-t.length/40; } } return 0; }
  async function palette(){ if(document.getElementById('rrPal')){ closePal(); return; } const d=document.createElement('div'); d.id='rrPal';
    d.innerHTML=`<div class="bx"><input placeholder="Search games, pages and settings…" autocomplete="off" spellcheck="false"><ul></ul><div class="ft"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span><span><kbd>?</kbd> shortcuts</span></div></div>`;
    document.body.appendChild(d); const inp=d.querySelector('input'), ul=d.querySelector('ul'); let list=[], sel=0; const G=await games(); const all=()=>[...actions(),...PAGES.map(([i,t,href])=>({t,i,href,k:'page'})),...G];
    const recent=LSg('rrPalRecent',[]);
    function render(){ const q=inp.value.trim().toLowerCase(); let L=all().map(x=>({x,s:Math.max(score(q,x.t),x.kw?score(q,x.kw)*.6:0)})).filter(o=>o.s>0);
      if(!q){ const r=recent.map(h=>L.find(o=>o.x.href===h)).filter(Boolean).map(o=>({x:Object.assign({},o.x,{k:'recent'}),s:999})); L=[...r,...L.filter(o=>o.x.k!=='game').slice(0,14)]; } else L.sort((a,b)=>b.s-a.s);
      list=L.slice(0,40).map(o=>o.x); sel=Math.min(sel,Math.max(0,list.length-1));
      ul.innerHTML=list.length?list.map((x,n)=>`<li data-n="${n}" class="${n===sel?'sel':''}"><span class="i">${esc(x.i)}</span><span>${esc(x.t)}${x.sub?`<br><span style="font-size:11px;opacity:.65">${esc(x.sub)}</span>`:''}</span><small>${x.k}</small></li>`).join(''):'<li style="color:#94a3b8;cursor:default">Nothing found. Try another word.</li>';
      const s=ul.querySelector('.sel'); if(s) s.scrollIntoView({block:'nearest'}); }
    function go(x){ if(!x) return; closePal(); if(x.run) return x.run(); if(x.href){ if(x.k==='game'||x.k==='recent'){ const r=[x.href,...LSg('rrPalRecent',[]).filter(h=>h!==x.href)].slice(0,5); LSs('rrPalRecent',r); } location.href=x.href; } }
    inp.oninput=()=>{ sel=0; render(); };
    inp.onkeydown=e=>{ if(e.key==='ArrowDown'){ sel=Math.min(list.length-1,sel+1); render(); e.preventDefault(); } else if(e.key==='ArrowUp'){ sel=Math.max(0,sel-1); render(); e.preventDefault(); } else if(e.key==='Enter'){ go(list[sel]); } else if(e.key==='Escape'){ closePal(); } e.stopPropagation(); };
    ul.onclick=e=>{ const li=e.target.closest('li[data-n]'); if(li) go(list[+li.dataset.n]); };
    d.onclick=e=>{ if(e.target===d) closePal(); };
    render(); inp.focus(); }
  function closePal(){ const d=document.getElementById('rrPal'); if(d) d.remove(); }

  /* ---------- keys ---------- */
  let gPend=0;
  addEventListener('keydown',e=>{ if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='k'){ e.preventDefault(); palette(); return; }
    if(e.key==='Escape'){ closePal(); const h=document.getElementById('rrHelp'); if(h) h.remove(); return; }
    const t=document.activeElement; if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.isContentEditable)) return; if(e.ctrlKey||e.metaKey||e.altKey) return;
    if(!isContent()) return; // never steal keys from a game
    if(e.key==='?'){ help(); return; }
    if(e.key==='g'){ gPend=performance.now(); return; }
    if(performance.now()-gPend<900){ gPend=0; if(e.key==='h'){ location.href='index'; } else if(e.key==='r'){ games().then(g=>{ const x=g[(Math.random()*g.length)|0]; if(x) location.href=x.href; }); } } },true);

  /* ---------- ✨ button (home only) ---------- */
  if(HOME){ const lab=document.querySelector('label.search'); if(lab){ const b=document.createElement('button'); b.type='button'; b.id='rrSpBtn'; b.title='Quick search and effects (Ctrl+K)'; b.setAttribute('aria-label','Quick search and effects'); b.innerHTML=FINE?'✨ Ctrl K':'✨ More'; b.onclick=e=>{ e.preventDefault(); e.stopPropagation(); palette(); }; lab.appendChild(b); } }

  function apply(){ prog.remove(); if(on('progress')){ document.body.appendChild(prog); removeEventListener('scroll',upProg); addEventListener('scroll',upProg,{passive:true}); upProg(); } tiltSetup(); snow(); }

  /* ---------- confetti rain (shared) ---------- */
  function confetti(n){ if(RM) return; for(let i=0;i<(n||70);i++) setTimeout(()=>spark(Math.random()*innerWidth,-10,(Math.random()-.5)*120,innerHeight*.6+Math.random()*innerHeight*.4,6+Math.random()*6),i*18); }

  /* ---------- new personal best ---------- */
  addEventListener('rr-result',e=>{ const d=e.detail||{}; if(!d.id||!isFinite(+d.score)||/^(wk\d+|daily)/.test(d.id)) return; let lower=false; try{ const df=(window.RRL&&RRL.defs||[]).find(x=>x.id===d.id); lower=!!df&&df.mode==='min'; }catch(x){}
    const k=PAGE+'|'+d.id, pb=LSg('rrPB',{}), old=pb[k], sc=+d.score; if(old==null||(lower?sc<old:sc>old)){ pb[k]=sc; LSs('rrPB',pb); if(old!=null&&sc!==0){ setTimeout(()=>{ confetti(80); toast(`🎉 <b>New personal best!</b> ${esc(d.txt||sc)} <span style="opacity:.7">(was ${esc(old)})</span>`,4200); },700); } } });

  /* ---------- lucky coin drops ---------- */
  function lucky(){ if(!on('lucky')||document.hidden||!isContent()||document.getElementById('rrLucky')) return; const day=new Date().toDateString(), st=LSg('rrLucky',{d:'',n:0}); if(st.d!==day){ st.d=day; st.n=0; } if(st.n>=5) return;
    const b=document.createElement('button'); b.id='rrLucky'; b.textContent='🪙'; b.title='Lucky coin! Catch it'; b.setAttribute('aria-label','Lucky coin');
    const y=80+Math.random()*(innerHeight-200), dur=9000; b.style.cssText=`position:fixed;left:-60px;top:${y}px;z-index:9200;font-size:38px;background:none;border:0;cursor:pointer;filter:drop-shadow(0 0 10px #fde68a);transition:left ${dur}ms linear,transform .3s;padding:6px`;
    document.body.appendChild(b); requestAnimationFrame(()=>requestAnimationFrame(()=>{ b.style.left=(innerWidth+60)+'px'; }));
    b.onclick=e=>{ e.stopPropagation(); const n=5+((Math.random()*16)|0); st.n++; LSs('rrLucky',st); const r=b.getBoundingClientRect(); for(let i=0;i<14;i++){ const a=i/14*6.28; spark(r.left+r.width/2,r.top+r.height/2,Math.cos(a)*50,Math.sin(a)*50,7,'#fde68a'); } b.remove(); try{ window.RRCOIN&&RRCOIN.add(n,'Lucky coin'); }catch(x){} toast("🍀 You caught a lucky coin!"); };
    setTimeout(()=>b.remove(),dur+200); }
  setTimeout(()=>{ lucky(); setInterval(()=>{ if(Math.random()<.5) lucky(); },150000); },45000+Math.random()*60000);

  /* ---------- hover blips ---------- */
  let AC=null, lastBlip=0;
  addEventListener('pointerover',e=>{ if(!opt.blips||e.pointerType!=='mouse') return; const c=e.target.closest&&e.target.closest('a.card,button,.btn'); if(!c||c.contains(e.relatedTarget)) return; const t=performance.now(); if(t-lastBlip<60) return; lastBlip=t;
    try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); const o=AC.createOscillator(), g=AC.createGain(); o.type='triangle'; o.frequency.value=c.matches('a.card')?880+Math.random()*220:660; g.gain.setValueAtTime(.05,AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.09); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime+.1); }catch(x){} },{passive:true});

  /* ---------- visit milestones ---------- */
  if(HOME){ const v=LSg('rrVisits',0)+1; LSs('rrVisits',v); const M={10:50,25:100,50:200,100:500,250:1000,500:2000}; if(M[v]){ setTimeout(()=>{ confetti(100); toast(`🎂 This is visit number <b>${v}</b>! Thanks for playing. <b>+${M[v]} coins</b>`,5500); try{ window.RRCOIN&&RRCOIN.add(M[v],'Visit '+v); }catch(x){} },3500); } }

  /* ---------- birthday ---------- */
  function setBday(){ const cur=LSg('rrBday',''); const v=prompt('When is your birthday? Type month and day, like 7/14',cur?cur.replace('-','/'):''); if(v==null) return; const m=String(v).match(/^\s*(\d{1,2})\s*[\/\-. ]\s*(\d{1,2})\s*$/); if(!m||+m[1]<1||+m[1]>12||+m[2]<1||+m[2]>31){ toast('Hmm, try it like 7/14'); return; } LSs('rrBday',(+m[1])+'-'+(+m[2])); toast(`🎂 Saved! See you on ${+m[1]}/${+m[2]}.`); }
  (function(){ const b=LSg('rrBday',''); if(!b) return; const n=new Date(); if(b!==(n.getMonth()+1)+'-'+n.getDate()) return; const key='rrBdayPaid'+n.getFullYear();
    setTimeout(()=>{ confetti(120); let nm=''; try{ nm=localStorage.getItem('rrOnlineName')||''; }catch(e){} if(!LSg(key,0)){ LSs(key,1); try{ window.RRCOIN&&RRCOIN.add(250,'Happy birthday!'); }catch(x){} toast(`🎂 <b>Happy birthday${nm?', '+esc(nm):''}!</b> Here's a gift: <b>+250 coins</b> 🎁`,6500); } else if(HOME) toast(`🎂 Happy birthday${nm?', '+esc(nm):''}!`,4000); },2500); })();

  /* ---------- logo easter egg: click it 7 times fast ---------- */
  let lc=[]; addEventListener('click',e=>{ const l=e.target.closest&&e.target.closest('.logo,.brand,header img,#logo'); if(!l) return; const t=Date.now(); lc=lc.filter(x=>t-x<2500); lc.push(t); if(lc.length>=7){ lc=[]; e.preventDefault(); l.animate([{transform:'rotate(0)'},{transform:'rotate(720deg) scale(1.4)'},{transform:'rotate(1080deg)'}],{duration:1400,easing:'ease-in-out'}); confetti(60); toast('🌀 Wheee! You found the logo spin.'); } },true);

  /* ---------- fortune + facts ---------- */
  const FORT=['A high score is in your future.','Today is a great day to try a new game.','Your next throw will be a strike. Probably.','Someone will be impressed by your skills today.','The best players were once beginners.','Luck favours the player who keeps trying.','A surprise is waiting in the Trophy Room.','You will discover a hidden talent today.','Practice makes progress.','Your patience will be rewarded with coins.'];
  function fortune(){ const n=new Date(), i=(n.getFullYear()*372+n.getMonth()*31+n.getDate())%FORT.length; toast('🥠 <i>'+esc(FORT[i])+'</i>',5500); }
  const FACTS=['Octopuses have three hearts.','A day on Venus is longer than its year.','Honey never spoils.','Bananas are berries, but strawberries are not.','Sharks existed before trees.','A group of flamingos is called a flamboyance.','Sea otters hold hands while they sleep.','The Eiffel Tower grows taller in summer.','Wombat poop is cube-shaped.','There are more stars in the universe than grains of sand on Earth.','A bolt of lightning is five times hotter than the Sun\'s surface.','Butterflies taste with their feet.'];

  /* ---------- toy box (lazy) + break reminder ---------- */
  function toys(tab){ if(window.RRTOYS) return RRTOYS.open(tab); const sc=document.createElement('script'); const me=document.getElementById('rrPolishJs'); sc.src=(me&&me.src?me.src.replace(/polish\.js(\?.*)?$/,''):'')+'toys.js'; sc.onload=()=>window.RRTOYS&&RRTOYS.open(tab); sc.onerror=()=>toast('Could not open the Toy Box. Try again.'); document.body.appendChild(sc); }
  let breakT=0; function armBreak(){ clearTimeout(breakT); breakT=0; const at=LSg('rrBreakAt',0); if(!at) return; const ms=at-Date.now(); if(ms<-600000){ LSs('rrBreakAt',0); return; } breakT=setTimeout(()=>{ breakT=0; LSs('rrBreakAt',0); confetti(40); toast('⏰ <b>Break time!</b> Stretch, drink some water and rest your eyes for a few minutes. 🧃',9000); try{ new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} },Math.max(0,ms)); }
  armBreak();

  window.RRPOLISH={toys,palette,help,rainbow,opt,holiday,startSaver,confetti,lucky,fortune};
})();
