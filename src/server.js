import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { config } from './config.js';
import { ephemeral, publicKeyPem } from './keys.js';
import simulate from './routes/simulate.js';
import inquiry from './routes/inquiry.js';
import cpmProvider from './routes/cpm-provider.js';
import { INQUIRY_PATH } from './constants.js';

const here = dirname(fileURLToPath(import.meta.url));

export const createApp = () => {
  const app = express();
  // Simpan body mentah agar verifikasi HMAC inquiry pakai byte yang ditandatangani backend.
  app.use(express.json({ limit: '64kb', verify: (req, _res, buf) => { req.rawBody = buf.toString('utf8'); } }));
  app.get('/vendor/html5-qrcode.min.js', (_req, res) =>
    res.sendFile(join(here, '..', 'node_modules', 'html5-qrcode', 'html5-qrcode.min.js')),
  );
  app.use(express.static(join(here, '..', 'public')));
  app.use('/simulate', simulate);
  app.use(INQUIRY_PATH, inquiry);
  // Acquirer CPM (QR-16): dua sub-route di bawah /snap/v1.0/qr (qr-cpm-payment, qr-cpm-query).
  app.use('/snap/v1.0/qr', cpmProvider);
  app.get('/healthz', (_req, res) => res.json({ ok: true, merchant: config.merchantBaseUrl, publicKey: publicKeyPem }));
  return app;
};

const app = createApp();
app.listen(config.port, () => {
  console.log(`[sim] QRIS simulator → http://localhost:${config.port}  (merchant: ${config.merchantBaseUrl})`);
  if (ephemeral) {
    console.log('[sim] SNAP_PRIVATE_KEY kosong → keypair SEMENTARA dipakai (berubah tiap restart).');
    console.log('[sim] Tempel public key ini ke backend sebagai SNAP_PROVIDER_PUBLIC_KEY:\n');
    console.log(publicKeyPem);
  }
});
