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


BOTS = {"SKYHOP": bot_skyhop3, "TOWER3D": bot_tower}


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
