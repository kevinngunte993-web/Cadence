import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BillingTranslations } from '../lib/billingI18n';
import { downloadProjectZip } from '../lib/downloadZip';
import type { AppLanguage, BillingPack } from '../types';
import { BrandLogo } from './BrandLogo';
import { GoogleSignInButton } from './GoogleSignInButton';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeSwitcher, type AppTheme } from './ThemeSwitcher';

interface PaidAccessGateProps {
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  languageAria: string;
  languageMenuLabel: string;
  theme: AppTheme;
  onToggleTheme: () => void;
  t: BillingTranslations['gate'];
  signInLabel: string;
  connectingLabel: string;
  user: User | null;
  authLoading: boolean;
  isOwnerAdmin: boolean;
  alreadyPaid: boolean;
  trialCredits: number;
  trialClaimed: boolean;
  stripeConfigured: boolean;
  packs: BillingPack[];
  selectedCheckoutPack: string | null;
  pendingCheckout: { sessionId: string; url: string } | null;
  verifyingPayment: boolean;
  activatingTrial: boolean;
  activatingOwner: boolean;
  error: string | null;
  cancelledNotice: boolean;
  onGoogleConnect: () => void;
  onSignOut: () => void;
  onStartTrial: () => void;
  onStartCheckout: (packId: BillingPack['id']) => void;
  onVerifyCheckout: (sessionId: string) => void;
  onActivateOwner: () => void;
  onReturnToWorkspace?: () => void;
}

export function PaidAccessGate({
  language,
  onLanguageChange,
  languageAria,
  languageMenuLabel,
  theme,
  onToggleTheme,
  t,
  signInLabel,
  connectingLabel,
  user,
  authLoading,
  isOwnerAdmin,
  alreadyPaid,
  trialCredits,
  trialClaimed,
  stripeConfigured,
  packs,
  selectedCheckoutPack,
  pendingCheckout,
  verifyingPayment,
  activatingTrial,
  activatingOwner,
  error,
  cancelledNotice,
  onGoogleConnect,
  onSignOut,
  onStartTrial,
  onStartCheckout,
  onVerifyCheckout,
  onActivateOwner,
  onReturnToWorkspace,
}: PaidAccessGateProps) {
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [selectedPackId, setSelectedPackId] = useState<BillingPack['id']>(
    () => packs.find((p) => p.popular)?.id || packs[0]?.id || 'builder'
  );

  const activePack = packs.find((p) => p.id === selectedPackId) || packs[0];

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    setZipError(null);
    const result = await downloadProjectZip();
    setDownloadingZip(false);
    if (!result.ok) {
      setZipError(result.message);
    }
  };

  return (
    <div className="min-h-screen cadence-grid-bg text-[#0D1321] dark:text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="relative z-30 h-16 bg-white/95 dark:bg-[#0B111E]/95 backdrop-blur-sm border-b border-slate-200/90 dark:border-slate-800/90 px-4 sm:px-8 flex items-center shrink-0">
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center min-w-0 shrink-0">
            <BrandLogo variant="horizontal" markClassName="w-8 h-8 rounded-lg" />
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {(import.meta.env.DEV || Boolean(user)) && (
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingZip}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#11192D] border border-slate-200 dark:border-slate-700/80 rounded-lg hover:bg-slate-50 dark:hover:bg-[#17223B] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {downloadingZip ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Code (.zip)</span>
              </button>
            )}
            {alreadyPaid && onReturnToWorkspace && (
              <button
                type="button"
                onClick={onReturnToWorkspace}
                className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-medium text-[#0D1321] dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.backToWorkspaceBtn}</span>
              </button>
            )}
            <ThemeSwitcher theme={theme} onToggle={onToggleTheme} />
            <LanguageSwitcher
              language={language}
              onChange={onLanguageChange}
              ariaLabel={languageAria}
              menuLabel={languageMenuLabel}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-8 py-8 sm:py-12">
        <div className="max-w-6xl mx-auto space-y-10">
          {zipError && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              {zipError}
            </div>
          )}
          {/* Split Hero & Identity Activation Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] items-stretch gap-8">
            {/* Left Column: Editorial Positioning & Credit Mechanics */}
            <div className="flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400 tracking-wide">
                  {t.badgeLabel}
                </p>
                <h1
                  className="font-semibold font-display tracking-tight text-[#0D1321] dark:text-white leading-[1.12]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
                >
                  {t.headline}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  {t.subtitle}
                </p>
              </div>

              {/* Clean Hairline-Divided Mechanism Rules */}
              <div className="border-t border-b border-slate-200/90 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800 bg-white/80 dark:bg-[#0E1525]/90 rounded-xl overflow-hidden">
                <div className="py-3 px-4 flex items-center justify-between gap-4 text-xs">
                  <span className="text-slate-700 dark:text-slate-200 font-medium">{t.pricingRule1}</span>
                  <span className="font-mono font-semibold text-[#0D1321] dark:text-emerald-400 tabular-nums shrink-0">
                    1–15 CR
                  </span>
                </div>
                <div className="py-3 px-4 flex items-center justify-between gap-4 text-xs">
                  <span className="text-slate-700 dark:text-slate-200 font-medium">{t.pricingRule2}</span>
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                    16–200 CR
                  </span>
                </div>
                <div className="py-3 px-4 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{t.featureConnectors}</span>
                  </span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400 shrink-0">OAuth 2.0</span>
                </div>
              </div>
            </div>

            {/* Right Column: Step 1 Identity Card & Owner Fast-Path */}
            <div className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold font-display text-[#0D1321] dark:text-white">
                    {t.step1Title}
                  </h2>
                  {user && (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {t.signedInAs.replace(/:\s*$/, '')}
                    </span>
                  )}
                </div>

                {user ? (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0D1321] dark:text-white truncate">
                          {user.displayName || user.email}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                          {user.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#141E33] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.switchAccount}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-4">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{t.step1Desc}</p>
                    <GoogleSignInButton
                      onClick={onGoogleConnect}
                      disabled={authLoading}
                      label={authLoading ? connectingLabel : signInLabel}
                    />
                  </div>
                )}
              </div>

              {!alreadyPaid && !trialClaimed ? (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold font-display text-[#0D1321] dark:text-white">
                      {t.trialBannerTitle(trialCredits)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t.trialBannerDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onStartTrial}
                    disabled={activatingTrial || authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1321] hover:bg-[#172138] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {(activatingTrial || authLoading) && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {activatingTrial
                        ? t.trialActivating
                        : user
                        ? t.trialStartBtn(trialCredits)
                        : t.trialSignInStartBtn(trialCredits)}
                    </span>
                    {!activatingTrial && !authLoading && (
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                    )}
                  </button>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.trialNoCardRequired}</p>
                </div>
              ) : !alreadyPaid && trialClaimed ? (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                    {t.trialAlreadyUsedNote}
                  </p>
                </div>
              ) : null}

              {user && isOwnerAdmin && !alreadyPaid ? (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold font-display text-[#0D1321] dark:text-white">
                      {t.ownerDetectedTitle}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t.ownerDetectedDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onActivateOwner}
                    disabled={activatingOwner}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0D1321] dark:text-emerald-300 bg-slate-100 dark:bg-emerald-500/15 border border-transparent dark:border-emerald-500/30 rounded-lg hover:bg-slate-200 dark:hover:bg-emerald-500/25 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {activatingOwner && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>{t.ownerActivateBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
                  <span>{t.footerNote}</span>
                  <span className="font-mono text-slate-400 dark:text-slate-500 shrink-0">EUR</span>
                </div>
              )}
            </div>
          </div>

          {cancelledNotice && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 rounded-xl px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              {t.checkoutCancelled}
            </div>
          )}

          {error && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 rounded-xl px-4 py-3 text-xs text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          {/* Pending Stripe Payment Verification Panel (iframe fallback) */}
          {pendingCheckout && (
            <section className="bg-white dark:bg-[#0E1525] border border-blue-200 dark:border-blue-500/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-xs font-semibold text-[#0D1321] dark:text-white">{t.stripeRedirectHint}</p>
                <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400 break-all">
                  {pendingCheckout.sessionId}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={pendingCheckout.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t.openStripeLink}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => onVerifyCheckout(pendingCheckout.sessionId)}
                  disabled={verifyingPayment}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0D1321] dark:text-slate-100 bg-white dark:bg-[#141E33] border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {verifyingPayment && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>{verifyingPayment ? t.verifying : t.verifyPaymentBtn}</span>
                </button>
              </div>
            </section>
          )}

          {/* Step 2: Activation Packs */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold font-display text-[#0D1321] dark:text-white">
                  {t.step2Title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">{t.step2Desc}</p>
              </div>
              {!stripeConfigured && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 rounded-lg px-3 py-1.5">
                  {t.stripeNotConfigured}
                </p>
              )}
            </div>

            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{t.selectPackHint}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              {packs.map((pack) => {
                const unitCost = (pack.amountEur / pack.credits).toFixed(3);
                const isSelected = selectedPackId === pack.id;
                const isBusy = selectedCheckoutPack === pack.id;
                return (
                  <div
                    key={pack.id}
                    className={`rounded-2xl p-6 flex flex-col justify-between gap-5 transition-all duration-150 ${
                      isSelected
                        ? 'bg-slate-50/80 dark:bg-blue-950/30 border-2 border-[#0D1321] dark:border-blue-500 ring-2 ring-[#0D1321]/10 dark:ring-blue-500/20'
                        : 'bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPackId(pack.id)}
                      aria-pressed={isSelected}
                      className="text-left space-y-5 flex-1 cursor-pointer focus:outline-none"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center justify-center w-4 h-4 rounded-full border shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-[#0D1321] dark:bg-blue-500 border-[#0D1321] dark:border-blue-500 text-white'
                                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                              }`}
                              aria-hidden="true"
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            {isSelected ? (
                              <span className="text-[11px] font-semibold text-[#0D1321] dark:text-blue-400 tracking-wide">
                                {t.selectedBadge}
                              </span>
                            ) : pack.popular ? (
                              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 tracking-wide">
                                {t.recommended}
                              </span>
                            ) : null}
                          </div>
                          <h3 className="text-base font-semibold font-display text-[#0D1321] dark:text-white">
                            {pack.name}
                          </h3>
                        </div>
                        <span className="text-xs font-mono font-semibold text-blue-700 dark:text-emerald-400 tabular-nums shrink-0">
                          {pack.credits.toLocaleString()} CR
                        </span>
                      </div>

                      <div className="pb-5 border-b border-slate-200/70 dark:border-slate-800 flex items-baseline justify-between gap-2">
                        <span className="text-3xl font-bold font-display text-[#0D1321] dark:text-white tabular-nums">
                          {pack.amountEur} €
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {t.perStandardMission} {unitCost} € / cr
                        </span>
                      </div>

                      <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                        <li className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.featureAccount}</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.featureConnectors}</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.featureHybridAi}</span>
                        </li>
                      </ul>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPackId(pack.id);
                        if (user) {
                          onStartCheckout(pack.id);
                        } else {
                          onGoogleConnect();
                        }
                      }}
                      disabled={isBusy}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-[#0D1321] text-white hover:bg-[#172138] dark:bg-blue-600 dark:hover:bg-blue-500'
                          : 'bg-slate-100 text-[#0D1321] hover:bg-slate-200 dark:bg-[#152036] dark:text-slate-100 dark:hover:bg-[#1D2B47]'
                      } disabled:opacity-50`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isBusy ? t.processing : t.payAndCreateBtn(pack.amountEur)}</span>
                      {!isBusy && <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />}
                    </button>
                  </div>
                );
              })}
            </div>

            {activePack && (
              <div className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#0D1321] dark:bg-blue-600 text-white shrink-0">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0D1321] dark:text-white">
                      {t.selectedBadge} · {activePack.name} ({activePack.credits.toLocaleString()} CR)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.footerNote}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => (user ? onStartCheckout(activePack.id) : onGoogleConnect())}
                  disabled={selectedCheckoutPack === activePack.id}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0D1321] hover:bg-[#172138] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {selectedCheckoutPack === activePack.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {selectedCheckoutPack === activePack.id
                      ? t.redirectingStripe
                      : t.payAndCreateBtn(activePack.amountEur)}
                  </span>
                  {selectedCheckoutPack !== activePack.id && (
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
