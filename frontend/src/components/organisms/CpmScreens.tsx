import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Button, Icon } from '../atoms';
import { AppHeader } from '../molecules';
import { rupiah } from '../../utils/format';
import { buildCpmPayload } from '../../utils/cpm';
import { cpmPay } from '../../services/payment';
import type { CpmResult, CpmScenario } from '../../types';

/**
 * Alur QRIS CPM (QR-16) full-loop dalam satu layar, mandiri (internal state machine):
 *  1) qr     — pelanggan menampilkan QR CPM yang digenerate (consumer presented).
 *  2) pos    — "kasir" memasukkan nominal + skenario lalu memindai (memicu POST /simulate/cpm).
 *  3) result — hasil dari backend (SUCCESS / PENDING / FAILED).
 */

type Step = 'qr' | 'pos' | 'result';
const body = 'flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4';
const foot = 'flex shrink-0 flex-col gap-2 px-4 pb-6 pt-3';

const SCENARIOS: [CpmScenario, string][] = [
  ['success', 'Sukses'],
  ['pending', 'Pending → settle'],
  ['failed', 'Gagal (saldo kurang)'],
];

export function CpmFlow({ onHome }: { onHome: () => void }) {
  const [step, setStep] = useState<Step>('qr');
  const [nonce, setNonce] = useState(0);
  const qrContent = useMemo(() => buildCpmPayload(), [nonce]);
  const [dataUrl, setDataUrl] = useState('');
  const [amount, setAmount] = useState('');
  const [scenario, setScenario] = useState<CpmScenario>('success');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CpmResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(qrContent, { margin: 1, width: 240, errorCorrectionLevel: 'M' })
      .then((url) => { if (alive) setDataUrl(url); })
      .catch(() => { if (alive) setDataUrl(''); });
    return () => { alive = false; };
  }, [qrContent]);

  const reset = () => { setNonce((n) => n + 1); setAmount(''); setScenario('success'); setResult(null); setError(''); setStep('qr'); };

  const pay = async () => {
    const rupiahVal = Number(amount);
    if (!Number.isInteger(rupiahVal) || rupiahVal < 1) return;
    setBusy(true); setError(''); setResult(null);
    try {
      const res = await cpmPay({ qrContent, amount: rupiahVal, scenario });
      setResult(res);
      console.info('[cpm]', res);
    } catch (e) {
      const err = e as { result?: CpmResult; message?: string };
      setResult(err.result ?? null);
      setError(err.message ?? 'Gagal memproses CPM.');
    }
    setBusy(false); setStep('result');
  };

  if (step === 'qr') {
    return <>
      <AppHeader title="QRIS Saya (CPM)" onBack={onHome} />
      <div className={`${body} items-center text-center`}>
        <p className="text-sm text-wondr-mut">Tunjukkan QR ini ke kasir untuk dipindai.</p>
        <div className="grid place-items-center rounded-2xl border border-wondr-line bg-white p-4">
          {dataUrl ? <img src={dataUrl} alt="QRIS CPM" className="h-[240px] w-[240px]" /> : <div className="grid h-[240px] w-[240px] place-items-center text-wondr-mut">Memuat QR…</div>}
        </div>
        <div className="flex items-center gap-2 text-[13px] font-semibold"><span className="grid h-6 w-6 place-items-center rounded-md bg-wondr-soft text-[#0F7F7A]"><Icon name="user" size={14} /></span>NA***A RA***A · wondr by BNI</div>
        <p className="break-all text-[10px] text-wondr-mut">qrContent: {qrContent.slice(0, 48)}…</p>
      </div>
      <div className={foot}><Button onClick={() => setStep('pos')}>Simulasi kasir memindai →</Button></div>
    </>;
  }

  if (step === 'pos') {
    const amt = Number(amount);
    const tooBig = amt > 1e7;
    return <>
      <AppHeader title="Kasir · QRIS CPM" onBack={() => setStep('qr')} />
      <div className={body}>
        <p className="text-sm text-wondr-mut">Kasir memindai QR pelanggan lalu memasukkan nominal tagihan.</p>
        <label className="text-xs font-semibold text-wondr-mut">Nominal
          <span className={`mt-2 flex items-baseline gap-1.5 border-b-2 bg-wondr-soft px-3 py-2.5 text-[26px] font-extrabold text-wondr-ink ${tooBig ? 'border-[#C6574A]' : 'border-wondr-line'}`}>Rp<input inputMode="numeric" autoFocus value={amount ? amt.toLocaleString('id-ID') : ''} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 8))} className="w-full min-w-0 border-0 bg-transparent font-extrabold outline-none" /></span>
        </label>
        <p className={`-mt-1.5 text-xs ${tooBig ? 'text-[#C6574A]' : 'text-wondr-mut'}`}>{tooBig ? 'Maksimal Rp10.000.000 per transaksi QRIS.' : 'Masukkan nominal tagihan.'}</p>
        <span className="text-xs font-semibold text-wondr-mut">Skenario penyedia</span>
        <div className="-mt-1.5 flex flex-col gap-2">{SCENARIOS.map(([key, label]) => <button key={key} type="button" onClick={() => setScenario(key)} className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm font-semibold ${scenario === key ? 'border-wondr-teal bg-wondr-soft' : 'border-wondr-line bg-white'}`}>{label}{scenario === key && <Icon name="check" size={18} />}</button>)}</div>
        <p className="break-all text-[10px] text-wondr-mut">qrContent: {qrContent.slice(0, 48)}…</p>
      </div>
      <div className={foot}><Button disabled={!amt || tooBig || busy} onClick={() => void pay()}>{busy ? 'Memproses…' : 'Proses Pembayaran'}</Button></div>
    </>;
  }

  // step === 'result'
  const data = result?.backend?.data;
  const status = data?.status ?? '';
  const ok = status === 'SUCCESS';
  const pending = status === 'PENDING';
  const headline = ok ? 'Pembayaran berhasil' : pending ? 'Pembayaran diproses' : 'Pembayaran gagal';
  const note = error || (pending
    ? 'Transaksi menunggu konfirmasi penyedia. Status akhir diselesaikan backend.'
    : status === 'FAILED'
      ? 'Transaksi gagal (mis. saldo pelanggan tidak cukup). Saldo tidak terpotong.'
      : 'Transaksi tidak dapat diproses.');
  return <>
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3.5 overflow-y-auto px-4 pb-4 pt-10 text-center">
      <span className={`grid h-20 w-20 shrink-0 place-items-center rounded-3xl ${ok ? 'bg-[#E3F7F6] text-[#0C7A52]' : pending ? 'bg-[#E8F0FE] text-[#1A56B3]' : 'bg-[#FFF2D6] text-[#8A5A00]'}`}><Icon name={ok ? 'check' : 'alert'} size={44} /></span>
      <b>{headline}</b>
      {(ok || pending) ? <>
        <div className="text-3xl font-extrabold">{rupiah(Number(amount))}</div>
        <span className="break-all text-[13px] text-wondr-mut">{new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · Ref ID: {data?.referenceNo ?? '-'}</span>
        <div className="w-full rounded-xl border border-wondr-line bg-white px-3.5 py-3 text-left text-[13px]"><div className="flex justify-between"><span className="text-wondr-mut">Status</span><b>{status}</b></div><div className="mt-1 flex justify-between"><span className="text-wondr-mut">Mode</span><b>CPM</b></div></div>
        {pending && <p className="text-xs text-wondr-mut">{note}</p>}
      </> : <p className="break-words text-sm text-wondr-mut">{note}</p>}
    </div>
    <div className="flex shrink-0 flex-col gap-2 px-4 pb-6 pt-3"><Button onClick={reset}>Transaksi Baru</Button><Button outline onClick={onHome}>Kembali ke Beranda</Button></div>
  </>;
}
