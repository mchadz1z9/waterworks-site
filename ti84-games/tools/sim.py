"""Tiny TI-BASIC simulator used to test the games before they go on a calculator.

It supports only the subset of TI-BASIC these games use. It raises an error
for anything a real calculator would reject (bad list/matrix index, Output
off-screen, unbalanced blocks) and warns about things that would look glitchy.
The graph screen is rendered to an image so frames can be inspected.
"""
import math
import random
import re

from PIL import Image, ImageDraw, ImageFont

GW, GH = 265, 165          # TI-84 Plus CE graph area (the Evo's is larger)
HOME_ROWS, HOME_COLS = 10, 26

COLORS = {10: (0, 0, 255), 11: (255, 0, 0), 12: (0, 0, 0), 13: (255, 0, 255),
          14: (0, 158, 0), 15: (255, 140, 0), 16: (150, 75, 0), 17: (0, 0, 128),
          18: (40, 160, 255), 19: (230, 200, 0), 20: (255, 255, 255),
          21: (220, 220, 220), 22: (160, 160, 160), 23: (128, 128, 128),
          24: (80, 80, 80)}


def _inner(t):
    """Drop one closing paren of a command if it was written (TI makes it optional)."""
    d = 0
    in_s = False
    for ch in t:
        if ch == '"':
            in_s = not in_s
        elif not in_s:
            d += (ch == "(") - (ch == ")")
    return t[:-1] if d < 0 and t.endswith(")") else t


class TIError(Exception):
    pass


class Quit(Exception):
    pass


def split_statements(src):
    out = []
    for line in src.split("\n"):
        cur, in_str = "", False
        for ch in line:
            if ch == '"':
                in_str = not in_str
            if ch == ":" and not in_str:
                out.append(cur.strip())
                cur = ""
            else:
                cur += ch
        out.append(cur.strip())
    return [s for s in out if s]


IDENT = re.compile(r"randInt\(|_atan\(|√\(|rand|sub\(|sin\(|cos\(|getKey|not\(|max\(|min\(|abs\(|int\(|dim\(|and|or|"
                   r"Xmin|Xmax|Ymin|Ymax|Xscl|Yscl|L[₁₂₃₄₅₆]\(|ʟ[A-Z0-9]+\(|ʟ[A-Z0-9]+|"
                   r"\[[A-J]\]\(|\[[A-J]\]|[A-Zθ]|\"[^\"]*\"|\d*\.\d+|\d+|.", re.S)
SUB = {"₁": 1, "₂": 2, "₃": 3, "₄": 4, "₅": 5, "₆": 6}


def translate(expr):
    expr = expr.replace("tan⁻¹(", "_atan(").replace("^", "**")
    expr = expr.replace("≠", "!=").replace("≤", "<=").replace("≥", ">=").replace("⁻", "-")
    out = []
    i = 0
    toks = IDENT.findall(expr)
    for t in toks:
        if t == "=":
            out.append("==")
        elif t in ("!",) or t in ("<", ">"):
            out.append(t)
        elif t == "randInt(":
            out.append("_randInt(")
        elif t == "_atan(":
            out.append("_atan(")
        elif t == "√(":
            out.append("_sqrt(")
        elif t == "rand":
            out.append("_rand()")
        elif t in ("sin(", "cos("):
            out.append("_" + t)
        elif t == "sub(":
            out.append("_sub(")
        elif t == "getKey":
            out.append("_gk()")
        elif t in ("not(", "max(", "min(", "abs(", "int(", "dim("):
            out.append("_" + t)
        elif t in ("and", "or"):
            out.append(f" {t} ")
        elif t in ("Xmin", "Xmax", "Ymin", "Ymax", "Xscl", "Yscl"):
            out.append(f"_v['{t}']")
        elif re.fullmatch(r"L[₁₂₃₄₅₆]\(", t):
            out.append(f"_L('L{SUB[t[1]]}',")
        elif re.fullmatch(r"ʟ[A-Z0-9]+\(", t):
            out.append(f"_L('{t[1:-1]}',")
        elif re.fullmatch(r"ʟ[A-Z0-9]+", t):
            out.append(f"'{t[1:]}'")
        elif re.fullmatch(r"\[[A-J]\]\(", t):
            out.append(f"_M('{t[1]}',")
        elif re.fullmatch(r"\[[A-J]\]", t):
            out.append(f"'M{t[1]}'")
        elif re.fullmatch(r"[A-Zθ]", t):
            out.append(f"_v['{t}']")
        elif t == "{":
            out.append("[")
        elif t == "}":
            out.append("]")
        else:
            out.append(t)
    py = "".join(out)
    # "<" followed by "=" got split; fix "< ==" artefacts
    py = py.replace("<==", "<=").replace(">==", ">=").replace("!==", "!=")
    return py


class Sim:
    def __init__(self, src, keybot, max_steps=3_000_000, seed=1, hisc=None):
        self.stmts = split_statements(src)
        self.keybot = keybot
        self.max_steps = max_steps
        self.rng = random.Random(seed)
        self.v = {c: 0.0 for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZθ"}
        self.v.update(Xmin=-10, Xmax=10, Ymin=-10, Ymax=10, Xscl=1, Yscl=1)
        self.lists = {}
        if hisc is not None:
            self.lists["HISC"] = list(hisc)
        self.mats = {}
        self.home = [[" "] * HOME_COLS for _ in range(HOME_ROWS)]
        self.img = Image.new("RGB", (GW, GH), "white")
        self.draw = ImageDraw.Draw(self.img)
        self.font = ImageFont.load_default()
        self.screen = "home"
        self.keys_read = 0
        self.warnings = []
        self.snap_hook = None
        self.cache = {}
        self.labels = {s[4:]: i for i, s in enumerate(self.stmts) if s.startswith("Lbl ")}
        self._check_blocks()

    # ---------- structure ----------
    def _check_blocks(self):
        depth = []
        for i, s in enumerate(self.stmts):
            if s.startswith(("For(", "While ", "Repeat ")):
                depth.append((s, i))
            elif s == "Then":
                depth.append((s, i))
            elif s == "End":
                if not depth:
                    raise TIError(f"stray End at statement {i}")
                depth.pop()
        if depth:
            raise TIError(f"unclosed block(s): {depth[-3:]}")

    def _find_block_end(self, i, stop_at_else=False):
        """From statement i (just after an opener), find matching Else/End."""
        d = 0
        while i < len(self.stmts):
            s = self.stmts[i]
            if s.startswith(("For(", "While ", "Repeat ")) or s == "Then":
                d += 1
            elif s == "End":
                if d == 0:
                    return i
                d -= 1
            elif s == "Else" and d == 0 and stop_at_else:
                return i
            i += 1
        raise TIError("no matching End")

    # ---------- runtime helpers ----------
    def ev(self, expr):
        code = self.cache.get(expr)
        if code is None:
            py = translate(expr)
            try:
                code = compile(py, "<ti>", "eval")
            except SyntaxError as e:
                raise TIError(f"syntax error in {expr!r} -> {py!r}: {e}")
            self.cache[expr] = code
        env = dict(_v=self.v, _L=self._L, _M=self._M, _gk=self._gk,
                   _randInt=lambda a, b: float(self.rng.randint(int(a), int(b))),
                   _not=lambda x: float(not x), _rand=self.rng.random,
                   _sub=self._sub, _sin=math.sin, _atan=math.atan, _sqrt=self._sqrt, _cos=math.cos, _max=max, _min=min, _abs=abs,
                   _int=lambda x: float(math.floor(x)), _dim=self._dim)
        r = eval(code, env)
        if isinstance(r, bool):
            r = float(r)
        return r

    def _L(self, name, i):
        lst = self.lists.get(name)
        if lst is None:
            raise TIError(f"ERR:UNDEFINED list {name}")
        i = int(i)
        if i != i or not 1 <= i <= len(lst):
            raise TIError(f"ERR:INVALID DIM {name}({i}) dim={len(lst)}")
        return lst[i - 1]

    def _M(self, name, r, c):
        m = self.mats.get(name)
        if m is None:
            raise TIError(f"ERR:UNDEFINED matrix [{name}]")
        r, c = int(r), int(c)
        if not (1 <= r <= len(m) and 1 <= c <= len(m[0])):
            raise TIError(f"ERR:INVALID DIM [{name}]({r},{c})")
        return m[r - 1][c - 1]

    def _sqrt(self, x):
        if x < 0:
            raise TIError(f"ERR:NONREAL ANS sqrt({x})")
        return math.sqrt(x)

    def _sub(self, s, start, n):
        start, n = int(start), int(n)
        if start < 1 or n < 1 or start + n - 1 > len(s):
            raise TIError(f"ERR:DOMAIN sub({s!r},{start},{n})")
        return s[start - 1:start - 1 + n]

    def _dim(self, name):
        if name.startswith("M"):
            m = self.mats[name[1:]]
            return [len(m), len(m[0])]
        if name not in self.lists:
            raise TIError(f"ERR:UNDEFINED list {name}")
        return float(len(self.lists[name]))

    def _gk(self):
        self.keys_read += 1
        if self.snap_hook:
            self.snap_hook(self)
        k = self.keybot(self)
        return float(k)

    def store(self, val, target):
        t = target.strip()
        if re.fullmatch(r"[A-Zθ]", t) or t in ("Xmin", "Xmax", "Ymin", "Ymax", "Xscl", "Yscl"):
            if isinstance(val, list):
                raise TIError(f"ERR:DATA TYPE storing list into {t}")
            self.v[t] = float(val)
            return
        m = re.fullmatch(r"dim\((L[₁₂₃₄₅₆]|ʟ[A-Z0-9]+|\[[A-J]\])\)", t)
        if m:
            n = m.group(1)
            if n.startswith("["):
                r, c = int(val[0]), int(val[1])
                old = self.mats.get(n[1], [])
                self.mats[n[1]] = [[(old[i][j] if i < len(old) and j < len(old[0]) else 0.0)
                                    for j in range(c)] for i in range(r)]
            else:
                key = f"L{SUB[n[1]]}" if n.startswith("L") else n[1:]
                old = self.lists.get(key, [])
                self.lists[key] = (old + [0.0] * int(val))[:int(val)]
            return
        m = re.fullmatch(r"(L[₁₂₃₄₅₆]|ʟ[A-Z0-9]+)\((.*)\)", t)
        if m:
            n = m.group(1)
            key = f"L{SUB[n[1]]}" if n.startswith("L") else n[1:]
            i = int(self.ev(m.group(2)))
            lst = self.lists.setdefault(key, [])
            if i == len(lst) + 1:
                lst.append(float(val))
            elif 1 <= i <= len(lst):
                lst[i - 1] = float(val)
            else:
                raise TIError(f"ERR:INVALID DIM storing {key}({i})")
            return
        m = re.fullmatch(r"(L[₁₂₃₄₅₆]|ʟ[A-Z0-9]+)", t)
        if m:
            n = m.group(1)
            key = f"L{SUB[n[1]]}" if n.startswith("L") else n[1:]
            self.lists[key] = [float(x) for x in val]
            return
        m = re.fullmatch(r"\[([A-J])\]\((.*)\)", t)
        if m:
            ra, ca = self.args(m.group(2))
            r, c = int(self.ev(ra)), int(self.ev(ca))
            mat = self.mats.get(m.group(1))
            if mat is None or not (1 <= r <= len(mat) and 1 <= c <= len(mat[0])):
                raise TIError(f"ERR:INVALID DIM storing [{m.group(1)}]({r},{c})")
            mat[r - 1][c - 1] = float(val)
            return
        raise TIError(f"unknown store target {t!r}")

    def args(self, inner):
        # split top-level commas
        parts, d, cur, s = [], 0, "", False
        for ch in inner:
            if ch == '"':
                s = not s
            if not s and ch in "({[":
                d += 1
            if not s and ch in ")}]":
                d -= 1
            if ch == "," and d == 0 and not s:
                parts.append(cur)
                cur = ""
            else:
                cur += ch
        parts.append(cur)
        return parts

    def val(self, a):
        a = a.strip()
        if a.startswith('"'):
            return a.strip('"')
        return self.ev(a)

    # ---------- graphics ----------
    def to_px(self, x, y):
        xmin, xmax, ymin, ymax = self.v["Xmin"], self.v["Xmax"], self.v["Ymin"], self.v["Ymax"]
        px = round((x - xmin) / (xmax - xmin) * (GW - 1))
        py = round((ymax - y) / (ymax - ymin) * (GH - 1))
        return px, py

    def gfx(self):
        self.screen = "graph"

    def fmt(self, x):
        if isinstance(x, str):
            return x
        if float(x).is_integer():
            return str(int(x))
        return f"{x:.10g}"

    def run(self):
        st = self.stmts
        pc = 0
        stack = []
        steps = 0
        while pc < len(st):
            steps += 1
            if steps > self.max_steps:
                raise TIError("step limit hit (possible infinite loop)")
            s = st[pc]
            nxt = pc + 1
            if s.startswith("If ") :
                cond = self.ev(s[3:])
                if pc + 1 < len(st) and st[pc + 1] == "Then":
                    if cond:
                        stack.append(("if",))
                        nxt = pc + 2
                    else:
                        j = self._find_block_end(pc + 2, stop_at_else=True)
                        if st[j] == "Else":
                            stack.append(("if",))
                        nxt = j + 1
                else:
                    nxt = pc + 1 if cond else pc + 2
            elif s == "Else":
                # reached Else while running the true branch: skip to End
                j = self._find_block_end(pc + 1)
                stack.pop()
                nxt = j + 1
            elif s.startswith("For("):
                a = self.args(_inner(s[4:]))
                var = a[0].strip()
                start, end = self.ev(a[1]), self.ev(a[2])
                step = self.ev(a[3]) if len(a) > 3 else 1
                self.v[var] = float(start)
                if (step > 0 and start > end) or (step < 0 and start < end):
                    nxt = self._find_block_end(pc + 1) + 1
                else:
                    stack.append(("for", pc, var, end, step))
            elif s.startswith("While "):
                if self.ev(s[6:]):
                    stack.append(("while", pc))
                else:
                    nxt = self._find_block_end(pc + 1) + 1
            elif s.startswith("Repeat "):
                stack.append(("repeat", pc))
            elif s == "End":
                if not stack:
                    raise TIError("End with empty stack")
                top = stack[-1]
                if top[0] == "if":
                    stack.pop()
                elif top[0] == "for":
                    _, p, var, end, step = top
                    self.v[var] += step
                    if (step > 0 and self.v[var] <= end) or (step < 0 and self.v[var] >= end):
                        nxt = p + 1
                    else:
                        stack.pop()
                elif top[0] == "while":
                    stack.pop()
                    nxt = top[1]
                elif top[0] == "repeat":
                    if self.ev(st[top[1]][7:]):
                        stack.pop()
                    else:
                        nxt = top[1] + 1
            elif s.startswith("Lbl "):
                pass
            elif s.startswith("Goto "):
                if stack:
                    self.warnings.append(f"Goto inside block at {pc}: memory leak")
                nxt = self.labels[s[5:]] + 1
            elif "→" in s and not s.startswith(("Output(", "Text(", "Disp")):
                e, t = s.rsplit("→", 1)
                self.store(self.ev(e), t)
            else:
                self.command(s)
            pc = nxt
        return steps

    def command(self, s):
        if s in ("FnOff", "PlotsOff", "AxesOff", "GridOff", "LabelOff", "CoordOff", "AxesOn", "Radian"):
            return
        if s == "ClrHome":
            self.home = [[" "] * HOME_COLS for _ in range(HOME_ROWS)]
            self.screen = "home"
            return
        if s == "ClrDraw":
            self.draw.rectangle([0, 0, GW, GH], fill="white")
            self.gfx()
            return
        if s.startswith("SetUpEditor "):
            self.lists.setdefault(s.split()[1], [])
            return
        if s.startswith("DelVar "):
            for n in re.findall(r"\[([A-J])\]", s):
                self.mats.pop(n, None)
            return
        if s.startswith("Disp "):
            return
        if s.startswith("Fill("):
            a = self.args(_inner(s[5:]))
            v = self.ev(a[0])
            tgt = a[1].strip()
            if tgt.startswith("L"):
                key = f"L{SUB[tgt[1]]}"
                self.lists[key] = [float(v)] * len(self.lists[key])
                return
            n = tgt[1]
            for row in self.mats[n]:
                for j in range(len(row)):
                    row[j] = v
            return
        if s.startswith("Output("):
            a = self.args(_inner(s[7:]))
            r, c = int(self.ev(a[0])), int(self.ev(a[1]))
            text = self.fmt(self.val(",".join(a[2:])))
            if not (1 <= r <= HOME_ROWS and 1 <= c <= HOME_COLS):
                raise TIError(f"ERR:DOMAIN Output({r},{c})")
            if c + len(text) - 1 > HOME_COLS:
                self.warnings.append(f"Output wraps: {s} -> {text!r}")
            self.screen = "home"
            for k, ch in enumerate(text):
                pos = (r - 1) * HOME_COLS + (c - 1) + k
                if pos < HOME_ROWS * HOME_COLS:
                    self.home[pos // HOME_COLS][pos % HOME_COLS] = ch
            return
        if s.startswith("Text("):
            a = self.args(_inner(s[5:]))
            r, c = int(self.ev(a[0])), int(self.ev(a[1]))
            text = "".join(self.fmt(self.val(x)) for x in a[2:])
            if r < 0 or c < 0 or r > GH - 13:
                raise TIError(f"ERR:DOMAIN Text({r},{c})")
            if c + 6 * len(text.rstrip()) > GW:
                self.warnings.append(f"Text runs off screen: {text!r} at col {c}")
            self.gfx()
            w = 6 * len(text)
            self.draw.rectangle([c, r, c + w, r + 11], fill="white")
            self.draw.text((c, r), text, fill="black", font=self.font)
            return
        if s.startswith("Line("):
            a = [self.ev(x) for x in self.args(_inner(s[5:]))]
            erase = len(a) >= 5 and a[4] == 0
            color = "white" if erase else COLORS.get(int(a[5]) if len(a) >= 6 else 10, (0, 0, 255))
            p1, p2 = self.to_px(a[0], a[1]), self.to_px(a[2], a[3])
            self.gfx()
            self.draw.line([p1, p2], fill=color)
            return
        if s.startswith(("Pt-On(", "Pt-Off(")):
            on = s.startswith("Pt-On(")
            a = [self.ev(x) for x in self.args(_inner(s[s.index("(") + 1:]))]
            px, py = self.to_px(a[0], a[1])
            mark = int(a[2]) if len(a) > 2 else 1
            color = COLORS.get(int(a[3]), (0, 0, 255)) if (on and len(a) > 3) else ("black" if on else "white")
            self.gfx()
            if mark == 2:
                self.draw.rectangle([px - 1, py - 1, px + 1, py + 1], fill=color)
            elif mark == 3:
                self.draw.line([(px - 1, py), (px + 1, py)], fill=color)
                self.draw.line([(px, py - 1), (px, py + 1)], fill=color)
            else:
                self.draw.point((px, py), fill=color)
            return
        if s.startswith("Menu(") or s.startswith("prgm"):
            raise Quit()
        raise TIError(f"unknown command {s!r}")

    def home_text(self):
        return "\n".join("".join(r) for r in self.home)
