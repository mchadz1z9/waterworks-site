/* Rival Avatars: one character for the whole site. Drawn as a small SVG from a short code, so it can travel with chat messages.
   Your avatar is saved on this device (rrAvatar) and gear comes from what you've equipped in the Arcade Shop. */
(function(){
  if(window.RRAV) return;
  const SKIN=['#fde2c8','#f8d0a8','#eab58a','#d69a6c','#b97c50','#8d5a36','#6b4226','#4a2c18'];
  const HAIRC=['#1c1917','#3f2a1d','#6b4423','#a16207','#facc15','#fde68a','#dc2626','#f472b6','#38bdf8','#a78bfa','#e5e7eb','#16a34a'];
  const COL=['#ef4444','#f97316','#facc15','#22c55e','#14b8a6','#0ea5e9','#3b82f6','#6366f1','#a855f7','#ec4899','#f8fafc','#111827','#64748b','#7c2d12'];
  const BG=['#1e293b','#0c4a6e','#14532d','#4c1d95','#831843','#78350f','#0f766e','#1e1b4b','#3f3f46','#7f1d1d'];
  const N={hs:10,ey:6,mo:6,tp:5};
  const DEF={sk:2,hs:1,hc:0,ey:0,mo:0,tp:0,tc:5,pc:11,sh:10,bg:0,num:7,rc:0,cx:0,g:{}};
  const SLOTS=['head','face','neck','back','badge'];
  const clampI=(v,n,d)=>{ v=parseInt(v,10); return v>=0&&v<n?v:d; };
  /* shop colours can be plain hex or bright "glow" numbers (0-2.4); turn both into hex */
  const hex=c=>{ if(typeof c==='string') return /^#[0-9a-f]{3,8}$/i.test(c)?c:'#facc15'; if(Array.isArray(c)) return '#'+c.slice(0,3).map(v=>Math.max(0,Math.min(255,Math.round(v/2.4*255))).toString(16).padStart(2,'0')).join(''); return '#facc15'; };
  function norm(a){ a=Object.assign({},DEF,a||{}); return {sk:clampI(a.sk,SKIN.length,2),hs:clampI(a.hs,N.hs,1),hc:clampI(a.hc,HAIRC.length,0),ey:clampI(a.ey,N.ey,0),mo:clampI(a.mo,N.mo,0),tp:clampI(a.tp,N.tp,0),tc:clampI(a.tc,COL.length,5),pc:clampI(a.pc,COL.length,11),sh:clampI(a.sh,COL.length,10),bg:clampI(a.bg,BG.length,0),num:clampI(a.num,100,7),rc:clampI(a.rc,REAL.P.length+2,0),cx:clampI(a.cx,44,0),g:Object.assign({},a.g||{})}; }
  function load(){ try{ return norm(JSON.parse(localStorage.getItem('rrAvatar')||'null')); }catch(e){ return norm(null); } }
  function save(a){ try{ localStorage.setItem('rrAvatar',JSON.stringify(norm(a))); localStorage.setItem('rrAvatarSet','1'); }catch(e){} try{ dispatchEvent(new CustomEvent('rr-avatar')); }catch(e){} }
  /* the current gear from the shop (only items you own and have equipped) */
  function gearNow(){ const g={}; try{ if(window.RRCOIN&&RRCOIN.eqKey) for(const s of SLOTS){ const k=RRCOIN.eqKey(s); if(k) g[s]=k; } }catch(e){} return g; }
  /* short code: a1.sk.hs.hc.ey.mo.tp.tc.pc.sh.bg.num[.rc[.cx]]~ (rc 13 = your own character: sk skin, hc hair colour, ey eye colour, cx = style + 11*freckles + 22*girl face)
      (rc = realistic character; older pages ignore it and draw the cartoon)
     headKey,faceKey,neckKey,backKey,badgeKey */
  function code(a){ a=norm(a||load()); const g=Object.keys(a.g||{}).length?a.g:gearNow(); return 'a1.'+[a.sk,a.hs,a.hc,a.ey,a.mo,a.tp,a.tc,a.pc,a.sh,a.bg,a.num].concat(a.rc?[a.rc]:[]).concat(a.rc===CUSTOM?[a.cx]:[]).join('.')+'~'+SLOTS.map(s=>(g[s]||'').replace(/[^a-z0-9_]/gi,'').slice(0,20)).join(','); }
  function decode(c){ const m=String(c||'').match(/^a1\.([0-9.]+)~([a-z0-9_,]*)$/i); if(!m) return null; const v=m[1].split('.'); const ks=m[2].split(',');
    const a=norm({sk:v[0],hs:v[1],hc:v[2],ey:v[3],mo:v[4],tp:v[5],tc:v[6],pc:v[7],sh:v[8],bg:v[9],num:v[10],rc:v[11],cx:v[12]}); a.g={}; SLOTS.forEach((s,i)=>{ if(ks[i]) a.g[s]=ks[i]; }); return a; }
  const itemVal=k=>{ try{ const it=window.RRCOIN&&RRCOIN.itemOf?RRCOIN.itemOf(k):null; return it?(it.val||it.ic):null; }catch(e){ return null; } };
  /* Realistic characters: original people drawn with shading. rc 0 = classic cartoon, 1..n = a character below. */
  function makeReal(COL,BG,itemVal,hex){
    const cl=v=>Math.max(0,Math.min(255,Math.round(v)));
    const rgb=c=>{ const n=parseInt(c.slice(1,7),16); return [n>>16&255,n>>8&255,n&255]; };
    const hx=a=>'#'+a.map(v=>cl(v).toString(16).padStart(2,'0')).join('');
    const mix=(a,b,t)=>{ const A=rgb(a),B=rgb(b); return hx(A.map((v,i)=>v+(B[i]-v)*t)); };
    const sh=(c,f)=>f<=1?hx(rgb(c).map(v=>v*f)):mix(c,'#ffffff',f-1);
    /* realistic fabric: pull the bright site colours a little toward grey */
    const fab=c=>{ const A=rgb(c), m=(A[0]+A[1]+A[2])/3; return m>235?'#eef0f2':m<30?'#1d1f24':mix(c,'#5b6270',.22); };
    /* the characters: original designs. g: b boy / g girl */
    const P=[
      {n:'Liam',age:12,g:'b',sk:'#eec4a6',hr:'#5a3a22',hs:'messy',ey:'#4f7fa8',tp:1,tc:12,pc:6,sh:10,bg:1},
      {n:'Jayden',age:13,g:'b',sk:'#7a4a2e',hr:'#17110e',hs:'fade',ey:'#2e1d14',tp:2,tc:0,pc:11,sh:10,bg:0,num:23},
      {n:'Mateo',age:12,g:'b',sk:'#c98d62',hr:'#1f1713',hs:'wavy',ey:'#4a2e1c',tp:0,tc:4,pc:12,sh:10,bg:6},
      {n:'Ethan',age:15,g:'b',sk:'#f1cdb4',hr:'#c9a25e',hs:'swept',ey:'#5d7a4a',fr:1,tp:4,tc:11,pc:6,sh:10,bg:8},
      {n:'Kenji',age:13,g:'b',sk:'#ebc6a0',hr:'#141010',hs:'fringe',ey:'#2a1a12',tp:1,tc:5,pc:11,sh:11,bg:7},
      {n:'Arjun',age:14,g:'b',sk:'#a9734d',hr:'#171210',hs:'part',ey:'#3a2418',tp:0,tc:10,pc:6,sh:11,bg:2},
      {n:'Leo',age:11,g:'b',sk:'#f4d6c2',hr:'#a5482a',hs:'messy',ey:'#4f7fa8',fr:1,tp:2,tc:3,pc:11,sh:10,bg:3,num:9},
      {n:'Ava',age:12,g:'g',sk:'#efc8ab',hr:'#6b4528',hs:'pony',ey:'#7a5a2e',tp:1,tc:9,pc:6,sh:10,bg:4},
      {n:'Zoe',age:12,g:'g',sk:'#6b3f26',hr:'#120d0b',hs:'puffs',ey:'#2a1a12',tp:0,tc:2,pc:11,sh:10,bg:6},
      {n:'Mia',age:13,g:'g',sk:'#ecc8a4',hr:'#151111',hs:'bob',ey:'#2a1a12',tp:4,tc:8,pc:11,sh:10,bg:7},
      {n:'Sofia',age:14,g:'g',sk:'#c88e63',hr:'#2b1a12',hs:'wavylong',ey:'#4a2e1c',tp:0,tc:1,pc:6,sh:10,bg:5},
      {n:'Grace',age:13,g:'g',sk:'#f2d3bd',hr:'#d4b273',hs:'long',ey:'#4f7fa8',fr:1,tp:4,tc:6,pc:11,sh:10,bg:1}
    ];
    /* hair: [behind the head, in front of the face] */
    function hair(p,id){ const S=p.hs, f=`url(#${id}h)`, s=sh(p.hr,1.35), st=(d,w)=>`<path d="${d}" fill="none" stroke="${s}" stroke-width="${w||.22}" stroke-linecap="round" opacity=".55"/>`;
      const dk=sh(p.hr,.6);
      switch(S){
        case 'messy': return ['',
          `<path d="M41.7 18 C40.6 11 43.6 5.2 50 5 C56.6 4.9 60 9.8 58.5 17.6 C58 15 57.4 13.6 56.5 12.9 C56 14.3 54.7 14.6 53.7 13.4 C52.7 15 50.8 15.1 49.8 13.8 C48.6 15.3 46.7 15.2 45.8 13.6 C44.9 14.3 43.9 14.8 43.2 14 C42.6 15.3 42.2 16.6 41.7 18 Z" fill="${f}"/>`+
          st('M44.5 13.2 Q46 9 49.5 7.6')+st('M49.4 13.4 Q51 9.4 54.2 8')+st('M53.6 13 Q55.4 10.6 57.6 10.4')+st('M47.2 7 Q50 6 53.4 6.6',.18)];
        case 'fade': { const cap='M42.2 17.2 C41.6 10.4 44.8 6 50 6 C55.2 6 58.4 10.4 57.8 17.2 C57.3 15.2 56.8 13.6 55.6 13 Q50 11.9 44.4 13 C43.2 13.6 42.7 15.2 42.2 17.2 Z'; let d='';
          for(let y=6.6;y<13.4;y+=.75) for(let x=43;x<57.2;x+=.8){ const j=((x*31+y*17)|0)%3; d+=`<circle cx="${(x+(j-1)*.15).toFixed(2)}" cy="${(y+(j%2)*.3).toFixed(2)}" r=".36" fill="${j?s:dk}" opacity="${j?.28:.4}"/>`; }
          return ['',`<path d="${cap}" fill="${f}"/><clipPath id="${id}c"><path d="${cap}"/></clipPath><g clip-path="url(#${id}c)">${d}</g><path d="M42.3 17 C42.4 15 42.8 13.8 44 13.1 L44.2 14 C43.3 14.8 42.9 15.8 42.6 17.4 Z M57.7 17 C57.6 15 57.2 13.8 56 13.1 L55.8 14 C56.7 14.8 57.1 15.8 57.4 17.4 Z" fill="${p.hr}" opacity=".5"/>`]; }
        case 'wavy': return ['',
          `<path d="M41.6 18 C40.4 10 44 4.6 50.2 4.6 C56.6 4.6 60.2 9.6 58.4 17.8 C58 15.6 57.6 14.4 56.8 13.6 C56.6 14.6 55.4 15 54.6 14 C53.8 15 52.2 15 51.6 13.8 C50.6 14.8 49 14.6 48.4 13.6 C47.4 14.6 45.8 14.4 45.2 13.4 C44.2 14 43.4 14.8 42.8 15.2 C42.3 16 41.9 17 41.6 18 Z" fill="${f}"/>`+
          st('M44 12.6 Q44.6 9.6 47.4 8.4 Q50 7.6 51.6 9')+st('M50.4 13 Q51.4 9.6 54.4 9.2 Q56.6 9.4 57.4 11.6')+st('M45.6 7.2 Q49 5.4 53.6 6.4',.2)];
        case 'swept': return ['',
          `<path d="M41.8 17.8 C40.6 10 44.4 4.6 50.6 4.6 C57.2 4.6 60.4 9.4 58.7 17 C58.2 14.2 57.4 12.6 56.2 12 C53.8 12.4 50.2 13.6 47.2 15.6 C46 16.4 45.2 16.6 44.6 16.2 C44.2 14.6 43.9 14 43.4 14.6 C42.6 15.4 42.1 16.6 41.8 17.8 Z" fill="${f}"/>`+
          st('M44.6 15.6 Q48 10.2 56.6 9.6',.25)+st('M46.4 14.2 Q50.6 9 57.8 10.6')+st('M44.2 11 Q47.6 6.4 54.8 6.6')];
        case 'fringe': return ['',
          `<path d="M41.6 18.2 C40.6 10 44.2 5 50 5 C55.8 5 59.4 10 58.4 18.2 L57.7 16.2 L56.7 16.8 L55.5 16 L54.1 16.7 L52.7 15.9 L51.3 16.6 L49.9 15.8 L48.4 16.6 L47 15.9 L45.6 16.6 L44.3 16 L43.1 16.8 L42.3 16.2 Z" fill="${f}"/>`+
          st('M44.4 16 L45.6 9')+st('M47.2 15.8 L48.2 7.6')+st('M50.4 15.8 L50.6 7')+st('M53.4 15.8 L52.8 7.4')+st('M56.2 15.8 L55 8.6')];
        case 'part': return ['',
          `<path d="M41.8 17.2 C41 10.4 44.4 5.6 50 5.4 C56 5.3 59.4 10 58.4 16.8 C57.9 14.2 57.1 12.8 55.6 12.3 C52 11.6 48.2 11.8 45.4 12.4 L45.6 11.2 C44.4 12.2 43.6 13.4 43.1 14.6 C42.6 15.4 42.2 16.2 41.8 17.2 Z" fill="${f}"/>`+
          `<path d="M45.6 11.2 Q46 8.4 47.2 6.4" fill="none" stroke="${dk}" stroke-width=".35" stroke-linecap="round"/>`+
          st('M46.4 11.6 Q50 7.2 56.8 9.4')+st('M47 12 Q52 9.6 57.8 12.6')+st('M44.4 11.8 Q43.6 9.6 45.4 7.4')];
        case 'pony': return [
          `<path d="M55.8 9.6 C60.6 10.4 62.4 16 61.2 22 C60.4 26.6 60.8 31 62.6 35 C59.8 34 58.2 30.2 58.4 25.6 C58.6 20.8 58.2 15.6 55.2 12.6 Z" fill="${f}"/>`+st('M58.6 14 Q60.4 20 59.6 28',.25),
          `<path d="M42 18.4 C41.4 10.6 44.8 5.8 50 5.8 C55.2 5.8 58.6 10.6 58 18.4 C57.6 14.4 56.4 11.8 53.8 11 Q50.8 10.2 50 11.4 Q49.2 10.2 46.2 11 C43.6 11.8 42.4 14.4 42 18.4 Z" fill="${f}"/>`+
          st('M49.6 11.2 Q46.6 9.8 43.8 12.4')+st('M50.4 11.2 Q53.4 9.8 56.2 12.4')+st('M49 9.2 Q52 7 55.4 8.6')+`<rect x="56.4" y="9.6" width="1.6" height="1.6" rx=".5" transform="rotate(30 57.2 10.4)" fill="#e11d48"/>`];
        case 'puffs': { const puff=(cx,cy)=>{ let o=''; for(let i=0;i<10;i++){ const a=i/10*2*Math.PI; o+=`<circle cx="${(cx+Math.cos(a)*3.4).toFixed(2)}" cy="${(cy+Math.sin(a)*3.4).toFixed(2)}" r="1.8" fill="${f}"/>`; } return o+`<circle cx="${cx}" cy="${cy}" r="3.8" fill="${f}"/>`+`<circle cx="${cx-1.2}" cy="${cy-1.4}" r="1.4" fill="${s}" opacity=".25"/>`; };
          return [puff(43.2,6.6)+puff(56.8,6.6),
          `<path d="M42.2 17.6 C41.6 10.8 44.8 6.6 50 6.6 C55.2 6.6 58.4 10.8 57.8 17.6 C57.4 14.6 56.4 12.6 54.4 12 Q50 11.2 45.6 12 C43.6 12.6 42.6 14.6 42.2 17.6 Z" fill="${f}"/>`+st('M50 7 L50 11.4',.28)+`<rect x="44.2" y="8.6" width="2.2" height="1.2" rx=".5" fill="#f59e0b" transform="rotate(-35 45.3 9.2)"/><rect x="53.6" y="8.6" width="2.2" height="1.2" rx=".5" fill="#f59e0b" transform="rotate(35 54.7 9.2)"/>`]; }
        case 'bob': return [
          `<path d="M40.6 16 C40 8.6 44 4.8 50 4.8 C56 4.8 60 8.6 59.4 16 C59.6 21 60 26 60.8 29 C58 30 55.8 29.6 55 28.6 L45 28.6 C44.2 29.6 42 30 39.2 29 C40 26 40.4 21 40.6 16 Z" fill="${f}"/>`,
          `<path d="M41.4 19 C40.8 10.4 44.4 5.4 50 5.4 C55.6 5.4 59.2 10.4 58.6 19 L57.8 15.6 L56 16.2 L54.4 15.6 L52.6 16.2 L50.8 15.6 L49 16.2 L47.2 15.6 L45.4 16.2 L43.8 15.6 L42.2 16.4 Z" fill="${f}"/>`+
          st('M41.8 20 Q41.6 25 40.8 28.4',.25)+st('M58.2 20 Q58.4 25 59.2 28.4',.25)+st('M46 15.8 L47 8')+st('M50 15.8 L50.2 7')+st('M54 15.8 L53.2 8')];
        case 'wavylong': case 'long': { const wv=S==='wavylong';
          const back=wv?`<path d="M41 14 C39.6 8 44 4.6 50 4.6 C56 4.6 60.4 8 59 14 C60 19 59 23 61 27 C63 31 61.6 35 63.6 39 C60 41.4 56 40.6 55.2 37 L44.8 37 C44 40.6 40 41.4 36.4 39 C38.4 35 37 31 39 27 C41 23 40 19 41 14 Z" fill="${f}"/>`
            :`<path d="M41 14 C39.8 8 44 4.6 50 4.6 C56 4.6 60.2 8 59 14 L60.6 39.4 C57 40.8 55.6 40 55 37.6 L45 37.6 C44.4 40 43 40.8 39.4 39.4 Z" fill="${f}"/>`;
          const front=`<path d="M41.4 22 C40.2 11 44.2 5.2 50 5.2 C55.8 5.2 59.8 11 58.6 22 C58.2 16.6 56.6 12.2 53 11 Q50.6 10.4 50.2 11.8 Q49.6 10.6 46.6 11.6 C43.6 12.8 42 16.6 41.4 22 Z" fill="${f}"/>`;
          return [back+st(wv?'M40.6 18 Q39.8 26 38.6 34':'M41 18 L40.4 36',.3)+st(wv?'M59.4 18 Q60.2 26 61.4 34':'M59 18 L59.6 36',.3),
            front+st('M49.6 11.6 Q45.4 11.8 42.8 17.6')+st('M50.6 11.6 Q54.8 11.8 57.2 17.6')+st('M48.6 8.6 Q52 6.2 55.6 8.4',.2)]; }
      }
      return ['',''];
    }
    /* Make your own: built from the same parts as the characters above */
    const STYLES=['messy','fade','wavy','swept','fringe','part','pony','puffs','bob','wavylong','long'];
    const RSKIN=['#f4d6c2','#f1cdb4','#eec4a6','#ecc8a4','#c98d62','#a9734d','#7a4a2e','#5a3420'];
    const REYE=['#4f7fa8','#5d7a4a','#7a5a2e','#4a2e1c','#2a1a12','#6b7b8c'];
    const person=a=>({n:'You',g:Math.floor(a.cx/22)?'g':'b',sk:RSKIN[a.sk]||RSKIN[2],hr:HAIRC[a.hc]||HAIRC[0],hs:STYLES[a.cx%11],ey:REYE[a.ey]||REYE[3],fr:Math.floor(a.cx/11)%2});
    function svg(a,full,id){ const p=a.rc===P.length+1?person(a):P[a.rc-1]; if(!p) return ''; const k=p.sk, hc=p.hr, tc=fab(COL[a.tc]), pc=fab(COL[a.pc]), shc=fab(COL[a.sh]), bg=BG[a.bg];
      const kD=sh(k,.8), kDD=sh(k,.66), kL=sh(k,1.1), lip=mix(k,rgb(k)[0]>170?'#b4584c':'#4a2220',.38), lipD=sh(lip,.82);
      const boy=p.g==='b', jaw=boy?'C56.6 27.4 54.4 30.4 50 30.9 C45.6 30.4 43.4 27.4 42.6 22.4':'C56.3 27.8 53.8 30.8 50 31 C46.2 30.8 43.7 27.8 42.7 22.4';
      const o=[], G=a.g||{}, back=G.back?itemVal(G.back):null, neck=G.neck?itemVal(G.neck):null, face=G.face?itemVal(G.face):null, head=G.head?itemVal(G.head):null, badge=G.badge?itemVal(G.badge):null;
      const vb=full?'0 0 100 130':'31 3 38 38';
      o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="100%" height="100%" class="rrav" aria-hidden="true"><defs>`+
        `<radialGradient id="${id}b" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="${sh(bg,1.35)}"/><stop offset="1" stop-color="${sh(bg,.7)}"/></radialGradient>`+
        `<radialGradient id="${id}s" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${kL}"/><stop offset=".55" stop-color="${k}"/><stop offset="1" stop-color="${kD}"/></radialGradient>`+
        `<linearGradient id="${id}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${kDD}"/><stop offset=".45" stop-color="${kD}"/><stop offset="1" stop-color="${k}"/></linearGradient>`+
        `<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${kD}"/><stop offset=".5" stop-color="${k}"/><stop offset="1" stop-color="${kD}"/></linearGradient>`+
        `<linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sh(hc,1.18)}"/><stop offset=".6" stop-color="${hc}"/><stop offset="1" stop-color="${sh(hc,.72)}"/></linearGradient>`+
        `<linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${sh(tc,.72)}"/><stop offset=".45" stop-color="${sh(tc,1.06)}"/><stop offset="1" stop-color="${sh(tc,.78)}"/></linearGradient>`+
        `<linearGradient id="${id}p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${sh(pc,.72)}"/><stop offset=".5" stop-color="${sh(pc,1.08)}"/><stop offset="1" stop-color="${sh(pc,.74)}"/></linearGradient>`+
        `<radialGradient id="${id}i" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${sh(p.ey,1.4)}"/><stop offset="1" stop-color="${sh(p.ey,.7)}"/></radialGradient>`+
        `<clipPath id="${id}L"><path d="M44.7 19.7 Q46.4 18.3 48.1 19.6 Q46.4 20.8 44.7 19.7 Z"/></clipPath><clipPath id="${id}R"><path d="M55.3 19.7 Q53.6 18.3 51.9 19.6 Q53.6 20.8 55.3 19.7 Z"/></clipPath>`+
        `</defs>`);
      o.push(`<rect x="-10" y="-10" width="130" height="160" fill="url(#${id}b)"/>`);
      if(full) o.push(`<ellipse cx="50" cy="123.4" rx="19" ry="2.4" fill="#000" opacity=".28"/>`);
      if(back&&typeof back==='object') o.push(`<path d="M37 37 Q50 33 63 37 L${full?72:70} ${full?104:44} Q50 ${full?109:46} ${full?28:30} ${full?104:44} Z" fill="${hex(back.c)}"/><path d="M37 37 Q50 33 63 37 L64 40 Q50 36.6 36 40 Z" fill="${hex(back.c2||back.c)}"/>`);
      const H=hair(p,id); o.push(H[0]);
      /* legs + shoes */
      if(full){ o.push(`<path d="M35.4 69 L64.6 69 L64.4 76 L62.8 116.8 L52.4 116.8 L50.7 80.4 L49.3 80.4 L47.6 116.8 L37.2 116.8 L35.6 76 Z" fill="url(#${id}p)"/>`+
          `<path d="M50 72 L50 80.4 M42.4 95 Q44 96.4 45.8 95.2 M54.2 95.2 Q56 96.4 57.6 95 M38 74 Q41.4 74.6 43.4 71.6 M62 74 Q58.6 74.6 56.6 71.6" fill="none" stroke="${sh(pc,.6)}" stroke-width=".35" opacity=".7"/>`+
          `<rect x="35.4" y="68.6" width="29.2" height="2.2" fill="${sh(pc,.62)}"/>`);
        for(const L of [[37,48],[52,63]]){ const x0=L[0], x1=L[1];
          o.push(`<path d="M${x0-.4} 116 L${x1+.2} 116 C${x1+1.4} 117.4 ${x1+2.4} 119.4 ${x1+2.2} 121.4 L${x0-1.4} 121.4 C${x0-1.8} 119.4 ${x0-1.2} 117.2 ${x0-.4} 116 Z" fill="${shc}"/>`+
            `<rect x="${x0-1.6}" y="121" width="${x1-x0+4}" height="1.8" rx=".8" fill="#f1f1ee"/><path d="M${x0+2} 117.4 L${x1-2} 117.4 M${x0+2.4} 118.6 L${x1-2.6} 118.6" stroke="${sh(shc,.6)}" stroke-width=".3"/>`); } }
      /* arms (skin) */
      const armL='M36 38.4 C33 41.4 32 46 31.6 51 C31.2 57 31.2 64 31.6 71.4 L35.4 71.4 C35.6 64 35.8 58 36.4 53 C36.8 48 37.6 44 39 41 Z', armR='M64 38.4 C67 41.4 68 46 68.4 51 C68.8 57 68.8 64 68.4 71.4 L64.6 71.4 C64.4 64 64.2 58 63.6 53 C63.2 48 62.4 44 61 41 Z';
      const tp=a.tp, longS=tp===1||tp===4, sleeveT=`url(#${id}t)`;
      o.push(`<path d="${armL}" fill="url(#${id}a)"/><path d="${armR}" fill="url(#${id}a)"/>`);
      if(full) o.push(`<path d="M31.4 71 C30.8 73 31 75.4 32 76.8 C33 77.8 34.6 77.6 35.2 76.4 C35.8 75 35.8 72.8 35.6 71 Z M30.8 72.6 C30 73.6 30 75 30.8 75.4" fill="${k}" stroke="${kD}" stroke-width=".25"/><path d="M68.6 71 C69.2 73 69 75.4 68 76.8 C67 77.8 65.4 77.6 64.8 76.4 C64.2 75 64.2 72.8 64.4 71 Z M69.2 72.6 C70 73.6 70 75 69.2 75.4" fill="${k}" stroke="${kD}" stroke-width=".25"/>`);
      if(longS) o.push(`<path d="M36 38.4 C33 41.4 32 46 31.6 51 C31.2 57 31.2 64 31.4 70 L35.8 70 C35.8 64 36 58 36.6 53 C37 48 37.8 44 39.2 41 Z" fill="${sleeveT}"/><path d="M64 38.4 C67 41.4 68 46 68.4 51 C68.8 57 68.8 64 68.6 70 L64.2 70 C64.2 64 64 58 63.4 53 C63 48 62.2 44 60.8 41 Z" fill="${sleeveT}"/><rect x="31.2" y="68.6" width="4.8" height="2" rx=".8" fill="${sh(tc,.7)}"/><rect x="64" y="68.6" width="4.8" height="2" rx=".8" fill="${sh(tc,.7)}"/>`);
      else if(tp!==3) o.push(`<path d="M36 38.4 C33.2 41 32.2 44.6 31.6 49.4 L36.8 50.6 C37 46.6 37.8 43.6 39 41 Z" fill="${sleeveT}"/><path d="M64 38.4 C66.8 41 67.8 44.6 68.4 49.4 L63.2 50.6 C63 46.6 62.2 43.6 61 41 Z" fill="${sleeveT}"/>`+(tp===2?`<path d="M31.8 48.2 L36.9 49.3 M68.2 48.2 L63.1 49.3" stroke="#fff" stroke-width=".7" opacity=".85"/>`:''));
      /* neck */
      o.push(`<path d="M46.4 27 L53.6 27 L54 36 Q50 37.6 46 36 Z" fill="url(#${id}n)"/>`);
      /* torso */
      const torso='M38 37.2 C41.6 35.6 44.4 35 46.4 34.6 Q50 36.2 53.6 34.6 C55.6 35 58.4 35.6 62 37.2 C63.8 38 64.6 40 64.6 43 L64.6 70 C58 71.2 42 71.2 35.4 70 L35.4 43 C35.4 40 36.2 38 38 37.2 Z';
      if(tp===3){ o.push(`<path d="M41.8 36 L45.2 35 Q50 41 54.8 35 L58.2 36 L60.4 44 C62.2 47 63.6 49 64 52 L64.4 70 C58 71.2 42 71.2 35.6 70 L36 52 C36.4 49 37.8 47 39.6 44 Z" fill="url(#${id}t)"/>`); }
      else o.push(`<path d="${torso}" fill="url(#${id}t)"/>`);
      const fold=sh(tc,.68);
      o.push(`<path d="M41 56 Q44 57 46 55.4 M54.6 60 Q57 61 59.4 59.6 M40 66 Q43 66.6 44.6 65" fill="none" stroke="${fold}" stroke-width=".35" opacity=".7"/>`);
      if(tp===0) o.push(`<path d="M45.6 34.8 Q50 38.6 54.4 34.8" fill="none" stroke="${sh(tc,.7)}" stroke-width="1"/>`);
      if(tp===1) o.push(`<path d="M41 36.4 C43 33.4 46 33 50 33.4 C54 33 57 33.4 59 36.4 C56 38.6 53.6 39 50 39 C46.4 39 44 38.6 41 36.4 Z" fill="${sh(tc,.8)}"/><path d="M44.6 35.6 Q50 39.8 55.4 35.6" fill="none" stroke="${sh(tc,.55)}" stroke-width=".6"/><path d="M48 38.4 L47.6 46.4 M52 38.4 L52.4 46.4" stroke="#eceff3" stroke-width=".45" stroke-linecap="round"/><path d="M41.6 57 L58.4 57 L60 67 L40 67 Z" fill="${sh(tc,.92)}" stroke="${sh(tc,.62)}" stroke-width=".35"/>`);
      if(tp===2){ o.push(`<path d="M45.2 34.8 L50 40.6 L54.8 34.8" fill="none" stroke="#fff" stroke-width=".9"/><path d="M35.6 44 L35.6 70 M64.4 44 L64.4 70" stroke="#fff" stroke-width="1.3" opacity=".85"/>`+
        `<text x="50" y="58" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="11" text-anchor="middle" fill="#fff" stroke="${sh(tc,.55)}" stroke-width=".5">${a.num}</text>`); }
      if(tp===4) o.push(`<path d="M46 35 L50 41 L54 35 Z" fill="#e8eaee"/><path d="M50 41 L50 70" stroke="#b9bec7" stroke-width=".5"/><path d="M44.6 34.8 L47.4 40 L43.4 37.2 Z M55.4 34.8 L52.6 40 L56.6 37.2 Z" fill="${sh(tc,.62)}"/><path d="M41 60 L44.6 60 M55.4 60 L59 60" stroke="${sh(tc,.5)}" stroke-width=".5"/>`);
      if(neck&&typeof neck==='object') o.push(`<path d="M46.2 35.4 Q50 41.6 53.8 35.4" fill="none" stroke="${hex(neck.c)}" stroke-width=".8"/><circle cx="50" cy="40" r="1.3" fill="${hex(neck.c2||neck.c)}"/>`);
      if(badge&&typeof badge==='string') o.push(`<text x="58" y="47.6" font-size="4.4" text-anchor="middle">${badge.replace(/[<>&]/g,'')}</text>`);
      /* ears + head */
      o.push(`<path d="M42.7 18.2 C40.6 17.2 40.2 20.8 41 22.6 C41.4 23.6 42.2 24 42.9 23.6 Z" fill="${k}"/><path d="M42.3 19.4 C41.4 19.6 41.4 21.4 42 22.2" fill="none" stroke="${kDD}" stroke-width=".3"/>`+
        `<path d="M57.3 18.2 C59.4 17.2 59.8 20.8 59 22.6 C58.6 23.6 57.8 24 57.1 23.6 Z" fill="${k}"/><path d="M57.7 19.4 C58.6 19.6 58.6 21.4 58 22.2" fill="none" stroke="${kDD}" stroke-width=".3"/>`);
      o.push(`<path d="M42.5 17 C42.5 11 45.6 8.2 50 8.2 C54.4 8.2 57.5 11 57.5 17 L57.4 22.4 ${jaw} Z" fill="url(#${id}s)"/>`);
      /* soft shadows: cheek sides, under nose, under lip */
      o.push(`<path d="M42.7 22 C43.4 27 45.8 30 50 30.9 C46.6 29.4 44.6 26.4 44.2 22 Z" fill="${kD}" opacity=".35"/><path d="M57.3 22 C56.6 27 54.2 30 50 30.9 C53.4 29.4 55.4 26.4 55.8 22 Z" fill="${kD}" opacity=".35"/>`+
        `<ellipse cx="45" cy="23.6" rx="1.8" ry="1.1" fill="#e0606a" opacity="${rgb(k)[0]>170?.13:.08}"/><ellipse cx="55" cy="23.6" rx="1.8" ry="1.1" fill="#e0606a" opacity="${rgb(k)[0]>170?.13:.08}"/>`+
        `<ellipse cx="50" cy="29" rx="1.6" ry=".6" fill="${kD}" opacity=".4"/>`);
      /* eyes */
      const eye=(cx,s,cid)=>{ const x=v=>(cx+(v-46.4)*s).toFixed(2);
        return `<path d="M${x(44.7)} 19.7 Q${x(46.4)} 18.3 ${x(48.1)} 19.6 Q${x(46.4)} 20.8 ${x(44.7)} 19.7 Z" fill="#f3efea"/>`+
          `<g clip-path="url(#${id}${cid})"><circle cx="${x(46.45)}" cy="19.55" r=".82" fill="url(#${id}i)"/><circle cx="${x(46.45)}" cy="19.55" r=".38" fill="#0b0705"/><circle cx="${x(46.75)}" cy="19.25" r=".2" fill="#fff"/><path d="M${x(44.7)} 19.3 Q${x(46.4)} 18.1 ${x(48.1)} 19.2 L${x(48.1)} 19.6 Q${x(46.4)} 18.6 ${x(44.7)} 19.7 Z" fill="${kDD}" opacity=".35"/></g>`+
          `<path d="M${x(44.5)} 19.8 Q${x(46.4)} 18.15 ${x(48.25)} 19.5" fill="none" stroke="#24160f" stroke-width="${boy?.4:.55}" stroke-linecap="round"/>`+
          `<path d="M${x(45)} 20.2 Q${x(46.4)} 20.85 ${x(47.8)} 20.1" fill="none" stroke="${kDD}" stroke-width=".2" opacity=".7"/>`+
          `<path d="M${x(44.9)} 18.75 Q${x(46.4)} 17.65 ${x(47.95)} 18.55" fill="none" stroke="${kDD}" stroke-width=".22" opacity=".55"/>`; };
      o.push(eye(46.4,1,'L')+eye(53.6,-1,'R'));
      const bc=sh(hc,rgb(hc)[0]>150?.62:.85), bw=boy?1:.75;
      o.push(`<path d="M44.2 17.7 Q46.2 ${16.4-.2*bw} 48.3 17.1 L48.2 ${17.1+.5*bw} Q46.2 ${16.9} 44.3 18.2 Z" fill="${bc}"/><path d="M55.8 17.7 Q53.8 ${16.4-.2*bw} 51.7 17.1 L51.8 ${17.1+.5*bw} Q53.8 16.9 55.7 18.2 Z" fill="${bc}"/>`);
      /* nose */
      o.push(`<path d="M49 20 Q48.7 22.4 48.3 23.6" fill="none" stroke="${kDD}" stroke-width=".3" opacity=".45"/><path d="M48.2 23.3 Q47.9 24.5 49.2 24.7" fill="none" stroke="${kDD}" stroke-width=".32" opacity=".7"/><path d="M51.8 23.3 Q52.1 24.5 50.8 24.7" fill="none" stroke="${kDD}" stroke-width=".32" opacity=".7"/>`+
        `<ellipse cx="49.1" cy="24.3" rx=".45" ry=".22" fill="${kDD}" opacity=".8"/><ellipse cx="50.9" cy="24.3" rx=".45" ry=".22" fill="${kDD}" opacity=".8"/><ellipse cx="50" cy="23.3" rx=".75" ry=".55" fill="${kL}" opacity=".6"/><path d="M50.3 19.8 L50.2 22.6" stroke="${kL}" stroke-width=".4" opacity=".4"/>`);
      /* mouth: a small natural smile */
      o.push(`<path d="M47.6 26.5 Q48.8 25.9 50 26.25 Q51.2 25.9 52.4 26.5 Q50 26.95 47.6 26.5 Z" fill="${lipD}"/><path d="M47.8 26.6 Q50 27 52.2 26.6 Q51.4 28 50 28 Q48.6 28 47.8 26.6 Z" fill="${lip}"/><path d="M47.5 26.45 Q50 27.1 52.5 26.45" fill="none" stroke="${sh(lip,.55)}" stroke-width=".28" stroke-linecap="round"/><ellipse cx="50" cy="27.3" rx=".9" ry=".25" fill="#fff" opacity=".18"/>`);
      if(p.fr){ let d=''; for(let i=0;i<12;i++){ const s=i%2?1:-1, x=50+s*(1.6+((i*37)%30)/10), y=21.4+((i*53)%25)/10; d+=`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r=".16" fill="${sh(k,.68)}" opacity=".7"/>`; } o.push(d); }
      o.push(H[1]);
      if(face) o.push(`<g fill="${hex(face.c||'#0a0a0a')}"><rect x="44" y="18.2" width="4.8" height="2.9" rx="1.1"/><rect x="51.2" y="18.2" width="4.8" height="2.9" rx="1.1"/><rect x="48.6" y="18.7" width="2.8" height=".5"/></g><rect x="44.6" y="18.6" width="1.6" height=".6" fill="#fff" opacity=".35"/>`);
      if(head&&typeof head==='object'){ const c=hex(head.c), c2=hex(head.c2||head.c);
        if(head.t==='cap') o.push(`<path d="M41.4 14.6 C41.2 7.6 45 4.2 50 4.2 C55 4.2 58.8 7.6 58.6 14.6 Z" fill="${c}"/><path d="M41 14 Q50 12.4 59 14 Q60.4 15.4 58.8 15.8 Q50 14.6 41.2 15.8 Q39.6 15.4 41 14 Z" fill="${c2}"/><circle cx="50" cy="4.4" r=".7" fill="${c2}"/>`);
        else if(head.t==='crown') o.push(`<path d="M43.6 8.4 L44.4 2.2 L47.4 5.4 L50 1 L52.6 5.4 L55.6 2.2 L56.4 8.4 Z" fill="${c}" stroke="#a16207" stroke-width=".3"/><circle cx="50" cy="5.6" r=".7" fill="#ef4444"/>`);
        else o.push(`<path d="M42.2 13 Q50 10.6 57.8 13 L57.8 14.8 Q50 12.4 42.2 14.8 Z" fill="${c}"/>`); }
      o.push('</svg>'); return o.join(''); }
    return {P,svg,rgb,STYLES,RSKIN,REYE};
  }
  
  const REAL=makeReal(COL,BG,k=>itemVal(k),hex);
  const CUSTOM=REAL.P.length+1;
  let uid=0;
  /* full=true: whole body (100x130); full=false: head and shoulders for chat (100x100) */
  function svg(a,full){ a=typeof a==='string'?(decode(a)||norm(null)):norm(a); if(a.rc) return REAL.svg(a,full,'av'+(++uid)); const id='av'+(++uid), sk=SKIN[a.sk], hc=HAIRC[a.hc], tc=COL[a.tc], pc=COL[a.pc], shc=COL[a.sh];
    const dark=c=>{ const n=parseInt(c.slice(1),16); const f=x=>Math.max(0,Math.round(x*.72)); return '#'+[f(n>>16&255),f(n>>8&255),f(n&255)].map(x=>x.toString(16).padStart(2,'0')).join(''); };
    const light=c=>{ const n=parseInt(c.slice(1),16); return (0.299*(n>>16&255)+0.587*(n>>8&255)+0.114*(n&255))>170; };
    const G=a.g||{}, back=G.back?itemVal(G.back):null, neck=G.neck?itemVal(G.neck):null, face=G.face?itemVal(G.face):null, head=G.head?itemVal(G.head):null, badge=G.badge?itemVal(G.badge):null;
    const o=[]; const vb=full?'0 0 100 130':'10 6 80 80';
    o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="100%" height="100%" class="rrav" aria-hidden="true">`);
    o.push(`<rect x="-10" y="-10" width="130" height="160" fill="${BG[a.bg]}"/>`);
    if(back&&typeof back==='object') o.push(`<path d="M30 56 Q50 50 70 56 L80 ${full?122:96} Q50 ${full?128:100} 20 ${full?122:96} Z" fill="${hex(back.c)}"/><path d="M30 56 Q50 52 70 56 L72 62 Q50 58 28 62 Z" fill="${hex(back.c2||back.c)}"/>`);
    /* back hair */
    if([2,4,6,8].includes(a.hs)) o.push(`<path d="M27 34 Q26 ${a.hs===8?70:a.hs===4?62:56} 34 ${a.hs===8?74:a.hs===4?66:58} L66 ${a.hs===8?74:a.hs===4?66:58} Q74 ${a.hs===8?70:a.hs===4?62:56} 73 34 Z" fill="${hc}"/>`);
    if(full){ o.push(`<rect x="38" y="96" width="10" height="24" rx="3" fill="${pc}"/><rect x="52" y="96" width="10" height="24" rx="3" fill="${pc}"/><rect x="35" y="118" width="14" height="7" rx="3" fill="${shc}"/><rect x="51" y="118" width="14" height="7" rx="3" fill="${shc}"/>`); }
    /* body + arms */
    const sleeve=a.tp===3?sk:tc;
    o.push(`<rect x="22" y="${full?60:62}" width="12" height="${full?34:30}" rx="6" fill="${sleeve}"/><rect x="66" y="${full?60:62}" width="12" height="${full?34:30}" rx="6" fill="${sleeve}"/>`);
    if(full) o.push(`<circle cx="28" cy="96" r="5" fill="${sk}"/><circle cx="72" cy="96" r="5" fill="${sk}"/>`);
    o.push(`<path d="M30 60 Q50 54 70 60 L70 ${full?100:96} L30 ${full?100:96} Z" fill="${tc}"/>`);
    if(a.tp===1) o.push(`<path d="M34 58 Q50 70 66 58 Q62 54 50 54 Q38 54 34 58 Z" fill="${dark(tc)}"/><rect x="40" y="80" width="20" height="10" rx="3" fill="${dark(tc)}"/>`);
    if(a.tp===2){ o.push(`<path d="M30 60 L34 60 L34 ${full?100:96} L30 ${full?100:96} Z M66 60 L70 60 L70 ${full?100:96} L66 ${full?100:96} Z" fill="#fff" opacity=".85"/><text x="50" y="86" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="17" text-anchor="middle" fill="${light(tc)?'#111827':'#fff'}" stroke="${light(tc)?'#fff':dark(tc)}" stroke-width="1">${a.num}</text>`); }
    if(a.tp===4) o.push(`<rect x="49" y="60" width="2" height="${full?40:36}" fill="${dark(tc)}"/><path d="M38 58 L50 68 L62 58" fill="none" stroke="${dark(tc)}" stroke-width="3"/>`);
    if(a.tp===0||a.tp===3) o.push(`<path d="M42 58 Q50 64 58 58" fill="none" stroke="${dark(tc)}" stroke-width="2"/>`);
    /* neck item */
    if(neck&&typeof neck==='object') o.push(`<path d="M40 60 Q50 70 60 60" fill="none" stroke="${hex(neck.c)}" stroke-width="3"/><circle cx="50" cy="68" r="3" fill="${hex(neck.c2||neck.c)}"/>`);
    /* head */
    o.push(`<rect x="45" y="50" width="10" height="10" fill="${dark(sk)}"/><ellipse cx="29" cy="38" rx="4" ry="6" fill="${sk}"/><ellipse cx="71" cy="38" rx="4" ry="6" fill="${sk}"/><circle cx="50" cy="36" r="21" fill="${sk}"/>`);
    /* eyes */
    const E=[`<circle cx="42" cy="37" r="3" fill="#111"/><circle cx="58" cy="37" r="3" fill="#111"/><circle cx="43" cy="36" r="1" fill="#fff"/><circle cx="59" cy="36" r="1" fill="#fff"/>`,
      `<ellipse cx="42" cy="37" rx="3.5" ry="4.5" fill="#111"/><ellipse cx="58" cy="37" rx="3.5" ry="4.5" fill="#111"/><circle cx="43.2" cy="35.5" r="1.4" fill="#fff"/><circle cx="59.2" cy="35.5" r="1.4" fill="#fff"/>`,
      `<path d="M38 38 Q42 34 46 38" stroke="#111" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M54 38 Q58 34 62 38" stroke="#111" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      `<circle cx="42" cy="37" r="3" fill="#111"/><path d="M54 37 L62 37" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>`,
      `<circle cx="42" cy="37" r="4" fill="#fff" stroke="#111" stroke-width="1.2"/><circle cx="58" cy="37" r="4" fill="#fff" stroke="#111" stroke-width="1.2"/><circle cx="42" cy="38" r="2" fill="#111"/><circle cx="58" cy="38" r="2" fill="#111"/>`,
      `<path d="M38 35 L46 39 M46 35 L38 39 M54 35 L62 39 M62 35 L54 39" stroke="#111" stroke-width="2.2" stroke-linecap="round"/>`][a.ey];
    o.push(E); o.push(`<path d="M38 31 L45 30 M55 30 L62 31" stroke="${dark(hc)}" stroke-width="2" stroke-linecap="round"/>`);
    const M=[`<path d="M43 46 Q50 51 57 46" stroke="#7c2d12" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
      `<path d="M42 45 Q50 54 58 45 Z" fill="#7f1d1d"/><path d="M44 46 L56 46 L55 48 L45 48 Z" fill="#fff"/>`,
      `<path d="M44 47 L56 47" stroke="#7c2d12" stroke-width="2.2" stroke-linecap="round"/>`,
      `<ellipse cx="50" cy="47" rx="3.5" ry="4" fill="#7f1d1d"/>`,
      `<path d="M43 46 Q50 51 57 46" stroke="#7c2d12" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M50 49 Q53 54 56 49" fill="#f87171"/>`,
      `<path d="M43 48 Q50 44 57 48" stroke="#7c2d12" stroke-width="2.2" fill="none" stroke-linecap="round"/>`][a.mo];
    o.push(M); o.push(`<circle cx="37" cy="44" r="3" fill="#f87171" opacity=".25"/><circle cx="63" cy="44" r="3" fill="#f87171" opacity=".25"/>`);
    /* front hair */
    const H=[``,`<path d="M29 32 Q30 13 50 13 Q70 13 71 32 Q62 22 50 24 Q38 22 29 32 Z" fill="${hc}"/>`,
      `<path d="M28 34 Q28 12 50 12 Q72 12 72 34 Q66 22 56 22 Q48 30 36 26 Q31 29 28 34 Z" fill="${hc}"/>`,
      `<path d="M30 30 L34 14 L40 24 L46 10 L52 22 L58 10 L62 24 L68 14 L70 30 Q50 20 30 30 Z" fill="${hc}"/>`,
      `<path d="M28 36 Q27 12 50 12 Q73 12 72 36 Q68 20 50 22 Q34 20 28 36 Z" fill="${hc}"/>`,
      `<circle cx="50" cy="14" r="8" fill="${hc}"/><path d="M29 32 Q30 15 50 15 Q70 15 71 32 Q60 24 50 25 Q40 24 29 32 Z" fill="${hc}"/>`,
      `<path d="M29 31 Q30 14 50 14 Q70 14 71 31 Q50 26 29 31 Z" fill="${hc}"/><path d="M44 14 Q50 4 56 14" fill="${hc}"/>`,
      `<path d="M30 30 Q34 20 50 18 Q66 20 70 30 Q50 24 30 30 Z" fill="${hc}" opacity=".9"/>`,
      `<path d="M27 38 Q26 12 50 12 Q74 12 73 38 Q70 22 58 20 Q52 28 40 24 Q30 28 27 38 Z" fill="${hc}"/>`,
      `<path d="M28 33 Q29 11 50 11 Q71 11 72 33 L68 26 L64 31 L60 24 L55 30 L50 23 L45 30 L40 24 L36 31 L32 26 Z" fill="${hc}"/>`][a.hs];
    o.push(H);
    /* face item */
    if(face) o.push(`<rect x="35" y="33" width="13" height="8" rx="3" fill="${hex(face.c||'#0a0a0a')}"/><rect x="52" y="33" width="13" height="8" rx="3" fill="${hex(face.c||'#0a0a0a')}"/><rect x="47" y="35" width="6" height="2" fill="${hex(face.c||'#0a0a0a')}"/><rect x="37" y="34" width="4" height="2" fill="#fff" opacity=".4"/>`);
    /* head item */
    if(head&&typeof head==='object'){ const c=hex(head.c), c2=hex(head.c2||head.c);
      if(head.t==='cap') o.push(`<path d="M28 30 Q30 12 50 12 Q70 12 72 30 Z" fill="${c}"/><path d="M50 27 Q66 25 80 30 Q68 33 50 31 Z" fill="${c2}"/><circle cx="50" cy="13" r="2" fill="${c2}"/>`);
      else if(head.t==='crown') o.push(`<path d="M32 22 L34 8 L42 16 L50 5 L58 16 L66 8 L68 22 Z" fill="${c}" stroke="#a16207" stroke-width="1"/><circle cx="50" cy="15" r="2" fill="#ef4444"/><circle cx="40" cy="18" r="1.6" fill="#3b82f6"/><circle cx="60" cy="18" r="1.6" fill="#22c55e"/>`);
      else o.push(`<rect x="28" y="24" width="44" height="6" rx="3" fill="${c}"/>`); }
    if(badge&&typeof badge==='string') o.push(`<text x="${full?64:63}" y="${full?78:80}" font-size="11" text-anchor="middle">${badge.replace(/[<>&]/g,'')}</text>`);
    o.push('</svg>'); return o.join(''); }
  /* make a look for a realistic character: its outfit, plus the closest cartoon skin and hair so older pages show something similar */
  function pick(i,a){ a=norm(a||load()); if(!i){ a.rc=0; return a; }
    const near=(c,L)=>{ const A=REAL.rgb(c); let b=0,bd=1e9; L.forEach((x,j)=>{ const B=REAL.rgb(x), d=(A[0]-B[0])**2+(A[1]-B[1])**2+(A[2]-B[2])**2; if(d<bd){ bd=d; b=j; } }); return b; };
    const HS={messy:1,fade:1,wavy:4,swept:2,fringe:9,part:1,pony:6,puffs:5,bob:4,wavylong:8,long:8};
    if(i===CUSTOM){ if(a.rc===CUSTOM) return a; const q=a.rc?REAL.P[a.rc-1]:null;
      /* start from whoever you are now: a character's face, or the cartoon's skin and hair colour */
      const st=q?REAL.STYLES.indexOf(q.hs):({1:0,2:3,4:2,5:7,6:6,8:10,9:4}[a.hs]||0), sk=q?near(q.sk,REAL.RSKIN):a.sk, ey=q?near(q.ey,REAL.REYE):3, hc=q?near(q.hr,HAIRC):a.hc, girl=q?q.g==='g':[4,6,8].includes(a.hs);
      return Object.assign(a,{rc:CUSTOM,sk,hc,ey,cx:Math.max(0,st)+11*(q&&q.fr?1:0)+22*(girl?1:0),hs:HS[REAL.STYLES[Math.max(0,st)]]||1,mo:0}); }
    const p=REAL.P[i-1]; if(!p) return a;
    return Object.assign(a,{rc:i,sk:near(p.sk,SKIN),hc:near(p.hr,HAIRC),hs:HS[p.hs]||1,ey:0,mo:0,tp:p.tp,tc:p.tc,pc:p.pc,sh:p.sh,bg:p.bg,num:p.num!=null?p.num:a.num}); }
  /* change one part of your own character: style, freckles or face (girl) */
  function setPart(a,k,v){ a=norm(a); if(a.rc!==CUSTOM) a=pick(CUSTOM,a); let st=a.cx%11, fr=Math.floor(a.cx/11)%2, gl=Math.floor(a.cx/22);
    if(k==='style') st=Math.max(0,Math.min(10,v|0)); else if(k==='fr') fr=v?1:0; else if(k==='girl') gl=v?1:0;
    const HS={messy:1,fade:1,wavy:4,swept:2,fringe:9,part:1,pony:6,puffs:5,bob:4,wavylong:8,long:8};
    a.cx=st+11*fr+22*gl; a.hs=HS[REAL.STYLES[st]]||1; return a; }
  const parts=a=>{ a=norm(a); return {style:a.cx%11,fr:Math.floor(a.cx/11)%2,girl:Math.floor(a.cx/22)}; };
  const mini=(c)=>svg(typeof c==='string'?c:(c||load()),false);
  window.RRAV={ load, save, code, decode, svg, mini, gearNow, pick, setPart, parts, CHARS:REAL.P, CUSTOM, STYLES:REAL.STYLES, RSKIN:REAL.RSKIN, REYE:REAL.REYE, SKIN, HAIRC, COL, BG, N, SLOTS, isSet:()=>{ try{ return localStorage.getItem('rrAvatarSet')==='1'; }catch(e){ return false; } } };
  /* chat may connect before this file loads: send the avatar as soon as both are ready */
  { let n=0; const push=()=>{ if(!window.RRAV.isSet()) return; if(window.RRC&&RRC.ready&&RRC.setAv){ RRC.setAv(code()); return; } if(++n<30) setTimeout(push,1000); }; setTimeout(push,800); }
})();
