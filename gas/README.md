# KalysPOS — Sinkronisasi Google Sheets

## Untuk pembeli

Ikuti **[Panduan Pembeli: Pasang Sinkronisasi KalysPOS dengan Google Sheets](PANDUAN-PEMBELI.md)**. Panduan tersebut menjelaskan penyalinan template, deployment Web App, pengaturan akses, pemasangan URL di HP, penautan perangkat lain, keamanan, dan pemecahan masalah.

Pembeli tidak perlu menulis kode, menempel `Code.gs`, mengubah manifest, membuat server, atau memasukkan kunci API. Mulailah dari tautan salin template resmi yang diberikan penjual, lalu jalankan menu **KalysPOS > Pasang** pada salinan milik toko.

## Ringkasan layanan

- Setiap toko sebaiknya memakai satu salinan Google Sheet dan satu deployment Web App sendiri.
- Menu **KalysPOS > Pasang** menyiapkan tab database `Sinkron`, `Perangkat`, dan `Lisensi`, lalu menunjukkan langkah deployment manual.
- KalysPOS hanya memerlukan URL Web App yang berakhir dengan `/exec`.
- Deployment perlu memakai **Execute as: Me** dan **Who has access: Anyone** agar HP kasir dapat tersambung tanpa login Google.
- Maksimal tiga HP dapat terdaftar pada satu ruang sinkron cloud. Sinkronisasi lokal lewat Wi-Fi tetap menjadi cadangan saat cloud tidak tersedia.

## Isi folder

- `Code.gs` — backend Google Apps Script untuk template.
- `appsscript.json` — konfigurasi Web App dan izin yang diperlukan.
- `PANDUAN-PEMBELI.md` — panduan pemasangan tanpa coding (sumber teks).
- `Panduan-Pembeli-KalysPOS.pdf` — panduan pembeli versi PDF, dipakai sebagai
  tautan panduan di email lisensi pembeli.

File di folder ini adalah sumber template untuk pemelihara produk. Pembeli sebaiknya memakai salinan Sheet resmi yang sudah disiapkan, bukan mengedit file sumber atau menyalin kode secara manual.


## Catatan pemelihara template (bukan instruksi untuk pembeli)

- `Code.gs` membuat tab `Sinkron`, `Perangkat`, dan `Lisensi`; menu **Pasang** tidak membuat deployment secara otomatis dan tidak memerlukan Apps Script API.
- Web App menyediakan `GET ?page=ping`, `GET ?page=version`, `GET ?page=events`, `GET ?page=devices`, serta `POST` untuk peristiwa, perangkat, dan aktivasi lisensi.
- Sinkronisasi cloud menerima maksimal tiga perangkat per ruang. Ruang diturunkan dari serial lisensi di aplikasi; serial mentah tidak dipakai sebagai ID ruang.
- Peristiwa lama dari 730 hari dapat dibersihkan ketika tab `Sinkron` melewati 4.000 baris. Aplikasi menyaring duplikat memakai ID peristiwa.
- Setiap toko memiliki salinan, project Apps Script, deployment, URL, dan kuota Google sendiri. Setelah pembaruan `Code.gs`, deployment aktif perlu diperbarui lewat **Deploy > Manage deployments > Edit > New version**.
