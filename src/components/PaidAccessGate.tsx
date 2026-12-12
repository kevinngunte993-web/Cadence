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

interface PaidAccessGateProps {
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  languageAria: string;
  languageMenuLabel: string;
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
    <div className="min-h-screen cadence-grid-bg text-[#0D1321] flex flex-col">
      {/* Top Header */}
      <header className="relative z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-8 flex items-center shrink-0">
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-8">
          <div className="flex items-center min-w-0 shrink-0">
            <BrandLogo variant="horizontal" markClassName="w-8 h-8 rounded-lg" />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingZip}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {downloadingZip ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>Code (.zip)</span>
              </button>
            )}
            {alreadyPaid && onReturnToWorkspace && (
              <button
                type="button"
                onClick={onReturnToWorkspace}
                className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-medium text-[#0D1321] bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.backToWorkspaceBtn}</span>
              </button>
            )}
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
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              {zipError}
            </div>
          )}
          {/* Split Hero & Identity Activation Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] items-stretch gap-8">
            {/* Left Column: Editorial Positioning & Credit Mechanics */}
            <div className="flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-xs font-medium text-blue-600 tracking-wide">
                  {t.badgeLabel}
                </p>
                <h1
                  className="font-semibold font-display tracking-tight text-[#0D1321] leading-[1.12]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
                >
                  {t.headline}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  {t.subtitle}
                </p>
              </div>

              {/* Clean Hairline-Divided Mechanism Rules */}
              <div className="border-t border-b border-slate-200/90 divide-y divide-slate-200/80 bg-white/70">
                <div className="py-3 px-4 flex items-center justify-between gap-4 text-xs">
                  <span className="text-slate-700 font-medium">{t.pricingRule1}</span>
                  <span className="font-mono font-semibold text-[#0D1321] tabular-nums shrink-0">
                    1–2 CR
                  </span>
                </div>
                <div className="py-3 px-4 flex items-center justify-between gap-4 text-xs">
                  <span className="text-slate-700 font-medium">{t.pricingRule2}</span>
                  <span className="font-mono font-semibold text-blue-600 tabular-nums shrink-0">
                    3–9 CR
                  </span>
                </div>
                <div className="py-3 px-4 flex items-center justify-between gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>{t.featureConnectors}</span>
                  </span>
                  <span className="font-mono text-emerald-700 shrink-0">OAuth 2.0</span>
                </div>
              </div>
            </div>

            {/* Right Column: Step 1 Identity Card & Owner Fast-Path */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold font-display text-[#0D1321]">
                    {t.step1Title}
                  </h2>
                  {user && (
                    <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                      {t.signedInAs.replace(/:\s*$/, '')}
                    </span>
                  )}
                </div>

                {user ? (
                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0D1321] truncate">
                          {user.displayName || user.email}
                        </p>
                        <p className="text-xs text-slate-500 font-mono truncate">{user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.switchAccount}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-slate-100 pt-4 space-y-4">
                    <p className="text-xs text-slate-600 leading-relaxed">{t.step1Desc}</p>
                    <GoogleSignInButton
                      onClick={onGoogleConnect}
                      disabled={authLoading}
                      label={authLoading ? connectingLabel : signInLabel}
                    />
                  </div>
                )}
              </div>

              {!alreadyPaid && !trialClaimed ? (
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold font-display text-[#0D1321]">
                      {t.trialBannerTitle(trialCredits)}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {t.trialBannerDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onStartTrial}
                    disabled={activatingTrial || authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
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
                  <p className="text-[11px] text-slate-500">{t.trialNoCardRequired}</p>
                </div>
              ) : !alreadyPaid && trialClaimed ? (
                <div className="border-t border-slate-200 pt-4">
                  <p className="text-xs text-amber-800 leading-relaxed">
                    {t.trialAlreadyUsedNote}
                  </p>
                </div>
              ) : null}

              {user && isOwnerAdmin && !alreadyPaid ? (
                <div className="border-t border-slate-200 pt-4 space-y-2.5">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold font-display text-[#0D1321]">
                      {t.ownerDetectedTitle}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {t.ownerDetectedDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onActivateOwner}
                    disabled={activatingOwner}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0D1321] bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {activatingOwner && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>{t.ownerActivateBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 flex items-center justify-between gap-2">
                  <span>{t.footerNote}</span>
                  <span className="font-mono text-slate-400 shrink-0">EUR</span>
                </div>
              )}
            </div>
          </div>

          {cancelledNotice && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
              {t.checkoutCancelled}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Pending Stripe Payment Verification Panel */}
          {pendingCheckout && (
            <section className="bg-white border border-blue-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-xs font-semibold text-[#0D1321]">{t.stripeRedirectHint}</p>
                <p className="text-[11px] font-mono text-blue-700 break-all">
                  {pendingCheckout.sessionId}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={pendingCheckout.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t.openStripeLink}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => onVerifyCheckout(pendingCheckout.sessionId)}
                  disabled={verifyingPayment}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0D1321] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                <h2 className="text-lg font-semibold font-display text-[#0D1321]">
                  {t.step2Title}
                </h2>
                <p className="text-xs text-slate-600 max-w-2xl">{t.step2Desc}</p>
              </div>
              {!stripeConfigured && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                  {t.stripeNotConfigured}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              {packs.map((pack) => {
                const unitCost = (pack.amountEur / pack.credits).toFixed(2);
                const isBusy = selectedCheckoutPack === pack.id;
                return (
                  <div
                    key={pack.id}
                    className={`bg-white rounded-2xl p-6 flex flex-col justify-between gap-6 transition-transform duration-150 ${
                      pack.popular
                        ? 'border-2 border-[#0D1321]'
                        : 'border border-slate-200/90'
                    }`}
                  >
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          {pack.popular && (
                            <p className="text-[11px] font-semibold text-blue-600 tracking-wide">
                              {t.recommended}
                            </p>
                          )}
                          <h3 className="text-base font-semibold font-display text-[#0D1321]">
                            {pack.name}
                          </h3>
                        </div>
                        <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                          {pack.credits} CR
                        </span>
                      </div>

                      <div className="pb-5 border-b border-slate-100 flex items-baseline justify-between gap-2">
                        <span className="text-3xl font-bold font-display text-[#0D1321] tabular-nums">
                          {pack.amountEur} €
                        </span>
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          {t.perStandardMission} {unitCost} € / cr
                        </span>
                      </div>

                      <ul className="space-y-2.5 text-xs text-slate-600">
                        <li className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.featureAccount}</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.featureConnectors}</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{t.featureHybridAi}</span>
                        </li>
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => (user ? onStartCheckout(pack.id) : onGoogleConnect())}
                      disabled={isBusy}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                        pack.popular
                          ? 'bg-[#0D1321] text-white hover:bg-[#172138]'
                          : 'bg-slate-100 text-[#0D1321] hover:bg-slate-200'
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
          </section>
        </div>
      </main>
    </div>
  );
}
