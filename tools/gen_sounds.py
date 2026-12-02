"""Synthesize the add-on's original sound effects (no third-party audio).

Usage: python3 tools/gen_sounds.py <RP dir>     (needs numpy + ffmpeg with libvorbis)
Writes RP/sounds/ryzen/*.ogg
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 44100
rng = np.random.default_rng(353)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, attack=0.002, decay=8.0):
    x = np.arange(n) / SR
    a = np.clip(x / attack, 0, 1)
    return a * np.exp(-decay * x)


def lowpass(x, alpha):
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def click(sec=0.03, tone=3200):
    tt = t(sec)
    return (np.sin(2 * np.pi * tone * tt) * 0.5 + rng.normal(0, 0.5, tt.size)) * env(tt.size, 0.0005, 160)


def pad(x, sec):
    return np.concatenate([x, np.zeros(int(SR * sec))])


def mix(*parts):
    n = max(p.size for p, _ in parts)
    out = np.zeros(n)
    for p, off in parts:
        o = int(off * SR)
        out[o:o + p.size] += p[: max(0, n - o)]
    return out


def lamp(rising=True):
    tt = t(0.32)
    f0, f1 = (420, 880) if rising else (880, 360)
    f = f0 + (f1 - f0) * (tt / tt[-1]) ** 0.6
    blip = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(tt.size, 0.01, 9) * 0.35
    hum = np.sin(2 * np.pi * 120 * tt) * env(tt.size, 0.03, 6) * 0.12
    return mix((click(), 0), (click(0.025, 2600) * 0.7, 0.035), (blip + hum, 0.05))


def equip():
    tt = t(0.6)
    partials = [(523, 1.0, 7), (1270, 0.6, 10), (2210, 0.4, 14), (3400, 0.25, 20)]
    s = sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-d * tt) for f, a, d in partials)
    thud = lowpass(rng.normal(0, 1, tt.size), 0.05) * env(tt.size, 0.001, 30) * 2
    return (s * 0.35 + thud * 0.4) * np.clip(tt / 0.002, 0, 1)


def ignite():
    tt = t(0.9)
    noise = rng.normal(0, 1, tt.size)
    hiss = (noise - lowpass(noise, 0.2)) * env(tt.size, 0.01, 3.2) * 0.5
    crackle = (rng.random(tt.size) > 0.9985) * rng.normal(0, 1.4, tt.size)
    crackle = lowpass(crackle, 0.5) * np.exp(-2 * tt)
    pop = lowpass(rng.normal(0, 1, tt.size), 0.08) * env(tt.size, 0.001, 25) * 1.5
    return hiss + crackle + pop


def burnout():
    tt = t(0.8)
    noise = rng.normal(0, 1, tt.size)
    fizz = (noise - lowpass(noise, 0.35)) * np.exp(-4 * tt) * 0.35 * (1 - tt / tt[-1])
    sput = (np.sin(2 * np.pi * 9 * tt) > 0.3) * 0.6 + 0.4
    return fizz * sput


def flicker():
    tt = t(0.25)
    buzz = np.sign(np.sin(2 * np.pi * 110 * tt)) * 0.12 + np.sin(2 * np.pi * 220 * tt) * 0.1
    gate = (np.sin(2 * np.pi * 26 * tt) > -0.2).astype(float)
    return mix((lowpass(buzz * gate, 0.3) * env(tt.size, 0.005, 6), 0), (click(0.02, 1800) * 0.4, 0))


def chime(freqs, step=0.07, decay=7.0):
    parts = []
    for i, f in enumerate(freqs):
        tt = t(0.5)
        tone = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * env(tt.size, 0.003, decay)
        parts.append((tone * 0.4, i * step))
    return mix(*parts)


def module_install():
    return mix((click(0.03, 2400), 0), (chime([660, 880, 1320]), 0.04))


def module_remove():
    return mix((chime([1320, 880, 660], 0.06, 9), 0), (click(0.03, 1900), 0.2))


def ore_ping():
    tt = t(1.1)
    ping = np.sin(2 * np.pi * 1180 * tt) * np.exp(-5 * tt) + 0.35 * np.sin(2 * np.pi * 2360 * tt) * np.exp(-9 * tt)
    echo = np.concatenate([np.zeros(int(SR * 0.18)), ping[: -int(SR * 0.18)]]) * 0.3
    return (ping + echo) * np.clip(tt / 0.004, 0, 1) * 0.5


def signal_burst():
    tt = t(1.6)
    boom = lowpass(rng.normal(0, 1, tt.size), 0.04) * env(tt.size, 0.002, 4) * 3
    crackle = (rng.random(tt.size) > 0.997) * rng.normal(0, 1, tt.size)
    crackle = lowpass(crackle, 0.6) * np.clip((tt - 0.25) * 4, 0, 1) * np.exp(-2.2 * tt) * 2
    return boom + crackle


def glow_bomb():
    tt = t(0.9)
    noise = rng.normal(0, 1, tt.size)
    shatter = (noise - lowpass(noise, 0.5)) * env(tt.size, 0.001, 14) * 0.8
    tinkle = sum(np.sin(2 * np.pi * f * tt) * np.exp(-d * tt) for f, d in ((2900, 9), (3700, 11), (4600, 13))) * 0.15
    swell = np.sin(2 * np.pi * (300 + 500 * tt) * tt) * np.clip(tt / 0.15, 0, 1) * np.exp(-3 * tt) * 0.3
    return shatter + tinkle + swell


SOUNDS = {
    "signal_burst": signal_burst,
    "glow_bomb": glow_bomb,
    "module_install": module_install,
    "module_remove": module_remove,
    "ore_ping": ore_ping,
    "lamp_on": lambda: lamp(True),
    "lamp_off": lambda: lamp(False),
    "helmet_equip": equip,
    "flare_ignite": ignite,
    "flare_burnout": burnout,
    "lamp_flicker": flicker,
}


def write_ogg(x, path):
    x = pad(x, 0.05)
    x = x / max(1e-9, np.max(np.abs(x))) * 0.85
    pcm = (x * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-c:a", "libvorbis", "-q:a", "4", str(path)],
                       check=True)


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "RyzenMinerHelmets_RP") / "sounds/ryzen"
    out.mkdir(parents=True, exist_ok=True)
    for name, fn in SOUNDS.items():
        write_ogg(fn(), out / f"{name}.ogg")
        print("wrote", name)
