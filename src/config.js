const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

export const config = {
  port: num(process.env.PORT, 4100),
  // SNAP backend di-mount di /snap (di luar API prefix) → cukup base URL.
  merchantBaseUrl: (process.env.MERCHANT_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  snapClientId: process.env.SNAP_CLIENT_ID ?? 'WONDR-SIM',
  webhookSecret: process.env.QRIS_WEBHOOK_SECRET ?? 'change-me-dev-secret',
  // PEM; dukung penulisan satu baris dengan \n (seperti env.js backend).
  privateKey: (process.env.SNAP_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
  toleranceSec: num(process.env.SNAP_TIMESTAMP_TOLERANCE_SEC, 300),
};
