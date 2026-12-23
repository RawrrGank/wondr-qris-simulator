import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Button, Icon } from '../atoms';
import { AppHeader } from '../molecules';
import { rupiah } from '../../utils/format';
import { buildCpmPayload, newToken } from '../../utils/cpm';
import { cpmNotification } from '../../services/payment';
import type { CpmNotification, CpmScenario } from '../../types';

/**
 * QRIS CPM (QR-16) — SISI PEMBELI saja (arsitektur A). App pembeli hanya:
 *  1) generate & tampilkan QR CPM (kondisi uji disematkan di QR), lalu
 *  2) menunggu notifikasi issuer→consumer (poll /simulate/cpm/notification) → tampilkan struk.
 * Yang memindai + memanggil backend adalah FE MERCHANT (di luar simulator ini). Lihat docs/CPM-FE-MERCHANT.md.
 */

const body = 'flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4';
const foot = 'flex shrink-0 flex-col gap-2 px-4 pb-6 pt-3';

const SCENARIOS: [CpmScenario, string][] = [
  ['success', 'Sukses'],
  ['pending', 'Pending → settle'],
  ['failed', 'Gagal (saldo kurang)'],
];

export function CpmFlow({ onHome }: { onHome: () => void }) {
  const [nonce, setNonce] = useState(0);
  const [scenario, setScenario] = useState<CpmScenario>('success');
  const token = useMemo(() => newToken(), [nonce]);
  const qrContent = useMemo(() => buildCpmPayload({ token, scenario }), [token, scenario]);
  const [dataUrl, setDataUrl] = useState('');
  const [notif, setNotif] = useState<CpmNotification>({ status: 'NONE' });

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(qrContent, { margin: 1, width: 240, errorCorrectionLevel: 'M' })
      .then((url) => { if (alive) setDataUrl(url); })
      .catch(() => { if (alive) setDataUrl(''); });
    return () => { alive = false; };
  }, [qrContent]);

  // Poll kanal issuer→consumer selama hasil belum final (meniru push notifikasi bank ke HP pembeli).
  useEffect(() => {
    let alive = true;
    setNotif({ status: 'NONE' });
    const tick = async () => {
      const n = await cpmNotification(token);
      if (!alive) return;
      setNotif(n);
      if (n.status === 'SUCCESS' || n.status === 'FAILED') clearInterval(timer);
    };
    const timer = setInterval(tick, 1500);
    void tick();
    return () => { alive = false; clearInterval(timer); };
  }, [token]);

  const reset = () => { setNonce((n) => n + 1); setScenario('success'); };

  const done = notif.status === 'SUCCESS' || notif.status === 'FAILED';

  if (done) {
    const ok = notif.status === 'SUCCESS';
    return <>
      <AppHeader title="Pembayaran QRIS" onBack={onHome} />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-3.5 overflow-y-auto px-4 pb-4 pt-10 text-center">
        <span className={`grid h-20 w-20 shrink-0 place-items-center rounded-3xl ${ok ? 'bg-[#E3F7F6] text-[#0C7A52]' : 'bg-[#FFF2D6] text-[#8A5A00]'}`}><Icon name={ok ? 'check' : 'alert'} size={44} /></span>
        <b>{ok ? 'Pembayaran berhasil' : 'Pembayaran gagal'}</b>
        {ok ? <>
          <div className="text-3xl font-extrabold">{rupiah(notif.amount ?? 0)}</div>
          <span className="break-all text-[13px] text-wondr-mut">{new Date(notif.paidTime ?? Date.now()).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · Ref ID: {notif.referenceNo ?? '-'}</span>
          <div className="w-full rounded-xl border border-wondr-line bg-white px-3.5 py-3 text-left text-[13px]">
            <div className="flex justify-between"><span className="text-wondr-mut">Penerima (NMID)</span><b>{notif.merchantId ?? '-'}</b></div>
            <div className="mt-1 flex justify-between"><span className="text-wondr-mut">Sumber dana</span><b>wondr by BNI</b></div>
            <div className="mt-1 flex justify-between"><span className="text-wondr-mut">Mode</span><b>QRIS CPM</b></div>
          </div>
        </> : <p className="break-words text-sm text-wondr-mut">Transaksi gagal (mis. saldo tidak cukup). Saldo kamu tidak terpotong.</p>}
      </div>
      <div className={foot}><Button onClick={reset}>Buat QR Baru</Button><Button outline onClick={onHome}>Kembali ke Beranda</Button></div>
    </>;
  }

  const waiting = notif.status === 'PENDING'
    ? { text: 'Pembayaran sedang diproses penyedia…', tone: 'text-[#1A56B3]' }
    : { text: 'Menunggu kasir memindai QR kamu…', tone: 'text-wondr-mut' };

  return <>
    <AppHeader title="QRIS Saya (CPM)" onBack={onHome} />
    <div className={`${body} items-center text-center`}>
      <p className="text-sm text-wondr-mut">Tunjukkan QR ini ke kasir untuk dipindai.</p>
      <div className="grid place-items-center rounded-2xl border border-wondr-line bg-white p-4">
        {dataUrl ? <img src={dataUrl} alt="QRIS CPM" className="h-[240px] w-[240px]" /> : <div className="grid h-[240px] w-[240px] place-items-center text-wondr-mut">Memuat QR…</div>}
      </div>
      <div className="flex items-center gap-2 text-[13px] font-semibold"><span className="grid h-6 w-6 place-items-center rounded-md bg-wondr-soft text-[#0F7F7A]"><Icon name="user" size={14} /></span>NA***A RA***A · wondr by BNI</div>
      <div className={`flex items-center gap-2 text-xs font-semibold ${waiting.tone}`}><span className="h-2 w-2 animate-pulse rounded-full bg-current" />{waiting.text}</div>

      <div className="mt-1 w-full border-t border-wondr-line pt-3 text-left">
        <span className="text-xs font-semibold text-wondr-mut">Kondisi pengujian (disematkan ke QR)</span>
        <div className="mt-2 flex flex-col gap-2">{SCENARIOS.map(([key, label]) => <button key={key} type="button" onClick={() => setScenario(key)} className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm font-semibold ${scenario === key ? 'border-wondr-teal bg-wondr-soft' : 'border-wondr-line bg-white'}`}>{label}{scenario === key && <Icon name="check" size={18} />}</button>)}</div>
        <p className="mt-2 break-all text-[10px] text-wondr-mut">token: {token.slice(0, 16)}… · qrContent: {qrContent.slice(0, 40)}…</p>
      </div>
    </div>
    <div className={foot}><Button outline onClick={reset}>Buat QR Baru</Button></div>
  </>;
}
