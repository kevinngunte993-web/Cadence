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
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-4 bg-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">
              {SERVICE_LABEL[action.service]} · {t.validationRequired}
            </p>
            <h4 className="text-sm font-semibold text-[#0D1321] truncate font-display">
              {action.actionTitle}
            </h4>
          </div>
        </div>
        <span className="text-xs font-mono font-medium text-slate-600 whitespace-nowrap shrink-0">
          {action.status === 'pending' && t.statusPending}
          {action.status === 'executing' && t.statusExecuting}
          {action.status === 'executed' && t.statusExecuted}
          {action.status === 'cancelled' && t.statusCancelled}
          {action.status === 'error' && t.statusError}
        </span>
      </div>

      <div className="px-4 py-3.5 space-y-3">
        <p className="text-xs text-slate-600 leading-relaxed">{action.actionDescription}</p>

        <dl className="divide-y divide-slate-200/70 border-t border-b border-slate-200/70 bg-white rounded-lg">
          {action.details.map((detail, idx) => (
            <div
              key={idx}
              className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[135px_1fr] gap-1 sm:gap-3"
            >
              <dt className="text-xs font-medium text-slate-500">{detail.label}</dt>
              <dd className="text-xs text-slate-900 min-w-0">
                <span className={detail.isCode ? 'font-mono break-words' : 'whitespace-pre-wrap break-words'}>
                  {detail.value || '—'}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        {action.status === 'executed' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-emerald-700">
            <div className="flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{action.resultMessage || t.defaultExecutedMsg}</span>
            </div>
            {isSafeExternalUrl(action.resultUrl) && (
              <a
                href={action.resultUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 underline underline-offset-2 whitespace-nowrap"
              >
                <span>{action.resultTitle || t.openItem}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {action.status === 'cancelled' && (
          <p className="text-xs text-slate-500 pt-1">{t.cancelledMsg}</p>
        )}

        {action.status === 'error' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-red-700">
            <span>{action.errorMessage || t.defaultErrorMsg}</span>
            <button
              type="button"
              onClick={onOpenConnections}
              className="font-medium text-[#0D1321] underline underline-offset-2 hover:text-blue-600 whitespace-nowrap cursor-pointer"
            >
              {t.checkConnections}
            </button>
          </div>
        )}

        {(isPending || isExecuting) && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {costNotice ? (
              <span className="text-[11px] font-mono text-slate-500">{costNotice}</span>
            ) : (
              <span />
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => onCancel(action)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.cancel}</span>
              </button>
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => onConfirm(action)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
