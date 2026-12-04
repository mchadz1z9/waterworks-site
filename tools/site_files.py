"""List every file of a built site folder (except the hosted games in g/) into site-files.json,
so the Download page can save the whole site to a folder in one go."""
import os, sys, json
root = sys.argv[1]
SKIP_DIRS = {'g', 'functions'}
SKIP_EXT = ('.rbxlx', '.md', '.py')
SKIP_FILES = {'_headers', '_routes.json', 'version.json', 'site-files.json'}
out = []
for d, dirs, files in os.walk(root):
    rel = os.path.relpath(d, root)
    if rel == '.':
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
    dirs.sort()
    for f in sorted(files):
        p = f if rel == '.' else rel + '/' + f
        if f in SKIP_FILES or f.endswith(SKIP_EXT) or f.startswith('.') or (rel == '.' and f.startswith('hq')):
            continue
        out.append([p.replace(os.sep, '/'), os.path.getsize(os.path.join(d, f))])
json.dump(out, open(os.path.join(root, 'site-files.json'), 'w'), separators=(',', ':'))
print(len(out), 'files', sum(s for _, s in out) // 1048576, 'MB')
