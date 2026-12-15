import { Button, Icon } from '../atoms';
import { InfoCard } from '../molecules';
import { rupiah } from '../../utils/format';
import type { Checkout, Fund } from '../../types/flow';
import type { PaymentResult } from '../../types';
export function ResultScreen({ ok, message, result, checkout: c, fund, onHome, onRetry }: { ok: boolean; message: string; result: PaymentResult | null; checkout: Checkout; fund: Fund; onHome: () => void; onRetry: () => void }) {
  return <><div className="flex min-h-0 flex-1 flex-col items-center gap-3.5 overflow-y-auto px-4 pb-4 pt-10 text-center">
    <span className={`grid h-20 w-20 shrink-0 place-items-center rounded-3xl ${ok ? 'bg-[#E3F7F6] text-[#0C7A52]' : 'bg-[#FFF2D6] text-[#8A5A00]'}`}><Icon name={ok ? 'check' : 'alert'} size={44} /></span>
    <b>{ok ? 'Pembayaran berhasil' : 'Pembayaran gagal'}</b>
    {ok ? <><div className="text-3xl font-extrabold">{rupiah(Number(c.amount))}</div>
      <span className="break-all text-[13px] text-wondr-mut">{new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · Ref ID: {result?.results?.[0]?.referenceNo ?? '-'}</span>
      <InfoCard label="Penerima" title={(c.name || 'Merchant QRIS').toUpperCase()} sub={`${c.type === 'dynamic' ? 'Tagihan' : 'NMID'} ${c.id}`} />
      <InfoCard label="Sumber dana" title="NA***A RA***A" sub={`${fund.name} · ${fund.no}`} />
    </> : <p className="break-words text-sm text-wondr-mut">{message}</p>}
  </div><div className="flex shrink-0 flex-col gap-2 px-4 pb-6 pt-3">{!ok && <Button onClick={onRetry}>Scan Ulang</Button>}<Button outline={!ok} onClick={onHome}>Kembali ke Beranda</Button></div></>;
}
