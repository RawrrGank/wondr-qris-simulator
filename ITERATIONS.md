# ITERATIONS.md — rencana implementasi bertahap

Flow eksekusi simulator, dipecah per iterasi dengan **gate** yang bisa diverifikasi. Pasangan dari [`PRD.md`](./PRD.md) §9 (fase) — PRD menjelaskan *apa*, dokumen ini menjelaskan *urutan kerja + kriteria selesai*.

## Cara pakai (untuk AI)

1. **Satu iterasi per sesi.** Kerjakan iterasi dengan status `TODO` berurutan di jalur kritis. Jangan lompat.
2. **Jangan lanjut sebelum gate hijau.** Gate = perintah/observasi konkret di tiap iterasi. Bila gagal → perbaiki di iterasi itu, bukan lanjut.
3. **Jaga invarian tiap selesai:** `npm test` hijau (termasuk `signature-parity.test.js`). Kontrak SNAP backend = SSOT; cocokkan, jangan ubah (lihat [`AGENTS.md`](./AGENTS.md)).
4. Setelah gate hijau, **ubah status iterasi ini jadi `DONE`** di tabel bawah dan catat temuan singkat di bagian iterasi.

## Status jalur kritis

`0 → 1 → (2 ∥ 3) → 4 → (5 opsional)`

| # | Iterasi | Status |
|---|---|---|
| 0 | Scaffold + unit test + boot | ✅ DONE |
| 1 | E2E sukses dinamis | ✅ DONE |
| 2 | E2E sukses statis | ✅ DONE |
| 3 | Skenario negatif (QR-13/15, BC-16) | ✅ DONE |
| 4 | Late-callback QR-03 (inquiry) | ✅ DONE |
| 5 | Scan QR kamera + decode EMVCo (opsional) | 🟡 Implementasi selesai; gate E2E pending |

---

## Iterasi 0 — Scaffold ✅ DONE

Token+notify nyata (sukses dinamis/statis), responder inquiry, UI minimal, unit test paritas tanda tangan + builder skenario. Gate: `npm test` hijau, `GET /healthz` ok.

---

## Iterasi 1 — E2E sukses dinamis ✅ DONE (gate terpenting)

**Tujuan:** satu pembayaran dinamis nyata menembus backend hidup → `PENDING → SUCCESS`. Membuktikan byte-exact signature + Bearer/Redis + header SNAP.

**Prasyarat:** Docker aktif.

**Langkah:**
```bash
# be-api-express
docker compose up -d                       # tunggu oracle "healthy" (~90s)
npm run migrate && npm run seed:merchant
# .env backend: SNAP_CLIENT_ID, QRIS_WEBHOOK_SECRET,
#   QRIS_PROVIDER_BASE_URL=http://localhost:4100,
#   SNAP_PROVIDER_PUBLIC_KEY=<public key simulator>
npm run dev                                 # :3000

# wondr-qris-simulator
#   .env: MERCHANT_BASE_URL=http://localhost:3000, SNAP_CLIENT_ID & QRIS_WEBHOOK_SECRET sama,
#         SNAP_PRIVATE_KEY=<tetap, agar public key tak berubah tiap restart>
npm run dev                                 # :4100

# buat QRIS dinamis via backend (login merchant → POST /qris/dynamic) → ambil partnerReferenceNo + amount
curl -X POST http://localhost:4100/simulate/pay -H 'Content-Type: application/json' \
  -d '{"type":"dynamic","partnerReferenceNo":"<ref>","amount":<nominal>,"scenario":"success"}'
```

**Gate:** respons `/simulate/pay` → `response.responseCode` = `2005200`, dan `GET /api/v1/payments/:id` di backend = `SUCCESS`.

**Hasil gate:** callback dinamis nyata mendapat `2005200`; payment terkait berstatus `SUCCESS` di backend dengan Oracle dan Redis lokal.

**Risiko / titik gagal (perbaiki di sini):**
- Signature notify ditolak → cek body yang ditandatangani == byte yang dikirim (`JSON.stringify` konsisten di `merchant-client.js`).
- `Unauthorized [Access Token]` → Redis mati / token tak tersimpan.
- `Unauthorized [X-TIMESTAMP]` → skew jam; samakan toleransi.
- Casing/nama header SNAP tak cocok (`webhook.service.js:112-132`).

**File yang mungkin disentuh:** `src/merchant-client.js`, `src/config.js`.

---

## Iterasi 2 — E2E sukses statis ✅ DONE

**Tujuan:** bayar QRIS statis via `nmid` → backend insert payment `SUCCESS` (`processStatic`, `webhook.service.js:186`).

**Langkah:** `GET /qris/static` di backend → `nmid`. Lalu `POST /simulate/pay {type:"static", nmid, amount, scenario:"success"}`.

**Gate:** payment statis `SUCCESS` dengan `nmid` benar; nominal bebas diterima (QR-07).

**Hasil gate:** callback dari `/simulate/pay` mendapat `2005200`; payment `SUCCESS` dengan nominal Rp54.321 dan NMID sama dengan `GET /qris/static`.

**Risiko:** `originalPartnerReferenceNo` harus `""` dan `additionalInfo.nmid` wajib (`parseNotification`). Merchant statis harus ter-seed.

---

## Iterasi 3 — Skenario negatif ✅ DONE (bisa paralel dgn it.2)

**Tujuan:** verifikasi tiap skenario memetakan ke cabang backend benar (lihat [PRD §6](./PRD.md#6-matriks-skenario-petakan-ke-cabang-webhookservicejs)).

| scenario | Gate (amati di mutasi/`webhook_log` backend) |
|---|---|
| `mismatch` | payment utama tetap PENDING + entri `NEEDS_REVIEW` (QR-13, `:152`) |
| `failed` | hanya tercatat `STATUS_01`, payment tak berubah (QR-15, `:253`) |
| `double` | bayar #2 (ref beda) → `DOUBLE_PAYMENT` / NEEDS_REVIEW (BC-16, `:173-175`) |

**Risiko:** `double` butuh payment sudah SUCCESS dulu (jalankan sukses, lalu scenario `double` mengirim ref kedua yang berbeda). Pastikan idempotensi X-EXTERNAL-ID tidak menutupi (tiap kirim pakai external-id baru — sudah ditangani `merchant-client.js`).

**Hasil gate:** ketiga skenario menerima `2005200`; mismatch meninggalkan payment `PENDING` + `NEEDS_REVIEW`, failed tercatat `STATUS_01` tanpa mengubah status, dan double mencatat dua `DOUBLE_PAYMENT`/`NEEDS_REVIEW`. `npm test` lulus.

---

## Iterasi 4 — Late-callback QR-03 ✅ DONE

**Tujuan:** callback sukses yang tiba **setelah** `validityPeriod` (default 15 mnt) diverifikasi backend via inquiry ke simulator (`inquireIfLate`, `webhook.service.js:220-232`).

**Pekerjaan:**
- Tambah kontrol `paidTime` di `store.js` + `routes/simulate.js` (dan opsional UI): izinkan set `paidTime` lampau (dibayar tepat waktu) vs lewat (telat beneran).
- Backend harus punya `QRIS_PROVIDER_BASE_URL` menunjuk simulator (sudah di it.1).

**Gate (dua kasus):**
- `paidTime ≤ validityPeriod` → backend `PROCESSED_LATE` → payment `SUCCESS` (`:168-169`).
- `paidTime > validityPeriod` → `LATE` → `NEEDS_REVIEW` (`:171`).

**Risiko:** QR harus benar-benar sudah lewat validity (tunggu, atau buat QR TTL pendek bila backend mengizinkan). Verifikasi tanda tangan inquiry (segmen token kosong) sudah ada di `routes/inquiry.js`.

**Hasil gate:** `paidTime` sebelum `validityPeriod` menghasilkan `PROCESSED_LATE` + `SUCCESS`; setelah `validityPeriod` menghasilkan `LATE` + `NEEDS_REVIEW`, payment utama tetap `PENDING`.

---

## Iterasi 5 — Scan QR kamera + decode EMVCo 🟡 (opsional; E2E pending)

**Tujuan:** "scan QR gambar lalu bayar" tanpa tempel ref manual.

**Pekerjaan:** di `public/index.html` tambah scanner (`html5-qrcode`); decode EMVCo lokal → ambil nominal (tag `54`) & `partnerReferenceNo` (tag `62` subtag `01`, lihat `payments.constants.js:27`), isi form otomatis.

**Gate:**
- Unit: parser membaca nominal dari tag `54`, partner reference dari tag `62` subtag `01`, memvalidasi CRC, dan menolak QR statis/payload rusak.
- E2E: scan QR dinamis dari backend melalui kamera browser → form terisi benar → bayar sukses (reuse jalur it.1).

**Readiness sebelum implementasi:** iterasi 0–4 sudah berstatus DONE; Node 24 memenuhi kebutuhan Node 22+; source backend dan generator EMVCo tersedia. Dependency belum terpasang, file `.env` tidak ada, dan backend/simulator tidak berjalan, sehingga gate E2E tidak bisa dijalankan di environment ini.

**Hasil implementasi:** dependency kamera `html5-qrcode` ditambahkan; parser lokal membaca tag `54` dan subtag `01` dalam tag `62`, serta memvalidasi CRC16. Unit gate dicakup oleh `tests/qris.test.js`. UI dinamis menyediakan kontrol mulai/hentikan kamera dan mengisi form hasil scan.

**Status gate:** unit gate hijau (`npm test`: 15/15); gate E2E masih pending sampai QRIS dinamis backend dapat dipindai dengan kamera dan callback sukses diverifikasi.

**Risiko:** akses kamera browser memerlukan izin pengguna dan secure context (localhost atau HTTPS). Pemindaian saat ini hanya mengisi QRIS dinamis buatan backend; QR statis tetap input NMID manual.
