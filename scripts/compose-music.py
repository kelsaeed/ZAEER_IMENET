"""Compose and render the background music to public/music/bg.mp3.

A calm Egyptian-flavoured loop for a long board game: D Hijaz, 84 bpm,
32 bars (91.43 s). Everything is synthesised here, nothing is sampled:

    oud     plucked strings (Karplus-Strong, doubled courses, wooden body)
    ney     breathy reed flute with a late vibrato
    drum    frame drum playing maqsum (doum / tek / ka)
    drone   low D and A that breathe over four bars

    bars  0-7   A   oud motif over the drum
    bars  8-15  B   ney melody, oud ostinato, light shaker
    bars 16-23  A'  the motif again, ney answers
    bars 24-31  C   the drum thins out, a slow taqsim climbs and falls,
                    and the last bar leads back into bar 0

The mix is built in a buffer exactly one loop long. Notes that ring past
the end wrap round to the start and the reverb is a circular convolution,
so the end flows into the start with no seam. LOOP_SAMPLES must match
MUSIC_LOOP_SECONDS in src/lib/audio.ts.

Run:  python scripts/compose-music.py   (needs numpy, scipy and ffmpeg)
"""

import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve, lfilter, butter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "music" / "bg.mp3"
SR = 44100
BPM = 84
BEAT = 60 / BPM
BARS = 32
LOOP_SAMPLES = round(BARS * 4 * BEAT * SR)          # 4 032 000
rng = np.random.default_rng(7)

D3 = 146.832
D4 = D3 * 2
D2 = D3 / 2


def hz(base: float, semis: float) -> float:
    return base * 2 ** (semis / 12)


mix = np.zeros((2, LOOP_SAMPLES))
send = np.zeros((2, LOOP_SAMPLES))                  # reverb send


def place(sig: np.ndarray, t: float, pan: float = 0.0, gain: float = 1.0, verb: float = 0.3) -> None:
    """Add a mono signal at time t (seconds), wrapping round the loop."""
    start = int(round(t * SR)) % LOOP_SAMPLES
    l = np.cos((pan + 1) * np.pi / 4) * gain
    r = np.sin((pan + 1) * np.pi / 4) * gain
    idx = (start + np.arange(len(sig))) % LOOP_SAMPLES
    for ch, g in ((0, l), (1, r)):
        np.add.at(mix[ch], idx, sig * g)
        np.add.at(send[ch], idx, sig * g * verb)


def at(bar: float, beat: float) -> float:
    jitter = rng.normal(0, 0.006)
    return (bar * 4 + beat) * BEAT + jitter


# ── instruments ─────────────────────────────────────────────────────────

def lowpass(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def ks(freq: float, dur: float, bright: float, decay: float) -> np.ndarray:
    n = max(2, int(round(SR / freq - 0.5)))           # the 2-tap average adds half a sample
    length = int(dur * SR)
    burst = rng.uniform(-1, 1, n)
    burst = lowpass(burst, 1200 + 5000 * bright, 1)
    x = np.zeros(length)
    x[:n] = burst
    a = np.zeros(n + 2)
    a[0] = 1
    a[n] = a[n + 1] = -decay / 2
    return lfilter([1.0], a, x)


def oud(freq: float, dur: float = 2.2, vel: float = 1.0) -> np.ndarray:
    bright = 0.35 + 0.4 * vel
    s = ks(freq, dur, bright, 0.9965) + 0.8 * ks(freq * 2 ** (3.5 / 1200), dur, bright, 0.996)
    body = bandpass(s, 180, 420) * 0.9 + bandpass(s, 900, 2600) * 0.35 + s * 0.25
    t = np.arange(len(body)) / SR
    env = np.minimum(1, t / 0.004) * np.exp(-t * 1.4)
    tail = np.clip((dur - t) / 0.25, 0, 1)
    out = body * env * tail
    return out / (np.max(np.abs(out)) + 1e-9) * vel


def ney(freq: float, dur: float, vel: float = 1.0) -> np.ndarray:
    length = int((dur + 0.35) * SR)
    t = np.arange(length) / SR
    vib = 1 + 0.0045 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.35) / 0.4, 0, 1)
    scoop = 2 ** (-0.35 * np.exp(-t / 0.06) / 12)      # slides up into the note
    phase = 2 * np.pi * np.cumsum(freq * vib * scoop) / SR
    tone = np.sin(phase) + 0.22 * np.sin(2 * phase) + 0.08 * np.sin(3 * phase)
    breath = bandpass(rng.normal(0, 1, length), freq * 0.9, min(freq * 4, 9000)) * 0.35
    env = np.clip(t / 0.14, 0, 1) * np.clip((dur + 0.3 - t) / 0.3, 0, 1)
    swell = 0.85 + 0.15 * np.sin(np.pi * np.clip(t / max(dur, 0.1), 0, 1))
    return (tone + breath) * env * swell * vel * 0.5


def doum(vel=1.0):
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = 52 + 38 * np.exp(-t / 0.04)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    skin = lowpass(rng.normal(0, 1, n), 900) * np.exp(-t / 0.03) * 0.5
    return (body + skin) * vel


def tek(vel=1.0, ka=False):
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    noise = bandpass(rng.normal(0, 1, n), 1800 if ka else 2400, 7000)
    ring = np.sin(2 * np.pi * (330 if ka else 410) * t) * 0.4
    return (noise * np.exp(-t / (0.025 if ka else 0.04)) + ring * np.exp(-t / 0.05)) * vel * 0.55


def shaker(vel=1.0):
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    noise = bandpass(rng.normal(0, 1, n), 6000, 15000)
    return noise * np.clip(t / 0.01, 0, 1) * np.exp(-t / 0.03) * vel * 0.25


# ── the score ───────────────────────────────────────────────────────────
# Hijaz on D, as semitones from the tonic: D 0, Eb 1, F# 4, G 5, A 7,
# Bb 8, C 10, D 12. A2 is -5 and C3 is -2.

M1 = [(0, 0, 0, .5), (0, .5, 1, .5), (0, 1, 4, .5), (0, 1.5, 5, .5), (0, 2, 7, 1.5), (0, 3.5, 5, .5),
      (1, 0, 4, .5), (1, .5, 1, .5), (1, 1, 0, 2), (1, 3, -5, .5), (1, 3.5, 0, .5)]
M2 = [(0, 0, 7, .5), (0, .5, 8, .5), (0, 1, 7, .5), (0, 1.5, 5, .5), (0, 2, 4, 1.5), (0, 3.5, 5, .5),
      (1, 0, 4, .5), (1, .5, 1, .5), (1, 1, 0, 3)]
M3 = [(0, 0, 12, 1), (0, 1, 10, .5), (0, 1.5, 8, .5), (0, 2, 7, 1), (0, 3, 5, .5), (0, 3.5, 4, .5),
      (1, 0, 1, 1), (1, 1, 0, 3)]
OSTINATO = [(0, 0, 1.0), (1.5, 0, .55), (2, -5, .8), (3, 0, .55), (3.5, -2, .5)]
NEY_B = [(0, 0, 7, 4), (1, 0, 8, 2), (1, 2, 7, 2), (2, 0, 5, 2), (2, 2, 4, 1), (2, 3, 5, 1), (3, 0, 7, 4),
         (4, 0, 12, 2), (4, 2, 10, 1), (4, 3, 8, 1), (5, 0, 7, 2), (5, 2, 5, 2),
         (6, 0, 4, 1), (6, 1, 5, 1), (6, 2, 4, 1), (6, 3, 1, 1), (7, 0, 0, 4)]
NEY_A2 = [(1, 0, 7, 4), (5, 0, 5, 2), (5, 2, 4, 2), (7, 0, 0, 4)]
TAQSIM = [(0, 0, 0, 2), (0, 2, 4, 2), (1, 0, 5, 1), (1, 1, 7, 3), (2, 0, 8, 2), (2, 2, 7, 2), (3, 0, 4, 4),
          (4, 0, 7, 1), (4, 1, 8, 1), (4, 2, 10, 1), (4, 3, 12, 1), (5, 0, 10, 2), (5, 2, 8, 2),
          (6, 0, 7, 2), (6, 2, 4, 1), (6, 3, 1, 1), (7, 0, 0, 2), (7, 2, -5, 1), (7, 3, -2, .5), (7, 3.5, 1, .5)]
NEY_C = [(2, 0, 12, 4), (3, 0, 10, 2), (3, 2, 8, 2)]


def play_oud(phrase, bar0, gain=1.0):
    for bar, beat, semi, dur in phrase:
        vel = (0.9 if beat % 1 == 0 else 0.7) * rng.uniform(0.88, 1.0)
        place(oud(hz(D3, semi), max(1.2, dur * BEAT + 1.0), vel), at(bar0 + bar, beat), pan=-0.25, gain=0.42 * gain, verb=0.32)


def play_ney(phrase, bar0, gain=1.0):
    for bar, beat, semi, dur in phrase:
        place(ney(hz(D4, semi), dur * BEAT * 0.97, rng.uniform(0.85, 1.0)), at(bar0 + bar, beat), pan=0.3, gain=0.2 * gain, verb=0.5)


def maqsum(bar, full=True, soft=1.0):
    place(doum(0.9 * soft), at(bar, 0), gain=0.15, verb=0.15)
    if not full:
        return
    place(tek(0.8 * soft), at(bar, 1), pan=0.1, gain=0.2, verb=0.2)
    place(tek(0.55 * soft, ka=True), at(bar, 1.5), pan=-0.1, gain=0.16, verb=0.2)
    place(doum(0.75 * soft), at(bar, 2), gain=0.15, verb=0.15)
    place(tek(0.8 * soft), at(bar, 3), pan=0.1, gain=0.2, verb=0.2)
    place(tek(0.35 * soft, ka=True), at(bar, 2.5), pan=-0.15, gain=0.13, verb=0.2)
    place(tek(0.35 * soft, ka=True), at(bar, 3.5), pan=-0.15, gain=0.13, verb=0.2)


# A
for i, m in enumerate([M1, M2, M1, M3]):
    play_oud(m, i * 2)
for b in range(0, 8):
    maqsum(b, soft=0.85)
# B
for b in range(8, 16):
    for beat, semi, vel in OSTINATO:
        place(oud(hz(D3, semi), 1.4, vel * 0.8), at(b, beat), pan=-0.3, gain=0.36, verb=0.3)
    maqsum(b)
    for e in range(8):
        place(shaker(0.9 if e % 2 else 0.5), at(b, e * 0.5), pan=0.5, gain=0.3, verb=0.1)
play_ney(NEY_B, 8)
# A'
for i, m in enumerate([M2, M1, M2, M3]):
    play_oud(m, 16 + i * 2)
for b in range(16, 24):
    maqsum(b)
play_ney(NEY_A2, 16, gain=0.8)
# C
play_oud(TAQSIM, 24, gain=0.95)
for b in range(24, 30):
    maqsum(b, full=False, soft=0.8)
for b in (30, 31):
    maqsum(b, soft=0.7 + 0.15 * (b - 30))
play_ney(NEY_C, 24, gain=0.75)

# Drone: frequencies snapped to whole cycles per loop so it never jumps
# at the seam; a slow four-bar swell.
t = np.arange(LOOP_SAMPLES) / SR
L = LOOP_SAMPLES / SR
drone = np.zeros(LOOP_SAMPLES)
for f, g in ((D2, 0.5), (hz(D2, 7), 0.28), (D3, 0.16), (D2 * 1.003, 0.3)):
    f = round(f * L) / L
    for k, hg in ((1, 1), (2, 0.35), (3, 0.15), (4, 0.06)):
        drone += g * hg * np.sin(2 * np.pi * f * k * t)
swell = 0.75 + 0.25 * np.sin(2 * np.pi * t / (16 * BEAT)) ** 2
section = 1 + 0.25 * np.clip(np.sin(2 * np.pi * (t / L - 0.75)), 0, 1)   # fuller in the taqsim
drone = drone * swell * section * 0.07
mix += np.stack([drone * 0.98, drone])
send += np.stack([drone, drone]) * 0.2

# Reverb: two decorrelated decaying-noise tails, darkened as they fade,
# applied circularly so the tail of bar 31 lands on bar 0.
ir_len = int(2.4 * SR)
ti = np.arange(ir_len) / SR
wet = np.zeros_like(mix)
for ch in range(2):
    ir = rng.normal(0, 1, ir_len) * np.exp(-ti / 0.55)
    ir = lowpass(ir, 4500) * 0.6 + lowpass(ir, 1500) * 0.4
    ir /= np.sqrt(np.sum(ir ** 2))
    x = send[ch]
    full = fftconvolve(np.concatenate([x[-ir_len:], x]), ir)[ir_len:ir_len + LOOP_SAMPLES]
    wet[ch] = full
out = mix + wet * 0.9

# Gentle master: high-pass the rumble, soft-clip, normalise.
out = sosfilt(butter(2, 35, 'high', fs=SR, output='sos'), out, axis=1)
out = np.tanh(out * 1.3) / 1.3
out *= 0.84 / np.max(np.abs(out))

pcm = (out.T * 32767).astype(np.int16)
wav = OUT.with_suffix(".wav")
OUT.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(wav), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())

ffmpeg = shutil.which("ffmpeg")
if not ffmpeg:
    raise SystemExit(f"wrote {wav}; install ffmpeg to encode the mp3")
subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libmp3lame", "-b:a", "128k", str(OUT)], check=True)
wav.unlink()
rms = 20 * np.log10(np.sqrt(np.mean(out ** 2)))
print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size // 1024} KB, {LOOP_SAMPLES / SR:.2f} s, rms {rms:.1f} dBFS")
