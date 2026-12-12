/* Arcade Rivals apps: shared helpers (header, fetch with cache, toast, coins, saved items) */
(function(){
  const $=s=>document.querySelector(s), esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LSg=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, LSs=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
  function header(title,icon){ const h=document.createElement('header'); h.id='hd'; h.innerHTML=`<a class="bk" href="explore" aria-label="Back to New apps">←</a><span class="ic">${icon}</span><h1>${esc(title)}</h1><span class="sp"></span><a class="ex" href="explore">🧭 New apps</a><a class="ex" href="index">🎮 Games</a>`; document.body.prepend(h); document.title='Arcade Rivals - '+title; }
  /* fetch JSON with a timeout and a small cache (sessionStorage), so pages feel instant and free APIs aren't hammered */
  async function get(url,o){ o=o||{}; const key='ap:'+url, ttl=(o.ttl||600)*1000; if(ttl>0){ try{ const c=JSON.parse(sessionStorage.getItem(key)||'null'); if(c&&Date.now()-c.t<ttl) return c.d; }catch(e){} }
    const ac=new AbortController(), tm=setTimeout(()=>ac.abort(),o.timeout||12000);
    try{ const r=await fetch(url,{signal:ac.signal,headers:Object.assign({Accept:'application/json'},o.headers||{})}); if(!r.ok) throw new Error('HTTP '+r.status); const d=await r.json(); if(ttl>0) try{ sessionStorage.setItem(key,JSON.stringify({t:Date.now(),d})); }catch(e){} return d; } finally{ clearTimeout(tm); } }
  function toast(t,ms){ const d=document.createElement('div'); d.innerHTML=t; d.style.cssText='position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99996;background:#0f172af2;border:1px solid #a855f7;color:#fff;border-radius:14px;padding:9px 16px;font:700 14px system-ui;max-width:90vw;text-align:center;box-shadow:0 10px 30px #0009;pointer-events:none'; document.body.appendChild(d); setTimeout(()=>d.remove(),ms||2600); }
  function coins(n,why){ try{ return window.RRCOIN?RRCOIN.add(n,why):0; }catch(e){ return 0; } }
  /* once-per-day reward helper */
  function daily(key,n,why){ const d=new Date().toDateString(), k='apDaily:'+key; if(LSg(k,'')===d) return 0; LSs(k,d); return coins(n,why); }
  /* saved items (favourites) per app */
  const saved={ list:k=>LSg('apSaved:'+k,[]), has:(k,id)=>LSg('apSaved:'+k,[]).some(x=>x.id===id), toggle(k,item){ let L=LSg('apSaved:'+k,[]); const on=L.some(x=>x.id===item.id); L=on?L.filter(x=>x.id!==item.id):[item,...L].slice(0,200); LSs('apSaved:'+k,L); return !on; } };
  const err=(el,msg)=>{ el.innerHTML=`<div class="err">😕 ${esc(msg||'Could not load right now. Check your internet and try again.')}</div>`; };
  const shuffle=a=>{ for(let i=a.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [a[i],a[j]]=[a[j],a[i]]; } return a; };
  window.APP={$,esc,LSg,LSs,header,get,toast,coins,daily,saved,err,shuffle};
})();
