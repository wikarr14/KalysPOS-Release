# Iklan KalysPOS 9:16 — siap unggah Instagram Reels & TikTok

Video vertikal **1080 × 1920, 30 fps, H.264 + AAC 48 kHz stereo**, berbahasa Indonesia, dirender otomatis oleh GitHub Actions setiap folder `iklan/` berubah, lalu diunggah ke rilis `iklan`.

## Unduh MP4

Dua versi aktif — voice-over "KalysPOS Enerjik 2", demo satu sesi memakai aplikasi di dalam HP mengambang (pop out), latar pembuka baru, gerakan pegas halus, musik latar ceria yang pelan. Gaya dengan sangat berbeda:

- **Aurora** (gelap sinematik, aksen hijau limau & emas, teks rata tengah):
  https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-aurora.mp4
- **Krem** (terang editorial, kertas krem, tinta hijau, teks rata kiri):
  https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-krem.mp4

Versi sebelumnya tetap tersedia di rilis yang sama:

- https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-demo-sesi.mp4 (demo sesi langsung, layar penuh datar)
- https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-demo.mp4 (demo potongan per kalimat)
- https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-enerjik2.mp4 (Enerjik 2, kartu animasi)
- https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-flashsale.mp4 (flash sale, voice-over Calm & Deep)
- https://github.com/wikarr14/KalysPOS-Release/releases/download/iklan/kalyspos-iklan.mp4 (versi lama 45 detik)

## Alur dan gaya video

Seluruh video memakai satu panggung yang sama dari awal sampai akhir: HP diam di tengah (tanpa goyang, tanpa zoom, tanpa gerak masuk) dengan latar yang sama. Seluruh isi — adegan keluhan pembuka, sesi demo aplikasi, dan bagian flash sale — digambar rapi di dalam layar HP, jadi tidak ada yang menumpuk dengan bingkai. Adegan kartu masuk dengan popping halus (bukan sapuan slide), tanpa layar kartu penuh. Di tengahnya, aplikasi diperagakan sebagai satu sesi mulus di dalam layar HP: aplikasi dibuka → beranda → menu → Kasir (POS) → ketuk produk → Bayar → Lunas → Cetak struk → Produk & Persediaan (stok turun) → Resep & HPP → Laporan Bisnis → Sinkronisasi Cloud → Meja & QR Meja → Kasir mode offline → Lunas tersimpan di HP. Kartu info popping keluar dari layar HP mengikuti aksi, dan penunjuk sentuh mengalir dari satu ketukan ke ketukan berikutnya. Antar adegan hanya berganti isi layar dengan pudar halus.

Gaya diatur lewat `index.html?style=aurora` atau `?style=krem`. Daftar video yang dirender ada di isian `videos` pada `scenes.json`; setiap push merender semua gaya lalu mengunggah tiap MP4 ke rilis `iklan`.

Musik latar dibuat di audio.py: akor mayor ceria (C-G-Am-F) dengan arpeggio dan bass lembut, volumenya sangat pelan dan diturunkan lagi saat narasi bicara (ducking) supaya tidak menutup suara narasi.

Narasi memakai voice-over di `iklan/Voice-Over/` sesuai isian `voice` di `scenes.json`. Isian `times` (detik akhir tiap adegan) mengunci tempo agar render selalu sinkron; kosongkan `times` untuk menghitung ulang lewat Whisper.

| Adegan | Narasi |
| --- | --- |
| ramai | Jualan ramai setiap hari, |
| bingung | tapi pas ditanya untung bersihnya berapa... malah bingung? |
| stokselisih | Stok bahan sering selisih, |
| modalmanual | harga modal masih dihitung manual, |
| rekapmalam | dan tiap malam masih harus rekap penjualan satu per satu. |
| internetmati | Belum lagi kalau internet mati, kasir malah nggak bisa dipakai! |
| saatnya | Nah, kalau kamu masih ngalamin semua itu, |
| beralih | sudah saatnya beralih ke KalysPOS! |
| praktis | Aplikasi kasir Android yang bikin pengelolaan usaha kamu jadi jauh lebih praktis. |
| produk | Setiap produk terjual, stok bahan baku otomatis berkurang. |
| hpp | HPP langsung terhitung. |
| pantau | Omzet, pengeluaran, sampai laba bersih, bisa langsung kamu pantau! |
| sinkron | Bahkan, bisa sinkron beberapa HP, |
| qrstruk | cetak struk, pakai QR meja, |
| offline | dan tetap bisa transaksi tanpa internet! |
| kabarbaik | Dan kabar baiknya, |
| flashsale | sekarang KalysPOS lagi mengadakan flash sale! |
| harganormal | Dari harga normal tiga ratus delapan puluh sembilan ribu rupiah... |
| sekarang | Sekarang, cuma... |
| hargapromo | Seratus lima puluh sembilan ribu rupiah! |
| hemat | Hemat dua ratus tiga puluh ribu rupiah! |
| bukan | Dan ingat, ini bukan harga bulanan, bukan juga tahunan. |
| selamanya | Cukup sekali bayar, untuk selamanya! |
| update | Plus, garansi update aplikasi seumur hidup, tanpa biaya tambahan! |
| jangan | Jangan sampai kelewatan! |
| promo | Dapatkan KalysPOS sebelum promo selesai! |
| cta | Langsung DM atau klik link offer ini sekarang! |
| penutup | KalysPOS. Mudah. Cepat. Terarah. |
| sk | Syarat dan ketentuan berlaku. |

## Mengganti voice-over atau naskah

1. Taruh berkas suara (mp3, wav, atau m4a) di `iklan/Voice-Over/`.
2. Di `scenes.json`, isi `"voice"` dengan nama berkasnya (boleh satu nama atau daftar berkas yang disambung berurutan), dan `"output"` dengan nama MP4 yang diinginkan.
3. Sesuaikan `text` tiap adegan dengan yang diucapkan; urutan adegan mengikuti daftar di sana. Isian `times` (detik akhir tiap adegan) dipakai untuk tempo tetap; kosongkan atau hapus `times` bila ingin waktu dihitung ulang otomatis lewat Whisper. Bila `times` ada tetapi durasi suara berbeda lebih dari 1 detik, Whisper dipakai sebagai cadangan.
4. Commit lalu push — workflow `Render Iklan` menyusun `iklan_build/voice.wav`, `timeline.json`, musik latar, dan merender MP4 baru.

Bila `"voice"` dikosongkan, semua berkas suara di `Voice-Over/` dipakai berurutan. Bila Whisper gagal atau kata yang cocok terlalu sedikit, waktu adegan dibagi proporsional mengikuti panjang naskah (dicatat di log workflow) sehingga render tetap jalan.

## Berkas

- `index.html` — animasi kanvas 9:16 (dipakai renderer; bisa diputar tanpa suara lewat tombol Run)
- `scenes.json` — berkas suara (`voice`), nama keluaran (`output`), dan naskah tiap adegan untuk pencocokan suara + `preview` (perkiraan detik untuk pratinjau tanpa suara)
- `voice.py` — merapikan volume voice-over, menyambungnya, dan menyelaraskan tiap adegan dengan suara lewat Whisper
- `audio.py` — musik latar orisinal yang ceria dan pelan + ducking + efek transisi, ting, dan dentuman di adegan promo
- `render.py` — tangkap 30 bingkai/detik lewat Chromium
- `check.py` — uji sintaks JavaScript dan gambar semua adegan sekilas sebelum render
- `Voice-Over/` — berkas narasi dari pemilik toko
- `assets/` — foto latar kafe dari Coverr (lisensi komersial bebas, tanpa atribusi wajib)
