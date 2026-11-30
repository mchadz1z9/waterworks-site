/* Coding rewards for Rival Code, Arduino Lab and Rival PC: badges, XP, a Coder Level and a daily coding streak.
   Each badge pays its coins once (through the site's normal coin system). Saved in this browser. */
(function(){
  if(window.RRXP) return;
  const KEY='rrCodeXP';
  const load=()=>{ try{ return JSON.parse(localStorage.getItem(KEY)||'null')||{}; }catch(e){ return {}; } };
  const st=Object.assign({b:{},langs:[],days:[],xp:0},load());
  const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(st)); }catch(e){} };
  /* id: [icon, name, how to get it, coins, xp] */
  const B={
    first_run:['🚀','First run','Run any code',25,20],
    lesson:['🪜','Student','Open a finished lesson game',30,25],
    buddy:['🤖','Teamwork','Ask Code Buddy for help',20,15],
    game_sent:['📨','Game maker','Send a game for approval',50,40],
    approved:['🏆','On the site','Get a game approved',0,100],
    g3d:['🧊','3D creator','Run a 3D game',50,40],
    lang3:['🌍','Explorer','Run code in 3 languages',40,40],
    lang6:['🗺️','Polyglot','Run code in 6 languages',80,80],
    lang12:['👑','Language master','Run code in all 12 languages',200,200],
    py_pkg:['📦','Package power','Use a Python package',40,30],
    chart:['📈','Chart maker','Draw a chart with matplotlib',40,30],
    chal1:['🧩','Puzzle solver','Solve a coding challenge',0,20],
    chal10:['🔟','Puzzle pro','Solve 10 challenges',100,100],
    chal25:['💎','Puzzle master','Solve 25 challenges',200,200],
    chalall:['🧠','Challenge champion','Solve every challenge',400,400],
    wired:['🔌','Wire wizard','Wire the whole FM radio in Arduino Lab',50,40],
    radio:['📻','Radio builder','Tune your virtual radio to a real station',75,60],
    app:['✨','App maker','Make an app with App Maker in Rival PC',60,50],
    publish:['🛍️','Publisher','Send an app to the App Store',60,50],
    share:['🔗','Sharer','Share your code with a link',25,20],
    streak3:['🔥','On fire','Code 3 days in a row',60,60],
    streak7:['☄️','Unstoppable','Code 7 days in a row',150,150],
  };
  const level=()=>Math.floor(Math.sqrt((st.xp||0)/60))+1, nextAt=l=>l*l*60;
  function toast(html){ if(!document.body) return; let box=document.getElementById('rrXpT'); if(!box){ box=document.createElement('div'); box.id='rrXpT'; box.style.cssText='position:fixed;right:14px;bottom:80px;z-index:2147483200;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none'; document.body.appendChild(box); }
    const d=document.createElement('div'); d.style.cssText='background:linear-gradient(135deg,#1e1b4b,#312e81);color:#fff;border:2px solid #fbbf24;border-radius:14px;padding:10px 14px;font:700 14px system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);max-width:300px;transition:opacity .4s,transform .4s;transform:translateY(10px);opacity:0'; d.innerHTML=html; box.appendChild(d);
    requestAnimationFrame(()=>{ d.style.opacity=1; d.style.transform='none'; }); setTimeout(()=>{ d.style.opacity=0; setTimeout(()=>d.remove(),450); },4200); }
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function addXp(n){ const before=level(); st.xp=(st.xp||0)+n; save(); const after=level(); if(after>before){ setTimeout(()=>toast(`⬆️ <b>Coder level ${after}!</b>`),900); } paint(); }
  function award(id){ const b=B[id]; if(!b||st.b[id]) return false; st.b[id]=Date.now(); save();
    if(b[3]) try{ window.RRCOIN&&RRCOIN.add(b[3],'Coding badge: '+b[1]); }catch(e){}
    addXp(b[4]); toast(`${b[0]} <b>New badge: ${esc(b[1])}</b>${b[3]?` · +🪙 ${b[3]}`:''}<br><span style="font-weight:600;opacity:.85;font-size:12px">${esc(b[2])}</span>`); return true; }
  /* called every time someone runs code: tracks languages, the daily streak and a small daily bonus */
  function ran(lang,code){ award('first_run'); const day=new Date().toISOString().slice(0,10);
    if(lang&&!st.langs.includes(lang)){ st.langs.push(lang); save(); addXp(10); }
    const n=st.langs.length; if(n>=3) award('lang3'); if(n>=6) award('lang6'); if(n>=12) award('lang12');
    if(!st.days.includes(day)){ st.days.push(day); st.days=st.days.slice(-60); save(); try{ window.RRCOIN&&RRCOIN.add(10,'Daily coding bonus'); }catch(e){} addXp(5); toast('🔥 <b>Daily coding bonus</b> · +🪙 10'); }
    let s=1; for(let i=st.days.length-1;i>0;i--){ const a=new Date(st.days[i]), b=new Date(st.days[i-1]); if((a-b)/864e5===1) s++; else break; } st.streak=s; save();
    if(s>=3) award('streak3'); if(s>=7) award('streak7');
    if(lang==='python'&&code){ if(/\bimport\s+(numpy|pandas|matplotlib|scipy|sympy|networkx|sklearn|PIL|bs4|yaml|regex|pygments)|from\s+(numpy|pandas|matplotlib|scipy|sympy|networkx|sklearn|PIL|bs4)\b/.test(code)) award('py_pkg'); if(/matplotlib|plt\./.test(code)&&/\.(show|plot|bar|scatter|pie|hist)\(/.test(code)) award('chart'); }
    paint(); }
  function chal(solved,total){ if(solved>=1) award('chal1'); if(solved>=10) award('chal10'); if(solved>=25) award('chal25'); if(total&&solved>=total) award('chalall'); addXp(20); }
  /* the little "Coder level" chip and the badge book */
  function paint(){ document.querySelectorAll('[data-rrxp]').forEach(el=>{ const l=level(), n=Object.keys(st.b).length; el.innerHTML=`🏅 Lv ${l} <small style="opacity:.75">· ${n}/${Object.keys(B).length}</small>`; }); }
  function book(){ let o=document.getElementById('rrXpBook'); if(o){ o.remove(); return; } const l=level(), cur=nextAt(l-1), nx=nextAt(l), pct=Math.min(100,((st.xp-cur)/(nx-cur))*100);
    o=document.createElement('div'); o.id='rrXpBook'; o.style.cssText='position:fixed;inset:0;z-index:2147483250;background:rgba(2,6,23,.75);display:grid;place-items:center;padding:14px;font-family:system-ui,sans-serif';
    o.innerHTML=`<div style="background:#0f172a;color:#f1f5f9;border:1px solid #334155;border-radius:20px;max-width:760px;width:100%;max-height:90vh;overflow:auto;padding:18px"><div style="display:flex;align-items:center;gap:10px"><div style="font:900 24px system-ui;flex:1">🏅 My coding</div><button data-x="1" style="border:0;background:#1e293b;color:#fff;border-radius:10px;padding:8px 12px;cursor:pointer;font-weight:800">✕</button></div>
      <div style="margin:10px 0 4px;font-weight:800">Coder level ${l} <span style="color:#94a3b8;font-weight:600">· ${st.xp} XP · next level at ${nx} XP · 🔥 ${st.streak||0}-day streak · ${st.langs.length}/12 languages</span></div>
      <div style="height:10px;background:#1e293b;border-radius:9px;overflow:hidden"><i style="display:block;height:100%;width:${pct.toFixed(1)}%;background:linear-gradient(90deg,#f59e0b,#ef4444)"></i></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin-top:14px">${Object.entries(B).map(([id,b])=>{ const has=!!st.b[id]; return `<div style="background:${has?'#1e1b4b':'#111827'};border:1px solid ${has?'#fbbf24':'#1f2937'};border-radius:14px;padding:10px;opacity:${has?1:.55}"><div style="font-size:28px;filter:${has?'none':'grayscale(1)'}">${b[0]}</div><b style="font-size:14px">${esc(b[1])}</b><div style="font-size:12px;color:#94a3b8;margin-top:2px">${esc(b[2])}</div><div style="font-size:12px;margin-top:4px;color:${has?'#86efac':'#fcd34d'}">${has?'✅ Got it':(b[3]?'🪙 '+b[3]+' · ':'')+'+'+b[4]+' XP'}</div></div>`; }).join('')}</div></div>`;
    o.onclick=e=>{ if(e.target===o||e.target.closest('[data-x]')) o.remove(); }; document.body.appendChild(o); }
  window.RRXP={award,ran,chal,book,paint,level,state:()=>st,badges:B};
  addEventListener('click',e=>{ if(e.target.closest('[data-rrxp]')) book(); });
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',paint); else paint();
})();
