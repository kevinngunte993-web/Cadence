export type WorkspaceService = 'github' | 'vscode' | 'vercel';

export type AppView =
  | 'dashboard'
  | 'assistant'
  | 'briefing'
  | 'history'
  | 'connections'
  | 'billing'
  | 'settings';

export type AppLanguage = 'fr' | 'en' | 'es' | 'zh' | 'hi';

export type AccountPlanId = 'none' | 'trial' | 'starter' | 'builder' | 'studio' | 'owner';

export type PreferredAiTier = 'auto' | 'open_source' | 'pro';

export type MissionComplexityLevel = 'simple' | 'moderate' | 'complex' | 'expert';

export interface MissionRoutingInfo {
  modelUsed: string;
  providerType: 'open_source' | 'gemini';
  tier: 'standard' | 'pro';
  creditsCharged: number;
  complexity?: MissionComplexityLevel;
  toolsCount?: number;
  servicesCount?: number;
  turnCount?: number;
}

export interface BillingPack {
  id: 'starter' | 'builder' | 'studio';
  name: string;
  amountEur: number;
  credits: number;
  popular?: boolean;
}

export interface WalletSummary {
  uid: string;
  email: string;
  role: 'user' | 'admin';
  accountPaid: boolean;
  planId: AccountPlanId;
  trialClaimed: boolean;
  isTrial: boolean;
  creditsBalance: number;
  totalCreditsPurchased: number;
  totalCreditsSpent: number;
  walletToken: string;
  preferredTier: PreferredAiTier;
}

export interface MissionRecord {
  id: string;
  ownerId: string;
  promptSummary: string;
  modelUsed: string;
  providerType: 'open_source' | 'gemini';
  tier: 'standard' | 'pro';
  creditsCharged: number;
  status: 'completed' | 'pending_confirmation' | 'failed';
  services: WorkspaceService[];
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  stripeSessionId: string;
  packId: 'starter' | 'builder' | 'studio' | 'owner';
  amountEur: number;
  creditsGranted: number;
  status: 'paid';
  createdAt: string;
}

export interface GitHubUserInfo {
  login: string;
  name: string | null;
  avatarUrl: string;
  htmlUrl: string;
}

export interface GitHubAuthStatus {
  connected: boolean;
  configured: boolean;
  user?: GitHubUserInfo;
}

export interface VSCodeBridgeStatus {
  connected: boolean;
  mode?: 'local_bridge' | 'github_auto' | 'offline';
  workspaceName?: string;
  workspaceDir?: string;
  gitBranch?: string;
  gitRemote?: string;
  linkedRepo?: string;
  lastSeenAt?: string;
  bridgeToken?: string;
}

export interface VercelAuthStatus {
  connected: boolean;
  source?: 'env' | 'cookie' | 'github_auto';
  username?: string;
  email?: string;
  githubLogin?: string;
}

export interface ToolExecutionTrace {
  id: string;
  service: WorkspaceService;
  toolName: string;
  label: string;
  status: 'success' | 'error' | 'pending_confirmation' | 'cancelled';
  summary: string;
  directUrl?: string;
  itemTitle?: string;
  authErrorService?: string;
}

export interface PendingActionDetail {
  label: string;
  value: string;
  isCode?: boolean;
}

export interface PendingAction {
  id: string;
  toolName: string;
  service: WorkspaceService;
  actionTitle: string;
  actionDescription: string;
  details: PendingActionDetail[];
  args: Record<string, unknown>;
  status: 'pending' | 'executing' | 'executed' | 'cancelled' | 'error';
  resultMessage?: string;
  resultUrl?: string;
  resultTitle?: string;
  errorMessage?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  traces?: ToolExecutionTrace[];
  pendingActions?: PendingAction[];
  authErrors?: Array<{ service: string; message: string }>;
  routing?: MissionRoutingInfo;
}

export interface WorkspaceBriefing {
  vscode: VSCodeBridgeStatus;
  github: {
    connected: boolean;
    error?: string;
    user?: GitHubUserInfo;
    repos: Array<{
      fullName: string;
      name: string;
      owner: string;
      defaultBranch: string;
      private: boolean;
      description: string;
      htmlUrl: string;
      updatedAt: string;
    }>;
  };
  vercel: {
    connected: boolean;
    source?: 'env' | 'cookie' | 'github_auto';
    error?: string;
    projects: Array<{
      id: string;
      name: string;
      framework: string | null;
      latestUrl?: string;
      readyState?: string;
      gitRepo?: string;
      updatedAt: string;
    }>;
  };
}

export interface AttachedFileContext {
  id: string;
  name: string;
  size: number;
  content: string;
}

export interface ConversationThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
  createdAt: string;
}
