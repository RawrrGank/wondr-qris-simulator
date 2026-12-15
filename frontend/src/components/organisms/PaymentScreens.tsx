import { useState } from 'react';
import { Button, Icon } from '../atoms';
import { AppHeader, BottomSheet, InfoCard, Rows } from '../molecules';
import { rupiah } from '../../utils/format';
import type { Checkout, Fund } from '../../types/flow';

const body = 'flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4';
const foot = 'flex shrink-0 flex-col gap-2 px-4 pb-6 pt-3';
const title = (c: Checkout) => c.name || 'Merchant QRIS';

export function PayScreen({ checkout: c, funds, fund, onFund, onAmount, onBack, onNext }: { checkout: Checkout; funds: Fund[]; fund: number; onFund: (i: number) => void; onAmount: (v: string) => void; onBack: () => void; onNext: () => void }) {
  const [sheet, setSheet] = useState(false);
  const amount = Number(c.amount), f = funds[fund];
  const error = amount > f.balance ? 'Saldo kamu tidak cukup. Coba pilih sumber dana lain.' : amount > 1e7 ? 'Maksimal Rp10.000.000 per transaksi QRIS.' : '';
  return <><AppHeader title="Pembayaran QRIS" onBack={onBack} />
    <div className={body}>
      <div className="flex gap-3"><span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-wondr-soft font-extrabold text-[#0F7F7A]">{title(c).slice(0, 2).toUpperCase()}</span><div><b className="block text-[15px] uppercase">{title(c)}</b><small className="break-all text-[11px] text-wondr-mut">{c.type === 'dynamic' ? 'Tagihan' : 'NMID'} {c.id}{c.city && <><br />{c.city}</>}</small></div></div>
      <label className="text-xs font-semibold text-wondr-mut">Nominal
        <span className={`mt-2 flex items-baseline gap-1.5 border-b-2 bg-wondr-soft px-3 py-2.5 text-[26px] font-extrabold text-wondr-ink ${error ? 'border-[#C6574A]' : 'border-wondr-line'}`}>Rp<input inputMode="numeric" readOnly={c.locked} value={c.amount ? amount.toLocaleString('id-ID') : ''} placeholder="0" onChange={e => onAmount(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 8))} className="w-full min-w-0 border-0 bg-transparent font-extrabold outline-none" /></span>
      </label>
      <p className={`-mt-1.5 text-xs ${error ? 'text-[#C6574A]' : 'text-wondr-mut'}`}>{error || (c.locked ? 'Nominal dari merchant (QRIS dinamis) dan tidak bisa diubah.' : 'Masukkan nominal sesuai tagihan dari merchant.')}</p>
      <InfoCard label="Sumber dana" title={f.name} sub={`${f.no} · saldo ${rupiah(f.balance)}`} onClick={() => setSheet(true)} />
    </div>
    <div className={foot}><Button disabled={!amount || !!error} onClick={onNext}>Lanjut</Button></div>
    {sheet && <BottomSheet title="Pilih sumber dana" onClose={() => setSheet(false)}>{funds.map((item, i) => <button key={item.no} type="button" onClick={() => { onFund(i); setSheet(false); }} className="flex min-h-[52px] items-center justify-between border-b border-wondr-soft text-left font-semibold"><span>{item.name}<small className="block font-normal text-wondr-mut">{item.no} · saldo {rupiah(item.balance)}</small></span>{i === fund && <Icon name="check" size={18} />}</button>)}</BottomSheet>}
  </>;
}

export function ConfirmScreen({ checkout: c, fund, onBack, onNext }: { checkout: Checkout; fund: Fund; onBack: () => void; onNext: () => void }) {
  const total = rupiah(Number(c.amount));
  const head = 'border-b border-wondr-line pb-1.5 text-[13px]';
  return <><AppHeader title="Konfirmasi pembayaran" onBack={onBack} />
    <div className={body}>
      <InfoCard label="Penerima" title={title(c).toUpperCase()} sub={c.city || c.id} />
      <InfoCard label="Sumber dana" title="NA***A RA***A" sub={`${fund.name} · ${fund.no}`} />
      <b className={head}>Detail merchant</b><Rows items={[['Jenis QRIS', c.type === 'dynamic' ? 'Dinamis' : 'Statis'], [c.type === 'dynamic' ? 'Nomor tagihan' : 'NMID', c.id]]} />
      <b className={head}>Detail pembayaran</b><Rows items={[['Nominal', total], ['Biaya', 'Rp0']]} />
    </div>
    <div className={foot}><div className="flex items-center justify-between pb-1 font-semibold"><span>Total</span><b className="text-[19px] font-extrabold">{total}</b></div><Button onClick={onNext}>Bayar Sekarang</Button></div>
  </>;
}
