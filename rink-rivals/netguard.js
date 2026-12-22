/* Arcade Rivals net guard: stops pages that talk to the game server from showing "Loading…" forever.
   1. Any request to the game server (direct or through the /rr backup route) gives up after 12 seconds,
      so the page's own "couldn't connect" handling runs instead of waiting forever.
   2. A "Loading…" message that is still showing after 15 seconds becomes "Couldn't reach the game server"
      with a Try again button.
   3. If the backup route is the one failing, Try again switches back to the direct server. */
(function(){ if(window.__rrNetGuard) return; window.__rrNetGuard=1;
  var F=window.fetch, fails=0;
  var isGame=function(u){ u=String(u&&u.url||u||''); return u.indexOf('rink-rivals-rooms.')>=0||u.indexOf(location.origin+'/rr/')===0||/^\/rr\//.test(u); };
  /* AI answers and big uploads (pictures, projects) are meant to take longer, so they have no time limit */
  var slow=function(u,o){ var b=o&&o.body; return /\/ai(\?|$)/.test(String(u&&u.url||u||''))||(b&&(typeof b!=='string'||b.length>100000)); };
  if(F&&window.AbortController) window.fetch=function(u,o){
    if(!isGame(u)||(o&&o.signal)||slow(u,o)) return F.apply(window,arguments);
    var c=new AbortController(), t=setTimeout(function(){ c.abort(); },12000), o2={}; for(var k in (o||{})) o2[k]=o[k]; o2.signal=c.signal;
    return F.call(window,u,o2).then(function(r){ clearTimeout(t); if(r&&r.status>=500) fails++; return r; },function(e){ clearTimeout(t); fails++; throw e; });
  };
  var seen=new Map(), RX=/^\s*Loading/i, t0=Date.now();
  function retry(){ try{ if(fails&&localStorage.getItem('rrSrv')==='relay') localStorage.removeItem('rrSrv'); }catch(e){} location.reload(); }
  function scan(){ if(!document.body) return; var now=Date.now(), w=document.createTreeWalker(document.body,4), n, live=new Set();
    while((n=w.nextNode())){ if(!RX.test(n.data)) continue; var el=n.parentNode; if(!el||el.nodeType!==1||el.id==='load'||el.closest('#load,script,style,[data-noguard]')) continue;
      var tx=el.textContent.trim(); if(tx.length>90||!RX.test(tx)||!el.getClientRects().length) continue; live.add(el); if(!seen.has(el)) seen.set(el,now);
      if(now-seen.get(el)>=15000){ seen.delete(el); el.setAttribute('data-noguard','');
        el.innerHTML='Couldn\u2019t reach the game server. <button type="button" style="margin-left:8px;font:800 14px system-ui;border:0;border-radius:10px;padding:7px 14px;background:#22c55e;color:#052e16;cursor:pointer">Try again</button>';
        el.querySelector('button').onclick=retry; } }
    seen.forEach(function(_,el){ if(!live.has(el)) seen.delete(el); });
    if(now-t0>180000) clearInterval(iv); }
  var iv=setInterval(scan,2000);
})();
