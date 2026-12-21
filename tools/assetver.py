"""Faster loading: give the shared scripts a versioned address that browsers can keep for a year.

Runs on the BUILT site folder (the copy that gets deployed), never on the repo, and removes nothing:
  - every top-level .js is copied into av/<hash>/ (the hash changes whenever any of them change)
  - top-level pages load src="x.js" from av/<hash>/x.js instead
  - inside the copies, scripts that add other scripts (s.src='coins.js') point at the same folder
The original files stay where they are, so anything else that still asks for /site.js keeps working.
_headers marks /av/* as cacheable forever (the folder name changes on every script change)."""
import os, re, sys, hashlib, shutil

root = sys.argv[1]
names = sorted(f for f in os.listdir(root) if f.endswith('.js') and os.path.isfile(os.path.join(root, f)))
h = hashlib.sha1()
for n in names:
    h.update(n.encode()); h.update(open(os.path.join(root, n), 'rb').read())
rfdir = os.path.join(root, 'rf')
rfmods = sorted(f for f in os.listdir(rfdir) if f.endswith('.js')) if os.path.isdir(rfdir) else []
for n in rfmods:
    h.update(('rf/' + n).encode()); h.update(open(os.path.join(rfdir, n), 'rb').read())
ver = h.hexdigest()[:10]
vdir = os.path.join(root, 'av', ver)
os.makedirs(vdir, exist_ok=True)
pre = 'av/' + ver + '/'
known = set(names)
alt = '|'.join(re.escape(n) for n in names)
# dynamic loads inside the copied scripts: .src='coins.js'  ->  .src='av/<v>/coins.js'
dyn = re.compile(r"""(\.src\s*=\s*)(['"])(%s)\2""" % alt)
for n in names:
    s = open(os.path.join(root, n), encoding='utf-8', errors='surrogateescape').read()
    s = dyn.sub(lambda m: m.group(1) + m.group(2) + pre + m.group(3) + m.group(2), s)
    open(os.path.join(vdir, n), 'w', encoding='utf-8', errors='surrogateescape').write(s)
# ES modules of the 3D games (rf/*.js) get a versioned copy too; their relative imports stay inside the same folder
if rfmods:
    os.makedirs(os.path.join(vdir, 'rf'), exist_ok=True)
    for n in rfmods: shutil.copyfile(os.path.join(rfdir, n), os.path.join(vdir, 'rf', n))
modimp = re.compile(r"""(['"])\./(rf/[\w-]+\.js|g3d\.js)\1""")
# script tags in the top-level pages (not the owner's HQ page)
tag = re.compile(r"""(<script\b[^>]*?\bsrc=)(["'])/?(%s)(\?[^"']*)?\2""" % alt)
pages = 0
for f in os.listdir(root):
    if not f.endswith('.html') or f.startswith('hq'):
        continue
    p = os.path.join(root, f)
    s = open(p, encoding='utf-8', errors='surrogateescape').read()
    t = tag.sub(lambda m: m.group(1) + m.group(2) + pre + m.group(3) + m.group(2), s)
    t = dyn.sub(lambda m: m.group(1) + m.group(2) + pre + m.group(3) + m.group(2), t)
    t = modimp.sub(lambda m: m.group(1) + './' + pre + m.group(2) + m.group(1), t)
    if t != s:
        open(p, 'w', encoding='utf-8', errors='surrogateescape').write(t); pages += 1
print('av', ver, len(names), 'scripts,', pages, 'pages')
