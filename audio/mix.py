#!/usr/bin/env python3
"""
Hybrid CC0 + Physical-Modeling DSP Stereo Soundscape Mixer for 'Anatomi Jembatan Gantung'.
Reads exact physics-locked timestamps from audio/events.json (window.EV) and mixes:
  - vo  bus: Indonesian Gemini 3.8 TTS narration (LEAD_IN = 0.35s)
  - amb bus: Scene-locked crossfaded CC0 coastal/traffic/underwater/storm beds (with 0.65s dramatic drop)
  - fx  bus: Silence-trimmed CC0 clips layered with custom physical-modeling DSP foley
"""

from __future__ import annotations

import json
import os
import sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))

from dsp import (
    SR,
    add,
    bp,
    brown,
    bus,
    compress,
    duck,
    env_ar,
    env_exp,
    fade,
    hp,
    limit,
    load_wav,
    lp,
    make_rng,
    modal,
    noise,
    norm,
    pink,
    plucked,
    room,
    samples,
    saturate,
    save_wav,
    stereo_wide,
    sweep,
    swept_bp,
    time_axis,
    trim_silence,
)

LEAD_IN = 0.35
SFX_DIR = os.path.join(ROOT, "assets", "sfx")


def load_cc0_optional(filename: str, mono: bool = False, pitch: float = 1.0) -> np.ndarray | None:
    path = os.path.join(SFX_DIR, filename)
    if not os.path.exists(path):
        return None
    return load_wav(path, mono=mono, pitch=pitch)


def tile_to_dur(sig: np.ndarray, dur: float, xfade: float = 0.25) -> np.ndarray:
    """Seamlessly tile a mono or stereo loop to exact target duration with crossfade joins."""
    target_n = samples(dur)
    if len(sig) >= target_n:
        return sig[:target_n].copy()
    xf = min(samples(xfade), len(sig) // 4)
    out = sig.copy()
    while len(out) < target_n:
        tail = out[-xf:]
        head = sig[:xf]
        w = np.linspace(0.0, 1.0, xf)
        if out.ndim == 2:
            w = w[:, None]
        join = tail * (1.0 - w) + head * w
        out = np.concatenate([out[:-xf], join, sig[xf:]], axis=0)
    return out[:target_n]


def build_ambience_segment(e: dict, rng: np.random.Generator) -> np.ndarray | None:
    kind = str(e["type"])
    dur = float(e.get("d", 4.0))
    if dur <= 0.05:
        return None

    if kind == "amb_morning_bay":
        raw = load_cc0_optional("ocean_waves.wav")
        if raw is not None:
            bed = tile_to_dur(raw, dur)
            bed = lp(hp(bed, 65.0), 5400.0)
        else:
            bed = stereo_wide(lp(pink(dur, rng), 1800.0), 14.0)
        return fade(norm(bed, 0.72), fade_in=0.35, fade_out=0.4)

    if kind == "amb_day_span":
        wind = load_cc0_optional("strong_wind.wav")
        traf = load_cc0_optional("traffic.wav")
        parts = []
        if wind is not None:
            parts.append(lp(hp(tile_to_dur(wind, dur), 80.0), 3200.0) * 0.48)
        if traf is not None:
            parts.append(lp(hp(tile_to_dur(traf, dur), 70.0), 2600.0) * 0.56)
        if not parts:
            parts.append(stereo_wide(bp(pink(dur, rng), 90.0, 1400.0), 12.0))
        bed = sum(parts)
        return fade(norm(bed, 0.68), fade_in=0.35, fade_out=0.35)

    if kind == "amb_underwater":
        uw = load_cc0_optional("underwater.wav")
        sub = stereo_wide(lp(brown(dur, rng), 210.0), 18.0) * 0.55
        if uw is not None:
            bed = lp(hp(tile_to_dur(uw, dur), 45.0), 420.0) * 0.65 + sub
        else:
            bed = sub
        bed = room(bed, size=0.62, mix=0.35, damp=0.75)
        return fade(norm(bed, 0.78), fade_in=0.25, fade_out=0.35)

    if kind == "amb_storm_wind":
        wind = load_cc0_optional("strong_wind.wav", pitch=1.08)
        t = time_axis(dur)
        gust_f = 280.0 + 360.0 * (0.5 + 0.5 * np.sin(2.0 * np.pi * 0.42 * t))
        dsp_wind = stereo_wide(swept_bp(pink(dur, rng), gust_f, bw_ratio=0.45), 16.0) * 0.55
        if wind is not None:
            bed = lp(hp(tile_to_dur(wind, dur), 75.0), 4800.0) * 0.75 + dsp_wind
        else:
            bed = dsp_wind
        # Crisp short out-fade so the intentional 68.85s breathing drop feels dramatic!
        return fade(norm(bed, 0.92), fade_in=0.25, fade_out=0.14)

    if kind == "amb_twilight_calm":
        raw = load_cc0_optional("ocean_waves.wav", pitch=0.93)
        if raw is not None:
            bed = lp(hp(tile_to_dur(raw, dur), 60.0), 3100.0)
        else:
            bed = stereo_wide(lp(pink(dur, rng), 1200.0), 15.0)
        return fade(norm(bed, 0.68), fade_in=0.45, fade_out=0.8)

    return None


def build_event_sound(e: dict, rng: np.random.Generator) -> np.ndarray | None:
    kind = str(e["type"])
    dur = float(e.get("d", 1.2))
    p_var = float(rng.uniform(0.95, 1.05))

    if kind in ("ship_horn", "ship_horn_far"):
        far = kind == "ship_horn_far"
        clip = load_cc0_optional("ship_horn.wav", mono=True, pitch=0.96 if far else 1.0)
        if clip is not None:
            sig = trim_silence(clip)[: samples(dur)]
            sig = lp(hp(sig, 55.0), 1100.0 if far else 2200.0)
        else:
            t = time_axis(dur)
            sig = (sweep(108.0, dur) + 0.45 * sweep(162.0, dur) + 0.25 * sweep(216.0, dur)) * env_ar(dur, 0.2, 0.6)
        sig = fade(norm(sig, 0.85), 0.12, 0.35)
        return room(sig, size=0.78, mix=0.42 if far else 0.28, damp=0.65)

    if kind in ("traffic_enter", "truck_pass"):
        clip = load_cc0_optional("traffic.wav", mono=True, pitch=p_var)
        t = time_axis(dur)
        swell = np.sin(np.pi * np.clip(t / max(dur, 0.1), 0.0, 1.0)) ** 1.35
        rumble = lp(brown(dur, rng), 155.0) * swell * 0.55
        if clip is not None:
            c = trim_silence(clip)
            c = tile_to_dur(c, dur) if len(c) < samples(dur) else c[: samples(dur)]
            sig = lp(hp(c, 55.0), 2100.0) * swell * 0.72 + rumble
        else:
            sig = rumble + bp(pink(dur, rng), 180.0, 900.0) * swell * 0.45
        return fade(norm(sig, 0.82), 0.12, 0.25)

    if kind == "deck_load_sag":
        # Heavy steel deck bending weight + subtle metallic creak
        t = time_axis(dur)
        sub = sweep(np.linspace(86.0, 48.0, len(t))) * env_ar(dur, 0.18, 0.8) * 0.75
        creak = load_cc0_optional("metal_creak.wav", mono=True, pitch=0.88 * p_var)
        if creak is not None:
            cr = trim_silence(creak)[: samples(dur)]
            cr = bp(cr, 180.0, 1400.0) * 0.42
            if len(cr) < len(sub):
                cr = np.pad(cr, (0, len(sub) - len(cr)))
            sig = sub + cr[: len(sub)]
        else:
            exc = bp(pink(dur, rng), 140.0, 620.0) * env_ar(dur, 0.15, 0.5)
            sig = sub + modal(exc, [(165, 0.35, 0.4), (312, 0.22, 0.25)])[: len(sub)]
        return fade(norm(sig, 0.84), 0.08, 0.3)

    if kind == "tension_suspender":
        # Taut steel cable Karplus-Strong pluck + harmonic metallic shimmer
        f0 = 148.0 * float(rng.uniform(0.92, 1.14))
        wire = plucked(dur, f0, decay=0.9965, brightness=0.58, rng=rng)
        over = plucked(dur, f0 * 1.995, decay=0.994, brightness=0.45, rng=rng) * 0.45
        imp = hp(noise(0.025, rng), 1200.0) * env_exp(0.025, 0.005)
        ring = modal(imp, [(f0 * 2.0, 0.45, 0.5), (f0 * 3.01, 0.28, 0.32), (f0 * 4.5, 0.16, 0.18)], tail_sec=dur)
        n = samples(dur)
        sig = (wire[:n] * 0.65 + over[:n] * 0.35 + norm(ring[:n], 0.42)) * env_ar(n, 0.02, 0.38)
        return fade(norm(sig, 0.85), 0.01, 0.18)

    if kind == "tension_main":
        # Deep massive parallel-wire steel cable tension resonance
        t = time_axis(dur)
        hum = (
            sweep(np.linspace(92.0, 108.0, len(t))) * 0.55
            + sweep(np.linspace(184.0, 216.0, len(t))) * 0.28
        ) * env_ar(dur, 0.25, 0.65)
        twang = plucked(dur, 110.0 * p_var, decay=0.997, brightness=0.42, rng=rng) * 0.38
        sig = lp(hum + twang[: len(t)], 2600.0)
        return fade(norm(sig, 0.82), 0.08, 0.3)

    if kind in ("cutaway_peel", "cutaway_slice", "airfoil_morph"):
        # Clean mechanical slide + crisp metallic latch click + smooth air sweep
        t = time_axis(dur)
        if kind == "cutaway_peel":
            fc = np.linspace(380.0, 1450.0, len(t))
        elif kind == "cutaway_slice":
            fc = np.linspace(260.0, 920.0, len(t))
        else:
            fc = np.linspace(320.0, 1850.0, len(t))
        air = swept_bp(pink(dur, rng), fc, bw_ratio=0.28) * env_ar(dur, 0.08, 0.35)
        latch_exc = hp(noise(0.018, rng), 1500.0) * env_exp(0.018, 0.0035)
        latch = modal(latch_exc, [(680, 0.06, 0.6), (1420, 0.04, 0.45), (2750, 0.02, 0.25)], tail_sec=0.22)
        sig = norm(air, 0.68)
        m = min(len(sig), len(latch))
        sig[:m] += norm(latch[:m], 0.55)
        return fade(norm(sig, 0.86), 0.01, 0.16)

    if kind == "parabola_sweep":
        t = time_axis(dur)
        fc = np.linspace(240.0, 780.0, len(t))
        air = swept_bp(pink(dur, rng), fc, bw_ratio=0.35) * env_ar(dur, 0.35, 0.8) * 0.5
        harm = (sweep(np.linspace(110.0, 146.8, len(t))) * 0.5 + sweep(np.linspace(220.0, 293.6, len(t))) * 0.25) * env_ar(dur, 0.35, 0.9)
        return fade(norm(air + harm * 0.6, 0.78), 0.12, 0.35)

    if kind == "saddle_redirect":
        # Heavy steel load turning downward around grooved cast saddle
        t = time_axis(dur)
        f_bend = np.linspace(195.0, 82.0, len(t))
        body = sweep(f_bend) * env_ar(dur, 0.12, 0.75) * 0.65
        creak = load_cc0_optional("metal_creak.wav", mono=True, pitch=0.78)
        if creak is not None:
            cr = trim_silence(creak)[: len(t)]
            cr = lp(hp(cr, 90.0), 1500.0) * 0.45
            if len(cr) < len(body):
                cr = np.pad(cr, (0, len(body) - len(cr)))
            sig = body + cr[: len(body)]
        else:
            sig = body + lp(brown(dur, rng), 260.0) * env_ar(dur, 0.1, 0.6) * 0.5
        return fade(norm(sig, 0.86), 0.05, 0.3)

    if kind in ("compression_tower", "caisson_settle", "anchor_lock"):
        # Grounded heavy compression mass transferring into stone & concrete
        t = time_axis(dur)
        f0 = 112.0 if kind == "compression_tower" else 92.0
        f1 = 44.0 if kind == "caisson_settle" else 52.0
        sub = sweep(np.linspace(f0, f1, len(t))) * env_ar(dur, 0.12, 0.85) * 0.82
        imp = lp(noise(0.06, rng), 420.0) * env_exp(0.06, 0.015)
        stone = modal(imp, [(68, 0.45, 0.8), (124, 0.24, 0.45), (218, 0.12, 0.25)], tail_sec=min(dur, 1.4))
        sig = saturate(sub, 1.4)
        m = min(len(sig), len(stone))
        sig[:m] += norm(stone[:m], 0.52)
        return fade(norm(sig, 0.88), 0.03, 0.28)

    if kind == "water_submerge":
        # Smooth acoustic plunge across waterline: airy splash -> muffled low-pass filter sweep
        t = time_axis(dur)
        fc = np.geomspace(2200.0, 180.0, len(t))
        plunge = swept_bp(pink(dur, rng), fc, bw_ratio=0.55) * env_ar(dur, 0.06, 0.65)
        sub = sweep(np.linspace(140.0, 58.0, len(t))) * env_exp(dur, 0.32) * 0.45
        return fade(norm(plunge + sub, 0.86), 0.02, 0.25)

    if kind == "wind_gust_heavy":
        t = time_axis(dur)
        fc = 260.0 + 620.0 * np.sin(np.pi * t / max(dur, 0.1)) ** 1.2
        gust = swept_bp(pink(dur, rng), fc, bw_ratio=0.4) * env_ar(dur, 0.22, 0.55)
        sub = lp(brown(dur, rng), 130.0) * env_ar(dur, 0.2, 0.6) * 0.55
        return fade(norm(gust + sub, 0.9), 0.1, 0.2)

    if kind == "vortex_flutter":
        # Rhythmic pulsing Karman vortex air buffet + stressed steel creak synchronized with twist rate (~5.2 rad/s)
        t = time_axis(dur)
        pulse = 0.45 + 0.55 * np.abs(np.sin(2.6 * t))
        fc = 240.0 + 480.0 * pulse
        vortex = swept_bp(pink(dur, rng), fc, bw_ratio=0.38) * pulse * env_ar(dur, 0.15, 0.22)
        rumble = lp(brown(dur, rng), 160.0) * pulse * 0.55
        creak = load_cc0_optional("metal_creak.wav", mono=True, pitch=0.92)
        sig = vortex + rumble
        if creak is not None:
            cr = trim_silence(creak)
            cr = tile_to_dur(cr, dur) if len(cr) < len(sig) else cr[: len(sig)]
            sig += bp(cr, 200.0, 1600.0) * pulse * 0.36
        return fade(norm(sig, 0.92), 0.08, 0.12)

    if kind == "laminar_whoosh":
        # Silky clean laminar airflow gliding effortlessly past tapered nose fairing
        t = time_axis(dur)
        fc = np.linspace(520.0, 1280.0, len(t))
        air = swept_bp(pink(dur, rng), fc, bw_ratio=0.26) * env_ar(dur, 0.28, 0.85)
        calm = sweep(np.linspace(196.0, 220.0, len(t))) * env_ar(dur, 0.35, 1.1) * 0.22
        return fade(norm(air * 0.8 + calm, 0.76), 0.1, 0.35)

    if kind == "equilibrium_chord":
        # Subtle warm harmonic resolution pad (grounded fifth + octave, non-cheesy acoustic resonance)
        t = time_axis(dur)
        env = env_ar(dur, 0.55, 1.8)
        sig = (
            sweep(110.0, dur) * 0.42
            + sweep(165.0, dur) * 0.32
            + sweep(220.0, dur) * 0.24
            + sweep(330.0, dur) * 0.14
        ) * env
        return fade(norm(lp(sig, 1800.0), 0.68), 0.3, 0.9)

    if kind == "callout_tick":
        # Ultra-clean subtle editorial precision micro-tick
        exc = hp(noise(0.012, rng), 2400.0) * env_exp(0.012, 0.002)
        tick = modal(exc, [(1850 * p_var, 0.014, 0.7), (3620 * p_var, 0.008, 0.4)], tail_sec=0.07)
        return fade(norm(tick, 0.55), 0.001, 0.02)

    return None


def main() -> None:
    ev_path = os.path.join(ROOT, "audio", "events.json")
    narr_path = os.path.join(ROOT, "audio", "narration.wav")
    out_path = os.path.join(ROOT, "audio", "mix.wav")

    ev_data = json.load(open(ev_path, "r", encoding="utf-8"))
    dur = float(ev_data["dur"])
    events = ev_data["ev"]

    rng = make_rng(7)
    vo = bus(dur)
    fx = bus(dur)
    amb = bus(dur)

    # 1. Narration voice track (clean compression + gentle high-pass)
    if os.path.exists(narr_path):
        narr = hp(load_wav(narr_path, mono=True), 75.0)
        narr = compress(narr, threshold=0.26, ratio=3.0, attack=0.005, release=0.09)
        add(vo, narr, at_sec=LEAD_IN, gain=0.96, pan=0.0)

    # 2. Physics-driven foley & scene-locked ambience from exact window.EV
    matched = 0
    unmatched = []
    for e in events:
        etype = str(e["type"])
        at_sec = float(e["t"])
        vel = float(e.get("v", 1.0))
        pan = float(e.get("pan", 0.0))

        if etype.startswith("amb_"):
            bed = build_ambience_segment(e, rng)
            if bed is not None:
                matched += 1
                add(amb, bed, at_sec=at_sec, gain=vel * 0.26)
            else:
                unmatched.append(etype)
            continue

        sig = build_event_sound(e, rng)
        if sig is not None:
            matched += 1
            base_gain = 0.24 if etype == "callout_tick" else 0.54
            add(fx, sig, at_sec=at_sec, gain=vel * base_gain, pan=pan)
        else:
            unmatched.append(etype)

    # 3. Acoustic glue, look-ahead ducking under voice, and transparent brickwall limiting
    fx = room(fx, size=0.38, mix=0.18, predelay=0.014, damp=0.55)
    amb = duck(amb, vo, amount=0.52, threshold=0.018, hold=0.22, smooth=0.18)
    fx = duck(fx, vo, amount=0.22, threshold=0.025, hold=0.16, smooth=0.14)

    mix = limit(vo + fx + amb, ceiling=0.94)
    save_wav(out_path, mix, SR)

    def rms_db(b: np.ndarray) -> float:
        return float(20.0 * np.log10(np.sqrt(np.mean(b * b)) + 1e-9))

    print(
        f"events {matched}/{len(events)} | "
        f"vo {rms_db(vo):.1f}dB | fx {rms_db(fx):.1f}dB | amb {rms_db(amb):.1f}dB | "
        f"mix {rms_db(mix):.1f}dB -> audio/mix.wav"
    )
    if unmatched:
        print(f"WARNING unmatched events: {unmatched}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
