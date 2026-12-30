import type {
  MissionComplexityLevel,
  PendingAction,
  PreferredAiTier,
  ToolExecutionTrace,
  WorkspaceService,
} from '../types';

export type ComplexityFactorKey =
  | 'pro_engine'
  | 'open_weight_engine'
  | 'multi_service'
  | 'code_github'
  | 'write_action'
  | 'multi_step';

export interface MissionCostEstimate {
  level: MissionComplexityLevel;
  minCredits: number;
  maxCredits: number;
  servicesDetected: WorkspaceService[];
  factors: ComplexityFactorKey[];
  requiresWarningConfirm: boolean;
}

export interface ActualMissionCostInput {
  prompt: string;
  preferredTier: PreferredAiTier;
  providerType: 'open_source' | 'gemini';
  modelUsed: string;
  traces: ToolExecutionTrace[];
  pendingActions: PendingAction[];
  turnCount: number;
}

export interface ActualMissionCostResult {
  creditsCharged: number;
  level: MissionComplexityLevel;
  tier: 'standard' | 'pro';
  toolsCount: number;
  servicesCount: number;
  turnCount: number;
}

const SERVICE_PATTERNS: Record<WorkspaceService, RegExp> = {
  github:
    /\b(github|repo|repos|dépôt|dépôts|commit|commits|branch|branche|pull\s*request|\bpr\b|issue|issues|release|version|tag|code|refactor|refactoring|fix|bug|typescript|tsx|react|api)\b/i,
  vscode:
    /\b(vs\s*code|vscode|terminal|console|commande|npm|pnpm|yarn|lint|build|tsc|local|éditeur)\b/i,
  vercel: /\b(vercel|déploi|deploy|publi|publish|production|preview|prod)\b/i,
};

const CODE_WRITE_PATTERN =
  /\b(commit|pull\s*request|\bpr\b|release|tag|version|refactor|refactoring|fix|bug|corrig|déploy|deploy|publi|vercel|vs\s*code|vscode|terminal|architecture|migration|implément|implement|écrire.*code|write.*code|crée.*fichier|create.*file|modifi.*code|rewrite|audit.*code)\b/i;

const WORKSPACE_WRITE_PATTERN =
  /\b(créer|create|rédiger|draft|installer|install|supprimer|delete|mettre\s+à\s+jour|update|modifier|organiser|préparer|exécuter|run|tester|test)\b/i;

const MULTI_STEP_PATTERN =
  /\b(et\s+puis|ensuite|puis|and\s+then|après\s+ça|plusieurs|tous\s+les|toutes\s+les|chaque|combin|crois|multi|compar|synthèse\s+complète|briefing\s+complet|workflow)\b/i;

export function detectPromptServices(prompt: string): WorkspaceService[] {
  const services: WorkspaceService[] = [];
  (Object.keys(SERVICE_PATTERNS) as WorkspaceService[]).forEach((service) => {
    if (SERVICE_PATTERNS[service].test(prompt)) {
      services.push(service);
    }
  });
  return services;
}

export function isCodeComplexPrompt(prompt: string): boolean {
  return CODE_WRITE_PATTERN.test(prompt);
}

export function estimateMissionCost(
  prompt: string,
  preferredTier: PreferredAiTier
): MissionCostEstimate {
  const trimmed = prompt.trim();
  const servicesDetected = detectPromptServices(trimmed);
  const factors: ComplexityFactorKey[] = [];

  if (!trimmed) {
    const baseMin = preferredTier === 'pro' ? 12 : preferredTier === 'open_source' ? 1 : 3;
    const baseMax = preferredTier === 'pro' ? 45 : preferredTier === 'open_source' ? 12 : 18;
    return {
      level: preferredTier === 'pro' ? 'moderate' : 'simple',
      minCredits: baseMin,
      maxCredits: baseMax,
      servicesDetected: [],
      factors: preferredTier === 'pro' ? ['pro_engine'] : ['open_weight_engine'],
      requiresWarningConfirm: false,
    };
  }

  let score = 0;

  if (preferredTier === 'pro') {
    score += 2;
    factors.push('pro_engine');
  } else if (preferredTier === 'open_source') {
    factors.push('open_weight_engine');
  }

  if (servicesDetected.length >= 2) {
    score += servicesDetected.length >= 3 ? 3 : 2;
    factors.push('multi_service');
  }

  const hasCodeWrite = CODE_WRITE_PATTERN.test(trimmed);
  if (hasCodeWrite) {
    score += 3;
    factors.push('code_github');
  }

  const hasWriteIntent = WORKSPACE_WRITE_PATTERN.test(trimmed);
  if (hasWriteIntent && !hasCodeWrite) {
    score += 1;
    factors.push('write_action');
  }

  const hasMultiStep =
    MULTI_STEP_PATTERN.test(trimmed) ||
    trimmed.length > 160 ||
    (trimmed.match(/[.;\n]/g)?.length ?? 0) >= 2;
  if (hasMultiStep) {
    score += trimmed.length > 320 ? 2 : 1;
    factors.push('multi_step');
  }

  let level: MissionComplexityLevel = 'simple';
  let minCredits = 1;
  let maxCredits = 12;

  if (score <= 1) {
    level = 'simple';
    minCredits = preferredTier === 'open_source' ? 1 : 3;
    maxCredits = servicesDetected.length > 0 || hasWriteIntent ? 15 : 10;
  } else if (score <= 3) {
    level = 'moderate';
    minCredits = preferredTier === 'pro' ? 22 : 16;
    maxCredits = preferredTier === 'pro' ? 55 : 45;
  } else if (score <= 5) {
    level = 'complex';
    minCredits = preferredTier === 'open_source' ? 35 : 48;
    maxCredits = preferredTier === 'pro' ? 125 : 110;
  } else {
    level = 'expert';
    minCredits = preferredTier === 'open_source' ? 75 : 110;
    maxCredits = 200;
  }

  if (preferredTier === 'open_source' && level !== 'simple') {
    minCredits = Math.max(1, Math.round(minCredits * 0.8));
    maxCredits = Math.max(minCredits, Math.round(maxCredits * 0.8));
  }

  minCredits = Math.max(1, Math.min(200, minCredits));
  maxCredits = Math.max(minCredits, Math.min(200, maxCredits));

  return {
    level,
    minCredits,
    maxCredits,
    servicesDetected,
    factors,
    requiresWarningConfirm: maxCredits >= 35 || minCredits >= 20,
  };
}

export function calculateActualMissionCredits(
  input: ActualMissionCostInput
): ActualMissionCostResult {
  const activeTraces = input.traces.filter(
    (tr) => tr.status === 'success' || tr.status === 'pending_confirmation'
  );
  const toolsCount = activeTraces.length;
  const servicesCount = new Set(activeTraces.map((tr) => tr.service)).size;
  const turnCount = Math.max(1, input.turnCount);

  const CODE_OR_DEPLOY_TOOLS = new Set([
    'github_commit_file',
    'github_create_pull_request',
    'github_create_release',
    'vercel_deploy_project',
    'vscode_run_terminal',
  ]);
  const hasCodeAction =
    input.pendingActions.some((a) => CODE_OR_DEPLOY_TOOLS.has(a.toolName)) ||
    activeTraces.some(
      (tr) => tr.toolName === 'vscode_write_file' || tr.toolName === 'vscode_run_terminal'
    );
  const workspaceWriteActions = input.pendingActions.filter(
    (a) => !CODE_OR_DEPLOY_TOOLS.has(a.toolName)
  );

  const isLiteModel =
    input.providerType === 'open_source' || input.modelUsed.includes('flash-lite');

  // Base cost scaled on 1–200 credits depending on reasoning engine and depth
  let credits = isLiteModel ? 2 : 5;
  if (input.prompt.trim().length <= 45 && toolsCount === 0 && turnCount === 1 && isLiteModel) {
    credits = 1;
  } else if (
    !isLiteModel &&
    (input.preferredTier === 'pro' || hasCodeAction || toolsCount >= 2 || turnCount >= 2)
  ) {
    credits = input.preferredTier === 'pro' ? 18 : 12;
  }

  // Tool orchestration depth (8–56 cr)
  if (toolsCount === 1) {
    credits += 6;
  } else if (toolsCount === 2) {
    credits += 14;
  } else if (toolsCount >= 3 && toolsCount <= 4) {
    credits += 28;
  } else if (toolsCount >= 5) {
    credits += Math.min(56, 28 + (toolsCount - 4) * 10);
  }

  // Multi-service cross-connector coordination (10–28 cr)
  if (servicesCount === 2) {
    credits += 12;
  } else if (servicesCount >= 3) {
    credits += 26;
  }

  // Pending write / mutation complexity
  if (workspaceWriteActions.length > 0) {
    credits += Math.min(24, workspaceWriteActions.length * 10);
  }

  if (hasCodeAction) {
    credits += 32;
    const totalCodeChars = input.pendingActions.reduce((acc, act) => {
      if (act.toolName !== 'github_commit_file' && act.toolName !== 'github_create_pull_request') {
        return acc;
      }
      const codeDetail = act.details.find((d) => d.isCode);
      return acc + (codeDetail?.value?.length ?? 0);
    }, 0);
    if (totalCodeChars > 1800) {
      credits += Math.min(35, Math.ceil((totalCodeChars - 1800) / 400) * 8);
    }
    if (input.pendingActions.length > 1) {
      credits += Math.min(30, (input.pendingActions.length - 1) * 14);
    }
  }

  // Multi-turn deep reasoning steps
  if (turnCount === 2) {
    credits += 6;
  } else if (turnCount >= 3 && turnCount <= 4) {
    credits += 16;
  } else if (turnCount >= 5) {
    credits += Math.min(40, 16 + (turnCount - 4) * 8);
  }

  // Explicit Pro engine for complex engineering requests
  if (input.preferredTier === 'pro' && isCodeComplexPrompt(input.prompt)) {
    credits = Math.max(credits, 55);
  }

  const creditsCharged = Math.max(1, Math.min(200, Math.round(credits)));

  let level: MissionComplexityLevel = 'simple';
  if (creditsCharged >= 111) {
    level = 'expert';
  } else if (creditsCharged >= 46) {
    level = 'complex';
  } else if (creditsCharged >= 16) {
    level = 'moderate';
  }

  const tier: 'standard' | 'pro' =
    creditsCharged >= 46 || input.preferredTier === 'pro' || hasCodeAction ? 'pro' : 'standard';

  return {
    creditsCharged,
    level,
    tier,
    toolsCount,
    servicesCount,
    turnCount,
  };
}
