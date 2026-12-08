# Panduan Pengujian Manual QRIS Simulator

Panduan ini untuk mencoba alur pembayaran QRIS dari backend `be-api-express` sampai callback SNAP diterima kembali oleh backend. Simulator berperan sebagai penyedia/acquirer demo: ia menandatangani dan mengirim notifikasi pembayaran. **Backend tetap yang memvalidasi callback dan memperbarui status payment.**

Simulator tidak membaca atau memindai gambar/string QR. Untuk QR dinamis, siapkan `partnerReferenceNo` dan nominal dari backend. Untuk QR statis, siapkan `nmid` dan nominal yang akan dibayar.

> **Khusus demo/dev. Jangan arahkan ke backend produksi.** Simulator dapat mengirim callback pembayaran sukses.

## 1. Prasyarat

- Windows dengan PowerShell, Node.js 22+ dan npm.
- Docker Desktop berjalan.
- Folder `be-api-express` tersedia sebagai sibling dari folder simulator.
- Backend dapat dijalankan dengan Oracle dan Redis lokal. Konfigurasi database backend harus cocok dengan `docker-compose.yml` backend.
- Port lokal `3000` (backend), `4100` (simulator), `1521` (Oracle), dan `6379` (Redis) tersedia.
- Akun OWNER merchant berstatus `ACTIVE`. Pada database baru, seeder membuat akun demo yang dapat langsung dipakai.

Instal dependency di kedua project bila belum tersedia. Mulai dari folder simulator:

```powershell
Set-Location ..\be-api-express
npm install

Set-Location ..\wondr-qris-simulator
npm install
```

## 2. Nyalakan database dan siapkan merchant

Buka terminal PowerShell di folder simulator, lalu jalankan:

```powershell
Set-Location ..\be-api-express
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d
docker compose ps
```

Tunggu sampai service Oracle berstatus `healthy`. Pastikan `.env` backend berisi konfigurasi Oracle dan Redis yang cocok dengan Docker Compose (`DB_USER=app`, `DB_PASSWORD` sesuai `APP_USER_PASSWORD`, `DB_CONNECT_STRING=localhost:1521/FREEPDB1`, `REDIS_URL=redis://localhost:6379`). Seeder juga memerlukan `ENCRYPTION_KEY` dan `HASH_KEY`; bila belum ada, buat masing-masing dengan perintah berikut dan simpan hasilnya hanya di `.env` lokal:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Jalankan perintah itu dua kali untuk memperoleh dua nilai berbeda. Lalu jalankan migrasi dan seeder:

```powershell
npm run migrate
npm run seed:merchant
```

Pada database baru, seeder membuat `demo.merchant@wondr.id` dengan password `rahasia123`. Jika akun itu sudah ada, seeder tidak mengubah password lama; gunakan kredensial yang sudah diketahui atau buat akun demo baru:

```powershell
npm run seed:merchant -- --email simulator.e2e@wondr.id --password DemoE2E2026
```

## 3. Pasangkan konfigurasi simulator dan backend

Kembali ke folder simulator dan buat `.env` dari `.env.example` bila belum ada:

```powershell
Set-Location ..\wondr-qris-simulator
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Isi minimal:

```dotenv
MERCHANT_BASE_URL=http://localhost:3000
SNAP_CLIENT_ID=WONDR-SIM
QRIS_WEBHOOK_SECRET=<secret-dev-yang-sama-di-kedua-project>
SNAP_PRIVATE_KEY=
PORT=4100
SNAP_TIMESTAMP_TOLERANCE_SEC=300
```

Untuk tes lokal pertama, `SNAP_PRIVATE_KEY` boleh kosong. Saat simulator dijalankan, ia membuat key sementara dan mencetak **public key** di log. Ikuti langkah 4 untuk menyalin key itu ke `.env` backend sebelum menjalankan backend. Tulis PEM sebagai satu baris dengan newline literal `\n`, misalnya `-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----`.

Di `.env` backend, pastikan pengaturan provider ini cocok:

```dotenv
SNAP_CLIENT_ID=WONDR-SIM
QRIS_WEBHOOK_SECRET=<nilai-yang-sama-dengan-simulator>
SNAP_PROVIDER_PUBLIC_KEY=<public-key-dari-log-simulator>
QRIS_PROVIDER_BASE_URL=http://localhost:4100
```

`SNAP_CLIENT_ID` dan `QRIS_WEBHOOK_SECRET` harus sama persis di kedua project. `SNAP_PROVIDER_PUBLIC_KEY` harus merupakan pasangan dari private key simulator. Jika simulator direstart saat menggunakan key sementara, salin public key baru dan restart backend. Untuk penggunaan berulang, gunakan private key tetap di `SNAP_PRIVATE_KEY`; jangan membagikan atau commit private key. `npm run keygen` hanya cocok untuk public key dari private key tetap yang dikonfigurasi—tanpa private key, proses keygen membuat key sementara yang berbeda.
Toleransi timestamp default kedua project adalah 300 detik. Jika mengubah `SNAP_TIMESTAMP_TOLERANCE_SEC` pada simulator, samakan dengan `QRIS_WEBHOOK_TOLERANCE_SEC` pada backend.

## 4. Jalankan kedua server dan cek kesehatan

Buka terminal PowerShell pertama di folder simulator:

```powershell
npm run dev
```

Bila `SNAP_PRIVATE_KEY` kosong, salin public key yang tercetak saat simulator start ke `.env` backend terlebih dahulu. Setelah `.env` backend sudah diperbarui, buka terminal kedua di folder backend:

```powershell
Set-Location ..\be-api-express
npm run dev
```

Jika backend sudah berjalan saat `.env` diubah, restart backend agar konfigurasi SNAP baru terbaca. Dari terminal PowerShell lain, cek health:

```powershell
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:4100/healthz
```

Backend harus melaporkan Oracle dan Redis `up`; simulator harus mengembalikan `ok: true`.

UI simulator tersedia di `http://localhost:4100`. Langkah di bawah memakai API agar nilai input dan hasilnya mudah diperiksa; kontrol `paidTime` hanya tersedia melalui API.

## 5. Uji QRIS dinamis sukses

Contoh berikut membuat QR dinamis melalui backend, membayar melalui simulator, lalu membaca status dari backend. Ganti email/password bila memakai akun demo lain. Jalankan snippet langkah 5–7 di terminal PowerShell yang sama agar variabel `$api` dan `$headers` tetap tersedia.

```powershell
$api = 'http://localhost:3000/api/v1'

$login = Invoke-RestMethod `
  -Uri "$api/auth/login" `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{ identifier = 'demo.merchant@wondr.id'; password = 'rahasia123' } | ConvertTo-Json -Compress)

$headers = @{ Authorization = "Bearer $($login.data.tokens.accessToken)" }

$qr = Invoke-RestMethod `
  -Uri "$api/qris/dynamic" `
  -Method Post `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body (@{ amount = 10000 } | ConvertTo-Json -Compress)

$qr.data | Select-Object paymentId, partnerReferenceNo, amount, validityPeriod
```

Kirim data QR dinamis itu ke simulator. Nominal callback harus sama dengan nominal QR:

```powershell
$paymentRequest = @{
  type = 'dynamic'
  partnerReferenceNo = $qr.data.partnerReferenceNo
  amount = $qr.data.amount
  scenario = 'success'
}

$simulation = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body ($paymentRequest | ConvertTo-Json -Compress)

$simulation.results[0].response
```

Hasil yang diharapkan: `responseCode` adalah `2005200`. Verifikasi status payment langsung di backend:

```powershell
$payment = Invoke-RestMethod `
  -Uri "$api/payments/$($qr.data.paymentId)" `
  -Method Get `
  -Headers $headers

$payment.data | Select-Object id, amount, status, referenceNo
```

Status yang diharapkan adalah `SUCCESS`.

### Uji QRIS statis

Gunakan akun OWNER yang sama untuk mengambil NMID:

```powershell
$staticQr = Invoke-RestMethod -Uri "$api/qris/static" -Method Get -Headers $headers
$staticQr.data | Select-Object nmid, merchantName, city
```

Pilih nominal unik agar mudah ditemukan dalam mutasi, lalu kirim:

```powershell
$staticAmount = 23457
$staticPayment = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'static'
    nmid = $staticQr.data.nmid
    amount = $staticAmount
    scenario = 'success'
  } | ConvertTo-Json -Compress)

$staticPayment.results[0].response
```

Pastikan respons `2005200`, lalu cari transaksi di `GET /api/v1/payments?source=STATIC_QRIS`. Entri untuk nominal unik tadi harus `SUCCESS`. Pada QRIS statis, nominal pembayaran bebas dan payment baru dibuat saat callback diterima.

```powershell
$staticPayments = Invoke-RestMethod `
  -Uri "$api/payments?source=STATIC_QRIS" `
  -Method Get `
  -Headers $headers

$staticPayments.data |
  Where-Object { $_.amount -eq $staticAmount } |
  Select-Object id, amount, status
```

Jika sudah ada transaksi dengan nominal itu, pilih nominal unik lain agar hasilnya tidak ambigu.

## 6. Uji skenario negatif

Gunakan **QR dinamis baru yang masih `PENDING` untuk setiap skenario**. Buat QR dengan `POST /api/v1/qris/dynamic` seperti langkah sebelumnya, kemudian gunakan `partnerReferenceNo` dan nominal aslinya.

### `mismatch` — nominal berbeda (QR-13)

```powershell
$mismatchAmount = 20000
$mismatchQr = Invoke-RestMethod `
  -Uri "$api/qris/dynamic" `
  -Method Post `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body (@{ amount = $mismatchAmount } | ConvertTo-Json -Compress)

$mismatch = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'dynamic'
    partnerReferenceNo = $mismatchQr.data.partnerReferenceNo
    amount = $mismatchAmount
    scenario = 'mismatch'
  } | ConvertTo-Json -Compress)

$mismatchPayment = Invoke-RestMethod `
  -Uri "$api/payments/$($mismatchQr.data.paymentId)" `
  -Method Get `
  -Headers $headers
$mismatch.results[0].response.responseCode
$mismatchPayment.data.status
$reviewPayments = Invoke-RestMethod -Uri "$api/payments?status=NEEDS_REVIEW" -Method Get -Headers $headers
$reviewPayments.data | Where-Object { $_.amount -eq ($mismatchAmount + 1000) } | Select-Object amount, status
```

Simulator sengaja mengirim callback dengan nominal Rp21.000 (Rp20.000 + Rp1.000). Hasil yang diharapkan:

- Payment utama tetap `PENDING`.
- Mutasi memiliki entri `NEEDS_REVIEW` dengan nominal callback yang berbeda.

### `failed` — pembayaran gagal (QR-15)

```powershell
$failedAmount = 21000
$failedQr = Invoke-RestMethod `
  -Uri "$api/qris/dynamic" `
  -Method Post `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body (@{ amount = $failedAmount } | ConvertTo-Json -Compress)

$failed = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'dynamic'
    partnerReferenceNo = $failedQr.data.partnerReferenceNo
    amount = $failedAmount
    scenario = 'failed'
  } | ConvertTo-Json -Compress)

$failedPayment = Invoke-RestMethod `
  -Uri "$api/payments/$($failedQr.data.paymentId)" `
  -Method Get `
  -Headers $headers
$failed.results[0].response.responseCode
$failedPayment.data.status
$failed.results[0].referenceNo
```

Hasil yang diharapkan:

- Payment utama tetap `PENDING`.
- Di Oracle `webhook_log`, callback tercatat dengan hasil `STATUS_01`.

Untuk memeriksa log gagal, ambil `referenceNo` dari `results[0].referenceNo`, lalu jalankan query di SQL Developer/klien Oracle:

```sql
SELECT reference_no, result
FROM webhook_log
WHERE reference_no = '<referenceNo-dari-respons-simulator>';
```

### `double` — callback kedua untuk QR yang sudah lunas (BC-16)

```powershell
$doubleAmount = 22000
$doubleQr = Invoke-RestMethod `
  -Uri "$api/qris/dynamic" `
  -Method Post `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body (@{ amount = $doubleAmount } | ConvertTo-Json -Compress)

$doubleSuccess = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'dynamic'
    partnerReferenceNo = $doubleQr.data.partnerReferenceNo
    amount = $doubleAmount
    scenario = 'success'
  } | ConvertTo-Json -Compress)

$doubleSecond = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'dynamic'
    partnerReferenceNo = $doubleQr.data.partnerReferenceNo
    amount = $doubleAmount
    scenario = 'double'
  } | ConvertTo-Json -Compress)

$doublePayment = Invoke-RestMethod `
  -Uri "$api/payments/$($doubleQr.data.paymentId)" `
  -Method Get `
  -Headers $headers
$doubleSuccess.results[0].response.responseCode
$doubleSecond.results | ForEach-Object { $_.response.responseCode }
$doublePayment.data.status
$doubleReviews = Invoke-RestMethod -Uri "$api/payments?status=NEEDS_REVIEW" -Method Get -Headers $headers
$doubleReviews.data | Where-Object { $_.amount -eq $doubleAmount } | Select-Object amount, status
```

Hasil yang diharapkan: payment sukses pertama tetap `SUCCESS`; dua callback kedua memiliki reference berbeda dan dicatat sebagai `DOUBLE_PAYMENT`/`NEEDS_REVIEW`. Daftar mutasi dapat dilihat melalui `GET /api/v1/payments?status=NEEDS_REVIEW`.

> Respons SNAP `2005200` berarti notifikasi diterima. Untuk skenario negatif, tetap periksa status payment dan mutasi; kode respons saja tidak menunjukkan hasil bisnis.

## 7. Uji late-callback QR-03

Skenario ini memerlukan payment dinamis yang callback-nya diterima **setelah** `validityPeriod`. QR dinamis default berlaku sekitar 15 menit. Backend juga menjalankan job yang dapat meng-expire payment, jadi untuk tes lokal yang deterministik, set sementara ini di `.env` backend **sebelum menjalankan backend**:

```dotenv
QRIS_EXPIRY_JOB_INTERVAL_SEC=3600
```

Restart backend setelah mengubah nilai. Di terminal PowerShell yang sudah memiliki `$api` dan `$headers`, buat **dua QR dinamis baru**:

```powershell
$onTimeQr = Invoke-RestMethod `
  -Uri "$api/qris/dynamic" `
  -Method Post `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body (@{ amount = 23001 } | ConvertTo-Json -Compress)

$lateQr = Invoke-RestMethod `
  -Uri "$api/qris/dynamic" `
  -Method Post `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body (@{ amount = 23002 } | ConvertTo-Json -Compress)
```

Simpan `paymentId`, `partnerReferenceNo`, nominal, serta `validityPeriod` masing-masing. Tunggu sampai kedua `validityPeriod` lewat. Buat waktu `paidTime` sebelum dan sesudah deadline:

```powershell
$onTimeDeadline = [DateTimeOffset]::Parse($onTimeQr.data.validityPeriod)
$lateDeadline = [DateTimeOffset]::Parse($lateQr.data.validityPeriod)
$latestDeadline = $onTimeDeadline
if ($lateDeadline -gt $latestDeadline) { $latestDeadline = $lateDeadline }
while ([DateTimeOffset]::UtcNow -le $latestDeadline) { Start-Sleep -Seconds 10 }

$paidInTime = $onTimeDeadline.AddMinutes(-1).UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fff'Z'")
$paidTooLate = $lateDeadline.AddMinutes(1).UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fff'Z'")
```

Kirim callback untuk kedua QR setelah deadline lewat:

```powershell
$onTimeResult = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'dynamic'
    partnerReferenceNo = $onTimeQr.data.partnerReferenceNo
    amount = $onTimeQr.data.amount
    scenario = 'late'
    paidTime = $paidInTime
  } | ConvertTo-Json -Compress)

$lateResult = Invoke-RestMethod `
  -Uri 'http://localhost:4100/simulate/pay' `
  -Method Post `
  -ContentType 'application/json' `
  -Body (@{
    type = 'dynamic'
    partnerReferenceNo = $lateQr.data.partnerReferenceNo
    amount = $lateQr.data.amount
    scenario = 'late'
    paidTime = $paidTooLate
  } | ConvertTo-Json -Compress)
```

Segera periksa kedua payment sebelum mengembalikan interval expiry:

```powershell
$onTimePayment = Invoke-RestMethod -Uri "$api/payments/$($onTimeQr.data.paymentId)" -Method Get -Headers $headers
$latePayment = Invoke-RestMethod -Uri "$api/payments/$($lateQr.data.paymentId)" -Method Get -Headers $headers
$onTimePayment.data.status
$latePayment.data.status

$lateReviews = Invoke-RestMethod -Uri "$api/payments?status=NEEDS_REVIEW" -Method Get -Headers $headers
$lateReviews.data | Where-Object { $_.amount -eq $lateQr.data.amount } | Select-Object amount, status
```

Hasil yang diharapkan:

| Pembayaran | Hasil webhook | Status payment utama |
|---|---|---|
| `paidTime` sebelum/sama dengan `validityPeriod` | `PROCESSED_LATE` | `SUCCESS` |
| `paidTime` sesudah `validityPeriod` | `LATE` + entri `NEEDS_REVIEW` | tetap `PENDING` saat diperiksa |

Periksa status melalui `GET /api/v1/payments/:paymentId` dan mutasi melalui `GET /api/v1/payments?status=NEEDS_REVIEW`. Setelah tes, kembalikan `QRIS_EXPIRY_JOB_INTERVAL_SEC` ke nilai normal (default `60`) dan restart backend.

`paidTime` harus berupa ISO 8601 UTC dengan akhiran `Z`, misalnya `2026-12-08T10:00:00.000Z`. Nilai ini hanya mengatur waktu yang dilaporkan responder inquiry; callback tetap dikirim pada waktu tes dilakukan.

## 8. Pemeriksaan akhir dan cleanup

Jalankan test simulator dari folder project ini:

```powershell
npm test
```

Semua test harus lulus, termasuk `signature-parity.test.js`. Hentikan kedua server dengan `Ctrl+C`. Jika ingin menghentikan Oracle dan Redis lokal tanpa menghapus datanya, dari folder backend jalankan:

```powershell
docker compose stop
```

Jangan gunakan konfigurasi ini untuk produksi dan jangan commit `.env` atau private key.

## Troubleshooting singkat

- **Access token/signature ditolak:** pastikan `SNAP_PROVIDER_PUBLIC_KEY` cocok dengan private key proses simulator yang sedang berjalan.
- **Unauthorized client:** samakan `SNAP_CLIENT_ID` pada kedua `.env`.
- **Signature notify ditolak:** samakan `QRIS_WEBHOOK_SECRET`; jangan restart simulator dengan key sementara tanpa memperbarui public key backend.
- **Connection refused/502:** pastikan backend `:3000`, simulator `:4100`, Oracle, dan Redis aktif; cek `MERCHANT_BASE_URL` dan `QRIS_PROVIDER_BASE_URL`.
- **Payment tetap `PENDING`:** pastikan nominal dinamis sama persis dengan tagihan, `partnerReferenceNo` benar, dan periksa respons callback serta `webhook_log`.
- **NMID tidak dikenali:** gunakan NMID persis dari `GET /api/v1/qris/static` untuk merchant yang login.
