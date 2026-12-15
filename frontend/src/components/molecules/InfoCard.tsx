import type { ReactNode } from 'react';
export function InfoCard({ label, title, sub, onClick }: { label: string; title: ReactNode; sub: ReactNode; onClick?: () => void }) {
  return <div className="w-full text-left"><p className="mb-2 text-xs font-semibold text-wondr-mut">{label}</p><button type="button" disabled={!onClick} onClick={onClick} className="w-full rounded-[10px] border border-wondr-line px-3.5 py-3 text-left"><b className="block break-all text-sm font-semibold">{title}</b><small className="text-xs text-wondr-mut">{sub}</small></button></div>;
}
export function Rows({ items }: { items: [string, string][] }) {
  return <dl className="flex w-full flex-col gap-2.5 text-[13px]">{items.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-wondr-mut">{k}</dt><dd className="m-0 break-all text-right font-medium">{v}</dd></div>)}</dl>;
}
