# QRIS CPM (QR-16) — Spesifikasi untuk FE Merchant

Dokumen kontrak untuk tim **FE merchant** (web/mobile POS) dalam mengimplementasikan QRIS **CPM**
(Consumer-Presented Mode): kasir memindai QR yang **ditampilkan pembeli**, lalu menagih.

Simulator ini (`wondr-qris-simulator`) **tidak** memerankan kasir — ia hanya **provider/issuer** (menjawab
SNAP) + **app pembeli** (menampilkan QR). Aksi scan + panggil API adalah tanggung jawab **FE merchant**.

## Pembagian peran (arsitektur A)

```
[FE Merchant (POS)] ──REST /api/v1 (JWT)──► [BE be-api-express] ──SNAP──► [Provider/Issuer = simulator]
      scan QR pembeli,                           teruskan qrContent              putuskan 00/03/06,
      POST /qris/cpm                              opaque ke provider             notifikasi ke app pembeli
```

- **FE merchant** bicara **REST BE** (`/api/v1`, Bearer JWT). **Tidak** bicara SNAP.
- **BE ↔ provider** memakai **SNAP** (sudah ada; tak perlu disentuh FE).
- **qrContent opaque** bagi FE merchant & BE — jangan di-parse/divalidasi/disimpan; cukup teruskan.

## Yang harus diimplementasikan FE merchant

1. **Scan QR pembeli** (kamera/upload) → ambil **string mentahnya** apa adanya.
   - JANGAN pakai parser QRIS MPM (TLV + CRC) — payload CPM berformat Base64 EMVCo dan akan ditolak parser MPM.
   - Cukup string hasil decode QR (≤512 karakter).
2. **Input nominal** oleh kasir (rupiah bulat).
3. **Panggil** `POST /api/v1/qris/cpm` (lihat kontrak di bawah) memakai JWT merchant yang sudah dimiliki
   (OWNER atau CASHIER).
4. **Tampilkan hasil** sesuai `status`: `SUCCESS` / `PENDING` / `FAILED`.

> Konfirmasi ke **pembeli** (berapa didebit, berhasil/tidak) datang dari **kanal issuer→consumer** (app
> pembeli), **bukan** dari FE merchant. Itu di luar tanggung jawab FE merchant.

## Kontrak endpoint

### `POST /api/v1/qris/cpm`

- **Auth:** `Authorization: Bearer <JWT>` (role OWNER atau CASHIER). CASHIER terkunci ke outlet penempatannya.
- **Body:**

  | Field | Tipe | Wajib | Catatan |
  |---|---|---|---|
  | `amount` | integer | ya | rupiah bulat, 1..10.000.000 (kontrak). Batas CPM efektif default **Rp5.000.000** (QR-16). |
  | `qrContent` | string | ya | hasil scan QR pembeli, 1..512 char. Opaque. |
  | `note` | string | tidak | ≤500 char |
  | `outletId` | uuid | tidak | kosong = outlet utama. Untuk CASHIER diabaikan (dikunci JWT). |

  ```json
  { "amount": 75000, "qrContent": "hQVDUFYwMWE4Twe...", "note": "Meja 5" }
  ```

- **Respons sukses:** `201 Created`, body `{ "data": <Payment> }`:

  ```json
  {
    "data": {
      "id": "uuid",
      "status": "SUCCESS",        // SUCCESS | PENDING | FAILED
      "amount": 75000,
      "method": "QRIS",
      "qrMode": "CPM",
      "referenceNo": "SIMCPM...",  // referensi penyedia (ada saat 00/03)
      "partnerReferenceNo": "261223...",
      "mdr": { "rate": 0.7, "amount": 525, "netAmount": 74475 },
      "createdAt": "..."
    }
  }
  ```

- **Arti status:**
  - `SUCCESS` — pembayaran lunas (penyedia balas `00`).
  - `PENDING` — belum pasti (penyedia `03`/timeout); BE menuntaskan via job. FE sebaiknya polling status pembayaran atau tampilkan "diproses".
  - `FAILED` — ditolak penyedia (`06`, mis. saldo kurang) atau QR tidak valid.

- **Error umum:**

  | HTTP | Kondisi |
  |---|---|
  | `401` | JWT tidak valid/kedaluwarsa |
  | `403` | role/outlet tidak berhak |
  | `409` | merchant SUSPENDED / outlet INACTIVE |
  | `422` | validasi body (amount di luar batas, qrContent kosong/terlalu panjang) |
  | `503` | penyedia QRIS belum dikonfigurasi (CPM butuh provider aktif) |

## Format QR pembeli (referensi, TIDAK perlu di-parse FE)

Dibangun app pembeli (lihat `frontend/src/utils/cpm.ts`): **EMVCo CPM BER-TLV → Base64**.
Tag `85`="CPV01" (Payload Format Indicator) + `61` (Application Template: `4F` AID, `50` label,
`5F20` cardholder, `9F19` token sekali pakai, `DF01` kondisi uji simulator). FE merchant cukup
mengirim string Base64-nya utuh sebagai `qrContent`.

## Menguji dengan simulator (tanpa FE merchant)

Selagi FE merchant belum siap, pakai klien uji stand-in (memerankan kasir):

```bash
# 1) Pasangkan env simulator↔BE (QRIS_PROVIDER_BASE_URL → simulator, SNAP_CLIENT_ID & QRIS_WEBHOOK_SECRET sama).
# 2) Jalankan BE + simulator (npm run dev, npm run dev:ui).
# 3) Di app pembeli (UI simulator) buka "Bayar dengan QR saya (CPM)", pilih kondisi uji, salin qrContent.
# 4) Jalankan klien kasir:
MERCHANT_API_BASE_URL=http://localhost:3000 \
MERCHANT_OWNER_IDENTIFIER=owner@toko.com \
MERCHANT_OWNER_PASSWORD=rahasia123 \
node scripts/cpm-test-client.mjs --amount 75000 --qr "<qrContent>"
```

Setelah klien memanggil BE → provider memproses → **app pembeli** (layar QR di simulator) otomatis
menampilkan struk hasil (poll `GET /simulate/cpm/notification?token=...`). Kondisi uji (sukses/pending/gagal)
diambil dari QR yang pembeli pilih.
