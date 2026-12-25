# KalysPOS — Backend Google Sheet (Apps Script)

Folder ini berisi `Code.gs`, script yang ditempel ke Google Sheet **template**
milik developer. Pembeli menyalin sheet template ("make a copy"), lalu
menjalankan menu **KalysPOS > Pasang database** dan men-deploy Web App sendiri.

## Untuk developer (sekali saja)

1. Buat Google Sheet baru (kosong), beri nama mis. **KalysPOS — Database Toko**.
2. Buka **Extensions > Apps Script**, hapus kode contoh, tempel isi `Code.gs`,
   simpan.
3. Reload Google Sheet, muncul menu **KalysPOS**.
4. Jalankan **KalysPOS > Pasang database** (membuat tab `Sinkron`, `Perangkat`,
   `Lisensi`).
5. Atur berbagi sheet: **Anyone with the link — Viewer** (pembeli hanya perlu
   menyalin, bukan mengedit template).
6. Salin link berbagi itu ke format **make a copy**:
   `https://docs.google.com/spreadsheets/d/<ID_SHEET>/copy`
7. Bagikan link "make a copy" itu di halaman pembelian / panduan pembeli.

Pembeli tidak perlu dikirimi kode atau kunci apa pun. Rahasia sinkron adalah
URL Web App `/exec` milik tiap pembeli sendiri.

## Yang dikerjakan script

- Menu **KalysPOS > Pasang database** menyiapkan tab `Sinkron`, `Perangkat`,
  `Lisensi`.
- Web App (`doGet` / `doPost`) melayani:
  - `GET ?page=ping` → cek sambungan.
  - `GET ?page=events&toko=<room>&device=<id>&since=<ms>` → ambil peristiwa baru.
  - `GET ?page=devices&toko=<room>` → daftar HP terdaftar.
  - `POST` `events_push` → simpan peristiwa baru (maks 3 HP per ruang sinkron).
  - `POST` `device_remove`, `license`.
- Peristiwa lebih tua dari 730 hari dibersihkan otomatis saat tab membesar.

## Catatan

- Aplikasi KalysPOS hanya membutuhkan URL `/exec` (satu kolom isian di menu
  **Sinkronisasi Cloud** atau tempel lewat **Pindai QR**).
- Kunci ruang sinkron diturunkan dari serial lisensi, bukan dikirim sebagai
  rahasia terpisah.
- Akses Web App harus **Anyone** dan **Execute as: Me** (akun pemilik sheet).
- Jika `Code.gs` diubah di kemudian hari, pembeli tidak otomatis mendapat
  pembaruan; developer bisa membagikan ulang template atau meminta pembeli
  menempel versi baru.
