# AGENTS.md

Panduan untuk agen AI apa pun (Claude Code, GitHub Copilot, Google Antigravity, dll.) saat bekerja di repo ini. **Sumber tunggal** — `CLAUDE.md` & `.github/copilot-instructions.md` hanya menunjuk ke sini.

## Project

`wondr-qris-simulator` — simulator penyedia QRIS **BI-SNAP** untuk backend `../be-api-express` (`be-wondr-merchant`). Memerankan acquirer/bank: mengirim callback pembayaran bertanda tangan ke backend, dan menjawab inquiry late-callback. Node 22+ ESM, Express 5, tanpa database (in-memory). Komentar & log dalam Bahasa Indonesia — ikuti.

**Khusus demo/dev — BUKAN produksi.** Simulator bisa memalsukan pembayaran SUCCESS.

## Aturan utama

> **Kontrak SNAP backend adalah source-of-truth. Tugas simulator mencocokkan, BUKAN mengubah.**

- Backend ada di sibling `../be-api-express`. Kontrak yang relevan: `src/modules/webhook/webhook.service.js`, `src/utils/snap-signature.js`, `src/lib/qris-provider.js`, fixture `tests/integration/payments.test.js`.
- `src/snap-signature.js` adalah **salinan verbatim** dari backend. JANGAN edit manual. Drift dijaga `tests/signature-parity.test.js` (impor backend sibling bila ada → bandingkan output).
- Baca `PRD.md` untuk kontrak lengkap, matriks skenario, pairing env, dan fase.
- **Untuk melanjutkan implementasi: ikuti [`ITERATIONS.md`](./ITERATIONS.md)** — satu iterasi per sesi, jangan lanjut sebelum gate hijau, perbarui status iterasi setelah selesai.

## Alur (ringkas)

1. `POST /simulate/pay` → simulator ambil token B2B (RSA-SHA256) dari backend `/snap/v1.0/access-token/b2b`, lalu kirim notify (HMAC-SHA512) ke `/snap/v1.0/qr-mpm-payment-notify`.
2. Backend memverifikasi tanda tangan & Bearer (Redis), memproses → payment SUCCESS.
3. (Opsional) Backend memanggil `POST /snap/v1.0/qr/qr-mpm-query` di simulator untuk late-callback (QR-03); simulator menjawab dari store in-memory.

## Perintah

```bash
npm install
npm run dev      # watch, muat .env bila ada
npm start        # produksi/demo
npm test         # node:test — paritas tanda tangan + builder skenario
npm run keygen   # cetak public key (untuk SNAP_PROVIDER_PUBLIC_KEY backend)
```

## Env (lihat `.env.example`)

Simulator: `MERCHANT_BASE_URL`, `SNAP_CLIENT_ID`, `QRIS_WEBHOOK_SECRET`, `SNAP_PRIVATE_KEY`, `PORT`, `SNAP_TIMESTAMP_TOLERANCE_SEC`.
Backend berpasangan: `QRIS_PROVIDER_BASE_URL`=URL simulator, `SNAP_PROVIDER_PUBLIC_KEY`=public key simulator, plus `SNAP_CLIENT_ID` & `QRIS_WEBHOOK_SECRET` yang sama. Backend butuh **Redis hidup** (token B2B).

## Checklist sinkronisasi (bila backend mengubah kontrak)

1. Copy ulang `../be-api-express/src/utils/snap-signature.js` → `src/snap-signature.js`.
2. Sesuaikan `src/scenarios.js` bila nama field body notify berubah.
3. `npm test` (parity test akan gagal bila drift).
4. Smoke e2e dengan backend hidup (lihat README).
