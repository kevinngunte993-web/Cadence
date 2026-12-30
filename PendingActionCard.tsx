import { AlertTriangle, Check, ExternalLink, Loader2, X } from 'lucide-react';
import type { TranslationBundle } from '../lib/i18n';
import type { PendingAction } from '../types';

interface PendingActionCardProps {
  action: PendingAction;
  t: TranslationBundle['pending'];
  costNotice?: string;
  onConfirm: (action: PendingAction) => void;
  onCancel: (action: PendingAction) => void;
  onOpenConnections: () => void;
}

const SERVICE_LABEL: Record<PendingAction['service'], string> = {
  github: 'GitHub',
  vscode: 'VS Code · Terminal',
  vercel: 'Vercel',
};

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

export function PendingActionCard({
  action,
  t,
  costNotice,
  onConfirm,
  onCancel,
  onOpenConnections,
}: PendingActionCardProps) {
  const isPending = action.status === 'pending';
  const isExecuting = action.status === 'executing';

  return (
    <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-[#0B111E] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4 bg-white dark:bg-[#11192D]">
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {SERVICE_LABEL[action.service]} · {t.validationRequired}
            </p>
            <h4 className="text-sm font-semibold text-[#0D1321] dark:text-white truncate font-display">
              {action.actionTitle}
            </h4>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-slate-600 dark:text-blue-400 whitespace-nowrap shrink-0">
          <span
            className={`w-2 h-2 rounded-full ${
              action.status === 'executed'
                ? 'bg-emerald-500'
                : action.status === 'error'
                ? 'bg-red-500'
                : action.status === 'executing'
                ? 'bg-blue-500'
                : action.status === 'pending'
                ? 'bg-amber-500'
                : 'bg-slate-400'
            }`}
            aria-hidden="true"
          />
          <span>
            {action.status === 'pending' && t.statusPending}
            {action.status === 'executing' && t.statusExecuting}
            {action.status === 'executed' && t.statusExecuted}
            {action.status === 'cancelled' && t.statusCancelled}
            {action.status === 'error' && t.statusError}
          </span>
        </span>
      </div>

      <div className="px-4 py-3.5 space-y-3">
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{action.actionDescription}</p>

        <dl className="divide-y divide-slate-200/70 dark:divide-slate-800 border-t border-b border-slate-200/70 dark:border-slate-800 bg-white dark:bg-[#0E1525] rounded-lg">
          {action.details.map((detail, idx) => (
            <div
              key={idx}
              className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[135px_1fr] gap-1 sm:gap-3"
            >
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{detail.label}</dt>
              <dd className="text-xs text-slate-900 dark:text-slate-100 min-w-0">
                <span className={detail.isCode ? 'font-mono break-words' : 'whitespace-pre-wrap break-words'}>
                  {detail.value || '—'}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        {action.status === 'executed' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-emerald-700 dark:text-emerald-400">
            <div className="flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{action.resultMessage || t.defaultExecutedMsg}</span>
            </div>
            {isSafeExternalUrl(action.resultUrl) && (
              <a
                href={action.resultUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline underline-offset-2 whitespace-nowrap"
              >
                <span>{action.resultTitle || t.openItem}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {action.status === 'cancelled' && (
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">{t.cancelledMsg}</p>
        )}

        {action.status === 'error' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-red-700 dark:text-red-400">
            <span>{action.errorMessage || t.defaultErrorMsg}</span>
            <button
              type="button"
              onClick={onOpenConnections}
              className="font-medium text-[#0D1321] dark:text-white underline underline-offset-2 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap cursor-pointer"
            >
              {t.checkConnections}
            </button>
          </div>
        )}

        {(isPending || isExecuting) && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {costNotice ? (
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{costNotice}</span>
            ) : (
              <span />
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => onCancel(action)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#141E33] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.cancel}</span>
              </button>
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => onConfirm(action)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isExecuting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{t.confirmAndExecute}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
