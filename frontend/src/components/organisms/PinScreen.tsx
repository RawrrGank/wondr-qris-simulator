import { useState } from 'react';
import { Icon } from '../atoms';
import { AppHeader } from '../molecules';
export function PinScreen({ busy, onBack, onComplete }: { busy: boolean; onBack: () => void; onComplete: () => void }) {
  const [pin, setPin] = useState('');
  const press = (k: string) => {
    if (k === 'del') return setPin(pin.slice(0, -1));
    if (pin.length >= 6) return;
    setPin(pin + k);
    if (pin.length === 5) onComplete();
  };
  return <><AppHeader onBack={busy ? () => undefined : onBack} />
    <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-4 text-center">
      <h1 className="mb-1 mt-3 text-[21px] font-extrabold">Masukin PIN wondr</h1><p className="text-[13px] text-wondr-mut">PIN wondr 6 digit kamu.</p>
      <div aria-label={`${pin.length} dari 6 digit`} className="my-6 flex gap-4">{[0, 1, 2, 3, 4, 5].map(i => <i key={i} className={`h-4 w-4 rounded-full ${i < pin.length ? 'bg-wondr-teal' : 'bg-[#BFEDEB]'}`} />)}</div>
      {busy && <b className="animate-pulse text-sm">Memproses pembayaran…</b>}
      <div className="mt-auto grid w-full grid-cols-3 justify-items-center gap-y-3 pb-2">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(k => k ? <button key={k} type="button" disabled={busy} aria-label={k === 'del' ? 'Hapus' : k} onClick={() => press(k)} className="grid h-16 w-16 place-items-center rounded-full bg-wondr-soft text-[22px] font-bold active:bg-wondr-teal">{k === 'del' ? <Icon name="del" /> : k}</button> : <span key="gap" />)}</div>
    </div></>;
}
