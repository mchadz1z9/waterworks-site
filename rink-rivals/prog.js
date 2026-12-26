/* Arcade Rivals progress (loaded on every page by site.js):
   - Player XP and levels: XP for finishing games, new personal records, play time, the daily streak and the weekly event.
     Levels unlock tile colours for the home page and badges.
   - Daily streak: finish the 3 Daily Challenges on a day to keep it going, with prizes at 3, 7, 14 and 30 days.
   - Weekly event: the weekly tournament game. Finish 5 rounds of it in the week for coins and that week's badge, with 2× XP there.
   - Counters for the game trophies in the coin shop's trophy cabinet (coins.js reads rrProg).
   - Sound: the 🔊 button (all sound, menu clicks, music) and soft click sounds on site pages. The master switch itself is RRSND in site.js.
   - ☆ on game pages to favourite the game you're playing, and when you last played each game. */
(function(){ if(window.RRPROG) return;
  const PAGE=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'')||'index', HOME=PAGE==='index';
  const TEST=/[?&]test\b/.test(location.search);
  const LS={get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} },raw(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=n=>Math.round(+n||0).toLocaleString('en-US');
  const ymdOf=d=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  const YMD=()=>ymdOf(new Date()), YESTER=()=>{ const d=new Date(); d.setDate(d.getDate()-1); return ymdOf(d); };
  const NOGAME=/^(index|chat|call|clips|hub|more|free-games|profile|avatar|clans|stocks|bank|market|marketday|league|esports|sports|studio|code|cards|runway|live|leaderboards|scores|mystuff|trophy|crates|pass|premium|messages|movies|updates|vault|trade|crypto|cardmarket|fantasy|sportsbook|exchange|predictions|lottery|scratch|news|download|hello|library|stories|radio|browser|apps|play|ai|explore|earth|now|digest|rivalclips|rivalpc|launch|landlord|hq.*)$/;
  const GAME=!NOGAME.test(PAGE);
  const CATS={racing:'drift f1 getaway jetski kart kartchaos kayak monster moto mx nascar neondrift rocket sailing skystunt snowplow sprintfinal',
    team:'baseball basketball football hockey penaltykings r27baseball r27football rivals27 soccer streethoops ultimate volleyball waterpolo',
    puzzle:'beambender blockescape bricks bridges bubbles campsite castle catsneak chainpop checkers chess codecrack colorflood colorsort crowngarden deepdive dominoes dotsboxes dropfour echopads eights elements fiveline flashfind fleetstrike fliprivals fourrow freecells gems glowgrid gridblast hexlink iceslide jigsaw lawnmower lemonade mancala mathblitz megattt memory mill parkpath pipeflow pixellogic planetmerge pushbox pyramid reversi roboroute skyhop skyline slidetiles snake solitaire spotdiff starfighter sudoku sumcross sweeper tidecastle tilepairs towerguard untangle wordballoons wordhunt',
    hockey:'airhockey3d goaliereflex hockey rivals27 sa-hockey sa-puckclicker topshelf'};
  const catOf=p=>Object.keys(CATS).filter(c=>(' '+CATS[c]+' ').includes(' '+p+' '));

  /* ---------- sound helpers (all go through RRSND's master volume) ---------- */
  let AC=null; const ac=()=>{ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); if(AC.state==='suspended') AC.resume(); }catch(e){ AC=null; } return AC; };
  const sndOff=()=>!!(window.RRSND&&RRSND.off);
  function beep(notes,vol){ if(sndOff()) return; const a=ac(); if(!a) return; let t=a.currentTime+.01;
    for(const [f,d,type] of notes){ const o=a.createOscillator(), g=a.createGain(); o.type=type||'triangle'; o.frequency.value=f; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol||.06,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t+d+.02); t+=d*.7; } }
  const SFX={ click:()=>beep([[1320,.05,'sine']],.025), xp:()=>beep([[880,.08],[1320,.12]],.04), up:()=>beep([[523,.12],[659,.12],[784,.12],[1047,.3]],.07), done:()=>beep([[659,.1],[988,.22]],.06) };

  /* ---------- little toasts ---------- */
  const st=document.createElement('style'); st.id='rrProgCss'; st.textContent=`
#rrXpT{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147482900;background:rgba(15,23,42,.92);color:#c4b5fd;border:1px solid #7c3aed;border-radius:999px;padding:4px 12px;font:800 14px system-ui,sans-serif;pointer-events:none;transition:opacity .35s;opacity:0;white-space:nowrap}
#rrLvlT{position:fixed;left:50%;top:60px;transform:translateX(-50%) scale(.7);opacity:0;z-index:2147482950;background:linear-gradient(135deg,#312e81,#7c3aed);color:#fff;border:2px solid #fbbf24;border-radius:20px;padding:12px 22px;font:800 17px system-ui,sans-serif;box-shadow:0 0 40px rgba(124,58,237,.6);text-align:center;transition:all .45s cubic-bezier(.2,1.6,.4,1);pointer-events:none;max-width:92vw}
#rrLvlT big{display:block;font-size:30px;line-height:1.1}
#rrLvlT small{display:block;font-weight:600;font-size:13px;color:#e9d5ff;margin-top:3px}
.rrPopX{position:fixed;inset:0;z-index:2147483640;background:rgba(5,8,18,.7);display:flex;align-items:center;justify-content:center;padding:12px}
.rrPopX .bx{background:#141c33;color:#eef2fb;border:2px solid #7c3aed;border-radius:18px;padding:16px 18px;width:min(560px,96vw);max-height:88vh;overflow:auto;font:500 15px system-ui,sans-serif}
.rrPopX h2{margin:0 0 8px;font-size:22px} .rrPopX h3{margin:14px 0 6px;font-size:16px;color:#c4b5fd}
.rrPopX .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
.rrPopX .it{border:2px solid #27345a;border-radius:14px;padding:8px;text-align:center;background:#0f172a;cursor:pointer;color:inherit;font:700 13px system-ui,sans-serif}
.rrPopX .it.on{border-color:#fbbf24;box-shadow:0 0 0 2px rgba(251,191,36,.3)} .rrPopX .it.lk{opacity:.45;cursor:default}
.rrPopX .sw{height:34px;border-radius:9px;margin-bottom:6px} .rrPopX .ic{font-size:28px;display:block}
.rrPopX .x{margin-top:12px;border:0;border-radius:12px;padding:9px 16px;font:800 15px system-ui;background:#334155;color:#fff;cursor:pointer}
.rrPopX ul{margin:4px 0;padding-left:20px;color:#cbd5e1} .rrPopX li{margin:2px 0}
#rrSndB,#rrFavB{position:fixed;left:12px;bottom:12px;z-index:2147482500;height:40px;min-width:40px;border:0;border-radius:999px;padding:0 11px;background:rgba(15,23,42,.82);color:#fff;font:800 16px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45);backdrop-filter:blur(6px)}
#rrFavB.on,#rrFavA.on{color:#fbbf24!important}
#rrSndM{position:fixed;z-index:2147483000;background:#141c33;color:#eef2fb;border:1px solid #334155;border-radius:14px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);font:700 14px system-ui,sans-serif;min-width:220px}
#rrSndM button{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;border:0;background:transparent;color:inherit;font:inherit;padding:9px 10px;border-radius:10px;cursor:pointer;text-align:left}
#rrSndM button:hover{background:rgba(255,255,255,.07)} #rrSndM i{font-style:normal;font-size:12px;padding:2px 8px;border-radius:999px;background:#334155} #rrSndM i.y{background:#22c55e;color:#052e16}`;
  (document.head||document.documentElement).appendChild(st);
  function xpToast(t){ let e=document.getElementById('rrXpT'); if(!e){ e=document.createElement('div'); e.id='rrXpT'; document.body.appendChild(e); } e.textContent=t; e.style.opacity='1'; clearTimeout(xpToast.t); xpToast.t=setTimeout(()=>{ e.style.opacity='0'; },1700); }
  function bigToast(h,sec){ let e=document.getElementById('rrLvlT'); if(!e){ e=document.createElement('div'); e.id='rrLvlT'; document.body.appendChild(e); } e.innerHTML=h; requestAnimationFrame(()=>{ e.style.opacity='1'; e.style.transform='translateX(-50%) scale(1)'; }); clearTimeout(bigToast.t); bigToast.t=setTimeout(()=>{ e.style.opacity='0'; e.style.transform='translateX(-50%) scale(.7)'; },(sec||4)*1000); }
  const gift=(n,why)=>{ try{ if(window.RRCOIN&&n>0){ if(RRCOIN.gift) RRCOIN.gift(n,why); else RRCOIN.add(n,why); } }catch(e){} };

  /* ---------- XP and levels ---------- */
  /* Level 1 at 0 XP, then each level needs 100 more XP than the last: Level 2 at 100, 3 at 300, 5 at 1,000, 10 at 4,500, 20 at 19,000 */
  const xpAt=L=>50*(L-1)*L, lvlOf=x=>Math.max(1,Math.floor((1+Math.sqrt(1+(Math.max(0,x)/12.5)))/2));
  const TILES=[['classic','Classic',1,'transparent'],['ice','Ice',2,'#38bdf8'],['lime','Lime',4,'#84cc16'],['sunset','Sunset',6,'linear-gradient(135deg,#f97316,#ec4899)'],['gold','Gold',8,'linear-gradient(135deg,#fde047,#f59e0b)'],
    ['neon','Neon',10,'linear-gradient(135deg,#22d3ee,#a855f7)'],['lava','Lava',13,'linear-gradient(135deg,#ef4444,#f59e0b)'],['galaxy','Galaxy',16,'linear-gradient(135deg,#312e81,#7c3aed,#ec4899)'],['rainbow','Rainbow',20,'linear-gradient(90deg,#ef4444,#f59e0b,#eab308,#22c55e,#3b82f6,#a855f7)'],['diamond','Diamond',30,'linear-gradient(135deg,#e0f2fe,#67e8f9,#a5b4fc)']];
  const LVLB=[[5,'🥉','Bronze player'],[10,'🥈','Silver player'],[15,'🥇','Gold player'],[20,'💎','Diamond player'],[25,'🔥','Blazing player'],[30,'👑','Arcade royalty'],[40,'🌌','Galaxy player'],[50,'🐐','Legend']];
  const STRB=[[3,'🔥','3-day streak'],[7,'📆','7-day streak'],[14,'⚡','14-day streak'],[30,'🗓️','30-day streak']];
  const xp=()=>Math.max(0,+LS.raw('rrXp')||0);
  const lvl=()=>lvlOf(xp());
  const badges=()=>LS.get('rrBadges',{});
  function giveBadge(id,ic,name){ const b=badges(); if(b[id]) return false; b[id]={ic,n:name,t:Date.now()}; LS.set('rrBadges',b); return true; }
  function addXp(n,why,quiet){ n=Math.round(n); if(!(n>0)) return 0; const wk=weekInfo(); if(wk&&isWeekGame(wk)&&why!=='weekly event') n*=2;
    const before=lvl(), now=xp()+n; try{ localStorage.setItem('rrXp',String(now)); }catch(e){} const after=lvlOf(now);
    if(!quiet){ xpToast(`+${n} XP${why?' · '+why:''}`); SFX.xp(); }
    if(after>before) levelUp(before,after); else if(HOME) renderPanel(); return n; }
  function levelUp(a,b){ const un=[]; for(const t of TILES) if(t[2]>a&&t[2]<=b) un.push(`🎨 ${t[1]} tiles`); for(const x of LVLB) if(x[0]>a&&x[0]<=b){ giveBadge('lv'+x[0],x[1],x[2]); un.push(`${x[1]} ${x[2]} badge`); }
    setTimeout(()=>{ SFX.up(); bigToast(`⭐ Level up!<big>Level ${b}</big>${un.length?`<small>Unlocked: ${esc(un.join(', '))}</small>`:''}`,5); },600); if(HOME) renderPanel(); }

  /* today's XP limits, so leaving a game running doesn't farm XP */
  function day(){ const d=LS.get('rrXpDay',{}); if(d.d!==YMD()) return {d:YMD(),r:0,m:0}; return d; }
  const P=()=>{ const p=LS.get('rrProg',{}); p.rounds=p.rounds||0; p.pbs=p.pbs||0; p.games=p.games||{}; p.cat=p.cat||{}; p.pb=p.pb||{}; return p; };

  /* ---------- weekly event (the weekly tournament game) ---------- */
  function weekInfo(){ try{ return window.RRL&&RRL.weekly?RRL.weekly():null; }catch(e){ return null; } }
  const isWeekGame=wk=>!!wk&&(PAGE===wk.game||(window.RRL&&RRL.game===wk.game));
  const WEEK_NEED=5, WEEK_PRIZE=1000;
  function weekState(wk){ const s=LS.get('rrWeekEv',{}); return s.W===wk.W?s:{W:wk.W,n:0,done:0}; }
  function weekRound(){ const wk=weekInfo(); if(!isWeekGame(wk)) return; const s=weekState(wk); if(s.done) return; s.n=Math.min(WEEK_NEED,(s.n||0)+1);
    if(s.n>=WEEK_NEED){ s.done=Date.now(); LS.set('rrWeekEv',s); const p=P(); p.weeks=(p.weeks||0)+1; LS.set('rrProg',p);
      giveBadge('wk'+wk.W,'🎪',`Week ${wk.W} event: ${String(wk.name).replace(/^\S+\s/,'')}`); gift(WEEK_PRIZE,'🎪 Weekly event finished'); addXp(300,'weekly event',true);
      setTimeout(()=>{ SFX.done(); bigToast(`🎪 Weekly event done!<big>+${fmt(WEEK_PRIZE)} coins</big><small>+300 XP and this week's 🎪 badge</small>`,5); },900); }
    else { LS.set('rrWeekEv',s); setTimeout(()=>xpToast(`🎪 Weekly event: ${s.n}/${WEEK_NEED} rounds`),1900); } }

  /* ---------- daily streak (finish the 3 Daily Challenges in a day) ---------- */
  const NEED=3, MILE=[[3,300],[7,1000],[14,2500],[30,7500]];
  function streak(){ const s=LS.get('rrStreak',{n:0,best:0,last:0,days:[]}); if(s.last&&s.last!==YMD()&&s.last!==YESTER()) s.cur=0; else s.cur=s.n||0; return s; }
  function dailyDone(){ try{ const d=JSON.parse(LS.raw('rr_dailydone_'+YMD())||'[]'); return Array.isArray(d)?d.length:0; }catch(e){ return 0; } }
  function checkStreak(){ const s=LS.get('rrStreak',{n:0,best:0,last:0,days:[]}), t=YMD(); if(s.last===t||dailyDone()<NEED) return;
    s.n=s.last===YESTER()?(s.n||0)+1:1; s.last=t; s.best=Math.max(s.best||0,s.n); s.days=[t].concat((s.days||[]).filter(x=>x!==t)).slice(0,40); LS.set('rrStreak',s);
    const m=MILE.find(x=>x[0]===s.n); let extra=''; if(m){ gift(m[1],`🔥 ${s.n}-day streak`); extra=` · +${fmt(m[1])} coins`; } for(const b of STRB) if(s.n>=b[0]) giveBadge('st'+b[0],b[1],b[2]);
    addXp(100,'daily streak',true); setTimeout(()=>{ SFX.done(); bigToast(`🔥 Daily challenges done!<big>${s.n}-day streak</big><small>+100 XP${esc(extra)}. Come back tomorrow to keep it going.</small>`,5); },1200); if(HOME) renderPanel(); }

  /* ---------- finishing games ---------- */
  let lastRound=0; const seenRes=new Set();
  function onRound(d){ const now=Date.now(); if(TEST&&!window.__rrProgTest) return;
    /* one finished game gives XP once, even when a game reports it two ways */
    if(now-lastRound<20000) return; lastRound=now;
    const p=P(), dd=day(); p.rounds++; p.games[PAGE]=(p.games[PAGE]||0)+1; for(const c of catOf(PAGE)) p.cat[c]=(p.cat[c]||0)+1; if(!p.first) p.first=now;
    let gain=0; if(dd.r<600){ gain=Math.min(15,600-dd.r); dd.r+=gain; }
    if(d&&d.id&&isFinite(+d.score)&&!/^(wk\d+|daily|td\d)/.test(d.id)){ let lower=false; try{ const df=(window.RRL&&RRL.defs||[]).find(x=>x.id===d.id); lower=!!df&&df.mode==='min'; }catch(x){}
      const k=PAGE+'|'+d.id, sc=+d.score, old=p.pb[k]; if(old==null||(lower?sc<old:sc>old)){ p.pb[k]=sc; if(old!=null&&sc!==0){ p.pbs++; gain+=25; } } }
    LS.set('rrProg',p); LS.set('rrXpDay',dd); if(gain) addXp(gain,gain>15?'new record':'game finished'); weekRound(); setTimeout(checkStreak,800);
    if(GAME) setTimeout(favNudge,2600); }
  addEventListener('rr-result',e=>{ const d=e.detail||{}; if(d.id&&/^(wk\d+)/.test(d.id)) return; onRound(d); });
  addEventListener('rr-3d',e=>onRound(e.detail||{}));
  addEventListener('rr-rank',e=>{ const d=e.detail||{}, p=P(); if(!(d.rank>0)) return; let ch=false; if(!d.daily&&d.rank<=10&&!p.top10){ p.top10=Date.now(); ch=true; } if(d.daily&&d.rank===1&&!p.day1){ p.day1=Date.now(); ch=true; } if(ch) LS.set('rrProg',p); });
  addEventListener('storage',e=>{ if(e.key&&/^rr_dailydone_/.test(e.key)) checkStreak(); });

  /* play time: 1 XP a minute in a game while the page is in front (60 a day at most) */
  if(GAME&&!TEST){ let acc=0; setInterval(()=>{ if(document.visibilityState!=='visible') return; acc+=15; if(acc<60) return; acc=0; const dd=day(); if(dd.m>=60) return; dd.m++; LS.set('rrXpDay',dd); addXp(1,'',true); },15000);
    /* when you last played each game, for "Jump back in" */
    try{ const t=LS.get('rrRecentT',{}); t[PAGE]=Date.now(); const ks=Object.keys(t).sort((a,b)=>t[b]-t[a]).slice(0,60), o={}; for(const k of ks) o[k]=t[k]; LS.set('rrRecentT',o); }catch(e){} }

  /* ---------- tile colours (home page game tiles) ---------- */
  function applyTile(){ const k=LS.raw('rrTile')||'classic', t=TILES.find(x=>x[0]===k&&x[2]<=lvl())||TILES[0]; const h=document.documentElement;
    if(t[0]==='classic'){ h.removeAttribute('data-rrtile'); return; } h.setAttribute('data-rrtile',t[0]); h.style.setProperty('--rrTile',t[3]); }
  if(HOME){ const s2=document.createElement('style'); s2.textContent=`
html[data-rrtile] a.card{position:relative}
html[data-rrtile] a.card::after{content:'';position:absolute;inset:-2px;border-radius:inherit;padding:2px;background:var(--rrTile);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;z-index:3;opacity:.9}
html[data-rrtile] a.card:hover::after{opacity:1;filter:drop-shadow(0 0 6px rgba(255,255,255,.35))}`; document.head.appendChild(s2); applyTile(); }

  /* ---------- home page: Your progress ---------- */
  const DOW=['S','M','T','W','T','F','S'];
  function renderPanel(){ const el=document.getElementById('rrMyProg'); if(!el) return; const x=xp(), L=lvlOf(x), a=xpAt(L), b=xpAt(L+1), pct=Math.max(0,Math.min(100,(x-a)/(b-a)*100));
    const nextL=Math.min(...TILES.map(t=>t[2]).concat(LVLB.map(t=>t[0])).filter(v=>v>L),999);
    const next=TILES.filter(t=>t[2]===nextL).map(t=>`🎨 ${t[1]} tiles`).concat(LVLB.filter(t=>t[0]===nextL).map(t=>`${t[1]} ${t[2]} badge`)).join(' and ');
    const shown=badges()[LS.raw('rrBadgeOn')||''];
    const s=streak(), done=dailyDone(), today=s.last===YMD(), mile=MILE.find(m=>m[0]>s.cur);
    const dots=[]; for(let i=6;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); const k=ymdOf(d), on=(s.days||[]).includes(k); dots.push(`<span class="dt${on?' on':''}${i===0?' td':''}" title="${d.toDateString()}">${on?'🔥':DOW[d.getDay()]}</span>`); }
    const wk=weekInfo(); let wkH='<p class="mut">Loading…</p>';
    if(wk){ const ws=weekState(wk), left=Math.max(0,Math.ceil((wk.ends-Date.now())/864e5));
      wkH=`<div class="gm">${esc(wk.name)}</div><div class="bar"><i style="width:${Math.min(100,ws.n/WEEK_NEED*100)}%"></i></div>
        <div class="row"><b>${ws.done?'✅ Done this week!':`${ws.n||0}/${WEEK_NEED} rounds`}</b><span class="mut">${left<=1?'Ends today':`Ends in ${left} days`}</span></div>
        <p class="mut">Finish ${WEEK_NEED} rounds this week for <b class="gold">${fmt(WEEK_PRIZE)} coins</b> and this week's 🎪 badge. You get <b>2× XP</b> in this game all week, and the top 3 in its weekly tournament win extra coins.</p>
        <div id="rrWkTop" class="mut"></div><div class="row"><a class="b" href="${esc(wk.game)}">▶ Play</a></div>`; }
    el.innerHTML=`<div class="sh"><span class="si">🎖️</span><h2>Your progress</h2><p>Level up, keep your streak and join this week's event.</p></div><div class="pg">
      <div class="px lv"><h3>${shown?`<span class="bdg" title="${esc(shown.n)}">${esc(shown.ic)}</span>`:''}Level ${L}</h3><div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div>
        <div class="row"><b>${fmt(x)} XP</b><span class="mut">${fmt(b-x)} XP to Level ${L+1}</span></div>
        <p class="mut">${next?`Level ${nextL} unlocks ${esc(next)}.`:'You have every reward. Legend!'} Earn XP by finishing games, beating your records and keeping your streak.</p>
        <div class="row"><button class="b" data-pg="rw">🎨 Rewards</button><button class="b g" data-pg="tr">🏆 Trophies</button><a class="b g" href="leaderboards">📊 Leaderboards</a></div></div>
      <div class="px stk"><h3>🔥 Daily streak</h3><div class="big">${s.cur} day${s.cur===1?'':'s'}</div><div class="dots">${dots.join('')}</div>
        <div class="row"><b>${today?'✅ Kept today!':`${Math.min(done,NEED)}/${NEED} daily challenges today`}</b><span class="mut">Best: ${s.best||0}</span></div>
        <p class="mut">${today?'Come back tomorrow to keep it going.':'Finish 3 Daily Challenges to keep your streak.'}${mile?` ${mile[0]-s.cur} more day${mile[0]-s.cur===1?'':'s'} for <b class="gold">${fmt(mile[1])} coins</b>.`:''}</p>
        <div class="row"><button class="b" data-pg="dc">📅 Daily Challenges</button></div></div>
      <div class="px wke"><h3>🎪 Weekly event</h3>${wkH}</div></div>`;
    { const all=document.querySelector('.chips .f.on[data-f="all"]'), q=document.getElementById('q'); el.style.display=(!document.querySelector('.chips .f')||all)&&!(q&&q.value.trim())?'':'none'; }
    el.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>{ const k=b.dataset.pg; if(k==='rw') rewards(); else if(k==='tr') trophies(); else if(k==='dc'){ const d=document.getElementById('dailyCh'); if(d) d.scrollIntoView({behavior:'smooth',block:'start'}); } });
    if(wk&&window.RRL&&RRL.top&&!renderPanel.wkT){ renderPanel.wkT=1; RRL.top(wk.game,wk.id,wk.mode,3).then(j=>{ renderPanel.wkJ=j; drawWkTop(); }).catch(()=>{}); } else drawWkTop(); }
  function drawWkTop(){ const e=document.getElementById('rrWkTop'), j=renderPanel.wkJ; if(!e||!j) return; const M=['🥇','🥈','🥉'];
    e.innerHTML=j.rows&&j.rows.length?'This week\'s top: '+j.rows.map((r,i)=>`${M[i]} ${esc(r.name)} <b>${esc(r.txt||r.score)}</b>`).join(' · '):'Nobody has a weekly score yet. Be first!'; }
  function trophies(){ try{ if(window.RRCOIN&&RRCOIN.open){ RRCOIN.open('trophies'); return; } }catch(e){} const b=document.getElementById('rrCoin'); if(b) b.click(); }
  function rewards(){ const L=lvl(), cur=LS.raw('rrTile')||'classic', on=LS.raw('rrBadgeOn')||'', B=badges();
    const all=LVLB.map(x=>['lv'+x[0],x[1],x[2],`Reach Level ${x[0]}`]).concat(STRB.map(x=>['st'+x[0],x[1],x[2],`Keep a ${x[0]}-day daily streak`])).concat(Object.keys(B).filter(k=>/^wk/.test(k)).map(k=>[k,B[k].ic,B[k].n,'Weekly event']));
    const w=document.createElement('div'); w.className='rrPopX';
    w.innerHTML=`<div class="bx"><h2>🎨 Level rewards · Level ${L}</h2>
      <h3>Tile colours for the home page</h3><div class="gr">${TILES.map(t=>{ const lk=t[2]>L; return `<button class="it${t[0]===cur?' on':''}${lk?' lk':''}" data-t="${t[0]}" ${lk?'disabled':''}><div class="sw" style="background:${t[0]==='classic'?'#1e293b':t[3]}"></div>${esc(t[1])}<br><span style="font-weight:500;color:#94a3b8">${lk?`🔒 Level ${t[2]}`:t[0]===cur?'Using':'Use'}</span></button>`; }).join('')}</div>
      <h3>Badges</h3><p style="margin:0 0 6px;color:#94a3b8">Pick one to show next to your level and on your profile.</p><div class="gr">${all.map(([id,ic,n,how])=>{ const got=!!B[id]; return `<button class="it${on===id?' on':''}${got?'':' lk'}" data-b="${esc(id)}" ${got?'':'disabled'}><span class="ic">${got?esc(ic):'🔒'}</span>${esc(n)}<br><span style="font-weight:500;color:#94a3b8">${got?(on===id?'Showing':'Show'):esc(how)}</span></button>`; }).join('')}</div>
      <h3>How to earn XP</h3><ul><li>Finish a game: 15 XP (up to 600 a day)</li><li>Beat your own record: 25 XP more</li><li>Play time: 1 XP a minute (up to 60 a day)</li><li>Finish the 3 Daily Challenges: 100 XP</li><li>Finish the weekly event: 300 XP, and 2× XP in that game all week</li></ul>
      <button class="x">Close</button></div>`;
    document.body.appendChild(w); const close=()=>w.remove(); w.querySelector('.x').onclick=close; w.addEventListener('click',e=>{ if(e.target===w) close(); });
    w.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{ try{ localStorage.setItem('rrTile',b.dataset.t); }catch(e){} applyTile(); close(); rewards(); });
    w.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{ const id=b.dataset.b; try{ if((LS.raw('rrBadgeOn')||'')===id) localStorage.removeItem('rrBadgeOn'); else localStorage.setItem('rrBadgeOn',id); }catch(e){} renderPanel(); close(); rewards(); }); }
  if(HOME){ const s3=document.createElement('style'); s3.textContent=`
#rrMyProg .pg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
#rrMyProg .px{background:var(--panel,#111a33);border:1px solid var(--line,#24305a);border-radius:20px;padding:14px 16px;min-width:0}
#rrMyProg .px.lv{background:linear-gradient(135deg,rgba(124,58,237,.28),rgba(14,165,233,.14)),var(--panel,#111a33);border-color:rgba(167,139,250,.45)}
#rrMyProg .px.stk{background:linear-gradient(135deg,rgba(249,115,22,.22),rgba(234,179,8,.1)),var(--panel,#111a33);border-color:rgba(251,146,60,.4)}
#rrMyProg .px.wke{background:linear-gradient(135deg,rgba(236,72,153,.2),rgba(124,58,237,.12)),var(--panel,#111a33);border-color:rgba(244,114,182,.4)}
#rrMyProg h3{margin:0 0 8px;font-size:22px;font-weight:900;display:flex;align-items:center;gap:8px}
#rrMyProg .bdg{font-size:24px}
#rrMyProg .bar{height:12px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;margin:4px 0 8px}
#rrMyProg .bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#a78bfa,#38bdf8)}
#rrMyProg .wke .bar i{background:linear-gradient(90deg,#f472b6,#fbbf24)}
#rrMyProg .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-top:6px}
#rrMyProg .row:last-child{justify-content:flex-start}
#rrMyProg .mut{color:var(--mut,#93a0bd);font:500 14px/1.45 system-ui,sans-serif;margin:6px 0 0}
#rrMyProg .gold{color:#fbbf24}
#rrMyProg .big{font-size:40px;font-weight:900;line-height:1;background:linear-gradient(90deg,#fbbf24,#f97316);-webkit-background-clip:text;background-clip:text;color:transparent}
#rrMyProg .dots{display:flex;gap:5px;margin:8px 0 2px}
#rrMyProg .dt{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);font:800 12px system-ui;color:#94a3b8}
#rrMyProg .dt.on{background:rgba(251,146,60,.3);font-size:15px} #rrMyProg .dt.td{outline:2px solid rgba(251,191,36,.6)}
#rrMyProg .gm{display:inline-block;background:rgba(0,0,0,.3);border-radius:999px;padding:3px 12px;font-weight:800;margin-bottom:4px}
#rrMyProg .b{border:0;cursor:pointer;border-radius:12px;padding:8px 13px;font:800 15px system-ui,sans-serif;text-decoration:none;color:#111;background:linear-gradient(135deg,#fde047,#f59e0b);display:inline-block}
#rrMyProg .b.g{color:#fff;background:rgba(255,255,255,.14)}
html.rrCon #rrMyProg .px{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
@media(max-width:1000px){#rrMyProg .pg{grid-template-columns:1fr 1fr} #rrMyProg .wke{grid-column:1/-1}}
@media(max-width:640px){#rrMyProg .pg{grid-template-columns:1fr} #rrMyProg .big{font-size:34px}}`; document.head.appendChild(s3);
    const go=()=>{ checkStreak(); renderPanel(); }; if(document.readyState==='loading') addEventListener('DOMContentLoaded',go); else go();
    /* the RRL weekly helper may arrive a little later than this file */ setTimeout(renderPanel,1500); addEventListener('focus',()=>{ checkStreak(); renderPanel(); }); }

  /* ---------- 🔊 sound button (every page) ---------- */
  function sndMenu(btn){ let m=document.getElementById('rrSndM'); if(m){ m.remove(); return; } m=document.createElement('div'); m.id='rrSndM';
    const radio=document.getElementById('rrVibeB'), radioOn=!!(radio&&radio.classList.contains('on'));
    const row=(k,t,on)=>`<button data-k="${k}">${t}<i class="${on?'y':''}">${on?'On':'Off'}</i></button>`;
    m.innerHTML=row('all','🔊 All sound',!sndOff())+row('click','🖱️ Menu clicks',LS.raw('rrClickOff')!=='1')+(radio?row('music','🎵 Music (vibe radio)',radioOn):'');
    document.body.appendChild(m); const r=btn.getBoundingClientRect(); m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.left))+'px'; m.style.bottom=Math.max(8,innerHeight-r.top+8)+'px';
    m.querySelectorAll('[data-k]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const k=b.dataset.k;
      if(k==='all'&&window.RRSND) RRSND.set(RRSND.off); else if(k==='click'){ try{ localStorage.setItem('rrClickOff',LS.raw('rrClickOff')==='1'?'0':'1'); }catch(x){} } else if(k==='music'&&radio) radio.click();
      sndBtn(); m.remove(); setTimeout(()=>sndMenu(btn),k==='music'?150:0); });
    setTimeout(()=>{ const off=e=>{ if(!m.contains(e.target)&&e.target!==btn){ m.remove(); removeEventListener('pointerdown',off,true); } }; addEventListener('pointerdown',off,true); },0); }
  function sndBtn(){ const b=document.getElementById('rrSndB'); if(b) b.textContent=sndOff()?'🔇':'🔊'; }
  function addButtons(){ if(!document.body) return; if(/^hq/.test(PAGE)) return;
    /* the 2D arcade games have their own top bar with a 🔊 button and a strip for the site buttons, so ☆ goes in that bar */
    const ak=document.getElementById('akTop');
    if(window.AK&&!ak&&(addButtons.n=(addButtons.n||0)+1)<30){ setTimeout(addButtons,300); return; }
    if(ak){ for(const id of ['rrSndB','rrFavB']){ const x=document.getElementById(id); if(x) x.remove(); } if(GAME&&!document.getElementById('rrFavA')){ const f=document.createElement('button'); f.id='rrFavA'; f.title='Favourite this game'; f.onclick=e=>{ e.stopPropagation(); toggleFav(); }; const ref=document.getElementById('akPause'); ak.insertBefore(f,ref||null); favBtn(); } return; }
    if(!document.getElementById('rrSndB')){ const b=document.createElement('button'); b.id='rrSndB'; b.title='Sound'; b.setAttribute('aria-label','Sound settings'); b.onclick=e=>{ e.stopPropagation(); sndMenu(b); }; document.body.appendChild(b); sndBtn(); }
    if(GAME&&!document.getElementById('rrFavB')){ const f=document.createElement('button'); f.id='rrFavB'; f.title='Favourite this game'; f.onclick=e=>{ e.stopPropagation(); toggleFav(); }; document.body.appendChild(f); favBtn(); } }
  addEventListener('rr-snd',sndBtn);

  /* ---------- favourites from inside a game ---------- */
  const favs=()=>{ const f=LS.get('rrFav',[]); return Array.isArray(f)?f:[]; };
  function favBtn(){ const on=favs().includes(PAGE); for(const id of ['rrFavB','rrFavA']){ const b=document.getElementById(id); if(!b) continue; b.textContent=on?'★':'☆'; b.classList.toggle('on',on); b.title=on?'In your favourites (tap to remove)':'Add this game to your favourites'; } }
  function toggleFav(){ let f=favs(); const on=f.includes(PAGE); f=on?f.filter(x=>x!==PAGE):[PAGE].concat(f).slice(0,24); LS.set('rrFav',f); favBtn(); xpToast(on?'Removed from favourites':'⭐ Added to your favourites'); }
  function favNudge(){ const p=P(); if(favs().includes(PAGE)||(p.games[PAGE]||0)!==3) return; const b=document.getElementById('rrFavB')||document.getElementById('rrFavA'); if(!b) return; xpToast('Enjoying it? Tap ☆ to favourite this game'); b.animate&&b.animate([{transform:'scale(1)'},{transform:'scale(1.35)'},{transform:'scale(1)'}],{duration:600,iterations:3}); }

  /* ---------- soft click sounds on site pages ---------- */
  if(!GAME) document.addEventListener('click',e=>{ if(LS.raw('rrClickOff')==='1'||sndOff()) return; const t=e.target.closest&&e.target.closest('a,button,[role=button],.f,summary'); if(!t||t.id==='rrSndB') return; SFX.click(); },true);

  /* the ☆ button only on real game pages: games-meta.js lists every game */
  /* badges you've already earned (XP or a streak brought over from another device, or from before badges existed) */
  function reconcile(){ const L=lvl(); for(const x of LVLB) if(L>=x[0]) giveBadge('lv'+x[0],x[1],x[2]); const b=(LS.get('rrStreak',{}).best||0); for(const x of STRB) if(b>=x[0]) giveBadge('st'+x[0],x[1],x[2]); }
  function boot(){ reconcile(); addButtons(); if(!GAME) return; const chk=()=>{ if(window.GAMEMETA&&!GAMEMETA[PAGE]&&!/^(rivals27|r27)/.test(PAGE)){ for(const id of ['rrFavB','rrFavA']){ const f=document.getElementById(id); if(f) f.remove(); } } };
    if(window.GAMEMETA) chk(); else { const s=document.createElement('script'); s.src='games-meta.js'; s.onload=chk; document.head.appendChild(s); } }
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',boot); else boot();

  window.RRPROG={ xp, level:lvl, xpAt, lvlOf, addXp, badges, streak, weekState:()=>{ const wk=weekInfo(); return wk?weekState(wk):null; }, stats:P, render:renderPanel, rewards,
    profileCard(){ const L=lvl(), x=xp(), b=badges(), on=b[LS.raw('rrBadgeOn')||''], s=streak(), p=P(), ids=Object.keys(b);
      return `<div class="card"><h3>🎖️ Level ${L}${on?' '+esc(on.ic):''}</h3><p style="margin:4px 0">${fmt(x)} XP · ${fmt(p.rounds)} games finished · ${Object.keys(p.games).length} different games · ${p.pbs} records beaten · 🔥 best streak ${s.best||0}</p>
        <div class="bd">${ids.length?ids.map(k=>`<span title="${esc(b[k].n)}">${esc(b[k].ic)} ${esc(b[k].n)}</span>`).join(''):'<span class="note" style="border:0;background:none">Level up and keep your daily streak to earn badges.</span>'}</div></div>`; } };
})();
