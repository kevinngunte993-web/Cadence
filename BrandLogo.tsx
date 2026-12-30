import { useState } from 'react';

export const CADENCE_LOGO_SRC =
  '/assets/aistudio/IMG-20261211-WA0010_9c56df29.jpg';

export type BrandLogoVariant = 'full' | 'horizontal' | 'mark';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  markClassName?: string;
  fallbackClassName?: string;
}

export function BrandLogo({
  variant = 'horizontal',
  className,
  markClassName = 'w-8 h-8 rounded-lg',
  fallbackClassName = 'text-base font-bold tracking-tight text-[#0D1321] dark:text-white font-display whitespace-nowrap',
}: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className={fallbackClassName}>
        Cadence
      </span>
    );
  }

  if (variant === 'full') {
    return (
      <div className="inline-flex flex-col items-center select-none">
        <span
          className={`relative inline-block overflow-hidden bg-white ring-1 ring-slate-200/80 dark:ring-white/15 rounded-2xl ${
            className || 'w-36 h-36 sm:w-40 sm:h-40'
          }`}
        >
          <img
            src={CADENCE_LOGO_SRC}
            alt="Cadence"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="absolute left-1/2 top-1/2 w-[150%] max-w-none -translate-x-1/2 -translate-y-[51%] pointer-events-none select-none"
          />
        </span>
        <span className="mt-2.5 text-xl font-bold tracking-tight text-[#0D1321] dark:text-white font-display whitespace-nowrap">
          Cadence
        </span>
      </div>
    );
  }

  if (variant === 'mark') {
    return (
      <span
        className={`relative inline-block shrink-0 overflow-hidden bg-white ring-1 ring-slate-200/80 dark:ring-white/15 ${
          className || markClassName
        }`}
      >
        <img
          src={CADENCE_LOGO_SRC}
          alt="Cadence"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute left-1/2 top-1/2 w-[150%] max-w-none -translate-x-1/2 -translate-y-[51%] pointer-events-none select-none"
        />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className || ''}`}>
      <span
        className={`relative inline-block shrink-0 overflow-hidden bg-white ring-1 ring-slate-200/80 dark:ring-white/15 ${markClassName}`}
      >
        <img
          src={CADENCE_LOGO_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute left-1/2 top-1/2 w-[150%] max-w-none -translate-x-1/2 -translate-y-[51%] pointer-events-none select-none"
        />
      </span>
      <span className="text-[17px] font-bold tracking-tight text-[#0D1321] dark:text-white font-display leading-none whitespace-nowrap">
        Cadence
      </span>
    </span>
  );
}
