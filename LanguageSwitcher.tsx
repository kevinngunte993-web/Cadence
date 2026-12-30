import { Check, ChevronDown, Globe } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SUPPORTED_LANGUAGES } from '../lib/i18n';
import type { AppLanguage } from '../types';

interface LanguageSwitcherProps {
  language: AppLanguage;
  onChange: (lang: AppLanguage) => void;
  ariaLabel: string;
  menuLabel: string;
}

const MENU_WIDTH = 208;
const VIEWPORT_MARGIN = 8;

export function LanguageSwitcher({
  language,
  onChange,
  ariaLabel,
  menuLabel,
}: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 56,
    left: 16,
  });
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const current = SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[4];

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight ?? 232;

    // Align right edge of menu with right edge of button, clamped within viewport
    const desiredLeft = rect.right - MENU_WIDTH;
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - MENU_WIDTH - VIEWPORT_MARGIN);
    const left = Math.min(Math.max(VIEWPORT_MARGIN, desiredLeft), maxLeft);

    // Open downward unless there isn't enough room below and there is room above
    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN;
    const top =
      spaceBelow < menuHeight && rect.top - VIEWPORT_MARGIN >= menuHeight
        ? Math.max(VIEWPORT_MARGIN, rect.top - menuHeight - 8)
        : Math.min(rect.bottom + 8, window.innerHeight - menuHeight - VIEWPORT_MARGIN);

    setMenuPos({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const menuNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={menuLabel}
            style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px`, width: `${MENU_WIDTH}px` }}
            className="fixed bg-white dark:bg-[#0E1525] border border-slate-200/95 dark:border-slate-700/80 rounded-xl shadow-[0_12px_32px_-8px_rgba(13,19,33,0.18)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.65)] py-1.5 z-[100]"
          >
            <p className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800">
              {menuLabel}
            </p>
            <div className="py-1">
              {SUPPORTED_LANGUAGES.map((opt) => {
                const selected = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChange(opt.code);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-slate-100 dark:bg-blue-500/15 text-[#0D1321] dark:text-blue-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0 text-left">
                        {opt.shortLabel}
                      </span>
                      <span className="truncate">{opt.nativeName}</span>
                    </span>
                    {selected && (
                      <Check className="w-3.5 h-3.5 text-[#0D1321] dark:text-blue-400 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          open
            ? 'bg-slate-100 dark:bg-[#17223B] border-slate-300 dark:border-slate-600 text-[#0D1321] dark:text-white'
            : 'bg-white dark:bg-[#11192D] border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#17223B] hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-blue-400 shrink-0" aria-hidden="true" />
        <span className="font-display font-semibold text-[#0D1321] dark:text-white">{current.shortLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-400 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {menuNode}
    </div>
  );
}
