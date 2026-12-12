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
    { id: 'auto', title: t.tierAutoTitle, desc: t.tierAutoDesc, cost: '1–9 CR', icon: Sparkles },
    { id: 'open_source', title: t.tierOpenTitle, desc: t.tierOpenDesc, cost: '1+ CR', icon: Zap },
    { id: 'pro', title: t.tierProTitle, desc: t.tierProDesc, cost: '2–9 CR', icon: Cpu },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] font-display tracking-tight">
            {t.title}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{t.subtitle}</p>
        </div>

        {isOwnerAdmin && (
          <button
            type="button"
            onClick={onPreviewGate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.previewGateBtn}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Unified KPI Strip (Single Surface, Hairline Divided) */}
      <section className="bg-white border border-slate-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 overflow-hidden">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">{t.balanceLabel}</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#0D1321] tabular-nums">
            {wallet.creditsBalance}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">{t.spentLabel}</p>
          <p className="mt-2 text-3xl font-bold font-display text-[#0D1321] tabular-nums">
            {wallet.totalCreditsSpent}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">{t.planLabel}</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-display text-[#0D1321] tracking-tight">
              {wallet.planId === 'trial' ? t.trialPlanName : wallet.planId.toUpperCase()}
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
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
              ? 'bg-red-50/60 border-red-200'
              : wallet.creditsBalance <= 4
              ? 'bg-amber-50/60 border-amber-200'
              : 'bg-white border-slate-200/90'
          }`}
        >
          <div className="space-y-2.5 flex-1 min-w-0">
            <p className="text-sm font-semibold font-display text-[#0D1321]">
              {wallet.creditsBalance === 0
                ? t.trialExhaustedTitle
                : t.trialActiveTitle(wallet.creditsBalance, trialCredits)}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              {wallet.creditsBalance === 0
                ? t.trialExhaustedDesc
                : wallet.creditsBalance <= 4
                ? t.trialLowDesc
                : t.trialActiveDesc}
            </p>
            <div className="w-full max-w-md h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  wallet.creditsBalance === 0
                    ? 'bg-red-600'
                    : wallet.creditsBalance <= 4
                    ? 'bg-amber-600'
                    : 'bg-[#0D1321]'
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
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.upgradeNowBtn}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Hybrid AI Router Selector */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0D1321] font-display">{t.routerTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.routerSubtitle}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-600">
            {updatingTier && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />}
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
                    ? 'border-[#0D1321] bg-[#0D1321] text-white'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-[#0D1321]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold">
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{opt.title}</span>
                  </span>
                  <span
                    className={`text-[11px] font-mono tabular-nums inline-flex items-center gap-1 ${
                      selected ? 'text-slate-200' : 'text-slate-500'
                    }`}
                  >
                    {opt.cost}
                    {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    selected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pending Checkout Verification */}
      {pendingCheckout && (
        <section className="bg-white border border-blue-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-xs font-semibold text-[#0D1321]">{gateT.stripeRedirectHint}</p>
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
              <span>{gateT.openStripeLink}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => onVerifyCheckout(pendingCheckout.sessionId)}
              disabled={verifyingPayment}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0D1321] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            <h2 className="text-base font-semibold text-[#0D1321] font-display">{t.topUpTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.topUpSubtitle}</p>
          </div>
          {!stripeConfigured && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
              {gateT.stripeNotConfigured}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {packs.map((pack) => {
            const isBusy = selectedCheckoutPack === pack.id;
            const perCredit = (pack.amountEur / pack.credits).toFixed(2);
            return (
              <div
                key={pack.id}
                className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0D1321] font-display">{pack.name}</p>
                    <span className="text-xs font-mono font-semibold text-blue-600 tabular-nums">
                      +{pack.credits} CR
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-2xl font-bold text-[#0D1321] font-display tabular-nums">
                      {pack.amountEur} €
                    </p>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {perCredit} € / cr
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartCheckout(pack.id)}
                  disabled={isBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isBusy ? gateT.processing : t.buyCreditsBtn(pack.amountEur)}</span>
                  {!isBusy && <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ledgers Grid: Missions (with Live Filter & Search) + Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Missions Ledger */}
        <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#0D1321]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#0D1321] font-display">{t.missionsTitle}</h2>
            </div>

            {missions.length > 0 && (
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                {(['all', 'standard', 'pro'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      tierFilter === tier
                        ? 'bg-white text-[#0D1321] shadow-xs'
                        : 'text-slate-600 hover:text-[#0D1321]'
                    }`}
                  >
                    {tier === 'all' ? t.filterAll : tier === 'standard' ? t.filterStandard : t.filterPro}
                  </button>
                ))}
              </div>
            )}
          </div>

          {missions.length > 0 && (
            <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/50">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={missionQuery}
                  onChange={(e) => setMissionQuery(e.target.value)}
                  placeholder="..."
                  aria-label={t.missionsTitle}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0D1321]"
                />
              </div>
            </div>
          )}

          {filteredMissions.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">{t.missionsEmpty}</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {filteredMissions.map((m) => (
                <div
                  key={m.id}
                  className="px-5 py-3 flex items-start justify-between gap-3 text-xs hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#0D1321] truncate">{m.promptSummary}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate font-mono tabular-nums">
                      {m.modelUsed} · {formatDate(m.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-[#0D1321] tabular-nums">
                      -{m.creditsCharged} CR
                    </p>
                    <p className="text-[11px] text-emerald-700">{t.completed}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Payments Ledger */}
        <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0D1321]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#0D1321] font-display">{t.paymentsTitle}</h2>
          </div>
          {payments.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">{t.paymentsEmpty}</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0D1321] uppercase">{p.packId}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      {formatDate(p.createdAt)} · +{p.creditsGranted} {gateT.creditsUnit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-[#0D1321] tabular-nums">
                      {p.amountEur} €
                    </p>
                    <p className="text-[11px] text-emerald-700">{t.paid}</p>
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
