import { config } from './config.js';

/**
 * Klien ke API merchant be-api-express (bukan jalur SNAP). Memerankan "kasir" pada full-loop CPM:
 * login OWNER → cache JWT → POST /api/v1/qris/cpm. Lihat auth.routes.js:33 & qris.routes.js:40.
 *  - Login  : POST /api/v1/auth/login { identifier, password } → { data: { tokens: { accessToken, expiresIn } } }
 *  - CPM    : POST /api/v1/qris/cpm  { amount, qrContent, outletId? } (Bearer) → 201 { data: <payment> }
 */

const api = (path) => `${config.merchant.apiBaseUrl}/api/v1${path}`;

let cached = null; // { token, expEpochMs }

const login = async () => {
  const { ownerIdentifier, ownerPassword } = config.merchant;
  if (!ownerIdentifier || !ownerPassword) {
    throw new Error('Kredensial merchant belum diisi (MERCHANT_OWNER_IDENTIFIER / MERCHANT_OWNER_PASSWORD)');
  }
  const res = await fetch(api('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
    body: JSON.stringify({ identifier: ownerIdentifier, password: ownerPassword }),
  });
  const payload = await res.json().catch(() => null);
  const token = payload?.data?.tokens?.accessToken;
  if (!res.ok || !token) {
    throw new Error(`login merchant gagal (${res.status} ${payload?.error?.code ?? payload?.message ?? ''})`);
  }
  const ttlSec = Number(payload.data.tokens.expiresIn) || 900;
  cached = { token, expEpochMs: Date.now() + (ttlSec - 30) * 1000 };
  return token;
};

const getToken = async () => (cached && cached.expEpochMs > Date.now() ? cached.token : login());

/** POST /api/v1/qris/cpm. Mengembalikan { httpStatus, data|error } apa adanya dari backend. */
export const postCpm = async ({ amount, qrContent, note, outletId }) => {
  const token = await getToken();
  const body = { amount, qrContent };
  if (note) body.note = note;
  const outlet = outletId || config.merchant.defaultOutletId;
  if (outlet) body.outletId = outlet;

  const res = await fetch(api('/qris/cpm'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': '1',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const payload = await res.json().catch(() => null);
  return { httpStatus: res.status, payload };
};
