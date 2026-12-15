import type { PropsWithChildren } from 'react';
export function PhoneShell({ children, toast }: PropsWithChildren<{ toast: string }>) {
  return <main className="relative mx-auto flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden bg-white pt-[env(safe-area-inset-top)]">
    {children}
    {toast && <div role="status" className="absolute inset-x-2.5 top-12 z-40 rounded-2xl bg-[#1F2D2B] p-3.5 text-sm font-bold text-white">{toast}</div>}
  </main>;
}
