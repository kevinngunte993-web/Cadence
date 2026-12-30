import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Cpu,
  CreditCard,
  ExternalLink,
  Eye,
  History,
  Loader2,
  Receipt,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { BillingTranslations } from '../lib/billingI18n';
import { getLocaleForLanguage } from '../lib/i18n';
import type {
  AppLanguage,
  BillingPack,
  MissionRecord,
  PaymentRecord,
  PreferredAiTier,
  WalletSummary,
} from '../types';

interface BillingViewProps {
  language: AppLanguage;
  t: BillingTranslations['billing'];
  gateT: BillingTranslations['gate'];
  wallet: WalletSummary;
  trialCredits: number;
  isOwnerAdmin: boolean;
  stripeConfigured: boolean;
  openSourceAiConfigured: boolean;
  openSourceModel?: string;
  packs: BillingPack[];
  missions: MissionRecord[];
  payments: PaymentRecord[];
  selectedCheckoutPack: string | null;
  pendingCheckout: { sessionId: string; url: string } | null;
  verifyingPayment: boolean;
  updatingTier: boolean;
  error: string | null;
  onChangeTier: (tier: PreferredAiTier) => void;
  onStartCheckout: (packId: BillingPack['id']) => void;
  onVerifyCheckout: (sessionId: string) => void;
  onPreviewGate: () => void;
}

export function BillingView({
  language,
  t,
  gateT,
  wallet,
  trialCredits,
  isOwnerAdmin,
  stripeConfigured,
  openSourceAiConfigured,
  openSourceModel,
  packs,
  missions,
  payments,
  selectedCheckoutPack,
  pendingCheckout,
  verifyingPayment,
  updatingTier,
  error,
  onChangeTier,
  onStartCheckout,
  onVerifyCheckout,
  onPreviewGate,
}: BillingViewProps) {
  const [missionQuery, setMissionQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'standard' | 'pro'>('all');
  const [selectedPackId, setSelectedPackId] = useState<BillingPack['id']>(
    () => packs.find((p) => p.popular)?.id || packs[0]?.id || 'builder'
  );
  const activePack = packs.find((p) => p.id === selectedPackId) || packs[0];

  const locale = getLocaleForLanguage(language);
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  const filteredMissions = useMemo(() => {
    const q = missionQuery.trim().toLowerCase();
    return missions.filter((m) => {
      if (tierFilter !== 'all' && m.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        m.promptSummary.toLowerCase().includes(q) ||
        m.modelUsed.toLowerCase().includes(q)
      );
    });
  }, [missions, missionQuery, tierFilter]);

  const tierOptions: Array<{
    id: PreferredAiTier;
    title: string;
    desc: string;
    cost: string;
    icon: typeof Sparkles;
  }> = [
    { id: 'auto', title: t.tierAutoTitle, desc: t.tierAutoDesc, cost: '1–200 CR', icon: Sparkles },
    { id: 'open_source', title: t.tierOpenTitle, desc: t.tierOpenDesc, cost: '1+ CR', icon: Zap },
    { id: 'pro', title: t.tierProTitle, desc: t.tierProDesc, cost: '12–200 CR', icon: Cpu },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] dark:text-white font-display tracking-tight">
            {t.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
        </div>

        {isOwnerAdmin && (
          <button
            type="button"
            onClick={onPreviewGate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#11192D] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-[#17223B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.previewGateBtn}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 rounded-xl px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Unified KPI Strip (Single Surface, Hairline Divided) */}
      <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.balanceLabel}</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#0D1321] dark:text-blue-400 tabular-nums">
            {wallet.creditsBalance}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.spentLabel}</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#0D1321] dark:text-white tabular-nums">
            {wallet.totalCreditsSpent}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.planLabel}</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-display text-[#0D1321] dark:text-emerald-400 tracking-tight">
              {wallet.planId === 'trial' ? t.trialPlanName : wallet.planId.toUpperCase()}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {wallet.planId === 'trial'
                ? `${wallet.creditsBalance} / ${trialCredits} CR`
                : `+${wallet.totalCreditsPurchased} CR`}
            </span>
          </div>
        </div>
      </section>

      {/* Trial Conversion Prompt */}
      {wallet.planId === 'trial' && (
        <section
          className={`rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 ${
            wallet.creditsBalance === 0
              ? 'bg-red-50/60 dark:bg-red-950/30 border-red-200 dark:border-red-500/40'
              : wallet.creditsBalance <= 25
              ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/40'
              : 'bg-white dark:bg-[#0E1525] border-slate-200/90 dark:border-slate-800'
          }`}
        >
          <div className="space-y-2.5 flex-1 min-w-0">
            <p className="text-sm font-semibold font-display text-[#0D1321] dark:text-white">
              {wallet.creditsBalance === 0
                ? t.trialExhaustedTitle
                : t.trialActiveTitle(wallet.creditsBalance, trialCredits)}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {wallet.creditsBalance === 0
                ? t.trialExhaustedDesc
                : wallet.creditsBalance <= 25
                ? t.trialLowDesc
                : t.trialActiveDesc}
            </p>
            <div className="w-full max-w-md h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  wallet.creditsBalance === 0
                    ? 'bg-red-600 dark:bg-red-500'
                    : wallet.creditsBalance <= 25
                    ? 'bg-amber-600 dark:bg-amber-400'
                    : 'bg-[#0D1321] dark:bg-blue-500'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (wallet.creditsBalance / Math.max(1, trialCredits)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              document
                .getElementById('topup-packs')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.upgradeNowBtn}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Hybrid AI Router Selector */}
      <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">{t.routerTitle}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.routerSubtitle}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-400">
            {updatingTier && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500 dark:text-blue-400" />}
            <span>
              {openSourceAiConfigured && openSourceModel
                ? t.openSourceActive(openSourceModel)
                : t.openSourceFallbackNote}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {tierOptions.map((opt) => {
            const Icon = opt.icon;
            const selected = wallet.preferredTier === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTier(opt.id)}
                disabled={updatingTier}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                  selected
                    ? 'border-[#0D1321] bg-[#0D1321] text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-[#121B2E] text-[#0D1321] dark:text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} aria-hidden="true" />
                    <span>{opt.title}</span>
                  </span>
                  <span
                    className={`text-[11px] font-mono tabular-nums inline-flex items-center gap-1 ${
                      selected ? 'text-slate-200 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {opt.cost}
                    {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    selected ? 'text-slate-300 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pending Checkout Verification (iframe fallback) */}
      {pendingCheckout && (
        <section className="bg-white dark:bg-[#0E1525] border border-blue-200 dark:border-blue-500/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-xs font-semibold text-[#0D1321] dark:text-white">{gateT.stripeRedirectHint}</p>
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
              <span>{gateT.openStripeLink}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => onVerifyCheckout(pendingCheckout.sessionId)}
              disabled={verifyingPayment}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0D1321] dark:text-slate-100 bg-white dark:bg-[#141E33] border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {verifyingPayment && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{verifyingPayment ? gateT.verifying : gateT.verifyPaymentBtn}</span>
            </button>
          </div>
        </section>
      )}

      {/* Top Up Packs */}
      <section id="topup-packs" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0D1321] dark:text-white font-display">{t.topUpTitle}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.topUpSubtitle}</p>
          </div>
          {!stripeConfigured && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 rounded-lg px-3 py-1.5">
              {gateT.stripeNotConfigured}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {packs.map((pack) => {
            const isSelected = selectedPackId === pack.id;
            const isBusy = selectedCheckoutPack === pack.id;
            const perCredit = (pack.amountEur / pack.credits).toFixed(3);
            return (
              <div
                key={pack.id}
                className={`rounded-2xl p-5 flex flex-col justify-between gap-5 transition-all duration-150 ${
                  isSelected
                    ? 'bg-slate-50/80 dark:bg-blue-950/30 border-2 border-[#0D1321] dark:border-blue-500 ring-2 ring-[#0D1321]/10 dark:ring-blue-500/20'
                    : 'bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedPackId(pack.id)}
                  aria-pressed={isSelected}
                  className="text-left space-y-2.5 flex-1 cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 min-w-0">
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
                      <span className="text-sm font-semibold text-[#0D1321] dark:text-white font-display truncate">
                        {pack.name}
                      </span>
                    </span>
                    <span className="text-xs font-mono font-semibold text-blue-700 dark:text-emerald-400 tabular-nums shrink-0">
                      +{pack.credits.toLocaleString()} CR
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pt-1">
                    <p className="text-2xl font-bold text-[#0D1321] dark:text-white font-display tabular-nums">
                      {pack.amountEur} €
                    </p>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {isSelected ? gateT.selectedBadge : `${perCredit} € / cr`}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPackId(pack.id);
                    onStartCheckout(pack.id);
                  }}
                  disabled={isBusy}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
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
                  <span>{isBusy ? gateT.redirectingStripe : t.buyCreditsBtn(pack.amountEur)}</span>
                  {!isBusy && <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />}
                </button>
              </div>
            );
          })}
        </div>

        {activePack && (
          <div className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#0D1321] dark:bg-blue-600 text-white shrink-0">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <p className="text-xs font-semibold text-[#0D1321] dark:text-white truncate">
                {gateT.selectedBadge} · {activePack.name} (+{activePack.credits.toLocaleString()} CR)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartCheckout(activePack.id)}
              disabled={selectedCheckoutPack === activePack.id}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1321] hover:bg-[#172138] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {selectedCheckoutPack === activePack.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {selectedCheckoutPack === activePack.id
                  ? gateT.redirectingStripe
                  : t.buyCreditsBtn(activePack.amountEur)}
              </span>
              {selectedCheckoutPack !== activePack.id && (
                <ArrowUpRight className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </section>

      {/* Ledgers Grid: Missions (with Live Filter & Search) + Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Missions Ledger */}
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#0D1321] dark:text-blue-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">{t.missionsTitle}</h2>
            </div>

            {missions.length > 0 && (
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#131C31] rounded-lg">
                {(['all', 'standard', 'pro'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      tierFilter === tier
                        ? 'bg-white dark:bg-blue-600 text-[#0D1321] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white'
                    }`}
                  >
                    {tier === 'all' ? t.filterAll : tier === 'standard' ? t.filterStandard : t.filterPro}
                  </button>
                ))}
              </div>
            )}
          </div>

          {missions.length > 0 && (
            <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B111E]">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={missionQuery}
                  onChange={(e) => setMissionQuery(e.target.value)}
                  placeholder={t.missionsTitle}
                  aria-label={t.missionsTitle}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#11192D] text-[#0D1321] dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-[#0D1321] dark:focus:border-blue-500"
                />
              </div>
            </div>
          )}

          {filteredMissions.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">{t.missionsEmpty}</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {filteredMissions.map((m) => (
                <div
                  key={m.id}
                  className="px-5 py-3 flex items-start justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#0D1321] dark:text-slate-100 truncate">{m.promptSummary}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate font-mono tabular-nums">
                      {m.modelUsed} · {formatDate(m.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-[#0D1321] dark:text-blue-400 tabular-nums">
                      -{m.creditsCharged} CR
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{t.completed}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Payments Ledger */}
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0D1321] dark:text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">{t.paymentsTitle}</h2>
          </div>
          {payments.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">{t.paymentsEmpty}</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0D1321] dark:text-white uppercase">{p.packId}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {formatDate(p.createdAt)} · +{p.creditsGranted} {gateT.creditsUnit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-[#0D1321] dark:text-white tabular-nums">
                      {p.amountEur} €
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{t.paid}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
