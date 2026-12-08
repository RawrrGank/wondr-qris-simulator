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
