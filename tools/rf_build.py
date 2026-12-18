#!/usr/bin/env python3
"""Build the soundtrack and timing file for a Rival Force episode.

Voices: Piper text-to-speech with the LibriTTS-R voice (CC BY 4.0).
Music and sound effects are made right here with numpy (no samples).
Output: rink-rivals/rf/ep1.mp3 and rink-rivals/rf/ep1.json
  json = {dur, m:{marker:time}, lines:[{w:who, x:text, a:start, b:end, e:mouth-string}]}

usage: PIPER=/path/to/piper MODEL=/path/to/en_US-libritts_r-medium.onnx python3 tools/rf_build.py
"""
import os, sys, json, subprocess, tempfile, wave
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'rink-rivals', 'rf')
PIPER = os.environ.get('PIPER', 'piper')
MODEL = os.environ['MODEL']
rng = np.random.default_rng(7)

# who: (speaker id, length scale, pitch factor, extra)
CAST = {
  'narr':    (200, 2.0, 1.0, ''),
  'gk':      (50, 1.52, 0.82, 'crush'),
  'mia':     (150, 1.34, 1.06, ''),
  'zip':     (100, 1.17, 1.03, ''),
  'boulder': (800, 1.9, 0.86, ''),
  'spark':   (33, 1.41, 1.0, ''),
  'nova':    (3, 1.7, 0.95, ''),
  'myst':    (400, 1.9, 0.78, 'robot'),
}

# ---- Episode 1 script -------------------------------------------------------
# ('m',name) marker | ('w',sec) wait | ('l',who,text[,pause][,fx]) line | ('s',sfx,offset) | ('mu',mood)
EP1 = [
  ('mu','logo'), ('m','logo'), ('s','sting',0.3), ('w',6.0),
  ('mu','city'), ('m','city'), ('w',1.2),
  ('l','narr',"Volt City. The brightest city in the world."),
  ('l','narr',"And every light in it runs on one amazing thing... the Arcade Core.",0.8),
  ('w',1.2),
  ('mu','villain'), ('m','gkArrive'), ('s','glitch',0), ('s','glitch',0.7), ('w',2.6),
  ('l','gk',"Bright city. Shiny city. So... boring."),
  ('l','gk',"Let's see how it looks... glitched!"),
  ('m','grab'), ('s','zap',0.2), ('s','glitch',0.6), ('s','boom',1.3), ('s','glitch',1.6), ('w',3.4),
  ('m','street'), ('w',1.0),
  ('l','mia',"Whoa... the whole city is glitching!"),
  ('m','cubeFall'), ('s','whoosh',0), ('w',1.0),
  ('m','zipSave'), ('s','dash',0), ('s','boom',0.35), ('w',1.6),
  ('l','zip',"Gotcha! Rule number one in Volt City... always look up."),
  ('l','mia',"You're Zip! You're so fast!"),
  ('l','zip',"Faster than his Wi-Fi. Stay right here!",0.5),
  ('mu','action'), ('m','zipVsGk'), ('s','dash',0.1), ('s','dash',1.1), ('s','dash',2.1), ('w',3.2),
  ('l','gk',"A speedy little bug. Let's lag you out!"),
  ('m','lagBeam'), ('s','zap',0), ('s','glitch',0.35), ('w',1.4),
  ('l','zip',"Hey! Did... I... just... buffer?",0.5,'stutter'),
  ('m','boulderLand'), ('s','whoosh',0), ('s','boom',0.9), ('s','rumble',0.9), ('w',2.6),
  ('l','boulder',"Nobody pauses my friends."),
  ('m','punch'), ('s','punch',0.45), ('s','glitch',0.6), ('w',1.6),
  ('l','gk',"Big rock. Big problem? No... big target."),
  ('m','sparkArrive'), ('s','jet',0), ('w',2.4),
  ('l','spark',"Drones, scan him!"),
  ('m','scan'), ('s','scan',0), ('w',1.8),
  ('l','spark',"Found it! His power is coming from the Arcade Core... in his crown!"),
  ('l','boulder',"So we take the crown."),
  ('l','spark',"We take the crown.",0.4),
  ('m','army'), ('s','glitch',0), ('s','glitch',0.5), ('s','glitch',1.0),
  ('l','gk',"Minions! Delete them!"),
  ('m','brawl'), ('s','punch',0.5), ('s','zap',1.2), ('s','punch',1.9), ('s','dash',2.6), ('s','punch',3.3), ('s','zap',4.0), ('s','boom',4.6), ('w',5.6),
  ('l','spark',"There are too many of them!",0.4),
  ('mu','hero'), ('m','novaArrive'), ('s','whoosh',0), ('s','boom',1.7), ('s','rumble',1.7), ('w',3.2),
  ('l','nova',"Then let's even the odds."),
  ('m','sweep'), ('s','slash',0), ('s','boom',0.45), ('s','glitch',0.6), ('w',2.6),
  ('l','zip',"Show-off."),
  ('l','nova',"You're welcome.",0.6),
  ('l','nova',"Zip, keep him busy. Boulder, hold the ground. Spark, get ready to catch the Core."),
  ('l','nova',"On my signal."),
  ('l','zip',"Got it!",0.15), ('l','boulder',"Ready.",0.15), ('l','spark',"Drones ready!",0.3),
  ('mu','action2'), ('m','final'), ('s','dash',0), ('s','dash',0.8), ('s','dash',1.6), ('s','dash',2.4), ('w',3.4),
  ('m','slam'), ('s','boom',0.3), ('s','rumble',0.3), ('w',1.6),
  ('l','nova',"Now!",0.1),
  ('m','beam'), ('s','slash',0), ('s','zap',0.1), ('s','boom',0.8), ('w',2.2),
  ('m','catch'), ('s','powerup',0.4), ('w',2.0),
  ('mu','triumph'), ('m','restore'), ('s','powerup',0), ('w',2.2),
  ('l','gk',"No! My Core!"),
  ('l','gk',"This isn't over, heroes. Every game... has a level two!"),
  ('m','gkGone'), ('s','portal',0), ('w',2.6),
  ('mu','calm'), ('m','roof'), ('w',1.6),
  ('l','spark',"Core's safe. The city's back online."),
  ('l','boulder',"We make a pretty good team."),
  ('l','nova',"Volt City has four new heroes now."),
  ('l','zip',"Every team needs a name!"),
  ('l','nova',"Then we'll be... Rival Force.",0.5),
  ('l','zip',"Ooh. I like it.",0.6),
  ('mu','theme'), ('m','title'), ('s','boom',0), ('s','sting',0.1), ('w',6.5),
  ('m','credits'), ('w',13.0),
  ('mu','eerie'), ('m','post'), ('w',3.2),
  ('l','myst',"Level two... loading.",0.5),
  ('w',3.2), ('m','end'), ('w',1.2),
]

# ---- audio helpers ----------------------------------------------------------
def tts(who, text):
    sp, ls, pf, extra = CAST[who]
    with tempfile.TemporaryDirectory() as d:
        raw = os.path.join(d, 'a.wav'); fx = os.path.join(d, 'b.wav')
        subprocess.run([PIPER, '-m', MODEL, '-s', str(sp), '--length-scale', str(ls), '--sentence-silence', '0.3', '-f', raw],
                       input=text.encode(), check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        af = []
        if pf != 1.0:
            af.append(f'asetrate=22050*{pf},aresample=22050,atempo={1/pf:.4f}')
        af.append('highpass=f=70')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', ','.join(af), '-ar', str(SR), '-ac', '1', fx], check=True)
        w = wave.open(fx); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    if extra == 'crush':   # villain: a little bit-crush + ring buzz
        q = np.round(x * 24) / 24; t = np.arange(len(x)) / SR
        x = 0.7 * x + 0.3 * q * (0.6 + 0.4 * np.sin(2 * np.pi * 55 * t))
    if extra == 'robot':
        t = np.arange(len(x)) / SR; x = x * (0.55 + 0.45 * np.sin(2 * np.pi * 70 * t))
    # trim silence at the ends
    a = np.abs(x) > 0.01
    if a.any():
        i0 = max(0, np.argmax(a) - int(0.03 * SR)); i1 = min(len(x), len(x) - np.argmax(a[::-1]) + int(0.06 * SR)); x = x[i0:i1]
    return x / max(1e-3, np.abs(x).max()) * 0.9

def stutter(x):
    """the 'buffering' joke: repeat small chunks every ~0.35s"""
    out = []; n = int(0.35 * SR); c = int(0.09 * SR); i = 0
    while i < len(x):
        seg = x[i:i + n]; out.append(seg)
        if i + n < len(x) and rng.random() < 0.6:
            out.append(seg[-c:]); out.append(seg[-c:])
        i += n
    return np.concatenate(out)

def env(n, a=0.005, r=0.2):
    e = np.ones(n); na = min(n, int(a * SR)); nr = min(n - na, int(r * SR))
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[n - nr:] = np.linspace(1, 0, nr) ** 2
    return e

def lp(x, cut):
    """simple one-pole low-pass (cut may be an array)"""
    a = np.clip(2 * np.pi * np.asarray(cut, dtype=np.float64) / SR, 0, 1)
    y = np.zeros_like(x); s = 0.0
    if np.ndim(a) == 0:
        from scipy.signal import lfilter
        return lfilter([a], [1, a - 1], x)
    else:
        for i in range(len(x)): s += a[i] * (x[i] - s); y[i] = s
    return y

def noise(n): return rng.uniform(-1, 1, n)

def saw(f, n, ph=0.0):
    t = np.arange(n) / SR; return 2 * ((f * t + ph) % 1) - 1

def sfx(kind):
    if kind == 'boom':
        n = int(1.6 * SR); t = np.arange(n) / SR; f = 30 + 90 * np.exp(-t * 9)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2) + lp(noise(n), 900) * np.exp(-t * 5) * 1.6
        return x * 0.9
    if kind == 'rumble':
        n = int(2.2 * SR); t = np.arange(n) / SR; return lp(noise(n), 120) * 6 * np.exp(-t * 1.6)
    if kind == 'whoosh':
        n = int(1.2 * SR); t = np.arange(n) / SR; cut = 300 + 3500 * np.sin(np.pi * t / t[-1]) ** 2
        return lp(noise(n), cut) * np.sin(np.pi * t / t[-1]) * 1.4
    if kind == 'dash':
        n = int(0.55 * SR); t = np.arange(n) / SR; cut = 5000 * np.exp(-t * 4) + 400
        z = lp(noise(n), cut) * np.exp(-t * 5); crack = noise(n) * (rng.random(n) < 0.004) * np.exp(-t * 6)
        return (z * 1.5 + crack * 0.8 + 0.3 * np.sin(2 * np.pi * (900 - 600 * t) * t) * np.exp(-t * 6))
    if kind == 'zap':
        n = int(0.7 * SR); t = np.arange(n) / SR; f = 1400 * np.exp(-t * 3) + 120
        return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.35 * np.exp(-t * 3.5) + lp(noise(n), 3000) * 0.3 * np.exp(-t * 6)
    if kind == 'glitch':
        n = int(0.6 * SR); out = np.zeros(n); i = 0
        while i < n:
            L = int(rng.uniform(0.015, 0.06) * SR); f = rng.choice([180, 330, 660, 990, 1500, 2200])
            seg = np.sign(np.sin(2 * np.pi * f * np.arange(L) / SR)) * rng.uniform(0.2, 0.5)
            if rng.random() < 0.3: seg = noise(L) * 0.4
            out[i:i + L] = seg[:max(0, min(L, n - i))]; i += L + int(rng.uniform(0, 0.03) * SR)
        return out * env(n, 0.002, 0.1)
    if kind == 'punch':
        n = int(0.4 * SR); t = np.arange(n) / SR
        return np.sin(2 * np.pi * (140 * np.exp(-t * 20) + 50) * t) * np.exp(-t * 14) + lp(noise(n), 2500) * np.exp(-t * 30) * 1.2
    if kind == 'jet':
        n = int(2.6 * SR); t = np.arange(n) / SR; cut = 700 + 500 * np.sin(t * 3)
        return lp(noise(n), cut) * 2.2 * env(n, 0.4, 0.8)
    if kind == 'scan':
        n = int(1.6 * SR); t = np.arange(n) / SR
        return (np.sin(2 * np.pi * (600 + 500 * np.sin(2 * np.pi * 2.5 * t)) * t) * 0.25 + np.sin(2 * np.pi * 1800 * t) * 0.08 * (np.sin(2 * np.pi * 8 * t) > 0)) * env(n, 0.05, 0.3)
    if kind == 'slash':
        n = int(1.0 * SR); t = np.arange(n) / SR; f = 220 + 1600 * np.exp(-t * 5)
        tone = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in (1, 2, 3))
        return tone * 0.35 * np.exp(-t * 3) + lp(noise(n), 6000 * np.exp(-t * 4) + 300) * 0.9 * np.exp(-t * 7)
    if kind == 'powerup':
        n = int(1.8 * SR); t = np.arange(n) / SR; f = 220 * 2 ** (t * 1.6)
        return sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in (1, 1.5, 2)) * 0.25 * env(n, 0.05, 0.6)
    if kind == 'portal':
        n = int(2.6 * SR); t = np.arange(n) / SR; f = 90 + 60 * np.sin(2 * np.pi * 0.8 * t)
        return (saw(1, n) * 0 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6 + lp(noise(n), 400 + 2000 * (t / t[-1])) * 1.2) * env(n, 0.3, 1.0)
    if kind == 'sting':
        n = int(2.5 * SR); t = np.arange(n) / SR; out = np.zeros(n)
        for f in (130.8, 196, 261.6, 329.6, 392):
            out += lp(saw(f, n) + saw(f * 1.006, n), 2500 * np.exp(-t * 1.2) + 300) * 0.08
        return out * env(n, 0.01, 1.2) + np.sin(2 * np.pi * 50 * t) * np.exp(-t * 4) * 0.6
    raise ValueError(kind)

# ---- music ------------------------------------------------------------------
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
MOODS = {  # (chord roots as midi, chord type, bpm, drums 0-2, lead)
  'logo':    ([48], 'maj', 90, 0, 0),
  'city':    ([48, 45, 41, 43], 'maj', 84, 0, 0),
  'villain': ([45, 46, 45, 44], 'min', 96, 1, 0),
  'action':  ([45, 41, 43, 45], 'min', 132, 2, 0),
  'hero':    ([48, 43, 45, 41], 'maj', 120, 1, 1),
  'action2': ([45, 41, 48, 43], 'min', 140, 2, 1),
  'triumph': ([48, 43, 41, 43], 'maj', 110, 1, 1),
  'calm':    ([48, 45, 41, 43], 'maj', 80, 0, 0),
  'theme':   ([48, 43, 45, 41], 'maj', 120, 2, 1),
  'eerie':   ([45, 46], 'min', 70, 0, 0),
}
HERO_MOTIF = [(0, 1), (7, 1), (12, 2), (11, 0.5), (12, 0.5), (14, 1), (12, 3)]

def chord(root, kind):
    return [root, root + (4 if kind == 'maj' else 3), root + 7, root + 12]

def music_section(mood, dur):
    roots, kind, bpm, drums, lead = MOODS[mood]
    n = int(dur * SR); out = np.zeros((n, 2)); beat = 60 / bpm; bar = beat * 4
    t_all = np.arange(n) / SR
    nb = int(np.ceil(dur / bar))
    for b in range(nb):
        i0 = int(b * bar * SR); i1 = min(n, int((b + 1) * bar * SR) + int(0.3 * SR))
        if i0 >= n: break
        L = i1 - i0; t = np.arange(L) / SR; r = roots[b % len(roots)]
        pad = np.zeros(L)
        for k, m in enumerate(chord(r, kind)):
            f = NOTE(m + 12)
            pad += (saw(f, L, k * 0.13) + saw(f * 1.004, L, k * 0.37)) * 0.5
        pad = lp(pad, 900 if drums < 2 else 1400) * env(L, 0.35, 0.5) * 0.05
        bass = np.zeros(L)
        steps = 8 if drums == 2 else 4
        for s in range(steps):
            j = int(s * bar / steps * SR); Lb = int(bar / steps * SR * 0.9)
            if j + Lb > L: break
            tb = np.arange(Lb) / SR
            bass[j:j + Lb] += (np.sin(2 * np.pi * NOTE(r - 12) * tb) + 0.3 * saw(NOTE(r - 12), Lb)) * np.exp(-tb * 3) * 0.16
        out[i0:i1, 0] += pad + bass; out[i0:i1, 1] += np.roll(pad, 220) + bass
        if lead and b % 4 == 0:   # hero motif every 4 bars
            j = 0
            for iv, ln in HERO_MOTIF:
                Ln = int(ln * beat * SR)
                if i0 + j + Ln > n: break
                tb = np.arange(Ln) / SR; f = NOTE(r + 12 + iv)
                tone = lp(saw(f, Ln) + saw(f * 1.003, Ln), 2200) * env(Ln, 0.03, 0.15) * 0.07
                out[i0 + j:i0 + j + Ln, 0] += tone; out[i0 + j:i0 + j + Ln, 1] += tone; j += Ln
    if drums:
        nbeat = int(dur / beat)
        for k in range(nbeat):
            j = int(k * beat * SR)
            if j >= n: break
            if k % 2 == 0 or drums == 2:
                L = min(n - j, int(0.35 * SR)); tb = np.arange(L) / SR
                kick = np.sin(2 * np.pi * (45 + 80 * np.exp(-tb * 25)) * tb) * np.exp(-tb * 9) * 0.5
                out[j:j + L] += kick[:, None]
            if k % 2 == 1:
                L = min(n - j, int(0.25 * SR)); tb = np.arange(L) / SR
                sn = lp(noise(L), 3500) * np.exp(-tb * 16) * 0.28 + np.sin(2 * np.pi * 190 * tb) * np.exp(-tb * 20) * 0.15
                out[j:j + L] += sn[:, None]
            if drums == 2:
                for h in (0, 0.5):
                    jh = j + int(h * beat * SR); L = min(n - jh, int(0.05 * SR))
                    if L > 0:
                        hh = (noise(L) - lp(noise(L), 6000)) * np.exp(-np.arange(L) / SR * 60) * 0.12
                        out[jh:jh + L] += hh[:, None]
    fade = int(min(0.8, dur / 3) * SR)
    out[:fade] *= np.linspace(0, 1, fade)[:, None]; out[n - fade:] *= np.linspace(1, 0, fade)[:, None]
    return out

# ---- build ------------------------------------------------------------------
def build(beats, name):
    t = 0.0; marks = {}; lines = []; sfxs = []; moods = []
    for b in beats:
        k = b[0]
        if k == 'm': marks[b[1]] = round(t, 3)
        elif k == 'w': t += b[1]
        elif k == 'mu': moods.append((t, b[1]))
        elif k == 's': sfxs.append((t + b[2], b[1]))
        elif k == 'l':
            who, text = b[1], b[2]; pause = b[3] if len(b) > 3 else 0.35; fx = b[4] if len(b) > 4 else ''
            print(f'  {who:8s} {text}', file=sys.stderr)
            x = tts(who, text)
            if fx == 'stutter': x = stutter(x)
            lines.append({'w': who, 'x': text, 'a': round(t, 3), 'audio': x})
            t += len(x) / SR + pause
    dur = t
    n = int(dur * SR) + SR; mix = np.zeros((n, 2)); voice = np.zeros(n)
    for L in lines:
        i = int(L['a'] * SR); x = L.pop('audio'); voice[i:i + len(x)] += x
        L['b'] = round(L['a'] + len(x) / SR, 3)
        # mouth: loudness every 1/30 s as digits 0-9
        hop = SR // 30; m = []
        for j in range(0, len(x), hop):
            r = np.sqrt(np.mean(x[j:j + hop] ** 2)); m.append(min(9, int(r * 38)))
        L['e'] = ''.join(map(str, m))
    # music, ducked under the voices
    moods.append((dur + 1, None))
    for (t0, md), (t1, _) in zip(moods, moods[1:]):
        if md is None: continue
        sec = music_section(md, t1 - t0 + 0.6); i = int(t0 * SR); j = min(n, i + len(sec)); mix[i:j] += sec[:j - i]
    act = np.convolve((np.abs(voice) > 0.02).astype(float), np.ones(int(0.25 * SR)) / int(0.25 * SR), 'same')
    duck = 1 - 0.55 * np.clip(act * 3, 0, 1); mix *= duck[:, None]
    for tt, kind in sfxs:
        x = sfx(kind) * 0.55; i = int(tt * SR); j = min(n, i + len(x)); pan = rng.uniform(-0.3, 0.3)
        mix[i:j, 0] += x[:j - i] * (1 - pan); mix[i:j, 1] += x[:j - i] * (1 + pan)
    mix[:, 0] += voice * 0.95; mix[:, 1] += voice * 0.95
    mix = np.tanh(mix * 1.1) * 0.92
    mix = mix[:int((dur + 0.5) * SR)]
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        wv = os.path.join(d, 'm.wav'); w = wave.open(wv, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes()); w.close()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wv, '-codec:a', 'libmp3lame', '-b:a', '128k', os.path.join(OUT, name + '.mp3')], check=True)
    json.dump({'dur': round(dur, 3), 'm': marks, 'lines': lines}, open(os.path.join(OUT, name + '.json'), 'w'), separators=(',', ':'))
    print(f'{name}: {dur:.1f}s, {len(lines)} lines', file=sys.stderr)

if __name__ == '__main__':
    build(EP1, 'ep1')
