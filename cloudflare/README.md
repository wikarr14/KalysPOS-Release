# KalysPOS Cloud Sync — Cloudflare Worker + D1 (gratis)

Server sinkron untuk aplikasi Kasir KalysPOS. Gratis sampai ±100.000 request/hari
dan ±5 GB database D1. Tidak perlu kartu kredit.

## Langkah untuk toko yang ingin memakai akun Cloudflare sendiri

1. Buat akun gratis di https://dash.cloudflare.com/sign-up (cukup email).
2. Buka menu **Storage & Databases → D1**, buat database bernama `kalyspos-sync`.
3. Buka menu **Workers & Pages**, buat Worker baru bernama bebas (mis. `kalyspos-sync-toko`).
   Salin semua isi `worker.js` ke editor Worker, lalu Deploy.
4. Di Worker → **Settings → Bindings**, tambahkan D1 binding bernama `DB` ke database
   `kalyspos-sync`. Tambahkan juga **Secret** bernama `SYNC_SECRET` berisi kunci rahasia
   buatan sendiri (mis. 24 karakter acak).
5. Salin URL Worker yang muncul, bentuknya `https://nama-toko.xxx.workers.dev`.
6. Di aplikasi Kasir KalysPOS buka **Sinkronisasi Cloud → Server sinkron**:
   tempel URL Worker dan kunci rahasia yang sama, lalu tekan **Simpan** dan **Uji sambungan**.
7. HP lain dengan serial lisensi yang sama: aktivasi serial → **Sinkronisasi Cloud** →
   **Pindai QR** dari HP pertama (atau tempel URL dan kunci yang sama).

Batas perangkat: maksimal 3 HP per serial. Owner bisa mencabut HP lama lewat tombol
**Cabut** di daftar perangkat pada menu Sinkronisasi Cloud.

## Cara lewat Wrangler (developer)

```bash
cd cloudflare
npx wrangler d1 create kalyspos-sync
# salin database_id ke wrangler.toml
npx wrangler d1 execute kalyspos-sync --remote --file schema.sql
npx wrangler secret put SYNC_SECRET
npx wrangler deploy
```

## Catatan server bawaan KalysPOS

Jika kolom URL/kunci di aplikasi dikosongkan, aplikasi memakai server bawaan
`https://kalyspos-sync.kalyspos.workers.dev` dengan kunci bawaan yang ditanam di APK.
Ganti `DEFAULT_URL` dan `DEFAULT_KEY` di `WorkerSync.kt` setelah Worker bawaan di-deploy.
