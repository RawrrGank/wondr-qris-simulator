// Codec EMVCo CPM (BER-TLV) untuk acquirer simulator yang MEMERANKAN issuer/switching.
// Berbeda dengan backend merchant (yang WAJIB memperlakukan qrContent opaque), issuer-lah yang
// berhak membuka & memvalidasi kredensial — jadi di sini kita decode strukturnya. Format sinkron
// dengan generator frontend (frontend/src/utils/cpm.ts): 85="CPV01" + 61{4F,50,5F20,9F19}.

const b64ToBytes = (b64) => Uint8Array.from(Buffer.from(String(b64), 'base64'));
const bytesToB64 = (bytes) => Buffer.from(bytes).toString('base64');

const readTag = (bytes, i) => {
  let j = i;
  const first = bytes[j++];
  let tag = first.toString(16).padStart(2, '0');
  if ((first & 0x1f) === 0x1f) {
    let b;
    do { b = bytes[j++]; tag += b.toString(16).padStart(2, '0'); } while (b !== undefined && b & 0x80);
  }
  return { tag: tag.toUpperCase(), next: j };
};

const readLen = (bytes, i) => {
  let j = i;
  const first = bytes[j++];
  if (first < 0x80) return { len: first, next: j };
  let len = 0;
  for (let k = 0; k < (first & 0x7f); k++) len = (len << 8) | bytes[j++];
  return { len, next: j };
};

/** Jalan satu level TLV; berhenti bila panjang melampaui batas (payload rusak). */
const walk = (bytes, start = 0, end = bytes.length) => {
  const out = [];
  let i = start;
  while (i < end) {
    const t = readTag(bytes, i);
    if (t.next > end) break;
    const l = readLen(bytes, t.next);
    const valueEnd = l.next + l.len;
    if (!Number.isFinite(l.len) || l.len < 0 || valueEnd > end) break;
    out.push({ tag: t.tag, value: bytes.slice(l.next, valueEnd) });
    i = valueEnd;
  }
  return out;
};

const dec = new TextDecoder();

/**
 * Decode & validasi payload CPM. Mengembalikan null bila bukan CPM valid
 * (issuer sungguhan menolak kredensial malformed).
 * @returns {null | { valid: true, formatIndicator: 'CPV01', label: string|null, cardholder: string|null, token: string|null }}
 */
export const decodeCpm = (qrContent) => {
  try {
    const bytes = b64ToBytes(qrContent);
    if (!bytes.length) return null;
    const top = walk(bytes);
    const pfi = top.find((t) => t.tag === '85');
    const appTemplate = top.find((t) => t.tag === '61');
    if (!pfi || !appTemplate) return null;
    if (dec.decode(pfi.value) !== 'CPV01') return null;
    const sub = walk(appTemplate.value);
    const get = (tag) => sub.find((s) => s.tag === tag)?.value;
    return {
      valid: true,
      formatIndicator: 'CPV01',
      label: get('50') ? dec.decode(get('50')) : null,
      cardholder: get('5F20') ? dec.decode(get('5F20')) : null,
      token: get('9F19') ? dec.decode(get('9F19')) : null,
      // DF01 (proprietary): kondisi uji yang disematkan pembeli; issuer sim memutuskan hasil darinya.
      scenario: get('DF01') ? dec.decode(get('DF01')) : null,
    };
  } catch {
    return null;
  }
};

// --- Encoder (dipakai uji; mirror frontend/src/utils/cpm.ts) ---

const te = new TextEncoder();
const hexToBytes = (hex) => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};
const concat = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const tlv = (tagHex, value) => concat([hexToBytes(tagHex), Uint8Array.of(value.length), value]);

export const encodeCpm = ({ cardholder = 'WONDR USER', token = 'TESTTOKEN', scenario } = {}) => {
  const children = [
    tlv('4F', hexToBytes('A0000006022020')),
    tlv('50', te.encode('wondr')),
    tlv('5F20', te.encode(cardholder.slice(0, 26))),
    tlv('9F19', te.encode(token)),
  ];
  if (scenario) children.push(tlv('DF01', te.encode(scenario)));
  return bytesToB64(concat([tlv('85', te.encode('CPV01')), tlv('61', concat(children))]));
};
