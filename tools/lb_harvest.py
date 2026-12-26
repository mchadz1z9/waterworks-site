"""Rebuild rink-rivals/lb-index.js (the list of games and boards on the Leaderboards page).

Opens every game page in a test browser and reads the leaderboards it registers (RRL.game and RRL.defs).
Needs: apt install webkit2gtk-driver xvfb, pip install selenium, and the site served locally, for example
    python3 -m http.server 8090 -d rink-rivals   (pages are opened as /<name>.html?test, so nothing is posted)
Run:  xvfb-run -a python3 tools/lb_harvest.py [http://127.0.0.1:8090]"""
import glob, html, json, os, re, sys, time
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8090'
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rink-rivals'))
pages = sorted(f[:-5] for f in glob.glob('*.html') if re.search(r'RRL\.|boards\(|arcadekit\.js', open(f, encoding='utf-8', errors='ignore').read()))
names = {h: html.unescape(b) for h, b in re.findall(r'<a class="card[^"]*" href="([^"]+)"[^>]*>.*?<b>([^<]+)</b>', open('index.html', encoding='utf-8').read())}
def drv():
    o = Options(); o.binary_location = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'; o.add_argument('--automation')
    d = webdriver.WebKitGTK(options=o, service=Service('/usr/bin/WebKitWebDriver')); d.set_page_load_timeout(40); return d
out, d = [], drv()
for p in pages:
    r = None
    try:
        d.get(f'{BASE}/{p}.html?test')
        for _ in range(8):
            time.sleep(0.5)
            r = d.execute_script("try{ return window.RRL?[RRL.game,RRL.defs,document.title]:null }catch(e){ return null }")
            if r and r[0] and r[1]: break
    except Exception:
        try: d.quit()
        except Exception: pass
        d = drv()
    if not r or not r[0] or not r[1]: continue
    t = names.get(p) or re.sub(r'\s*[-·—|:]\s*(Arcade|Rink) Rivals.*$|^(Arcade|Rink) Rivals\s*[-·—|:]\s*', '', r[2] or p).strip() or p
    bs = [[x['id'], x['name'], x.get('mode', 'max')] for x in r[1] if not re.match(r'^(daily|wk\d)', x['id'])]
    if bs: out.append([p, r[0], t, bs])
d.quit()
open('lb-index.js', 'w', encoding='utf-8').write('/* Leaderboards page index: every game page that keeps leaderboards, as [page, game id on the server, title, [[board id, board name, max|min|sum]]].\n   Made by tools/lb_harvest.py, which opens each game in a test browser and reads the boards it registers. Run it again after adding games. */\nwindow.RRLBX=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out), 'games with leaderboards')
