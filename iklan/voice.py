"""Siapkan voice-over KalysPOS dan sejajarkan adegan dengan naskah.

Membaca berkas suara di iklan/Voice-Over/, merapikan volumenya, lalu memakai
Whisper (faster-whisper) untuk mendapatkan waktu tiap kata yang terucap.
Kata-kata naskah di scenes.json dicocokkan ke hasil transkrip sehingga tiap
adegan mendapat rentang waktu yang pas dengan suara. Bila Whisper gagal atau
tidak tersedia, waktu dibagi proporsional mengikuti panjang naskah.

Hasil: iklan_build/voice.wav (48 kHz mono) dan iklan_build/timeline.json.
"""
import difflib
import json
import re
import subprocess
import traceback
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'iklan_build'
VOICE_DIR = HERE / 'Voice-Over'
RATE = 48000
LEAD = 0.35
TAIL = 1.6
PRE = 0.12
MIN_SCENE = 0.4
MODEL = 'small'
EXTS = ('.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac')


def voice_files(config):
    chosen = config.get('voice')
    if chosen:
        names = chosen if isinstance(chosen, list) else [chosen]
        files = [HERE / name for name in names]
        missing = [name for name, item in zip(names, files) if not item.is_file()]
        if missing:
            raise SystemExit('Berkas voice-over tidak ada: ' + ', '.join(missing))
        return files
    files = sorted(
        p for p in VOICE_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in EXTS and not p.name.startswith('.')
    )
    if not files:
        raise SystemExit('Berkas voice-over tidak ada di ' + str(VOICE_DIR))
    return files


def decode(path):
    """Ubah satu berkas suara menjadi PCM 48 kHz mono yang volumenya sudah rata."""
    return subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(path),
        '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar', str(RATE), '-ac', '1', '-f', 's16le', '-',
    ])


def build_voice(files):
    """Tulis voice.wav: hening pembuka, semua berkas VO, hening penutup."""
    path = OUT / 'voice.wav'
    with wave.open(str(path), 'wb') as audio:
        audio.setparams((1, 2, RATE, 0, 'NONE', ''))
        audio.writeframes(bytes(2 * int(RATE * LEAD)))
        for i, item in enumerate(files):
            if i:
                audio.writeframes(bytes(2 * int(RATE * 0.3)))
            audio.writeframes(decode(item))
        audio.writeframes(bytes(2 * int(RATE * TAIL)))
    with wave.open(str(path), 'rb') as audio:
        return audio.getnframes() / RATE


def tokens_of(text):
    return re.findall(r'[0-9a-zA-Z]+', text.lower())


def script_tokens(scenes):
    toks, owner = [], []
    for i, scene in enumerate(scenes):
        for tok in tokens_of(scene.get('text', '')):
            toks.append(tok)
            owner.append(i)
    return toks, owner


def load_pcm(wav_path):
    """Baca voice.wav (48 kHz mono 16-bit) menjadi array float32 16 kHz.

    Dibaca langsung tanpa decoder PyAV supaya tidak bergantung pada versi av.
    """
    import numpy as np
    with wave.open(str(wav_path), 'rb') as audio:
        raw = audio.readframes(audio.getnframes())
    pcm = np.frombuffer(raw, dtype='<i2').astype('float32') / 32768.0
    usable = len(pcm) - len(pcm) % 3
    pcm = pcm[:usable].reshape(-1, 3).mean(axis=1)
    return pcm.astype('float32')


def transcribe(audio, prompt):
    """Transkrip per kata dengan penanda waktu; kosong bila Whisper tidak jalan."""
    from faster_whisper import WhisperModel
    model = WhisperModel(MODEL, device='cpu', compute_type='int8')
    segments, _info = model.transcribe(
        audio,
        language='id',
        beam_size=5,
        word_timestamps=True,
        initial_prompt=prompt,
    )
    words = []
    for seg in segments:
        for item in (seg.words or []):
            toks = tokens_of(item.word)
            if not toks:
                continue
            a, b = float(item.start), float(item.end)
            span = max(0.02, b - a)
            for k, tok in enumerate(toks):
                words.append((
                    tok,
                    a + span * k / len(toks),
                    a + span * (k + 1) / len(toks),
                ))
    return words


def match_times(toks, heard):
    times = [None] * len(toks)
    heard_text = [item[0] for item in heard]
    matcher = difflib.SequenceMatcher(None, toks, heard_text, autojunk=False)
    for a, b, size in matcher.get_matching_blocks():
        for k in range(size):
            times[a + k] = (heard[b + k][1], heard[b + k][2])
    return times


def spoken_seconds(toks, a, b):
    """Perkiraan lama mengucapkan token a..b (sekitar 12 huruf per detik)."""
    return sum(len(toks[k]) + 2 for k in range(a, b)) / 12.0


def place(times, toks, a, b, t0, t1):
    if a >= b:
        return
    if t1 <= t0 + 0.04:
        t1 = t0 + max(0.05, spoken_seconds(toks, a, b))
    weights = [len(toks[k]) + 2 for k in range(a, b)]
    total = max(1, sum(weights))
    cursor = t0
    for k in range(a, b):
        dur = (t1 - t0) * weights[k - a] / total
        times[k] = (cursor, cursor + dur)
        cursor += dur


def fill_times(times, toks, start, end):
    """Isi kata yang tidak cocok: interpolasi di antara jangkar, atau perkiraan."""
    anchors = [i for i in range(len(times)) if times[i] is not None]
    if not anchors:
        weights = [len(tok) + 2 for tok in toks]
        total = max(1, sum(weights))
        cursor = start
        for k, tok in enumerate(toks):
            dur = (end - start) * weights[k] / total
            times[k] = (cursor, cursor + dur)
            cursor += dur
        return times

    first = anchors[0]
    if first > 0:
        t1 = times[first][0]
        t0 = max(0.0, t1 - spoken_seconds(toks, 0, first))
        place(times, toks, 0, first, t0, t1)

    for x, y in zip(anchors, anchors[1:]):
        if y > x + 1:
            t0 = times[x][1]
            t1 = times[y][0]
            if t1 <= t0 + 0.04:
                t1 = t0 + spoken_seconds(toks, x + 1, y)
            place(times, toks, x + 1, y, t0, t1)

    last = anchors[-1]
    if last < len(times) - 1:
        t0 = times[last][1]
        t1 = t0 + spoken_seconds(toks, last + 1, len(times))
        place(times, toks, last + 1, len(times), t0, t1)
    return times


def sanitize(times):
    """Pastikan waktu tidak mundur dan tiap kata punya durasi masuk akal."""
    last = 0.0
    for k, (a, b) in enumerate(times):
        a = max(a, last)
        b = max(b, a + 0.04)
        times[k] = (a, b)
        last = a
    return times


def scene_spans(times, owner, count):
    spans = [[None, None] for _ in range(count)]
    for (a, b), i in zip(times, owner):
        span = spans[i]
        span[0] = a if span[0] is None else min(span[0], a)
        span[1] = b if span[1] is None else max(span[1], b)
    return spans


def build_timeline(scenes, spans, total):
    bounds = [0.0]
    for i in range(1, len(scenes)):
        start_i = spans[i][0] if spans[i][0] is not None else bounds[-1] + MIN_SCENE
        prev_end = spans[i - 1][1] if spans[i - 1][1] is not None else bounds[-1]
        cand = start_i - PRE
        if cand < prev_end + 0.05:
            cand = (prev_end + start_i) / 2 if start_i > prev_end else prev_end + 0.05
        if cand < bounds[-1] + MIN_SCENE:
            cand = min(start_i, bounds[-1] + MIN_SCENE)
        if cand <= bounds[-1] + 0.05:
            cand = bounds[-1] + 0.05
        bounds.append(round(cand, 3))
    bounds.append(round(total, 3))
    return [
        {'id': scenes[i]['id'], 'start': bounds[i], 'end': bounds[i + 1]}
        for i in range(len(scenes))
    ]


def main():
    OUT.mkdir(exist_ok=True)
    report = []

    def say(line):
        print(line, flush=True)
        report.append(line)

    config = json.loads((HERE / 'scenes.json').read_text(encoding='utf-8'))
    scenes = config['scenes']
    files = voice_files(config)
    total = build_voice(files)
    toks, owner = script_tokens(scenes)
    say('Voice-over: ' + str(len(files)) + ' berkas, ' + format(total, '.2f') + ' detik')

    fixed = config.get('times')
    if fixed and len(fixed) == len(scenes) and abs(float(fixed[-1]) - total) <= 1.0:
        prev = 0.0
        timeline = []
        for i, scene in enumerate(scenes):
            end = float(fixed[i])
            timeline.append({'id': scene['id'], 'start': round(prev, 3), 'end': round(end, 3)})
            prev = end
        say('Timeline tetap dari scenes.json (' + str(len(timeline)) + ' adegan).')
        for item in timeline:
            say('  ' + item['id'].ljust(14) + format(item['start'], '7.2f') + ' -> ' + format(item['end'], '7.2f'))
        say('Timeline selesai: ' + format(total, '.2f') + ' detik')
        (OUT / 'timeline.json').write_text(json.dumps(timeline, indent=1))
        (OUT / 'report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
        return
    if fixed:
        say('Isian times tidak cocok dengan durasi suara, memakai Whisper.')

    times = None
    try:
        prompt = ' '.join(scene.get('text', '') for scene in scenes)[:900]
        heard = transcribe(load_pcm(OUT / 'voice.wav'), prompt)
        matched = match_times(toks, heard)
        usable = sum(1 for item in matched if item is not None)
        say('Kata cocok dengan transkrip: ' + str(usable) + '/' + str(len(toks)))
        if usable >= max(4, len(toks) // 5):
            times = sanitize(fill_times(matched, toks, LEAD, total - TAIL))
    except Exception as error:  # Whisper opsional; tetap lanjut dengan perkiraan
        say('Peringatan transkripsi: ' + repr(error))
        report.append(traceback.format_exc())

    if times is None:
        say('Waktu adegan dibagi proporsional (tanpa Whisper).')
        times = sanitize(fill_times([None] * len(toks), toks, LEAD, total - TAIL))

    spans = scene_spans(times, owner, len(scenes))
    timeline = build_timeline(scenes, spans, total)
    (OUT / 'timeline.json').write_text(json.dumps(timeline, indent=1))
    for item in timeline:
        say('  ' + item['id'].ljust(14) + format(item['start'], '7.2f') + ' -> ' + format(item['end'], '7.2f'))
    say('Timeline selesai: ' + format(total, '.2f') + ' detik')
    (OUT / 'report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
