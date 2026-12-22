import { Router } from 'express';
import { buildNotifications, SCENARIOS } from '../scenarios.js';
import { sendNotify } from '../merchant-client.js';
import { postCpm } from '../merchant-api-client.js';
import { recordPaid, recordCpmScenario } from '../store.js';

const router = Router();

// Skenario CPM yang didukung acquirer (cpm-provider.js:statusForScenario).
const CPM_SCENARIOS = ['success', 'pending', 'failed'];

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
 * POST /simulate/cpm — full loop CPM (QR-16): simulator memerankan KASIR yang memindai QR pelanggan.
 * Body: { qrContent, amount, scenario?, note?, outletId? }.
 * Alur: catat skenario→qrContent (agar acquirer tahu hasil) lalu panggil POST /api/v1/qris/cpm di backend;
 * backend akan memanggil balik acquirer (cpm-provider.js) secara sinkron. Kembalikan respons backend apa adanya.
 */
router.post('/cpm', async (req, res) => {
  const { qrContent, amount, scenario = 'success', note, outletId } = req.body ?? {};

  const rupiah = Number(amount);
  if (typeof qrContent !== 'string' || qrContent.trim().length < 1 || qrContent.length > 512) {
    return res.status(400).json({ error: 'qrContent wajib string 1–512 karakter' });
  }
  if (!Number.isInteger(rupiah) || rupiah < 1) return res.status(400).json({ error: 'amount wajib integer > 0' });
  if (!CPM_SCENARIOS.includes(scenario)) {
    return res.status(400).json({ error: `scenario tidak dikenal; pilih: ${CPM_SCENARIOS.join(', ')}` });
  }

  // Set skenario SEBELUM memicu backend (backend meneruskan qrContent apa adanya ke acquirer).
  recordCpmScenario(qrContent, scenario);

  let result;
  try {
    result = await postCpm({ amount: rupiah, qrContent, note, outletId });
  } catch (err) {
    return res.status(502).json({ error: `gagal menghubungi backend: ${err.message}` });
  }
  return res.status(result.httpStatus).json({ scenario, backend: result.payload });
});

export default router;
