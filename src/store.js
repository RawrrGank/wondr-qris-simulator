// Catatan pembayaran in-memory, untuk menjawab inquiry late-callback (QR-03) secara konsisten.
// Kunci = partnerReferenceNo (QRIS dinamis). Tanpa persistensi — hilang saat restart (cukup untuk demo).
const paid = new Map();

export const recordPaid = (partnerReferenceNo, info) => {
  if (partnerReferenceNo) {
    paid.set(partnerReferenceNo, {
      ...info,
      paidTime: info.paidTime ?? new Date().toISOString(),
    });
  }
};

export const getPaid = (partnerReferenceNo) => paid.get(partnerReferenceNo) ?? null;

// ---- CPM (QR-16) ----
// Dua pemetaan in-memory (arsitektur A — skenario kini disematkan di QR, bukan side-channel):
//  - cpmTxn   : partnerReferenceNo → status transaksi, agar qr-cpm-query lanjutan konsisten.
//  - cpmNotif : token pembeli (dari qrContent) → hasil untuk kanal issuer→consumer (app pembeli poll).
const cpmTxn = new Map();
const cpmNotif = new Map();

export const recordCpmTxn = (partnerReferenceNo, info) => {
  if (partnerReferenceNo) cpmTxn.set(partnerReferenceNo, info);
};
export const getCpmTxn = (partnerReferenceNo) => (partnerReferenceNo ? cpmTxn.get(partnerReferenceNo) ?? null : null);

export const recordCpmNotification = (token, info) => {
  if (token) cpmNotif.set(token, info);
};
export const getCpmNotification = (token) => (token ? cpmNotif.get(token) ?? null : null);
