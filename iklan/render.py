"""Render bingkai iklan KalysPOS (1080x1920) dari iklan/index.html.

Pemakaian: python iklan/render.py [gaya] [folder_bingkai]
Memakai Playwright + Chromium headless: tiap bingkai diambil setelah
window.setTime(t) dipanggil, jadi animasinya deterministik dan mulus.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IKLAN = os.path.join(ROOT, "iklan")
OUT = os.path.join(ROOT, "iklan_build")
FPS = 30


def main():
    style = sys.argv[1] if len(sys.argv) > 1 else ""
    frames_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(OUT, "frames")
    os.makedirs(frames_dir, exist_ok=True)
    for name in os.listdir(frames_dir):
        if name.endswith(".jpg"):
            os.remove(os.path.join(frames_dir, name))

    with open(os.path.join(OUT, "timeline.json"), encoding="utf-8") as handle:
        timeline = json.load(handle)
    total = float(timeline[-1]["end"]) + 0.25
    frames = int(round(total * FPS))
    url = "file://" + os.path.join(IKLAN, "index.html") + "?render=1"
    if style:
        url += "&style=" + style
    print("Gaya " + (style or "bawaan") + " • total " + format(total, ".2f") + " detik, " + str(frames) + " bingkai", flush=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-color-profile=srgb"])
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto(url, wait_until="networkidle")
        page.evaluate(
            "() => Promise.all(Array.from(document.images).map(img => "
            "img.complete ? 1 : new Promise(done => { img.onload = done; img.onerror = done; })))"
        )
        try:
            page.evaluate("() => document.fonts.ready")
        except Exception as error:  # font opsional; tetap lanjut
            print("Peringatan font: " + str(error), flush=True)
        page.evaluate("(tl) => window.initRender(tl)", timeline)
        for index in range(frames):
            t = index / FPS
            page.evaluate("(t) => window.setTime(t)", t)
            page.screenshot(
                path=os.path.join(frames_dir, "frame_" + format(index, "05d") + ".jpg"),
                type="jpeg",
                quality=90,
            )
            if index % 60 == 0:
                print("  bingkai " + str(index) + "/" + str(frames), flush=True)
        browser.close()
    print("Selesai render " + str(frames) + " bingkai.", flush=True)


if __name__ == "__main__":
    main()
