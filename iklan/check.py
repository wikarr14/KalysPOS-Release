"""Uji cepat iklan sebelum render penuh.

1. Sintaks JavaScript di dalam index.html diperiksa dengan `node --check`.
2. Semua adegan di kanvas digambar pada beberapa titik waktu lewat Chromium
   untuk tiap gaya video; galat JavaScript apa pun membuat skrip ini gagal.
"""
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
INDEX = HERE / 'index.html'


def check_syntax():
    node = shutil.which('node')
    if not node:
        print('Lewati pemeriksaan sintaks: node tidak ada.', flush=True)
        return
    html = INDEX.read_text(encoding='utf-8')
    found = re.search(r'<script>(.*?)</script>', html, re.S)
    if not found:
        raise SystemExit('Skrip animasi tidak ditemukan di index.html')
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as handle:
        handle.write(found.group(1))
        temp = handle.name
    result = subprocess.run([node, '--check', temp], capture_output=True, text=True)
    if result.returncode != 0:
        raise SystemExit('Galat sintaks JavaScript:\n' + result.stderr)
    print('Sintaks JavaScript OK.', flush=True)


def check_render():
    config = json.loads((HERE / 'scenes.json').read_text(encoding='utf-8'))
    timeline = []
    cursor = 0.0
    for scene in config['scenes']:
        timeline.append({'id': scene['id'], 'start': round(cursor, 3), 'end': round(cursor + 2.0, 3)})
        cursor += 2.0
    styles = [item.get('style', '') for item in config.get('videos', [])] or ['aurora']
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--force-color-profile=srgb'])
        for style in styles:
            url = 'file://' + str(INDEX) + '?render=1&style=' + style
            page = browser.new_page(viewport={'width': 1080, 'height': 1920}, device_scale_factor=1)
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.goto(url, wait_until='networkidle')
            page.evaluate(
                "() => Promise.all(Array.from(document.images).map(img => "
                "img.complete ? 1 : new Promise(done => { img.onload = done; img.onerror = done; })))"
            )
            page.evaluate('(tl) => window.initRender(tl)', timeline)
            for i in range(len(timeline)):
                for frac in (0.05, 0.5, 0.92, 0.999):
                    page.evaluate('(t) => window.setTime(t)', timeline[i]['start'] + 2.0 * frac)
            page.close()
            print('Gaya ' + style + ' OK: ' + str(len(timeline)) + ' adegan digambar tanpa galat.', flush=True)
        browser.close()
    if errors:
        raise SystemExit('Galat JavaScript saat menggambar: ' + ' | '.join(errors))


def main():
    check_syntax()
    check_render()


if __name__ == '__main__':
    main()
