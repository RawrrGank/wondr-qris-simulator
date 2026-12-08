# wondr QRIS Payment Simulator

Simulator penyedia QRIS **BI-SNAP** untuk backend `../be-api-express`. Memerankan bank/acquirer: mengirim callback pembayaran bertanda tangan agar alur "bayar QRIS" bisa didemokan tanpa bank sungguhan. **Khusus demo/dev.**

Dokumen lengkap: [`PRD.md`](./PRD.md). Panduan pengujian manual langkah demi langkah: [`PANDUAN-PENGUJIAN.md`](./PANDUAN-PENGUJIAN.md). Konteks untuk agen AI: [`AGENTS.md`](./AGENTS.md) (dibaca Claude Code via `CLAUDE.md`, Copilot, & Antigravity). Rencana implementasi: [`ITERATIONS.md`](./ITERATIONS.md).

## Quickstart

```bash
npm install
cp .env.example .env        # lalu isi (lihat di bawah)
npm run dev                 # http://localhost:4100
```

Saat start tanpa `SNAP_PRIVATE_KEY`, simulator membuat keypair sementara dan **mencetak public key** — tempel ke backend sebagai `SNAP_PROVIDER_PUBLIC_KEY`.

### Pairing dengan backend (`../be-api-express/.env`)

```
QRIS_PROVIDER_BASE_URL=http://localhost:4100
SNAP_PROVIDER_PUBLIC_KEY=<public key dari proses simulator; `npm run keygen` hanya untuk private key tetap>
SNAP_CLIENT_ID=<sama dengan simulator>
QRIS_WEBHOOK_SECRET=<sama dengan simulator>
```

Backend juga butuh **Redis hidup** (token B2B disimpan di Redis).

## Pakai

1. FE/merchant buat QRIS dinamis di backend → dapat `partnerReferenceNo` + `amount`. (Statis: `GET /qris/static` → `nmid`.)
2. Buka `http://localhost:4100`, pilih tipe + skenario, tempel ref/nmid + nominal, tekan **Bayar**.
3. Atau via API:

```bash
curl -X POST http://localhost:4100/simulate/pay \
  -H 'Content-Type: application/json' \
  -d '{"type":"dynamic","partnerReferenceNo":"261208143045xxxxxxxx","amount":10000,"scenario":"success"}'
```

Skenario: `success`, `mismatch` (QR-13), `failed` (QR-15), `double` (BC-16), `late` (QR-03). Lihat [matriks di PRD](./PRD.md#6-matriks-skenario-petakan-ke-cabang-webhookservicejs).
Untuk uji QR-03, request `POST /simulate/pay` menerima `paidTime` opsional dalam ISO 8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`); waktu ini digunakan oleh responder inquiry.

## Smoke test e2e

Backend + Redis hidup & ter-pairing → buat QRIS dinamis → `POST /simulate/pay` → cek payment jadi `SUCCESS` di backend (`GET /api/v1/payments/:id` atau log).
Untuk prasyarat, pairing key, perintah PowerShell, QRIS statis/dinamis, skenario negatif, dan late-callback, ikuti [`Panduan Pengujian Manual`](./PANDUAN-PENGUJIAN.md).

## Test

```bash
npm test   # paritas tanda tangan (anti-drift vs backend) + builder skenario
```

## Prompt starter untuk agen AI

> Project ini simulator penyedia QRIS BI-SNAP untuk backend `../be-api-express` (M3 Pembayaran & QRIS, sudah beku & teruji). Baca `AGENTS.md`, `PRD.md`, dan `ITERATIONS.md` dulu. Kontrak SNAP backend adalah source-of-truth — cocokkan, jangan ubah. Scaffold (iterasi 0) sudah selesai; lanjutkan dari iterasi ber-status `TODO` berikutnya di `ITERATIONS.md` — satu iterasi per sesi, jangan lanjut sebelum gate-nya hijau, dan perbarui status iterasi setelah selesai. Jaga `npm test` (termasuk `signature-parity.test.js`) tetap hijau.
