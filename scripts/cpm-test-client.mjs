#!/usr/bin/env node
// Klien uji CPM — STAND-IN untuk FE MERCHANT (bukan bagian dari provider simulator).
// Memerankan "kasir": login OWNER ke be-api-express lalu POST /api/v1/qris/cpm dengan qrContent
// hasil scan QR pembeli. Dipakai untuk menguji simulator secara lokal selagi FE merchant asli belum ada.
//
// Pakai:
//   MERCHANT_API_BASE_URL=http://localhost:3000 \
//   MERCHANT_OWNER_IDENTIFIER=owner@toko.com \
//   MERCHANT_OWNER_PASSWORD=rahasia123 \
//   node scripts/cpm-test-client.mjs --amount 75000 --qr "<qrContent dari layar pembeli>"
//
// Opsi: --amount <rupiah> (wajib), --qr <base64 qrContent> (wajib), --outlet <uuid> (opsional).

const BASE = (process.env.MERCHANT_API_BASE_URL ?? process.env.MERCHANT_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const IDENTIFIER = process.env.MERCHANT_OWNER_IDENTIFIER ?? '';
const PASSWORD = process.env.MERCHANT_OWNER_PASSWORD ?? '';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const amount = Number(arg('amount'));
const qrContent = arg('qr');
const outletId = arg('outlet');

const die = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };

if (!IDENTIFIER || !PASSWORD) die('Set MERCHANT_OWNER_IDENTIFIER & MERCHANT_OWNER_PASSWORD (user OWNER terdaftar, merchant ACTIVE).');
if (!Number.isInteger(amount) || amount < 1) die('--amount wajib integer rupiah > 0');
if (!qrContent) die('--qr wajib (qrContent Base64 dari QR pembeli)');

const api = (path) => `${BASE}/api/v1${path}`;
const headers = { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' };

const login = async () => {
  const res = await fetch(api('/auth/login'), { method: 'POST', headers, body: JSON.stringify({ identifier: IDENTIFIER, password: PASSWORD }) });
  const payload = await res.json().catch(() => null);
  const token = payload?.data?.tokens?.accessToken;
  if (!res.ok || !token) die(`login gagal (${res.status} ${payload?.error?.code ?? payload?.message ?? ''})`);
  return token;
};

const main = async () => {
  const token = await login();
  const body = { amount, qrContent };
  if (outletId) body.outletId = outletId;
  const res = await fetch(api('/qris/cpm'), { method: 'POST', headers: { ...headers, Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const payload = await res.json().catch(() => null);
  if (!res.ok) die(`/qris/cpm gagal (${res.status}) ${JSON.stringify(payload)}`);
  const data = payload?.data ?? {};
  console.log(`✓ CPM ${data.status ?? '-'} · Rp${amount.toLocaleString('id-ID')} · ref ${data.referenceNo ?? '-'} · id ${data.id ?? '-'}`);
  console.log(JSON.stringify(payload, null, 2));
};

main().catch((e) => die(e.message));
