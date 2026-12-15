export function Wordmark({ className = '' }: { className?: string }) {
  return <div className={`relative inline-flex flex-col items-end font-extrabold leading-none tracking-tight ${className}`}><span className="text-[56px]">wondr</span><small className="text-sm tracking-normal">by BNI</small></div>;
}
