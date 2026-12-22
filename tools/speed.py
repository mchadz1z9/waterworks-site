"""Instant page switches. (Dec 22: prerender and the old-view snapshots were taken out because they made pages
look loaded and then hang; pages now prefetch on hover instead.)
 Runs on the BUILT site folder (the deployed copy), never on the repo.

Adds to the top of every page's <head>:
  1. a preconnect to the game server, so the first data request skips the connection setup;
  2. speculation rules: Chrome starts loading a page in the background when you hover a link
     (or press it on a touch screen), so it opens almost instantly when you click;
  3. a guard that, while a page is only being loaded in the background, holds back anything that
     would change something (POST requests, beacons, live connections) until the page is really opened.
     Plain reads (GET) still run, so the page is ready to show.
The owner's HQ pages are left alone."""
import os, re, sys

root = sys.argv[1]
SERVER = 'https://rink-rivals-rooms.mitchellchad2026.workers.dev'
GUARD = r"""(function(){if(!document.prerendering)return;var q=[],F=window.fetch,B=navigator.sendBeacon&&navigator.sendBeacon.bind(navigator),WS=window.WebSocket;
window.fetch=function(u,o){var m=((o&&o.method)||(u&&u.method)||'GET').toUpperCase();if(m==='GET'||m==='HEAD'||/\/cl\/me(\?|$)/.test(String(u&&u.url||u)))return F.apply(window,arguments);var a=arguments;return new Promise(function(r,j){q.push(function(){F.apply(window,a).then(r,j)})})};
if(B)navigator.sendBeacon=function(){var a=arguments;q.push(function(){B.apply(null,a)});return true};
if(WS){var D=function(url,pr){var s=this,real=null,sq=[],L=[];s.url=url;s.readyState=0;s.bufferedAmount=0;s.protocol='';s.onopen=s.onmessage=s.onclose=s.onerror=null;
s.addEventListener=function(t,f,o){L.push([t,f,o]);if(real)real.addEventListener(t,f,o)};s.removeEventListener=function(t,f){L=L.filter(function(l){return l[1]!==f});if(real)real.removeEventListener(t,f)};
s.send=function(d){if(real&&real.readyState===1)real.send(d);else sq.push(d)};s.close=function(c,r){s.readyState=3;s.gone=1;if(real)real.close(c,r)};
q.push(function(){if(s.gone)return;real=pr!==undefined?new WS(url,pr):new WS(url);if(s.binaryType)real.binaryType=s.binaryType;L.forEach(function(l){real.addEventListener(l[0],l[1],l[2])});
['open','message','close','error'].forEach(function(k){real.addEventListener(k,function(e){s.readyState=real.readyState;if(k==='open')sq.splice(0).forEach(function(d){real.send(d)});var h=s['on'+k];if(h)h.call(s,e)})})})};
['CONNECTING','OPEN','CLOSING','CLOSED'].forEach(function(k,i){D[k]=i;D.prototype[k]=i});window.WebSocket=D}
document.addEventListener('prerenderingchange',function(){window.fetch=F;if(B)navigator.sendBeacon=B;if(WS)window.WebSocket=WS;q.splice(0).forEach(function(f){try{f()}catch(e){}})},{once:true});})();"""
SNAP = r"""(function(){try{var P=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'');if(/^(messages|call|hq|chat)/.test(P))return;
var K='rrSnap:'+P,S={};try{S=JSON.parse(localStorage.getItem(K)||'{}')||{}}catch(e){}
var RX=/^\s*Loading/i,T={},D={},tm=0;function ph(el){var t=el.textContent.trim();return t.length<90&&RX.test(t)}
function lock(el,on){if(on){el.setAttribute('data-snap','');el.style.pointerEvents='none'}else if(el.hasAttribute('data-snap')){el.removeAttribute('data-snap');el.style.pointerEvents=''}}
function apply(el){var h=S[el.id];if(!h)return;el.innerHTML=h;el.__h=el.innerHTML;el.__k=1;lock(el,1)}
function save(){try{var n=0;for(var id in D){var h=D[id].innerHTML;if(h.length<60000&&!ph(D[id])&&!/could not|try again|went wrong|offline/i.test(D[id].textContent.slice(0,300))){S[id]=h;n=1}}D={};if(n)localStorage.setItem(K,JSON.stringify(S))}catch(e){}}
function track(el){if(T[el.id])return;T[el.id]=1;if(S[el.id])apply(el);new MutationObserver(function(){if(el.__k){el.__k=0;if(el.innerHTML===el.__h)return}if(ph(el)){if(S[el.id])apply(el);return}lock(el,0);D[el.id]=el;clearTimeout(tm);tm=setTimeout(save,1500)}).observe(el,{childList:true,subtree:true,characterData:true})}
function look(n){if(n.nodeType===3&&RX.test(n.data)){var e=n.parentNode;while(e&&e.nodeType===1&&!e.id)e=e.parentNode;if(e&&e.id&&e.id!=='load'&&e!==document.body&&ph(e))track(e)}else if(n.nodeType===1&&n.id!=='load'){var w=document.createTreeWalker(n,4),t;while(t=w.nextNode())if(RX.test(t.data))look(t)}}
var G=new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;for(var j=0;j<a.length;j++)look(a[j])}});G.observe(document.documentElement,{childList:true,subtree:true});addEventListener('load',function(){setTimeout(function(){G.disconnect()},3000)});
addEventListener('pagehide',save);document.addEventListener('visibilitychange',function(){if(document.hidden)save()})}catch(e){}})();"""
PREF = r"""(function(){try{if(document.querySelector('link[href*="g3d.css"]'))return;if(/^\/(index(\.html)?)?$/.test(location.pathname))return;/* the home page warms the same files itself */var c=navigator.connection;if(c&&(c.saveData||/2g|3g/.test(c.effectiveType||'')))return;
var day=new Date().toDateString();try{if(localStorage.getItem('rr3dWarm')===day)return}catch(e){}
addEventListener('load',function(){setTimeout(function(){var go=function(){try{localStorage.setItem('rr3dWarm',day)}catch(e){}var m=document.querySelector('script[src*="av/"]'),v=m?(m.getAttribute('src').match(/av\/[0-9a-f]+\//)||[''])[0]:'';
var L=['lib/three.module.min.js','lib/addons/loaders/GLTFLoader.js','lib/addons/loaders/RGBELoader.js','lib/addons/libs/meshopt_decoder.module.js','lib/addons/postprocessing/EffectComposer.js','lib/addons/postprocessing/RenderPass.js','lib/addons/postprocessing/ShaderPass.js','lib/addons/postprocessing/OutputPass.js','lib/addons/postprocessing/UnrealBloomPass.js','lib/addons/shaders/FXAAShader.js','lib/addons/utils/SkeletonUtils.js','lib/addons/environments/RoomEnvironment.js',
'rf/a/opt/Michelle.glb','rf/a/opt/Soldier.glb','rf/a/opt/Xbot.glb','rf/a/day_half.hdr','rf/a/night_half.hdr'];
if(v)L.push(v+'rf/engine.js',v+'rf/real.js',v+'g3d.js');
/* fetch() (not link prefetch) so Safari on iPhone and iPad warms its cache too; one file at a time so the page never waits on it */
var i=0;(function next(){if(i>=L.length||document.hidden)return;fetch(L[i++],{cache:'force-cache',priority:'low'}).then(function(r){return r.blob()}).catch(function(){}).then(function(){setTimeout(next,50)})})()};
(window.requestIdleCallback||setTimeout)(go,{timeout:4000})},2500)})}catch(e){}})();"""
# Dec 22: prefetch, not prerender. Prerendering ran whole pages (3D games included) in the background on hover,
# which ate the connection and made pages look loaded and then hang. Prefetch only downloads the page's HTML.
RULES = ('{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/hq*"}},{"not":{"href_matches":"/rr/*"}},'
         '{"not":{"href_matches":"/g/*"}},{"not":{"selector_matches":"[target=_blank],[download],[data-noprerender]"}}]},"eagerness":"moderate"}]}')
SNIP = (f'<link rel="preconnect" href="{SERVER}" crossorigin><link rel="dns-prefetch" href="{SERVER}">'
        f'<script>{PREF}</script><script type="speculationrules">{RULES}</script>')

SIDE_PAGES = ['index', 'chat', 'messages', 'ai', 'browser', 'call', 'clips', 'sports-arcade']
SIDE_CSS = ('<style>html.rr-side body{padding-left:76px!important}@media(max-width:760px){html.rr-side body{padding-left:0!important;padding-bottom:64px!important}}</style>'
            '<script>if(window.top===window&&!window.RR_NOSIDE)document.documentElement.classList.add("rr-side")</script>')
CHAIN = ['site', 'coins', 'acct', 'online', 'chat', 'emotes', 'vibe', 'video', 'party']
head = re.compile(r'<head[^>]*>', re.I)
n = 0
for f in os.listdir(root):
    if not f.endswith('.html') or f.startswith('hq'):
        continue
    p = os.path.join(root, f)
    s = open(p, encoding='utf-8', errors='surrogateescape').read()
    if 'speculationrules' in s:
        continue
    m = head.search(s)
    if not m:
        continue
    # keep <meta charset> first if it comes right after <head>
    at = m.end()
    cm = re.match(r'\s*<meta\s+charset[^>]*>', s[at:], re.I)
    if cm:
        at += cm.end()
    # site.js sits at the end of the page and then adds coins.js, acct.js, ... one after another;
    # tell the browser about all of them up front so they download together
    pre = ''
    sm = re.search(r'<script[^>]*src="(av/[0-9a-f]+/)site\.js"', s)
    if sm:
        v = sm.group(1)
        chain = CHAIN + ['polish'] + (['side'] if f[:-5] in SIDE_PAGES else [])
        pre = ''.join(f'<link rel="preload" as="script" href="{v}{k}.js">' for k in chain
                      if k not in ('online', 'chat') or f'src="{v}{k}.js"' in s)
    # pages with the app sidebar: reserve its space from the first frame so the page doesn't jump when it arrives
    if f[:-5] in SIDE_PAGES:
        pre += SIDE_CSS
    s = s[:at] + SNIP + pre + s[at:]
    open(p, 'w', encoding='utf-8', errors='surrogateescape').write(s)
    n += 1
print('speed', n, 'pages')
