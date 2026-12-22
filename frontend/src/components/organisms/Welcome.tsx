import { useEffect } from 'react';
import { Button, Icon, type IconName } from '../atoms';
import logo from '../../assets/logo-simulator.svg';
import splash from '../../assets/splash-screen.svg';
const blob = 'absolute rounded-full';
export function SplashScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => { const timer = setTimeout(onDone, 2000); return () => clearTimeout(timer); }, []);
  return <img src={splash} alt="wondr by BNI" className="h-full w-full flex-1 bg-[#FE8836] object-cover" />;
}
const actions: [IconName, string, string][] = [['wallet', 'E-Wallet', 'bg-wondr-teal'], ['qr', 'QRIS', 'bg-[#F2C94C]'], ['cash', 'TapCash', 'bg-[#F28C38]']];
export function HomeScreen({ onScan, onCpm, onToast }: { onScan: () => void; onCpm: () => void; onToast: (m: string) => void }) {
  const skip = () => onToast('Fitur ini belum tersedia');
  return <><div className="relative flex flex-1 flex-col items-center overflow-hidden px-6 pb-7">
    <i className={`${blob} -left-[150px] -top-[140px] h-[260px] w-[260px] bg-wondr-teal`} /><i className={`${blob} -bottom-[110px] -left-[90px] h-[200px] w-[200px] bg-[#C8D84A]`} /><i className={`${blob} -bottom-[90px] -right-[80px] h-[180px] w-[180px] bg-[#C9B6F2]`} />
    <img src={logo} alt="wondr by BNI Simulator" className="mt-[30%] w-[220px]" />
    <div className="relative mt-auto flex gap-7">{actions.map(([icon, label, bg]) => <button key={label} type="button" onClick={label === 'QRIS' ? onScan : skip} className="flex flex-col items-center gap-1.5 text-xs font-semibold"><span className={`grid h-[52px] w-[52px] place-items-center rounded-[14px] ${bg}`}><Icon name={icon} size={24} /></span>{label}</button>)}</div>
    <button type="button" onClick={onCpm} className="relative mt-6 flex items-center gap-2 text-[13px] font-semibold text-wondr-teal"><Icon name="qr" size={16} />Bayar dengan QR saya (CPM)</button>
    <Button className="relative mt-3 flex items-center justify-center gap-2" onClick={skip}><Icon name="user" size={18} />Login</Button><span className="relative mt-2.5 text-xs text-[#8A9A98]">Versi 1.0</span>
  </div></>;
}
