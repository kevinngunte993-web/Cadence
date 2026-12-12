import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import Markdown from 'react-markdown';
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Coins,
  Download,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  Link2,
  Loader2,
  Menu,
  MessageSquare,
  Plus,
  Rocket,
  ShieldAlert,
  Terminal,
  X,
} from 'lucide-react';
import {
  getFirebaseIdToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './lib/googleAuth';
import {
  listUserMissions,
  listUserPayments,
  persistWalletToFirestore,
  readUserAccountSnapshot,
  recordMissionInFirestore,
  recordPaymentInFirestore,
  testFirestoreConnection,
} from './lib/firestoreStore';
import {
  fetchGitHubAuthUrl,
  fetchGitHubStatus,
  isTrustedOAuthOrigin,
  logoutGitHub,
} from './lib/githubAuth';
import {
  LANGUAGE_STORAGE_KEY,
  TRANSLATIONS,
  getInitialLanguage,
  type TranslationBundle,
} from './lib/i18n';
import { BILLING_TRANSLATIONS } from './lib/billingI18n';
import { estimateMissionCost, type MissionCostEstimate } from './lib/creditPricing';
import { downloadProjectZip } from './lib/downloadZip';
import { PendingActionCard } from './components/PendingActionCard';
import { BriefingView } from './components/BriefingView';
import { ConnectionsView } from './components/ConnectionsView';
import { BillingView } from './components/BillingView';
import { PaidAccessGate } from './components/PaidAccessGate';
import { BrandLogo } from './components/BrandLogo';
import { StartupSplash } from './components/StartupSplash';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import type {
  AppLanguage,
  AppView,
  BillingPack,
  ChatMessage,
  GitHubAuthStatus,
  MissionRecord,
  MissionRoutingInfo,
  PaymentRecord,
  PendingAction,
  PreferredAiTier,
  ToolExecutionTrace,
  VSCodeBridgeStatus,
  VercelAuthStatus,
  WalletSummary,
  WorkspaceBriefing,
  WorkspaceService,
} from './types';

const WORKFLOW_ICONS = [Terminal, Code2, GitBranch, Rocket];
const WALLET_CACHE_PREFIX = 'cadence_wallet_cache_';

interface CachedWalletSnapshot {
  walletToken: string;
  trialClaimed: boolean;
}

function readCachedWalletSnapshot(uid: string): CachedWalletSnapshot | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${WALLET_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWalletSnapshot>;
    if (typeof parsed.walletToken !== 'string') return null;
    return {
      walletToken: parsed.walletToken,
      trialClaimed: Boolean(parsed.trialClaimed),
    };
  } catch {
    return null;
  }
}

function writeCachedWalletSnapshot(uid: string, wallet: WalletSummary): void {
  if (typeof window === 'undefined' || !uid || !wallet.walletToken) return;
  try {
    const payload: CachedWalletSnapshot = {
      walletToken: wallet.walletToken,
      trialClaimed: Boolean(wallet.trialClaimed),
    };
    window.localStorage.setItem(`${WALLET_CACHE_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function clearCachedWalletSnapshot(uid?: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.removeItem(`${WALLET_CACHE_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

function sanitizeChatCodeBlocks(text: string): string {
  if (!text) return text;
  return text.replace(/```[\s\S]*?```/g, () => {
    return '\n> Code écrit et affiché directement dans **VS Code** (non affiché dans le chat).\n';
  });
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

  return (
    <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left text-xs text-slate-600 hover:text-[#0D1321] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="font-medium text-slate-800 truncate">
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
          className={`shrink-0 font-medium ${
            hasError
              ? 'text-red-700'
              : hasPending
              ? 'text-amber-700'
              : 'text-emerald-700'
          }`}
        >
          {hasError ? t.statusAttention : hasPending ? t.statusPending : t.statusVerified}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-200 divide-y divide-slate-100 bg-white">
          {traces.map((trace) => (
            <div
              key={trace.id}
              className="px-3.5 py-2 flex items-start justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-[#0D1321]">{trace.label}</p>
                <p className="text-slate-600 mt-0.5">{trace.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0 pt-0.5">
                {isSafeExternalUrl(trace.directUrl) && (
                  <a
                    href={trace.directUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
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

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeView, setActiveView] = useState<AppView>('assistant');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(getInitialLanguage);

  const t = TRANSLATIONS[language];
  const bt = BILLING_TRANSLATIONS[language];

  // Persistent Firebase Google Auth State
  const [authReady, setAuthReady] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  // Paid Account, Credits & Hybrid AI Router State
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [isOwnerAdmin, setIsOwnerAdmin] = useState(false);
  const [previewGate, setPreviewGate] = useState(false);
  const [trialCredits, setTrialCredits] = useState(10);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [openSourceAiConfigured, setOpenSourceAiConfigured] = useState(false);
  const [openSourceModel, setOpenSourceModel] = useState<string | undefined>(undefined);
  const [packs, setPacks] = useState<BillingPack[]>([
    { id: 'starter', name: 'Starter Access', amountEur: 19, credits: 50 },
    { id: 'builder', name: 'Builder Access', amountEur: 49, credits: 200, popular: true },
    { id: 'studio', name: 'Studio Pro', amountEur: 129, credits: 750 },
  ]);
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [selectedCheckoutPack, setSelectedCheckoutPack] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<{
    sessionId: string;
    url: string;
  } | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [activatingTrial, setActivatingTrial] = useState(false);
  const [activatingOwner, setActivatingOwner] = useState(false);
  const [updatingTier, setUpdatingTier] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [checkoutCancelledNotice, setCheckoutCancelledNotice] = useState(false);
  const pendingUrlSessionRef = useRef<string | null>(null);
  const autoActivateTrialAfterLoginRef = useRef(false);

  // GitHub 3P OAuth State (HttpOnly server-side session cookie)
  const [githubStatus, setGithubStatus] = useState<GitHubAuthStatus>({
    connected: false,
    configured: true,
  });
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);
  const githubPopupRef = useRef<Window | null>(null);
  const githubPollTimerRef = useRef<number | null>(null);

  // VS Code & Terminal Bridge State
  const [vscodeStatus, setVscodeStatus] = useState<VSCodeBridgeStatus>({ connected: false });
  const [vscodeRefreshing, setVscodeRefreshing] = useState(false);

  // Vercel Direct Deploy State
  const [vercelStatus, setVercelStatus] = useState<VercelAuthStatus>({ connected: false });
  const [vercelLoading, setVercelLoading] = useState(false);
  const [vercelError, setVercelError] = useState<string | null>(null);

  // Dev ZIP Download State
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  const handleDownloadZip = useCallback(async () => {
    setDownloadingZip(true);
    setZipError(null);
    const result = await downloadProjectZip();
    setDownloadingZip(false);
    if (!result.ok) {
      setZipError(result.message);
    }
  }, []);

  // Briefing State
  const [briefing, setBriefing] = useState<WorkspaceBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [pendingLaunchConfirm, setPendingLaunchConfirm] = useState<{
    prompt: string;
    estimate: MissionCostEstimate;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const liveEstimate = useMemo(
    () => estimateMissionCost(inputValue, wallet?.preferredTier || 'auto'),
    [inputValue, wallet?.preferredTier]
  );

  const handleLanguageChange = (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage write errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const stopGitHubPopupPoll = useCallback(() => {
    if (githubPollTimerRef.current !== null) {
      window.clearInterval(githubPollTimerRef.current);
      githubPollTimerRef.current = null;
    }
  }, []);

  const walletTokenRef = useRef<string | undefined>(undefined);
  walletTokenRef.current = wallet?.walletToken;
  const googleUserRef = useRef<User | null>(null);
  googleUserRef.current = googleUser;
  const unexpectedErrorRef = useRef<string>(t.chat.unexpectedError);
  unexpectedErrorRef.current = t.chat.unexpectedError;
  const checkoutCancelledTextRef = useRef<string>(bt.gate.checkoutCancelled);
  checkoutCancelledTextRef.current = bt.gate.checkoutCancelled;
  const syncInFlightUidRef = useRef<string | null>(null);

  const buildAuthHeaders = useCallback(
    async (explicitWalletToken?: string): Promise<Record<string, string>> => {
      const headers: Record<string, string> = {};
      const idToken = await getFirebaseIdToken();
      if (idToken) {
        headers['X-Firebase-Id-Token'] = idToken;
      }
      const wToken = explicitWalletToken ?? walletTokenRef.current;
      if (wToken) {
        headers['X-Wallet-Token'] = wToken;
      }
      return headers;
    },
    []
  );

  const refreshGitHubStatus = useCallback(async () => {
    const status = await fetchGitHubStatus();
    setGithubStatus(status);
    return status;
  }, []);

  const refreshVercelStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/vercel/status', { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as VercelAuthStatus;
        setVercelStatus(data);
        return data;
      }
    } catch {
      // Ignore transient status fetch errors
    }
    return null;
  }, []);

  const refreshVSCodeStatus = useCallback(async (showSpinner = false) => {
    if (showSpinner) setVscodeRefreshing(true);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) return null;
      const res = await fetch('/api/vscode/status', {
        credentials: 'include',
        headers: {
          'X-Firebase-Id-Token': idToken,
        },
      });
      if (res.ok) {
        const data = (await res.json()) as VSCodeBridgeStatus;
        setVscodeStatus(data);
        return data;
      }
    } catch {
      // Ignore transient bridge status check errors
    } finally {
      if (showSpinner) setVscodeRefreshing(false);
    }
    return null;
  }, []);

  const fetchBriefing = useCallback(async () => {
    if (!wallet?.accountPaid) return;
    setBriefingLoading(true);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/workspace/briefing', {
        credentials: 'include',
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as WorkspaceBriefing;
        setBriefing(data);
      }
    } finally {
      setBriefingLoading(false);
    }
  }, [buildAuthHeaders, wallet?.accountPaid]);

  // Startup Firestore check, billing config, and Stripe redirect query extraction
  useEffect(() => {
    testFirestoreConnection();

    try {
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get('checkout_session_id');
      const cancelled = params.get('checkout_cancelled');
      if (sessionId) {
        pendingUrlSessionRef.current = sessionId;
        window.history.replaceState({}, '', window.location.pathname);
      } else if (cancelled === '1') {
        setCheckoutCancelledNotice(true);
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // Ignore URL parse errors
    }

    fetch('/api/billing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            stripeConfigured?: boolean;
            openSourceAiConfigured?: boolean;
            openSourceModel?: string;
            trialCredits?: number;
            packs?: BillingPack[];
          } | null
        ) => {
          if (!data) return;
          setStripeConfigured(Boolean(data.stripeConfigured));
          setOpenSourceAiConfigured(Boolean(data.openSourceAiConfigured));
          setOpenSourceModel(data.openSourceModel);
          if (typeof data.trialCredits === 'number' && data.trialCredits > 0) {
            setTrialCredits(data.trialCredits);
          }
          if (Array.isArray(data.packs) && data.packs.length > 0) {
            setPacks(data.packs);
          }
        }
      )
      .catch(() => {
        // Ignore transient config errors
      });
  }, []);

  const verifyCheckoutSession = useCallback(
    async (sessionId: string, explicitUser?: User, explicitWalletToken?: string) => {
      const activeUser = explicitUser || googleUserRef.current;
      if (!activeUser) return;

      setVerifyingPayment(true);
      setBillingError(null);
      try {
        const idToken = await activeUser.getIdToken();
        const res = await fetch('/api/billing/verify-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Firebase-Id-Token': idToken,
          },
          body: JSON.stringify({
            sessionId,
            walletToken: explicitWalletToken ?? walletTokenRef.current,
          }),
        });
        const data = (await res.json()) as {
          wallet?: WalletSummary;
          payment?: PaymentRecord | null;
          error?: string;
        };
        if (!res.ok || !data.wallet) {
          throw new Error(data.error || checkoutCancelledTextRef.current);
        }

        setWallet(data.wallet);
        setPendingCheckout(null);
        setPreviewGate(false);
        writeCachedWalletSnapshot(activeUser.uid, data.wallet);
        await persistWalletToFirestore(activeUser, data.wallet);

        if (data.payment) {
          await recordPaymentInFirestore(activeUser.uid, {
            id: data.payment.id,
            ownerId: activeUser.uid,
            stripeSessionId: data.payment.stripeSessionId,
            packId: data.payment.packId,
            amountEur: data.payment.amountEur,
            creditsGranted: data.payment.creditsGranted,
            status: 'paid',
          });
          setPayments((prev) => [data.payment!, ...prev]);
        }
      } catch (err) {
        setBillingError(err instanceof Error ? err.message : unexpectedErrorRef.current);
      } finally {
        setVerifyingPayment(false);
      }
    },
    []
  );

  // Sync Firebase User with Backend Signed Wallet + Firestore
  const syncUserWallet = useCallback(
    async (user: User, showBlockingLoader = false) => {
      if (syncInFlightUidRef.current === user.uid) return;
      syncInFlightUidRef.current = user.uid;
      if (showBlockingLoader) {
        setWalletLoading(true);
      }
      setBillingError(null);
      try {
        const cached = readCachedWalletSnapshot(user.uid);
        const [snapshot, idToken] = await Promise.all([
          readUserAccountSnapshot(user.uid).catch(() => null),
          user.getIdToken(),
        ]);

        const syncRes = await fetch('/api/billing/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Firebase-Id-Token': idToken,
          },
          body: JSON.stringify({
            walletToken: snapshot?.walletToken || cached?.walletToken || '',
            trialClaimed: Boolean(snapshot?.trialClaimed || cached?.trialClaimed),
          }),
        });

        const syncData = (await syncRes.json()) as {
          wallet?: WalletSummary;
          isOwnerAdmin?: boolean;
          stripeConfigured?: boolean;
          openSourceAiConfigured?: boolean;
          error?: string;
        };

        if (!syncRes.ok || !syncData.wallet) {
          throw new Error(syncData.error || unexpectedErrorRef.current);
        }

        let resolvedWallet = syncData.wallet;
        if (autoActivateTrialAfterLoginRef.current) {
          autoActivateTrialAfterLoginRef.current = false;
          if (!resolvedWallet.accountPaid && !resolvedWallet.trialClaimed) {
            const trialRes = await fetch('/api/billing/activate-trial', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Firebase-Id-Token': idToken,
              },
              body: JSON.stringify({
                walletToken: resolvedWallet.walletToken,
                trialClaimed: resolvedWallet.trialClaimed,
              }),
            });
            const trialData = (await trialRes.json()) as {
              wallet?: WalletSummary;
              error?: string;
            };
            if (trialRes.ok && trialData.wallet) {
              resolvedWallet = trialData.wallet;
              setPreviewGate(false);
            } else if (trialData.error) {
              setBillingError(trialData.error);
            }
          }
        }

        setWallet(resolvedWallet);
        setIsOwnerAdmin(Boolean(syncData.isOwnerAdmin));
        if (typeof syncData.stripeConfigured === 'boolean') {
          setStripeConfigured(syncData.stripeConfigured);
        }
        if (typeof syncData.openSourceAiConfigured === 'boolean') {
          setOpenSourceAiConfigured(syncData.openSourceAiConfigured);
        }

        writeCachedWalletSnapshot(user.uid, resolvedWallet);
        await persistWalletToFirestore(user, resolvedWallet).catch(() => {});

        const [missionRows, paymentRows] = await Promise.all([
          listUserMissions(user.uid).catch(() => []),
          listUserPayments(user.uid).catch(() => []),
        ]);
        setMissions(missionRows);
        setPayments(paymentRows);

        if (pendingUrlSessionRef.current) {
          const sid = pendingUrlSessionRef.current;
          pendingUrlSessionRef.current = null;
          await verifyCheckoutSession(sid, user, resolvedWallet.walletToken);
        }
      } catch (err) {
        autoActivateTrialAfterLoginRef.current = false;
        setBillingError(err instanceof Error ? err.message : unexpectedErrorRef.current);
      } finally {
        syncInFlightUidRef.current = null;
        setWalletLoading(false);
        setAuthReady(true);
      }
    },
    [verifyCheckoutSession]
  );

  // Initialize persistent Firebase auth listener once on mount
  useEffect(() => {
    const unsub = initAuth((user) => {
      setGoogleUser(user);
      setGoogleError(null);
      if (user) {
        syncUserWallet(user, !walletTokenRef.current);
      } else {
        setWallet(null);
        setIsOwnerAdmin(false);
        setPreviewGate(false);
        setMissions([]);
        setPayments([]);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [syncUserWallet]);

  // Load initial GitHub & Vercel status + subscribe to OAuth popup postMessage
  useEffect(() => {
    refreshGitHubStatus();
    refreshVercelStatus();

    const handleMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!githubPopupRef.current || event.source !== githubPopupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopGitHubPopupPoll();
        githubPopupRef.current = null;
        setGithubLoading(false);
        setGithubError(null);
        await refreshGitHubStatus();
        await Promise.all([refreshVercelStatus(), refreshVSCodeStatus(false)]);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopGitHubPopupPoll();
        githubPopupRef.current = null;
        setGithubLoading(false);
        setGithubError(event.data.error || 'GitHub OAuth error');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopGitHubPopupPoll();
    };
  }, [refreshGitHubStatus, refreshVercelStatus, refreshVSCodeStatus, stopGitHubPopupPoll]);

  // Refresh VS Code Bridge & Vercel status when authenticated or when GitHub hub status changes
  useEffect(() => {
    void refreshVercelStatus();
    if (!googleUser || !wallet?.accountPaid) {
      setVscodeStatus({ connected: false });
      return;
    }
    void refreshVSCodeStatus(false);
    const intervalMs = activeView === 'connections' ? 4000 : 12000;
    const timer = window.setInterval(() => {
      void refreshVSCodeStatus(false);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [googleUser, wallet?.accountPaid, githubStatus.connected, activeView, refreshVSCodeStatus, refreshVercelStatus]);

  // Automatically synchronize Engineering Overview data when paid session & connectors update
  useEffect(() => {
    if (wallet?.accountPaid && googleUser) {
      fetchBriefing();
    }
  }, [
    wallet?.accountPaid,
    googleUser,
    githubStatus.connected,
    vercelStatus.connected,
    vscodeStatus.connected,
    fetchBriefing,
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const handleGoogleConnect = async (selectAccount = false) => {
    setGoogleLoading(true);
    setGoogleError(null);
    setBillingError(null);
    try {
      const res = await googleSignIn(selectAccount, googleUser?.email ?? undefined);
      setGoogleUser(res.user);
      await syncUserWallet(res.user, !walletTokenRef.current);
    } catch (err) {
      autoActivateTrialAfterLoginRef.current = false;
      const msg =
        err instanceof Error ? err.message : t.chat.unexpectedError;
      setGoogleError(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleLogout = async () => {
    autoActivateTrialAfterLoginRef.current = false;
    clearCachedWalletSnapshot(googleUser?.uid);
    await logoutGoogle();
    setGoogleUser(null);
    setWallet(null);
    setIsOwnerAdmin(false);
    setPreviewGate(false);
    setMissions([]);
    setPayments([]);
    setPendingCheckout(null);
    setBillingError(null);
    setMessages([]);
    setBriefing(null);
    setActiveView('assistant');
  };

  const handleGitHubConnect = async () => {
    setGithubError(null);
    setGithubLoading(true);
    try {
      const url = await fetchGitHubAuthUrl();
      const popup = window.open(url, 'cadence_github_oauth', 'width=620,height=720');
      if (!popup) {
        setGithubLoading(false);
        setGithubError(
          'Please allow popups in your browser to connect GitHub.'
        );
        return;
      }

      githubPopupRef.current = popup;
      stopGitHubPopupPoll();
      githubPollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopGitHubPopupPoll();
        githubPopupRef.current = null;
        setGithubLoading(false);
        try {
          await refreshGitHubStatus();
          await Promise.all([refreshVercelStatus(), refreshVSCodeStatus(false)]);
        } catch {
          // Ignore transient check errors on manual popup close
        }
      }, 500);
    } catch (err) {
      setGithubLoading(false);
      setGithubError(
        err instanceof Error ? err.message : t.chat.unexpectedError
      );
    }
  };

  const handleGitHubLogout = async () => {
    setGithubLoading(true);
    setGithubError(null);
    try {
      await logoutGitHub();
      setGithubStatus((prev) => ({ connected: false, configured: prev.configured }));
      await Promise.all([refreshVercelStatus(), refreshVSCodeStatus(false)]);
      if (wallet?.accountPaid) {
        fetchBriefing();
      }
    } catch (err) {
      setGithubError(
        err instanceof Error ? err.message : t.chat.unexpectedError
      );
    } finally {
      setGithubLoading(false);
    }
  };

  const handleVercelConnect = async (token: string): Promise<boolean> => {
    setVercelLoading(true);
    setVercelError(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/vercel/connect', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as VercelAuthStatus & { error?: string };
      if (!res.ok || !data.connected) {
        throw new Error(data.error || t.chat.unexpectedError);
      }
      setVercelStatus({
        connected: true,
        source: data.source,
        username: data.username,
        email: data.email,
      });
      if (wallet?.accountPaid) {
        fetchBriefing();
      }
      return true;
    } catch (err) {
      setVercelError(err instanceof Error ? err.message : t.chat.unexpectedError);
      return false;
    } finally {
      setVercelLoading(false);
    }
  };

  const handleVercelLogout = async () => {
    setVercelLoading(true);
    setVercelError(null);
    try {
      const headers = await buildAuthHeaders();
      await fetch('/api/vercel/logout', {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      await refreshVercelStatus();
      if (wallet?.accountPaid) {
        fetchBriefing();
      }
    } catch (err) {
      setVercelError(err instanceof Error ? err.message : t.chat.unexpectedError);
    } finally {
      setVercelLoading(false);
    }
  };

  const handleStartCheckout = async (packId: BillingPack['id']) => {
    if (!googleUser) {
      await handleGoogleConnect(true);
      return;
    }
    setSelectedCheckoutPack(packId);
    setBillingError(null);
    setCheckoutCancelledNotice(false);
    try {
      const idToken = await googleUser.getIdToken();
      const res = await fetch('/api/billing/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-Id-Token': idToken,
        },
        body: JSON.stringify({ packId }),
      });
      const data = (await res.json()) as {
        url?: string;
        sessionId?: string;
        error?: string;
      };
      if (!res.ok || !data.url || !data.sessionId) {
        throw new Error(data.error || t.chat.unexpectedError);
      }
      setPendingCheckout({ sessionId: data.sessionId, url: data.url });
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : t.chat.unexpectedError);
    } finally {
      setSelectedCheckoutPack(null);
    }
  };

  const handleStartTrial = async () => {
    if (!googleUser) {
      autoActivateTrialAfterLoginRef.current = true;
      await handleGoogleConnect(true);
      return;
    }
    setActivatingTrial(true);
    setBillingError(null);
    try {
      const idToken = await googleUser.getIdToken();
      const res = await fetch('/api/billing/activate-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-Id-Token': idToken,
        },
        body: JSON.stringify({
          walletToken: wallet?.walletToken,
          trialClaimed: Boolean(wallet?.trialClaimed),
        }),
      });
      const data = (await res.json()) as { wallet?: WalletSummary; error?: string };
      if (!res.ok || !data.wallet) {
        throw new Error(data.error || t.chat.unexpectedError);
      }
      setWallet(data.wallet);
      setPreviewGate(false);
      setActiveView('assistant');
      writeCachedWalletSnapshot(googleUser.uid, data.wallet);
      await persistWalletToFirestore(googleUser, data.wallet);
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : t.chat.unexpectedError);
    } finally {
      setActivatingTrial(false);
    }
  };

  const handleActivateOwner = async () => {
    if (!googleUser) return;
    setActivatingOwner(true);
    setBillingError(null);
    try {
      const idToken = await googleUser.getIdToken();
      const res = await fetch('/api/billing/activate-owner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-Id-Token': idToken,
        },
        body: JSON.stringify({ walletToken: wallet?.walletToken }),
      });
      const data = (await res.json()) as { wallet?: WalletSummary; error?: string };
      if (!res.ok || !data.wallet) {
        throw new Error(data.error || t.chat.unexpectedError);
      }
      setWallet(data.wallet);
      setPreviewGate(false);
      writeCachedWalletSnapshot(googleUser.uid, data.wallet);
      await persistWalletToFirestore(googleUser, data.wallet);
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : t.chat.unexpectedError);
    } finally {
      setActivatingOwner(false);
    }
  };

  const handleChangeTier = async (tier: PreferredAiTier) => {
    if (!googleUser || !wallet) return;
    setUpdatingTier(true);
    setBillingError(null);
    try {
      const idToken = await googleUser.getIdToken();
      const res = await fetch('/api/billing/tier', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-Id-Token': idToken,
        },
        body: JSON.stringify({ preferredTier: tier, walletToken: wallet.walletToken }),
      });
      const data = (await res.json()) as { wallet?: WalletSummary; error?: string };
      if (!res.ok || !data.wallet) {
        throw new Error(data.error || t.chat.unexpectedError);
      }
      setWallet(data.wallet);
      setPendingLaunchConfirm(null);
      writeCachedWalletSnapshot(googleUser.uid, data.wallet);
      await persistWalletToFirestore(googleUser, data.wallet);
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : t.chat.unexpectedError);
    } finally {
      setUpdatingTier(false);
    }
  };

  const executeSendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    setPendingLaunchConfirm(null);
    setActiveView('assistant');
    setMobileNavOpen(false);
    setInputValue('');

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsThinking(true);

    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';
      const headers = await buildAuthHeaders();
      const payload = JSON.stringify({
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        timeZone,
        language,
        walletToken: wallet?.walletToken,
        preferredTier: wallet?.preferredTier || 'auto',
      });

      const sendChatRequest = () =>
        fetch('/api/assistant/chat', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: payload,
        });

      let res: Response;
      try {
        res = await sendChatRequest();
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          await new Promise((r) => setTimeout(r, 400));
          res = await sendChatRequest();
        }
      } catch (networkErr) {
        await new Promise((r) => setTimeout(r, 400));
        res = await sendChatRequest().catch(() => {
          throw networkErr;
        });
      }

      const rawText = await res.text();
      let data: {
        reply?: string;
        traces?: ToolExecutionTrace[];
        pendingActions?: PendingAction[];
        authErrors?: Array<{ service: string; message: string }>;
        routing?: MissionRoutingInfo;
        wallet?: WalletSummary;
        code?: string;
        error?: string;
      } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = { error: t.chat.unexpectedError };
      }

      if (!res.ok) {
        if (res.status === 402 && data.code === 'INSUFFICIENT_CREDITS') {
          setBillingError(data.error || bt.chat.insufficientTitle);
          setActiveView('billing');
        }
        throw new Error(data.error || t.chat.unexpectedError);
      }

      if (data.authErrors && data.authErrors.length > 0) {
        if (data.authErrors.some((e) => e.service === 'GitHub')) {
          refreshGitHubStatus();
        }
        if (data.authErrors.some((e) => e.service === 'Vercel')) {
          refreshVercelStatus();
        }
      }

      if (data.wallet && googleUser) {
        setWallet(data.wallet);
        writeCachedWalletSnapshot(googleUser.uid, data.wallet);
        persistWalletToFirestore(googleUser, data.wallet).catch(() => {});
      }

      if (data.routing && googleUser) {
        const missionId = `mis_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const servicesUsed = Array.from(
          new Set((data.traces || []).map((tr) => tr.service))
        ).slice(0, 6);
        const newMission: MissionRecord = {
          id: missionId,
          ownerId: googleUser.uid,
          promptSummary: trimmed.slice(0, 500),
          modelUsed: data.routing.modelUsed,
          providerType: data.routing.providerType,
          tier: data.routing.tier,
          creditsCharged: data.routing.creditsCharged,
          status:
            data.pendingActions && data.pendingActions.length > 0
              ? 'pending_confirmation'
              : 'completed',
          services: servicesUsed,
          createdAt: new Date().toISOString(),
        };
        setMissions((prev) => [newMission, ...prev]);
        recordMissionInFirestore(googleUser.uid, {
          id: newMission.id,
          ownerId: newMission.ownerId,
          promptSummary: newMission.promptSummary,
          modelUsed: newMission.modelUsed,
          providerType: newMission.providerType,
          tier: newMission.tier,
          creditsCharged: newMission.creditsCharged,
          status: newMission.status,
          services: newMission.services,
        }).catch(() => {});
      }

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: data.reply || t.chat.operationDone,
        timestamp: new Date().toISOString(),
        traces: data.traces,
        pendingActions: data.pendingActions,
        authErrors: data.authErrors,
        routing: data.routing,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t.chat.unexpectedError;
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_err`,
          role: 'assistant',
          content: `${t.chat.requestErrorPrefix} ${errMsg}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const sendPrompt = (promptText: string, source: 'composer' | 'shortcut' = 'composer') => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    const tier = wallet?.preferredTier || 'auto';
    const est = estimateMissionCost(trimmed, tier);
    const balance = wallet?.creditsBalance ?? 0;

    if (balance < est.minCredits || source === 'shortcut' || est.requiresWarningConfirm || balance <= 5) {
      setActiveView('assistant');
      setMobileNavOpen(false);
      setPendingLaunchConfirm({ prompt: trimmed, estimate: est });
      return;
    }

    void executeSendPrompt(trimmed);
  };

  const updatePendingActionState = (
    messageId: string,
    actionId: string,
    patch: Partial<PendingAction>
  ) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId || !m.pendingActions) return m;
        return {
          ...m,
          pendingActions: m.pendingActions.map((a) =>
            a.id === actionId ? { ...a, ...patch } : a
          ),
        };
      })
    );
  };

  const handleConfirmAction = async (messageId: string, action: PendingAction) => {
    updatePendingActionState(messageId, action.id, { status: 'executing' });

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/assistant/confirm-action', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          toolName: action.toolName,
          args: action.args,
          walletToken: wallet?.walletToken,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        title?: string;
        url?: string;
        message?: string;
        error?: string;
        authErrorService?: string;
      };

      if (!res.ok || !data.ok) {
        if (res.status === 401 && data.authErrorService) {
          if (data.authErrorService === 'GitHub') {
            refreshGitHubStatus();
          } else if (data.authErrorService === 'Vercel') {
            refreshVercelStatus();
          }
        }
        updatePendingActionState(messageId, action.id, {
          status: 'error',
          errorMessage: data.error || t.pending.defaultErrorMsg,
        });
        return;
      }

      updatePendingActionState(messageId, action.id, {
        status: 'executed',
        resultMessage: data.message,
        resultTitle: data.title,
        resultUrl: data.url,
      });

      const confirmLine = data.url
        ? `${t.chat.confirmPrefix} **${data.title || action.actionTitle}** — [${t.chat.openItem}](${data.url}).`
        : `${t.chat.confirmPrefix} ${data.message || action.actionTitle}.`;

      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_conf`,
          role: 'assistant',
          content: confirmLine,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      updatePendingActionState(messageId, action.id, {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : t.chat.unexpectedError,
      });
    }
  };

  const handleCancelAction = (messageId: string, action: PendingAction) => {
    updatePendingActionState(messageId, action.id, { status: 'cancelled' });
  };

  const handleNewConversation = () => {
    setMessages([]);
    setActiveView('assistant');
    setMobileNavOpen(false);
  };

  const breadcrumbLabel =
    activeView === 'assistant'
      ? t.breadcrumbs.assistant
      : activeView === 'briefing'
      ? t.breadcrumbs.briefing
      : activeView === 'billing'
      ? bt.breadcrumbBilling
      : t.breadcrumbs.connections;

  const renderMainContent = () => {
    if (!authReady || walletLoading) {
      return (
        <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50/70 text-[#0D1321] gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-[#0D1321]" aria-hidden="true" />
        </div>
      );
    }

    if (!googleUser || !wallet?.accountPaid || previewGate) {
      return (
        <PaidAccessGate
          language={language}
          onLanguageChange={handleLanguageChange}
          languageAria={t.languageButtonAria}
          languageMenuLabel={t.languageMenuLabel}
          t={bt.gate}
          signInLabel={t.topbar.signInGoogle}
          connectingLabel={t.topbar.connecting}
          user={googleUser}
          authLoading={googleLoading}
          isOwnerAdmin={isOwnerAdmin}
          alreadyPaid={Boolean(wallet?.accountPaid)}
          trialCredits={trialCredits}
          trialClaimed={Boolean(wallet?.trialClaimed)}
          stripeConfigured={stripeConfigured}
          packs={packs}
          selectedCheckoutPack={selectedCheckoutPack}
          pendingCheckout={pendingCheckout}
          verifyingPayment={verifyingPayment}
          activatingTrial={activatingTrial}
          activatingOwner={activatingOwner}
          error={billingError || googleError}
          cancelledNotice={checkoutCancelledNotice}
          onGoogleConnect={() => handleGoogleConnect(false)}
          onSignOut={handleGoogleLogout}
          onStartTrial={handleStartTrial}
          onStartCheckout={handleStartCheckout}
          onVerifyCheckout={(sid) => verifyCheckoutSession(sid)}
          onActivateOwner={handleActivateOwner}
          onReturnToWorkspace={wallet?.accountPaid ? () => setPreviewGate(false) : undefined}
        />
      );
    }

    return (
      <div className="h-screen w-full flex bg-slate-50/70 text-[#0D1321] overflow-hidden">

      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0D1321]/30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (260px) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[264px] bg-white border-r border-slate-200/90 flex flex-col justify-between transition-transform duration-150 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Sidebar Brand */}
          <div className="h-16 px-5 border-b border-slate-200/90 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveView('assistant');
                setMobileNavOpen(false);
              }}
              className="flex items-center focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md cursor-pointer"
              aria-label={t.nav.backToAssistant}
            >
              <BrandLogo variant="horizontal" markClassName="w-8 h-8 rounded-lg" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -mr-2 text-slate-500 hover:text-[#0D1321] rounded-lg"
              aria-label={t.nav.closeMenu}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Nav */}
          <nav className="p-3 space-y-1 border-b border-slate-100" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => {
                setActiveView('assistant');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'assistant'
                  ? 'bg-[#0D1321] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#0D1321]'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.assistant}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView('briefing');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'briefing'
                  ? 'bg-[#0D1321] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#0D1321]'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.briefing}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView('connections');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'connections'
                  ? 'bg-[#0D1321] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#0D1321]'
              }`}
            >
              <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.connections}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView('billing');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'billing'
                  ? 'bg-[#0D1321] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#0D1321]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Coins className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{bt.navBilling}</span>
              </span>
              <span
                className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                  activeView === 'billing' ? 'text-slate-200' : 'text-[#0D1321]'
                }`}
              >
                {wallet.creditsBalance}
              </span>
            </button>
          </nav>

          {/* Quick Workflows */}
          <div className="p-3 flex-1 overflow-y-auto">
            <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400">
              {t.nav.quickActions}
            </p>
            <div className="space-y-1 mt-1">
              {t.workflows.map((wf, index) => {
                const Icon = WORKFLOW_ICONS[index] || Terminal;
                return (
                  <button
                    key={wf.title}
                    type="button"
                    onClick={() => sendPrompt(wf.prompt, 'shortcut')}
                    className="group w-full flex items-start gap-2.5 text-left px-3 py-2 text-xs text-slate-600 hover:bg-slate-100/80 hover:text-[#0D1321] rounded-lg transition-colors cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0D1321] shrink-0 mt-0.5 transition-colors" aria-hidden="true" />
                    <span className="leading-snug">{wf.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Workspace Connection Summary Footer */}
        <div className="p-4 border-t border-slate-200/80 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium truncate">{t.sidebar.githubLabel}</span>
            <button
              type="button"
              onClick={() =>
                githubStatus.connected ? setActiveView('connections') : handleGitHubConnect()
              }
              className={`font-medium shrink-0 cursor-pointer hover:underline ${
                githubStatus.connected ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {githubStatus.connected
                ? `@${githubStatus.user?.login || t.sidebar.connected}`
                : t.sidebar.connect}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium truncate">{t.sidebar.vscodeLabel}</span>
            <button
              type="button"
              onClick={() =>
                vscodeStatus.connected || githubStatus.connected
                  ? setActiveView('connections')
                  : handleGitHubConnect()
              }
              className={`font-medium shrink-0 cursor-pointer hover:underline ${
                vscodeStatus.connected || githubStatus.connected
                  ? 'text-emerald-700'
                  : 'text-slate-500'
              }`}
            >
              {vscodeStatus.connected
                ? vscodeStatus.mode === 'github_auto'
                  ? t.sidebar.autoSynced
                  : t.sidebar.online
                : githubStatus.connected
                ? t.sidebar.autoSynced
                : t.sidebar.connect}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium truncate">{t.sidebar.vercelLabel}</span>
            <button
              type="button"
              onClick={() =>
                vercelStatus.connected || githubStatus.connected
                  ? setActiveView('connections')
                  : handleGitHubConnect()
              }
              className={`font-medium shrink-0 cursor-pointer hover:underline ${
                vercelStatus.connected || githubStatus.connected
                  ? 'text-emerald-700'
                  : 'text-slate-500'
              }`}
            >
              {vercelStatus.connected
                ? vercelStatus.source === 'github_auto'
                  ? t.sidebar.autoSynced
                  : t.sidebar.connected
                : githubStatus.connected
                ? t.sidebar.autoSynced
                : t.sidebar.connect}
            </button>
          </div>
          {googleUser?.email && (
            <p className="text-[11px] text-slate-500 truncate pt-1.5 border-t border-slate-200/70">
              {googleUser.email}
            </p>
          )}
          {import.meta.env.DEV && (
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloadingZip}
              className="mt-1 inline-flex items-center justify-center gap-1.5 w-full text-center px-3 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
            >
              {downloadingZip ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{t.sidebar.downloadZip}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar: Breadcrumb on left + Clean unboxed credit link, primary CTA & Language Switcher on right */}
        <header className="relative z-30 h-16 bg-white border-b border-slate-200/90 px-4 sm:px-8 flex items-center justify-between gap-4 sm:gap-8 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 text-slate-600 hover:text-[#0D1321] rounded-lg shrink-0 cursor-pointer"
              aria-label={t.nav.openMenu}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <BrandLogo
              variant="mark"
              className="lg:hidden w-8 h-8 rounded-lg border border-slate-200/80 shrink-0"
            />
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden lg:inline whitespace-nowrap">Cadence</span>
              <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0D1321] font-display truncate">
                {breadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('billing')}
              className={`inline-flex items-center gap-1.5 h-10 px-2.5 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                wallet.creditsBalance === 0
                  ? 'text-red-700 hover:bg-red-50'
                  : wallet.creditsBalance <= 4
                  ? 'text-amber-700 hover:bg-amber-50'
                  : 'text-[#0D1321] hover:bg-slate-100'
              }`}
              title={bt.navBilling}
            >
              <Coins className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
              <span>{bt.creditsBadge(wallet.creditsBalance)}</span>
            </button>

            {activeView === 'assistant' ? (
              <button
                type="button"
                onClick={handleNewConversation}
                className="inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label={t.topbar.newConversation}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.topbar.newConversation}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('assistant')}
                className="inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.topbar.openAssistant}</span>
              </button>
            )}

            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingZip}
                className="inline-flex items-center gap-1.5 h-10 px-2.5 sm:px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                title={t.sidebar.downloadZip}
                aria-label={t.sidebar.downloadZip}
              >
                {downloadingZip ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Code (.zip)</span>
              </button>
            )}

            <LanguageSwitcher
              language={language}
              onChange={handleLanguageChange}
              ariaLabel={t.languageButtonAria}
              menuLabel={t.languageMenuLabel}
            />
          </div>
        </header>

        {import.meta.env.DEV && zipError && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-900 shrink-0">
            <span>{zipError}</span>
            <button
              type="button"
              onClick={() => setZipError(null)}
              className="text-amber-800 hover:text-amber-950 font-medium shrink-0 cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Active View Viewport */}
        {activeView === 'connections' && (
          <main className="flex-1 overflow-y-auto">
            <ConnectionsView
              t={t.connections}
              googleSignInLabel={t.topbar.signInGoogle}
              connectingLabel={t.topbar.connecting}
              googleUser={googleUser}
              googleLoading={googleLoading}
              googleError={googleError}
              onGoogleConnect={() => handleGoogleConnect(true)}
              onGoogleLogout={handleGoogleLogout}
              githubStatus={githubStatus}
              githubLoading={githubLoading}
              githubError={githubError}
              onGitHubConnect={handleGitHubConnect}
              onGitHubLogout={handleGitHubLogout}
              vscodeStatus={vscodeStatus}
              vscodeRefreshing={vscodeRefreshing}
              onRefreshVSCode={() => void refreshVSCodeStatus(true)}
              vercelStatus={vercelStatus}
              vercelLoading={vercelLoading}
              vercelError={vercelError}
              onVercelConnect={handleVercelConnect}
              onVercelLogout={handleVercelLogout}
            />
          </main>
        )}

        {activeView === 'briefing' && (
          <main className="flex-1 overflow-y-auto">
            <BriefingView
              t={t.briefing}
              language={language}
              connectGithubLabel={t.welcome.connectGithubBtn}
              briefing={briefing}
              loading={briefingLoading}
              onRefresh={fetchBriefing}
              onAskAssistant={(prompt) => sendPrompt(prompt, 'shortcut')}
              onGitHubConnect={handleGitHubConnect}
              onOpenConnections={() => setActiveView('connections')}
            />
          </main>
        )}

        {activeView === 'billing' && (
          <main className="flex-1 overflow-y-auto">
            <BillingView
              language={language}
              t={bt.billing}
              gateT={bt.gate}
              wallet={wallet}
              trialCredits={trialCredits}
              isOwnerAdmin={isOwnerAdmin}
              stripeConfigured={stripeConfigured}
              openSourceAiConfigured={openSourceAiConfigured}
              openSourceModel={openSourceModel}
              packs={packs}
              missions={missions}
              payments={payments}
              selectedCheckoutPack={selectedCheckoutPack}
              pendingCheckout={pendingCheckout}
              verifyingPayment={verifyingPayment}
              updatingTier={updatingTier}
              error={billingError}
              onChangeTier={handleChangeTier}
              onStartCheckout={handleStartCheckout}
              onVerifyCheckout={(sid) => verifyCheckoutSession(sid)}
              onPreviewGate={() => setPreviewGate(true)}
            />
          </main>
        )}

        {activeView === 'assistant' && (
          <div className="flex-1 flex flex-col min-h-0 cadence-grid-bg">
            <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-7">
              {messages.length === 0 ? (
                <div className="max-w-4xl mx-auto pt-3 sm:pt-7 space-y-8">
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-blue-600 tracking-wide">
                      {t.breadcrumbs.assistant}
                    </p>
                    <h1
                      className="font-semibold text-[#0D1321] font-display tracking-tight leading-[1.15]"
                      style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.35rem)', textWrap: 'balance' }}
                    >
                      {t.welcome.headline}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                      {t.welcome.subtitlePrefix}
                      <strong className="font-medium text-[#0D1321]">VS Code</strong>,{' '}
                      <strong className="font-medium text-[#0D1321]">GitHub</strong> &amp;{' '}
                      <strong className="font-medium text-[#0D1321]">Vercel</strong>
                      {t.welcome.subtitleSuffix}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold text-[#0D1321]">
                          {t.welcome.workspaceConnected}
                        </span>
                        {googleUser?.email && (
                          <>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-slate-500">{googleUser.email}</span>
                          </>
                        )}
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{t.welcome.activeServicesSummary}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveView('briefing')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                      >
                        <span>{t.welcome.viewBriefing}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 text-xs">
                      <div className="px-5 py-3.5">
                        <p className="text-slate-500">{t.sidebar.vscodeLabel}</p>
                        <p className="mt-1 font-semibold text-[#0D1321] tabular-nums">
                          {vscodeStatus.connected || githubStatus.connected ? (
                            vscodeStatus.mode === 'github_auto' || !vscodeStatus.connected ? (
                              briefing?.vscode.workspaceName || t.welcome.autoViaGithub
                            ) : (
                              vscodeStatus.workspaceName || t.welcome.vscodeOnline
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={handleGitHubConnect}
                              className="text-blue-600 hover:underline cursor-pointer"
                            >
                              {t.welcome.connectVscodeBtn}
                            </button>
                          )}
                        </p>
                      </div>
                      <div className="px-5 py-3.5">
                        <p className="text-slate-500">{t.sidebar.githubLabel}</p>
                        <p className="mt-1 font-semibold text-[#0D1321] tabular-nums">
                          {!githubStatus.connected ? (
                            <button
                              type="button"
                              onClick={handleGitHubConnect}
                              className="text-blue-600 hover:underline cursor-pointer"
                            >
                              {t.welcome.connectGithubBtn}
                            </button>
                          ) : briefingLoading ? (
                            t.welcome.syncing
                          ) : (
                            t.welcome.reposCount(briefing?.github.repos.length ?? 0)
                          )}
                        </p>
                      </div>
                      <div className="px-5 py-3.5">
                        <p className="text-slate-500">{t.sidebar.vercelLabel}</p>
                        <p className="mt-1 font-semibold text-[#0D1321] tabular-nums">
                          {!vercelStatus.connected && !githubStatus.connected ? (
                            <button
                              type="button"
                              onClick={handleGitHubConnect}
                              className="text-blue-600 hover:underline cursor-pointer"
                            >
                              {t.welcome.connectVercelBtn}
                            </button>
                          ) : briefingLoading ? (
                            t.welcome.syncing
                          ) : (vercelStatus.source === 'github_auto' || !vercelStatus.connected) &&
                            (briefing?.vercel.projects.length ?? 0) === 0 ? (
                            t.welcome.autoViaGithub
                          ) : (
                            t.welcome.projectsCount(briefing?.vercel.projects.length ?? 0)
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  {!githubStatus.connected && (
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1 max-w-lg">
                          <p className="text-sm font-semibold text-[#0D1321] font-display">
                            {t.welcome.connectGithubTitle}
                          </p>
                          <p className="text-xs text-slate-600">{t.welcome.connectGithubDesc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={handleGitHubConnect}
                          disabled={githubLoading}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D1321] rounded-xl hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {githubLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {githubLoading ? t.topbar.connecting : t.welcome.connectGithubBtn}
                          </span>
                        </button>
                      </div>
                      {githubError && (
                        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                          {githubError}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {t.workflows.map((wf, index) => {
                      const Icon = WORKFLOW_ICONS[index] || Terminal;
                      return (
                        <button
                          key={wf.cardTitle}
                          type="button"
                          onClick={() => sendPrompt(wf.prompt, 'shortcut')}
                          className="group text-left p-5 bg-white border border-slate-200/90 rounded-2xl hover:border-[#0D1321]/35 transition-colors space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-2">
                              <Icon className="w-3.5 h-3.5 text-[#0D1321]/80" aria-hidden="true" />
                              <span>{wf.serviceLabel}</span>
                            </span>
                            <ArrowUpRight
                              className="w-4 h-4 text-slate-300 group-hover:text-[#0D1321] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-150"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="text-sm font-semibold text-[#0D1321] font-display leading-snug">
                            {wf.cardTitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-6 pb-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'
                      }
                    >
                      {msg.role === 'user' ? (
                        <div className="max-w-[85%] bg-[#0D1321] text-white rounded-2xl px-4.5 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </div>
                      ) : (
                        <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6">
                          <div className="flex items-center justify-between gap-2 mb-3.5 pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <BrandLogo
                                variant="mark"
                                className="w-6 h-6 rounded-md border border-slate-200/80"
                              />
                              <span className="text-xs font-semibold text-[#0D1321] font-display">
                                Cadence
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          {msg.traces && msg.traces.length > 0 && (
                            <ToolTracesAccordion traces={msg.traces} t={t.chat} />
                          )}

                          <div className="prose prose-slate prose-sm max-w-none text-slate-800 leading-relaxed space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-medium [&_code]:font-mono [&_code]:text-xs [&_code]:bg-slate-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_pre]:bg-[#0D1321] [&_pre]:text-slate-100 [&_pre]:rounded-xl [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre_code]:bg-transparent [&_pre_code]:text-slate-100 [&_pre_code]:p-0">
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
                                      className="text-blue-600 hover:text-blue-700 underline underline-offset-2 font-medium inline-flex items-center gap-1"
                                    >
                                      <span>{children}</span>
                                      <ExternalLink
                                        className="w-3 h-3 inline shrink-0"
                                        aria-hidden="true"
                                      />
                                    </a>
                                  );
                                },
                              }}
                            >
                              {sanitizeChatCodeBlocks(msg.content)}
                            </Markdown>
                          </div>

                          {msg.authErrors && msg.authErrors.length > 0 && (
                            <div className="mt-4 border border-amber-200 bg-amber-50/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-start gap-2 text-xs text-amber-900">
                                <ShieldAlert
                                  className="w-4 h-4 shrink-0 mt-0.5 text-amber-700"
                                  aria-hidden="true"
                                />
                                <div>
                                  <p className="font-semibold">
                                    {t.chat.reconnectNeeded}{' '}
                                    {msg.authErrors.map((e) => e.service).join(', ')}
                                  </p>
                                  <p className="text-amber-800 mt-0.5">
                                    {msg.authErrors[0].message}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {msg.authErrors.some((e) => e.service === 'GitHub') && (
                                  <button
                                    type="button"
                                    onClick={handleGitHubConnect}
                                    disabled={githubLoading}
                                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    {githubLoading
                                      ? t.topbar.connecting
                                      : t.welcome.connectGithubBtn}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setActiveView('connections')}
                                  className="px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/50 transition-colors whitespace-nowrap cursor-pointer"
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
                                onConfirm={(act) => handleConfirmAction(msg.id, act)}
                                onCancel={(act) => handleCancelAction(msg.id, act)}
                                onOpenConnections={() => setActiveView('connections')}
                              />
                            ))}

                          {msg.routing && (
                            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span>
                                {msg.routing.complexity
                                  ? `${bt.chat.complexityLabels[msg.routing.complexity]} · `
                                  : ''}
                                {msg.routing.tier === 'pro'
                                  ? bt.chat.proTierTag
                                  : bt.chat.standardTierTag}{' '}
                                · <span className="font-mono text-slate-600">{msg.routing.modelUsed}</span>
                              </span>
                              <span className="font-mono font-semibold text-[#0D1321] tabular-nums">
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
                      <div className="bg-white border border-slate-200/90 rounded-2xl px-4.5 py-3 flex items-center gap-2.5 text-xs text-slate-600">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0D1321]" aria-hidden="true" />
                        <span>{t.chat.thinking}</span>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </main>

            {/* Command Composer Dock */}
            <div className="border-t border-slate-200/90 bg-white/95 backdrop-blur-sm px-4 sm:px-8 py-3.5 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendPrompt(inputValue, 'composer');
                }}
                className="max-w-3xl mx-auto"
              >
                {/* Pre-execution Deduction Warning & Confirmation */}
                {pendingLaunchConfirm ? (
                  <div className="mb-2.5 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <AlertTriangle
                        className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-0.5 text-xs">
                        <p className="font-semibold text-amber-950">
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
                        <p className="text-[11px] text-amber-900/90 truncate">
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
                        onClick={() => {
                          if (!inputValue.trim()) {
                            setInputValue(pendingLaunchConfirm.prompt);
                          }
                          setPendingLaunchConfirm(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/60 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {bt.chat.cancelDeductionBtn}
                      </button>

                      {wallet.creditsBalance < pendingLaunchConfirm.estimate.minCredits ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingLaunchConfirm(null);
                            setActiveView('billing');
                          }}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {bt.chat.rechargeNowBtn}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isThinking}
                          onClick={() => void executeSendPrompt(pendingLaunchConfirm.prompt)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {bt.chat.confirmDeductionBtn}
                        </button>
                      )}
                    </div>
                  </div>
                ) : wallet.planId === 'trial' &&
                  wallet.creditsBalance <= 4 &&
                  inputValue.trim().length === 0 ? (
                  <div
                    className={`mb-2.5 rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                      wallet.creditsBalance === 0
                        ? 'border-red-200 bg-red-50/80 text-red-900'
                        : 'border-amber-200 bg-amber-50/80 text-amber-950'
                    }`}
                  >
                    <span className="font-medium tabular-nums">
                      {wallet.creditsBalance === 0
                        ? bt.chat.trialExhaustedBanner
                        : bt.chat.trialRemainingBanner(wallet.creditsBalance, trialCredits)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveView('billing')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D1321] rounded-lg hover:bg-[#172138] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{bt.chat.trialUpgradeCta}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : inputValue.trim().length > 0 ? (
                  <div className="mb-2 px-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600">
                      <span className="font-semibold text-[#0D1321]">
                        {bt.chat.complexityLabels[liveEstimate.level]}
                      </span>
                      {liveEstimate.factors.length > 0 && (
                        <span className="text-slate-500">
                          {' '}
                          · {liveEstimate.factors.map((f) => bt.chat.factorLabels[f]).join(' · ')}
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          wallet.creditsBalance < liveEstimate.minCredits
                            ? 'text-red-700'
                            : liveEstimate.maxCredits >= 4
                            ? 'text-amber-700'
                            : 'text-[#0D1321]'
                        }`}
                      >
                        {bt.chat.estimatedDeduction(
                          liveEstimate.minCredits,
                          liveEstimate.maxCredits
                        )}
                      </span>
                      {wallet.creditsBalance < liveEstimate.minCredits && (
                        <button
                          type="button"
                          onClick={() => setActiveView('billing')}
                          className="font-medium text-blue-600 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {bt.chat.rechargeNowBtn}
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="flex items-end gap-2.5 bg-slate-50/90 border border-slate-200 rounded-2xl px-4 py-2.5 focus-within:border-[#0D1321] focus-within:ring-2 focus-within:ring-[#0D1321]/10 focus-within:bg-white transition-colors">
                  <textarea
                    rows={1}
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      if (pendingLaunchConfirm) setPendingLaunchConfirm(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendPrompt(inputValue, 'composer');
                      }
                    }}
                    placeholder={t.chat.placeholder}
                    className="flex-1 bg-transparent text-sm text-[#0D1321] placeholder:text-slate-400 resize-none focus:outline-none min-h-[24px] max-h-36 py-1"
                  />
                  <button
                    type="submit"
                    disabled={!inputValue.trim() || isThinking}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0D1321] text-white hover:bg-[#172138] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
                    aria-label={t.chat.sendAria}
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {inputValue.trim().length > 0 ? t.chat.safetyNotice : bt.chat.idleDynamicNotice}
                    </span>
                  </span>

                  <div className="flex items-center gap-3">
                    <div
                      className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
                      role="group"
                      aria-label={bt.billing.routerTitle}
                    >
                      {(['auto', 'open_source', 'pro'] as const).map((tier) => {
                        const active = wallet.preferredTier === tier;
                        const label =
                          tier === 'auto'
                            ? 'Auto'
                            : tier === 'open_source'
                            ? 'Eco 1+'
                            : 'Pro 2+';
                        return (
                          <button
                            key={tier}
                            type="button"
                            disabled={updatingTier}
                            onClick={() => handleChangeTier(tier)}
                            className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-white text-[#0D1321] shadow-xs'
                                : 'text-slate-500 hover:text-[#0D1321]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <span className="hidden sm:inline text-slate-400">{t.chat.keyboardHint}</span>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
    );
  };

  return (
    <>
      <StartupSplash
        visible={showSplash}
        subtitle={t.splashSubtitle}
        onComplete={() => setShowSplash(false)}
      />
      {renderMainContent()}
    </>
  );
}
