import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import {
  notifyStringToSign,
  sha256Hex,
  signNotify,
  signTokenRequest,
  tokenStringToSign,
  verifyTokenSignature,
} from '../src/snap-signature.js';

// Vektor uji tetap — jika salinan vendored diubah, nilai ini berubah dan test gagal.
const VECTOR = {
  secret: 'sekret',
  method: 'POST',
  path: '/snap/v1.0/qr-mpm-payment-notify',
  accessToken: 'tok123',
  body: { a: 1, b: 'x' },
  timestamp: '2026-12-08T10:00:00.000Z',
};

// Known-good: dihitung sekali dari algoritma SNAP (HMAC-SHA512 base64). Mengunci bentuk string + algoritma.
const KNOWN_NOTIFY_SIG = 'cXWaOH53mbERauzfjSNsKnkE9+Uern+OMLXHjg14up+VUkp05p6TtstCEsvxGx9YDL6k3+Qz2MYBn1gZTY+pEw==';

test('string-to-sign notify sesuai format SNAP', () => {
  assert.equal(
    notifyStringToSign(VECTOR),
    `POST:/snap/v1.0/qr-mpm-payment-notify:tok123:${sha256Hex(JSON.stringify(VECTOR.body))}:2026-12-08T10:00:00.000Z`,
  );
});

test('signNotify cocok dengan vektor known-good', () => {
  assert.equal(signNotify(VECTOR), KNOWN_NOTIFY_SIG);
});

test('token: sign (RSA) terverifikasi oleh verify', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const privPem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' });
  const sig = signTokenRequest({ clientKey: 'CID', timestamp: VECTOR.timestamp, privateKey: privPem });
  assert.equal(tokenStringToSign('CID', VECTOR.timestamp), `CID|${VECTOR.timestamp}`);
  assert.ok(verifyTokenSignature({ clientKey: 'CID', timestamp: VECTOR.timestamp, signature: sig, publicKey: pubPem }));
});

// Anti-drift: jika backend sibling ada, pastikan output IDENTIK (kontrak backend = SSOT).
test('paritas dengan be-api-express sibling (bila tersedia)', async () => {
  let backend;
  try {
    backend = await import('../../be-api-express/src/utils/snap-signature.js');
  } catch {
    console.log('[parity] backend sibling tidak ditemukan — lewati (vektor known-good tetap menjaga).');
    return;
  }
  assert.equal(backend.signNotify(VECTOR), signNotify(VECTOR), 'signNotify DRIFT dari backend!');
  assert.equal(backend.notifyStringToSign(VECTOR), notifyStringToSign(VECTOR), 'notifyStringToSign DRIFT!');
  assert.equal(backend.tokenStringToSign('CID', VECTOR.timestamp), tokenStringToSign('CID', VECTOR.timestamp), 'tokenStringToSign DRIFT!');
});
