# PRD — wondr QRIS Payment Simulator

> Status: Iterasi 0–4 selesai; implementasi iterasi 5 tersedia, gate E2E kamera masih menunggu environment backend/browser.
> Bahasa: Indonesia (mengikuti konvensi repo backend).

## 1. Ringkasan & tujuan

Backend `be-wondr-merchant` sudah bisa **membuat** QRIS (dinamis per-tagihan & statis per-merchant) dan **menerima** callback pembayaran lewat webhook SNAP BI. Yang belum ada: **pihak penyedia QRIS / acquirer BI-SNAP** yang men-trigger pembayaran dengan mengirim notifikasi bertanda tangan ke backend. Simulator ini memerankan pihak itu agar alur "bayar QRIS" bisa didemokan & diuji end-to-end tanpa bank sungguhan.

**Batasan tegas:**
- Simulator **hanya bisa melunasi tagihan milik sistem ini** — dinamis lewat `partnerReferenceNo` (dicari backend via `findPaymentByPartnerRef`), statis lewat `nmid` (dicari via `findMerchantQrisByNmid`). Ref/nmid tak dikenal → backend hanya mencatat, tak mengubah apa pun.
- **Khusus demo/dev. BUKAN untuk produksi.** Siapa pun yang memegang simulator + secret bisa memalsukan pembayaran SUCCESS.

## 2. Konteks sistem

```
                         (1) buat QRIS                 Browser / FE merchant
   Browser  ───────────────────────────────────────►  be-api-express
   (UI sim)                                            → partnerReferenceNo / nmid + qrString
      │  (2) POST /simulate/pay {partnerReferenceNo|nmid, amount, scenario}
      ▼
  SIMULATOR ──(3a) POST /snap/v1.0/access-token/b2b  (RSA-SHA256) ─────►  be-api-express
            ──(3b) POST /snap/v1.0/qr-mpm-payment-notify (HMAC-SHA512)─►  be-api-express
                                                                          → payment jadi SUCCESS
            ◄──(4, opsional) POST /snap/v1.0/qr/qr-mpm-query (inquiry)──  be-api-express
               (simulator menjawab status bayar untuk late-callback QR-03)
```

Simulator berperan sebagai **klien** untuk token+notify, dan **server** untuk inquiry.

## 3. Validasi build-vs-reuse (hasil riset)

Diputuskan **build tipis + reuse kontrak internal backend**, bukan adopsi simulator eksternal:

| Kandidat | Verdict |
|---|---|
| [artivisi/snap-provider-simulator](https://github.com/artivisi/snap-provider-simulator) | ❌ Java/Spring, **VA-only tanpa QRIS**, skema hardcoded. Stack berat, salah produk. |
| [wowotek/QRIS-Simulator](https://github.com/wowotek/QRIS-Simulator) | ❌ Node/TS tapi **standalone tanpa callback** (cek status manual), **GPL-3.0** (copyleft), single-merchant, tak bicara kontrak SNAP kita. |
| Decode EMVCo | Parser TLV lokal untuk tag `54` dan `62/01`, termasuk validasi CRC16; format mengikuti builder backend `src/utils/qris.js`. Tidak menambah dependency parser. |
| Kamera ([html5-qrcode](https://www.npmjs.com/package/html5-qrcode)) | ✅ Dipakai untuk membaca QR di browser; dependency Apache-2.0. |

Tak ada eksternal yang bicara kontrak SNAP spesifik kita **dan** mengirim callback. Reuse bernilai = **modul tanda tangan backend sendiri** (`src/utils/snap-signature.js`), yang di-vendor verbatim ke `src/snap-signature.js` (drift dijaga `tests/signature-parity.test.js`).

## 4. Kontrak SNAP yang WAJIB direproduksi (SSOT = backend)

Dikutip dari backend; simulator hanya mencocokkan.

**Access token B2B** (backend: `webhook.service.js:42-67`)
- `POST {MERCHANT_BASE_URL}/snap/v1.0/access-token/b2b`
- Header: `X-CLIENT-KEY`=SNAP_CLIENT_ID, `X-TIMESTAMP` (ISO 8601), `X-SIGNATURE`
- `X-SIGNATURE = base64( SHA256withRSA( privateKeySimulator, `${clientKey}|${timestamp}` ) )`
- Body: `{ "grantType": "client_credentials" }`
- Respons: `{ accessToken, tokenType:"Bearer", expiresIn }` (TTL default 900 s)

**Notifikasi pembayaran** (backend: `webhook.service.js:112-132,235-285`)
- `POST {MERCHANT_BASE_URL}/snap/v1.0/qr-mpm-payment-notify`
- Header: `Authorization: Bearer <accessToken>`, `X-TIMESTAMP`, `X-PARTNER-ID`=SNAP_CLIENT_ID, `X-EXTERNAL-ID` (unik — idempotensi), `X-SIGNATURE`
- `X-SIGNATURE = base64( HMAC-SHA512( QRIS_WEBHOOK_SECRET, `POST:/snap/v1.0/qr-mpm-payment-notify:${accessToken}:${lowerhex(SHA256(minifiedBody))}:${timestamp}` ) )`
- **Body (dinamis)**: `{ originalReferenceNo, originalPartnerReferenceNo, latestTransactionStatus, transactionStatusDesc, amount:{value,currency:"IDR"}, additionalInfo:{issuerName,issuerRrn} }`
- **Body (statis)**: `originalPartnerReferenceNo:""` + `additionalInfo.nmid` wajib.
- `amount.value` = string `"<rupiah>.00"` (parsed oleh `parseSnapAmount`), currency `IDR`.
- `latestTransactionStatus`: `"00"` = sukses; 2 digit.

**Inquiry (backend → simulator)** (backend: `qris-provider.js:8-15,32-75`)
- `POST {QRIS_PROVIDER_BASE_URL}/snap/v1.0/qr/qr-mpm-query`
- Header: `X-TIMESTAMP`, `X-PARTNER-ID`, `X-EXTERNAL-ID`, `X-SIGNATURE`
- `X-SIGNATURE = base64( HMAC-SHA512( QRIS_WEBHOOK_SECRET, `POST:/snap/v1.0/qr/qr-mpm-query::${lowerhex(SHA256(minifiedBody))}:${timestamp}` ) )` — **segmen accessToken KOSONG** (dua titik dua).
- Body: `{ originalPartnerReferenceNo, originalReferenceNo, serviceCode:"47" }`
- Respons simulator: `{ responseCode:"2004700", latestTransactionStatus, paidTime, amount:{value,currency} }` (responseCode harus diawali `"200"`).

> ⚠️ Byte-exact: body yang ditandatangani = body yang dikirim. Simulator serialisasi dengan `JSON.stringify` (sama dengan `minifyBody` backend). Untuk verifikasi inquiry, simulator pakai **raw body** yang diterima.

## 5. API simulator

| Endpoint | Fungsi |
|---|---|
| `GET /` | Halaman "Bayar" (scan QR dinamis atau isi ref/nmid manual, pilih skenario). |
| `POST /simulate/pay` | Pemicu bayar. Body: `{type:'dynamic'|'static', partnerReferenceNo?, nmid?, amount, scenario?}`. |
| `POST /snap/v1.0/qr/qr-mpm-query` | Responder inquiry (late-callback QR-03). |
| `GET /healthz` | Liveness. |

UI dapat memindai QRIS **dinamis** yang dibuat backend. Parser mengambil nominal dari tag `54` dan nomor tagihan dari subtag `01` dalam tag `62`, lalu mengisi form; QR statis tetap memakai input NMID manual.

## 6. Matriks skenario (petakan ke cabang `webhook.service.js`)

| scenario | Kirim | Hasil di backend | Ref |
|---|---|---|---|
| `success` (dinamis) | status 00, amount = tagihan | PENDING → SUCCESS | `:157-166` |
| `success` (statis) | partnerRef "", nmid, amount bebas | insert SUCCESS | `processStatic :186` |
| `mismatch` | amount ≠ tagihan | AMOUNT_MISMATCH → NEEDS_REVIEW (QR-13) | `:152-153` |
| `failed` | status `01` | hanya dicatat (QR-15) | `:253-262` |
| `double` | 2× sukses, referenceNo beda | kedua → DOUBLE_PAYMENT (BC-16) | `:173-175` |
| `late` | sukses setelah validityPeriod | LATE / PROCESSED_LATE via inquiry (QR-03) | `:166-171` |
| (ref/nmid asing) | ref tak dikenal | UNKNOWN_REFERENCE / UNKNOWN_MERCHANT | `:137,188` |

> Catatan `late`: simulator mengirim body sukses biasa; status LATE bergantung **timing** (QR sudah lewat `validityPeriod`, default 15 mnt) + jawaban inquiry simulator. Untuk mensimulasi "dibayar tepat waktu tapi callback telat", set `paidTime` lampau di `store.js` (belum ada di UI v0.1).

## 7. Konfigurasi & pairing env

**Simulator** (`.env`, lihat `.env.example`):
| Var | Isi |
|---|---|
| `MERCHANT_BASE_URL` | URL backend (SNAP di `/snap`, di luar API prefix). |
| `SNAP_CLIENT_ID` | **Sama** dengan backend. |
| `QRIS_WEBHOOK_SECRET` | **Sama** dengan backend. |
| `SNAP_PRIVATE_KEY` | RSA private PEM; kosong di dev → keypair sementara + public key dicetak. |
| `PORT` | default 4100. |
| `SNAP_TIMESTAMP_TOLERANCE_SEC` | samakan dgn `QRIS_WEBHOOK_TOLERANCE_SEC` backend. |

**Backend** harus di-set agar berpasangan:
| Var | Isi |
|---|---|
| `QRIS_PROVIDER_BASE_URL` | `http://localhost:4100` (URL simulator) — aktifkan inquiry. |
| `SNAP_PROVIDER_PUBLIC_KEY` | public key simulator (PEM). |
| `SNAP_CLIENT_ID`, `QRIS_WEBHOOK_SECRET` | sama dengan simulator. |

> Backend butuh **Redis hidup** (token B2B disimpan & dicek di Redis). Tanpa Redis, notify ditolak `Unauthorized [Access Token]`.

## 8. Keamanan

- Simulator memegang kunci untuk membuat pembayaran SUCCESS. **Jangan** arahkan ke environment selain demo/dev.
- `QRIS_WEBHOOK_SECRET` & keypair simulator **jangan** sama dengan yang dipakai di prod.
- Tanpa persistensi/akun — tidak ada data sensitif disimpan.

## 9. Fase pengembangan

1. **MVP (iterasi 0–2) — DONE** — bayar sukses dinamis & statis (token+notify nyata), responder inquiry, UI minimal, test paritas tanda tangan.
2. **Skenario negatif (iterasi 3) — DONE** — uji e2e mismatch/failed/double terhadap backend hidup.
3. **Late-callback (iterasi 4) — DONE** — `paidTime` terkontrol dan verifikasi jalur inquiry QR-03.
4. **Scan QR kamera (iterasi 5, opsional) — implementasi selesai; gate E2E pending** — `html5-qrcode` membaca QR dan parser EMVCo memvalidasi CRC serta mengisi nominal/tagihan. Gate E2E perlu dijalankan dengan kamera browser dan backend hidup.

## 10. Non-goals

- Bukan payment processor/gateway nyata, bukan multi-provider.
- Tanpa database (in-memory saja).
- Pemindaian hanya mendukung QRIS dinamis buatan backend ini; QR statis dan format QR lain tidak diubah menjadi pembayaran otomatis.

## 11. Prosedur sinkronisasi kontrak (bila backend berubah)

Permukaan yang berdampak: string-to-sign (token/notify/inquiry), nama header SNAP, nama field body, format `amount.value`, bentuk respons inquiry, path. Bila ada perubahan di backend:
1. Copy ulang `be-api-express/src/utils/snap-signature.js` → `src/snap-signature.js`.
2. Sesuaikan `src/scenarios.js` bila nama field body berubah.
3. `npm test` — `signature-parity.test.js` otomatis membandingkan dengan backend sibling & akan gagal bila drift.
4. Smoke e2e (lihat README).
