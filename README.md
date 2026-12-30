# KalysPOS Release

Repo **publik** ini hanya tempat **Rilis APK KalysPOS**: aplikasi membaca rilis
terbaru di sini untuk memberi tahu pembeli kalau ada versi baru, dan pembeli
mengunduh APK-nya dari sini tanpa perlu login GitHub.

Kode sumber tetap **privat** di repo `Kasir`.

## Isinya

- Tidak ada kode aplikasi di repo ini, hanya APK yang dilampirkan di Rilis.
- Setiap build di repo Kasir mengirim `kalyspos.apk` ke sini otomatis (tag
  `v<nomor run>`) memakai secret `RELEASE_TOKEN`.
- Pemilik repo Kasir cukup menambah token itu sekali; tidak ada langkah manual
  setiap kali merilis.

## Database Google Sheet (Apps Script)

Template backend sinkron dan **panduan khusus pembeli** ada di folder `gas/`.
Mulai dari [Panduan Pembeli Google Sheets](gas/PANDUAN-PEMBELI.md) — atau versi
PDF-nya [Panduan-Pembeli-KalysPOS.pdf](gas/Panduan-Pembeli-KalysPOS.pdf) yang
dipakai sebagai tautan panduan di email pembeli: salin template resmi ke akun
toko, buat deployment Web App, lalu masukkan URL `/exec` di menu
**Sinkronisasi Cloud**. Pembeli tidak perlu menulis kode atau menyiapkan server.

## License Studio (untuk pemilik)

Studio lisensi ada di folder `studio/` repo ini dan **bisa langsung dibuka online
tanpa setelan apa pun** (repo publik):

- Buat, daftar, verifikasi, dan tab **Pro**:
  https://raw.githack.com/wikarr14/KalysPOS-Release/main/studio/index.html
- Halaman owner:
  https://raw.githack.com/wikarr14/KalysPOS-Release/main/studio/owner.html
- Serial lisensi **10 karakter** (`KPXXXXYMCC`); serial **Pro 6 karakter**
  dibuat otomatis dan tidak memakai satu pun karakter serial lisensi.
- Setelah push, raw.githack bisa butuh beberapa menit untuk memperbarui berkas.
- Kalau nanti GitHub Pages dinyalakan untuk repo ini (Settings > Pages >
  Source: GitHub Actions), tautannya jadi tetap:
  `https://wikarr14.github.io/KalysPOS-Release/studio/`.

## Cara pembeli mengunduh

## Cara pembeli mengunduh

1. Buka tab **Releases** di repo ini.
2. Pilih rilis paling atas (nomornya paling besar).
3. Unduh **kalyspos.apk**, lalu pasang di HP Android (izinkan "instal dari
   sumber tidak dikenal").
4. Memasang versi baru **menimpa** aplikasi lama; data kasir tetap ada.

## Alamat yang dipakai aplikasi

```
https://raw.githubusercontent.com/wikarr14/KalysPOS-Release/main/latest.json
```

Di aplikasi: **Pengaturan > Pembaruan aplikasi > Sumber pembaruan** sudah
berisi tautan itu sebagai bawaan, jadi pembeli baru tidak perlu mengisi apa pun.

File `latest.json` ditulis ulang otomatis setiap build dan berisi `code`, `name`,
`notes`, serta `apkUrl`. Dibaca dari raw.githubusercontent supaya tidak kena kuota
API GitHub (60 panggilan/jam per alamat IP → "Gagal memeriksa: HTTP 403").

Rilisnya sendiri tetap ada di tab **Releases** repo ini.
