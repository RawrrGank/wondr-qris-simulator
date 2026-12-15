import type { ButtonHTMLAttributes } from 'react';
export function Button({ outline, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { outline?: boolean }) {
  return <button type="button" className={`h-12 w-full shrink-0 rounded-full text-[15px] font-bold disabled:bg-[#E6ECEB] disabled:text-[#8A9A98] ${outline ? 'border border-wondr-ink bg-white' : 'bg-wondr-teal'} ${className}`} {...props} />;
}
