/* Arcade Rivals strength: your Weightlifting progress, saved on this device. Working out raises it,
   it makes your character look more muscular in the games that draw a person, and it makes the bar
   feel lighter in the gym.
   Tags (set by an admin, read from the chat) give a head start: OWNER starts at 1 trillion strength, gains
   100,000 more every rep (or cardio lap) and can lift the heaviest bar, VIP gets +100 and PRO +75 on top of their training. A full admin signed in on this device is the owner too. */
(function(){ if(window.RRSTR) return;
  const K='rrStrength', MAX=100, OWNER_LVL=1e12, FLOOR={VIP:100,PRO:75};
  const ls={ get:k=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set:(k,v)=>{ try{ localStorage.setItem(k,v); }catch(e){} } };
  const myTag=()=>String(ls.get('rrMyTag')||'').toLowerCase();
  const isOwner=()=>{ if(ls.get('rrOwner')==='1'||/\bowner\b/.test(myTag())) return true; try{ return sessionStorage.getItem('rrRole')==='full'; }catch(e){ return false; } };
  const tier=()=>{ const t=myTag(); if(/\bvip\b/.test(t)) return 'VIP'; if(/\bpro\b|professional/.test(t)) return 'PRO'; return ''; };
  let workouts=(()=>{ const n=+ls.get('rrWorkouts'); return isFinite(n)?Math.max(0,n):0; })();
  /* no cap any more: keep training, keep getting stronger. Brand-new players start at 100 */
  let val=(()=>{ const raw=ls.get(K), n=+raw; if(raw==null||raw===''||(n===0&&!workouts&&!ls.get('rrRebirths'))){ ls.set(K,'100'); return 100; } return isFinite(n)?Math.max(0,n):100; })();
  /* the more you train, the more each workout gives: x1 for a beginner, up to x5 after lots of workouts */
  const trainMul=()=>1+Math.min(4,workouts/40);
  /* the owner's strength is its own number: starts at 1 trillion and every rep adds another 100,000 */
  let ownerVal=(()=>{ const n=+ls.get('rrOwnerStr'); return isFinite(n)&&n>=OWNER_LVL?n:OWNER_LVL; })();
  /* the VIP/PRO head start is added on top, so every workout still raises the number (before, a VIP's strength sat at 100 until their own training passed 100) */
  const base=()=>val+(FLOOR[tier()]||0);
  /* rebirths: start your strength over for a permanent boost (+50% strength gains each). The owner has infinite rebirths */
  let reb=(()=>{ const n=+ls.get('rrRebirths'); return isFinite(n)?Math.max(0,Math.floor(n)):0; })();
  const rebN=()=>isOwner()?Infinity:reb, rebMul=()=>isOwner()?Infinity:1+reb*.5, rebNeed=r=>Math.round(1000*Math.pow(1.6,r)/50)*50;
  function changed(){ try{ dispatchEvent(new CustomEvent('rrstr-change',{detail:RRSTR.state()})); }catch(e){} }
  function save(){ ls.set(K,String(Math.round(val))); changed(); }
  function level(){ return isOwner()?Math.round(ownerVal):Math.round(base()); }   /* 0..100; the owner starts at 1 trillion and keeps climbing */
  function frac(){ return isOwner()?1:Math.max(0,Math.min(1,base()/MAX)); }        /* 0..1 for the look */
  function muscle(){ return isOwner()?1.7:1+frac()*0.65; }                          /* how much bigger the muscles get (owner: the most) */
  function tag(){ if(isOwner()) return 'OWNER'; const t=tier(); if(t) return t; return level()>=MAX?'Professional':''; }
  function badge(){ if(isOwner()) return '👑 OWNER'; const t=tier(); if(t==='VIP') return '⭐ VIP'; if(t==='PRO'||level()>=MAX) return '💪 PRO'; if(level()>=60) return '💪'; return ''; }
  const RRSTR={
    MAX, get owner(){ return isOwner(); }, get level(){ return level(); }, get frac(){ return frac(); }, get tier(){ return tier(); },
    muscle, tag, badge,
    add(n){ try{ if(JSON.parse(localStorage.getItem('rrSiteEvents')||'{}').str2x) n=(+n||0)*2; }catch(e){} if(isOwner()){ ownerVal+=100000; ls.set('rrOwnerStr',String(ownerVal)); changed(); return level(); } n=+n||0; if(n>0){ workouts++; ls.set('rrWorkouts',String(workouts)); n*=trainMul()*rebMul(); } val=Math.max(0,val+n); save(); return level(); },
    /* one weightlifting rep: +5% of your current strength (at least 1), times any boost */
    rep(bonus){ bonus=Math.max(1,+bonus||1); try{ if(JSON.parse(localStorage.getItem('rrSiteEvents')||'{}').str2x) bonus*=2; }catch(e){} workouts++; ls.set('rrWorkouts',String(workouts));
      if(isOwner()){ const g=Math.max(1,ownerVal*.05)*bonus; ownerVal+=g; ls.set('rrOwnerStr',String(ownerVal)); changed(); return g; }
      const g=Math.max(1,base()*.05)*bonus; val+=g; save(); return g; },
    /* one rep with a weight: +8% of the pounds you lifted, times any boost */
    lift(lb,bonus){ bonus=Math.max(1,+bonus||1); try{ if(JSON.parse(localStorage.getItem('rrSiteEvents')||'{}').str2x) bonus*=2; }catch(e){} workouts++; ls.set('rrWorkouts',String(workouts));
      const g=Math.max(1,(+lb||0)*.08)*bonus*(isOwner()?1:rebMul()); if(isOwner()){ ownerVal+=g; ls.set('rrOwnerStr',String(ownerVal)); changed(); return g; } val+=g; save(); return g; },
    /* add strength straight (the coin exchange), no multipliers */
    give(n){ n=Math.max(0,+n||0); if(isOwner()){ ownerVal+=n; ls.set('rrOwnerStr',String(ownerVal)); changed(); return level(); } val+=n; save(); return level(); },
    get workouts(){ return workouts; }, get multiplier(){ return +trainMul().toFixed(2); },
    /* spend strength (the potion shop). false if you don't have enough */
    spend(n){ n=Math.max(0,+n||0); if(level()<n) return false; if(isOwner()){ ownerVal=Math.max(OWNER_LVL,ownerVal-n); ls.set('rrOwnerStr',String(ownerVal)); changed(); return true; } val=Math.max(0,val-n); save(); return true; },
    set(n){ val=Math.max(0,+n||0); if(isOwner()){ ownerVal=Math.max(OWNER_LVL,val); ls.set('rrOwnerStr',String(ownerVal)); } save(); return level(); },
    setReb(n){ reb=Math.max(0,Math.floor(+n||0)); ls.set('rrRebirths',String(reb)); changed(); return reb; },
    get rebirths(){ return rebN(); }, get rebirthMul(){ return rebMul(); }, rebirthNeed:()=>isOwner()?0:rebNeed(reb),
    /* several rebirths at once: each one costs the next rebirth's price, all paid from the strength you have now */
    rebirthMax(){ if(isOwner()) return 0; let k=0, cost=0, have=base(); while(k<100000){ const c=rebNeed(reb+k); if(cost+c>have) break; cost+=c; k++; } return k; },
    rebirthCost(k){ let c=0; for(let i=0;i<k;i++) c+=rebNeed(reb+i); return c; },
    rebirthMany(k){ if(isOwner()) return true; k=Math.min(Math.floor(+k||0),this.rebirthMax()); if(k<1) return false; reb+=k; ls.set('rrRebirths',String(reb)); val=0; save(); return k; },
    rebirth(){ if(isOwner()) return true; if(base()<rebNeed(reb)) return false; reb++; ls.set('rrRebirths',String(reb)); val=0; save(); return true; },
    state(){ return {level:level(),frac:frac(),owner:isOwner(),tier:tier(),tag:tag(),badge:badge(),rebirths:rebN()}; } };
  window.RRSTR=RRSTR;
  /* keep our tag in step with what the admin gave us (the chat sends everyone's tags) */
  addEventListener('rrc-who',e=>{ const me=(e.detail||[]).find(p=>p&&p.me); if(!me) return; const nt=String(me.tag||''); if(nt!==String(ls.get('rrMyTag')||'')){ ls.set('rrMyTag',nt); changed(); } });
})();
