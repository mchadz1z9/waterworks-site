#!/usr/bin/env python3
"""Auto update reports for Arcade Rivals.

Run before each deploy. It reads the git history and keeps rink-rivals/updates.json:
a list of updates (newest first), each with a date and kid-friendly bullet points
made from the commit titles. The site shows the newest one to players after an update
("What's new") and the whole list on the 📰 Updates page.
"""
import json, os, re, subprocess, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'rink-rivals', 'updates.json')
SKIP = re.compile(r'^(update game (metadata|dates)|update notes|merge|revert|wip\b|worker:|tools?:)', re.I)
TECH = re.compile(r'\b(debug|keep_vars|metadata|cors|wrangler|relay key|refactor|lint|typo|test harness|ci)\b|Isaac|admin|owner can|\bhq\b|secret|password', re.I)
ICONS = [(r'Rival PC|App Store', '🖥️'), (r'Arduino|FM radio', '📻'), (r'scene|vibe|Vibe|neon|look', '✨'), (r'\bAI\b|Code Buddy|Rival AI|Assistant|App Maker', '🤖'), (r'3D|engine', '🧊'),
         (r'Live|highlight|stream|TV|Clips', '📺'), (r'Market|coin|trade', '📈'), (r'Prank', '😂'), (r'Ski|snow', '🎿'), (r'World|City', '🌍'),
         (r'More Games|games', '🎮'), (r'language|Python|Code', '💻'), (r'fix|Fix', '🛠️')]


def git(*a):
    return subprocess.run(['git', '-C', ROOT, *a], capture_output=True, text=True).stdout


def icon(t):
    for rx, ic in ICONS:
        if re.search(rx, t):
            return ic
    return '⭐'


def items_from(subjects):
    out, seen = [], set()
    for s in subjects:
        s = s.strip()
        if not s or SKIP.search(s):
            continue
        for part in re.split(r';\s+', s):
            part = part.strip().rstrip('.')
            if not part or TECH.search(part) or part.lower() in seen:
                continue
            seen.add(part.lower())
            if len(part) > 170:
                part = part[:170].rsplit(' ', 1)[0].rstrip(',(') + '…'
            out.append(icon(part) + ' ' + part[0].upper() + part[1:])
    return out


def commits(since=None):
    rng = (since + '..HEAD') if since else 'HEAD'
    raw = git('log', rng, '--pretty=%H%x1f%ct%x1f%s', '--', 'rink-rivals', 'rink-rivals-rooms')
    rows = []
    for line in raw.splitlines():
        h, ct, s = line.split('\x1f', 2)
        rows.append((h, int(ct), s))
    return rows


def main():
    try:
        data = json.load(open(OUT))
    except Exception:
        data = []
    head = git('rev-parse', 'HEAD').strip()
    if not data:
        # first run: build a history, one entry per day for the last 30 days
        rows = commits()
        cutoff = time.time() - 30 * 86400
        days = {}
        for h, ct, s in rows:
            if ct < cutoff:
                continue
            d = time.strftime('%Y-%m-%d', time.gmtime(ct))
            days.setdefault(d, []).append((h, ct, s))
        for d in sorted(days, reverse=True):
            its = items_from([s for _, _, s in days[d]])
            if its:
                data.append({'id': days[d][0][0][:10], 'c': days[d][0][0], 'ts': days[d][0][1] * 1000, 'date': d, 'items': its[:12]})
    else:
        last = data[0].get('c')
        rows = commits(last) if last else []
        its = items_from([s for _, _, s in rows])
        if its:
            data.insert(0, {'id': head[:10], 'c': head, 'ts': int(time.time() * 1000), 'date': time.strftime('%Y-%m-%d'), 'items': its[:12]})
        elif data:
            data[0]['c'] = head
    data = data[:80]
    json.dump(data, open(OUT, 'w'), ensure_ascii=False, indent=1)
    print(len(data), 'updates;', len(data[0]['items']) if data else 0, 'items in the newest')


if __name__ == '__main__':
    main()
