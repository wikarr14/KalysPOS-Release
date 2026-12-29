# Iklan KalysPOS 9:16 — siap unggah Instagram Reels & TikTok

Video vertikal **1080 × 1920, 30 fps, H.264 + AAC 48 kHz stereo**, sekitar **45 detik**, berbahasa Indonesia. Dibuat otomatis oleh GitHub Actions setiap folder `iklan/` berubah, lalu diunggah ke rilis `iklan`.

## Unduh MP4

https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-iklan.mp4

## Alur iklan

| Waktu | Adegan | Narasi |
| --- | --- | --- |
| 0–4 dtk | Hook: keluhan owner di kafe, garis merah di "SELISIH" | Stok selalu selisih. Laba cuma dikira-kira. Kasir harus online. |
| 4–8 dtk | Twist | Kalau itu yang bikin pusing, kasirnya belum benar. |
| 8–13 dtk | Perkenalan KalysPOS + logo | KalysPOS. Satu aplikasi untuk kasir, stok, dan laporan. Jalan tanpa internet. |
| 13–17 dtk | Kasir: ketuk pesanan, struk tercetak | Pesanan tinggal diketuk. Struk langsung tercetak. |
| 17–23 dtk | Resep & stok turun otomatis, HPP | Setiap kopi terjual, resepnya langsung memotong stok bahan, dan HPP ikut terhitung. |
| 23–30 dtk | Laporan laba bersih berjalan | Tutup buku, laba bersih sudah menunggu. Sesudah bahan, sesudah biaya operasional. |
| 30–37 dtk | PIN owner | Laporan dan setelan owner terkunci PIN. Karyawan fokus jualan, bukan lihat omzet. |
| 37–44 dtk | Sinkron multi-HP & Google Sheet milik toko | Pegang beberapa HP atau buka cabang? Data sinkron antar HP, lewat Google Sheet milik toko sendiri. |
| 44–50 dtk | Penutup: coba gratis 7 hari, lynk.id | KalysPOS. Coba gratis tujuh hari, di lynk titik id. |

## Caption siap tempel

**Instagram Reels**

> Stok selisih, laba cuma dikira-kira, kasir harus online? Kalau itu yang bikin pusing, kasirnya belum benar. 👇
>
> KalysPOS — satu aplikasi untuk kasir, stok, resep, HPP, dan laporan laba bersih. Jalan tanpa internet, data milik toko sendiri, sinkron antar HP lewat Google Sheet toko.
>
> Coba gratis 7 hari. Beli di lynk.id (tautan di bio).
>
> #aplikasikasir #kasirandroid #kafe #warungkopi #kalyspos #posindonesia #umkmindonesia

**TikTok**

> POV: stok selalu selisih dan laba cuma dikira-kira 😩 Kasirnya belum benar. KalysPOS: kasir, stok, HPP, laba bersih, PIN owner, sinkron antar HP. Coba gratis 7 hari di lynk.id. #kalyspos #aplikasikasir #kafe #umkm #kasirandroid

## Berkas

- `index.html` — animasi kanvas 9:16 (dipakai renderer; bisa diputar tanpa suara lewat tombol Run)
- `scenes.json` — naskah dan tempo tiap adegan + pengaturan suara
- `voice.py` — rekam narasi neural pria Indonesia per adegan (rate/pitch berbeda)
- `audio.py` — musik latar orisinal + ducking + efek transisi
- `render.py` — tangkap 30 bingkai/detik lewat Chromium
- `assets/` — foto latar kafe dari Coverr (lisensi komersial bebas, tanpa atribusi wajib)

## Catatan suara

Narasi memakai suara neural `id-ID-ArdiNeural` (pria, Indonesia). Bila ingin suara lain, ganti `voice` di `scenes.json` atau atur `rate`/`pitch` per adegan.
