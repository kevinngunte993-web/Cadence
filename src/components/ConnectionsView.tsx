import {
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Loader2,
  LogOut,
  RefreshCw,
  Rocket,
  Terminal,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import type { TranslationBundle } from '../lib/i18n';
import type { GitHubAuthStatus, VSCodeBridgeStatus, VercelAuthStatus } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ConnectionsViewProps {
  t: TranslationBundle['connections'];
  googleSignInLabel: string;
  connectingLabel: string;
  googleUser: User | null;
  googleLoading: boolean;
  googleError: string | null;
  onGoogleConnect: () => void;
  onGoogleLogout: () => void;
  githubStatus: GitHubAuthStatus;
  githubLoading: boolean;
  githubError: string | null;
  onGitHubConnect: () => void;
  onGitHubLogout: () => void;
  vscodeStatus: VSCodeBridgeStatus;
  vscodeRefreshing: boolean;
  onRefreshVSCode: () => void;
  vercelStatus: VercelAuthStatus;
  vercelLoading: boolean;
  vercelError: string | null;
  onVercelConnect: (token: string) => Promise<boolean>;
  onVercelLogout: () => void;
}

export function ConnectionsView({
  t,
  googleSignInLabel,
  connectingLabel,
  googleUser,
  googleLoading,
  googleError,
  onGoogleConnect,
  onGoogleLogout,
  githubStatus,
  githubLoading,
  githubError,
  onGitHubConnect,
  onGitHubLogout,
  vscodeStatus,
  vscodeRefreshing,
  onRefreshVSCode,
  vercelStatus,
  vercelLoading,
  vercelError,
  onVercelConnect,
  onVercelLogout,
}: ConnectionsViewProps) {
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [copiedBridgeCmd, setCopiedBridgeCmd] = useState(false);
  const [vercelTokenInput, setVercelTokenInput] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const callbackUrl = origin ? `${origin}/auth/callback` : '/auth/callback';

  const bridgeScriptUrl =
    origin && vscodeStatus.bridgeToken
      ? `${origin}/api/vscode/bridge-script?token=${encodeURIComponent(vscodeStatus.bridgeToken)}`
      : '';
  const bridgeDownloadUrl = bridgeScriptUrl ? `${bridgeScriptUrl}&download=1` : '';
  const bridgeLaunchCommand = bridgeScriptUrl
    ? `node -e "fetch('${bridgeScriptUrl}').then(r=>r.text()).then(s=>{const fs=require('fs'),cp=require('child_process');fs.writeFileSync('cadence-bridge.mjs',s);cp.spawn(process.execPath,['cadence-bridge.mjs'],{stdio:'inherit'})})"`
    : '';

  const vscodeAutoConnected =
    vscodeStatus.mode === 'github_auto' ||
    (!vscodeStatus.connected && githubStatus.connected);
  const vscodeLiveBridge =
    vscodeStatus.connected && vscodeStatus.mode !== 'github_auto';
  const vscodeAnyConnected = vscodeLiveBridge || vscodeAutoConnected;

  const vercelAutoConnected =
    vercelStatus.source === 'github_auto' ||
    (!vercelStatus.connected && githubStatus.connected);
  const vercelDirectConnected =
    vercelStatus.connected && vercelStatus.source !== 'github_auto';
  const vercelAnyConnected = vercelDirectConnected || vercelAutoConnected;

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const handleCopyBridgeCommand = async () => {
    if (!bridgeLaunchCommand) return;
    try {
      await navigator.clipboard.writeText(bridgeLaunchCommand);
      setCopiedBridgeCmd(true);
      window.setTimeout(() => setCopiedBridgeCmd(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const handleVercelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = vercelTokenInput.trim();
    if (!trimmed) return;
    const ok = await onVercelConnect(trimmed);
    if (ok) {
      setVercelTokenInput('');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1321] font-display tracking-tight">
          {t.title}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">{t.subtitle}</p>
      </div>

      {/* 1. Primary Automatic Hub: GitHub OAuth Card */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <GitBranch className="w-4 h-4 text-[#0D1321] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[#0D1321] font-display">
                {t.githubTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.githubSubtitle}</p>
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              githubStatus.connected ? 'text-emerald-700' : 'text-blue-600'
            }`}
          >
            {githubStatus.connected ? t.connected : t.githubHubBadge}
          </span>
        </div>

        <div className="px-6 py-5 space-y-4">
          {githubStatus.connected && githubStatus.user ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {githubStatus.user.avatarUrl && (
                  <img
                    src={githubStatus.user.avatarUrl}
                    alt={githubStatus.user.login}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full border border-slate-200 object-cover"
                  />
                )}
                <div>
                  <p className="text-sm font-medium text-[#0D1321]">
                    {githubStatus.user.name || githubStatus.user.login}
                  </p>
                  <a
                    href={githubStatus.user.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600"
                  >
                    <span>@{githubStatus.user.login}</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={onGitHubLogout}
                disabled={githubLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.disconnectGithub}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-600 max-w-xl">{t.githubPromptDesc}</p>
              <button
                type="button"
                onClick={onGitHubConnect}
                disabled={githubLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {githubLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{githubLoading ? connectingLabel : t.connectGithub}</span>
              </button>
            </div>
          )}

          {githubError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {githubError}
            </p>
          )}

          {!githubStatus.configured && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 space-y-2">
              <p className="font-medium">{t.oauthConfigTitle}</p>
              <p className="text-amber-800">{t.oauthConfigDesc}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-amber-200 rounded-md px-3 py-1.5">
                <code className="font-mono text-[11px] text-slate-800 break-all">
                  {callbackUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCallback}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-[#0D1321] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedCallback ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                      <span>{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>{t.copy}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
            <div>
              <p className="font-medium text-[#0D1321]">{t.codeReadTitle}</p>
              <p className="mt-0.5 text-slate-500">{t.codeReadDesc}</p>
            </div>
            <div>
              <p className="font-medium text-[#0D1321]">{t.vscodeSyncTitle}</p>
              <p className="mt-0.5 text-slate-500">{t.vscodeSyncDesc}</p>
            </div>
            <div>
              <p className="font-medium text-[#0D1321]">{t.vercelDeployTitle}</p>
              <p className="mt-0.5 text-slate-500">{t.vercelDeployDesc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. VS Code & Integrated Terminal (Automatically synced via GitHub, optional live bridge) */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[#0D1321] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[#0D1321] font-display">
                {t.vscodeCardTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.vscodeCardSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`text-xs font-medium ${
                vscodeAnyConnected ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {vscodeLiveBridge
                ? t.vscodeConnected
                : vscodeAutoConnected
                ? t.autoViaGithub
                : t.vscodeOffline}
            </span>
            <button
              type="button"
              onClick={onRefreshVSCode}
              disabled={vscodeRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${vscodeRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t.vscodeRefreshStatus}</span>
            </button>
          </div>
        </div>

        <div className="px-6 py-5 space-y-4">
          {vscodeLiveBridge ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-emerald-50/60 border border-emerald-200 px-4 py-3 text-xs">
              <div>
                <p className="text-emerald-800 font-medium">{t.vscodeWorkspaceLabel}</p>
                <p className="mt-0.5 font-mono text-emerald-950 font-semibold truncate">
                  {vscodeStatus.workspaceName || 'workspace'}
                </p>
                {vscodeStatus.workspaceDir && (
                  <p className="mt-0.5 font-mono text-[11px] text-emerald-800/80 truncate">
                    {vscodeStatus.workspaceDir}
                  </p>
                )}
              </div>
              <div>
                <p className="text-emerald-800 font-medium">{t.vscodeBranchLabel}</p>
                <p className="mt-0.5 font-mono text-emerald-950 font-semibold truncate">
                  {vscodeStatus.gitBranch || '—'}
                </p>
                {vscodeStatus.gitRemote && (
                  <p className="mt-0.5 font-mono text-[11px] text-emerald-800/80 truncate">
                    {vscodeStatus.gitRemote}
                  </p>
                )}
              </div>
            </div>
          ) : vscodeAutoConnected ? (
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 px-4 py-3 text-xs text-emerald-950 space-y-1">
              <p className="font-semibold text-emerald-900">
                {t.autoViaGithub}
                {githubStatus.user?.login ? ` (@${githubStatus.user.login})` : ''}
              </p>
              <p className="text-emerald-800 leading-relaxed">{t.vscodeAutoActive}</p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-600 max-w-xl">{t.githubPromptDesc}</p>
              <button
                type="button"
                onClick={onGitHubConnect}
                disabled={githubLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {githubLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{githubLoading ? connectingLabel : t.connectGithub}</span>
              </button>
            </div>
          )}

          {/* Optional Advanced Local Terminal Bridge */}
          <details className="group border border-slate-200/80 rounded-xl bg-slate-50/50">
            <summary className="list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-600 hover:text-[#0D1321] cursor-pointer select-none">
              <span className="flex items-center gap-1.5">
                <ChevronRight
                  className="w-3.5 h-3.5 transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
                <span>{t.vscodeManualOptional}</span>
              </span>
            </summary>
            <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 space-y-2.5">
              <p className="text-xs text-slate-600">{t.vscodePromptDesc}</p>
              {bridgeLaunchCommand ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-slate-500">{t.vscodeCommandLabel}</p>
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1321] text-slate-100 rounded-xl px-4 py-3">
                    <code className="font-mono text-[11px] leading-relaxed break-all flex-1 min-w-0">
                      {bridgeLaunchCommand}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyBridgeCommand}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D1321] bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedBridgeCmd ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          <span>{t.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.copy}</span>
                        </>
                      )}
                    </button>
                  </div>
                  {bridgeDownloadUrl && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={bridgeDownloadUrl}
                        download="cadence-bridge.mjs"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 underline underline-offset-2"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.vscodeDownloadScript}</span>
                      </a>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <code className="font-mono text-[11px] text-slate-500">
                        node cadence-bridge.mjs
                      </code>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>{connectingLabel}</span>
                </div>
              )}
            </div>
          </details>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
            <div>
              <p className="font-medium text-[#0D1321]">{t.vscodeFeature1Title}</p>
              <p className="mt-0.5 text-slate-500">{t.vscodeFeature1Desc}</p>
            </div>
            <div>
              <p className="font-medium text-[#0D1321]">{t.vscodeFeature2Title}</p>
              <p className="mt-0.5 text-slate-500">{t.vscodeFeature2Desc}</p>
            </div>
            <div>
              <p className="font-medium text-[#0D1321]">{t.vscodeFeature3Title}</p>
              <p className="mt-0.5 text-slate-500">{t.vscodeFeature3Desc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Vercel Automatic Deployment Card (Auto via GitHub, optional direct token) */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Rocket className="w-4 h-4 text-[#0D1321] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[#0D1321] font-display">
                {t.vercelCardTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.vercelCardSubtitle}</p>
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              vercelAnyConnected ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {vercelDirectConnected
              ? t.connected
              : vercelAutoConnected
              ? t.autoViaGithub
              : t.notConnected}
          </span>
        </div>

        <div className="px-6 py-5 space-y-4">
          {vercelDirectConnected ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#0D1321]">
                  {vercelStatus.username ? `@${vercelStatus.username}` : 'Vercel'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {vercelStatus.source === 'env' ? t.vercelSourceEnv : t.vercelSourceCookie}
                  {vercelStatus.email ? ` · ${vercelStatus.email}` : ''}
                </p>
              </div>
              {vercelStatus.source === 'cookie' && (
                <button
                  type="button"
                  onClick={onVercelLogout}
                  disabled={vercelLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.vercelDisconnectBtn}</span>
                </button>
              )}
            </div>
          ) : vercelAutoConnected ? (
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 px-4 py-3 text-xs text-emerald-950 space-y-1">
              <p className="font-semibold text-emerald-900">
                {t.autoViaGithub}
                {vercelStatus.username || githubStatus.user?.login
                  ? ` (@${vercelStatus.username || githubStatus.user?.login})`
                  : ''}
              </p>
              <p className="text-emerald-800 leading-relaxed">{t.vercelAutoActive}</p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-600 max-w-xl">{t.vercelConnectDesc}</p>
              <button
                type="button"
                onClick={onGitHubConnect}
                disabled={githubLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {githubLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{githubLoading ? connectingLabel : t.connectGithub}</span>
              </button>
            </div>
          )}

          {!vercelDirectConnected && (
            <details className="group border border-slate-200/80 rounded-xl bg-slate-50/50">
              <summary className="list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-600 hover:text-[#0D1321] cursor-pointer select-none">
                <span className="flex items-center gap-1.5">
                  <ChevronRight
                    className="w-3.5 h-3.5 transition-transform group-open:rotate-90"
                    aria-hidden="true"
                  />
                  <span>{t.vercelManualOptional}</span>
                </span>
              </summary>
              <form
                onSubmit={handleVercelSubmit}
                className="px-4 pb-4 pt-2 border-t border-slate-200/70 space-y-3"
              >
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[240px] space-y-1">
                    <label
                      htmlFor="vercel-token-input"
                      className="block text-xs font-medium text-slate-600"
                    >
                      {t.vercelTokenLabel}
                    </label>
                    <input
                      id="vercel-token-input"
                      type="password"
                      autoComplete="off"
                      value={vercelTokenInput}
                      onChange={(e) => setVercelTokenInput(e.target.value)}
                      placeholder={t.vercelTokenPlaceholder}
                      className="w-full h-9 px-3 text-xs font-mono text-[#0D1321] bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0D1321]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={vercelLoading || vercelTokenInput.trim().length < 12}
                    className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {vercelLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{vercelLoading ? t.vercelConnectingBtn : t.vercelConnectBtn}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">{t.vercelSecurityNote}</p>
              </form>
            </details>
          )}

          {vercelError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {vercelError}
            </p>
          )}
        </div>
      </section>

      {/* 4. Persistent Cadence Google Session Card */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0D1321] font-display">
              {t.googleTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.googleSubtitle}</p>
          </div>
          <span
            className={`text-xs font-medium ${
              googleUser ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {googleUser ? t.googlePersistentBadge : t.notConnected}
          </span>
        </div>

        <div className="px-6 py-5 space-y-4">
          {googleUser ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#0D1321]">
                    {googleUser.displayName || t.googleDefaultName}
                  </p>
                  <p className="text-xs text-slate-500">{googleUser.email}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onGoogleConnect}
                    disabled={googleLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${googleLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{t.switchAccount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoogleLogout}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.signOut}</span>
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500">{t.googlePromptDesc}</p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-600 max-w-xl">{t.googlePromptDesc}</p>
              <GoogleSignInButton
                onClick={onGoogleConnect}
                disabled={googleLoading}
                label={googleLoading ? connectingLabel : googleSignInLabel}
              />
            </div>
          )}

          {googleError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {googleError}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
