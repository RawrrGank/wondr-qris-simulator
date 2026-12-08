import { generateKeyPairSync, createPublicKey } from 'node:crypto';
import { config } from './config.js';

/**
 * Private key RSA simulator (penyedia). Pasangan public-nya dipasang di backend sebagai SNAP_PROVIDER_PUBLIC_KEY.
 * Dev: bila SNAP_PRIVATE_KEY kosong → buat keypair sementara (ephemeral) agar simulator langsung jalan.
 * Peringatan: keypair ephemeral berubah tiap restart → public key di backend harus diperbarui tiap restart.
 */
let privateKeyPem = config.privateKey;
let publicKeyPem;
let ephemeral = false;

if (!privateKeyPem) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  ephemeral = true;
} else {
  publicKeyPem = createPublicKey(privateKeyPem).export({ type: 'spki', format: 'pem' });
}

export { privateKeyPem, publicKeyPem, ephemeral };

// `npm run keygen` → cetak public key untuk ditempel ke backend.
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('keys.js')) {
  console.log(publicKeyPem);
}
