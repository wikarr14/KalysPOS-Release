"""Campur narasi, musik latar, dan efek transisi menjadi satu trek final.

Musik dibuat langsung di sini (pad hangat berpadu nada rendah, tanpa vokal)
supaya tidak bergantung pada berkas berlisensi apa pun. Volume musik diturunkan
otomatis saat narasi sedang berbicara (ducking).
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

# Pad: (frekuensi Hz) tiap 4 hitungan (2 detik) berulang, hangat dan tenang.
CHORDS = [
    (110.00, 164.81, 220.00, 261.63),   # Am
    (87.31, 130.81, 174.61, 220.00),    # F
    (130.81, 196.00, 261.63, 329.63),   # C
    (98.00, 146.83, 196.00, 246.94),    # G
]
CHORD_SECONDS = 2.4
BELLS = {'beralih', 'flashsale', 'hargapromo', 'hemat', 'selamanya', 'penutup'}
IMPACTS = {'flashsale', 'hargapromo', 'hemat'}


def read_voice():
    with wave.open(str(OUT / 'voice.wav'), 'rb') as w:
        n = w.getnframes()
        raw = w.readframes(n)
    samples = struct.unpack('<' + 'h' * n, raw)
    return [s / 32768.0 for s in samples]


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

    rng = random.Random(20261225)
    out_l = [0.0] * n
    out_r = [0.0] * n

    pad_gain = 0.085
    whoosh_len = int(0.5 * RATE)
    for idx in range(n):
        t = idx / RATE
        chord = CHORDS[int(t // CHORD_SECONDS) % len(CHORDS)]
        # pad belum masuk sampai setelah hook 1,5 detik
        ramp = min(1.0, max(0.0, (t - 0.2) / 2.5))
        pad = 0.0
        for f in chord:
            pad += math.sin(2 * math.pi * f * t) + 0.35 * math.sin(2 * math.pi * f * 2.003 * t)
        pad *= 0.25 * ramp * pad_gain
        duck = 1.0 - 0.62 * smooth[min(idx // win, len(smooth) - 1)]
        out_l[idx] = voice[idx] + pad * duck
        out_r[idx] = voice[idx] + pad * duck * 0.94

    # whoosh halus di tiap pergantian adegan
    for start, _id in marks:
        base = int((start - 0.12) * RATE)
        for j in range(whoosh_len):
            i = base + j
            if i < 0 or i >= n:
                continue
            x = j / whoosh_len
            env_w = math.sin(math.pi * x) ** 2
            noise = (rng.random() * 2 - 1) * 0.045 * env_w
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
            bell = math.sin(2 * math.pi * 880 * x) * math.exp(-x * 5.5) * 0.045
            bell += math.sin(2 * math.pi * 1318.5 * x) * math.exp(-x * 8) * 0.022
            out_l[i] += bell
            out_r[i] += bell * 0.82
    # dentuman rendah saat FLASH SALE dan harga promo muncul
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
            thump = math.sin(2 * math.pi * 52 * x) * math.exp(-x * 6.5) * 0.26
            thump += (rng.random() * 2 - 1) * math.exp(-x * 22) * 0.09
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
