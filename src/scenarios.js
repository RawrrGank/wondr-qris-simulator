import { randomUUID } from 'node:crypto';

/**
 * Builder body notifikasi SNAP (qr-mpm-payment-notify). Bentuk mengikuti parseNotification backend
 * (webhook.service.js:72-109) & fixture uji (tests/integration/payments.test.js:115-130).
 * Setiap skenario memetakan ke satu cabang di webhook.service.js (lihat PRD §Matriks skenario).
 */

const providerRef = () => `SIM${randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`;
const rrn = () => randomUUID().replaceAll('-', '').slice(0, 12);
const amountStr = (rupiah) => `${rupiah}.00`; // SNAP: "10000.00", currency IDR (parseSnapAmount)

const baseBody = ({ amount, status = '00', referenceNo = providerRef(), partnerReferenceNo = '', nmid }) => ({
  originalReferenceNo: referenceNo,
  originalPartnerReferenceNo: partnerReferenceNo, // '' untuk QRIS statis
  latestTransactionStatus: status,
  transactionStatusDesc: status === '00' ? 'Success' : 'Failed',
  amount: { value: amountStr(amount), currency: 'IDR' },
  additionalInfo: { issuerName: 'Bank Simulator', issuerRrn: rrn(), ...(nmid ? { nmid } : {}) },
});

export const SCENARIOS = ['success', 'mismatch', 'failed', 'double', 'late'];

/**
 * @param {{type:'dynamic'|'static', partnerReferenceNo?:string, nmid?:string, amount:number, scenario?:string}} input
 * @returns {object[]} satu atau lebih body notify (double → dua panggilan).
 */
export const buildNotifications = ({ type, partnerReferenceNo, nmid, amount, scenario = 'success' }) => {
  const make = (overrides = {}) =>
    type === 'static'
      ? baseBody({ amount, nmid, partnerReferenceNo: '', ...overrides })
      : baseBody({ amount, partnerReferenceNo, ...overrides });

  switch (scenario) {
    // QR-13: nominal callback beda dengan tagihan → NEEDS_REVIEW.
    case 'mismatch':
      return [make({ amount: amount + 1000 })];
    // QR-15 / BC-40: status selain 00 hanya dicatat.
    case 'failed':
      return [make({ status: '01' })];
    // BC-16: pembayaran kedua (referenceNo berbeda) untuk QR sekali pakai → DOUBLE_PAYMENT.
    case 'double':
      return [make(), make()];
    // QR-03: "late" = body sukses biasa; status LATE bergantung timing (QR sudah lewat validityPeriod) + inquiry.
    case 'late':
    case 'success':
    default:
      return [make()];
  }
};
