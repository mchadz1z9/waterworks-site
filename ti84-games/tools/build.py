"""Turn src/*.txt TI-BASIC into calculator .8xp files in build/."""
import glob, os, sys
from tivars.types import TIProgram

ROOT = os.path.join(os.path.dirname(__file__), "..")
names = sys.argv[1:] or sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(ROOT, "src", "*.txt")))
for name in names:
    src = open(os.path.join(ROOT, "src", name + ".txt"), encoding="utf-8").read().strip("\n")
    p = TIProgram(name=name)
    p.load_string(src)
    assert p.string().replace(" ", "") == src.replace(" ", ""), f"{name}: round-trip mismatch"
    out = os.path.join(ROOT, "build", name + ".8xp")
    p.save(out)
    print(f"{name:9s} {os.path.getsize(out):6d} bytes -> build/{name}.8xp")
