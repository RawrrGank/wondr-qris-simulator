import type { PropsWithChildren } from 'react';
export function BottomSheet({ title, onClose, children }: PropsWithChildren<{ title: string; onClose: () => void }>) {
  return <div className="absolute inset-0 z-20 flex items-end bg-wondr-ink/45 text-wondr-ink" onClick={onClose}><div role="dialog" aria-modal="true" onClick={e => e.stopPropagation()} className="flex max-h-[85%] w-full flex-col gap-3 overflow-y-auto rounded-t-[22px] bg-white px-4 pb-7 pt-2"><i className="mx-auto h-1 w-10 shrink-0 rounded bg-wondr-line" /><h3 className="m-0 text-[17px] font-bold">{title}</h3>{children}</div></div>;
}
