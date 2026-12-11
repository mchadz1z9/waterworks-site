/* New-player tour: a short step-by-step walkthrough of the home page.
   Shows once for new players; anyone can replay it with the ❓ Tour button or ?tour=1. */
(function(){
  if(window.RRTOUR) return;
  const ls={get:k=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set:(k,v)=>{ try{ localStorage.setItem(k,v); }catch(e){} }};
  const STEPS=[
    {t:'👋 Welcome to Arcade Rivals!',b:'This quick tour shows you around. It takes about a minute. You can skip any time.'},
    {s:'#q',t:'🔍 Find a game',b:'There are tons of games. Type here to search, or scroll down to browse them all.'},
    {s:'#games',t:'🎮 Play games',b:'Tap any card to play. Every game earns you 🪙 coins.'},
    {s:'#rrCoin',t:'🪙 Your coins',b:'Tap here to open the coin shop, the bank (it grows 10% a day!), daily missions, gifts and the lucky wheel.'},
    {s:'#rrAcctB',t:'👤 Save your progress',b:'Make an account so your coins and stuff are saved, even on another device.'},
    {s:'nav.tabs',t:'🧭 The top bar',b:'Everything else lives up here. Swipe or scroll it sideways to see more.'},
    {s:'nav.tabs a[href="city"]',t:'🌍 World',b:'A big open world to explore with friends: cars, jobs and houses.'},
    {s:'nav.tabs a[href="cards"]',t:'🃏 Cards & packs',b:'Open packs of real sports players, collect them and build your team.'},
    {s:'nav.tabs a[href="market"]',t:'📈 Market',b:'Buy shares of real sports teams. Own more than half a team and you become its owner!'},
    {s:'nav.tabs a[href="stocks"]',t:'📈 Stocks',b:'Invest coins in game stocks or in real companies with real prices. Buy low, sell high!'},
    {s:'#rrDaily',t:'🏆 Today',b:'Daily challenges and leaderboards. Come back every day for rewards.'},
    {s:'#chatBtn,.rrChatBtn,#rrcF',t:'💬 Chat',b:'Talk with other players. Be kind: no mean words, no personal info.'},
    {t:'🎉 You\'re ready!',b:'Here\'s 100 🪙 to get you started. Have fun! (You can replay this tour from the ❓ Tour button.)',gift:100}
  ];
  let i=0, box, hole, onEnd;
  const css=`#rrTourHole{position:fixed;z-index:2147483600;border-radius:12px;box-shadow:0 0 0 9999px rgba(3,6,18,.72),0 0 0 3px #fbbf24,0 0 24px #fbbf24;transition:all .3s ease;pointer-events:none}
#rrTourBox{position:fixed;z-index:2147483601;width:min(340px,calc(100vw - 32px));background:#111a33;color:#f1f5ff;border:1px solid #334155;border-radius:16px;padding:16px;box-shadow:0 12px 40px #000a;font:600 15px system-ui;transition:top .3s,left .3s}
#rrTourBox h3{margin:0 0 6px;font:900 19px system-ui}#rrTourBox p{margin:0 0 12px;color:#cbd5e1;line-height:1.4}
#rrTourBox .r{display:flex;gap:8px;align-items:center}#rrTourBox .r span{flex:1;color:#94a3b8;font-size:13px}
#rrTourBox button{border:0;border-radius:10px;padding:9px 14px;font:800 14px system-ui;cursor:pointer}#rrTourBox .n{background:#fbbf24;color:#1a1200}#rrTourBox .k{background:#1e293b;color:#cbd5e1}
#rrTourBtn{position:fixed;right:14px;top:62px;z-index:60;border:1px solid #334155;background:#111a33cc;color:#f1f5ff;border-radius:999px;padding:6px 12px;font:800 13px system-ui;cursor:pointer}`;
  function el(sel){ if(!sel) return null; for(const s of sel.split(',')){ const e=document.querySelector(s.trim()); if(e){ const r=e.getBoundingClientRect(); if(r.width>0&&r.height>0) return e; } } return null; }
  function show(){
    let st=STEPS[i]; let e=el(st.s);
    while(st.s&&!e&&i<STEPS.length-1){ i++; st=STEPS[i]; e=el(st.s); }   /* skip steps whose thing isn't on screen */
    if(e&&e.scrollIntoView){ const r0=e.getBoundingClientRect(); if(r0.top<60||r0.bottom>innerHeight-40) e.scrollIntoView({block:'center',behavior:'instant'}); }
    const nShown=STEPS.length;
    box.innerHTML=`<h3>${st.t}</h3><p>${st.b}</p><div class="r"><span>${i+1} / ${nShown}</span>${i<STEPS.length-1?'<button class="k" data-tk>Skip</button>':''}${i>0&&i<STEPS.length-1?'<button class="k" data-tb>Back</button>':''}<button class="n" data-tn>${i===0?'Start':i===STEPS.length-1?'Let\'s play!':'Next'}</button></div>`;
    requestAnimationFrame(()=>{ const bw=box.offsetWidth, bh=box.offsetHeight;
      if(e){ const r=e.getBoundingClientRect(), p=6; const w=Math.min(r.width+p*2,innerWidth-8), h=Math.min(r.height+p*2,innerHeight*.6);
        Object.assign(hole.style,{display:'block',left:Math.max(4,r.left-p)+'px',top:Math.max(4,r.top-p)+'px',width:w+'px',height:h+'px'});
        let top=r.bottom+14; if(top+bh>innerHeight-8) top=Math.max(8,r.top-bh-14); if(top+bh>innerHeight-8) top=innerHeight-bh-8;
        box.style.left=Math.max(8,Math.min(innerWidth-bw-8,r.left+r.width/2-bw/2))+'px'; box.style.top=top+'px'; }
      else { Object.assign(hole.style,{display:'block',left:innerWidth/2+'px',top:innerHeight/2+'px',width:'0px',height:'0px'}); box.style.left=(innerWidth-bw)/2+'px'; box.style.top=Math.max(8,(innerHeight-bh)/2)+'px'; } });
  }
  function end(done){ const st=STEPS[i]; if(done&&st.gift&&!ls.get('rrTourGift')&&window.RRCOIN&&RRCOIN.gift){ ls.set('rrTourGift','1'); RRCOIN.gift(st.gift,'Finished the tour'); }
    ls.set('rrTourDone','1'); box&&box.remove(); hole&&hole.remove(); box=hole=null; removeEventListener('resize',show); onEnd&&onEnd(); }
  function start(){ if(box) return; i=0;
    if(!document.getElementById('rrTourCss')){ const s=document.createElement('style'); s.id='rrTourCss'; s.textContent=css; document.head.appendChild(s); }
    hole=document.createElement('div'); hole.id='rrTourHole'; box=document.createElement('div'); box.id='rrTourBox'; box.setAttribute('role','dialog'); document.body.append(hole,box);
    box.addEventListener('click',ev=>{ if(ev.target.closest('[data-tk]')) return end(false); if(ev.target.closest('[data-tb]')){ i=Math.max(0,i-1); return show(); } if(ev.target.closest('[data-tn]')){ if(i>=STEPS.length-1) return end(true); i++; show(); } });
    addEventListener('resize',show); show(); }
  window.RRTOUR={start};
  function boot(){ const b=document.createElement('button'); b.id='rrTourBtn'; b.textContent='❓ Tour'; b.onclick=start;
    if(!document.getElementById('rrTourCss')){ const s=document.createElement('style'); s.id='rrTourCss'; s.textContent=css; document.head.appendChild(s); } document.body.appendChild(b);
    const want=/[?&]tour=1/.test(location.search);
    const old=(+ls.get('rrCoinLife')||0)>800; if(old&&!ls.get('rrTourDone')) ls.set('rrTourDone','1');
    const cov=id=>{ const e=document.getElementById(id); return e&&e.innerHTML.trim(); };
    if(want||!ls.get('rrTourDone')) { let tries=0; const go=()=>{ if(box) return; const busy=['rrStreak','rrAnn','rrNm','rrShop'].some(id=>{ const e=document.getElementById(id); return e&&e.getClientRects().length>0; }); if(!want&&(cov('rrBan')||cov('rrMaint'))) return; if(busy&&tries++<120) return setTimeout(go,1000); start(); }; setTimeout(go,1800); } }
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',boot); else boot();
})();
