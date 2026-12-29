# Panduan Lengkap Pembeli KalysPOS

Panduan ini mencakup seluruh langkah memakai KalysPOS: dari memasang aplikasi dan lisensi, menyiapkan toko, berjualan, mencadangkan data, menyalakan sinkron cloud, sampai menyiapkan menu pesanan lewat QR Meja (pelanggan memesan dari HP masing-masing).

KalysPOS bekerja **offline-first**: data transaksi, produk, dan laporan tersimpan di HP kasir. Internet hanya dipakai untuk sinkron antar HP, menu QR Meja, dan foto QRIS. Jika internet putus, kasir tetap bisa berjualan dan data akan dikirim saat tersambung lagi.

---

## 1. Yang perlu disiapkan

- HP Android (minimal Android 7 / API 24) untuk kasir. Satu HP untuk satu kasir; satu toko bisa memakai sampai 3 HP yang tersinkron cloud.
- Serial lisensi KalysPOS yang sah (10 karakter, diawali `KP`). Satu serial untuk satu toko dan boleh dipakai di beberapa HP toko tersebut.
- Akun Google milik pemilik toko (disarankan akun bisnis dengan verifikasi dua langkah aktif) untuk database cloud dan menu QR Meja.
- Koneksi internet di HP kasir dan HP pelanggan untuk fitur cloud/QR Meja.
- Printer thermal Bluetooth 58 mm (opsional, untuk mencetak struk).

> Jangan membagikan serial lisensi atau URL `/exec` milik toko ke grup umum, media sosial, atau materi promosi. Perlakukan sebagai tautan privat toko.

---

## 2. Memasang aplikasi dan aktivasi lisensi

1. Unduh APK KalysPOS dari tautan resmi penjual (atau dari pembaruan di dalam aplikasi jika sudah terpasang).
2. Buka file APK, izinkan pemasangan dari sumber tersebut bila diminta, lalu pilih **Pasang**.
3. Buka aplikasi. Pada layar aktivasi, tempel serial lisensi 10 karakter lalu tekan **Aktifkan**.
4. Setelah aktif, buat/siapkan PIN:
   - PIN owner bawaan: **1234**
   - PIN karyawan bawaan: **1111**
   Segera ganti PIN owner di **Pengaturan > Pengguna > PIN owner** agar tidak dipakai orang lain.
5. Buka shift kasir dengan menekan **Buka kasir** di Beranda, isi uang awal laci, lalu mulai berjualan. Pemilik juga bisa memakai **Masuk sebagai owner** untuk membuka laporan/pengaturan tanpa membuka shift.

### Pembaruan aplikasi

- Saat aplikasi dibuka dan internet aktif, aplikasi memeriksa pembaruan. Jika ada versi baru (misalnya 2.2.3), muncul pemberitahuan **Pembaruan KalysPOS 2.2.3** di Beranda/tanggal atas kasir.
- Tekan **Unduh pembaruan**, tunggu APK terunduh, lalu ikuti layar pemasangan Android. Pemasangan menimpa aplikasi lama tanpa menghapus data.
- Nomor versi yang ditampilkan adalah versi aplikasi (mis. 2.2.3), bukan nomor build.

---

## 3. Menyiapkan toko di aplikasi

Buka **Pengaturan** (perlu PIN owner untuk menu tertentu):

1. **Toko**: nama toko, alamat, nomor telepon, logo struk (PNG/JPG latar putih), tema terang/gelap, target omzet harian, getar & bunyi transaksi.
2. **Produk**: tambah produk (nama, kategori, harga, stok, opsi suhu/gula, varian, barcode). Produk yang nonaktif tidak muncul di kasir maupun menu pelanggan. Isi stok dengan benar bila ingin stok terpantau di menu QR Meja.
3. **Printer**: pilih printer Bluetooth yang sudah dipasangkan ke HP, lalu **Cetak tes**. Atur template struk, footer, logo, QR Wi-Fi di struk, cetak otomatis, dan tiket dapur di **Pengaturan > Struk/Printer**.
4. **Rasa**: pilihan suhu dan gula, serta daftar meja (mis. `Meja 1,Meja 2,Meja 3,Meja 4`). Daftar meja dipakai untuk membuat QR Meja.
5. **Karyawan/Pengguna**: tambah nama karyawan dan PIN masing-masing; owner dapat mengatur hak akses.
6. **Cadangan data**: lakukan **Ekspor** cadangan database secara berkala; aplikasi juga membuat cadangan otomatis harian di penyimpanan aplikasi.

---

## 4. Berjualan sehari-hari (ringkas)

- Buka shift, tambahkan produk ke keranjang (bisa scan barcode atau pilih favorit), atur diskon/voucher/pembulatan, lalu **Bayar**.
- Pilih metode pembayaran (tunai, non-tunai, gabungan). Untuk QRIS toko, tempel foto QRIS di Setelan > QR & Wi-Fi (lihat bagian QR Meja) atau tunjukkan QRIS statis toko.
- Struk tercetak otomatis sesuai pengaturan. Transaksi bisa dibatalkan/dihapus dengan PIN owner; nota masuk ke Riwayat/Dihapus dan ikut tersinkron ke HP lain.
- Tutup shift di akhir hari; laporan shift bisa dicetak/diekspor.
- Laporan tersedia di menu Laporan (ringkasan harian, periode bebas, laba bersih, ekspor Excel/CSV/PDF).

---

## 5. Sinkronisasi cloud antar HP (Google Sheets + Apps Script)

Sinkron cloud bersifat opsional tetapi **wajib** bila ingin memakai menu QR Meja. Satu toko memakai satu Google Sheet dan satu URL `/exec`; maksimal 3 HP per serial.

### 5.1 Salin database template

1. Buka tautan template resmi **KalysPOS V2 - Database Kasir** dari penjual:
   `https://docs.google.com/spreadsheets/d/1a6rN42kRQ55FANUnmt5pz1HYyzMdV-ECwMDTrjUKUTE/edit`
2. Masuk dengan akun Google pemilik toko, pilih **File > Make a copy / Buat salinan**, simpan di Drive akun toko.
3. Beri nama jelas, misalnya **KalysPOS — Database — Kedai Melati**. Satu salinan untuk satu toko; jangan memakai satu Sheet untuk beberapa toko.
4. Buka salinan milik Anda (bukan file template utama).

Sheet template sudah berisi tab `Menu`, `Toko`, `Pesanan`, `Sinkron`, `Perangkat`, dan `Lisensi`. **Jangan menghapus atau mengganti nama tab/kolom tersebut.** Tab-tab itu diisi otomatis oleh aplikasi dan script.

### 5.2 Deploy Web App Apps Script

1. Di Google Sheet salinan Anda, buka **Extensions > Apps Script**. Template sudah menyertakan kode backend KalysPOS (versi terbaru, mis. v1.6).
   - Jika editor kosong/tidak ada kode, salin seluruh isi `gas/Code.gs` dari repo/paket penjual ke `Code.gs`, lalu simpan.
2. Pilih **Deploy > New deployment**.
3. Pada **Select type**, pilih **Web app**.
4. Isi:
   - **Description**: `KalysPOS — Nama Toko`
   - **Execute as**: **Me** (akun pemilik Sheet)
   - **Who has access**: **Anyone**
5. Tekan **Deploy**. Jika Google meminta izin, pilih akun pemilik dan lanjutkan untuk script dari template resmi.
6. Salin **Web app URL** yang berakhiran `/exec`.

Setiap toko harus punya deployment sendiri. Jangan memakai URL `/dev` atau URL editor. Jika suatu saat kode backend diperbarui penjual, jangan buat deployment baru; cukup **Deploy > Manage deployments > Edit > Version: New version > Deploy** agar URL `/exec` tetap sama.

> Mengapa **Anyone**? Agar HP kasir dan HP pelanggan dapat memanggil Web App tanpa login Google. Ini bukan alasan membagikan file Sheet sebagai publik; atur akses file Sheet tetap terbatas.

### 5.3 Hubungkan aplikasi ke database

Di HP kasir pertama:

1. Buka **Sinkronisasi Cloud** (dari Beranda/menu).
2. Tempel URL `/exec` pada kolom URL Web App Apps Script, simpan.
3. Tekan **Uji sambungan**; pastikan berhasil.
4. Tekan **Sinkron sekarang** dan tunggu selesai. Produk dan pengaturan toko akan dikirim ke Sheet (`Menu`, `Toko`).
5. Jika sebelumnya toko pernah memakai database lain, tekan **Kirim ulang data** agar seluruh data lokal dikirim ke Sheet baru. Biarkan aplikasi terbuka dan online sampai selesai.

Di HP kasir berikutnya: pasang APK, aktifkan serial lisensi yang sama, masukkan URL `/exec` yang sama, uji sambungan, lalu sinkron. Batas maksimal 3 HP; HP lama bisa dicabut di **Sinkronisasi Cloud > Perangkat terdaftar** (perlu PIN owner).

Periksa pemasangan:

- Status di Sinkronisasi Cloud berubah menjadi **Online**.
- Ubah data uji yang aman (mis. nama produk) dan lihat perubahan diterima HP lain.
- Untuk menguji URL di browser, tambahkan `?page=ping` setelah `/exec`; jawaban benar seperti `{"ok":true,"app":"KalysPOS","version":"1.6"}`.

---

## 6. Menu pesanan lewat QR Meja (pelanggan memesan dari HP)

Fitur ini memungkinkan pelanggan memindai QR di meja, melihat menu, memesan, dan memilih bayar di kasir atau bayar QRIS. Pesanan masuk ke aplikasi kasir.

### 6.1 Yang wajib disiapkan

1. Database cloud toko sudah aktif (bagian 5) dan produk sudah tersinkron ke sheet `Menu` dengan status aktif, harga terisi, dan stok diisi.
2. HP kasir terhubung internet.
3. Di **Pengaturan > QR & Wi-Fi**:
   - Pastikan **Aktifkan QR Meja** menyala.
   - **Alamat halaman menu QR** biarkan bawaan `https://menu.kalyspos.workers.dev/` kecuali penjual memberi alamat lain.
   - Isi URL sinkron `/exec` (bisa juga diisi dari menu Sinkronisasi Cloud).
   - **Daftar meja** diatur di **Pengaturan > Rasa > Pilihan rasa & meja** (mis. `Meja 1,Meja 2,...`).
4. Untuk pembayaran QRIS pelanggan: siapkan foto QRIS statis toko, lalu di **Pengaturan > QR & Wi-Fi** tekan **Upload foto QRIS** (atau tempel tautan foto QRIS). Foto diunggah ke Google Drive akun pemilik Sheet dan tautannya disimpan otomatis.
5. Untuk QR Wi-Fi di struk (tidak wajib untuk QR Meja): isi **Nama Wi-Fi (SSID)** dan **Kata sandi Wi-Fi**, nyalakan **Tampilkan QR Wi-Fi di struk**. Struk akan mencetak tulisan kecil `Scan for Wi-Fi` di atas QR.

### 6.2 Membuat dan mencetak QR Meja

1. Buka **Pengaturan > QR & Wi-Fi**, tekan **QR Meja**.
2. Aplikasi menampilkan QR untuk setiap meja di daftar meja. Tekan **Bagikan tautan Meja** atau cetak QR tersebut, tempel di meja.
3. QR memuat tautan ke halaman menu (`menu.kalyspos.workers.dev`) beserta kode ruang toko dan URL `/exec` toko Anda.
4. Jika Anda mengganti URL `/exec` atau nama/alamat halaman menu, **buat ulang dan cetak ulang QR** karena QR lama menyimpan URL lama.

### 6.3 Alur pelanggan

1. Pelanggan memindai QR meja dengan kamera HP → halaman **Pesan di Meja** terbuka menampilkan nama toko dan menu (kategori: Semua/Kopi/Makanan/Minuman/Snack, dst.).
2. Pelanggan memilih produk, opsi (suhu/gula), catatan, dan jumlah, lalu **Tambah ke keranjang**.
3. Di keranjang tekan **Lanjut ke pembayaran**, isi nama (opsional), pilih:
   - **Bayar di Kasir**: pesanan dikirim, pelanggan membayar di kasir.
   - **Bayar dengan QRIS**: hanya tersedia bila foto QRIS sudah diatur; pelanggan memindai QRIS yang tampil, membayar sesuai nominal, lalu menekan **Saya sudah bayar**.
4. Pelanggan melihat status pesanan: *Menunggu konfirmasi kasir → Pesanan dikonfirmasi kasir → Pembayaran lunas / Pesanan dibatalkan*. Halaman memeriksa status otomatis setiap beberapa detik.
5. Jika stok produk habis atau sedang dipesan pelanggan lain, menu menampilkan **Stok habis** dan tombol tambah nonaktif. Pesanan yang melebihi sisa stok ditolak server dengan pesan stok.

### 6.4 Alur kasir

1. Saat ada pesanan meja baru, aplikasi kasir memberi bunyi/getar dan notifikasi **Pesanan meja baru: Meja X • N item • Rp ...**.
   - Sejak versi 2.2.3, aplikasi menjalankan layanan latar belakang **Memantau pesanan meja** (ada notifikasi permanen kecil) sehingga notifikasi tetap masuk saat aplikasi kasir di latar belakang atau layar mati. Layanan ini hanya berjalan bila URL sinkron terisi, QR Meja aktif, dan **Notifikasi pesanan meja** menyala.
   - Jika aplikasi ditutup paksa (swipe dari daftar aplikasi), sistem dapat menghentikan layanan; buka kembali aplikasi agar pemantauan aktif lagi.
2. Kartu **Pesanan Meja** muncul di Beranda. Tombol:
   - **Terima**: membuat open bill sesuai pesanan di meja tersebut dan menandai pesanan *dikonfirmasi*. Lanjutkan ke pembayaran seperti transaksi biasa.
   - **Lunas**: tandai pesanan sudah dibayar (mis. pelanggan membayar tunai/QRIS di kasir).
   - **Batalkan**: batalkan pesanan; stok yang dipesan otomatis dilepas.
3. Saat kasir menyelesaikan transaksi (pembayaran), stok produk berkurang seperti biasa dan status pesanan menjadi *lunas*.

### 6.5 Stok dan pesanan meja

- Pesanan meja berstatus **baru** atau **dikonfirmasi** (belum lunas/batal) mengurangi **sisa stok** yang ditampilkan di menu pelanggan dan dipakai untuk menolak pesanan berlebih. Ini mencegah dua pelanggan mengambil unit terakhir bersamaan.
- Stok di sheet `Menu` tetap menjadi acuan; stok berkurang saat transaksi kasir diselesaikan. Jika kasir lama offline, angka stok di menu bisa tertinggal sampai sinkron berjalan.
- Produk dengan stok 0 dianggap habis di menu pelanggan.

### 6.6 Catatan penting QR Meja

- Halaman menu (`menu.kalyspos.workers.dev`) adalah halaman statis milik penjual; semua toko memakai halaman yang sama tetapi data setiap toko diambil langsung dari URL `/exec` masing-masing. Jangan menyimpan data rahasia di halaman.
- Keamanan bergantung pada kode ruang (hash dari serial/kunci toko) di QR. Siapa pun yang memegang QR/link bisa membuka menu dan mengirim pesanan; harga dihitung ulang di server sehingga tidak bisa dimanipulasi dari halaman.
- Jika **Aktifkan QR Meja** dimatikan, tombol QR Meja dinonaktifkan dan server menolak pesanan meja baru; pelanggan yang membuka menu akan melihat pemberitahuan "Pesanan meja dinonaktifkan".
- Notifikasi pesanan meja bisa dimatikan di **Pengaturan > QR & Wi-Fi > Notifikasi pesanan meja**; layanan pemantau ikut berhenti.
- Izin notifikasi Android perlu diberikan (aplikasi memintanya saat pertama dibuka di Android 13+). Jika notifikasi tidak muncul, periksa izin notifikasi dan pastikan aplikasi tidak dibatasi baterai (battery optimization).

---

## 7. Mengubah atau memperbarui template Apps Script

Jika penjual memberi pembaruan backend (misalnya v1.6 untuk stok pesanan meja):

1. Buka Google Sheet salinan toko → **Extensions > Apps Script**.
2. Salin seluruh isi `gas/Code.gs` terbaru dari repo/paket penjual, ganti isi `Code.gs` lama, lalu simpan (Ctrl/Cmd+S).
3. Pilih **Deploy > Manage deployments > Edit (ikon pensil) > Version: New version > Deploy**.
4. Jangan membuat deployment baru kecuali diminta; deployment baru menghasilkan URL baru yang harus diganti di semua HP toko dan QR Meja.
5. Cek `.../exec?page=ping`; versi harus sesuai (mis. `"version":"1.6"`).

Setelah pembaruan backend, tidak perlu menginstal ulang APK. Sebaliknya, pembaruan APK tidak mengubah script di Google Sheet Anda.

---

## 8. Cadangan, keamanan, dan perawatan

- Simpan file Google Sheet di Drive akun usaha; batasi siapa yang dapat membuka/mengedit file.
- URL `/exec` bersifat privat: siapa pun yang tahu URL itu bisa mengirim data ke Sheet toko. Jangan tempel di media sosial.
- Aktifkan verifikasi dua langkah akun Google pemilik; jangan bagikan kata sandi Google ke kasir.
- Tetap gunakan **Cadangan data > Ekspor** di KalysPOS secara berkala. Google Sheet adalah penyimpanan sinkronisasi dan pesanan meja, bukan pengganti cadangan database kasir/laporan.
- Tab `Sinkron` berisi catatan teknis; biarkan sistem mengelolanya. Jangan menghapus atau mengubah kolom tab `Menu`, `Toko`, `Pesanan`, `Perangkat`, `Lisensi`.
- Kuota Apps Script mengikuti akun Google pemilik; aktivitas berlebihan dapat menunda sinkronisasi, tetapi data tetap tersimpan di HP dan dicoba lagi.
- Satu salinan Sheet untuk satu toko; salinan terpisah memudahkan cadangan dan menjaga data antartoko tidak tercampur.

---

## 9. Mengatasi masalah umum

| Masalah | Yang perlu diperiksa |
| --- | --- |
| Menu **KalysPOS** tidak terlihat di Sheet | Muat ulang Sheet; buka di browser desktop atau mode Situs desktop. |
| Tidak bisa memilih **Anyone** saat deploy | Akun Google Workspace mungkin membatasi deployment publik; minta administrator atau pakai akun bisnis yang diizinkan. |
| Aplikasi menampilkan halaman login Google / HTML | Deployment bukan **Execute as: Me** dan **Anyone**, atau URL bukan URL Web App `/exec` yang aktif. |
| Uji sambungan gagal / URL tidak bisa disimpan | Salin ulang URL dari Deploy > Manage deployments; pastikan berakhiran `/exec` tanpa spasi; cek internet. |
| Data tidak muncul di HP lain | Pastikan URL `/exec` dan serial lisensi sama, internet aktif, aplikasi terbuka, dan sudah sinkron. Setelah pindah database, jalankan **Kirim ulang data**. |
| Batas 3 HP | Cabut HP lama di Sinkronisasi Cloud > Perangkat terdaftar (PIN owner). |
| Menu QR kosong / "Menu belum tersedia" | Pastikan tab `Menu` berisi produk untuk toko itu; jalankan sinkron/kirim ulang data dari aplikasi; pastikan produk aktif dan stok diisi. Setelah update template, buka menu sekali atau deploy versi baru. |
| Menu QR hanya menampilkan sebagian produk | Cek produk di aplikasi (aktif, stok > 0) dan tab `Menu` di Sheet; pastikan QR dibuat dari database toko yang benar (URL `/exec` sesuai). |
| "Pesanan meja dinonaktifkan" | Nyalakan **Aktifkan QR Meja** di Pengaturan > QR & Wi-Fi, lalu sinkron agar setting sampai ke Sheet. |
| Pesanan meja ditolak "Stok ... tinggal ..." | Stok produk sudah dipesan pesanan lain yang belum lunas/batal; tunggu kasir memproses atau tambah stok produk. |
| Notifikasi pesanan meja tidak muncul | Beri izin notifikasi Android; pastikan **Notifikasi pesanan meja** menyala, URL sinkron terisi, QR Meja aktif; buka aplikasi agar layanan pemantau berjalan; matikan penghemat baterai untuk KalysPOS. |
| "Koneksi lambat" saat membuka menu QR | Koneksi HP pelanggan lambat atau Apps Script sibuk; coba muat ulang. Pastikan deployment **Anyone** dan URL `/exec` benar. |
| Google menampilkan peringatan script belum diverifikasi | Lanjutkan hanya jika salinan berasal dari template resmi yang diberikan penjual. |
| Lupa PIN owner | Hubungi penjual; pemilik serial dapat memulihkan/mengatur ulang melalui dukungan penjual. |

---

## 10. Ringkasan alur dari awal sampai selesai

1. Pasang APK → aktivasi serial → ganti PIN owner.
2. Isi profil toko, produk & stok, daftar meja, printer (dan uji cetak).
3. Salin template **KalysPOS V2 - Database Kasir** di akun Google toko → deploy Web App (`Me`, `Anyone`) → salin URL `/exec`.
4. Di aplikasi: Sinkronisasi Cloud → tempel URL → Uji sambungan → Sinkron sekarang / Kirim ulang data.
5. (Opsional) Atur QRIS dan Wi-Fi di Pengaturan > QR & Wi-Fi.
6. Pastikan **Aktifkan QR Meja** menyala → tekan **QR Meja** → cetak/bagikan QR tiap meja.
7. Uji pesan dari HP pelanggan → lihat notifikasi di kasir → Terima → selesaikan pembayaran → status pelanggan berubah lunas.
8. Lakukan cadangan berkala; perbarui aplikasi lewat pemberitahuan pembaruan dan perbarui template Apps Script saat penjual merilis versi baru.

Dengan mengikuti urutan ini, KalysPOS siap dipakai untuk kasir harian, sinkron antar HP, dan pesanan meja QR.
