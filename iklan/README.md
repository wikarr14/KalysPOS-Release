# Iklan KalysPOS Flash Sale 9:16 — siap unggah Instagram Reels & TikTok

Video vertikal **1080 × 1920, 30 fps, H.264 + AAC 48 kHz stereo**, berbahasa Indonesia, dirender otomatis oleh GitHub Actions setiap folder `iklan/` berubah, lalu diunggah ke rilis `iklan`.

## Unduh MP4

https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-flashsale.mp4

Versi iklan sebelumnya (45 detik) tetap tersedia di:

https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-iklan.mp4

## Alur iklan

Narasi memakai voice-over yang diunggah ke folder `iklan/Voice-Over/` (bukan suara TTS). Tempo tiap adegan mengikuti suara itu: CI menjalankan Whisper untuk membaca waktu setiap kata, lalu mencocokkannya dengan naskah per adegan di `scenes.json` sehingga pergantian visual jatuh pas di jeda kalimat.

| Adegan | Narasi |
| --- | --- |
| hook | Mengelola usaha... seharusnya tidak serumit itu. |
| bayangkan | Bayangkan, jika seluruh transaksi, stok bahan baku, harga modal, hingga keuntungan usaha... |
| satuaplikasi | bisa kamu pantau dalam satu aplikasi. |
| intro | Perkenalkan... KALYS POS. |
| android | Satu aplikasi kasir Android, dengan fitur lengkap untuk kafe, warung kopi, restoran, dan toko. |
| transaksi | Transaksi lebih cepat. |
| stok | Stok terpotong otomatis. |
| hpp | HPP langsung terhitung. |
| laporan | Dan laporan keuntungan tersaji secara lengkap. |
| terintegrasi | Terintegrasi antar perangkat, |
| qrstruk | dilengkapi QR meja, cetak struk, |
| owner | serta akses khusus pemilik usaha. |
| offline | Bahkan, ketika internet mati... bisnis kamu tetap bisa berjalan. |
| kabar | Dan sekarang... ada kabar menarik untuk kamu. |
| flash | FLASH SALE KALYS POS! |
| harganormal | Dari harga normal... tiga ratus delapan puluh sembilan ribu rupiah. |
| kinihanya | Kini, hanya... |
| hargapromo | SERATUS LIMA PULUH SEMBILAN RIBU RUPIAH! |
| bukan | Bukan harga bulanan. Bukan biaya tahunan. |
| selamanya | Cukup sekali bayar... untuk selamanya! |
| update | Termasuk garansi update aplikasi seumur hidup, tanpa biaya tambahan. |
| jangan | Jangan lewatkan kesempatan ini. |
| promo | Dapatkan sebelum promo selesai. |
| cta | DM sekarang, atau klik link offer ini. |
| penutup | KalysPOS. Mudah. Cepat. Terarah. Syarat dan ketentuan berlaku. |

## Mengganti voice-over atau naskah

1. Taruh berkas suara (mp3, wav, atau m4a) di `iklan/Voice-Over/`. Satu berkas utuh boleh; beberapa berkas akan disambung berurutan dengan jeda 0,3 detik.
2. Bila naskahnya berubah, sesuaikan `text` tiap adegan di `scenes.json` agar sama dengan yang diucapkan. Urutan adegan mengikuti daftar di sana.
3. Commit lalu push — workflow `Render Iklan` menyusun `iklan_build/voice.wav`, `timeline.json`, musik latar, dan merender MP4 baru.

Bila Whisper gagal atau kata yang cocok terlalu sedikit, waktu adegan dibagi proporsional mengikuti panjang naskah (dicatat di log workflow) sehingga render tetap jalan.

## Berkas

- `index.html` — animasi kanvas 9:16 (dipakai renderer; bisa diputar tanpa suara lewat tombol Run)
- `scenes.json` — naskah tiap adegan untuk pencocokan suara + `preview` (perkiraan detik untuk pratinjau tanpa suara)
- `voice.py` — merapikan volume voice-over dari `Voice-Over/`, menyambungnya, dan menyelaraskan tiap adegan dengan suara lewat Whisper
- `audio.py` — musik latar orisinal + ducking + efek transisi, ting, dan dentuman di adegan promo
- `render.py` — tangkap 30 bingkai/detik lewat Chromium
- `Voice-Over/` — berkas narasi dari pemilik toko
- `assets/` — foto latar kafe dari Coverr (lisensi komersial bebas, tanpa atribusi wajib)
