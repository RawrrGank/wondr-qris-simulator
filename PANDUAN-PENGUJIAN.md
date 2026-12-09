# Panduan Pengujian Endpoint QRIS

Panduan ini berisi endpoint uji, body request, dan hasil yang diharapkan. Asumsikan backend berjalan di `http://localhost:3000`, simulator di `http://localhost:4100`, dan konfigurasi SNAP keduanya sudah dipasangkan.

> Gunakan hanya untuk demo/dev. Simulator dapat mengirim callback pembayaran sukses.

Untuk endpoint backend berlabel **Bearer**, kirim header:

```http
Authorization: Bearer <accessToken>
```

## 1. Login merchant

**Request**

```http
POST http://localhost:3000/api/v1/auth/login
Content-Type: application/json
```

```json
{
  "identifier": "demo.merchant@wondr.id",
  "password": "rahasia123"
}
```

**Ekspektasi:** HTTP `200`; ambil `data.tokens.accessToken` untuk endpoint backend berikutnya.

## 2. Buat QRIS dinamis

**Request**

```http
POST http://localhost:3000/api/v1/qris/dynamic
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "amount": 10000,
  "note": "Uji simulator"
}
```

`note` opsional.

**Ekspektasi:** HTTP `201`; simpan `data.paymentId`, `data.partnerReferenceNo`, `data.amount`, dan `data.validityPeriod`.

## 3. Bayar QRIS dinamis

Gunakan `partnerReferenceNo` dan `amount` dari respons pembuatan QR. `partnerReferenceNo` harus berupa **string**.

**Request**

```http
POST http://localhost:4100/simulate/pay
Content-Type: application/json
```

```json
{
  "type": "dynamic",
  "partnerReferenceNo": "<partnerReferenceNo-dari-backend>",
  "amount": 10000,
  "scenario": "success"
}
```

**Ekspektasi simulator:** `results[0].httpStatus` = `200` dan `results[0].response.responseCode` = `2005200`.

Periksa status pembayaran:

```http
GET http://localhost:3000/api/v1/payments/<paymentId>
Authorization: Bearer <accessToken>
```

**Ekspektasi backend:** `data.status` = `SUCCESS`.

## 4. Bayar QRIS statis

Ambil NMID merchant:

```http
GET http://localhost:3000/api/v1/qris/static
Authorization: Bearer <accessToken>
```

**Ekspektasi:** HTTP `200`; simpan `data.nmid`.

Kirim pembayaran statis:

```http
POST http://localhost:4100/simulate/pay
Content-Type: application/json
```

```json
{
  "type": "static",
  "nmid": "<nmid-dari-backend>",
  "amount": 23457,
  "scenario": "success"
}
```

**Ekspektasi simulator:** HTTP `200`, `responseCode` = `2005200`. Periksa `GET /api/v1/payments?source=STATIC_QRIS` dengan Bearer token; transaksi dengan nominal tersebut diharapkan berstatus `SUCCESS`.

## 5. Skenario dinamis

Untuk setiap skenario, buat QR dinamis baru dan gunakan QR yang masih `PENDING`. Semua body berikut dikirim ke `POST http://localhost:4100/simulate/pay`; isi `partnerReferenceNo` dan `amount` dari respons QR.

| Skenario | Body |
|---|---|
| Nominal cocok | `{"type":"dynamic","partnerReferenceNo":"<ref>","amount":10000,"scenario":"success"}` |
| Nominal berbeda | `{"type":"dynamic","partnerReferenceNo":"<ref>","amount":10000,"scenario":"mismatch"}` |
| Pembayaran gagal | `{"type":"dynamic","partnerReferenceNo":"<ref>","amount":10000,"scenario":"failed"}` |
| Pembayaran ganda | `{"type":"dynamic","partnerReferenceNo":"<ref>","amount":10000,"scenario":"double"}` |
| Callback terlambat | `{"type":"dynamic","partnerReferenceNo":"<ref>","amount":10000,"scenario":"late","paidTime":"<waktu-ISO-UTC>"}` |

`amount` pada request `mismatch` tetap nominal QR; simulator menambahkan Rp1.000 pada callback.

| Skenario | Ekspektasi backend |
|---|---|
| `success` | Payment menjadi `SUCCESS`. |
| `mismatch` | Payment QR tetap `PENDING`; transaksi selisih nominal dicatat `NEEDS_REVIEW` (QR-13). |
| `failed` | Payment QR tetap `PENDING`; callback tercatat sebagai `STATUS_01` (QR-15). |
| `double` | Simulator mengirim dua callback dengan reference berbeda. Payment yang sudah sukses tetap `SUCCESS`; callback pembayaran tambahan dicatat sebagai `DOUBLE_PAYMENT`/`NEEDS_REVIEW` (BC-16). Jalankan `success` sekali lebih dulu untuk memastikan QR sudah lunas. |
| `late` dengan `paidTime` sebelum/sama dengan `validityPeriod` | Setelah QR kedaluwarsa, inquiry menghasilkan `PROCESSED_LATE`; payment menjadi `SUCCESS`. |
| `late` dengan `paidTime` setelah `validityPeriod` | Setelah QR kedaluwarsa, inquiry menghasilkan `LATE`; payment utama tetap `PENDING` dan transaksi masuk `NEEDS_REVIEW`. |

Untuk memeriksa status payment dinamis:

```http
GET http://localhost:3000/api/v1/payments/<paymentId>
Authorization: Bearer <accessToken>
```

Untuk memeriksa transaksi yang perlu ditinjau:

```http
GET http://localhost:3000/api/v1/payments?status=NEEDS_REVIEW
Authorization: Bearer <accessToken>
```

`paidTime` harus berformat ISO 8601 UTC, misalnya `2026-12-09T10:00:00.000Z`. `scenario: "late"` tetap perlu dikirim setelah `validityPeriod` terlewati; `paidTime` hanya mengatur waktu bayar yang dilaporkan saat inquiry.

## 6. Endpoint pemeriksaan

| Request | Ekspektasi |
|---|---|
| `GET http://localhost:3000/health` | Backend hidup; Oracle dan Redis berstatus `up`. |
| `GET http://localhost:4100/healthz` | Simulator hidup; respons memuat `ok: true`. |

Simulator memanggil endpoint backend `POST /snap/v1.0/access-token/b2b` dan `POST /snap/v1.0/qr-mpm-payment-notify` secara otomatis. Untuk skenario terlambat, backend memanggil `POST /snap/v1.0/qr/qr-mpm-query` di simulator. Endpoint SNAP tersebut tidak perlu dipanggil manual.

> `responseCode: "2005200"` menyatakan callback diterima/ditangani. Tetap periksa status payment dan `NEEDS_REVIEW` untuk memastikan hasil bisnis.
