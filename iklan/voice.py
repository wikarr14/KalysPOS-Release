"""Narasi iklan KalysPOS: satu garis suara per adegan + penanda waktu asli.

Tiap adegan punya rate/pitch sendiri supaya tempo dan tekanan mengikuti
perannya: hook cepat dan tegas, kalimat jualan lebih santai, penutup turun.
"""
import json
from pathlib import Path
import subprocess
import time
import wave

import edge_tts

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'iklan_build'
RATE = 48000
LEAD = 0.28
GAP = 0.24
TAIL = 0.7


def record(scene, voice):
    path = OUT / 'take.mp3'
    pitch = scene.get('pitch', '-2Hz')
    for attempt in range(3):
        try:
            edge_tts.Communicate(
                scene['voice'], voice, rate=scene['rate'], pitch=pitch
            ).save_sync(str(path))
            return subprocess.check_output(
                ['ffmpeg', '-v', 'error', '-i', str(path), '-ar', str(RATE), '-ac', '1', '-f', 's16le', '-']
            )
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def main():
    OUT.mkdir(exist_ok=True)
    config = json.loads((HERE / 'scenes.json').read_text(encoding='utf-8'))
    timeline = []
    with wave.open(str(OUT / 'voice.wav'), 'wb') as audio:
        audio.setparams((1, 2, RATE, 0, 'NONE', ''))
        audio.writeframes(bytes(2 * int(RATE * LEAD)))
        for i, scene in enumerate(config['scenes']):
            start = audio.tell() / RATE
            audio.writeframes(record(scene, config['voice']))
            spoken = audio.tell() / RATE
            pause = TAIL if i == len(config['scenes']) - 1 else GAP
            gap = max(int(pause * RATE), int(round((scene['seconds'] - (spoken - start)) * RATE)))
            audio.writeframes(bytes(2 * gap))
            timeline.append({'id': scene['id'], 'start': round(start, 3), 'end': round(audio.tell() / RATE, 3)})
    (OUT / 'timeline.json').write_text(json.dumps(timeline))
    print('Narasi selesai: ' + format(timeline[-1]['end'], '.2f') + ' detik', flush=True)


if __name__ == '__main__':
    main()
