const parseTlv = (payload) => {
  const fields = new Map();
  for (let offset = 0; offset < payload.length;) {
    const header = payload.slice(offset, offset + 4);
    if (!/^\d{4}$/.test(header)) throw new Error('Format QRIS EMVCo tidak valid');

    const tag = header.slice(0, 2);
    const length = Number(header.slice(2));
    const valueStart = offset + 4;
    const valueEnd = valueStart + length;
    if (valueEnd > payload.length || fields.has(tag)) {
      throw new Error('Struktur data QRIS EMVCo tidak valid');
    }

    fields.set(tag, payload.slice(valueStart, valueEnd));
    offset = valueEnd;
  }
  return fields;
};

const crc16ccitt = (value) => {
  let crc = 0xffff;
  for (let index = 0; index < value.length; index += 1) {
    crc ^= value.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
};

export const parseDynamicQris = (rawPayload) => {
  if (typeof rawPayload !== 'string') throw new Error('Data QR harus berupa teks');
  const payload = rawPayload.trim();
  if (payload.length < 8 || payload.slice(-8, -4) !== '6304') {
    throw new Error('QRIS tidak memiliki CRC yang valid');
  }

  const expectedCrc = crc16ccitt(payload.slice(0, -4));
  if (payload.slice(-4).toUpperCase() !== expectedCrc) {
    throw new Error('CRC QRIS tidak cocok; scan ulang QR yang valid');
  }

  const fields = parseTlv(payload);
  if (fields.get('01') !== '12') {
    throw new Error('Hanya QRIS dinamis yang dapat diproses');
  }
  if (fields.get('53') !== '360') {
    throw new Error('QRIS bukan dalam mata uang Rupiah');
  }

  const amountText = fields.get('54');
  if (!amountText || !/^\d+$/.test(amountText)) {
    throw new Error('QRIS dinamis tidak memiliki nominal Rupiah bulat');
  }
  const amount = Number(amountText);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new Error('Nominal QRIS tidak valid');
  }

  const accountInfo = fields.get('62');
  if (!accountInfo) throw new Error('QRIS tidak memiliki nomor tagihan');
  const additionalData = parseTlv(accountInfo);
  const partnerReferenceNo = additionalData.get('01');
  if (!partnerReferenceNo || partnerReferenceNo.length > 25) {
    throw new Error('Nomor tagihan QRIS tidak valid');
  }

  return { partnerReferenceNo, amount };
};

export const parseStaticQris = (rawPayload) => {
  if (typeof rawPayload !== 'string') throw new Error('Data QR harus berupa teks');
  const payload = rawPayload.trim();
  if (payload.length < 8 || payload.slice(-8, -4) !== '6304') {
    throw new Error('QRIS tidak memiliki CRC yang valid');
  }

  const expectedCrc = crc16ccitt(payload.slice(0, -4));
  if (payload.slice(-4).toUpperCase() !== expectedCrc) {
    throw new Error('CRC QRIS tidak cocok; scan ulang QR yang valid');
  }

  const fields = parseTlv(payload);
  if (fields.get('01') === '12') {
    throw new Error('Ini QRIS dinamis, bukan statis. Gunakan tipe Dinamis.');
  }
  if (fields.get('53') !== '360') {
    throw new Error('QRIS bukan dalam mata uang Rupiah');
  }

  // NMID ada di tag 26 sub-tag 01 (QRIS BI standard)
  const merchantInfo = fields.get('26');
  if (!merchantInfo) throw new Error('QRIS tidak memiliki informasi merchant');
  const nmid = parseTlv(merchantInfo).get('01');
  if (!nmid) throw new Error('NMID tidak ditemukan dalam QRIS');

  return { nmid };
};
