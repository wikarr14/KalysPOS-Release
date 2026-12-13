# KalysPOS Release

Repo **publik** ini hanya tempat **Rilis APK KalysPOS**: aplikasi membaca rilis
terbaru di sini untuk memberi tahu pembeli kalau ada versi baru, dan pembeli
mengunduh APK-nya dari sini tanpa perlu login GitHub.

Kode sumber tetap **privat** di repo `Kasir`.

## Isinya

- Tidak ada kode aplikasi di repo ini, hanya APK yang dilampirkan di Rilis.
- Setiap build di repo Kasir mengirim `app-debug.apk` ke sini otomatis (tag
  `v<nomor run>`) memakai secret `RELEASE_TOKEN`.
- Pemilik repo Kasir cukup menambah token itu sekali; tidak ada langkah manual
  setiap kali merilis.

## Cara pembeli mengunduh

1. Buka tab **Releases** di repo ini.
2. Pilih rilis paling atas (nomornya paling besar).
3. Unduh **app-debug.apk**, lalu pasang di HP Android (izinkan "instal dari
   sumber tidak dikenal").
4. Memasang versi baru **menimpa** aplikasi lama; data kasir tetap ada.

## Alamat yang dipakai aplikasi

```
https://api.github.com/repos/wikarr14/KalysPOS-Release/releases/latest
```

Di aplikasi: **Owner > Setelan > Pembaruan aplikasi > Sumber pembaruan** berisi
`wikarr14/KalysPOS-Release`. Nilai itu sekarang sudah menjadi bawaan, jadi
pembeli baru tidak perlu mengisi apa pun.
