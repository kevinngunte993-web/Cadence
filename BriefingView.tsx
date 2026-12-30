import { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  MessageSquarePlus,
  RefreshCw,
  Rocket,
  Search,
  Terminal,
} from 'lucide-react';
import { getLocaleForLanguage, type TranslationBundle } from '../lib/i18n';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type {
  AppLanguage,
  PendingAction,
  PreferredAiTier,
  WorkspaceBriefing,
  WorkspaceService,
} from '../types';

interface BriefingPendingItem {
  threadId: string;
  threadTitle: string;
  action: PendingAction;
}

interface BriefingViewProps {
  t: TranslationBundle['briefing'];
  agentsT?: WorkspaceTranslations['briefingAgents'];
  language: AppLanguage;
  connectGithubLabel: string;
  briefing: WorkspaceBriefing | null;
  loading: boolean;
  isThinking?: boolean;
  preferredTier?: PreferredAiTier;
  pendingItems?: BriefingPendingItem[];
  allFilterLabel?: string;
  searchPlaceholder?: string;
  onRefresh: () => void;
  onAskAssistant: (prompt: string) => void;
  onSelectThread?: (threadId: string) => void;
  onGitHubConnect: () => void;
  onOpenConnections: () => void;
}

function formatDateTime(iso: string, locale: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (iso.length <= 10) {
    return d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: 'short' });
  }
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SectionSkeleton() {
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse">
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
            <div className="h-3 bg-slate-100 dark:bg-slate-800/60 rounded w-1/3" />
          </div>
          <div className="h-3 bg-slate-100 dark:bg-slate-800/60 rounded w-14" />
        </div>
      ))}
    </div>
  );
}

export function BriefingView({
  t,
  agentsT,
  language,
  connectGithubLabel,
  briefing,
  loading,
  isThinking = false,
  preferredTier = 'auto',
  pendingItems = [],
  allFilterLabel = 'All',
  searchPlaceholder,
  onRefresh,
  onAskAssistant,
  onSelectThread,
  onGitHubConnect,
  onOpenConnections,
}: BriefingViewProps) {
  const [serviceFilter, setServiceFilter] = useState<'all' | WorkspaceService>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const locale = getLocaleForLanguage(language);
  const q = searchQuery.trim().toLowerCase();

  const filteredRepos = useMemo(() => {
    const repos = briefing?.github.repos || [];
    if (!q) return repos;
    return repos.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.defaultBranch.toLowerCase().includes(q)
    );
  }, [briefing?.github.repos, q]);

  const filteredProjects = useMemo(() => {
    const projects = briefing?.vercel.projects || [];
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.gitRepo || '').toLowerCase().includes(q) ||
        (p.framework || '').toLowerCase().includes(q)
    );
  }, [briefing?.vercel.projects, q]);

  const showSection = (service: WorkspaceService) =>
    serviceFilter === 'all' || serviceFilter === service;

  const vscodeConnected = Boolean(briefing?.vscode.connected);
  const vscodeAutoMode = briefing?.vscode.mode === 'github_auto';
  const githubConnected = Boolean(briefing?.github.connected);
  const vercelConnected = Boolean(briefing?.vercel.connected);
  const vercelAutoMode = briefing?.vercel.source === 'github_auto';

  const agentDotClass = isThinking
    ? 'bg-blue-500'
    : pendingItems.length > 0
    ? 'bg-amber-500'
    : 'bg-emerald-500';
  const agentStatusText = isThinking
    ? agentsT?.statusRunning || 'Running'
    : pendingItems.length > 0
    ? agentsT?.statusWaiting || 'Waiting'
    : agentsT?.statusOperational || 'Operational';
  const agentTextClass = isThinking
    ? 'text-blue-700 dark:text-blue-400'
    : pendingItems.length > 0
    ? 'text-amber-700 dark:text-amber-400'
    : 'text-emerald-700 dark:text-emerald-400';

  const githubHasError = Boolean(briefing?.github.error && !githubConnected);
  const vercelHasError = Boolean(briefing?.vercel.error && !vercelConnected);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] dark:text-white font-display tracking-tight">
            {t.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onAskAssistant(t.synthesizePrompt)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.synthesizeBtn}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#11192D] border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-[#17223B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t.refreshBtn}</span>
          </button>
        </div>
      </div>

      {/* Agents & Active Tasks Supervision Panel */}
      {agentsT && (
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                {agentsT.agentsSectionTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {agentsT.agentsSectionSubtitle}
              </p>
            </div>
            <span className={`inline-flex items-center gap-2 text-xs font-medium ${agentTextClass}`}>
              <span className={`w-2 h-2 rounded-full ${agentDotClass}`} aria-hidden="true" />
              <span>{agentStatusText}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800">
            {/* Active Cadence Agent & Connectors */}
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#141E33] flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-[#0D1321] dark:text-blue-400" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                      {agentsT.primaryAgentTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {agentsT.primaryAgentDesc}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0 uppercase">
                  {preferredTier === 'open_source' ? 'Eco' : preferredTier === 'pro' ? 'Pro' : 'Auto'}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {agentsT.connectorStatusTitle}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      name: 'VS Code',
                      connected: vscodeConnected,
                      hasError: false,
                    },
                    {
                      name: 'GitHub',
                      connected: githubConnected,
                      hasError: githubHasError,
                    },
                    {
                      name: 'Vercel',
                      connected: vercelConnected,
                      hasError: vercelHasError,
                    },
                  ].map((conn) => {
                    const dot = conn.hasError
                      ? 'bg-red-500'
                      : conn.connected
                      ? 'bg-emerald-500'
                      : 'bg-amber-500';
                    const label = conn.hasError
                      ? agentsT.statusError
                      : conn.connected
                      ? agentsT.statusOperational
                      : agentsT.statusOffline;
                    return (
                      <div
                        key={conn.name}
                        className="px-3 py-2 rounded-xl bg-slate-50/70 dark:bg-[#0B111E] border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-200">{conn.name}</span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />
                          <span>{label}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Queued Interventions */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0D1321] dark:text-white font-display">
                  {agentsT.pendingQueueTitle}
                </p>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {pendingItems.length}
                </span>
              </div>

              {pendingItems.length === 0 ? (
                <div className="py-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{agentsT.pendingQueueEmpty}</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/70 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-[#0B111E]">
                  {pendingItems.map((item) => (
                    <div
                      key={item.action.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                          <span>{agentsT.statusWaiting}</span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="font-mono uppercase text-slate-500 dark:text-slate-400">
                            {item.action.service}
                          </span>
                        </div>
                        <p className="font-medium text-[#0D1321] dark:text-white truncate mt-0.5">
                          {item.action.actionTitle}
                        </p>
                      </div>
                      {onSelectThread && (
                        <button
                          type="button"
                          onClick={() => onSelectThread(item.threadId)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {agentsT.goToAction}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Live 3-Column Engineering Telemetry Strip */}
      <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.vscodeTitle}</p>
          <p
            className={`mt-1.5 text-lg font-bold font-display ${
              vscodeConnected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {vscodeConnected
              ? vscodeAutoMode
                ? t.vscodeAutoMode
                : t.vscodeOnline
              : t.vscodeOffline}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.githubTitle}</p>
          <p className="mt-1.5 text-xl font-bold font-display text-[#0D1321] dark:text-blue-400 tabular-nums">
            {githubConnected ? briefing?.github.repos.length ?? 0 : '—'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.vercelTitle}</p>
          <p className="mt-1.5 text-xl font-bold font-display text-[#0D1321] dark:text-indigo-400 tabular-nums">
            {vercelConnected ? briefing?.vercel.projects.length ?? 0 : '—'}
          </p>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E1525] border border-transparent dark:border-slate-800 rounded-xl">
          {(
            [
              { id: 'all', label: allFilterLabel },
              { id: 'vscode', label: 'VS Code' },
              { id: 'github', label: 'GitHub' },
              { id: 'vercel', label: 'Vercel' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setServiceFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                serviceFilter === item.id
                  ? 'bg-white dark:bg-blue-600 text-[#0D1321] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative flex items-center w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={searchPlaceholder || t.title}
            aria-label={t.title}
            className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#0E1525] text-[#0D1321] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-[#0D1321] dark:focus:border-blue-500"
          />
        </div>
      </div>

      {/* VS Code & Integrated Terminal */}
      {showSection('vscode') && (
        <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#0D1321] dark:text-blue-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">{t.vscodeTitle}</h2>
            </div>
            <span
              className={`text-xs font-medium ${
                vscodeConnected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {vscodeConnected
                ? vscodeAutoMode
                  ? t.vscodeAutoMode
                  : t.vscodeOnline
                : t.vscodeOffline}
            </span>
          </div>

          {loading ? (
            <SectionSkeleton />
          ) : !vscodeConnected ? (
            <div className="p-6 text-sm text-slate-600 dark:text-slate-300 space-y-3">
              <p>{t.vscodeConnectFallback}</p>
              <button
                type="button"
                onClick={onGitHubConnect}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors cursor-pointer"
              >
                {t.configureBridgeBtn}
              </button>
            </div>
          ) : (
            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 min-w-[260px] text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">{t.vscodeWorkspace}</p>
                  <p className="mt-1 font-mono font-semibold text-[#0D1321] dark:text-white truncate">
                    {briefing?.vscode.workspaceName || 'workspace'}
                  </p>
                  {briefing?.vscode.workspaceDir && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {briefing.vscode.workspaceDir}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">{t.vscodeBranch}</p>
                  <p className="mt-1 font-mono font-semibold text-[#0D1321] dark:text-emerald-400 truncate">
                    {briefing?.vscode.gitBranch || '—'}
                  </p>
                  {briefing?.vscode.gitRemote && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {briefing.vscode.gitRemote}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAskAssistant(t.vscodeInspectPrompt)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.vscodeInspectBtn}
              </button>
            </div>
          )}
        </section>
      )}

      <div
        className={`grid grid-cols-1 gap-6 ${
          serviceFilter === 'all' ? 'lg:grid-cols-2' : ''
        }`}
      >
        {/* GitHub Repositories */}
        {showSection('github') && (
          <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#0D1321] dark:text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.githubTitle}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {githubConnected ? t.reposCount(filteredRepos.length) : t.notConnected}
              </span>
            </div>

            {loading ? (
              <SectionSkeleton />
            ) : !githubConnected ? (
              <div className="p-6 text-sm text-slate-600 dark:text-slate-300 space-y-3">
                <p>{briefing?.github.error || t.githubConnectFallback}</p>
                <button
                  type="button"
                  onClick={onGitHubConnect}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  {connectGithubLabel}
                </button>
              </div>
            ) : filteredRepos.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 dark:text-slate-400">{t.githubEmpty}</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRepos.map((repo) => (
                  <div
                    key={repo.fullName}
                    className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{repo.fullName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                        {repo.private ? t.privateRepo : t.publicRepo} · {t.branch}{' '}
                        {repo.defaultBranch} · {t.updatedOn} {formatDateTime(repo.updatedAt, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onAskAssistant(
                            t.explorePrompt(repo.fullName, repo.owner, repo.name, repo.defaultBranch)
                          )
                        }
                        className="text-xs font-medium text-slate-600 dark:text-blue-400 hover:text-[#0D1321] dark:hover:text-blue-300 cursor-pointer"
                      >
                        {t.explore}
                      </button>
                      <a
                        href={repo.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1"
                        aria-label={`${t.open} ${repo.fullName}`}
                      >
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Vercel Projects & Deployments */}
        {showSection('vercel') && (
          <section className="bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-[#0D1321] dark:text-indigo-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0D1321] dark:text-white font-display">
                  {t.vercelTitle}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {vercelConnected ? t.projectsCount(filteredProjects.length) : t.notConnected}
              </span>
            </div>

            {loading ? (
              <SectionSkeleton />
            ) : !vercelConnected ? (
              <div className="p-6 text-sm text-slate-600 dark:text-slate-300 space-y-3">
                <p>{briefing?.vercel.error || t.vercelConnectFallback}</p>
                <button
                  type="button"
                  onClick={githubConnected ? onOpenConnections : onGitHubConnect}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  {t.vercelConnectBtn}
                </button>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="p-6 text-sm text-slate-600 dark:text-slate-300 space-y-3">
                <p>{vercelAutoMode ? t.vercelAutoEmpty : t.vercelEmpty}</p>
                {vercelAutoMode && (
                  <button
                    type="button"
                    onClick={() => onAskAssistant(t.vercelAutoDeployPrompt)}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-xl hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors cursor-pointer"
                  >
                    {t.deployBtn}
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProjects.map((project) => (
                  <div
                    key={project.id}
                    className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{project.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                        {project.framework ? `${project.framework} · ` : ''}
                        {project.gitRepo ? `${t.linkedRepo}: ${project.gitRepo} · ` : ''}
                        {project.readyState ? `${t.latestState}: ${project.readyState} · ` : ''}
                        {t.updatedOn} {formatDateTime(project.updatedAt, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onAskAssistant(t.deployPrompt(project.name, project.gitRepo))
                        }
                        className="text-xs font-medium text-slate-600 dark:text-blue-400 hover:text-[#0D1321] dark:hover:text-blue-300 cursor-pointer"
                      >
                        {t.deployBtn}
                      </button>
                      {project.latestUrl && (
                        <a
                          href={project.latestUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1"
                          aria-label={`${t.open} ${project.name}`}
                        >
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
