#!/usr/bin/env python3
"""Synthesise the walkthrough soundtrack and mux it into public/walkthrough.mp4.

Everything is generated here (Python stdlib only): a 90 BPM hip-hop beat and
sound effects placed from CUES, which mirror the GSAP calls in video/index.html.
If the timeline changes, change CUES to match.

    python3 video/audio/make_audio.py            # from the repository root

Needs ffmpeg on PATH. The video stream is copied, never re-encoded.
"""
import array, json, math, os, random, re, shutil, struct, subprocess, sys, tempfile, wave

SR = 48000
DUR = 78.0
N = int(SR * DUR)
BEAT_GAIN = 0.5  # the beat sits about 6 dB under the effects
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VIDEO = os.path.join(ROOT, "public", "walkthrough.mp4")

# ---------------------------------------------------------------- cue list
# Mirrors video/index.html. type(sel, text, t, cps): character k appears at
# t + (k - 0.5) / cps. go(p, to, t, d): the click lands at t + d + 0.03.
def go(t, d=0.45):
    return round(t + d + 0.03, 3)

CUES = {
    "scenes": [6, 14, 22, 30, 38, 46, 54, 63, 71],  # section data-start values
    "typing": [  # (start, text, chars per second, pan)
        (6.7, "alice+clerk_test@example.com", 24, 0.0),
        (14.5, "Q3 launch plan", 20, 0.0),
        (16.0, "We ship the editor on Friday.", 26, 0.0),
        (18.6, "Real-time co-editing", 28, 0.0),
        (18.6 + 20 / 28 + 0.08, "Comments and history", 28, 0.0),
        (18.6 + 2 * (20 / 28 + 0.08), "Sharing by role", 28, 0.0),
        (23.5, " Launch notes go out Monday.", 11, -0.35),  # Alice
        (23.8, "Faster first paint", 8.5, 0.35),            # Bob, at the same time
        (31.6, "bob", 10, 0.0),
        (40.55, "Can we move this to Thursday?", 26, 0.2),
        (47.05, "Before review", 24, 0.2),
    ],
    "clicks": [
        go(max(6.7 + 28 / 24, 7.6) + 0.05),                                       # s2 Continue
        go(15.0, 0.5), go(17.15), go(18.1, 0.4),                                  # s3 H1, B, list
        go(31.0), go(32.25), 33.45, go(33.7, 0.4), go(34.6), 35.85, go(36.15),    # s5 sharing
        go(40.0), go(41.8),                                                       # s6 comments
        go(46.5), go(47.7, 0.4), go(48.8), go(50.5, 0.4), go(51.6, 0.35),         # s7 history
        go(54.4), go(56.4, 0.4), go(57.3, 0.4), go(58.7, 0.4), go(59.6, 0.3),     # s8 import/export
        go(60.75, 0.35), go(61.4, 0.35), go(62.05, 0.3),
        go(63.5), go(64.4, 0.35), go(66.8, 0.35),                                 # s9 themes
    ],
}

# ---------------------------------------------------------------- dsp helpers
rnd = random.Random(20261208)
TAU = 2 * math.pi

def zeros(n):
    return array.array("d", bytes(8 * n))

def lp(x, fc):
    a = 1 - math.exp(-TAU * fc / SR); y = 0.0; out = array.array("d", x)
    for i in range(len(out)):
        y += a * (out[i] - y); out[i] = y
    return out

def hp(x, fc):
    l = lp(x, fc)
    return array.array("d", (a - b for a, b in zip(x, l)))

def noise(n):
    g = rnd.uniform
    return array.array("d", (g(-1, 1) for _ in range(n)))

def bp_sweep(x, f0, f1, q=1.2):
    """State-variable band-pass whose centre glides exponentially f0 -> f1."""
    low = band = 0.0; out = array.array("d", x); n = len(x)
    for i in range(n):
        fc = f0 * (f1 / f0) ** (i / n)
        f = 2 * math.sin(math.pi * min(fc, SR / 6) / SR)
        high = x[i] - low - band / q
        band += f * high; low += f * band
        out[i] = band
    return out

class Bus:
    def __init__(self):
        self.l = zeros(N); self.r = zeros(N)
    def put(self, t, buf, gain=1.0, pan=0.0):
        i0 = int(round(t * SR))
        gl = gain * math.cos((pan + 1) * math.pi / 4); gr = gain * math.sin((pan + 1) * math.pi / 4)
        L, R = self.l, self.r
        for k, v in enumerate(buf):
            i = i0 + k
            if 0 <= i < N:
                L[i] += v * gl; R[i] += v * gr
    def put_lr(self, t, bl, br, gain=1.0):
        i0 = int(round(t * SR)); L, R = self.l, self.r
        for k in range(len(bl)):
            i = i0 + k
            if 0 <= i < N:
                L[i] += bl[k] * gain; R[i] += br[k] * gain

# ---------------------------------------------------------------- drums & keys
def kick():
    n = int(0.42 * SR); out = zeros(n); ph = 0.0
    for i in range(n):
        t = i / SR
        f = 46 + 84 * math.exp(-t * 28)
        ph += TAU * f / SR
        out[i] = math.sin(ph) * math.exp(-t * 7.5) + 0.35 * math.exp(-t * 300) * math.sin(ph * 3)
    return out

def snare():
    n = int(0.32 * SR)
    nz = hp(lp(noise(n), 6500), 900)
    out = zeros(n)
    for i in range(n):  # clap: three quick bursts, then a tail, plus a little body
        t = i / SR
        bursts = sum(math.exp(-max(0.0, t - o) * 140) * (t >= o) for o in (0.0, 0.011, 0.022))
        env = 0.55 * bursts + 0.5 * math.exp(-t * 16)
        out[i] = nz[i] * env + 0.25 * math.sin(TAU * 185 * t) * math.exp(-t * 30)
    return out

def hat(open_=False):
    n = int((0.16 if open_ else 0.05) * SR)
    nz = hp(hp(noise(n), 7000), 7000)
    k = 22 if open_ else 95
    return array.array("d", (nz[i] * math.exp(-i / SR * k) for i in range(n)))

def note_hz(m):
    return 440 * 2 ** ((m - 69) / 12)

def epiano(midis, length):
    """FM electric piano (tine): carrier:modulator 1:1 with a decaying index."""
    n = int(length * SR); out = zeros(n)
    for m in midis:
        f = note_hz(m); detune = rnd.uniform(-0.6, 0.6)
        for i in range(n):
            t = i / SR
            idx = 1.6 * math.exp(-t * 5) + 0.25
            mod = math.sin(TAU * f * t)
            out[i] += math.sin(TAU * (f + detune) * t + idx * mod) * math.exp(-t * 1.1) * min(1.0, t * 300)
    rel = int(0.08 * SR)
    for i in range(rel):
        out[n - rel + i] *= 1 - i / rel
    return out

def sub(m, length):
    n = int(length * SR); f = note_hz(m); out = zeros(n)
    for i in range(n):
        t = i / SR
        env = min(1.0, t * 200) * min(1.0, (length - t) * 40) * (0.6 + 0.4 * math.exp(-t * 3))
        out[i] = (math.sin(TAU * f * t) + 0.18 * math.sin(2 * TAU * f * t)) * env
    return out

def beat_bus():
    bpm = 90; b = 60 / bpm; bar = 4 * b; swing = 0.62
    # Dm9 - G13 - Cmaj9 - Am9, voiced around middle C; bass roots an octave or two down.
    chords = [([53, 57, 60, 64], 38), ([53, 59, 64, 67], 43), ([52, 55, 59, 62], 36), ([55, 60, 64, 67], 45)]
    ep = [epiano(c, bar * 0.98) for c, _ in chords]
    stab = [epiano(c[1:], b * 0.9) for c, _ in chords]
    K, S, H, HO = kick(), snare(), hat(), hat(True)
    bus = Bus()
    nbars = int(DUR / bar) + 1
    for n in range(nbars):
        t0 = n * bar; ci = n % 4; chord, root = chords[ci]
        # keys: a slightly late chord on 1 (Haas-widened), a softer stab on the "and" of 3
        d = int(0.011 * SR)
        bl = ep[ci]; br = array.array("d", bytes(8 * d)) + bl[:-d]
        bus.put_lr(t0 + 0.02, bl, br, 0.085)
        bus.put(t0 + 2 * b + swing * b, stab[ci], 0.05, 0.25)
        # bass
        bus.put(t0, sub(root, 1.4 * b), 0.42)
        bus.put(t0 + 1.5 * b + (swing - 0.5) * b, sub(root, 0.45 * b), 0.32)
        bus.put(t0 + 3 * b, sub(root + (7 if ci % 2 == 0 else 12), 0.8 * b), 0.3)
        # drums: kick 1, the swung "and" of 2, 3 (and a pickup on odd bars); clap 2 and 4
        for kt, g in [(0, 1.0), (1 + swing, 0.6), (2.0, 0.85)] + ([(3 + swing, 0.5)] if n % 2 else []):
            bus.put(t0 + kt * b, K, 0.55 * g)
        for st in (1, 3):
            bus.put(t0 + st * b + 0.008, S, 0.30, 0.05)
        for e in range(8):
            ht = t0 + (e // 2) * b + (swing * b if e % 2 else 0)
            vel = (0.13 if e % 2 == 0 else 0.08) * rnd.uniform(0.8, 1.1)
            bus.put(ht + rnd.uniform(-0.004, 0.004), HO if (e == 7 and n % 2) else H, vel, 0.3)
    # 1 s fade in, 2 s fade out
    fi, fo = int(1.0 * SR), int(2.0 * SR)
    for i in range(N):
        g = min(1.0, i / fi, (N - i) / fo)
        bus.l[i] *= g; bus.r[i] *= g
    return bus

# ---------------------------------------------------------------- effects
def key_click(space=False):
    """Mechanical key: a bright tick, a low thock, and a quieter release click."""
    p = rnd.uniform(0.9, 1.12)
    n = int(0.09 * SR)
    tick = hp(lp(noise(n), 5200 * p), 1500)
    out = zeros(n)
    f = (125 if space else 210) * p
    rel = int(rnd.uniform(0.035, 0.05) * SR)
    for i in range(n):
        t = i / SR
        out[i] = tick[i] * math.exp(-t * 650) * 0.9 + math.sin(TAU * f * t) * math.exp(-t * (55 if space else 80)) * (0.75 if space else 0.55)
        if i >= rel:
            tr = (i - rel) / SR
            out[i] += tick[i - rel] * math.exp(-tr * 900) * 0.35
    return out

def ui_click():
    n = int(0.07 * SR); nz = hp(noise(n), 2500); out = zeros(n)
    for i in range(n):
        t = i / SR
        out[i] = (math.sin(TAU * 1500 * t) * math.exp(-t * 160) * 0.6
                  + math.sin(TAU * 620 * t) * math.exp(-t * 70) * 0.5
                  + nz[i] * math.exp(-t * 900) * 0.4)
    return out

def whoosh(length=0.7):
    n = int(length * SR)
    a = bp_sweep(noise(n), 350, 2600, 0.9); b = bp_sweep(noise(n), 300, 2300, 0.9)
    pk = 0.62
    for i in range(n):
        x = i / n
        env = (x / pk) ** 2 if x < pk else ((1 - x) / (1 - pk)) ** 1.5
        a[i] *= env; b[i] *= env
    return a, b

def fx_bus():
    bus = Bus()
    for start, text, cps, pan in CUES["typing"]:
        for k, ch in enumerate(text, 1):
            t = start + (k - 0.5) / cps + rnd.uniform(-0.007, 0.007)
            bus.put(t, key_click(ch == " "), rnd.uniform(0.33, 0.48), pan + rnd.uniform(-0.08, 0.08))
    for t in CUES["clicks"]:
        bus.put(t - 0.004, ui_click(), 0.5)
    for i, t in enumerate(CUES["scenes"]):
        a, b = whoosh()
        if i % 2:
            a, b = b, a
        bus.put_lr(t - 0.62 * 0.7, a, b, 0.55)
    return bus

# ---------------------------------------------------------------- render
def write_wav(path, l, r):
    peak = max(max(map(abs, l)), max(map(abs, r)))
    g = 0.89 / peak if peak > 0.89 else 1.0
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        frames = array.array("h", bytes(4 * N))
        for i in range(N):
            frames[2 * i] = int(l[i] * g * 32767); frames[2 * i + 1] = int(r[i] * g * 32767)
        if sys.byteorder == "big":
            frames.byteswap()
        w.writeframes(frames.tobytes())
    return peak

def main():
    beat, fx = beat_bus(), fx_bus()
    l = array.array("d", (BEAT_GAIN * a + b for a, b in zip(beat.l, fx.l)))
    r = array.array("d", (BEAT_GAIN * a + b for a, b in zip(beat.r, fx.r)))
    tmp = tempfile.mkdtemp(prefix="walkthrough-audio-")
    wav = os.path.join(tmp, "mix.wav")
    print("raw peak", round(write_wav(wav, l, r), 3))
    target = "I=-16:TP=-1.5:LRA=11"
    p1 = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", wav, "-af", f"loudnorm={target}:print_format=json",
                         "-f", "null", "-"], capture_output=True, text=True).stderr
    m = json.loads(re.findall(r"\{[^{}]+\}", p1)[-1])
    ln = (f"loudnorm={target}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    out = os.path.join(tmp, "walkthrough.mp4")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", VIDEO, "-i", wav,
                    "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", ln + ",aresample=48000",
                    "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-t", str(DUR),
                    "-movflags", "+faststart", out], check=True)
    shutil.move(out, VIDEO)
    shutil.rmtree(tmp)
    print("wrote", VIDEO)

if __name__ == "__main__":
    main()
