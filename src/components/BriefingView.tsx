import { useMemo, useState } from 'react';
import {
  ExternalLink,
  GitBranch,
  MessageSquarePlus,
  RefreshCw,
  Rocket,
  Search,
  Terminal,
} from 'lucide-react';
import { getLocaleForLanguage, type TranslationBundle } from '../lib/i18n';
import type { AppLanguage, WorkspaceBriefing, WorkspaceService } from '../types';

interface BriefingViewProps {
  t: TranslationBundle['briefing'];
  language: AppLanguage;
  connectGithubLabel: string;
  briefing: WorkspaceBriefing | null;
  loading: boolean;
  onRefresh: () => void;
  onAskAssistant: (prompt: string) => void;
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
    <div className="divide-y divide-slate-100">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse">
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 bg-slate-200 rounded w-2/3" />
            <div className="h-3 bg-slate-100 rounded w-1/3" />
          </div>
          <div className="h-3 bg-slate-100 rounded w-14" />
        </div>
      ))}
    </div>
  );
}

export function BriefingView({
  t,
  language,
  connectGithubLabel,
  briefing,
  loading,
  onRefresh,
  onAskAssistant,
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] font-display tracking-tight">
            {t.title}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{t.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onAskAssistant(t.synthesizePrompt)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.synthesizeBtn}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t.refreshBtn}</span>
          </button>
        </div>
      </div>

      {/* Live 3-Column Engineering Telemetry Strip */}
      <section className="bg-white border border-slate-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.vscodeTitle}</p>
          <p
            className={`mt-1.5 text-lg font-bold font-display ${
              vscodeConnected ? 'text-emerald-700' : 'text-slate-500'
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
          <p className="text-xs text-slate-500">{t.githubTitle}</p>
          <p className="mt-1.5 text-xl font-bold font-display text-[#0D1321] tabular-nums">
            {githubConnected ? briefing?.github.repos.length ?? 0 : '—'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.vercelTitle}</p>
          <p className="mt-1.5 text-xl font-bold font-display text-[#0D1321] tabular-nums">
            {vercelConnected ? briefing?.vercel.projects.length ?? 0 : '—'}
          </p>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { id: 'all', label: 'All' },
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
                  ? 'bg-white text-[#0D1321] shadow-xs'
                  : 'text-slate-600 hover:text-[#0D1321]'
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
            placeholder="..."
            aria-label={t.title}
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D1321]"
          />
        </div>
      </div>

      {/* VS Code & Integrated Terminal */}
      {showSection('vscode') && (
        <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#0D1321]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#0D1321] font-display">{t.vscodeTitle}</h2>
            </div>
            <span
              className={`text-xs font-medium ${
                vscodeConnected ? 'text-emerald-700' : 'text-slate-500'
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
            <div className="p-6 text-sm text-slate-600 space-y-3">
              <p>{t.vscodeConnectFallback}</p>
              <button
                type="button"
                onClick={onGitHubConnect}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors cursor-pointer"
              >
                {t.configureBridgeBtn}
              </button>
            </div>
          ) : (
            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 min-w-[260px] text-xs">
                <div>
                  <p className="text-slate-500">{t.vscodeWorkspace}</p>
                  <p className="mt-1 font-mono font-semibold text-[#0D1321] truncate">
                    {briefing?.vscode.workspaceName || 'workspace'}
                  </p>
                  {briefing?.vscode.workspaceDir && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                      {briefing.vscode.workspaceDir}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-slate-500">{t.vscodeBranch}</p>
                  <p className="mt-1 font-mono font-semibold text-[#0D1321] truncate">
                    {briefing?.vscode.gitBranch || '—'}
                  </p>
                  {briefing?.vscode.gitRemote && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                      {briefing.vscode.gitRemote}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAskAssistant(t.vscodeInspectPrompt)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#0D1321]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0D1321] font-display">
                  {t.githubTitle}
                </h2>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {githubConnected ? t.reposCount(filteredRepos.length) : t.notConnected}
              </span>
            </div>

            {loading ? (
              <SectionSkeleton />
            ) : !githubConnected ? (
              <div className="p-6 text-sm text-slate-600 space-y-3">
                <p>{briefing?.github.error || t.githubConnectFallback}</p>
                <button
                  type="button"
                  onClick={onGitHubConnect}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors cursor-pointer"
                >
                  {connectGithubLabel}
                </button>
              </div>
            ) : filteredRepos.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">{t.githubEmpty}</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredRepos.map((repo) => (
                  <div
                    key={repo.fullName}
                    className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{repo.fullName}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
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
                        className="text-xs font-medium text-slate-600 hover:text-[#0D1321] cursor-pointer"
                      >
                        {t.explore}
                      </button>
                      <a
                        href={repo.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1"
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
          <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-[#0D1321]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0D1321] font-display">
                  {t.vercelTitle}
                </h2>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {vercelConnected ? t.projectsCount(filteredProjects.length) : t.notConnected}
              </span>
            </div>

            {loading ? (
              <SectionSkeleton />
            ) : !vercelConnected ? (
              <div className="p-6 text-sm text-slate-600 space-y-3">
                <p>{briefing?.vercel.error || t.vercelConnectFallback}</p>
                <button
                  type="button"
                  onClick={githubConnected ? onOpenConnections : onGitHubConnect}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors cursor-pointer"
                >
                  {t.vercelConnectBtn}
                </button>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="p-6 text-sm text-slate-600 space-y-3">
                <p>{vercelAutoMode ? t.vercelAutoEmpty : t.vercelEmpty}</p>
                {vercelAutoMode && (
                  <button
                    type="button"
                    onClick={() => onAskAssistant(t.vercelAutoDeployPrompt)}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] transition-colors cursor-pointer"
                  >
                    {t.deployBtn}
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredProjects.map((project) => (
                  <div
                    key={project.id}
                    className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{project.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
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
                        className="text-xs font-medium text-slate-600 hover:text-[#0D1321] cursor-pointer"
                      >
                        {t.deployBtn}
                      </button>
                      {project.latestUrl && (
                        <a
                          href={project.latestUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1"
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
