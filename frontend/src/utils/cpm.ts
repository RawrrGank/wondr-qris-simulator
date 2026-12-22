// Encoder payload QRIS CPM (Consumer-Presented Mode, QR-16) → Base64.
// Mengikuti EMVCo CPM: BER-TLV biner lalu Base64. Isi opaque bagi backend (diteruskan apa adanya ke
// acquirer, yang menentukan hasil dari store) — struktur dibuat realistis agar menyerupai QR e-wallet asli.
// Ref: EMVCo QRCPS. Tag 85 = Payload Format Indicator ("CPV01"); Tag 61 = Application Template.

const te = new TextEncoder();

const hexToBytes = (hex: string): Uint8Array => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

const concat = (parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

const toBase64 = (bytes: Uint8Array): string => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};

/** Satu TLV BER: tag (hex 1–2 byte) + panjang (1 byte, nilai <128) + value. */
const tlv = (tagHex: string, value: Uint8Array): Uint8Array => {
  if (value.length > 127) throw new Error('CPM TLV value terlalu panjang (>127)');
  const tag = hexToBytes(tagHex);
  const out = new Uint8Array(tag.length + 1 + value.length);
  out.set(tag, 0);
  out[tag.length] = value.length;
  out.set(value, tag.length + 1);
  return out;
};

// Contoh AID QRIS (ASPI) — hanya untuk kemiripan struktur.
const QRIS_AID = 'A0000006022020';

const randomToken = (): string => {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
};

export interface CpmOptions {
  cardholder?: string;
  token?: string;
}

/**
 * Bangun payload CPM Base64 (≤512 char, batas qrContent backend). `token` membuat tiap QR unik
 * sehingga skenario dapat dipetakan per-qrContent di sisi simulator.
 */
export function buildCpmPayload({ cardholder = 'WONDR USER', token = randomToken() }: CpmOptions = {}): string {
  const applicationTemplate = concat([
    tlv('4F', hexToBytes(QRIS_AID)),              // Application Definition File (AID) Name
    tlv('50', te.encode('wondr')),                // Application Label
    tlv('5F20', te.encode(cardholder.slice(0, 26))), // Cardholder Name
    tlv('9F19', te.encode(token)),                // token akun sekali pakai (proprietary use)
  ]);
  const payload = concat([
    tlv('85', te.encode('CPV01')),                // Payload Format Indicator
    tlv('61', applicationTemplate),               // Application Template (constructed)
  ]);
  return toBase64(payload);
}
