import { Icon } from '../atoms';
export function AppHeader({ title, onBack }: { title?: string; onBack: () => void }) {
  return <header className="flex h-[52px] shrink-0 items-center gap-1 px-1.5"><button type="button" aria-label="Kembali" onClick={onBack} className="grid h-11 w-11 place-items-center"><Icon name="back" /></button><h1 className="text-[17px] font-bold">{title}</h1></header>;
}
