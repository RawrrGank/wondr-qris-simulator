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
  // Sisi merchant POS (full loop CPM): simulator login ke API merchant backend lalu panggil /qris/cpm.
  merchant: {
    // Default sama host dgn SNAP backend (MERCHANT_BASE_URL) bila MERCHANT_API_BASE_URL kosong.
    apiBaseUrl: (process.env.MERCHANT_API_BASE_URL ?? process.env.MERCHANT_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
    ownerIdentifier: process.env.MERCHANT_OWNER_IDENTIFIER ?? '',
    ownerPassword: process.env.MERCHANT_OWNER_PASSWORD ?? '',
    defaultOutletId: process.env.MERCHANT_DEFAULT_OUTLET_ID ?? '',
  },
};
