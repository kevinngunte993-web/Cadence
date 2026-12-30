import { useMemo, useState } from 'react';
import {
  Activity,
  MessageSquare,
  Receipt,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { BillingTranslations } from '../lib/billingI18n';
import { getLocaleForLanguage } from '../lib/i18n';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type {
  AppLanguage,
  ConversationThread,
  MissionRecord,
  PaymentRecord,
  WorkspaceService,
} from '../types';

interface HistoryViewProps {
  language: AppLanguage;
  t: WorkspaceTranslations['history'];
  assistantT: WorkspaceTranslations['assistant'];
  billingT: BillingTranslations['billing'];
  gateT: BillingTranslations['gate'];
  missions: MissionRecord[];
  threads: ConversationThread[];
  payments: PaymentRecord[];
  onRerunPrompt: (prompt: string) => void;
  onOpenThread: (threadId: string) => void;
}

export function HistoryView({
  language,
  t,
  assistantT,
  billingT,
  gateT,
  missions,
  threads,
  payments,
  onRerunPrompt,
  onOpenThread,
}: HistoryViewProps) {
  const [activeTab, setActiveTab] = useState<'missions' | 'conversations' | 'payments'>('missions');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MissionRecord['status']>('all');
  const [serviceFilter, setServiceFilter] = useState<'all' | WorkspaceService>('all');

  const locale = getLocaleForLanguage(language);
  const q = searchQuery.trim().toLowerCase();

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filteredMissions = useMemo(() => {
    return missions.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (serviceFilter !== 'all' && !m.services.includes(serviceFilter)) return false;
      if (!q) return true;
      return (
        m.promptSummary.toLowerCase().includes(q) ||
        m.modelUsed.toLowerCase().includes(q) ||
        m.services.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [missions, statusFilter, serviceFilter, q]);

  const filteredThreads = useMemo(() => {
    if (!q) return threads;
    return threads.filter(
      (th) =>
        th.title.toLowerCase().includes(q) ||
        th.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, q]);

  const filteredPayments = useMemo(() => {
    if (!q) return payments;
    return payments.filter(
      (p) =>
        p.packId.toLowerCase().includes(q) ||
        p.stripeSessionId.toLowerCase().includes(q)
    );
  }, [payments, q]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] dark:text-white font-display tracking-tight">
          {t.title}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
      </div>

      {/* Category Tabs & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E1525] border border-transparent dark:border-slate-800 rounded-xl">
          {(
            [
              { id: 'missions', label: t.tabMissions, count: missions.length, icon: Activity },
              { id: 'conversations', label: t.tabConversations, count: threads.length, icon: MessageSquare },
              { id: 'payments', label: t.tabPayments, count: payments.length, icon: Receipt },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-blue-600 text-[#0D1321] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] opacity-75 tabular-nums">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative flex items-center w-full sm:w-72">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#0E1525] text-[#0D1321] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-[#0D1321] dark:focus:border-blue-500"
          />
        </div>
      </div>

      {/* Filters Row for Missions */}
      {activeTab === 'missions' && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E1525] border border-transparent dark:border-slate-800 rounded-xl">
            {(
              [
                { id: 'all', label: t.filterAll },
                { id: 'completed', label: t.filterCompleted },
                { id: 'pending_confirmation', label: t.filterPending },
                { id: 'failed', label: t.filterFailed },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === s.id
                    ? 'bg-white dark:bg-blue-600 text-[#0D1321] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E1525] border border-transparent dark:border-slate-800 rounded-xl">
            {(
              [
                { id: 'all', label: t.allServices },
                { id: 'vscode', label: 'VS Code' },
                { id: 'github', label: 'GitHub' },
                { id: 'vercel', label: 'Vercel' },
              ] as const
            ).map((svc) => (
              <button
                key={svc.id}
                type="button"
                onClick={() => setServiceFilter(svc.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  serviceFilter === svc.id
                    ? 'bg-white dark:bg-blue-600 text-[#0D1321] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white'
                }`}
              >
                {svc.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Missions Tab */}
      {activeTab === 'missions' && (
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          {filteredMissions.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t.emptyMissions}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMissions.map((m) => {
                const dotColor =
                  m.status === 'failed'
                    ? 'bg-red-500'
                    : m.status === 'pending_confirmation'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
                const statusLabel =
                  m.status === 'failed'
                    ? billingT.failed
                    : m.status === 'pending_confirmation'
                    ? billingT.pending
                    : billingT.completed;
                return (
                  <div
                    key={m.id}
                    className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-[#0D1321] dark:text-white truncate">
                        {m.promptSummary}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
                          <span className="font-sans font-medium">{statusLabel}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{m.modelUsed}</span>
                        {m.services.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="uppercase">{m.services.join(', ')}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatDate(m.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-xs font-mono font-semibold text-[#0D1321] dark:text-blue-400 tabular-nums">
                        -{m.creditsCharged} CR
                      </span>
                      <button
                        type="button"
                        onClick={() => onRerunPrompt(m.promptSummary)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#141E33] hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>{t.rerunPrompt}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Conversations Tab */}
      {activeTab === 'conversations' && (
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          {filteredThreads.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t.emptyConversations}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredThreads.map((th) => (
                <div
                  key={th.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0D1321] dark:text-white truncate">
                      {th.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {assistantT.messageCount(th.messages.length)} · {formatDate(th.updatedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenThread(th.id)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.openConversation}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          {filteredPayments.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t.emptyPayments}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPayments.map((p) => (
                <div
                  key={p.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0D1321] dark:text-white uppercase">
                      {p.packId}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {formatDate(p.createdAt)} · +{p.creditsGranted.toLocaleString()} {gateT.creditsUnit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-semibold text-[#0D1321] dark:text-white tabular-nums">
                      {p.amountEur} €
                    </p>
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {billingT.paid}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
