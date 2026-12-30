import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  GitBranch,
  History,
  MessageSquare,
  Paperclip,
  Rocket,
  Terminal,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BillingTranslations } from '../lib/billingI18n';
import { estimateMissionCost } from '../lib/creditPricing';
import { readAttachedFiles } from '../lib/conversations';
import { getLocaleForLanguage, type QuickWorkflowItem, type TranslationBundle } from '../lib/i18n';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type {
  AppLanguage,
  AppView,
  AttachedFileContext,
  ConversationThread,
  GitHubAuthStatus,
  MissionRecord,
  PendingAction,
  PreferredAiTier,
  VSCodeBridgeStatus,
  VercelAuthStatus,
  WalletSummary,
  WorkspaceBriefing,
} from '../types';

interface PendingActionItem {
  threadId: string;
  threadTitle: string;
  messageId: string;
  action: PendingAction;
}

interface DashboardViewProps {
  language: AppLanguage;
  user: User | null;
  wallet: WalletSummary;
  t: WorkspaceTranslations['dashboard'];
  assistantT: WorkspaceTranslations['assistant'];
  welcomeT: TranslationBundle['welcome'];
  billingChatT: BillingTranslations['chat'];
  billingT: BillingTranslations['billing'];
  workflows: QuickWorkflowItem[];
  missions: MissionRecord[];
  threads: ConversationThread[];
  pendingItems: PendingActionItem[];
  githubStatus: GitHubAuthStatus;
  vscodeStatus: VSCodeBridgeStatus;
  vercelStatus: VercelAuthStatus;
  briefing: WorkspaceBriefing | null;
  updatingTier: boolean;
  onChangeTier: (tier: PreferredAiTier) => void;
  onLaunchTask: (prompt: string, attachments?: AttachedFileContext[]) => void;
  onSelectThread: (threadId: string) => void;
  onNavigate: (view: AppView) => void;
  onGitHubConnect: () => void;
}

const WORKFLOW_ICONS = [Terminal, Code2, GitBranch, Rocket];
const WORKFLOW_COLORS = [
  'text-blue-600 dark:text-blue-400',
  'text-emerald-600 dark:text-emerald-400',
  'text-amber-600 dark:text-amber-400',
  'text-indigo-600 dark:text-indigo-400',
];

export function DashboardView({
  language,
  user,
  wallet,
  t,
  assistantT,
  welcomeT,
  billingChatT,
  billingT,
  workflows,
  missions,
  threads,
  pendingItems,
  githubStatus,
  vscodeStatus,
  vercelStatus,
  briefing,
  updatingTier,
  onChangeTier,
  onLaunchTask,
  onSelectThread,
  onNavigate,
  onGitHubConnect,
}: DashboardViewProps) {
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<AttachedFileContext[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const locale = getLocaleForLanguage(language);
  const firstName =
    user?.displayName?.split(/\s+/)[0] || user?.email?.split('@')[0] || '';

  const vscodeConnected = vscodeStatus.connected || githubStatus.connected;
  const vercelConnected = vercelStatus.connected || githubStatus.connected;
  const activeServicesCount = [
    githubStatus.connected,
    vscodeConnected,
    vercelConnected,
  ].filter(Boolean).length;

  const liveEst = estimateMissionCost(prompt, wallet.preferredTier || 'auto');

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAttachError(null);
    const { files: parsed, rejectedNames } = await readAttachedFiles(files, attachments.length);
    if (parsed.length > 0) {
      setAttachments((prev) => [...prev, ...parsed].slice(0, 4));
    }
    if (rejectedNames.length > 0) {
      setAttachError(assistantT.attachRejected(rejectedNames.join(', ')));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;
    onLaunchTask(trimmed, attachments);
    setPrompt('');
    setAttachments([]);
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 space-y-7">
      {/* Header Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0D1321] dark:text-white font-display tracking-tight">
            {t.greeting(firstName)}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('briefing')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0E1525] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-[#141E33] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{welcomeT.viewBriefing}</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Real System Alerts (Only shown when actionable) */}
      {(!githubStatus.connected || (wallet.planId === 'trial' && wallet.creditsBalance <= 25)) && (
        <div className="space-y-2.5">
          {!githubStatus.connected && (
            <div className="bg-white dark:bg-[#0E1525] border border-amber-200 dark:border-amber-500/35 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t.githubDisconnectedAlert}
                </p>
              </div>
              <button
                type="button"
                onClick={onGitHubConnect}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.connectNowBtn}</span>
              </button>
            </div>
          )}

          {wallet.planId === 'trial' && wallet.creditsBalance <= 25 && (
            <div className="bg-white dark:bg-[#0E1525] border border-red-200 dark:border-red-500/35 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t.trialLowAlert(wallet.creditsBalance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('billing')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{billingChatT.rechargeNowBtn}</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Central Immediate AI Task Launcher */}
      <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
            {t.commandTitle}
          </h2>
          <div
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#11192D] rounded-lg"
            role="group"
            aria-label={billingT.routerTitle}
          >
            {(['auto', 'open_source', 'pro'] as const).map((tier) => {
              const active = wallet.preferredTier === tier;
              const label = tier === 'auto' ? 'Auto' : tier === 'open_source' ? 'Eco 1+' : 'Pro 12+';
              return (
                <button
                  key={tier}
                  type="button"
                  disabled={updatingTier}
                  onClick={() => onChangeTier(tier)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-blue-600 text-[#0D1321] dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {attachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-slate-100 dark:bg-[#141E33] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <span className="truncate max-w-[160px]">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {attachError && (
            <p className="text-xs text-amber-700 dark:text-amber-300">{attachError}</p>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 bg-slate-50/90 dark:bg-[#11192D] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 focus-within:border-[#0D1321] dark:focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-[#141F36] transition-colors">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (prompt.trim()) {
                    onLaunchTask(prompt.trim(), attachments);
                    setPrompt('');
                    setAttachments([]);
                  }
                }
              }}
              placeholder={t.commandPlaceholder}
              className="flex-1 bg-transparent text-sm text-[#0D1321] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none focus:outline-none min-h-[44px]"
            />

            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFileChange(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center w-9 h-9 text-slate-500 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title={assistantT.attachFiles}
                aria-label={assistantT.attachFiles}
              >
                <Paperclip className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="submit"
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 hover:bg-[#172138] dark:hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{t.startTaskBtn}</span>
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {prompt.trim()
                ? `${billingChatT.complexityLabels[liveEst.level]} · ${billingChatT.estimatedDeduction(
                    liveEst.minCredits,
                    liveEst.maxCredits
                  )}`
                : billingChatT.idleDynamicNotice}
            </span>
            <span className="font-mono tabular-nums">{assistantT.attachHint}</span>
          </div>
        </form>

        {/* Quick Actions Strip */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {t.quickWorkflowsLabel}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {workflows.map((wf, idx) => {
              const Icon = WORKFLOW_ICONS[idx] || Terminal;
              const iconColor = WORKFLOW_COLORS[idx] || 'text-blue-600 dark:text-blue-400';
              const est = estimateMissionCost(wf.prompt, wallet.preferredTier || 'auto');
              return (
                <button
                  key={wf.title}
                  type="button"
                  onClick={() => onLaunchTask(wf.prompt)}
                  className="group text-left p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B111E] hover:border-[#0D1321]/30 dark:hover:border-blue-500/40 hover:bg-white dark:hover:bg-[#11192D] transition-colors space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} aria-hidden="true" />
                      <span className="truncate">{wf.serviceLabel}</span>
                    </span>
                    <span className="font-mono tabular-nums shrink-0 text-slate-500 dark:text-emerald-400">
                      {est.minCredits}–{est.maxCredits}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#0D1321] dark:text-white line-clamp-2 leading-snug">
                    {wf.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Unified 4-Column KPI Strip */}
      <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="p-4 sm:p-5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.kpiBalance}</p>
          <p className="mt-1.5 text-2xl font-bold font-display text-[#0D1321] dark:text-blue-400 tabular-nums">
            {wallet.creditsBalance}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="p-4 sm:p-5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.kpiCompleted}</p>
          <p className="mt-1.5 text-2xl font-bold font-display text-[#0D1321] dark:text-emerald-400 tabular-nums">
            {missions.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('briefing')}
          className="p-4 sm:p-5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.kpiPending}</p>
          <p
            className={`mt-1.5 text-2xl font-bold font-display tabular-nums ${
              pendingItems.length > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-[#0D1321] dark:text-white'
            }`}
          >
            {pendingItems.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('connections')}
          className="p-4 sm:p-5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.kpiServices}</p>
          <p className="mt-1.5 text-2xl font-bold font-display text-[#0D1321] dark:text-indigo-400 tabular-nums">
            {activeServicesCount} / 3
          </p>
        </button>
      </section>

      {/* Main 2-Column Operational Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left: Pending Approvals & Recent Executed Activity */}
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={`w-4 h-4 ${
                    pendingItems.length > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.pendingTitle}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {pendingItems.length}
              </span>
            </div>

            {pendingItems.length === 0 ? (
              <div className="px-5 py-5 flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{t.pendingEmpty}</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingItems.map((item) => (
                  <div
                    key={item.action.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                        <span className="font-medium text-amber-700 dark:text-amber-400 shrink-0">
                          {t.statusWaiting}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 uppercase">
                          {item.action.service}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#0D1321] dark:text-white mt-0.5 truncate">
                        {item.action.actionTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectThread(item.threadId)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.pendingJumpBtn}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.recentActivityTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                {t.viewAllHistory}
              </button>
            </div>

            {missions.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
                {t.recentActivityEmpty}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {missions.slice(0, 5).map((m) => {
                  const statusDot =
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
                      className="px-5 py-3 flex items-start justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#0D1321] dark:text-slate-100 truncate">
                          {m.promptSummary}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} aria-hidden="true" />
                          <span>{statusLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{m.modelUsed}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatTime(m.createdAt)}</span>
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-[#0D1321] dark:text-blue-400 tabular-nums shrink-0">
                        -{m.creditsCharged} CR
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Recent Conversations & Live Connectors Summary */}
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.recentThreadsTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                {assistantT.newConversation}
              </button>
            </div>

            {threads.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
                {t.recentThreadsEmpty}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {threads.slice(0, 5).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onSelectThread(th.id)}
                    className="w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#0D1321] dark:text-slate-100 truncate">
                        {th.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {assistantT.messageCount(th.messages.length)} · {formatTime(th.updatedAt)}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400 shrink-0">
                      {t.openThreadBtn}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                {welcomeT.workspaceConnected}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('connections')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                {t.alertsTitle.split('&')[0]}
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="font-medium text-slate-700 dark:text-slate-200">GitHub</span>
                <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      githubStatus.connected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-slate-600 dark:text-slate-300">
                    {githubStatus.connected
                      ? `@${githubStatus.user?.login || 'OK'} · ${
                          briefing?.github.repos.length ?? 0
                        } repos`
                      : welcomeT.notConnected}
                  </span>
                </span>
              </div>

              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="font-medium text-slate-700 dark:text-slate-200">VS Code · Terminal</span>
                <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      vscodeConnected ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-slate-600 dark:text-slate-300">
                    {vscodeConnected
                      ? briefing?.vscode.workspaceName || welcomeT.autoViaGithub
                      : welcomeT.offline}
                  </span>
                </span>
              </div>

              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="font-medium text-slate-700 dark:text-slate-200">Vercel</span>
                <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      vercelConnected ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-slate-600 dark:text-slate-300">
                    {vercelConnected
                      ? `${briefing?.vercel.projects.length ?? 0} projects`
                      : welcomeT.notConnected}
                  </span>
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
