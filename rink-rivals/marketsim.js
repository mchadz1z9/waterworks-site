/* Arcade Rivals market simulators (Stock Market Sim + Crypto Market Sim).
   A pretend market that runs fast: every second is a "tick", a few ticks make a day. You start with pretend dollars,
   buy and sell, read the news (rumors are right most of the time), and try to grow your money before time runs out.
   This has NOTHING to do with Arcade Coins: the money here is only for this game.
   Each page sets window.MSIM = { id, title, icon, accent, assets, events, ... } and then loads this file. */
(function(){
const C=window.MSIM; if(!C) return;
const $=s=>document.querySelector(s), esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='rrSim_'+C.id, LS={ get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } }, set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} } };
const gauss=()=>{ let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)];
const money=v=>{ const s=v<0?'-':''; v=Math.abs(v); return s+'$'+(v>=1e9?(v/1e9).toFixed(2)+'B':v>=1e6?(v/1e6).toFixed(2)+'M':v>=1000?Math.round(v).toLocaleString():v>=1?v.toFixed(2):v>=.01?v.toFixed(4):v.toPrecision(3)); };
const qty=v=>v>=1000?Math.floor(v).toLocaleString():v>=1?(+v.toFixed(3)).toString():(+v.toPrecision(4)).toString();
const pct=v=>(v>=0?'+':'')+v.toFixed(1)+'%';
const TPD=C.ticksPerDay||6, MAXH=1400;
const MODES=C.modes||[{k:'q30',n:'Quick game',d:'30 days. Grow your money as much as you can.',days:30},{k:'y1',n:'Career',d:'250 days. A whole year of trading.',days:250},{k:'free',n:'Endless',d:'No time limit. How rich can you get?',days:0}];
const GOALS=[[20000,'Reach $20,000'],[50000,'Reach $50,000'],[100000,'Reach $100,000'],[250000,'Reach $250,000'],[1e6,'Become a millionaire'],[1e7,'Reach $10 million'],[1e8,'Reach $100 million']];
let S=null, speed=1, timer=null, tab='market', sel=null, range='week', ordAmt='', toastT=null;

/* ---------------- the market engine ---------------- */
function newGame(mode){ const M=MODES.find(m=>m.k===mode)||MODES[0];
  S={v:2,mode:M.k,days:M.days,day:1,t:0,cash:C.start||10000,hold:{},A:C.assets.map(a=>({...a,p:a.p*rnd(.85,1.15),h:[],open:0,trend:0})),fx:[],news:[],trades:0,best:0,goals:{},nw:[],realized:0,div:0,launched:[],rigs:{},up:{},mineSym:C.mining?C.mining.coins[0]:null,mined:0,diff:1,crashes:0};
  for(const a of S.A) if(a.band){ a.p=rnd(a.band[0]+2000,a.band[1]-2000); a.pg=a.p; }
  for(const a of S.A){ a.p0=a.p; a.open=a.p; for(let i=0;i<40;i++) a.h.push(+(a.band?Math.min(a.band[1],Math.max(a.band[0],a.p*(1+.012*Math.sin(i/5)+.004*gauss()))):a.p*Math.exp(gauss()*a.vol*.6*Math.sqrt(40-i)/6)).toPrecision(6)); a.h.push(a.p); }
  if(C.mining) for(const k of C.mining.coins){ const a=S.A.find(x=>x.s===k); if(a) a.y=(C.mining.usd[k]||3)/a.p; }
  say('📣',C.welcome||'The market is open! Buy low, sell high.'); S.nw.push(worth()); save(); }
function worth(){ let v=S.cash; for(const s in S.hold){ const a=S.A.find(x=>x.s===s); if(a) v+=S.hold[s].q*a.p; } return v; }
function say(ic,t,s,kind){ S.news.unshift({ic,t,s:s||'',k:kind||'',d:S.day}); if(S.news.length>120) S.news.length=120; if(kind==='big') flash(ic+' '+t); }
function fill(t,a){ return t.replace(/\{n\}/g,a?a.n:'').replace(/\{ic\}/g,a?a.ic:'').replace(/\{sec\}/g,a?a.sec:'').replace(/\{s\}/g,a?a.s:''); }
/* an event moves one asset (or a whole sector, or everything) a little every tick for a few ticks */
function event(){ const E=C.events, r=Math.random(); let ev;
  if(r<.07){ ev=pick(E.market); const amt=rnd(ev.a[0],ev.a[1]), n=Math.round(rnd(ev.k[0],ev.k[1])); S.fx.push({all:1,per:Math.log(1+amt)/n,n}); say(ev.ic,fill(pick(ev.t)),'','big'); if(amt<-.1) S.crashes++; return; }
  if(r<.2&&C.sectors){ const sec=pick(C.sectors), ev2=pick(E.sector), amt=rnd(ev2.a[0],ev2.a[1]), n=Math.round(rnd(ev2.k[0],ev2.k[1])); S.fx.push({sec,per:Math.log(1+amt)/n,n}); say(ev2.ic,fill(pick(ev2.t),{sec}),''); return; }
  const a=pick(S.A.filter(x=>!x.stable)), good=Math.random()<(C.goodChance||.52), ev3=pick(good?E.good:E.bad), amt=rnd(ev3.a[0],ev3.a[1])*(a.wild||1), n=Math.round(rnd(ev3.k[0],ev3.k[1]));
  const go=()=>{ S.fx.push({s:a.s,per:Math.log(Math.max(.05,1+amt))/n,n}); say(ev3.ic,fill(pick(ev3.t),a),a.s,Math.abs(amt)>.35?'big':''); };
  if(Math.random()<.4){ /* a rumor first: right about 3 times out of 4 */ const right=Math.random()<.75, up=good===right; say('🗣️',`Rumor: ${a.ic} ${a.n} could ${up?'jump soon':'drop soon'}…`,a.s,'rumor'); S.fx.push({later:Math.round(rnd(2,4)),go:null,s:a.s,ev:{t:fill(pick(ev3.t),a),ic:ev3.ic,amt,n}}); }
  else go(); }
function launch(){ const L=(C.launches||[]).filter(x=>!S.launched.includes(x.s)); if(!L.length) return; const a={...pick(L)}; S.launched.push(a.s); a.p=a.p*rnd(.7,1.3); a.p0=a.p; a.open=a.p; a.h=[a.p]; a.trend=0; a.isNew=S.day; S.A.push(a); say('🆕',`NEW COIN! ${a.ic} ${a.n} (${a.s}) just launched at ${money(a.p)}. New coins are super wild!`,a.s,'big'); }
function tick(){ if(!S||S.done) return;
  /* rumors that turn into real news */
  for(const f of S.fx) if(f.later!=null){ f.later--; if(f.later<=0){ const a=S.A.find(x=>x.s===f.s); f.later=null; f.dead=1; if(a){ S.fx.push({s:a.s,per:Math.log(Math.max(.05,1+f.ev.amt))/f.ev.n,n:f.ev.n}); say(f.ev.ic,f.ev.t,a.s,Math.abs(f.ev.amt)>.35?'big':''); } } }
  if(Math.random()<(C.eventChance||.14)) event();
  /* every price wanders around a "fair value". News moves the fair value (so it sticks); the day-to-day wiggles get pulled back toward it */
  for(const a of S.A){ if(!a.f) a.f=a.p; let r;
    if(a.band){ a.pg=Math.min(a.band[1]-1500,Math.max(a.band[0]+1500,(a.pg||a.p)*Math.exp(.006*gauss()))); r=-(Math.log(a.p/a.pg))*.25+a.vol*gauss(); }
    else if(a.stable) r=-(Math.log(a.p/1))*.5+a.vol*gauss();
    else { a.f*=Math.exp((a.drift||0)+a.vol*.3*gauss()); a.trend=a.trend*.9+gauss()*a.vol*.15; r=a.vol*gauss()+a.trend-.04*Math.log(a.p/a.f); if(a.isNew&&S.day-a.isNew<10) r+=gauss()*a.vol*1.2;
      for(const f of S.fx) if(f.n>0&&!f.later&&!f.dead&&(f.all||f.s===a.s||(f.sec&&f.sec===a.sec))){ r+=f.per; a.f*=Math.exp(f.per); }
      a.f=Math.max(C.minPx||.0001,a.f); }
    a.p=Math.max(C.minPx||.0001,a.p*Math.exp(r)); if(a.band) a.p=Math.min(a.band[1],Math.max(a.band[0],a.p)); a.h.push(+a.p.toPrecision(6)); if(a.h.length>MAXH) a.h.splice(0,a.h.length-MAXH); }
  for(const f of S.fx) if(f.n>0&&!f.later) f.n--; S.fx=S.fx.filter(f=>(f.n>0||f.later>0)&&!f.dead);
  S.t++; if(S.t>=TPD){ S.t=0; endDay(); }
  draw(); }
function endDay(){ S.day++;
  /* dividends: some companies pay you a little cash every 20 days just for owning them */
  if(S.day%20===0) for(const s in S.hold){ const a=S.A.find(x=>x.s===s); if(a&&a.div&&S.hold[s].q>0){ const v=S.hold[s].q*a.p*a.div; S.cash+=v; S.div+=v; say('💵',`${a.ic} ${a.n} paid you a dividend: ${money(v)}`,s); } }
  if(C.mining) mineDay();
  if(C.launches&&Math.random()<(C.launchChance||.06)) launch();
  for(const a of S.A) a.open=a.p;
  const w=worth(); S.nw.push(w); if(S.nw.length>800) S.nw.splice(0,S.nw.length-800); S.best=Math.max(S.best,w);
  for(const [v,n] of GOALS) if(w>=v&&!S.goals[v]){ S.goals[v]=1; flash('🏆 Goal: '+n+'!'); }
  if(S.mode==='free'&&S.day%5===0) post('rich',w);
  if(S.days&&S.day>S.days){ S.done=true; finish(); }
  save(); }
/* ---------------- crypto mining (only in the crypto sim) ---------------- */
function rigStats(){ const M=C.mining; let hash=0, pw=0; for(const r of M.rigs){ const n=S.rigs[r.k]||0; hash+=n*r.hash; pw+=n*r.pw; }
  if(S.up.oc){ hash*=1.35; pw*=1.6; } if(S.up.fan) pw*=.75; if(S.up.solar) pw*=.5; if(S.up.chip) hash*=1.5; return {hash,pw}; }
function mineDay(){ const {hash,pw}=rigStats(); S.diff*=1+(C.mining.diffUp||.012); if(!hash) return;
  if(S.cash<pw){ say('🔌',`Your power bill (${money(pw)}) was more than your cash, so your rigs switched off today. Sell something to pay it!`,'','big'); return; }
  S.cash-=pw; const a=S.A.find(x=>x.s===S.mineSym); if(!a) return; let got=hash*a.y/S.diff; let lucky=false;
  if(Math.random()<.04){ got*=6; lucky=true; }
  addHold(a.s,got,0); S.mined+=got*a.p; if(lucky) say('🍀',`LUCKY BLOCK! Your rigs found a bonus block: ${qty(got)} ${a.s} (${money(got*a.p)})`,a.s,'big'); }
function addHold(s,q,cost){ const h=S.hold[s]||(S.hold[s]={q:0,cost:0}); h.q+=q; h.cost+=cost; }
/* ---------------- trading ---------------- */
function trade(side,a,dollars){ const fee=C.fee||.001; if(!(dollars>0)) return toast('Type how much');
  if(side==='buy'){ dollars=Math.min(dollars,S.cash); if(dollars<.01) return toast('Not enough cash'); const q=dollars*(1-fee)/a.p; S.cash-=dollars; addHold(a.s,q,dollars); S.trades++; toast(`✅ Bought ${qty(q)} ${a.s}`); }
  else { const h=S.hold[a.s]; if(!h||h.q<=0) return toast(`You don't own any ${a.s}`); let q=Math.min(h.q,dollars/a.p); if(q>h.q*.999) q=h.q; const got=q*a.p*(1-fee), basis=h.cost*q/h.q; h.q-=q; h.cost-=basis; if(h.q<1e-9) delete S.hold[a.s]; S.cash+=got; S.realized+=got-basis; S.trades++; toast(`💸 Sold ${qty(q)} ${a.s} for ${money(got)} (${got>=basis?'profit':'loss'} ${money(got-basis)})`); }
  save(); draw(); }
function buyRig(r){ if(S.cash<r.cost) return toast('Not enough cash'); S.cash-=r.cost; S.rigs[r.k]=(S.rigs[r.k]||0)+1; toast(`⛏️ Bought a ${r.n}!`); save(); draw(); }
function sellRig(r){ if(!S.rigs[r.k]) return; S.rigs[r.k]--; S.cash+=r.cost*.5; toast(`Sold a ${r.n} for ${money(r.cost*.5)} (used rigs are worth half)`); save(); draw(); }
function buyUp(u){ if(S.up[u.k]) return; if(S.cash<u.cost) return toast('Not enough cash'); S.cash-=u.cost; S.up[u.k]=1; toast('✅ '+u.n); save(); draw(); }
/* ---------------- saving, scores ---------------- */
function save(){ if(S) LS.set(KEY,S); }
function post(b,v){ try{ if(window.RRL) RRL.post(b,Math.floor(v),money(v)); }catch(e){} }
function finish(){ stop(); const w=worth(), st=C.start||10000, ret=(w/st-1)*100; post(S.mode,w); const best=LS.get(KEY+'_best')||{}; const nb=!best[S.mode]||w>best[S.mode]; if(nb){ best[S.mode]=w; LS.set(KEY+'_best',best); }
  const grade=ret>=900?'S':ret>=300?'A':ret>=80?'B':ret>=10?'C':ret>=-10?'D':'F';
  $('#ms').innerHTML=`<div class="end"><div class="big">${grade}</div><h2>Time's up!</h2><p>You started with ${money(st)} and finished with</p><div class="w">${money(w)}</div><p class="${ret>=0?'up':'dn'}" style="font-size:20px;font-weight:900">${pct(ret)}</p>
    ${nb?'<p>🎉 New personal best!</p>':''}<p class="mut">${S.trades} trades · profit from selling ${money(S.realized)}${S.div?` · dividends ${money(S.div)}`:''}${S.mined?` · mined ${money(S.mined)}`:''}</p>
    <div class="row c"><button class="pri" data-again>Play again</button><button data-lb>🏆 Leaderboard</button></div></div>`; }
/* ---------------- screens ---------------- */
function start(){ stop(); if(!S||S.done) return menu(); timer=setInterval(()=>{ for(let i=0;i<speed;i++) tick(); },1000); draw(); }
function stop(){ clearInterval(timer); timer=null; }
function menu(){ stop(); const sv=LS.get(KEY), best=LS.get(KEY+'_best')||{};
  $('#ms').innerHTML=`<div class="menu"><div class="logo">${C.icon}</div><h1>${esc(C.title)}</h1><p class="mut">${C.intro}</p>
    ${sv&&!sv.done&&sv.v===2?`<button class="pri wide" data-resume>▶ Keep playing (day ${sv.day}, ${money(worthOf(sv))})</button>`:''}
    <div class="modes">${MODES.map(m=>`<button data-mode="${m.k}"><b>${m.n}</b><small>${m.d}</small>${best[m.k]?`<small>Best: ${money(best[m.k])}</small>`:''}</button>`).join('')}</div>
    <details class="how"><summary>How to play</summary>${C.how}</details>
    <div class="row c"><button data-lb>🏆 Leaderboards</button></div><p class="mut sm">Pretend money only. This game is separate from Arcade Coins.</p></div>`; }
function worthOf(s){ let v=s.cash; for(const k in s.hold){ const a=s.A.find(x=>x.s===k); if(a) v+=s.hold[k].q*a.p; } return v; }
function chg(a){ return a.open?(a.p/a.open-1)*100:0; }
function spark(h,up){ const p=h.slice(-40); if(p.length<2) return ''; const lo=Math.min(...p), hi=Math.max(...p), sp=hi-lo||1; return `<svg viewBox="0 0 80 26" preserveAspectRatio="none"><polyline fill="none" stroke="${up?'#4ade80':'#f87171'}" stroke-width="1.8" points="${p.map((v,i)=>(i*80/(p.length-1)).toFixed(1)+','+(24-(v-lo)/sp*22).toFixed(1)).join(' ')}"/></svg>`; }
let pressing=false, pend=false;   /* while a finger/mouse is down, don't redraw (so the button you're pressing doesn't get swapped out) */
function draw(){ if(!S||S.done) return; if(pressing){ pend=true; return; } pend=false; if(!$('#ms .game')) $('#ms').innerHTML=`<div class="game"><div class="top"></div><nav class="tabs"></nav><div class="body"></div></div><div class="dlg" id="msDlg"></div>`;
  const w=worth(), st=C.start||10000, r=(w/st-1)*100;
  $('#ms .top').innerHTML=`<button class="ghost" data-menu title="Menu">☰</button><div class="day"><b>Day ${S.day}${S.days?' / '+S.days:''}</b><div class="bar"><i style="width:${S.t/TPD*100}%"></i></div></div>
    <div class="nw"><small>Total worth</small><b>${money(w)}</b><span class="${r>=0?'up':'dn'}">${pct(r)}</span></div><div class="nw"><small>Cash</small><b>${money(S.cash)}</b></div>
    <div class="spd">${[[0,'⏸'],[1,'1×'],[3,'3×'],[8,'8×']].map(([v,l])=>`<button class="${speed===v?'on':''}" data-spd="${v}">${l}</button>`).join('')}</div>`;
  const T=[['market','📊 Market'],['port','💼 Mine'],['news','📰 News'+(S.news.length&&S.news[0].d===S.day?' •':'')]].concat(C.mining?[['mine','⛏️ Mining']]:[]).concat([['goals','🏆 Goals']]);
  $('#ms .tabs').innerHTML=T.map(([k,l])=>`<button class="${tab===k?'on':''}" data-tab="${k}">${l}</button>`).join('');
  const B=$('#ms .body');
  if(tab==='market') B.innerHTML=`<div class="list">${S.A.map(a=>{ const c=chg(a), h=S.hold[a.s]; return `<div class="rowa" data-a="${a.s}"><span class="ic">${a.ic}</span><span class="nm"><b>${esc(a.n)}</b><small>${a.s}${a.sec?' · '+a.sec:''}${a.isNew&&S.day-a.isNew<10?' · 🆕':''}${h?' · you own '+qty(h.q):''}</small></span>${spark(a.h,c>=0)}<span class="px">${money(a.p)}</span><span class="${c>=0?'up':'dn'} ch">${pct(c)}</span></div>`; }).join('')}</div>`;
  else if(tab==='port'){ const rows=Object.entries(S.hold).map(([s,h])=>{ const a=S.A.find(x=>x.s===s); const v=h.q*a.p, g=v-h.cost; return {a,h,v,g}; }).sort((x,y)=>y.v-x.v);
    B.innerHTML=`<div class="cards"><div><small>Cash</small><b>${money(S.cash)}</b></div><div><small>Invested</small><b>${money(w-S.cash)}</b></div><div><small>Best ever</small><b>${money(S.best||w)}</b></div><div><small>Trades</small><b>${S.trades}</b></div></div>
      <canvas id="msNw" class="ch2"></canvas><div class="list">${rows.length?rows.map(({a,h,v,g})=>`<div class="rowa" data-a="${a.s}"><span class="ic">${a.ic}</span><span class="nm"><b>${esc(a.n)}</b><small>${qty(h.q)} ${a.s} · paid ${money(h.cost)}</small></span><span></span><span class="px">${money(v)}</span><span class="${g>=0?'up':'dn'} ch">${g>=0?'+':''}${money(g)}</span></div>`).join(''):'<p class="mut pad">You don\'t own anything yet. Tap something in the 📊 Market to buy it.</p>'}</div>`;
    chart($('#msNw'),S.nw,null,'Your total worth'); }
  else if(tab==='news') B.innerHTML=`<div class="list">${S.news.map(n=>`<div class="nwi ${n.k}" ${n.s?`data-a="${n.s}"`:''}><span>${n.ic}</span><span>${esc(n.t)}<small>Day ${n.d}</small></span></div>`).join('')||'<p class="mut pad">No news yet.</p>'}</div>`;
  else if(tab==='mine'){ const M=C.mining, {hash,pw}=rigStats(), a=S.A.find(x=>x.s===S.mineSym), perDay=a?hash*a.y/S.diff:0;
    B.innerHTML=`<div class="cards"><div><small>Hash power</small><b>${Math.round(hash).toLocaleString()}</b></div><div><small>Power bill / day</small><b>${money(pw)}</b></div><div><small>Mining / day</small><b>${qty(perDay)} ${S.mineSym}</b><small>${money(perDay*(a?a.p:0))}</small></div><div><small>Mined so far</small><b>${money(S.mined)}</b></div></div>
      <p class="mut pad">Rigs mine coins every day, but you pay the power bill in cash. Mining gets a little harder every day, so keep upgrading! There's a small chance of a 🍀 lucky block (6× coins).</p>
      <div class="row pad">Mine: ${M.coins.map(k=>{ const c=S.A.find(x=>x.s===k); return c?`<button class="${S.mineSym===k?'on':''}" data-msym="${k}">${c.ic} ${c.n}</button>`:''; }).join('')}</div>
      <div class="rigs">${M.rigs.map(r=>`<div class="rig"><span class="e">${r.ic}</span><b>${r.n}</b><small>${r.hash.toLocaleString()} hash · ${money(r.pw)}/day power</small><small>You have <b>${S.rigs[r.k]||0}</b></small><div class="row"><button class="pri" data-rig="${r.k}">Buy ${money(r.cost)}</button>${S.rigs[r.k]?`<button data-rigsell="${r.k}">Sell</button>`:''}</div></div>`).join('')}</div>
      <h3 class="pad">Upgrades</h3><div class="rigs">${M.ups.map(u=>`<div class="rig"><span class="e">${u.ic}</span><b>${u.n}</b><small>${u.d}</small>${S.up[u.k]?'<b class="up">✅ Owned</b>':`<button class="pri" data-up="${u.k}">Buy ${money(u.cost)}</button>`}</div>`).join('')}</div>`; }
  else if(tab==='goals'){ const w2=worth(); B.innerHTML=`<div class="list">${GOALS.map(([v,n])=>`<div class="rowg ${S.goals[v]?'done':''}"><span>${S.goals[v]?'✅':'⬜'}</span><b>${n}</b><span class="mut">${S.goals[v]?'Done!':Math.min(99,w2/v*100).toFixed(0)+'%'}</span></div>`).join('')}</div><div class="row c pad"><button data-lb>🏆 Leaderboards</button></div>`; }
  if(sel) dlg(); }
function dlg(){ const a=S.A.find(x=>x.s===sel), D=$('#msDlg'); if(!a||!D){ sel=null; return; } const h=S.hold[a.s], c=chg(a);
  const keep=D.querySelector('#msAmt'), typed=keep?keep.value:ordAmt, focus=document.activeElement&&document.activeElement.id==='msAmt';
  D.classList.add('on'); D.innerHTML=`<div class="box"><div class="row" style="justify-content:space-between"><b style="font-size:20px">${a.ic} ${esc(a.n)} <small class="mut">${a.s}</small></b><button class="ghost" data-x>✕</button></div>
    <div class="row"><b style="font-size:26px">${money(a.p)}</b><span class="${c>=0?'up':'dn'}" style="font-weight:800">${pct(c)} today</span></div><p class="mut sm">${esc(a.what||'')}</p>
    <div class="row rng">${[['day','Today'],['week','Week'],['all','All']].map(([k,l])=>`<button class="${range===k?'on':''}" data-rng="${k}">${l}</button>`).join('')}</div><canvas id="msCh" class="ch1"></canvas>
    <div class="cards"><div><small>You own</small><b>${h?qty(h.q):0}</b></div><div><small>Worth</small><b>${money(h?h.q*a.p:0)}</b></div><div><small>You paid</small><b>${money(h?h.cost:0)}</b></div></div>
    <div class="row"><input id="msAmt" type="number" min="0" step="any" placeholder="$ amount" value="${esc(typed)}"><button data-pc="25">25%</button><button data-pc="50">50%</button><button data-pc="100">Max</button></div>
    <div class="row"><button class="buy" data-buy>Buy</button><button class="sell" data-sell>Sell</button>${h?'<button data-sellall>Sell all</button>':''}</div>
    <small class="mut">25% / 50% / Max fill in part of your cash. To sell, type a $ amount or press "Sell all". Fee: ${((C.fee||.001)*100).toFixed(1)}%</small></div>`;
  if(focus){ const i=D.querySelector('#msAmt'); i.focus(); i.setSelectionRange&&i.type!=='number'&&i.setSelectionRange(i.value.length,i.value.length); }
  const pts=range==='day'?a.h.slice(-TPD-1):range==='week'?a.h.slice(-TPD*7-1):a.h; chart($('#msCh'),pts,h?h.cost/h.q:null); }
function chart(cv,pts,avg,label){ if(!cv||!pts||pts.length<2) return; const r=devicePixelRatio||1, W=cv.clientWidth, H=cv.clientHeight; cv.width=W*r; cv.height=H*r; const g=cv.getContext('2d'); g.scale(r,r);
  let lo=Math.min(...pts), hi=Math.max(...pts); if(avg){ lo=Math.min(lo,avg); hi=Math.max(hi,avg); } const sp=hi-lo||hi*.01||1, X=i=>6+i*(W-12)/(pts.length-1), Y=v=>H-16-(v-lo)/sp*(H-32), up=pts[pts.length-1]>=pts[0], col=up?'#4ade80':'#f87171';
  const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,up?'#22c55e44':'#ef444444'); gr.addColorStop(1,'#0000'); g.beginPath(); pts.forEach((v,i)=>i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v))); g.lineTo(X(pts.length-1),H); g.lineTo(X(0),H); g.fillStyle=gr; g.fill();
  g.beginPath(); pts.forEach((v,i)=>i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v))); g.strokeStyle=col; g.lineWidth=2.2; g.lineJoin='round'; g.stroke();
  if(avg){ g.setLineDash([5,5]); g.strokeStyle='#fbbf24'; g.lineWidth=1.2; g.beginPath(); g.moveTo(6,Y(avg)); g.lineTo(W-6,Y(avg)); g.stroke(); g.setLineDash([]); g.fillStyle='#fbbf24'; g.font='700 11px system-ui'; g.fillText('you paid '+money(avg),8,Y(avg)-4); }
  g.fillStyle='#94a3b8'; g.font='700 11px system-ui'; g.fillText((label?label+' · ':'')+'high '+money(hi),8,12); g.fillText('low '+money(lo),8,H-3); }
function flash(t){ const f=document.createElement('div'); f.className='msFlash'; f.textContent=t; document.body.appendChild(f); setTimeout(()=>f.remove(),3200); }
function toast(t){ let b=$('#msToast'); if(!b){ b=document.createElement('div'); b.id='msToast'; document.body.appendChild(b); } b.textContent=t; b.style.display='block'; clearTimeout(toastT); toastT=setTimeout(()=>b.style.display='none',2400); }
/* ---------------- clicks ---------------- */
document.addEventListener('click',e=>{ const q=s=>e.target.closest(s); let b;
  if((b=q('[data-mode]'))){ newGame(b.dataset.mode); tab='market'; sel=null; speed=1; $('#ms').innerHTML=''; start(); return; }
  if(q('[data-resume]')){ S=LS.get(KEY); for(const a of C.assets) if(a.band&&!S.A.some(x=>x.s===a.s)){ const p=rnd(a.band[0]+2000,a.band[1]-2000); S.A.push({...a,p,pg:p,p0:p,open:p,trend:0,h:[p]}); } $('#ms').innerHTML=''; start(); return; }
  if(q('[data-again]')){ S=null; menu(); return; }
  if(q('[data-lb]')){ try{ RRL.show(); }catch(err){ toast('Leaderboards are loading, try again'); } return; }
  if(q('[data-menu]')){ save(); sel=null; menu(); return; }
  if((b=q('[data-spd]'))){ speed=+b.dataset.spd; draw(); return; }
  if((b=q('[data-tab]'))){ tab=b.dataset.tab; draw(); return; }
  if(q('#msDlg [data-x]')||e.target.id==='msDlg'){ sel=null; ordAmt=''; $('#msDlg').classList.remove('on'); return; }
  if((b=q('[data-rng]'))){ range=b.dataset.rng; dlg(); return; }
  if((b=q('[data-pc]'))){ const k=+b.dataset.pc/100, i=$('#msAmt'); i.value=(+(S.cash*k).toFixed(2)); i.dataset.max=b.dataset.pc==='100'?'1':''; ordAmt=i.value; return; }
  if(q('[data-buy]')){ const a=S.A.find(x=>x.s===sel), i=$('#msAmt'); const v=i.dataset.max?S.cash:+i.value; trade('buy',a,v); i.value=''; ordAmt=''; return; }
  if(q('[data-sell]')){ const a=S.A.find(x=>x.s===sel), i=$('#msAmt'); trade('sell',a,+i.value); i.value=''; ordAmt=''; return; }
  if(q('[data-sellall]')){ const a=S.A.find(x=>x.s===sel), h=S.hold[sel]; if(h) trade('sell',a,h.q*a.p*2); return; }
  if((b=q('[data-rig]'))){ buyRig(C.mining.rigs.find(r=>r.k===b.dataset.rig)); return; }
  if((b=q('[data-rigsell]'))){ sellRig(C.mining.rigs.find(r=>r.k===b.dataset.rigsell)); return; }
  if((b=q('[data-up]'))){ buyUp(C.mining.ups.find(u=>u.k===b.dataset.up)); return; }
  if((b=q('[data-msym]'))){ S.mineSym=b.dataset.msym; save(); draw(); return; }
  if((b=q('[data-a]'))&&S&&!S.done){ sel=b.dataset.a; ordAmt=''; dlg(); return; } });
document.addEventListener('pointerdown',()=>{ pressing=true; },true);
addEventListener('pointerup',()=>setTimeout(()=>{ pressing=false; if(pend) draw(); },0),true); addEventListener('pointercancel',()=>{ pressing=false; },true);
document.addEventListener('input',e=>{ if(e.target.id==='msAmt'){ ordAmt=e.target.value; e.target.dataset.max=''; } });
document.addEventListener('keydown',e=>{ if(e.target.tagName==='INPUT') return; if(e.code==='Space'&&S&&!S.done&&timer){ e.preventDefault(); speed=speed?0:1; draw(); } if(e.key==='Escape'&&sel){ sel=null; $('#msDlg').classList.remove('on'); } });
addEventListener('pagehide',save); document.addEventListener('visibilitychange',()=>{ if(document.hidden) save(); });
/* ---------------- look ---------------- */
const st=document.createElement('style'); st.textContent=`
:root{--bg:#0b1020;--p1:#121a33;--p2:#1a2446;--line:#26335f;--tx:#e8edff;--mut:#93a0c8;--ac:${C.accent||'#22c55e'}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font-family:system-ui,-apple-system,sans-serif}
button{font:700 14px system-ui;color:var(--tx);background:var(--p2);border:1px solid var(--line);border-radius:10px;padding:8px 12px;cursor:pointer}button.on{background:var(--ac);color:#06110a;border-color:var(--ac)}button.pri{background:var(--ac);color:#06110a;border:0}button.ghost{background:none;border:0;font-size:20px}
input{font:700 15px system-ui;background:#0b1430;color:var(--tx);border:1px solid var(--line);border-radius:10px;padding:9px 10px;flex:1;min-width:0}
#ms{max-width:1000px;margin:0 auto;padding:10px 12px 90px}.mut{color:var(--mut)}.sm{font-size:12px}.up{color:#4ade80}.dn{color:#f87171}.pad{padding:8px 4px}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}.row.c{justify-content:center}
.menu{text-align:center;padding:30px 6px}.menu .logo{font-size:72px}.menu h1{margin:4px 0 6px;font-size:34px}.wide{width:100%;max-width:460px;font-size:17px;padding:12px;margin:10px 0}
.modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:16px 0}.modes button{display:flex;flex-direction:column;gap:4px;padding:16px;text-align:left}.modes b{font-size:18px}.modes small{color:var(--mut);font-weight:600}
.how{text-align:left;max-width:640px;margin:10px auto;background:var(--p1);border:1px solid var(--line);border-radius:12px;padding:10px 14px;line-height:1.5}.how summary{cursor:pointer;font-weight:800}
.top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:var(--p1);border:1px solid var(--line);border-radius:14px;padding:8px 12px;position:sticky;top:6px;z-index:5}
.day b{font-size:16px}.bar{width:90px;height:5px;background:#26335f;border-radius:9px;margin-top:4px;overflow:hidden}.bar i{display:block;height:100%;background:var(--ac)}
.nw{display:flex;flex-direction:column}.nw small{color:var(--mut);font-size:11px;font-weight:700}.nw b{font-size:17px}.nw span{font-size:12px;font-weight:800}.spd{margin-left:auto;display:flex;gap:4px}.spd button{padding:6px 9px}
.tabs{display:flex;gap:6px;margin:10px 0;overflow-x:auto}.tabs button{flex:0 0 auto}
.list{background:var(--p1);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.rowa{display:grid;grid-template-columns:34px 1fr 80px 96px 64px;gap:10px;align-items:center;padding:10px 12px;border-top:1px solid var(--line);cursor:pointer}.rowa:first-child{border-top:0}.rowa:hover{background:var(--p2)}
.rowa .ic{font-size:24px}.rowa .nm small{display:block;color:var(--mut);font-size:12px}.rowa svg{width:80px;height:26px}.rowa .px{text-align:right;font-weight:800}.rowa .ch{text-align:right;font-weight:800;font-size:13px}
.rowg{display:grid;grid-template-columns:30px 1fr auto;gap:10px;padding:12px;border-top:1px solid var(--line)}.rowg.done b{color:#4ade80}
.nwi{display:grid;grid-template-columns:30px 1fr;gap:8px;padding:10px 12px;border-top:1px solid var(--line);cursor:pointer}.nwi small{display:block;color:var(--mut);font-size:11px}.nwi.big{background:#3b2a0a}.nwi.rumor{color:#c4b5fd}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:8px 0}.cards div{background:var(--p2);border:1px solid var(--line);border-radius:12px;padding:8px 10px}.cards small{display:block;color:var(--mut);font-size:11px;font-weight:700}.cards b{font-size:16px}
.ch1{width:100%;height:190px;display:block;background:#0b1430;border-radius:12px}.ch2{width:100%;height:150px;display:block;background:var(--p1);border:1px solid var(--line);border-radius:12px;margin-bottom:8px}
.dlg{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center;z-index:2147483100;padding:10px}.dlg.on{display:flex}.dlg .box{background:var(--p1);border:1px solid var(--line);border-radius:18px;padding:16px;width:min(520px,100%);max-height:94vh;overflow:auto}
.rng button{padding:5px 12px}.buy{background:#16a34a;border:0;color:#fff;flex:1;font-size:17px;padding:11px}.sell{background:#dc2626;border:0;color:#fff;flex:1;font-size:17px;padding:11px}
.rigs{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}.rig{background:var(--p1);border:1px solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:4px}.rig .e{font-size:34px}.rig small{color:var(--mut)}
.end{text-align:center;padding:40px 10px}.end .big{font-size:90px;font-weight:900;color:var(--ac)}.end .w{font-size:44px;font-weight:900}
.msFlash{pointer-events:none;position:fixed;left:50%;top:80px;transform:translateX(-50%);background:linear-gradient(90deg,#f59e0b,#ef4444);color:#fff;font:900 17px system-ui;padding:12px 18px;border-radius:14px;z-index:60;box-shadow:0 10px 30px #0008;max-width:92vw;text-align:center;animation:msIn .3s;z-index:2147483200}
@keyframes msIn{from{transform:translate(-50%,-20px);opacity:0}}
#msToast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0f172a;border:1px solid #334155;border-radius:12px;padding:10px 16px;font:700 14px system-ui;z-index:2147483300;display:none;max-width:92vw}
@media(max-width:620px){.rowa{grid-template-columns:30px 1fr 84px 56px}.rowa svg{display:none}.spd{margin-left:0}.top{gap:8px}.nw b{font-size:15px}}`;
document.head.appendChild(st);
const root=document.createElement('div'); root.id='ms'; document.body.prepend(root);
const lbWait=setInterval(()=>{ if(window.RRL){ clearInterval(lbWait); RRL.boards(C.id,MODES.map(m=>({id:m.k==='free'?'rich':m.k,name:m.k==='free'?'Richest in Endless':'Best '+m.n.toLowerCase()+' ('+m.days+' days)',mode:'max'}))); } },300);
menu();
if(/[?&]test\b/.test(location.search)) window.__MS={ get S(){ return S; }, tick, newGame, trade, worth, endDay, buyRig, mineDay };
})();
