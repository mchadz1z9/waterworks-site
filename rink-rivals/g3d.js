// Shared helpers for the 3D games (ES module).
import * as THREE from 'three';
export const $=id=>document.getElementById(id);
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const LS={get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }};
export const TEST=/[?&]test\b/.test(location.search);
let AC=null;
export function tone(f,d,type='sine',v=.05,slide=0){ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); const o=AC.createOscillator(), g=AC.createGain(); o.type=type; o.frequency.value=f; if(slide) o.frequency.exponentialRampToValueAtTime(slide,AC.currentTime+d); g.gain.value=v; g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime+d); }catch(e){} }
export function noise(d=.2,v=.06){ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); const n=AC.sampleRate*d, b=AC.createBuffer(1,n,AC.sampleRate), ch=b.getChannelData(0); for(let i=0;i<n;i++) ch[i]=(Math.random()*2-1)*(1-i/n); const s=AC.createBufferSource(), g=AC.createGain(); s.buffer=b; g.gain.value=v; s.connect(g); g.connect(AC.destination); s.start(); }catch(e){} }
// renderer + camera + resize + adaptive pixel ratio
export function setup3d({bg=0x87ceeb,fog=null,fov=60,portraitFov=72,far=500}={}){
  const R=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true}); R.setPixelRatio(Math.min(2,devicePixelRatio||1));
  const scene=new THREE.Scene(); scene.background=new THREE.Color(bg); if(fog) scene.fog=new THREE.Fog(bg,fog[0],fog[1]);
  const cam=new THREE.PerspectiveCamera(fov,1,.1,far);
  const fit=()=>{ const w=innerWidth,h=innerHeight; R.setSize(w,h,false); cam.aspect=w/h; cam.fov=w<h?portraitFov:fov; cam.updateProjectionMatrix(); };
  addEventListener('resize',fit); fit();
  let last=performance.now(), slow=0;
  function run(tick){ function f(now){ requestAnimationFrame(f); const dt=Math.min(.033,(now-last)/1000); last=now; tick(dt);
      if(dt>.03){ slow++; if(slow>90&&R.getPixelRatio()>.8){ R.setPixelRatio(R.getPixelRatio()-.25); fit(); slow=0; } } else slow=Math.max(0,slow-1);
      R.render(scene,cam); } requestAnimationFrame(f); }
  return {R,scene,cam,fit,run};
}
let msgT=0;
export function show(h,sec){ $('msg').innerHTML=h?`<div class="big">${h}</div>`:''; clearTimeout(msgT); if(sec) msgT=setTimeout(()=>{ $('msg').innerHTML=''; },sec*1000); }
export function pay(n,why){ try{ if(window.RRCOIN&&n>0) RRCOIN.add(Math.round(n),why); }catch(e){} }
// boards can be given as [{id,name,mode}] or as [[id,name,mode]] (the realistic 3D games use the short form)
export function boards(game,list){ try{ if(window.RRL) RRL.boards(game,list.map(x=>Array.isArray(x)?{id:x[0],name:x[1],mode:x[2]||'max'}:x)); }catch(e){} }
export function post(id,score,txt){ try{ if(window.RRL) RRL.post(id,score,txt||String(score)); }catch(e){} }
export function result(game,detail){ try{ dispatchEvent(new CustomEvent('rr-3d',{detail:Object.assign({game},detail)})); }catch(e){} }
export function showBoards(){ try{ window.RRL&&RRL.show(); }catch(e){} }
// virtual joystick bound to an element; returns live vector {x,y}
export function joystick(el,nub,rad=50){ const v={x:0,y:0}; let on=false,cx=0,cy=0;
  el.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); const r=el.getBoundingClientRect(); cx=r.left+r.width/2; cy=r.top+r.height/2; on=true; mv(e); });
  const mv=e=>{ if(!on) return; let dx=e.clientX-cx, dy=e.clientY-cy; const l=Math.hypot(dx,dy); if(l>rad){ dx*=rad/l; dy*=rad/l; } v.x=dx/rad; v.y=dy/rad; if(nub) nub.style.transform=`translate(${dx}px,${dy}px)`; };
  el.addEventListener('pointermove',mv); const up=()=>{ on=false; v.x=v.y=0; if(nub) nub.style.transform=''; }; el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up);
  return v; }
export const keys=new Set();
addEventListener('keydown',e=>{ keys.add(e.code); if(e.code.startsWith('Arrow')||e.code==='Space') e.preventDefault(); });
addEventListener('keyup',e=>keys.delete(e.code));
export function axis(){ return { x:(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0), y:(keys.has('ArrowDown')||keys.has('KeyS')?1:0)-(keys.has('ArrowUp')||keys.has('KeyW')?1:0) }; }
