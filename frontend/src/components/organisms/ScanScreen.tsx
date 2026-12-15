import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Icon } from '../atoms';
import { AppHeader } from '../molecules';
import { readQris } from '../../utils/scan';
import type { Checkout } from '../../types/flow';

const corner = 'absolute h-11 w-11 border-white';
export function ScanScreen({ onBack, onDone }: { onBack: () => void; onDone: (c: Checkout) => void }) {
  const [status, setStatus] = useState('Arahkan kamera ke kode QRIS');
  const fileRef = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const camera = useRef<Html5Qrcode | undefined>(undefined);
  const [flash, setFlash] = useState(false);

  const decode = (text: string) => {
    if (done.current) return;
    try {
      const checkout = readQris(text);
      done.current = true;
      onDone(checkout);
    } catch (e) { setStatus(e instanceof Error ? e.message : 'QRIS tidak valid'); }
  };

  useEffect(() => {
    let scanner: Html5Qrcode | undefined;
    let started: Promise<unknown> | undefined;
    const timer = setTimeout(() => {
      scanner = new Html5Qrcode('qr-reader');
      camera.current = scanner;
      started = scanner.start({ facingMode: 'environment' }, { fps: 10 }, decode, undefined)
        .catch(() => { scanner = undefined; setStatus('Kamera tidak tersedia. Unggah gambar QR dari galeri.'); });
    }, 100);
    return () => { clearTimeout(timer); void started?.then(() => scanner?.stop()).catch(() => undefined); };
  }, []);

  const toggleFlash = async () => {
    try {
      const torch = camera.current?.getRunningTrackCameraCapabilities().torchFeature();
      if (!torch?.isSupported()) throw new Error();
      await torch.apply(!flash);
      setFlash(!flash);
    } catch { setStatus('Senter tidak didukung di perangkat ini'); }
  };

  const scanFile = async (file?: File) => {
    if (!file) return;
    try { decode(await new Html5Qrcode('qr-file').scanFile(file, false)); }
    catch { setStatus('Kode QR tidak terbaca'); }
  };
  const round = 'grid h-[46px] w-[46px] place-items-center rounded-full bg-white/20';

  return <div className="relative flex flex-1 flex-col overflow-hidden bg-[#111716] text-white">
    <div className="absolute inset-0"><div id="qr-reader" className="h-full w-full" /></div>
    <div className="relative z-10"><AppHeader onBack={onBack} /><div className="pointer-events-none -mt-11 text-center leading-none drop-shadow"><b className="block text-2xl tracking-[2px]">QRIS</b><small className="text-[9px] tracking-[2px]">SUPPORTED</small></div></div>
    <div className="pointer-events-none relative mx-auto mt-16 aspect-square w-[260px] shrink-0 rounded-[14px] shadow-[0_0_0_100vmax_rgba(0,0,0,0.45)]">
      <i className={`${corner} left-0 top-0 rounded-tl-[14px] border-l-4 border-t-4`} /><i className={`${corner} right-0 top-0 rounded-tr-[14px] border-r-4 border-t-4`} /><i className={`${corner} bottom-0 left-0 rounded-bl-[14px] border-b-4 border-l-4`} /><i className={`${corner} bottom-0 right-0 rounded-br-[14px] border-b-4 border-r-4`} />
      <i className="scan-line absolute inset-x-3 h-[3px] rounded bg-[#22E06B] shadow-[0_0_14px_3px_#22E06B]" />
    </div>
    <p role="status" className="relative z-10 mt-4 px-6 text-center text-[13px] drop-shadow">{status}</p>
    <div className="relative z-10 mt-auto flex justify-between px-6">
      <button type="button" aria-label="Senter" aria-pressed={flash} onClick={() => void toggleFlash()} className={`${round} ${flash ? '!bg-[#F2C94C] text-wondr-ink' : ''}`}><Icon name="flash" /></button>
      <button type="button" aria-label="Pilih gambar dari galeri" onClick={() => fileRef.current?.click()} className={round}><Icon name="file" /></button>
    </div>
    <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { void scanFile(e.target.files?.[0]); e.target.value = ''; }} /><div id="qr-file" hidden />
    <p className="relative z-10 mb-0 mt-3.5 rounded-t-2xl bg-wondr-lime px-3.5 py-2.5 text-xs text-wondr-ink"><b>BARU</b>: Scan QR juga bisa di negara-negara ini.</p>
    <div className="relative z-10 flex flex-col items-center gap-1 bg-white pb-6 pt-3 text-xs font-semibold text-wondr-ink"><span className="grid h-11 w-11 place-items-center rounded-xl border border-[#F7D9C0] text-wondr-orange"><Icon name="qr" /></span>Kode QR</div>
  </div>;
}
