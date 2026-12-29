# Panduan Pembeli: Pasang Sinkronisasi KalysPOS dengan Google Sheets

Panduan ini untuk pemilik usaha yang ingin menyinkronkan beberapa HP lewat internet. Tidak perlu menulis kode, mengatur server, atau memasukkan kunci API. Siapkan satu Google Sheet milik toko, buat deployment Web App sekali, lalu masukkan URL `/exec` ke KalysPOS.

## Sebelum mulai

- Aplikasi KalysPOS sudah terpasang dan lisensinya aktif.
- Anda memiliki akun Google yang akan menjadi pemilik database toko. Sebaiknya gunakan akun bisnis yang dikelola pemilik usaha, aktifkan verifikasi dua langkah, dan pastikan pemilik dapat memulihkan akun tersebut.
- Minta tautan **salin template Google Sheets resmi** dari penjual. Jangan memakai atau mengubah file template utama.
- Gunakan browser komputer untuk langkah pemasangan. Jika memakai HP, buka Google Sheets melalui browser dan aktifkan **Situs desktop**; aplikasi Google Sheets di HP tidak selalu menampilkan menu Apps Script dengan lengkap.
- Siapkan koneksi internet.

> Sinkronisasi cloud bersifat opsional. Data kasir tetap tersimpan di HP dan aplikasi masih dapat digunakan saat internet terputus. Untuk HP yang berada pada Wi-Fi yang sama, sinkronisasi lokal tetap tersedia.

## Ringkasan pengaturan yang diperlukan

| Pengaturan | Nilai |
| --- | --- |
| Sheet | Satu salinan milik toko Anda |
| Pemilik Web App | Akun Google pemilik Sheet (**Me**) |
| Akses Web App | **Anyone** |
| URL untuk aplikasi | URL Web App yang berakhir dengan `/exec` |
| Isian di KalysPOS | URL saja; tidak perlu memasukkan kata sandi Google, kunci API, atau kode toko |

## Langkah pemasangan

### 1. Buat salinan database toko

1. Buka tautan salin template resmi yang diberikan penjual, lalu masuk ke akun Google yang akan memiliki database.
2. Pilih **Buat salinan / Make a copy**. Simpan di Drive akun bisnis Anda.
3. Beri nama yang mudah dikenali, misalnya **KalysPOS — Database — Kedai Melati**. Jika mengelola lebih dari satu toko, buat satu salinan terpisah untuk setiap toko.
4. Buka salinan yang baru dibuat, bukan file template utama.

### 2. Siapkan tab database

1. Muat ulang Google Sheet salinan tersebut.
2. Dari menu atas, pilih **KalysPOS > Pasang**.
3. Jika Google meminta izin untuk menjalankan script pada salinan Sheet Anda, pastikan akun Google yang tampil adalah akun pemilik Sheet dan lanjutkan hanya bila salinan berasal dari template resmi.
4. Menu **Pasang** akan menyiapkan tab `Sinkron`, `Perangkat`, dan `Lisensi`, lalu menampilkan petunjuk deployment.
5. Jika menu **KalysPOS** belum muncul, muat ulang Sheet sekali lagi. Pastikan Anda membuka salinannya di browser desktop atau mode **Situs desktop**.

Jangan menghapus, mengganti nama, memindahkan, atau mengubah kolom pada tab tersebut. KalysPOS mengelolanya sebagai penyimpanan sinkronisasi.

### 3. Buat Web App untuk salinan ini

1. Di Google Sheet, pilih **Extensions > Apps Script**. Editor Apps Script akan terbuka pada script yang terikat ke salinan Sheet tersebut.
2. Di editor, pilih **Deploy > New deployment**.
3. Tekan ikon roda gigi **Select type**, lalu pilih **Web app**.
4. Isi pengaturan berikut:
   - **Description**: misalnya `KalysPOS — Kedai Melati`.
   - **Execute as**: **Me** (akun Google pemilik salinan Sheet).
   - **Who has access**: **Anyone**.
5. Tekan **Deploy**. Jika Google meminta izin, periksa akun dan lanjutkan hanya untuk script dari template resmi.
6. Salin **Web app URL** yang ditampilkan. URL yang benar berakhiran `/exec`.

Setiap salinan toko harus memiliki deployment dan URL sendiri. Jangan memakai URL dari template utama atau dari Sheet toko lain. Jangan memilih URL editor, URL yang berakhiran `/dev`, atau URL halaman Google Sheets.

> Pilihan **Anyone** hanya mengizinkan aplikasi menghubungi Web App tanpa proses masuk Google di setiap HP. Itu bukan alasan untuk membagikan file Sheet sebagai publik. Jaga akses file Sheet tetap terbatas pada pemilik dan orang tepercaya.

### 4. Hubungkan KalysPOS

1. Buka KalysPOS pada HP kasir yang akan menjadi perangkat pertama.
2. Buka menu **Sinkronisasi Cloud**.
3. Tempel URL `/exec` pada kolom URL Web App Apps Script, lalu tekan **Simpan**.
4. Tekan **Uji sambungan**. Pastikan aplikasi menampilkan sambungan berhasil.
5. Periksa status sinkronisasi. Saat HP terhubung ke internet dan aplikasi aktif, sinkronisasi cloud berjalan otomatis; perubahan penting juga dikirim segera.

URL yang ditempel harus URL Web App dari langkah 3. Aplikasi tidak meminta kata sandi akun Google, kunci API, atau kode toko untuk cara pemasangan ini.

### 5. Hubungkan HP kasir lain

1. Pasang KalysPOS pada HP berikutnya dan aktifkan **serial lisensi toko yang sama**.
2. Masukkan URL `/exec` yang sama di menu **Sinkronisasi Cloud** pada HP itu, lalu simpan dan uji sambungan.
3. Ulangi pada setiap HP yang ingin disambungkan. Satu ruang sinkron cloud mendukung maksimal **3 HP**.
4. Untuk membagikan URL, pada HP yang sudah terhubung ketuk **Tampilkan QR**. QR berisi URL `/exec` langsung. Pindai memakai kamera bawaan HP lain, buka URL yang muncul, lalu salin URL tersebut ke kolom Sinkronisasi Cloud.

Pemindai QR sinkronisasi di dalam aplikasi tidak digunakan. QR ditujukan untuk kamera HP atau pemindai QR umum. Jika mengganti HP dan batas perangkat tercapai, buka **Sinkronisasi Cloud > Perangkat terdaftar**, lalu cabut perangkat lama yang sudah tidak dipakai.

## Memeriksa bahwa pemasangan berhasil

- Di layar **Sinkronisasi Cloud**, status berubah menjadi **Online** setelah koneksi berhasil.
- Gunakan **Uji sambungan** bila status belum berubah; pastikan URL tepat dan HP memiliki internet.
- Lakukan satu perubahan uji yang aman, misalnya ubah nama produk yang memang akan dipakai, lalu periksa apakah perubahan diterima HP lain. Hindari membuat transaksi uji yang akan masuk ke laporan nyata.
- Pastikan setiap HP memakai URL salinan Sheet yang sama dan serial lisensi toko yang sama.

Jika ingin menguji URL di browser, tambahkan `?page=ping` setelah `/exec`. Jawaban yang diharapkan berupa JSON seperti `{"ok":true,"app":"KalysPOS","version":"1.1"}`. Untuk aplikasi, tempel URL dasarnya saja sampai `/exec`, tanpa `?page=ping`.

## Keamanan dan perawatan yang disarankan

- Simpan salinan Sheet di Drive akun usaha dan batasi siapa yang dapat membuka atau mengedit file tersebut.
- Web App disetel **Anyone** agar HP kasir dapat terhubung tanpa login Google. Karena itu, perlakukan URL `/exec` sebagai tautan privat: jangan memajangnya di grup umum, media sosial, atau materi promosi.
- Aktifkan verifikasi dua langkah pada akun Google pemilik. Jangan membagikan kata sandi Google kepada kasir.
- Buat salinan cadangan Sheet secara berkala dan tetap gunakan fitur **Cadangan data** di KalysPOS. Google Sheet ini adalah penyimpanan peristiwa sinkronisasi, bukan pengganti cadangan database kasir atau laporan utama.
- Tab `Sinkron` berisi catatan teknis sinkronisasi, bukan tabel laporan yang perlu diedit manual. Peristiwa lama dapat dibersihkan otomatis setelah melewati masa retensi sistem.
- Kuota Apps Script mengikuti akun Google pemilik deployment. Aktivitas berlebihan atau batas Google dapat menunda sinkronisasi; aplikasi tetap menyimpan data lokal dan akan mencoba lagi.
- Jangan menyalin satu Sheet produksi untuk beberapa toko. Satu salinan per toko membantu menjaga pemisahan data dan memudahkan pencadangan.

## Mengatasi masalah umum

| Masalah | Yang perlu diperiksa |
| --- | --- |
| Menu **KalysPOS** tidak terlihat | Muat ulang salinan Sheet; pastikan membuka salinan resmi di browser desktop atau mode Situs desktop. |
| Tidak bisa memilih **Anyone** | Akun Google Workspace mungkin membatasi deployment publik. Hubungi administrator akun atau gunakan akun bisnis yang memang diizinkan; jangan mengganti akses menjadi login Google karena aplikasi tidak melakukan login tersebut. |
| Aplikasi meminta masuk Google atau menampilkan halaman HTML | Deployment kemungkinan bukan **Execute as: Me** dan **Anyone**, atau URL bukan URL Web App yang aktif. Periksa deployment dan tempel ulang URL `/exec`. |
| URL tidak bisa disimpan atau uji sambungan gagal | Salin ulang URL dari **Deploy > Manage deployments**, pastikan berakhiran `/exec`, tidak ada spasi, dan HP terhubung ke internet. |
| Status masih menghubungkan | Pastikan deployment berasal dari salinan Sheet toko ini. Tunggu beberapa detik, lalu tekan **Uji sambungan** atau **Sinkron sekarang**. |
| Data tidak muncul di HP lain | Pastikan URL dan serial lisensi sama pada kedua HP, internet aktif, serta aplikasi KalysPOS sedang terbuka. |
| Muncul batas 3 HP | Cabut HP lama dari daftar **Perangkat terdaftar**, lalu sambungkan HP pengganti. |
| Google menampilkan peringatan script belum diverifikasi | Hentikan proses jika sumber file tidak jelas. Lanjutkan hanya setelah penjual memastikan salinan tersebut adalah template resmi KalysPOS dan Anda memahami izin yang diminta. |

## Mengubah atau memperbarui deployment

Jangan mengedit kode atau manifest Apps Script sendiri. Jika penjual memberikan pembaruan backend, ikuti petunjuk pembaruan yang menyertainya. Umumnya perubahan kode harus disimpan, lalu deployment Web App yang sudah ada diperbarui melalui **Deploy > Manage deployments > Edit > New version > Deploy**. Jangan membuat deployment baru kecuali diminta; deployment baru menghasilkan URL baru yang harus diganti pada semua HP toko.

## Yang perlu diingat

Google Sheets menjadi penghubung cloud milik toko, sedangkan data utama tetap tersimpan di HP. Satu URL `/exec` per toko, satu serial lisensi yang sama pada HP-HP toko, dan tidak lebih dari tiga HP cloud menjaga pemasangan tetap sederhana dan mudah dikelola.
