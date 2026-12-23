import { Router } from 'express';
import { buildNotifications, SCENARIOS } from '../scenarios.js';
import { sendNotify } from '../merchant-client.js';
import { recordPaid, getCpmNotification } from '../store.js';

const router = Router();

const parsePaidTime = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.toISOString() !== value ? null : value;
};

/**
 * POST /simulate/pay — "pelanggan membayar QRIS".
 * Body: { type:'dynamic'|'static', partnerReferenceNo?, nmid?, amount, scenario?, paidTime? }
 *   dynamic → butuh partnerReferenceNo (dari response create QRIS dinamis)
 *   static  → butuh nmid (dari GET /qris/static)
 *   paidTime → waktu bayar untuk inquiry QR-03; default ke waktu saat ini.
 */
router.post('/pay', async (req, res) => {
  const { type = 'dynamic', partnerReferenceNo, nmid, amount, scenario = 'success', paidTime } = req.body ?? {};

  const rupiah = Number(amount);
  if (!Number.isInteger(rupiah) || rupiah < 1) return res.status(400).json({ error: 'amount wajib integer > 0' });
  if (!SCENARIOS.includes(scenario)) return res.status(400).json({ error: `scenario tidak dikenal; pilih: ${SCENARIOS.join(', ')}` });
  if (type === 'dynamic' && !partnerReferenceNo) return res.status(400).json({ error: 'partnerReferenceNo wajib untuk type=dynamic' });
  if (type === 'static' && !nmid) return res.status(400).json({ error: 'nmid wajib untuk type=static' });
  const paidTimeIso = paidTime === undefined ? undefined : parsePaidTime(paidTime);
  if (paidTime !== undefined && !paidTimeIso) {
    return res.status(400).json({ error: 'paidTime harus berupa timestamp ISO 8601 UTC yang valid' });
  }

  const bodies = buildNotifications({ type, partnerReferenceNo, nmid, amount: rupiah, scenario });
  const results = [];
  try {
    for (const body of bodies) {
      // Catat untuk inquiry late-callback (QR-03) sebelum kirim.
      if (type === 'dynamic' && body.latestTransactionStatus === '00') {
        recordPaid(partnerReferenceNo, {
          amount: rupiah,
          referenceNo: body.originalReferenceNo,
          paidTime: paidTimeIso,
          status: '00',
        });
      }
      results.push(await sendNotify(body));
    }
  } catch (err) {
    return res.status(502).json({ error: `gagal menghubungi backend: ${err.message}`, results });
  }
  return res.json({ scenario, type, sent: results.length, results });
});

/**
 * GET /simulate/cpm/notification?token=... — kanal issuer→consumer (QR-16).
 * App pembeli (FE consumer) mem-poll hasil transaksi untuk token QR CPM yang ia tampilkan.
 * Issuer (acquirer simulator) mengisi hasil saat backend memanggil qr-cpm-payment/query.
 * Ini meniru push notifikasi bank ke HP pembeli — TIDAK lewat rel merchant/SNAP.
 */
router.get('/cpm/notification', (req, res) => {
  const token = typeof req.query?.token === 'string' ? req.query.token : '';
  if (!token) return res.status(400).json({ error: 'token wajib' });
  return res.json(getCpmNotification(token) ?? { status: 'NONE' });
});

export default router;
