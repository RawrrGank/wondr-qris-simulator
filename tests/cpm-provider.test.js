import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cpmProvider from '../src/routes/cpm-provider.js';
import { config } from '../src/config.js';
import { hmacSha512, minifyBody, sha256Hex } from '../src/snap-signature.js';
import { getCpmNotification } from '../src/store.js';
import { decodeCpm, encodeCpm } from '../src/cpm-codec.js';
import { CPM_PAYMENT_PATH, CPM_QUERY_PATH } from '../src/constants.js';

// App minimal yang meniru server.js (rawBody + mount acquirer) tanpa efek samping listen di server.js.
const app = express();
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf.toString('utf8'); } }));
app.use('/snap/v1.0/qr', cpmProvider);

let base;
let server;
before(async () => {
  server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server?.close());

const sign = (path, body) => {
  const timestamp = new Date().toISOString();
  const signature = hmacSha512(config.webhookSecret, `POST:${path}::${sha256Hex(minifyBody(body))}:${timestamp}`);
  return { timestamp, signature };
};

const postSnap = async (path, body, { badSig = false, timestamp: tsOverride } = {}) => {
  const { timestamp, signature } = sign(path, body);
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-TIMESTAMP': tsOverride ?? timestamp,
      'X-PARTNER-ID': config.snapClientId,
      'X-SIGNATURE': badSig ? 'wrong' : signature,
    },
    body: JSON.stringify(body),
  });
};

const cpmPaymentBody = (partnerReferenceNo, qrContent, amount = 50000) => ({
  partnerReferenceNo,
  qrContent,
  amount: { value: `${amount}.00`, currency: 'IDR' },
  merchantId: 'ID1234567890123',
});

test('qr-cpm-payment: skenario (dari QR) success → 00 + notifikasi consumer SUCCESS', async () => {
  const qr = encodeCpm({ token: 'S1', scenario: 'success' });
  const res = await postSnap(CPM_PAYMENT_PATH, cpmPaymentBody('PR-S1', qr));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(String(body.responseCode).startsWith('200'));
  assert.equal(body.latestTransactionStatus, '00');
  assert.ok(body.referenceNo);
  assert.equal(body.additionalInfo.issuerName, 'wondr by BNI');
  // Kanal issuer→consumer terisi untuk token pembeli.
  const notif = getCpmNotification('S1');
  assert.equal(notif.status, 'SUCCESS');
  assert.equal(notif.amount, 50000);
  assert.equal(notif.merchantId, 'ID1234567890123');
});

test('qr-cpm-payment: skenario (dari QR) failed → 06 + notifikasi consumer FAILED', async () => {
  const qr = encodeCpm({ token: 'F1', scenario: 'failed' });
  const res = await postSnap(CPM_PAYMENT_PATH, cpmPaymentBody('PR-F1', qr));
  const body = await res.json();
  assert.equal(body.latestTransactionStatus, '06');
  assert.equal(getCpmNotification('F1').status, 'FAILED');
});

test('qr-cpm-payment: qrContent bukan CPM valid → decline 06', async () => {
  const res = await postSnap(CPM_PAYMENT_PATH, cpmPaymentBody('PR-INVALID', 'bukan-cpm-valid'));
  const body = await res.json();
  assert.equal(body.latestTransactionStatus, '06');
  assert.equal(body.transactionStatusDesc, 'Invalid QR');
});

test('qr-cpm-payment: skenario pending → 03, lalu qr-cpm-query menuntaskan ke 00 + consumer SUCCESS', async () => {
  const qr = encodeCpm({ token: 'P1', scenario: 'pending' });
  const pay = await (await postSnap(CPM_PAYMENT_PATH, cpmPaymentBody('PR-P1', qr))).json();
  assert.equal(pay.latestTransactionStatus, '03');
  assert.equal(getCpmNotification('P1').status, 'PENDING');

  const queryBody = { originalPartnerReferenceNo: 'PR-P1', originalReferenceNo: pay.referenceNo, serviceCode: '60' };
  const query = await (await postSnap(CPM_QUERY_PATH, queryBody)).json();
  assert.equal(query.latestTransactionStatus, '00');
  assert.equal(getCpmNotification('P1').status, 'SUCCESS');
});

test('qr-cpm-payment: HMAC salah → 401', async () => {
  const res = await postSnap(CPM_PAYMENT_PATH, cpmPaymentBody('PR-X1', 'QR-X'), { badSig: true });
  assert.equal(res.status, 401);
});

test('qr-cpm-payment: timestamp basi → 401', async () => {
  const stale = new Date(Date.now() - 3600 * 1000).toISOString();
  const res = await postSnap(CPM_PAYMENT_PATH, cpmPaymentBody('PR-X2', 'QR-X'), { timestamp: stale });
  assert.equal(res.status, 401);
});

test('qr-cpm-query: transaksi tak dikenal → 404', async () => {
  const res = await postSnap(CPM_QUERY_PATH, { originalPartnerReferenceNo: 'PR-UNKNOWN', originalReferenceNo: '', serviceCode: '60' });
  assert.equal(res.status, 404);
});

test('codec CPM: encode lalu decode mengembalikan struktur valid + skenario tersemat', () => {
  const decoded = decodeCpm(encodeCpm({ cardholder: 'BUDI SANTOSO', token: 'ABC123', scenario: 'pending' }));
  assert.ok(decoded?.valid);
  assert.equal(decoded.formatIndicator, 'CPV01');
  assert.equal(decoded.label, 'wondr');
  assert.equal(decoded.cardholder, 'BUDI SANTOSO');
  assert.equal(decoded.token, 'ABC123');
  assert.equal(decoded.scenario, 'pending');
  assert.equal(decodeCpm('bukan-cpm'), null);
});
