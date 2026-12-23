import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { hmacSha512, isTimestampFresh, sha256Hex } from '../snap-signature.js';
import { decodeCpm } from '../cpm-codec.js';
import { recordCpmTxn, getCpmTxn, recordCpmNotification } from '../store.js';
import {
  CPM_PAYMENT_PATH,
  CPM_QUERY_PATH,
  SNAP_STATUS_SUCCESS,
  SNAP_STATUS_PENDING,
  SNAP_STATUS_FAILED,
} from '../constants.js';

/**
 * Acquirer CPM (QR-16): backend memanggil dua endpoint SINKRON (be-api-express/src/lib/qris-provider.js:99-117).
 *  - qr-cpm-payment: terima qrContent pelanggan hasil scan kasir → putuskan 00/03/06.
 *  - qr-cpm-query  : backend poll transaksi 03 untuk penyelesaian akhir.
 * Tanda tangan identik inquiry: HMAC-SHA512(webhookSecret, `POST:${path}::${sha256hex(rawBody)}:${ts}`),
 * segmen accessToken KOSONG. Respons SNAP { responseCode:'200...', latestTransactionStatus, ... }.
 *
 * Arsitektur A: simulator ini provider/issuer MURNI. qrContent opaque bagi backend; acquirer meng-decode-nya
 * (peran issuer) untuk mengambil token pembeli + skenario uji yang DISEMATKAN di QR (tag DF01). Hasil juga
 * dicatat per-token sebagai notifikasi issuer→consumer (app pembeli poll /simulate/cpm/notification).
 */

const router = Router();

const providerRef = () => `SIMCPM${randomUUID().replaceAll('-', '').slice(0, 17).toUpperCase()}`;
const rrn = () => randomUUID().replaceAll('-', '').slice(0, 12);
const nowIso = () => new Date().toISOString();

/** Verifikasi X-TIMESTAMP + HMAC atas body mentah (byte yang ditandatangani backend). */
const verifySnap = (req, path) => {
  const timestamp = req.headers['x-timestamp'];
  if (!timestamp || !isTimestampFresh(timestamp, config.toleranceSec)) return false;
  const stringToSign = `POST:${path}::${sha256Hex(req.rawBody ?? '')}:${timestamp}`;
  return req.headers['x-signature'] === hmacSha512(config.webhookSecret, stringToSign);
};

const unauthorized = (res, detail) =>
  res.status(401).json({ responseCode: '4016000', responseMessage: `Unauthorized. [${detail}]` });

/** Skenario CPM → latestTransactionStatus. Default 'success'. */
const statusForScenario = (scenario) => {
  switch (scenario) {
    case 'pending':
      return SNAP_STATUS_PENDING;
    case 'failed':
      return SNAP_STATUS_FAILED;
    case 'success':
    default:
      return SNAP_STATUS_SUCCESS;
  }
};

const successInfo = () => ({ issuerName: 'wondr by BNI', issuerRrn: rrn() });

/** SNAP latestTransactionStatus → status yang ditampilkan ke pembeli. */
const toAppStatus = (snap) =>
  snap === SNAP_STATUS_SUCCESS ? 'SUCCESS' : snap === SNAP_STATUS_PENDING ? 'PENDING' : 'FAILED';

const parseRupiah = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
};

/** Catat notifikasi issuer→consumer untuk token pembeli (app pembeli poll endpoint consumer). */
const notifyConsumer = (token, snapStatus, { rupiah, merchantId, referenceNo, paidTime }) => {
  if (!token) return;
  recordCpmNotification(token, {
    status: toAppStatus(snapStatus),
    amount: rupiah,
    merchantId: merchantId ?? null,
    referenceNo,
    paidTime: paidTime ?? null,
  });
};

// POST /snap/v1.0/qr/qr-cpm-payment — kirim QR pelanggan, hasil sinkron.
router.post('/qr-cpm-payment', (req, res) => {
  if (!verifySnap(req, CPM_PAYMENT_PATH)) return unauthorized(res, 'Signature');

  const { partnerReferenceNo, qrContent, amount, merchantId } = req.body ?? {};
  const referenceNo = providerRef();
  const value = amount?.value ?? null;
  const rupiah = parseRupiah(value);

  // Issuer memvalidasi kredensial: payload wajib CPM EMVCo valid (tag 85 CPV01 + 61). Bila tidak → decline 06.
  const decoded = decodeCpm(qrContent);
  if (!decoded) {
    recordCpmTxn(partnerReferenceNo, { status: SNAP_STATUS_FAILED, referenceNo, amountValue: value });
    return res.json({
      responseCode: '2006000',
      responseMessage: 'Invalid QR Content',
      referenceNo,
      partnerReferenceNo,
      latestTransactionStatus: SNAP_STATUS_FAILED,
      transactionStatusDesc: 'Invalid QR',
      amount: amount ?? undefined,
    });
  }

  const { token, scenario: embedded } = decoded;
  const status = statusForScenario(embedded ?? 'success');

  if (status === SNAP_STATUS_SUCCESS) {
    const paidTime = nowIso();
    const info = successInfo();
    recordCpmTxn(partnerReferenceNo, { status, referenceNo, paidTime, amountValue: value, token, merchantId, ...info });
    notifyConsumer(token, status, { rupiah, merchantId, referenceNo, paidTime });
    return res.json({
      responseCode: '2006000',
      responseMessage: 'Successful',
      referenceNo,
      partnerReferenceNo,
      latestTransactionStatus: status,
      transactionStatusDesc: 'Success',
      paidTime,
      amount: amount ?? undefined,
      additionalInfo: info,
    });
  }

  if (status === SNAP_STATUS_PENDING) {
    // Simpan outcome final = sukses agar qr-cpm-query lanjutan menuntaskan (03 → 00).
    recordCpmTxn(partnerReferenceNo, { status, referenceNo, amountValue: value, token, merchantId, settleTo: SNAP_STATUS_SUCCESS });
    notifyConsumer(token, status, { rupiah, merchantId, referenceNo });
    return res.json({
      responseCode: '2006000',
      responseMessage: 'Request In Progress',
      referenceNo,
      partnerReferenceNo,
      latestTransactionStatus: status,
      transactionStatusDesc: 'Pending',
      amount: amount ?? undefined,
    });
  }

  // 06 — gagal (mis. saldo kurang). Backend → FAILED.
  recordCpmTxn(partnerReferenceNo, { status: SNAP_STATUS_FAILED, referenceNo, amountValue: value, token, merchantId });
  notifyConsumer(token, SNAP_STATUS_FAILED, { rupiah, merchantId, referenceNo });
  return res.json({
    responseCode: '2006000',
    responseMessage: 'Transaction Failed',
    referenceNo,
    partnerReferenceNo,
    latestTransactionStatus: SNAP_STATUS_FAILED,
    transactionStatusDesc: 'Failed',
    amount: amount ?? undefined,
  });
});

// POST /snap/v1.0/qr/qr-cpm-query — backend poll transaksi pending (03).
router.post('/qr-cpm-query', (req, res) => {
  if (!verifySnap(req, CPM_QUERY_PATH)) return unauthorized(res, 'Signature');

  const partnerReferenceNo = req.body?.originalPartnerReferenceNo;
  const txn = getCpmTxn(partnerReferenceNo);
  if (!txn) return res.status(404).json({ responseCode: '4046000', responseMessage: 'Transaction Not Found' });

  // 03 pending → tuntaskan ke settleTo (sukses) agar alur pending-lalu-settle terdemonstrasi.
  const status = txn.status === SNAP_STATUS_PENDING ? txn.settleTo ?? SNAP_STATUS_SUCCESS : txn.status;
  const paidTime = status === SNAP_STATUS_SUCCESS ? txn.paidTime ?? nowIso() : null;
  const info = status === SNAP_STATUS_SUCCESS ? txn.issuerName ? { issuerName: txn.issuerName, issuerRrn: txn.issuerRrn } : successInfo() : undefined;
  recordCpmTxn(partnerReferenceNo, { ...txn, status, paidTime });
  // Teruskan penyelesaian ke kanal consumer (pembeli yang menunggu hasil pending).
  notifyConsumer(txn.token, status, { rupiah: parseRupiah(txn.amountValue), merchantId: txn.merchantId, referenceNo: txn.referenceNo, paidTime });

  return res.json({
    responseCode: '2006000',
    responseMessage: 'Successful',
    referenceNo: txn.referenceNo,
    originalReferenceNo: txn.referenceNo,
    originalPartnerReferenceNo: partnerReferenceNo,
    latestTransactionStatus: status,
    transactionStatusDesc: status === SNAP_STATUS_SUCCESS ? 'Success' : status === SNAP_STATUS_PENDING ? 'Pending' : 'Failed',
    paidTime: paidTime ?? undefined,
    amount: txn.amountValue ? { value: txn.amountValue, currency: 'IDR' } : undefined,
    additionalInfo: info,
  });
});

export default router;
