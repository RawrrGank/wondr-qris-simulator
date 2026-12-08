import { Router } from 'express';
import { buildNotifications, SCENARIOS } from '../scenarios.js';
import { sendNotify } from '../merchant-client.js';
import { recordPaid } from '../store.js';

const router = Router();

/**
 * POST /simulate/pay — "pelanggan membayar QRIS".
 * Body: { type:'dynamic'|'static', partnerReferenceNo?, nmid?, amount, scenario? }
 *   dynamic → butuh partnerReferenceNo (dari response create QRIS dinamis)
 *   static  → butuh nmid (dari GET /qris/static)
 */
router.post('/pay', async (req, res) => {
  const { type = 'dynamic', partnerReferenceNo, nmid, amount, scenario = 'success' } = req.body ?? {};

  const rupiah = Number(amount);
  if (!Number.isInteger(rupiah) || rupiah < 1) return res.status(400).json({ error: 'amount wajib integer > 0' });
  if (!SCENARIOS.includes(scenario)) return res.status(400).json({ error: `scenario tidak dikenal; pilih: ${SCENARIOS.join(', ')}` });
  if (type === 'dynamic' && !partnerReferenceNo) return res.status(400).json({ error: 'partnerReferenceNo wajib untuk type=dynamic' });
  if (type === 'static' && !nmid) return res.status(400).json({ error: 'nmid wajib untuk type=static' });

  const bodies = buildNotifications({ type, partnerReferenceNo, nmid, amount: rupiah, scenario });
  const results = [];
  try {
    for (const body of bodies) {
      // Catat untuk inquiry late-callback (QR-03) sebelum kirim.
      if (type === 'dynamic' && body.latestTransactionStatus === '00') {
        recordPaid(partnerReferenceNo, {
          amount: rupiah,
          referenceNo: body.originalReferenceNo,
          paidTime: new Date().toISOString(),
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

export default router;
