import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { privateKeyPem } from './keys.js';
import { signNotify, signTokenRequest } from './snap-signature.js';
import { NOTIFY_PATH, TOKEN_PATH } from './constants.js';

/**
 * Klien ke backend merchant (be-api-express): ambil access token B2B (RSA) lalu kirim notifikasi
 * pembayaran (HMAC-SHA512). Mengikuti authenticateNotify backend (webhook.service.js:112-132).
 */

const nowIso = () => new Date().toISOString();

let cached = null; // { token, expEpochMs }

const fetchToken = async () => {
  const timestamp = nowIso();
  const signature = signTokenRequest({ clientKey: config.snapClientId, timestamp, privateKey: privateKeyPem });
  const res = await fetch(`${config.merchantBaseUrl}${TOKEN_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': '1',
      'X-CLIENT-KEY': config.snapClientId,
      'X-TIMESTAMP': timestamp,
      'X-SIGNATURE': signature,
    },
    body: JSON.stringify({ grantType: 'client_credentials' }),
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.accessToken) {
    throw new Error(`access-token gagal (${res.status} ${payload?.responseCode ?? ''} ${payload?.responseMessage ?? ''})`);
  }
  const ttlSec = Number(payload.expiresIn) || 900;
  cached = { token: payload.accessToken, expEpochMs: Date.now() + (ttlSec - 30) * 1000 };
  return cached.token;
};

const getToken = async () => (cached && cached.expEpochMs > Date.now() ? cached.token : fetchToken());

/**
 * Kirim satu notifikasi pembayaran. Body WAJIB diserialisasi dengan JSON.stringify yang sama dengan
 * yang ditandatangani (signNotify memakai minifyBody = JSON.stringify) → byte identik.
 */
export const sendNotify = async (body) => {
  const token = await getToken();
  const timestamp = nowIso();
  const externalId = randomUUID().replaceAll('-', '');
  const signature = signNotify({ secret: config.webhookSecret, method: 'POST', path: NOTIFY_PATH, accessToken: token, body, timestamp });
  const res = await fetch(`${config.merchantBaseUrl}${NOTIFY_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': '1',
      Authorization: `Bearer ${token}`,
      'X-TIMESTAMP': timestamp,
      'X-PARTNER-ID': config.snapClientId,
      'X-EXTERNAL-ID': externalId,
      'X-SIGNATURE': signature,
    },
    body: JSON.stringify(body),
  });
  const response = await res.json().catch(() => null);
  return { httpStatus: res.status, externalId, referenceNo: body.originalReferenceNo, response };
};
