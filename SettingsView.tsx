import { useState } from 'react';
import {
  Bot,
  Check,
  Coins,
  Download,
  HelpCircle,
  Link2,
  Loader2,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BillingTranslations } from '../lib/billingI18n';
import { SUPPORTED_LANGUAGES } from '../lib/i18n';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type {
  AppLanguage,
  GitHubAuthStatus,
  PreferredAiTier,
  VSCodeBridgeStatus,
  VercelAuthStatus,
  WalletSummary,
} from '../types';
import type { AppTheme } from './ThemeSwitcher';

type SettingsSection = 'profile' | 'appearance' | 'agent' | 'security' | 'help';

interface SettingsViewProps {
  t: WorkspaceTranslations['settings'];
  bt: BillingTranslations['billing'];
  user: User | null;
  wallet: WalletSummary;
  theme: AppTheme;
  language: AppLanguage;
  confirmMode: 'always' | 'smart';
  updatingTier: boolean;
  googleLoading: boolean;
  githubStatus: GitHubAuthStatus;
  vscodeStatus: VSCodeBridgeStatus;
  vercelStatus: VercelAuthStatus;
  onToggleTheme: (nextTheme: AppTheme) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeTier: (tier: PreferredAiTier) => void;
  onChangeConfirmMode: (mode: 'always' | 'smart') => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  onOpenConnections: () => void;
  onOpenBilling: () => void;
  downloadingZip: boolean;
  zipError: string | null;
  onDownloadZip: () => void;
}

export function SettingsView({
  t,
  bt,
  user,
  wallet,
  theme,
  language,
  confirmMode,
  updatingTier,
  googleLoading,
  githubStatus,
  vscodeStatus,
  vercelStatus,
  onToggleTheme,
  onChangeLanguage,
  onChangeTier,
  onChangeConfirmMode,
  onSwitchAccount,
  onSignOut,
  onOpenConnections,
  onOpenBilling,
  downloadingZip,
  zipError,
  onDownloadZip,
}: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSection>('profile');

  const navItems: Array<{ id: SettingsSection; label: string; icon: typeof UserIcon }> = [
    { id: 'profile', label: t.navProfile, icon: UserIcon },
    { id: 'appearance', label: t.navAppearance, icon: Palette },
    { id: 'agent', label: t.navAgent, icon: Bot },
    { id: 'security', label: t.navSecurity, icon: ShieldCheck },
    { id: 'help', label: t.navHelp, icon: HelpCircle },
  ];

  const tierOptions: Array<{ id: PreferredAiTier; title: string; desc: string; range: string }> = [
    { id: 'auto', title: bt.tierAutoTitle, desc: bt.tierAutoDesc, range: '1–200 CR' },
    { id: 'open_source', title: bt.tierOpenTitle, desc: bt.tierOpenDesc, range: '1+ CR' },
    { id: 'pro', title: bt.tierProTitle, desc: bt.tierProDesc, range: '12–200 CR' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] dark:text-white font-display tracking-tight">
          {t.title}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 items-start">
        {/* Settings Category Navigation */}
        <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0D1321] dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#0D1321] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Settings Category Content */}
        <div className="space-y-6 min-w-0">
          {section === 'profile' && (
            <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.profileTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.profileDesc}</p>
              </div>

              <div className="p-6 space-y-5">
                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t.emailLabel}</dt>
                    <dd className="font-mono font-medium text-[#0D1321] dark:text-white">
                      {user?.email || wallet.email}
                    </dd>
                  </div>
                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t.roleLabel}</dt>
                    <dd className="font-mono font-medium text-[#0D1321] dark:text-slate-200 uppercase">
                      {wallet.role}
                    </dd>
                  </div>
                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t.planLabel}</dt>
                    <dd className="font-mono font-semibold text-blue-600 dark:text-blue-400 uppercase tabular-nums">
                      {wallet.planId} · {wallet.creditsBalance} CR
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={onSwitchAccount}
                    disabled={googleLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#141E33] border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${googleLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{t.switchAccount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-500/40 rounded-xl hover:bg-red-100/70 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.signOut}</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-md">
                    <p className="text-xs font-semibold text-[#0D1321] dark:text-white">
                      {t.exportCodeTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {t.exportCodeDesc}
                    </p>
                    {zipError && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 pt-1">{zipError}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onDownloadZip}
                    disabled={downloadingZip}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {downloadingZip ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{t.exportCodeBtn}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {section === 'appearance' && (
            <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.appearanceTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.appearanceDesc}</p>
              </div>

              <div className="p-6 space-y-6">
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-[#0D1321] dark:text-white">
                    {t.themeLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleTheme('dark')}
                      className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        theme === 'dark'
                          ? 'border-[#0D1321] dark:border-blue-500 bg-slate-900 text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11192D] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 text-xs font-medium">
                        <Moon className="w-4 h-4" aria-hidden="true" />
                        <span>{t.themeDark}</span>
                      </span>
                      {theme === 'dark' && <Check className="w-4 h-4 text-blue-400" aria-hidden="true" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleTheme('light')}
                      className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        theme === 'light'
                          ? 'border-[#0D1321] bg-slate-50 text-[#0D1321]'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11192D] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 text-xs font-medium">
                        <Sun className="w-4 h-4" aria-hidden="true" />
                        <span>{t.themeLight}</span>
                      </span>
                      {theme === 'light' && <Check className="w-4 h-4 text-blue-600" aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <label className="block text-xs font-semibold text-[#0D1321] dark:text-white">
                    {t.languageLabel}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const active = language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => onChangeLanguage(lang.code)}
                          className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0D1321] dark:border-blue-500 bg-[#0D1321] dark:bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11192D] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <span className="truncate">{lang.nativeName}</span>
                          <span className="font-mono text-[10px] opacity-75">{lang.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}

          {section === 'agent' && (
            <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.agentTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.agentDesc}</p>
              </div>

              <div className="p-6 space-y-6">
                <div className="space-y-3">
                  {tierOptions.map((opt) => {
                    const selected = wallet.preferredTier === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={updatingTier}
                        onClick={() => onChangeTier(opt.id)}
                        className={`w-full p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                          selected
                            ? 'border-[#0D1321] dark:border-blue-500 bg-[#0D1321] dark:bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11192D] text-[#0D1321] dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span>{opt.title}</span>
                          <span className="font-mono tabular-nums">{opt.range}</span>
                        </div>
                        <p
                          className={`text-xs ${
                            selected ? 'text-slate-300 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#0D1321] dark:text-white">
                      {t.confirmThresholdLabel}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.confirmThresholdDesc}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: 'smart', label: t.confirmSmart },
                        { id: 'always', label: t.confirmAlways },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfirmMode(opt.id)}
                        className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          confirmMode === opt.id
                            ? 'border-[#0D1321] dark:border-blue-500 bg-[#0D1321] dark:bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11192D] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {confirmMode === opt.id && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {section === 'security' && (
            <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">
                    {t.securityTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.securityDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenConnections}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.manageConnectionsBtn}</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#0D1321] dark:text-white">{t.oauthStatusLabel}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      GitHub: {githubStatus.connected ? `@${githubStatus.user?.login || 'OK'}` : 'Off'} · VS Code:{' '}
                      {vscodeStatus.connected || githubStatus.connected ? 'On' : 'Off'} · Vercel:{' '}
                      {vercelStatus.connected || githubStatus.connected ? 'On' : 'Off'}
                    </p>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      githubStatus.connected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <div className="px-6 py-4 space-y-1">
                  <p className="font-semibold text-[#0D1321] dark:text-white">{t.sandboxLabel}</p>
                  <p className="text-slate-500 dark:text-slate-400">{t.sandboxDesc}</p>
                </div>
                <div className="px-6 py-4 space-y-1">
                  <p className="font-semibold text-[#0D1321] dark:text-white">{t.encryptionLabel}</p>
                  <p className="text-slate-500 dark:text-slate-400">{t.encryptionDesc}</p>
                </div>
              </div>
            </section>
          )}

          {section === 'help' && (
            <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">
                    {t.helpTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.helpDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenBilling}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.openBillingBtn}</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="px-6 py-4 space-y-1">
                  <p className="font-semibold text-[#0D1321] dark:text-white">{t.pricingGuideTitle}</p>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed">{t.pricingGuideDesc}</p>
                </div>
                <div className="px-6 py-4 space-y-2.5">
                  <p className="font-semibold text-[#0D1321] dark:text-white">{t.shortcutsTitle}</p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-600 dark:text-slate-300">{t.shortcutCmdK}</span>
                    <kbd className="px-2 py-0.5 font-mono text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded">
                      ⌘K / Ctrl+K
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-600 dark:text-slate-300">{t.shortcutEnter}</span>
                    <kbd className="px-2 py-0.5 font-mono text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded">
                      Enter
                    </kbd>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
