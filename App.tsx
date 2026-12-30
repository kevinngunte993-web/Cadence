import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Coins,
  Download,
  Loader2,
  Menu,
  MessageSquare,
  Plus,
  Search,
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
} from './lib/i18n';
import { BILLING_TRANSLATIONS } from './lib/billingI18n';
import { WORKSPACE_TRANSLATIONS } from './lib/workspaceI18n';
import {
  deriveConversationTitle,
  formatPromptWithAttachments,
  loadUserConversations,
  saveUserConversations,
} from './lib/conversations';
import { estimateMissionCost, type MissionCostEstimate } from './lib/creditPricing';
import { downloadProjectZip } from './lib/downloadZip';
import { Sidebar } from './components/Sidebar';
import { CommandModal } from './components/CommandModal';
import { DashboardView } from './components/DashboardView';
import { AssistantView } from './components/AssistantView';
import { BriefingView } from './components/BriefingView';
import { HistoryView } from './components/HistoryView';
import { ConnectionsView } from './components/ConnectionsView';
import { BillingView } from './components/BillingView';
import { SettingsView } from './components/SettingsView';
import { PaidAccessGate } from './components/PaidAccessGate';
import { BrandLogo } from './components/BrandLogo';
import { StartupSplash } from './components/StartupSplash';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ThemeSwitcher, type AppTheme } from './components/ThemeSwitcher';
import type {
  AppLanguage,
  AppView,
  AttachedFileContext,
  BillingPack,
  ChatMessage,
  ConversationThread,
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
} from './types';

const THEME_STORAGE_KEY = 'cadence_theme';
const SIDEBAR_STORAGE_KEY = 'cadence_sidebar_collapsed';
const CONFIRM_MODE_STORAGE_KEY = 'cadence_confirm_mode';
const WALLET_CACHE_PREFIX = 'cadence_wallet_cache_';

function createThreadId(): string {
  return `thread_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'dark';
}

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getInitialConfirmMode(): 'always' | 'smart' {
  if (typeof window === 'undefined') return 'smart';
  try {
    const saved = window.localStorage.getItem(CONFIRM_MODE_STORAGE_KEY);
    if (saved === 'always' || saved === 'smart') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'smart';
}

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

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const [showSplash, setShowSplash] = useState(true);
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(getInitialSidebarCollapsed);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'always' | 'smart'>(getInitialConfirmMode);
  const [language, setLanguage] = useState<AppLanguage>(getInitialLanguage);
  const [theme, setTheme] = useState<AppTheme>(getInitialTheme);

  const t = TRANSLATIONS[language];
  const bt = BILLING_TRANSLATIONS[language];
  const wt = WORKSPACE_TRANSLATIONS[language];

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
  const [trialCredits, setTrialCredits] = useState(100);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [openSourceAiConfigured, setOpenSourceAiConfigured] = useState(false);
  const [openSourceModel, setOpenSourceModel] = useState<string | undefined>(undefined);
  const [packs, setPacks] = useState<BillingPack[]>([
    { id: 'starter', name: 'Starter Access', amountEur: 19, credits: 1000 },
    { id: 'builder', name: 'Builder Access', amountEur: 49, credits: 3500, popular: true },
    { id: 'studio', name: 'Studio Pro', amountEur: 129, credits: 12000 },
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
  const [pendingGithubAuthUrl, setPendingGithubAuthUrl] = useState<string | null>(null);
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

  // Multi-Thread Conversations & Composer State
  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => createThreadId());
  const [inputValue, setInputValue] = useState('');
  const [attachments, setAttachments] = useState<AttachedFileContext[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [pendingLaunchConfirm, setPendingLaunchConfirm] = useState<{
    prompt: string;
    attachments?: AttachedFileContext[];
    estimate: MissionCostEstimate;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const threadsRef = useRef<ConversationThread[]>(threads);
  threadsRef.current = threads;
  const activeThreadIdRef = useRef<string>(activeThreadId);
  activeThreadIdRef.current = activeThreadId;

  const activeThread = useMemo(
    () => threads.find((th) => th.id === activeThreadId) || null,
    [threads, activeThreadId]
  );
  const messages = activeThread?.messages || [];

  const pendingItems = useMemo(() => {
    const items: Array<{
      threadId: string;
      threadTitle: string;
      messageId: string;
      action: PendingAction;
    }> = [];
    for (const th of threads) {
      for (const msg of th.messages) {
        for (const act of msg.pendingActions || []) {
          if (act.status === 'pending' || act.status === 'executing') {
            items.push({
              threadId: th.id,
              threadTitle: th.title,
              messageId: msg.id,
              action: act,
            });
          }
        }
      }
    }
    return items;
  }, [threads]);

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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // Ignore storage write errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CONFIRM_MODE_STORAGE_KEY, confirmMode);
    } catch {
      // Ignore storage write errors
    }
  }, [confirmMode]);

  // Global Cmd/Ctrl + K Command Palette Shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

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
  const untitledThreadRef = useRef<string>(wt.assistant.untitledThread);
  untitledThreadRef.current = wt.assistant.untitledThread;
  const syncInFlightUidRef = useRef<string | null>(null);

  const updateThreadMessages = useCallback(
    (
      targetThreadId: string,
      updater: (prevMessages: ChatMessage[]) => ChatMessage[],
      bumpToTop = true
    ) => {
      setThreads((prevThreads) => {
        const existingIndex = prevThreads.findIndex((th) => th.id === targetThreadId);
        const now = new Date().toISOString();
        let nextThreads: ConversationThread[];

        if (existingIndex === -1) {
          const nextMsgs = updater([]);
          const created: ConversationThread = {
            id: targetThreadId,
            title: deriveConversationTitle(nextMsgs, untitledThreadRef.current),
            messages: nextMsgs,
            createdAt: now,
            updatedAt: now,
          };
          nextThreads = [created, ...prevThreads];
        } else {
          const target = prevThreads[existingIndex];
          const nextMsgs = updater(target.messages);
          const updated: ConversationThread = {
            ...target,
            title: deriveConversationTitle(nextMsgs, target.title || untitledThreadRef.current),
            messages: nextMsgs,
            updatedAt: now,
          };
          if (bumpToTop) {
            nextThreads = [
              updated,
              ...prevThreads.filter((th) => th.id !== targetThreadId),
            ];
          } else {
            nextThreads = prevThreads.map((th) =>
              th.id === targetThreadId ? updated : th
            );
          }
        }

        const uid = googleUserRef.current?.uid;
        if (uid) {
          saveUserConversations(uid, nextThreads);
        }
        return nextThreads;
      });
    },
    []
  );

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

  const refreshGitHubStatus = useCallback(async (): Promise<GitHubAuthStatus> => {
    try {
      const status = await fetchGitHubStatus();
      setGithubStatus(status);
      return status;
    } catch {
      return { connected: false, configured: false };
    }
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
    } catch {
      // Ignore transient briefing fetch errors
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
      const githubConnectedParam = params.get('github_connected');
      const githubErrorParam = params.get('github_error');

      if (sessionId) {
        pendingUrlSessionRef.current = sessionId;
        window.history.replaceState({}, '', window.location.pathname);
      } else if (cancelled === '1') {
        setCheckoutCancelledNotice(true);
        window.history.replaceState({}, '', window.location.pathname);
      } else if (githubConnectedParam === '1') {
        setPendingGithubAuthUrl(null);
        setGithubError(null);
        window.history.replaceState({}, '', window.location.pathname);
      } else if (githubErrorParam) {
        setGithubError(githubErrorParam);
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

  // Sync Firebase User with Backend Signed Wallet + Firestore + Saved Conversations
  const syncUserWallet = useCallback(
    async (user: User, showBlockingLoader = false) => {
      if (syncInFlightUidRef.current === user.uid) return;
      syncInFlightUidRef.current = user.uid;
      if (showBlockingLoader) {
        setWalletLoading(true);
      }
      setBillingError(null);
      try {
        const savedThreads = loadUserConversations(user.uid);
        setThreads(savedThreads);
        if (savedThreads.length > 0 && !savedThreads.some((th) => th.id === activeThreadIdRef.current)) {
          setActiveThreadId(savedThreads[0].id);
        }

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
        setThreads([]);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [syncUserWallet]);

  // Load initial GitHub & Vercel status + subscribe to OAuth popup postMessage
  useEffect(() => {
    void refreshGitHubStatus();
    void refreshVercelStatus();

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

    let lastFocusRefreshAt = 0;
    const handleFocusRefresh = async () => {
      const now = Date.now();
      if (now - lastFocusRefreshAt < 1500) return;
      lastFocusRefreshAt = now;
      try {
        const status = await refreshGitHubStatus();
        if (status.connected) {
          setPendingGithubAuthUrl(null);
          setGithubError(null);
          await Promise.all([refreshVercelStatus(), refreshVSCodeStatus(false)]);
        }
      } catch {
        // Ignore transient network failures on window focus
      }
    };

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        void handleFocusRefresh();
      }
    };

    window.addEventListener('message', handleMessage);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleVisibilityRefresh);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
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
    if (activeView === 'assistant') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isThinking, activeView]);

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
      const msg = err instanceof Error ? err.message : t.chat.unexpectedError;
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
    setThreads([]);
    setActiveThreadId(createThreadId());
    setAttachments([]);
    setBriefing(null);
    setActiveView('dashboard');
  };

  const isEmbeddedIframe = () => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  };

  const handleGitHubConnect = async () => {
    setGithubError(null);
    setPendingGithubAuthUrl(null);
    setGithubLoading(true);
    try {
      const url = await fetchGitHubAuthUrl();

      if (!isEmbeddedIframe()) {
        window.location.assign(url);
        return;
      }

      const popup = window.open(url, 'cadence_github_oauth', 'width=620,height=720');
      if (!popup) {
        setGithubLoading(false);
        setPendingGithubAuthUrl(url);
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
          const status = await refreshGitHubStatus();
          if (status.connected) {
            setPendingGithubAuthUrl(null);
          }
          await Promise.all([refreshVercelStatus(), refreshVSCodeStatus(false)]);
        } catch {
          // Ignore transient check errors on manual popup close
        }
      }, 500);
    } catch (err) {
      setGithubLoading(false);
      setGithubError(err instanceof Error ? err.message : t.chat.unexpectedError);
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
      setGithubError(err instanceof Error ? err.message : t.chat.unexpectedError);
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

      if (!isEmbeddedIframe()) {
        window.location.assign(data.url);
        return;
      }

      const stripeTab = window.open(data.url, '_blank', 'noopener,noreferrer');
      if (!stripeTab) {
        setPendingCheckout({ sessionId: data.sessionId, url: data.url });
      }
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
      setActiveView('dashboard');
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

  const executeSendPrompt = async (
    promptText: string,
    files: AttachedFileContext[] = [],
    explicitThreadId?: string
  ) => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    const targetThreadId = explicitThreadId || activeThreadIdRef.current;
    const { displayPrompt, agentPrompt } = formatPromptWithAttachments(trimmed, files);

    setPendingLaunchConfirm(null);
    setActiveView('assistant');
    setMobileNavOpen(false);
    setInputValue('');
    setAttachments([]);

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: displayPrompt,
      timestamp: new Date().toISOString(),
    };

    const existingMsgs =
      threadsRef.current.find((th) => th.id === targetThreadId)?.messages || [];
    const nextConversation = [...existingMsgs, userMsg];

    updateThreadMessages(targetThreadId, (prev) => [...prev, userMsg], true);
    setIsThinking(true);

    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';
      const headers = await buildAuthHeaders();
      const apiMessages = nextConversation.slice(-16).map((m, idx, arr) => ({
        role: m.role,
        content: idx === arr.length - 1 ? agentPrompt : m.content,
      }));

      const payload = JSON.stringify({
        messages: apiMessages,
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
          promptSummary: displayPrompt.slice(0, 500),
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
      updateThreadMessages(targetThreadId, (prev) => [...prev, assistantMsg], true);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t.chat.unexpectedError;
      updateThreadMessages(
        targetThreadId,
        (prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}_err`,
            role: 'assistant',
            content: `${t.chat.requestErrorPrefix} ${errMsg}`,
            timestamp: new Date().toISOString(),
          },
        ],
        true
      );
    } finally {
      setIsThinking(false);
    }
  };

  const sendPrompt = (
    promptText: string,
    source: 'composer' | 'shortcut' = 'composer',
    files: AttachedFileContext[] = [],
    startNewThread = false
  ) => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    let targetThreadId = activeThreadIdRef.current;
    if (startNewThread) {
      targetThreadId = createThreadId();
      setActiveThreadId(targetThreadId);
    }

    const tier = wallet?.preferredTier || 'auto';
    const est = estimateMissionCost(trimmed, tier);
    const balance = wallet?.creditsBalance ?? 0;

    const needsConfirm =
      balance < est.minCredits ||
      balance <= 15 ||
      est.requiresWarningConfirm ||
      source === 'shortcut' ||
      confirmMode === 'always';

    if (needsConfirm) {
      setActiveView('assistant');
      setMobileNavOpen(false);
      setPendingLaunchConfirm({ prompt: trimmed, attachments: files, estimate: est });
      return;
    }

    void executeSendPrompt(trimmed, files, targetThreadId);
  };

  const updatePendingActionState = (
    targetThreadId: string,
    messageId: string,
    actionId: string,
    patch: Partial<PendingAction>
  ) => {
    updateThreadMessages(
      targetThreadId,
      (prev) =>
        prev.map((m) => {
          if (m.id !== messageId || !m.pendingActions) return m;
          return {
            ...m,
            pendingActions: m.pendingActions.map((a) =>
              a.id === actionId ? { ...a, ...patch } : a
            ),
          };
        }),
      false
    );
  };

  const resolveThreadIdForMessage = (messageId: string): string => {
    const match = threadsRef.current.find((th) =>
      th.messages.some((m) => m.id === messageId)
    );
    return match?.id || activeThreadIdRef.current;
  };

  const handleConfirmAction = async (messageId: string, action: PendingAction) => {
    const targetThreadId = resolveThreadIdForMessage(messageId);
    updatePendingActionState(targetThreadId, messageId, action.id, { status: 'executing' });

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
        updatePendingActionState(targetThreadId, messageId, action.id, {
          status: 'error',
          errorMessage: data.error || t.pending.defaultErrorMsg,
        });
        return;
      }

      updatePendingActionState(targetThreadId, messageId, action.id, {
        status: 'executed',
        resultMessage: data.message,
        resultTitle: data.title,
        resultUrl: data.url,
      });

      const confirmLine = data.url
        ? `${t.chat.confirmPrefix} **${data.title || action.actionTitle}** — [${t.chat.openItem}](${data.url}).`
        : `${t.chat.confirmPrefix} ${data.message || action.actionTitle}.`;

      updateThreadMessages(
        targetThreadId,
        (prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}_conf`,
            role: 'assistant',
            content: confirmLine,
            timestamp: new Date().toISOString(),
          },
        ],
        true
      );
    } catch (err) {
      updatePendingActionState(targetThreadId, messageId, action.id, {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : t.chat.unexpectedError,
      });
    }
  };

  const handleCancelAction = (messageId: string, action: PendingAction) => {
    const targetThreadId = resolveThreadIdForMessage(messageId);
    updatePendingActionState(targetThreadId, messageId, action.id, { status: 'cancelled' });
  };

  const handleNewConversation = () => {
    setActiveThreadId(createThreadId());
    setPendingLaunchConfirm(null);
    setAttachments([]);
    setInputValue('');
    setActiveView('assistant');
    setMobileNavOpen(false);
  };

  const handleSelectThread = (threadId: string) => {
    setActiveThreadId(threadId);
    setPendingLaunchConfirm(null);
    setActiveView('assistant');
    setMobileNavOpen(false);
  };

  const handleDeleteThread = (threadId: string) => {
    setThreads((prev) => {
      const next = prev.filter((th) => th.id !== threadId);
      if (googleUser?.uid) {
        saveUserConversations(googleUser.uid, next);
      }
      if (activeThreadIdRef.current === threadId) {
        setActiveThreadId(next[0]?.id || createThreadId());
      }
      return next;
    });
  };

  const handleAddAttachments = (files: AttachedFileContext[]) => {
    setAttachments((prev) => [...prev, ...files].slice(0, 4));
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const breadcrumbLabel =
    activeView === 'dashboard'
      ? wt.sidebar.dashboard
      : activeView === 'assistant'
      ? wt.sidebar.assistant
      : activeView === 'briefing'
      ? wt.sidebar.agentsAndTools
      : activeView === 'history'
      ? wt.sidebar.history
      : activeView === 'billing'
      ? wt.sidebar.billing
      : activeView === 'settings'
      ? wt.sidebar.settings
      : wt.sidebar.connections;

  const renderMainContent = () => {
    if (!authReady || walletLoading) {
      return (
        <div className="h-screen w-full flex flex-col items-center justify-center bg-[#F6F8FB] dark:bg-[#070B14] text-[#0D1321] dark:text-white gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-[#0D1321] dark:text-blue-400" aria-hidden="true" />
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
          theme={theme}
          onToggleTheme={handleToggleTheme}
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
      <div className="h-screen w-full flex bg-[#F6F8FB] dark:bg-[#070B14] text-[#0D1321] dark:text-slate-100 overflow-hidden">
        <Sidebar
          activeView={activeView}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileNavOpen}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          onCloseMobile={() => setMobileNavOpen(false)}
          onSelectView={(view) => setActiveView(view)}
          onNewConversation={handleNewConversation}
          onOpenCommandPalette={() => setCommandOpen(true)}
          threads={threads}
          activeThreadId={activeThreadId}
          onSelectThread={handleSelectThread}
          t={wt.sidebar}
          navLabels={{
            closeMenu: t.nav.closeMenu,
            backToAssistant: t.nav.backToAssistant,
            downloadZip: t.sidebar.downloadZip,
          }}
          googleUser={googleUser}
          wallet={wallet}
          githubStatus={githubStatus}
          vscodeStatus={vscodeStatus}
          vercelStatus={vercelStatus}
          downloadingZip={downloadingZip}
          onDownloadZip={handleDownloadZip}
        />

        {/* Main Workspace Viewport */}
        <div className="flex-1 flex flex-col min-w-0 h-full">
          {/* Compact SaaS Top Bar */}
          <header className="relative z-20 h-14 bg-white/95 dark:bg-[#0B111E]/95 backdrop-blur-sm border-b border-slate-200/90 dark:border-slate-800/90 px-3 sm:px-7 flex items-center justify-between gap-2 sm:gap-4 shrink-0 overflow-hidden">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 -ml-1 text-slate-600 dark:text-slate-300 hover:text-[#0D1321] dark:hover:text-white rounded-lg shrink-0 cursor-pointer"
                aria-label={t.nav.openMenu}
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="hidden sm:inline-flex lg:hidden shrink-0">
                <BrandLogo
                  variant="mark"
                  className="w-7 h-7 rounded-lg border border-slate-200/80 dark:border-white/15 shrink-0"
                />
              </span>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-400 dark:text-slate-500 hidden lg:inline whitespace-nowrap">
                  Cadence
                </span>
                <span className="text-slate-300 dark:text-slate-700 hidden lg:inline" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-[#0D1321] dark:text-white font-display truncate">
                  {breadcrumbLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="hidden md:inline-flex items-center gap-2 h-9 px-3 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#11192D] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-lg transition-colors cursor-pointer"
                aria-label={wt.sidebar.quickCommandShortcut}
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <kbd className="font-mono text-[10px] text-slate-400 dark:text-slate-500">⌘K</kbd>
              </button>

              <button
                type="button"
                onClick={() => setActiveView('billing')}
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  wallet.creditsBalance === 0
                    ? 'text-red-700 dark:text-red-400 bg-red-50/80 dark:bg-red-950/40 border-red-200 dark:border-red-500/40 hover:bg-red-100/70'
                    : wallet.creditsBalance <= 25
                    ? 'text-amber-700 dark:text-amber-400 bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/40 hover:bg-amber-100/70'
                    : 'text-[#0D1321] dark:text-blue-300 bg-slate-50 dark:bg-[#11192D] border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-[#17223B]'
                }`}
                title={bt.navBilling}
              >
                <Coins className="w-3.5 h-3.5 opacity-85 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">{wallet.creditsBalance} CR</span>
                <span className="hidden sm:inline">{bt.creditsBadge(wallet.creditsBalance)}</span>
              </button>

              {activeView === 'assistant' ? (
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#11192D] border border-slate-200 dark:border-slate-700/80 rounded-lg hover:bg-slate-50 dark:hover:bg-[#17223B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={t.topbar.newConversation}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.topbar.newConversation}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveView('assistant')}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-white bg-[#0D1321] dark:bg-blue-600 rounded-lg hover:bg-[#172138] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={t.topbar.openAssistant}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.topbar.openAssistant}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingZip}
                className="hidden md:inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#11192D] border border-slate-200 dark:border-slate-700/80 rounded-lg hover:bg-slate-50 dark:hover:bg-[#17223B] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                title={t.sidebar.downloadZip}
                aria-label={t.sidebar.downloadZip}
              >
                {downloadingZip ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden xl:inline">Code (.zip)</span>
              </button>

              <ThemeSwitcher theme={theme} onToggle={handleToggleTheme} />

              <LanguageSwitcher
                language={language}
                onChange={handleLanguageChange}
                ariaLabel={t.languageButtonAria}
                menuLabel={t.languageMenuLabel}
              />
            </div>
          </header>

          {zipError && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-500/40 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-900 dark:text-amber-200 shrink-0">
              <span>{zipError}</span>
              <button
                type="button"
                onClick={() => setZipError(null)}
                className="text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white font-medium shrink-0 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Smooth Animated Workspace Views */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeView}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex-1 flex flex-col min-h-0"
            >
              {activeView === 'dashboard' && (
                <main className="flex-1 overflow-y-auto">
                  <DashboardView
                    language={language}
                    user={googleUser}
                    wallet={wallet}
                    t={wt.dashboard}
                    assistantT={wt.assistant}
                    welcomeT={t.welcome}
                    billingChatT={bt.chat}
                    billingT={bt.billing}
                    workflows={t.workflows}
                    missions={missions}
                    threads={threads}
                    pendingItems={pendingItems}
                    githubStatus={githubStatus}
                    vscodeStatus={vscodeStatus}
                    vercelStatus={vercelStatus}
                    briefing={briefing}
                    updatingTier={updatingTier}
                    onChangeTier={handleChangeTier}
                    onLaunchTask={(promptText, files) =>
                      sendPrompt(promptText, 'composer', files || [], true)
                    }
                    onSelectThread={handleSelectThread}
                    onNavigate={(view) => setActiveView(view)}
                    onGitHubConnect={handleGitHubConnect}
                  />
                </main>
              )}

              {activeView === 'assistant' && (
                <AssistantView
                  t={t}
                  bt={bt}
                  wt={wt.assistant}
                  wallet={wallet}
                  trialCredits={trialCredits}
                  threads={threads}
                  activeThreadId={activeThreadId}
                  messages={messages}
                  inputValue={inputValue}
                  attachments={attachments}
                  isThinking={isThinking}
                  updatingTier={updatingTier}
                  githubLoading={githubLoading}
                  pendingLaunchConfirm={pendingLaunchConfirm}
                  messagesEndRef={messagesEndRef}
                  onChangeInput={setInputValue}
                  onAddAttachments={handleAddAttachments}
                  onRemoveAttachment={handleRemoveAttachment}
                  onSendPrompt={(text, source, files) =>
                    sendPrompt(text, source, files || [])
                  }
                  onExecuteConfirmedLaunch={(text, files) =>
                    void executeSendPrompt(text, files || [])
                  }
                  onCancelLaunchConfirm={() => {
                    if (pendingLaunchConfirm && !inputValue.trim()) {
                      setInputValue(pendingLaunchConfirm.prompt);
                    }
                    setPendingLaunchConfirm(null);
                  }}
                  onConfirmAction={handleConfirmAction}
                  onCancelAction={handleCancelAction}
                  onSelectThread={handleSelectThread}
                  onDeleteThread={handleDeleteThread}
                  onNewConversation={handleNewConversation}
                  onChangeTier={handleChangeTier}
                  onGitHubConnect={handleGitHubConnect}
                  onOpenConnections={() => setActiveView('connections')}
                  onOpenBilling={() => setActiveView('billing')}
                />
              )}

              {activeView === 'briefing' && (
                <main className="flex-1 overflow-y-auto">
                  <BriefingView
                    t={t.briefing}
                    agentsT={wt.briefingAgents}
                    language={language}
                    connectGithubLabel={t.welcome.connectGithubBtn}
                    briefing={briefing}
                    loading={briefingLoading}
                    isThinking={isThinking}
                    preferredTier={wallet.preferredTier}
                    pendingItems={pendingItems}
                    allFilterLabel={wt.history.allServices}
                    searchPlaceholder={wt.history.searchPlaceholder}
                    onRefresh={fetchBriefing}
                    onAskAssistant={(prompt) => sendPrompt(prompt, 'shortcut', [], true)}
                    onSelectThread={handleSelectThread}
                    onGitHubConnect={handleGitHubConnect}
                    onOpenConnections={() => setActiveView('connections')}
                  />
                </main>
              )}

              {activeView === 'history' && (
                <main className="flex-1 overflow-y-auto">
                  <HistoryView
                    language={language}
                    t={wt.history}
                    assistantT={wt.assistant}
                    billingT={bt.billing}
                    gateT={bt.gate}
                    missions={missions}
                    threads={threads}
                    payments={payments}
                    onRerunPrompt={(prompt) => sendPrompt(prompt, 'shortcut', [], true)}
                    onOpenThread={handleSelectThread}
                  />
                </main>
              )}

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
                    pendingGithubAuthUrl={pendingGithubAuthUrl}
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

              {activeView === 'settings' && (
                <main className="flex-1 overflow-y-auto">
                  <SettingsView
                    t={wt.settings}
                    bt={bt.billing}
                    user={googleUser}
                    wallet={wallet}
                    theme={theme}
                    language={language}
                    confirmMode={confirmMode}
                    updatingTier={updatingTier}
                    googleLoading={googleLoading}
                    githubStatus={githubStatus}
                    vscodeStatus={vscodeStatus}
                    vercelStatus={vercelStatus}
                    onToggleTheme={(next) => setTheme(next)}
                    onChangeLanguage={handleLanguageChange}
                    onChangeTier={handleChangeTier}
                    onChangeConfirmMode={setConfirmMode}
                    onSwitchAccount={() => void handleGoogleConnect(true)}
                    onSignOut={() => void handleGoogleLogout()}
                    onOpenConnections={() => setActiveView('connections')}
                    onOpenBilling={() => setActiveView('billing')}
                    downloadingZip={downloadingZip}
                    zipError={zipError}
                    onDownloadZip={handleDownloadZip}
                  />
                </main>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <CommandModal
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          t={wt.commandModal}
          sidebarT={wt.sidebar}
          workflows={t.workflows}
          threads={threads}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onSelectView={(view) => setActiveView(view)}
          onNewConversation={handleNewConversation}
          onSelectThread={handleSelectThread}
          onLaunchPrompt={(prompt) => sendPrompt(prompt, 'shortcut', [], true)}
        />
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
