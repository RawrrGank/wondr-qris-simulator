import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDynamicQris } from '../public/qris.js';

const dynamicQris =
  '00020101021226370014ID.CO.QRIS.WWW0115ID10200000000015204601253033605405230005802ID5905WONDR6007JAKARTA622401202612081430451234567863045421';

test('QRIS dinamis backend: baca nominal tag 54 dan partnerReferenceNo tag 62/01', () => {
  assert.deepEqual(parseDynamicQris(dynamicQris), {
    partnerReferenceNo: '26120814304512345678',
    amount: 23000,
  });
});

test('QRIS dengan CRC rusak ditolak', () => {
  assert.throws(() => parseDynamicQris(`${dynamicQris.slice(0, -1)}0`), /CRC QRIS tidak cocok/);
});

test('QRIS statis ditolak oleh parser dinamis', () => {
  const staticQris =
    '00020101021126370014ID.CO.QRIS.WWW0115ID10200000000015204601253033605802ID5905WONDR6007JAKARTA6304FB23';
  assert.throws(() => parseDynamicQris(staticQris), /Hanya QRIS dinamis/);
});

test('QRIS dengan TLV terpotong ditolak setelah CRC valid', () => {
  const checksum = (value) => {
    let crc = 0xffff;
    for (let index = 0; index < value.length; index += 1) {
      crc ^= value.charCodeAt(index) << 8;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  };
  const malformedPayload = dynamicQris.slice(0, -4).replace('6224', '6225');
  assert.throws(
    () => parseDynamicQris(`${malformedPayload}${checksum(malformedPayload)}`),
    /Format QRIS EMVCo tidak valid|Struktur data QRIS EMVCo tidak valid/,
  );
});
