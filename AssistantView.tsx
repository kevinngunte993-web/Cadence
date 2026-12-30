import { useRef, useState, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  GitBranch,
  History,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  Rocket,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { BillingTranslations } from '../lib/billingI18n';
import { readAttachedFiles } from '../lib/conversations';
import { estimateMissionCost, type MissionCostEstimate } from '../lib/creditPricing';
import type { QuickWorkflowItem, TranslationBundle } from '../lib/i18n';
import type { WorkspaceTranslations } from '../lib/workspaceI18n';
import type {
  AttachedFileContext,
  ChatMessage,
  ConversationThread,
  PendingAction,
  PreferredAiTier,
  ToolExecutionTrace,
  WalletSummary,
  WorkspaceService,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { PendingActionCard } from './PendingActionCard';

interface AssistantViewProps {
  t: TranslationBundle;
  bt: BillingTranslations;
  wt: WorkspaceTranslations['assistant'];
  wallet: WalletSummary;
  trialCredits: number;
  threads: ConversationThread[];
  activeThreadId: string;
  messages: ChatMessage[];
  inputValue: string;
  attachments: AttachedFileContext[];
  isThinking: boolean;
  updatingTier: boolean;
  githubLoading: boolean;
  pendingLaunchConfirm: {
    prompt: string;
    attachments?: AttachedFileContext[];
    estimate: MissionCostEstimate;
  } | null;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onChangeInput: (val: string) => void;
  onAddAttachments: (files: AttachedFileContext[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSendPrompt: (promptText: string, source?: 'composer' | 'shortcut', files?: AttachedFileContext[]) => void;
  onExecuteConfirmedLaunch: (promptText: string, files?: AttachedFileContext[]) => void;
  onCancelLaunchConfirm: () => void;
  onConfirmAction: (messageId: string, action: PendingAction) => void;
  onCancelAction: (messageId: string, action: PendingAction) => void;
  onSelectThread: (threadId: string) => void;
  onDeleteThread: (threadId: string) => void;
  onNewConversation: () => void;
  onChangeTier: (tier: PreferredAiTier) => void;
  onGitHubConnect: () => void;
  onOpenConnections: () => void;
  onOpenBilling: () => void;
}

const WORKFLOW_ICONS = [Terminal, Code2, GitBranch, Rocket];
const WORKFLOW_ICON_COLORS = [
  'text-blue-600 dark:text-blue-400',
  'text-emerald-600 dark:text-emerald-400',
  'text-amber-600 dark:text-amber-400',
  'text-indigo-600 dark:text-indigo-400',
];

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

function getServiceBadgeText(service: WorkspaceService): string {
  switch (service) {
    case 'github':
      return 'GitHub';
    case 'vscode':
      return 'VS Code · Terminal';
    case 'vercel':
      return 'Vercel';
  }
}

function CodeBlock({
  code,
  language,
  copyLabel,
  copiedLabel,
}: {
  code: string;
  language?: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0D1321] dark:bg-[#060911] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              <span className="text-emerald-400">{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" aria-hidden="true" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs font-mono text-slate-100 leading-relaxed m-0">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ToolTracesAccordion({
  traces,
  t,
}: {
  traces: ToolExecutionTrace[];
  t: TranslationBundle['chat'];
}) {
  const [open, setOpen] = useState(false);
  if (traces.length === 0) return null;

  const hasError = traces.some((tr) => tr.status === 'error');
  const hasPending = traces.some((tr) => tr.status === 'pending_confirmation');
  const dotColor = hasError ? 'bg-red-500' : hasPending ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <div className="mb-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B111E] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left text-xs text-slate-600 dark:text-slate-300 hover:text-[#0D1321] dark:hover:text-white transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
            {t.tracesCount(traces.length)}
          </span>
          <span className="text-slate-400" aria-hidden="true">
            ·
          </span>
          <span className="truncate">
            {Array.from(new Set(traces.map((tr) => getServiceBadgeText(tr.service)))).join(', ')}
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 shrink-0 font-medium ${
            hasError
              ? 'text-red-700 dark:text-red-400'
              : hasPending
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
          <span>{hasError ? t.statusAttention : hasPending ? t.statusPending : t.statusVerified}</span>
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-[#0E1525]">
          {traces.map((trace) => (
            <div
              key={trace.id}
              className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-[#0D1321] dark:text-white">{trace.label}</p>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">{trace.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0 pt-0.5">
                {isSafeExternalUrl(trace.directUrl) && (
                  <a
                    href={trace.directUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium whitespace-nowrap"
                  >
                    <span>{t.openLink}</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AssistantView({
  t,
  bt,
  wt,
  wallet,
  trialCredits,
  threads,
  activeThreadId,
  messages,
  inputValue,
  attachments,
  isThinking,
  updatingTier,
  githubLoading,
  pendingLaunchConfirm,
  messagesEndRef,
  onChangeInput,
  onAddAttachments,
  onRemoveAttachment,
  onSendPrompt,
  onExecuteConfirmedLaunch,
  onCancelLaunchConfirm,
  onConfirmAction,
  onCancelAction,
  onSelectThread,
  onDeleteThread,
  onNewConversation,
  onChangeTier,
  onGitHubConnect,
  onOpenConnections,
  onOpenBilling,
}: AssistantViewProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const liveEstimate = estimateMissionCost(inputValue, wallet.preferredTier || 'auto');
  const hasPendingActions = messages.some((m) =>
    m.pendingActions?.some((a) => a.status === 'pending' || a.status === 'executing')
  );

  const handleCopyMessage = async (msgId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(msgId);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachError(null);
    const { files, rejectedNames } = await readAttachedFiles(fileList, attachments.length);
    if (files.length > 0) {
      onAddAttachments(files);
    }
    if (rejectedNames.length > 0) {
      setAttachError(wt.attachRejected(rejectedNames.join(', ')));
    }
  };

  const findPreviousUserPrompt = (assistantIndex: number): string | null => {
    for (let i = assistantIndex - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        return messages[i].content;
      }
    }
    return null;
  };

  return (
    <div
      className="flex-1 flex min-h-0 relative cadence-grid-bg"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFilesSelected(e.dataTransfer.files);
      }}
    >
      {/* Optional Conversation History Drawer inside Assistant */}
      {historyOpen && (
        <aside className="w-72 bg-white dark:bg-[#0B111E] border-r border-slate-200/90 dark:border-slate-800/90 flex flex-col shrink-0 z-20 absolute sm:static inset-y-0 left-0 shadow-xl sm:shadow-none">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0D1321] dark:text-white font-display">
              {wt.threadsTitle}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onNewConversation}
                className="inline-flex items-center justify-center w-7 h-7 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                title={wt.newConversation}
                aria-label={wt.newConversation}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="inline-flex items-center justify-center w-7 h-7 text-slate-400 hover:text-[#0D1321] dark:hover:text-white rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {threads.length === 0 ? (
              <p className="px-3 py-6 text-xs text-slate-400 dark:text-slate-500 text-center">
                {wt.untitledThread}
              </p>
            ) : (
              threads.map((th) => {
                const active = th.id === activeThreadId;
                return (
                  <div
                    key={th.id}
                    className={`group rounded-xl px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-[#0D1321] dark:bg-blue-600 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectThread(th.id);
                        if (window.innerWidth < 640) setHistoryOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-xs font-medium truncate">{th.title}</p>
                      <p
                        className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                          active ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {wt.messageCount(th.messages.length)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteThread(th.id)}
                      className={`p-1 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer ${
                        active
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-400 hover:text-red-500'
                      }`}
                      title={wt.deleteThread}
                      aria-label={wt.deleteThread}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Main Conversation Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Compact Conversation Sub-bar */}
        <div className="h-11 px-4 sm:px-8 border-b border-slate-200/70 dark:border-slate-800/80 bg-white/75 dark:bg-[#0B111E]/75 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                historyOpen
                  ? 'bg-[#0D1321] dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{wt.toggleHistory}</span>
              <span className="font-mono text-[10px] opacity-75 tabular-nums">{threads.length}</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
              {threads.find((th) => th.id === activeThreadId)?.title || wt.untitledThread}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                isThinking
                  ? 'bg-blue-500'
                  : hasPendingActions
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
            <span className="text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
              {isThinking
                ? wt.agentRunningLabel
                : hasPendingActions
                ? wt.agentWaitingLabel
                : wt.activeAgentLabel}
            </span>
          </div>
        </div>

        {/* Messages Stream */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          {messages.length === 0 ? (
            <div className="max-w-3xl mx-auto pt-4 sm:pt-10 space-y-8">
              <div className="space-y-2.5 text-center sm:text-left">
                <h1
                  className="font-semibold text-[#0D1321] dark:text-white font-display tracking-tight leading-[1.15]"
                  style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.25rem)', textWrap: 'balance' }}
                >
                  {wt.emptyTitle}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                  {wt.emptySubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {t.workflows.map((wf: QuickWorkflowItem, index: number) => {
                  const Icon = WORKFLOW_ICONS[index] || Terminal;
                  const iconColor = WORKFLOW_ICON_COLORS[index] || 'text-blue-600 dark:text-blue-400';
                  const wfEst = estimateMissionCost(wf.prompt, wallet.preferredTier || 'auto');
                  return (
                    <button
                      key={wf.cardTitle}
                      type="button"
                      onClick={() => onSendPrompt(wf.prompt, 'shortcut')}
                      className="group text-left p-5 bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl hover:border-[#0D1321]/35 dark:hover:border-blue-500/50 transition-colors space-y-2.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-2">
                          <Icon className={`w-3.5 h-3.5 ${iconColor}`} aria-hidden="true" />
                          <span>{wf.serviceLabel}</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-500 dark:text-emerald-400 tabular-nums">
                            ~{wfEst.minCredits}–{wfEst.maxCredits} CR
                          </span>
                          <ArrowUpRight
                            className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-[#0D1321] dark:group-hover:text-blue-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-150"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-[#0D1321] dark:text-white font-display leading-snug">
                        {wf.cardTitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5 pb-4">
              {messages.map((msg, msgIdx) => (
                <div
                  key={msg.id}
                  className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] bg-[#0D1321] dark:bg-blue-600 text-white rounded-2xl px-4.5 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-xs">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-2 mb-3.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <BrandLogo
                            variant="mark"
                            className="w-6 h-6 rounded-md border border-slate-200/80 dark:border-white/15"
                          />
                          <span className="text-xs font-semibold text-[#0D1321] dark:text-white font-display">
                            Cadence
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#0D1321] dark:hover:text-white transition-colors cursor-pointer"
                            title={wt.copyResponse}
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                                <span className="text-emerald-600 dark:text-emerald-400">{wt.copiedResponse}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span className="hidden sm:inline">{wt.copyResponse}</span>
                              </>
                            )}
                          </button>

                          {findPreviousUserPrompt(msgIdx) && !isThinking && (
                            <button
                              type="button"
                              onClick={() => {
                                const prevPrompt = findPreviousUserPrompt(msgIdx);
                                if (prevPrompt) onSendPrompt(prevPrompt, 'shortcut');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#0D1321] dark:hover:text-white transition-colors cursor-pointer"
                              title={wt.retryPrompt}
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span className="hidden sm:inline">{wt.retryPrompt}</span>
                            </button>
                          )}

                          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      {msg.traces && msg.traces.length > 0 && (
                        <ToolTracesAccordion traces={msg.traces} t={t.chat} />
                      )}

                      <div className="prose prose-slate dark:prose-invert prose-sm max-w-none text-slate-800 dark:text-slate-200 leading-relaxed space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-medium">
                        <Markdown
                          components={{
                            a: ({ href, children }) => {
                              if (!isSafeExternalUrl(href)) {
                                return <span>{children}</span>;
                              }
                              return (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline underline-offset-2 font-medium inline-flex items-center gap-1"
                                >
                                  <span>{children}</span>
                                  <ExternalLink className="w-3 h-3 inline shrink-0" aria-hidden="true" />
                                </a>
                              );
                            },
                            pre: ({ children }) => <>{children}</>,
                            code: ({ className, children }) => {
                              const raw = String(children ?? '').replace(/\n$/, '');
                              const match = /language-([\w-]+)/.exec(className || '');
                              const isBlock = Boolean(match) || raw.includes('\n');
                              if (isBlock) {
                                return (
                                  <CodeBlock
                                    code={raw}
                                    language={match?.[1]}
                                    copyLabel={wt.copyCode}
                                    copiedLabel={wt.copiedCode}
                                  />
                                );
                              }
                              return (
                                <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[#0D1321] dark:text-blue-300">
                                  {children}
                                </code>
                              );
                            },
                          }}
                        >
                          {msg.content}
                        </Markdown>
                      </div>

                      {msg.authErrors && msg.authErrors.length > 0 && (
                        <div className="mt-4 border border-amber-200 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                            <ShieldAlert
                              className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="font-semibold">
                                {t.chat.reconnectNeeded} {msg.authErrors.map((e) => e.service).join(', ')}
                              </p>
                              <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                                {msg.authErrors[0].message}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {msg.authErrors.some((e) => e.service === 'GitHub') && (
                              <button
                                type="button"
                                onClick={onGitHubConnect}
                                disabled={githubLoading}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {githubLoading ? t.topbar.connecting : t.welcome.connectGithubBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onOpenConnections}
                              className="px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 bg-white dark:bg-[#141E33] border border-amber-300 dark:border-amber-500/40 rounded-lg hover:bg-amber-100/50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {t.chat.connectedAccountsBtn}
                            </button>
                          </div>
                        </div>
                      )}

                      {msg.pendingActions &&
                        msg.pendingActions.map((action) => (
                          <PendingActionCard
                            key={action.id}
                            action={action}
                            t={t.pending}
                            costNotice={bt.chat.confirmActionNoExtraCost}
                            onConfirm={(act) => onConfirmAction(msg.id, act)}
                            onCancel={(act) => onCancelAction(msg.id, act)}
                            onOpenConnections={onOpenConnections}
                          />
                        ))}

                      {msg.routing && (
                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            {msg.routing.complexity
                              ? `${bt.chat.complexityLabels[msg.routing.complexity]} · `
                              : ''}
                            {msg.routing.tier === 'pro' ? bt.chat.proTierTag : bt.chat.standardTierTag} ·{' '}
                            <span className="font-mono text-slate-600 dark:text-slate-300">
                              {msg.routing.modelUsed}
                            </span>
                          </span>
                          <span className="font-mono font-semibold text-[#0D1321] dark:text-blue-400 tabular-nums">
                            {bt.chat.creditCharged(msg.routing.creditsCharged)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {isThinking && (
                <div className="flex justify-start">
                  <div className="w-full max-w-md bg-white dark:bg-[#0E1525] border border-slate-200/90 dark:border-slate-800 rounded-2xl px-4.5 py-3.5 space-y-2.5">
                    <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 font-medium">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                      <span>{t.chat.thinking}</span>
                    </div>
                    <div className="h-1 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full w-2/3 bg-blue-600 dark:bg-blue-500 rounded-full animate-pulse" />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Composer Dock */}
        <div
          className={`border-t border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#0B111E]/95 backdrop-blur-sm px-4 sm:px-8 py-3.5 shrink-0 transition-colors ${
            isDragging ? 'ring-2 ring-inset ring-blue-500/60' : ''
          }`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSendPrompt(inputValue, 'composer', attachments);
            }}
            className="max-w-3xl mx-auto"
          >
            {pendingLaunchConfirm ? (
              <div className="mb-2.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle
                    className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <p className="font-semibold text-amber-950 dark:text-amber-100">
                      {wallet.creditsBalance < pendingLaunchConfirm.estimate.minCredits
                        ? bt.chat.insufficientEstimateWarning(
                            pendingLaunchConfirm.estimate.minCredits,
                            wallet.creditsBalance
                          )
                        : bt.chat.confirmDeductionTitle(
                            pendingLaunchConfirm.estimate.minCredits,
                            pendingLaunchConfirm.estimate.maxCredits,
                            wallet.creditsBalance
                          )}
                    </p>
                    <p className="text-[11px] text-amber-900/90 dark:text-amber-300/90 truncate">
                      {bt.chat.complexityLabels[pendingLaunchConfirm.estimate.level]}
                      {pendingLaunchConfirm.estimate.factors.length > 0 &&
                        ` · ${pendingLaunchConfirm.estimate.factors
                          .map((f) => bt.chat.factorLabels[f])
                          .join(' · ')}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onCancelLaunchConfirm}
                    className="px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 bg-white dark:bg-[#141E33] border border-amber-300 dark:border-amber-500/40 rounded-lg hover:bg-amber-100/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {bt.chat.cancelDeductionBtn}
                  </button>

                  {wallet.creditsBalance < pendingLaunchConfirm.estimate.minCredits ? (
                    <button
                      type="button"
                      onClick={() => {
                        onCancelLaunchConfirm();
                        onOpenBilling();
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {bt.chat.rechargeNowBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isThinking}
                      onClick={() =>
                        onExecuteConfirmedLaunch(
                          pendingLaunchConfirm.prompt,
                          pendingLaunchConfirm.attachments
                        )
                      }
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {bt.chat.confirmDeductionBtn}
                    </button>
                  )}
                </div>
              </div>
            ) : wallet.planId === 'trial' &&
              wallet.creditsBalance <= 25 &&
              inputValue.trim().length === 0 ? (
              <div
                className={`mb-2.5 rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                  wallet.creditsBalance === 0
                    ? 'border-red-200 dark:border-red-500/40 bg-red-50/80 dark:bg-red-950/35 text-red-900 dark:text-red-200'
                    : 'border-amber-200 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200'
                }`}
              >
                <span className="font-medium tabular-nums">
                  {wallet.creditsBalance === 0
                    ? bt.chat.trialExhaustedBanner
                    : bt.chat.trialRemainingBanner(wallet.creditsBalance, trialCredits)}
                </span>
                <button
                  type="button"
                  onClick={onOpenBilling}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{bt.chat.trialUpgradeCta}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : inputValue.trim().length > 0 ? (
              <div className="mb-2 px-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-[#0D1321] dark:text-white">
                    {bt.chat.complexityLabels[liveEstimate.level]}
                  </span>
                  {liveEstimate.factors.length > 0 && (
                    <span className="text-slate-500 dark:text-slate-400">
                      {' '}
                      · {liveEstimate.factors.map((f) => bt.chat.factorLabels[f]).join(' · ')}
                    </span>
                  )}
                </span>

                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      wallet.creditsBalance < liveEstimate.minCredits
                        ? 'text-red-700 dark:text-red-400'
                        : liveEstimate.maxCredits >= 35
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-[#0D1321] dark:text-emerald-400'
                    }`}
                  >
                    {bt.chat.estimatedDeduction(liveEstimate.minCredits, liveEstimate.maxCredits)}
                  </span>
                  {wallet.creditsBalance < liveEstimate.minCredits && (
                    <button
                      type="button"
                      onClick={onOpenBilling}
                      className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {bt.chat.rechargeNowBtn}
                    </button>
                  )}
                </div>
              </div>
            ) : null}

            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-slate-100 dark:bg-[#141E33] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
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
              <p className="mb-2 text-xs text-amber-700 dark:text-amber-300">{attachError}</p>
            )}

            <div className="flex items-end gap-2 bg-slate-50/90 dark:bg-[#11192D] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-3.5 py-2.5 focus-within:border-[#0D1321] dark:focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-[#0D1321]/10 dark:focus-within:ring-blue-500/20 focus-within:bg-white dark:focus-within:bg-[#141F36] transition-colors">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center w-9 h-9 text-slate-500 dark:text-slate-400 hover:text-[#0D1321] dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-xl transition-colors shrink-0 cursor-pointer"
                title={wt.attachFiles}
                aria-label={wt.attachFiles}
              >
                <Paperclip className="w-4 h-4" aria-hidden="true" />
              </button>

              <textarea
                rows={1}
                value={inputValue}
                onChange={(e) => {
                  onChangeInput(e.target.value);
                  if (pendingLaunchConfirm) onCancelLaunchConfirm();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onSendPrompt(inputValue, 'composer', attachments);
                  }
                }}
                placeholder={t.chat.placeholder}
                className="flex-1 bg-transparent text-sm text-[#0D1321] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none focus:outline-none min-h-[24px] max-h-36 py-1.5"
              />

              <button
                type="submit"
                disabled={!inputValue.trim() || isThinking}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0D1321] dark:bg-blue-600 text-white hover:bg-[#172138] dark:hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
                aria-label={t.chat.sendAria}
              >
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 dark:text-emerald-400" aria-hidden="true" />
                <span>
                  {inputValue.trim().length > 0 ? t.chat.safetyNotice : bt.chat.idleDynamicNotice}
                </span>
              </span>

              <div className="flex items-center gap-3">
                <div
                  className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#11192D] rounded-lg"
                  role="group"
                  aria-label={bt.billing.routerTitle}
                >
                  {(['auto', 'open_source', 'pro'] as const).map((tier) => {
                    const active = wallet.preferredTier === tier;
                    const label =
                      tier === 'auto' ? 'Auto' : tier === 'open_source' ? 'Eco 1+' : 'Pro 12+';
                    return (
                      <button
                        key={tier}
                        type="button"
                        disabled={updatingTier}
                        onClick={() => onChangeTier(tier)}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
                <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
                  {t.chat.keyboardHint}
                </span>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
