# wondr QRIS Payment Simulator

Simulator penyedia QRIS **BI-SNAP** untuk backend `be-wondr-merchant` (`be-api-express`). Simulator memerankan bank/acquirer: mengirim callback pembayaran bertanda tangan ke backend agar alur pembayaran QRIS dapat diuji tanpa bank sungguhan. **Khusus demo/dev.**

## Stack

- Backend: Node.js 22+, Express 5, SNAP RSA-SHA256 + HMAC-SHA512.
- Frontend: React 19, TypeScript, Vite, Tailwind CSS.
- UI: webapp responsif dengan desain dashboard wondr merchant.
- Struktur frontend menerapkan Atomic Design dan barrel exports.

## Quickstart

```bash
npm install
cp .env.example .env        # isi konfigurasi bila diperlukan
npm run build               # build React/TypeScript ke public/
npm start                   # http://localhost:4100
```

Untuk mengembangkan UI dengan hot reload, jalankan backend dan Vite di dua terminal:

```bash
# Terminal 1
npm run dev                 # backend http://localhost:4100

# Terminal 2
npm run dev:ui              # frontend http://localhost:5173
```

Vite meneruskan request `/simulate` dan `/healthz` ke Express di port 4100. Production build ditulis ke folder `public/`, yang tetap disajikan oleh Express. `npm run build` tidak menghapus aset backend yang sudah ada di `public/`.

Saat start tanpa `SNAP_PRIVATE_KEY`, simulator membuat keypair sementara dan **mencetak public key** — tempel ke backend sebagai `SNAP_PROVIDER_PUBLIC_KEY`.

## Pairing dengan backend (`be-api-express/.env`)

```env
QRIS_PROVIDER_BASE_URL=http://localhost:4100
SNAP_PROVIDER_PUBLIC_KEY=<public key dari proses simulator>
SNAP_CLIENT_ID=<sama dengan simulator>
QRIS_WEBHOOK_SECRET=<sama dengan simulator>
```

Backend juga membutuhkan Redis hidup (token B2B disimpan di Redis).

## Cara menggunakan

1. Buka `http://localhost:4100` setelah menjalankan production build.
2. Pilih QRIS dinamis atau statis.
3. Untuk QRIS dinamis, isi `partnerReferenceNo` manual atau scan QRIS dari kamera. Parser memvalidasi CRC EMVCo, membaca tagihan dan nominal, lalu mengisi form.
4. Untuk QRIS statis, isi NMID merchant dan nominal pembayaran.
5. Pilih skenario pengujian, lalu jalankan simulasi.
6. Periksa response pengiriman dan verifikasi status akhir transaksi di backend merchant.

Skenario: `success`, `mismatch` (QR-13), `failed` (QR-15), `double` (BC-16), `late` (QR-03). Untuk uji late callback, QR harus melewati `validityPeriod` backend. `paidTime` opsional dikirim dalam ISO 8601 UTC.

## Arsitektur frontend

```text
frontend/src/
├── components/
│   ├── atoms/        # Button, Badge, Field, Panel
│   ├── molecules/    # Brand, ScenarioOption
│   ├── organisms/    # Sidebar, Topbar, PaymentForm, ResultPanel
│   └── templates/    # AppShell
├── pages/            # SimulatorPage
├── services/         # HTTP client untuk endpoint simulator
├── types/            # TypeScript contracts
├── utils/            # Parser QRIS EMVCo
├── main.tsx
├── styles.css
└── tailwind.css
```

Setiap folder komponen memiliki `index.ts` sebagai barrel export. Parser QRIS frontend dipindahkan dari `public/qris.js` ke TypeScript tanpa mengubah kontrak backend. `public/qris.js` tetap dipertahankan agar test dan kompatibilitas source lama tidak rusak.

## API simulator

| Endpoint | Fungsi |
|---|---|
| `GET /` | Webapp simulator QRIS |
| `POST /simulate/pay` | Memicu pembayaran dan mengirim callback SNAP |
| `POST /snap/v1.0/qr/qr-mpm-query` | Responder inquiry untuk late-callback QR-03 |
| `GET /healthz` | Liveness dan public key simulator |

## Test

```bash
npm test
npm run typecheck
npm run build
```

## Keamanan

Simulator memiliki kemampuan mengirim pembayaran SUCCESS. Jangan arahkan ke environment selain demo/dev dan jangan gunakan secret/key production. Simulator tidak menyimpan data transaksi secara persisten.

Dokumen kontrak dan matriks skenario tetap tersedia di [`PRD.md`](./PRD.md), dengan panduan manual di [`PANDUAN-PENGUJIAN.md`](./PANDUAN-PENGUJIAN.md).
