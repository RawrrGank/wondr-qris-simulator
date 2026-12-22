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
// Dua pemetaan in-memory:
//  - cpmScenario: qrContent → skenario, di-set sisi merchant (/simulate/cpm) SEBELUM memicu backend,
//    karena backend meneruskan qrContent apa adanya; acquirer memakainya menentukan hasil.
//  - cpmTxn: partnerReferenceNo → status transaksi, agar qr-cpm-query lanjutan konsisten.
const cpmScenario = new Map();
const cpmTxn = new Map();

export const recordCpmScenario = (qrContent, scenario) => {
  if (qrContent) cpmScenario.set(qrContent, scenario);
};
export const getCpmScenario = (qrContent) => (qrContent ? cpmScenario.get(qrContent) ?? null : null);

export const recordCpmTxn = (partnerReferenceNo, info) => {
  if (partnerReferenceNo) {
    cpmTxn.set(partnerReferenceNo, { ...info, paidTime: info.paidTime ?? new Date().toISOString() });
  }
};
export const getCpmTxn = (partnerReferenceNo) => (partnerReferenceNo ? cpmTxn.get(partnerReferenceNo) ?? null : null);
