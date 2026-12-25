# KalysPOS — Backend Google Sheet (Apps Script)

Folder ini berisi script dan manifest untuk Google Sheet **template** milik
developer. Pembeli menyalin sheet template ("make a copy"), lalu cukup klik
menu **KalysPOS > Pasang** — database dan deployment Web App dibuat otomatis,
dan URL `/exec` muncul di popup.

File:
- `Code.gs` — seluruh backend sinkron dan fungsi menu `Pasang`.
- `appsscript.json` — manifest (setting Web App + izin OAuth untuk deploy otomatis).
- `README.md` — panduan singkat developer/pembeli.

## Untuk developer (sekali saja)

1. Buat Google Sheet baru (kosong), beri nama mis. **KalysPOS — Database Toko**.
2. Buka **Extensions > Apps Script**, hapus kode contoh, tempel isi `Code.gs`.
3. Buka **Project Settings** (ikon roda gigi), centang **Show
   `appsscript.json` manifest file in editor**, lalu buka file `appsscript.json`
   di editor dan tempel isi `appsscript.json` dari folder ini.
4. Simpan (ikon disket). Reload Google Sheet agar menu **KalysPOS** muncul.
5. Jalankan **KalysPOS > Pasang** untuk menguji (membuat tab `Sinkron`, `Perangkat`, `Lisensi`, lalu popup URL).
6. Atur berbagi template: **Anyone with the link — Viewer**.
7. Bagikan link **make a copy**:
   `https://docs.google.com/spreadsheets/d/<ID_SHEET>/copy`
8. Pembeli membuka link itu di browser desktop / mode Situs desktop, menjalankan
   **KalysPOS > Pasang**, memberi izin sekali, lalu menyalin URL `/exec` dari
   popup. Jika popup meminta mengaktifkan **Google Apps Script API**, tautan
   `https://script.google.com/home/usersettings` sudah ditampilkan di popup.

## Yang dikerjakan menu Pasang

- Menyiapkan tab `Sinkron`, `Perangkat`, `Lisensi`.
- Memakai Apps Script API (`ScriptApp.getOAuthToken`, `UrlFetchApp`) untuk:
  - mengecek deployment Web App yang sudah ada (dipakai ulang, URL tidak berubah);
  - membuat versi script baru;
  - membuat deployment Web App (Execute as: Me, Who has access: Anyone).
- Menampilkan popup berisi URL `/exec`, tombol salin, tombol uji URL, tombol
  **Coba lagi** bila gagal, dan panduan deploy manual sebagai cadangan.

## Yang dikerjakan script

- Web App (`doGet` / `doPost`) melayani:
  - `GET ?page=ping` → cek sambungan.
  - `GET ?page=events&toko=<room>&device=<id>&since=<ms>` → ambil peristiwa baru.
  - `GET ?page=devices&toko=<room>` → daftar HP terdaftar.
  - `POST` `events_push` → simpan peristiwa baru (maks 3 HP per ruang sinkron).
  - `POST` `device_remove`, `license`.
- Peristiwa lebih tua dari 730 hari dibersihkan otomatis saat tab membesar.
- Kelonggaran 10 menit pada `since` untuk selisih jam antar HP; aplikasi
  menyaring duplikat lewat id peristiwa.

## Catatan

- Aplikasi KalysPOS hanya membutuhkan URL `/exec` (satu kolom isian di menu
  **Sinkronisasi Cloud** atau tempel lewat **Pindai QR**).
- Setiap pembeli mendapat project Apps Script sendiri (script ID, deployment,
  URL, dan kuota terpisah) karena file Drive disalin ke akun masing-masing.
- Kunci ruang sinkron diturunkan dari serial lisensi.
- Akses Web App harus **Anyone** dan **Execute as: Me** (akun pemilik sheet);
  ini sudah otomatis berkat manifest `webapp`.
- Jika `Code.gs` diubah di kemudian hari, pembeli tidak otomatis mendapat
  pembaruan; developer bisa membagikan ulang template atau meminta pembeli
  menempel versi baru lalu `Deploy > Manage deployments > Edit > New version`.
