import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Coins,
  Home,
  Link2,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { QuickWorkflowItem } from '../lib/i18n';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type { AppView, ConversationThread } from '../types';
import type { AppTheme } from './ThemeSwitcher';

interface CommandModalProps {
  open: boolean;
  onClose: () => void;
  t: WorkspaceTranslations['commandModal'];
  sidebarT: WorkspaceTranslations['sidebar'];
  workflows: QuickWorkflowItem[];
  threads: ConversationThread[];
  theme: AppTheme;
  onToggleTheme: () => void;
  onSelectView: (view: AppView) => void;
  onNewConversation: () => void;
  onSelectThread: (threadId: string) => void;
  onLaunchPrompt: (prompt: string) => void;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Home;
  run: () => void;
}

export function CommandModal({
  open,
  onClose,
  t,
  sidebarT,
  workflows,
  threads,
  theme,
  onToggleTheme,
  onSelectView,
  onNewConversation,
  onSelectThread,
  onLaunchPrompt,
}: CommandModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      { id: 'nav_dash', group: t.groupNavigation, label: sidebarT.dashboard, icon: Home, run: () => onSelectView('dashboard') },
      { id: 'nav_ast', group: t.groupNavigation, label: sidebarT.assistant, icon: MessageSquare, run: () => onSelectView('assistant') },
      { id: 'nav_brf', group: t.groupNavigation, label: sidebarT.agentsAndTools, icon: Bot, run: () => onSelectView('briefing') },
      { id: 'nav_hist', group: t.groupNavigation, label: sidebarT.history, icon: Activity, run: () => onSelectView('history') },
      { id: 'nav_conn', group: t.groupNavigation, label: sidebarT.connections, icon: Link2, run: () => onSelectView('connections') },
      { id: 'nav_bill', group: t.groupNavigation, label: sidebarT.billing, icon: Coins, run: () => onSelectView('billing') },
      { id: 'nav_set', group: t.groupNavigation, label: sidebarT.settings, icon: Settings, run: () => onSelectView('settings') },
    ];

    const actionItems: CommandItem[] = [
      { id: 'act_new', group: t.groupActions, label: t.newChat, icon: Plus, run: onNewConversation },
      {
        id: 'act_theme',
        group: t.groupActions,
        label: t.toggleTheme,
        icon: theme === 'dark' ? Sun : Moon,
        run: onToggleTheme,
      },
      ...workflows.map((wf, idx) => ({
        id: `wf_${idx}`,
        group: t.groupActions,
        label: wf.cardTitle,
        hint: wf.serviceLabel,
        icon: Bot,
        run: () => onLaunchPrompt(wf.prompt),
      })),
    ];

    const threadItems: CommandItem[] = threads.slice(0, 8).map((th) => ({
      id: `th_${th.id}`,
      group: t.groupThreads,
      label: th.title,
      hint: `${th.messages.length}`,
      icon: MessageSquare,
      run: () => onSelectThread(th.id),
    }));

    const all = [...actionItems, ...navItems, ...threadItems];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint || '').toLowerCase().includes(q)
    );
  }, [
    t,
    sidebarT,
    workflows,
    threads,
    theme,
    query,
    onSelectView,
    onNewConversation,
    onToggleTheme,
    onLaunchPrompt,
    onSelectThread,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/40 dark:bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.placeholder}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#0E1525] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (items.length > 0 ? (prev - 1 + items.length) % items.length : 0));
              } else if (e.key === 'Enter' && items[activeIndex]) {
                e.preventDefault();
                items[activeIndex].run();
                onClose();
              }
            }}
            placeholder={t.placeholder}
            className="flex-1 bg-transparent text-sm text-[#0D1321] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-[#0D1321] dark:hover:text-white rounded-md cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">{t.empty}</p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0D1321] dark:bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span
                    className={`text-[11px] shrink-0 ${
                      selected ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.hint || item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
