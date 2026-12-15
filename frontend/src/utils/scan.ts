import type { Checkout } from '../types/flow';
import { merchantInfo } from './format';
import { crc16ccitt, parseDynamicQris, parseTlv } from './qris';

/** QRIS dinamis: nominal terkunci. QRIS statis: NMID dari QR, nominal diketik pembeli. */
export const readQris = (raw: string): Checkout => {
  const payload = raw.trim();
  const info = merchantInfo(payload);
  if (!payload.startsWith('000201010211')) {
    const q = parseDynamicQris(payload);
    return { type: 'dynamic', id: q.partnerReferenceNo, amount: String(q.amount), locked: true, ...info };
  }
  if (payload.slice(-4).toUpperCase() !== crc16ccitt(payload.slice(0, -4))) throw new Error('CRC QRIS tidak cocok; scan ulang QR yang valid');
  const fields = parseTlv(payload);
  // NMID: subtag 01/02 berawalan "ID" pada template merchant (tag 26-51).
  for (let tag = 51; tag >= 26; tag -= 1) {
    const value = fields.get(String(tag));
    if (!value) continue;
    const sub = parseTlv(value);
    const nmid = [sub.get('02'), sub.get('01')].find(v => /^ID\d+$/.test(v ?? ''));
    if (nmid) return { type: 'static', id: nmid, amount: '', locked: false, ...info };
  }
  throw new Error('NMID tidak ditemukan pada QRIS statis');
};
