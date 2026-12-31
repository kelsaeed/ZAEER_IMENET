"""Render the sound effects to public/sounds/*.mp3.

The same instruments as the background music (scripts/compose-music.py),
so the cues sit in its world: wood, oud, frame drum and a small bell, in
D Hijaz.

    select   a light wooden tap, high and short
    move     a stone piece set down on the board
    capture  a frame drum doum with a tek on top
    shield   a small bell, two strikes a fifth apart
    win      the oud climbs D, F#, A, D
    lose     the oud falls G, F#, Eb, D

Every file starts on its first sound (no leading silence, so a cue lands
with the tap) and is mono, 44.1 kHz, under 1.5 s.

Run:  python scripts/compose-sfx.py   (needs numpy, scipy and ffmpeg)
"""

import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, lfilter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "sounds"
SR = 44100
rng = np.random.default_rng(11)

D4 = 293.665


def hz(base: float, semis: float) -> float:
    return base * 2 ** (semis / 12)


def seconds(t: float) -> np.ndarray:
    return np.arange(int(t * SR)) / SR


def lowpass(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)


def highpass(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def ks(freq: float, dur: float, bright: float, decay: float) -> np.ndarray:
    n = max(2, int(round(SR / freq - 0.5)))
    burst = lowpass(rng.uniform(-1, 1, n), 1200 + 5000 * bright, 1)
    x = np.zeros(int(dur * SR))
    x[:n] = burst
    a = np.zeros(n + 2)
    a[0] = 1
    a[n] = a[n + 1] = -decay / 2
    return lfilter([1.0], a, x)


def oud(freq: float, dur: float, vel: float = 1.0) -> np.ndarray:
    bright = 0.35 + 0.4 * vel
    s = ks(freq, dur, bright, 0.9965) + 0.8 * ks(freq * 2 ** (3.5 / 1200), dur, bright, 0.996)
    body = bandpass(s, 180, 420) * 0.9 + bandpass(s, 900, 2600) * 0.35 + s * 0.25
    t = np.arange(len(body)) / SR
    env = np.minimum(1, t / 0.004) * np.exp(-t * 2.2)
    out = body * env
    return out / (np.max(np.abs(out)) + 1e-9) * vel


def modes(freqs, decays, gains, dur) -> np.ndarray:
    """A struck object: a few damped sine modes."""
    t = seconds(dur)
    out = np.zeros_like(t)
    for f, d, g in zip(freqs, decays, gains):
        out += g * np.sin(2 * np.pi * f * t) * np.exp(-t / d)
    return out


def click(dur, lo, hi, tau) -> np.ndarray:
    t = seconds(dur)
    return bandpass(rng.normal(0, 1, len(t)), lo, hi) * np.exp(-t / tau)


def pad(sig, dur) -> np.ndarray:
    out = np.zeros(int(dur * SR))
    out[:min(len(sig), len(out))] = sig[:len(out)]
    return out


def place(buf: np.ndarray, sig: np.ndarray, t: float, gain: float = 1.0) -> None:
    i = int(t * SR)
    n = min(len(sig), len(buf) - i)
    buf[i:i + n] += sig[:n] * gain


def room(x: np.ndarray, amount: float) -> np.ndarray:
    """A short, dark room: a few early reflections and a soft tail."""
    out = x.copy()
    for ms, g in ((11, 0.32), (19, 0.24), (29, 0.18), (43, 0.12), (61, 0.08)):
        d = int(ms / 1000 * SR)
        out[d:] += lowpass(x, 3500)[:-d] * g * amount
    return out


# ── the cues ────────────────────────────────────────────────────────────

def select() -> np.ndarray:
    dur = 0.16
    tap = modes([1480, 2310, 3720], [0.022, 0.014, 0.008], [1.0, 0.5, 0.25], dur)
    tap += click(dur, 3000, 9000, 0.004) * 0.6
    return room(tap, 0.4)


def move() -> np.ndarray:
    dur = 0.3
    # The upper modes carry the knock on small laptop and phone speakers,
    # which barely play the 196 Hz body.
    knock = modes([196, 431, 902, 1610, 2480], [0.05, 0.034, 0.024, 0.014, 0.008], [1.0, 0.85, 0.7, 0.45, 0.2], dur)
    knock += click(dur, 800, 5000, 0.006) * 0.9
    knock += lowpass(rng.normal(0, 1, len(knock)), 300) * np.exp(-seconds(dur) / 0.02) * 0.6
    return room(knock, 0.6)


def capture() -> np.ndarray:
    dur = 0.55
    t = seconds(dur)
    f = 55 + 45 * np.exp(-t / 0.035)
    doum = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16)
    doum += lowpass(rng.normal(0, 1, len(t)), 900) * np.exp(-t / 0.025) * 0.5
    tek = click(0.2, 2200, 7000, 0.03) + np.sin(2 * np.pi * 410 * seconds(0.2)) * 0.4 * np.exp(-seconds(0.2) / 0.05)
    out = np.zeros(len(t))
    place(out, doum, 0, 1.0)
    place(out, tek, 0.0, 0.55)
    return room(out, 0.7)


def bell(freq: float, dur: float) -> np.ndarray:
    # Partials of a small cup bell, the higher ones dying first.
    ratios = [1.0, 2.0, 2.76, 5.4, 8.93]
    gains = [1.0, 0.35, 0.5, 0.22, 0.1]
    decays = [0.55, 0.4, 0.3, 0.15, 0.08]
    t = seconds(dur)
    out = modes([freq * r for r in ratios], decays, gains, dur)
    return out * np.minimum(1, t / 0.002) + click(dur, 4000, 12000, 0.003) * 0.15


def shield() -> np.ndarray:
    dur = 1.1
    out = np.zeros(int(dur * SR))
    place(out, bell(hz(D4, 24), 1.0), 0, 1.0)        # D6
    place(out, bell(hz(D4, 31), 0.9), 0.07, 0.6)     # A6, a fifth above
    return room(out, 0.5)


def phrase(notes, step, dur, last_gain=1.15) -> np.ndarray:
    out = np.zeros(int(dur * SR))
    for i, semis in enumerate(notes):
        last = i == len(notes) - 1
        note = oud(hz(D4, semis), dur - i * step, vel=0.9 if not last else 1.0)
        place(out, note, i * step, last_gain if last else 1.0)
    return room(out, 0.8)


def win() -> np.ndarray:
    # D4, F#4, A4, D5, with a soft frame-drum doum under the last note.
    out = phrase([0, 4, 7, 12], 0.12, 1.4)
    t = seconds(0.5)
    f = 60 + 30 * np.exp(-t / 0.04)
    doum = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.2)
    place(out, doum, 0.36, 0.35)
    return out


def lose() -> np.ndarray:
    # G4, F#4, Eb4, D4: the Hijaz step down to the tonic, slower.
    return phrase([5, 4, 1, 0], 0.2, 1.45, last_gain=1.0)


CUES = {'select': select, 'move': move, 'capture': capture, 'shield': shield, 'win': win, 'lose': lose}
# Peak level per cue before the game's own volume; the taps stay below
# the bigger moments.
PEAK = {'select': 0.6, 'move': 0.95, 'capture': 0.9, 'shield': 0.7, 'win': 0.85, 'lose': 0.8}


def finish(x: np.ndarray, peak: float) -> np.ndarray:
    x = highpass(x, 40)
    start = int(np.argmax(np.abs(x) > 1e-3 * np.max(np.abs(x))))
    x = x[start:]
    fade = min(len(x), int(0.03 * SR))
    x[-fade:] *= np.linspace(1, 0, fade)
    return x / (np.max(np.abs(x)) + 1e-9) * peak


def main() -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise SystemExit("install ffmpeg to encode the mp3s")
    OUT.mkdir(parents=True, exist_ok=True)
    for name, make in CUES.items():
        x = finish(make(), PEAK[name])
        wav = OUT / f"{name}.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
        mp3 = OUT / f"{name}.mp3"
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libmp3lame",
                        "-b:a", "96k", "-ac", "1", str(mp3)], check=True)
        wav.unlink()
        print(f"{mp3.relative_to(ROOT)}: {mp3.stat().st_size // 1024} KB, {len(x) / SR:.2f} s")


if __name__ == "__main__":
    main()
