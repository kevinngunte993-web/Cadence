import {
  Activity,
  Bot,
  Coins,
  Download,
  Home,
  Link2,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type {
  AppView,
  ConversationThread,
  GitHubAuthStatus,
  VSCodeBridgeStatus,
  VercelAuthStatus,
  WalletSummary,
} from '../types';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeView: AppView;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectView: (view: AppView) => void;
  onNewConversation: () => void;
  onOpenCommandPalette: () => void;
  threads: ConversationThread[];
  activeThreadId: string;
  onSelectThread: (threadId: string) => void;
  t: WorkspaceTranslations['sidebar'];
  navLabels: {
    closeMenu: string;
    backToAssistant: string;
    downloadZip: string;
  };
  googleUser: User | null;
  wallet: WalletSummary;
  githubStatus: GitHubAuthStatus;
  vscodeStatus: VSCodeBridgeStatus;
  vercelStatus: VercelAuthStatus;
  downloadingZip: boolean;
  onDownloadZip: () => void;
}

export function Sidebar({
  activeView,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onSelectView,
  onNewConversation,
  onOpenCommandPalette,
  threads,
  activeThreadId,
  onSelectThread,
  t,
  navLabels,
  googleUser,
  wallet,
  githubStatus,
  vscodeStatus,
  vercelStatus,
  downloadingZip,
  onDownloadZip,
}: SidebarProps) {
  const navItems: Array<{
    id: AppView;
    label: string;
    icon: typeof Home;
    badge?: string | number;
  }> = [
    { id: 'dashboard', label: t.dashboard, icon: Home },
    { id: 'assistant', label: t.assistant, icon: MessageSquare },
    { id: 'briefing', label: t.agentsAndTools, icon: Bot },
    { id: 'history', label: t.history, icon: Activity },
    { id: 'connections', label: t.connections, icon: Link2 },
    { id: 'billing', label: t.billing, icon: Coins, badge: wallet.creditsBalance },
  ];

  const vscodeActive = vscodeStatus.connected || githubStatus.connected;
  const vercelActive = vercelStatus.connected || githubStatus.connected;
  const connectedCount = [githubStatus.connected, vscodeActive, vercelActive].filter(Boolean).length;

  const displayName = googleUser?.displayName || googleUser?.email?.split('@')[0] || 'Cadence';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 dark:bg-black/70 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col justify-between bg-white dark:bg-[#0B111E] border-r border-slate-200/90 dark:border-slate-800/90 transition-[transform,width] duration-200 ease-out ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-[268px]'
        } w-[272px] ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand + Collapse Header */}
          <div
            className={`border-b border-slate-200/80 dark:border-slate-800/80 flex items-center shrink-0 ${
              collapsed
                ? 'h-16 px-4 justify-between lg:h-auto lg:py-2.5 lg:px-2 lg:flex-col lg:gap-1.5'
                : 'h-16 px-4 justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onSelectView('dashboard');
                onCloseMobile();
              }}
              className="flex items-center min-w-0 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-lg cursor-pointer"
              aria-label={navLabels.backToAssistant}
            >
              {collapsed ? (
                <BrandLogo variant="mark" markClassName="w-8 h-8 rounded-lg" />
              ) : (
                <BrandLogo variant="horizontal" markClassName="w-8 h-8 rounded-lg" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 text-slate-400 hover:text-[#0D1321] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer shrink-0"
              title={collapsed ? t.expandSidebar : t.collapseSidebar}
              aria-label={collapsed ? t.expandSidebar : t.collapseSidebar}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 text-slate-500 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white rounded-lg cursor-pointer"
              aria-label={navLabels.closeMenu}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Quick Command Search & New Task Actions */}
          <div className="p-3 space-y-2 border-b border-slate-100 dark:border-slate-800/70 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNewConversation();
                onCloseMobile();
              }}
              className={`w-full inline-flex items-center ${
                collapsed ? 'lg:justify-center lg:px-0' : 'justify-between px-3'
              } gap-2 h-9 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 hover:bg-[#172138] dark:hover:bg-blue-500 rounded-xl transition-colors cursor-pointer whitespace-nowrap`}
              title={t.newThreadBtn}
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className={collapsed ? 'lg:hidden' : ''}>{t.newThreadBtn}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenCommandPalette();
                onCloseMobile();
              }}
              className={`w-full inline-flex items-center ${
                collapsed ? 'lg:justify-center lg:px-0' : 'justify-between px-3'
              } gap-2 h-8.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#11192D] border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:text-[#0D1321] dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap`}
              title={`${t.quickCommandShortcut} (⌘K)`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t.quickCommandShortcut}</span>
              </span>
              <kbd
                className={`font-mono text-[10px] text-slate-400 dark:text-slate-500 ${
                  collapsed ? 'lg:hidden' : ''
                }`}
              >
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="p-2.5 space-y-0.5 shrink-0" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectView(item.id);
                    onCloseMobile();
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    collapsed ? 'lg:justify-center lg:px-0' : 'justify-between px-3'
                  } gap-2.5 h-9.5 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#0D1321] dark:bg-blue-600/90 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/60 hover:text-[#0D1321] dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                        collapsed ? 'lg:hidden' : ''
                      } ${isActive ? 'text-slate-200 dark:text-blue-100' : 'text-blue-600 dark:text-blue-400'}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Recent Conversations Quick Access (hidden when collapsed on desktop) */}
          <div
            className={`px-3 pt-3 pb-2 flex-1 min-h-0 overflow-y-auto border-t border-slate-100 dark:border-slate-800/70 ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            <div className="px-2 pb-1.5 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 truncate">
                {t.recentThreads}
              </p>
              {threads.length > 0 && (
                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                  {threads.length}
                </span>
              )}
            </div>

            {threads.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-400 dark:text-slate-500">{t.noThreadsYet}</p>
            ) : (
              <div className="space-y-0.5">
                {threads.slice(0, 8).map((thread) => {
                  const isThreadActive = activeView === 'assistant' && activeThreadId === thread.id;
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => {
                        onSelectThread(thread.id);
                        onCloseMobile();
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        isThreadActive
                          ? 'bg-slate-100 dark:bg-slate-800/90 text-[#0D1321] dark:text-white font-medium'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:text-[#0D1321] dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="truncate">{thread.title}</span>
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {thread.messages.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Workspace Profile, Connectors Status & Settings */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080D18] space-y-2 shrink-0">
          {/* Compact Live Connectors Status Button */}
          <button
            type="button"
            onClick={() => {
              onSelectView('connections');
              onCloseMobile();
            }}
            title={t.connections}
            className={`w-full flex items-center ${
              collapsed ? 'lg:justify-center lg:px-0' : 'justify-between px-2.5'
            } py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer`}
          >
            <span className={`text-slate-600 dark:text-slate-400 font-medium truncate ${collapsed ? 'lg:hidden' : ''}`}>
              GitHub · VS Code · Vercel
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums shrink-0">
              <span
                className={`w-2 h-2 rounded-full ${
                  connectedCount === 3
                    ? 'bg-emerald-500'
                    : connectedCount > 0
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="text-slate-600 dark:text-slate-300">{connectedCount}/3</span>
            </span>
          </button>

          {/* Settings Button */}
          <button
            type="button"
            onClick={() => {
              onSelectView('settings');
              onCloseMobile();
            }}
            title={collapsed ? t.settings : undefined}
            className={`w-full flex items-center ${
              collapsed ? 'lg:justify-center lg:px-0' : 'justify-between px-2.5'
            } gap-2 h-9 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              activeView === 'settings'
                ? 'bg-[#0D1321] dark:bg-blue-600/90 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-[#0D1321] dark:hover:text-white'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t.settings}</span>
            </span>
          </button>

          {/* User Profile & Plan Footer */}
          <button
            type="button"
            onClick={() => {
              onSelectView('settings');
              onCloseMobile();
            }}
            className={`w-full flex items-center ${
              collapsed ? 'lg:justify-center lg:px-0' : 'gap-2.5 px-2'
            } py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-left`}
            title={googleUser?.email || displayName}
          >
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-700 object-cover shrink-0"
              />
            ) : (
              <span className="w-7 h-7 rounded-full bg-[#0D1321] dark:bg-blue-600 text-white text-[11px] font-semibold inline-flex items-center justify-center shrink-0">
                {initials || 'C'}
              </span>
            )}
            <div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="text-xs font-medium text-[#0D1321] dark:text-white truncate">{displayName}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {wallet.planId === 'trial' ? t.accountTrial : `${t.accountActive} · ${wallet.planId.toUpperCase()}`}
              </p>
            </div>
          </button>

          {import.meta.env.DEV && !collapsed && (
            <button
              type="button"
              onClick={onDownloadZip}
              disabled={downloadingZip}
              className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#11192D] border border-slate-200 dark:border-slate-700/80 rounded-lg hover:bg-slate-100 dark:hover:bg-[#17223B] transition-colors cursor-pointer disabled:opacity-60"
            >
              {downloadingZip ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{navLabels.downloadZip}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
