#!/usr/bin/env python3
"""
Pure-stdlib procedural close-mic iPhone glass & Taptic foley synthesizer.
Outputs 48 kHz stereo 16-bit WAV normalized to -15.0 dBFS (no stock music).
"""
import argparse
import json
import math
import os
import random
import struct
import wave

SR = 48000
FPS = 60.0


def soft_lp(samples, cutoff_hz):
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SR
    a = dt / (rc + dt)
    out = [0.0] * len(samples)
    y = 0.0
    for i, x in enumerate(samples):
        y += a * (x - y)
        out[i] = y
    return out


def synth_glass_tap(rng, amp=0.46):
    n = int(0.024 * SR)
    noise_raw = [rng.gauss(0.0, 1.0) for _ in range(n)]
    noise = soft_lp(noise_raw, 3600.0)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        body = math.sin(2.0 * math.pi * 240.0 * t * math.exp(-t * 35.0)) * math.exp(-t * 220.0) * 0.65
        glass = math.sin(2.0 * math.pi * 2400.0 * t) * math.exp(-t * 540.0) * 0.32
        ns = noise[i] * math.exp(-t * 480.0) * 0.16
        env = min(1.0, t / 0.00035)
        out[i] = (body + glass + ns) * env * amp
    return out


def synth_taptic_tick(amp=0.34):
    n = int(0.018 * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        sig = (
            math.sin(2.0 * math.pi * 210.0 * t) * math.exp(-t * 260.0) * 0.72
            + math.sin(2.0 * math.pi * 1120.0 * t) * math.exp(-t * 620.0) * 0.28
        )
        env = min(1.0, t / 0.0003)
        out[i] = sig * env * amp
    return out


def synth_kept_chime(freq=587.33, amp=0.32):
    """Warm, restrained marimba/glass harmonic for keeping a promise."""
    n = int(0.28 * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = min(1.0, t / 0.004) * math.exp(-t * 14.0)
        sig = (
            math.sin(2.0 * math.pi * freq * t) * 0.72
            + math.sin(2.0 * math.pi * freq * 2.0 * t) * math.exp(-t * 12.0) * 0.22
            + math.sin(2.0 * math.pi * freq * 3.0 * t) * math.exp(-t * 24.0) * 0.06
        )
        out[i] = sig * env * amp
    return out


def synth_all_kept_chord(amp=0.36):
    """Subtle major-ninth bloom when every promise of the day is kept."""
    freqs = [523.25, 659.25, 783.99, 1174.66]
    n = int(0.62 * SR)
    out = [0.0] * n
    for idx, f in enumerate(freqs):
        delay = int(idx * 0.038 * SR)
        for i in range(delay, n):
            t = (i - delay) / SR
            env = min(1.0, t / 0.006) * math.exp(-t * 6.5)
            out[i] += math.sin(2.0 * math.pi * f * t) * env * (amp / len(freqs))
    return out


def synth_whoosh(rng, duration=0.38, amp=0.14):
    """Subtle, airy dark-studio camera glide / screen transition breath."""
    n = int(duration * SR)
    raw = [rng.gauss(0.0, 1.0) for _ in range(n)]
    lp = soft_lp(raw, 900.0)
    hp = soft_lp(raw, 180.0)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        p = t / duration
        env = math.sin(math.pi * p) ** 1.6
        out[i] = (lp[i] - hp[i]) * env * amp
    return out


def synth_sub_pulse(freq=65.41, amp=0.20):
    """Warm, quiet sub-bass pulse for chapter arrivals."""
    n = int(0.45 * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = min(1.0, t / 0.025) * math.exp(-t * 6.5)
        out[i] = (math.sin(2.0 * math.pi * freq * t) * 0.8 + math.sin(2.0 * math.pi * freq * 2.0 * t) * 0.2) * env * amp
    return out


def add_stereo(buf_l, buf_r, mono, frame, pan=0.0):
    idx = int(round((frame / FPS) * SR))
    if idx < 0 or idx >= len(buf_l):
        return
    l_gain = math.cos((pan + 1.0) * math.pi * 0.25)
    r_gain = math.sin((pan + 1.0) * math.pi * 0.25)
    end = min(len(buf_l), idx + len(mono))
    for k in range(end - idx):
        v = mono[k]
        buf_l[idx + k] += v * l_gain
        buf_r[idx + k] += v * r_gain


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("events_json")
    ap.add_argument("out_wav")
    ap.add_argument("--peak-db", type=float, default=-15.0)
    args = ap.parse_args()

    with open(args.events_json, "r", encoding="utf-8") as fh:
        d = json.load(fh)

    total = int(d["total"])
    n_samples = int(round((total / FPS) * SR))
    rng = random.Random(20270101)

    buf_l = [0.0] * n_samples
    buf_r = [0.0] * n_samples

    for f in d.get("taps", []):
        add_stereo(buf_l, buf_r, synth_glass_tap(rng), int(f), 0.0)
    for f in d.get("ticks", []):
        add_stereo(buf_l, buf_r, synth_taptic_tick(), int(f), 0.0)
    for item in d.get("chimes", []):
        if isinstance(item, list):
            add_stereo(buf_l, buf_r, synth_kept_chime(float(item[1])), int(item[0]), 0.0)
        else:
            add_stereo(buf_l, buf_r, synth_kept_chime(), int(item), 0.0)
    for f in d.get("chords", []):
        add_stereo(buf_l, buf_r, synth_all_kept_chord(), int(f), 0.0)
    for f in d.get("whooshes", []):
        add_stereo(buf_l, buf_r, synth_whoosh(rng), int(f), 0.0)
    for f in d.get("pulses", []):
        add_stereo(buf_l, buf_r, synth_sub_pulse(), int(f), 0.0)

    peak = max(max((abs(v) for v in buf_l), default=0.0), max((abs(v) for v in buf_r), default=0.0))
    target_peak = 10.0 ** (args.peak_db / 20.0)
    scale = (target_peak / peak) if peak > 1e-9 else 1.0

    fade = min(int(0.015 * SR), max(1, n_samples // 4))
    pcm = bytearray(n_samples * 4)
    for i in range(n_samples):
        env = 1.0
        if i < fade:
            env = i / fade
        elif i >= n_samples - fade:
            env = (n_samples - 1 - i) / fade
        lv = max(-32768, min(32767, int(round(buf_l[i] * scale * env * 32767.0))))
        rv = max(-32768, min(32767, int(round(buf_r[i] * scale * env * 32767.0))))
        struct.pack_into("<hh", pcm, i * 4, lv, rv)

    os.makedirs(os.path.dirname(os.path.abspath(args.out_wav)), exist_ok=True)
    with wave.open(args.out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(bytes(pcm))

    print(f"Wrote {args.out_wav}: {total} frames ({total / FPS:.2f}s), peak={args.peak_db:.1f} dBFS")


if __name__ == "__main__":
    main()

