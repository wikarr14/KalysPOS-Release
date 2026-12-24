"""Voice over iklan KalysPOS memakai VoxCPM2 (Voice Design + cloning).

Menghasilkan:
  iklan_build/vo_ref.wav  contoh suara (dipakai untuk kloning antar adegan)
  iklan_build/voice.wav   trek suara lengkap (48 kHz)
  iklan_build/timeline.json  waktu mulai/selesai tiap adegan untuk render video
"""

import json
import os

import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IKLAN = os.path.join(ROOT, "iklan")
OUT = os.path.join(ROOT, "iklan_build")
MODEL_ID = "openbmb/VoxCPM2"


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(IKLAN, "scenes.json"), encoding="utf-8") as handle:
        config = json.load(handle)
    scenes = config["scenes"]
    design = config.get("voice_design", "")

    from voxcpm import VoxCPM

    print("Memuat model " + MODEL_ID + " di CPU…", flush=True)
    try:
        model = VoxCPM.from_pretrained(
            MODEL_ID, load_denoiser=False, device="cpu", optimize=False
        )
    except TypeError:
        model = VoxCPM.from_pretrained(MODEL_ID, load_denoiser=False, device="cpu")
    print("Model siap.", flush=True)

    sample_rate = int(model.tts_model.sample_rate)
    ref_path = os.path.join(OUT, "vo_ref.wav")
    clips = []

    for index, scene in enumerate(scenes):
        text = scene["voice"].strip()
        print("Adegan " + str(index + 1) + "/" + str(len(scenes)) + ": " + scene["id"], flush=True)
        # Versi voxcpm di PyPI belum menerima parameter seed di generate(),
        # jadi seed diatur langsung lewat torch/numpy sebelum tiap adegan.
        np.random.seed(42 + index)
        try:
            import torch

            torch.manual_seed(42 + index)
        except Exception:
            pass
        if index == 0:
            wav = model.generate(
                text=design + " " + text,
                cfg_value=2.0,
                inference_timesteps=10,
            )
            wav = np.asarray(wav, dtype=np.float32).reshape(-1)
            sf.write(ref_path, wav, sample_rate, subtype="PCM_16")
        else:
            wav = model.generate(
                text=text,
                reference_wav_path=ref_path,
                cfg_value=2.0,
                inference_timesteps=10,
            )
            wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        clips.append(wav)
        print(
            "  durasi " + format(len(wav) / sample_rate, ".2f") + " detik",
            flush=True,
        )

    lead = np.zeros(int(0.45 * sample_rate), dtype=np.float32)
    gap = np.zeros(int(0.40 * sample_rate), dtype=np.float32)
    tail = np.zeros(int(0.85 * sample_rate), dtype=np.float32)

    parts = [lead]
    cursor = len(lead)
    timeline = []
    for index, clip in enumerate(clips):
        start = cursor
        parts.append(clip)
        cursor += len(clip)
        rest = gap if index < len(clips) - 1 else tail
        parts.append(rest)
        cursor += len(rest)
        timeline.append({"start": start / sample_rate, "end": cursor / sample_rate})

    track = np.concatenate(parts)
    sf.write(os.path.join(OUT, "voice.wav"), track, sample_rate, subtype="PCM_16")
    with open(os.path.join(OUT, "timeline.json"), "w", encoding="utf-8") as handle:
        json.dump(timeline, handle, indent=2)
    print("Selesai: " + format(len(track) / sample_rate, ".2f") + " detik suara", flush=True)


if __name__ == "__main__":
    main()
