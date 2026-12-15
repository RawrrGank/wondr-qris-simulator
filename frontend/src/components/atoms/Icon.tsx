const paths = {
  back: 'M15 5l-7 7 7 7', chev: 'M9 5l7 7-7 7', del: 'M9 5h12v14H9l-7-7zM12 9l6 6m0-6l-6 6',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3m3 0v3h-6', wallet: 'M3 6h18v13H3zM15 12h6',
  cash: 'M2 7h20v11H2zM12 10a2.5 2.5 0 100 5 2.5 2.5 0 000-5', user: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c1-8 15-8 16 0',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', flash: 'M13 2L5 14h6l-1 8 8-12h-6z', check: 'M5 13l4 4L19 7', alert: 'M12 6v8m0 4v.5',
};
export type IconName = keyof typeof paths;
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
