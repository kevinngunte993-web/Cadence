import { Moon, Sun } from 'lucide-react';

export type AppTheme = 'dark' | 'light';

interface ThemeSwitcherProps {
  theme: AppTheme;
  onToggle: () => void;
}

export function ThemeSwitcher({ theme, onToggle }: ThemeSwitcherProps) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Mode Clair' : 'Mode Noir'}
      title={isDark ? 'Passer en mode Clair' : 'Passer en mode Noir'}
      className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#11192D] text-slate-700 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-[#17223B] hover:border-slate-300 dark:hover:border-slate-600 transition-colors shrink-0 cursor-pointer"
    >
      {isDark ? (
        <Sun className="w-4 h-4" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[#0D1321]" aria-hidden="true" />
      )}
    </button>
  );
}
