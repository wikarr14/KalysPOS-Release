"""Campur narasi, musik latar ceria yang pelan, dan efek transisi menjadi satu trek final.

Musik dibuat langsung di sini: akor mayor ceria (C-G-Am-F) dengan arpeggio
marimba lembut dan bass tipis, tanpa berkas berlisensi. Volumenya sengaja
sangat pelan dan diturunkan lagi saat narasi berbicara (ducking) supaya
tidak pernah menutup suara narasi.
"""
import json
import math
import random
import struct
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'iklan_build'
RATE = 48000

# Akor mayor ceria, tiap akor 1 birama 2,4 detik (100 ketukan per menit).
BAR = 2.4
BEAT = 0.6
PROG = [
    (261.63, 329.63, 392.00, 130.81),   # C
    (196.00, 246.94, 293.66, 98.00),    # G
    (220.00, 261.63, 329.63, 110.00),   # Am
    (174.61, 220.00, 261.63, 87.31),    # F
]
ARP = [0, 2, 1, 2, 0, 2, 1, 2]
BELLS = {'beralih', 'flashsale', 'hargapromo', 'hemat', 'selamanya', 'penutup'}
IMPACTS = {'flashsale', 'hargapromo', 'hemat'}


def read_voice():
    with wave.open(str(OUT / 'voice.wav'), 'rb') as w:
        n = w.getnframes()
        raw = w.readframes(n)
    samples = struct.unpack('<' + 'h' * n, raw)
    return [s / 32768.0 for s in samples]


def add_note(buf_l, buf_r, start, freq, dur, amp, decay, pan):
    """Satu nada pendek (marimba lembut) masuk ke buffer stereo kiri/kanan."""
    i0 = int(start * RATE)
    ln = int(dur * RATE)
    total = len(buf_l)
    two_pi = 2.0 * math.pi
    for j in range(ln):
        i = i0 + j
        if i < 0 or i >= total:
            continue
        x = j / RATE
        env = math.exp(-x * decay) * min(1.0, x / 0.004)
        v = (math.sin(two_pi * freq * x) + 0.25 * math.sin(two_pi * freq * 2.0 * x)) * env * amp
        buf_l[i] += v * (1.0 - pan)
        buf_r[i] += v * pan


def main():
    voice = read_voice()
    n = len(voice)
    timeline = json.loads((OUT / 'timeline.json').read_text())
    marks = [(float(item['start']), item['id']) for item in timeline]

    # deteksi aktivitas suara untuk ducking
    win = 960  # 20 ms
    env = []
    for k in range(0, n, win):
        seg = voice[k:k + win]
        rms = math.sqrt(sum(x * x for x in seg) / max(1, len(seg)))
        env.append(min(1.0, rms / 0.05))
    # haluskan
    smooth = env[:]
    for i in range(1, len(env)):
        smooth[i] = 0.75 * env[i] + 0.25 * smooth[i - 1]

    # musik ceria: arpeggio, bass di ketukan 1 dan 3, nada pengisi ketukan 2 dan 4
    music_l = [0.0] * n
    music_r = [0.0] * n
    bars = int(n / RATE / BAR) + 2
    for b in range(bars):
        chord = PROG[b % len(PROG)]
        t0 = b * BAR
        for k in range(8):
            tone = chord[ARP[k]] * 2.0
            add_note(music_l, music_r, t0 + k * BEAT / 2.0, tone, 0.5, 0.042, 7.5, 0.44 if k % 2 else 0.56)
        add_note(music_l, music_r, t0, chord[3], 0.55, 0.05, 4.5, 0.5)
        add_note(music_l, music_r, t0 + 2 * BEAT, chord[3], 0.55, 0.05, 4.5, 0.5)
        add_note(music_l, music_r, t0 + BEAT, chord[2] * 2.0, 0.35, 0.024, 8.0, 0.5)
        add_note(music_l, music_r, t0 + 3 * BEAT, chord[1] * 2.0, 0.35, 0.024, 8.0, 0.5)

    rng = random.Random(20261225)
    out_l = [0.0] * n
    out_r = [0.0] * n
    two_pi = 2.0 * math.pi
    pad_gain = 0.012
    whoosh_len = int(0.5 * RATE)
    for idx in range(n):
        t = idx / RATE
        chord = PROG[int(t // BAR) % len(PROG)]
        # pad lembut masuk setelah pembuka
        ramp = min(1.0, max(0.0, (t - 0.15) / 1.8))
        pad = 0.0
        for f in chord[:3]:
            pad += math.sin(two_pi * f * t)
        pad *= 0.25 * ramp * pad_gain
        # ducking kuat: saat narasi bicara musik tinggal sekitar seperempat
        duck = 1.0 - 0.72 * smooth[min(idx // win, len(smooth) - 1)]
        out_l[idx] = voice[idx] + (pad + music_l[idx]) * duck
        out_r[idx] = voice[idx] + (pad + music_r[idx]) * duck

    # whoosh halus di tiap pergantian adegan
    for start, _id in marks:
        base = int((start - 0.12) * RATE)
        for j in range(whoosh_len):
            i = base + j
            if i < 0 or i >= n:
                continue
            x = j / whoosh_len
            env_w = math.sin(math.pi * x) ** 2
            noise = (rng.random() * 2 - 1) * 0.04 * env_w
            out_l[i] += noise
            out_r[i] += noise * 0.6
    # ting lembut hanya di adegan penting
    bell_len = int(0.9 * RATE)
    for start, sid in marks:
        if sid not in BELLS:
            continue
        base = int(start * RATE)
        for j in range(bell_len):
            i = base + j
            if i < 0 or i >= n:
                continue
            x = j / RATE
            bell = math.sin(two_pi * 880 * x) * math.exp(-x * 5.5) * 0.04
            bell += math.sin(two_pi * 1318.5 * x) * math.exp(-x * 8) * 0.02
            out_l[i] += bell
            out_r[i] += bell * 0.82
    # dentuman rendah saat FLASH SALE, harga promo, dan hemat
    thump_len = int(0.9 * RATE)
    for start, sid in marks:
        if sid not in IMPACTS:
            continue
        base = int(start * RATE)
        for j in range(thump_len):
            i = base + j
            if i < 0 or i >= n:
                continue
            x = j / RATE
            thump = math.sin(two_pi * 52 * x) * math.exp(-x * 6.5) * 0.24
            thump += (rng.random() * 2 - 1) * math.exp(-x * 22) * 0.08
            out_l[i] += thump
            out_r[i] += thump * 0.96

    peak = max(max(abs(v) for v in out_l), max(abs(v) for v in out_r), 1e-6)
    gain = min(1.0, 0.92 / peak)
    with wave.open(str(OUT / 'mix.wav'), 'wb') as w:
        w.setparams((2, 2, RATE, 0, 'NONE', ''))
        frames = bytearray()
        for i in range(n):
            frames += struct.pack('<hh', int(out_l[i] * gain * 32767), int(out_r[i] * gain * 32767))
        w.writeframes(bytes(frames))
    print('Mix selesai: ' + format(n / RATE, '.2f') + ' detik', flush=True)


if __name__ == '__main__':
    main()
