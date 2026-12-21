"""Instant page switches. Runs on the BUILT site folder (the deployed copy), never on the repo.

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
RULES = ('{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/hq*"}},{"not":{"href_matches":"/rr/*"}},'
         '{"not":{"href_matches":"/g/*"}},{"not":{"selector_matches":"[target=_blank],[download],[data-noprerender]"}}]},"eagerness":"moderate"}]}')
SNIP = (f'<link rel="preconnect" href="{SERVER}" crossorigin><link rel="dns-prefetch" href="{SERVER}">'
        f'<script>{GUARD}</script><script type="speculationrules">{RULES}</script>')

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
        pre = ''.join(f'<link rel="preload" as="script" href="{v}{k}.js">' for k in CHAIN
                      if k not in ('online', 'chat') or f'src="{v}{k}.js"' in s)
    s = s[:at] + SNIP + pre + s[at:]
    open(p, 'w', encoding='utf-8', errors='surrogateescape').write(s)
    n += 1
print('speed', n, 'pages')
