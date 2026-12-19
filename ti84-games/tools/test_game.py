"""Run a game in the simulator with a bot player and save screenshots.

usage: python3 test_game.py NAME [runs]
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from sim import Sim, TIError, Quit  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..")


def bot_skyhop3(rng, limit):
    """Steers toward the cloud it should land on next, with some mistakes."""
    def bot(s):
        if s.keys_read > limit:
            return 45
        v = s.v
        if v["R"] != 0 or "L4" not in s.lists or len(s.lists.get("L4", [])) != 10:
            return 105 if rng.random() < 0.3 else 0
        if rng.random() < 0.08:
            return rng.choice([0, 24, 26])
        X, Y, V = v["X"], v["Y"], v["V"]
        L1, L2, L3, L4 = (s.lists[k] for k in ("L1", "L2", "L3", "L4"))
        best = None
        for i in range(10):
            if L4[i] < 0:
                continue
            y = L2[i]
            ok = (y > Y + 2) if V > 0 else (y <= Y)
            if ok and (best is None or abs(y - Y) < abs(L2[best] - Y)):
                best = i
        if best is None:
            return 0
        cx = L1[best] + L3[best] / 2
        return 26 if cx > X + 3 else 24 if cx < X - 3 else 0
    return bot


def bot_tower(rng, limit):
    """Drops when the block lines up (sometimes a step early or late)."""
    def bot(s):
        if s.keys_read > limit:
            return 45
        v = s.v
        if v["R"] != 0 or len(s.lists.get("L1", [])) == 0:
            return rng.choice([92, 93, 105, 0])
        if v["Q"] == 0 and rng.random() < 0.01:
            return 31
        if v["P"] == 0 and rng.random() < 0.6:
            return 21
        if abs(v["P"]) <= 2 * v["V"] and rng.random() < 0.15:
            return 105
        return 0
    return bot


def bot_penguin(rng, limit):
    """Steers away from the nearest block/snowman and toward fish."""
    def bot(s):
        if s.keys_read > limit:
            return 45
        v = s.v
        if v["R"] != 0 or len(s.lists.get("L3", [])) != 16:
            return rng.choice([92, 93, 105, 0])
        if rng.random() < 0.1:
            return rng.choice([0, 24, 26])
        T, S = v["T"], v["S"]
        target, danger = 0.0, None
        for i in range(16):
            g = s.lists["L3"][i]
            a = s.lists["L1"][i] - S
            if g and 0 < a < 14:
                if g in (2, 3) and (danger is None or a < danger[0]):
                    danger = (a, s.lists["L2"][i])
                if g == 1:
                    target = s.lists["L2"][i]
        if danger and abs(danger[1] - target) < 0.5:
            target = danger[1] + (0.9 if danger[1] < 0.2 else -0.9)
        return 26 if target > T + 0.1 else 24 if target < T - 0.1 else 0
    return bot


def bot_bowl(rng, limit):
    """Picks a mode, nudges/aims a bit, picks a hook, rolls at a random power."""
    want = {"w": 0.7}

    def bot(s):
        if s.keys_read > limit:
            return 45
        r = rng.random()
        if r < 0.03:
            return rng.choice([92, 93, 94, 105])
        if r < 0.10:
            return rng.choice([24, 26, 25, 34, 92, 93, 94])
        if abs(s.v["W"] - want["w"]) < 0.04 and rng.random() < 0.5:
            want["w"] = rng.uniform(0.3, 1.0)
            return 21
        return 0
    return bot


BOTS = {"BOWLING": bot_bowl, "SKYHOP": bot_skyhop3, "TOWER3D": bot_tower, "PENGUIN": bot_penguin}


def run(name, runs=5, limit=3000):
    src = open(os.path.join(ROOT, "src", name + ".txt"), encoding="utf-8").read()
    os.makedirs(os.path.join(ROOT, "screenshots"), exist_ok=True)
    scores = []
    for seed in range(runs):
        rng = random.Random(seed)
        sim = Sim(src, BOTS[name](rng, limit), seed=seed)
        shots = {40, 300, 900, 2000}

        def hook(s, seed=seed):
            if seed == 0 and s.keys_read in shots:
                s.img.resize((530, 330), 0).save(
                    os.path.join(ROOT, "screenshots", f"{name}_{s.keys_read}.png"))
        sim.snap_hook = hook
        try:
            steps = sim.run()
        except Quit:
            steps = -1
        scores.append(sim.lists.get("HISC", [0] * 6))
        print(f"seed {seed}: ok, {steps} statements, {sim.keys_read} key reads, "
              f"HISC={sim.lists.get('HISC')}")
        for w in sorted(set(sim.warnings)):
            print("   WARN", w)
    return scores


if __name__ == "__main__":
    run(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 5)
