import { Router } from 'express';
import { config } from '../config.js';
import { hmacSha512, isTimestampFresh, sha256Hex } from '../snap-signature.js';
import { getPaid } from '../store.js';
import { INQUIRY_PATH, SNAP_STATUS_SUCCESS } from '../constants.js';

const router = Router();

/**
 * POST /snap/v1.0/qr/qr-mpm-query — responder inquiry (backend → simulator), untuk verifikasi
 * late-callback (QR-03). Backend menandatangani `POST:${INQUIRY_PATH}::${sha256hex(minify(body))}:${ts}`
 * (segmen accessToken KOSONG) dengan HMAC-SHA512(QRIS_WEBHOOK_SECRET) — lihat qris-provider.js:40-43.
 * Respons berbentuk SNAP { responseCode, ... } (responseCode harus diawali '200' agar diterima).
 */
router.post('/', (req, res) => {
  const timestamp = req.headers['x-timestamp'];
  if (!timestamp || !isTimestampFresh(timestamp, config.toleranceSec)) {
    return res.status(401).json({ responseCode: '4014701', responseMessage: 'Unauthorized. [X-TIMESTAMP]' });
  }
  // Verifikasi HMAC atas body mentah (byte yang ditandatangani backend), segmen token kosong.
  const stringToSign = `POST:${INQUIRY_PATH}::${sha256Hex(req.rawBody ?? '')}:${timestamp}`;
  const expected = hmacSha512(config.webhookSecret, stringToSign);
  if (req.headers['x-signature'] !== expected) {
    return res.status(401).json({ responseCode: '4014701', responseMessage: 'Unauthorized. [Signature]' });
  }

  const partnerReferenceNo = req.body?.originalPartnerReferenceNo;
  const paid = getPaid(partnerReferenceNo);
  if (!paid) {
    // Belum/ tidak dibayar lewat simulator → anggap belum lunas.
    return res.status(404).json({ responseCode: '4044701', responseMessage: 'Transaction Not Found' });
  }
  return res.json({
    responseCode: '2004700',
    responseMessage: 'Successful',
    originalReferenceNo: paid.referenceNo,
    originalPartnerReferenceNo: partnerReferenceNo,
    latestTransactionStatus: paid.status ?? SNAP_STATUS_SUCCESS,
    transactionStatusDesc: 'Success',
    paidTime: paid.paidTime,
    amount: { value: `${paid.amount}.00`, currency: 'IDR' },
  });
});

export default router;
