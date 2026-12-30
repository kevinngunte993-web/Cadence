import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandLogo } from './BrandLogo';

interface StartupSplashProps {
  visible: boolean;
  subtitle?: string;
  onComplete: () => void;
}

export function StartupSplash({
  visible,
  subtitle = 'VS Code · GitHub · Vercel',
  onComplete,
}: StartupSplashProps) {
  const prefersReducedMotion = useReducedMotion();
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) return;

    const durationMs = prefersReducedMotion ? 350 : 1550;
    const timer = window.setTimeout(() => {
      onCompleteRef.current();
    }, durationMs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCompleteRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, prefersReducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="cadence-startup-splash"
          role="dialog"
          aria-label="Cadence AI Agent"
          onClick={onComplete}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: prefersReducedMotion ? 1 : 1.02,
            transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] },
          }}
          className="fixed inset-0 z-50 bg-white dark:bg-[#070B14] flex flex-col items-center justify-center px-6 select-none cursor-pointer overflow-hidden"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.08, scale: 1 }
                : { opacity: [0, 0.14, 0.08], scale: [0.78, 1.06, 1] }
            }
            transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-[360px] h-[360px] rounded-full bg-slate-900/15 dark:bg-blue-500/20 blur-3xl pointer-events-none"
          />

          <div className="relative flex flex-col items-center">
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.9, y: 14, filter: 'blur(8px)' }
              }
              animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
              className="relative overflow-hidden rounded-2xl p-2"
            >
              <BrandLogo
                variant="full"
                className="w-36 h-36 sm:w-40 sm:h-40"
                fallbackClassName="text-3xl sm:text-4xl font-bold tracking-[0.06em] text-[#0D1321] dark:text-white font-display"
              />

              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-130%' }}
                  animate={{ x: '150%' }}
                  transition={{ duration: 0.85, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                />
              )}
            </motion.div>

            <div className="mt-3 w-40 h-[2px] bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                initial={{ scaleX: 0, originX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: prefersReducedMotion ? 0.25 : 1.05,
                  delay: prefersReducedMotion ? 0 : 0.22,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="h-full w-full bg-gradient-to-r from-[#0D1321] via-blue-600 to-emerald-500 dark:from-blue-400 dark:via-indigo-400 dark:to-emerald-400 rounded-full"
              />
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.45,
                delay: prefersReducedMotion ? 0 : 0.42,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-3 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400 font-display"
            >
              {subtitle}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
