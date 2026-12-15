import { useEffect } from 'react';
import { Button, Icon, Wordmark, type IconName } from '../atoms';
const blob = 'absolute rounded-full';
export function SplashScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => { const timer = setTimeout(onDone, 2000); return () => clearTimeout(timer); }, []);
  return <div className="relative flex flex-1 flex-col overflow-hidden bg-[#F28C38] text-white">
    <i className={`${blob} -left-[120px] -top-[170px] h-[300px] w-[300px] bg-[#C8D84A]`} /><i className={`${blob} -bottom-[230px] -left-[150px] h-[420px] w-[420px] bg-wondr-teal`} /><i className={`${blob} -bottom-[60px] -right-[150px] h-[260px] w-[260px] bg-[#9B7BE0]`} />
    <span className="absolute inset-x-0 top-[40%]"><Wordmark /></span>
    <span className="absolute inset-x-6 bottom-9 text-[10px] leading-snug text-wondr-ink">PT Bank Negara Indonesia (Persero) Tbk berizin dan diawasi oleh OJK & BI serta merupakan peserta penjaminan LPS.</span>
  </div>;
}
const actions: [IconName, string, string][] = [['wallet', 'E-Wallet', 'bg-wondr-teal'], ['qr', 'QRIS', 'bg-[#F2C94C]'], ['cash', 'TapCash', 'bg-[#F28C38]']];
export function HomeScreen({ onScan, onToast }: { onScan: () => void; onToast: (m: string) => void }) {
  const skip = () => onToast('Fitur ini belum tersedia');
  return <><div className="relative flex flex-1 flex-col items-center overflow-hidden px-6 pb-7">
    <i className={`${blob} -left-[150px] -top-[140px] h-[260px] w-[260px] bg-wondr-teal`} /><i className={`${blob} -bottom-[110px] -left-[90px] h-[200px] w-[200px] bg-[#C8D84A]`} /><i className={`${blob} -bottom-[90px] -right-[80px] h-[180px] w-[180px] bg-[#C9B6F2]`} />
    <Wordmark className="mt-[36%] text-wondr-orange" />
    <div className="relative mt-auto flex gap-7">{actions.map(([icon, label, bg]) => <button key={label} type="button" onClick={label === 'QRIS' ? onScan : skip} className="flex flex-col items-center gap-1.5 text-xs font-semibold"><span className={`grid h-[52px] w-[52px] place-items-center rounded-[14px] ${bg}`}><Icon name={icon} size={24} /></span>{label}</button>)}</div>
    <Button className="relative mt-7 flex items-center justify-center gap-2" onClick={skip}><Icon name="user" size={18} />Login</Button><span className="relative mt-2.5 text-xs text-[#8A9A98]">Versi 1.0</span>
  </div></>;
}
