import type { AppLanguage } from '../types';

export interface LanguageOption {
  code: AppLanguage;
  shortLabel: string;
  nativeName: string;
  locale: string;
}

// Top 5 most spoken languages worldwide
export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', shortLabel: 'EN', nativeName: 'English', locale: 'en-US' },
  { code: 'zh', shortLabel: '中文', nativeName: '中文 (简体)', locale: 'zh-CN' },
  { code: 'hi', shortLabel: 'HI', nativeName: 'हिन्दी', locale: 'hi-IN' },
  { code: 'es', shortLabel: 'ES', nativeName: 'Español', locale: 'es-ES' },
  { code: 'fr', shortLabel: 'FR', nativeName: 'Français', locale: 'fr-FR' },
];

export const LANGUAGE_STORAGE_KEY = 'cadence_language';

export function getInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'fr';
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'fr' || saved === 'en' || saved === 'es' || saved === 'zh' || saved === 'hi') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'fr';
}

export function getLocaleForLanguage(lang: AppLanguage): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.locale ?? 'fr-FR';
}

export interface QuickWorkflowItem {
  title: string;
  cardTitle: string;
  serviceLabel: string;
  prompt: string;
}

export interface TranslationBundle {
  languageButtonAria: string;
  languageMenuLabel: string;
  splashSubtitle: string;
  nav: {
    assistant: string;
    briefing: string;
    connections: string;
    quickActions: string;
    openMenu: string;
    closeMenu: string;
    backToAssistant: string;
  };
  breadcrumbs: {
    assistant: string;
    briefing: string;
    connections: string;
  };
  topbar: {
    signInGoogle: string;
    connecting: string;
    newConversation: string;
    openAssistant: string;
  };
  sidebar: {
    githubLabel: string;
    vscodeLabel: string;
    vercelLabel: string;
    connected: string;
    connect: string;
    online: string;
    autoSynced: string;
    downloadZip: string;
  };
  welcome: {
    headline: string;
    subtitlePrefix: string;
    subtitleSuffix: string;
    workspaceConnected: string;
    activeServicesSummary: string;
    viewBriefing: string;
    syncing: string;
    offline: string;
    notConnected: string;
    vscodeOnline: string;
    autoViaGithub: string;
    reposCount: (n: number) => string;
    projectsCount: (n: number) => string;
    connectVscodeBtn: string;
    connectGithubTitle: string;
    connectGithubDesc: string;
    connectGithubBtn: string;
    connectVercelBtn: string;
  };
  workflows: QuickWorkflowItem[];
  chat: {
    placeholder: string;
    sendAria: string;
    safetyNotice: string;
    keyboardHint: string;
    thinking: string;
    operationDone: string;
    unexpectedError: string;
    requestErrorPrefix: string;
    tracesCount: (n: number) => string;
    statusAttention: string;
    statusPending: string;
    statusVerified: string;
    openLink: string;
    reconnectNeeded: string;
    connectedAccountsBtn: string;
    confirmPrefix: string;
    openItem: string;
  };
  pending: {
    validationRequired: string;
    statusPending: string;
    statusExecuting: string;
    statusExecuted: string;
    statusCancelled: string;
    statusError: string;
    defaultExecutedMsg: string;
    cancelledMsg: string;
    defaultErrorMsg: string;
    checkConnections: string;
    cancel: string;
    confirmAndExecute: string;
    openItem: string;
  };
  briefing: {
    title: string;
    subtitle: string;
    synthesizeBtn: string;
    synthesizePrompt: string;
    refreshBtn: string;
    connected: string;
    notConnected: string;
    open: string;
    vscodeTitle: string;
    vscodeOnline: string;
    vscodeAutoMode: string;
    vscodeOffline: string;
    vscodeConnectFallback: string;
    vscodeWorkspace: string;
    vscodeBranch: string;
    vscodeInspectBtn: string;
    vscodeInspectPrompt: string;
    configureBridgeBtn: string;
    githubTitle: string;
    reposCount: (n: number) => string;
    githubEmpty: string;
    githubConnectFallback: string;
    privateRepo: string;
    publicRepo: string;
    branch: string;
    updatedOn: string;
    explore: string;
    explorePrompt: (fullName: string, owner: string, repo: string, branch: string) => string;
    vercelTitle: string;
    projectsCount: (n: number) => string;
    vercelEmpty: string;
    vercelAutoEmpty: string;
    vercelAutoDeployPrompt: string;
    vercelConnectFallback: string;
    vercelConnectBtn: string;
    deployBtn: string;
    deployPrompt: (projectName: string, gitRepo?: string) => string;
    latestState: string;
    linkedRepo: string;
  };
  connections: {
    title: string;
    subtitle: string;
    githubHubBadge: string;
    autoViaGithub: string;
    vscodeAutoActive: string;
    vscodeManualOptional: string;
    vercelAutoActive: string;
    vercelManualOptional: string;
    googleTitle: string;
    googleSubtitle: string;
    googlePersistentBadge: string;
    notConnected: string;
    googleDefaultName: string;
    switchAccount: string;
    signOut: string;
    googlePromptDesc: string;
    githubTitle: string;
    githubSubtitle: string;
    connected: string;
    disconnectGithub: string;
    githubPromptDesc: string;
    connectGithub: string;
    oauthConfigTitle: string;
    oauthConfigDesc: string;
    copy: string;
    copied: string;
    codeReadTitle: string;
    codeReadDesc: string;
    vscodeSyncTitle: string;
    vscodeSyncDesc: string;
    vercelDeployTitle: string;
    vercelDeployDesc: string;
    vscodeCardTitle: string;
    vscodeCardSubtitle: string;
    vscodeConnected: string;
    vscodeOffline: string;
    vscodeWorkspaceLabel: string;
    vscodeBranchLabel: string;
    vscodePromptDesc: string;
    vscodeCommandLabel: string;
    vscodeDownloadScript: string;
    vscodeRefreshStatus: string;
    vscodeFeature1Title: string;
    vscodeFeature1Desc: string;
    vscodeFeature2Title: string;
    vscodeFeature2Desc: string;
    vscodeFeature3Title: string;
    vscodeFeature3Desc: string;
    vercelCardTitle: string;
    vercelCardSubtitle: string;
    vercelConnectDesc: string;
    vercelTokenLabel: string;
    vercelTokenPlaceholder: string;
    vercelConnectBtn: string;
    vercelConnectingBtn: string;
    vercelDisconnectBtn: string;
    vercelSourceEnv: string;
    vercelSourceCookie: string;
    vercelSecurityNote: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  fr: {
    languageButtonAria: 'Changer la langue',
    languageMenuLabel: 'Langue de l’interface',
    splashSubtitle: 'VS Code · GitHub · Vercel',
    nav: {
      assistant: 'Assistant',
      briefing: 'Vue Ingénierie',
      connections: 'Comptes connectés',
      quickActions: 'Actions rapides',
      openMenu: 'Ouvrir le menu',
      closeMenu: 'Fermer la navigation',
      backToAssistant: 'Cadence — Retour à l’assistant',
    },
    breadcrumbs: {
      assistant: 'Agent d’ingénierie',
      briefing: 'Vue Ingénierie',
      connections: 'Comptes connectés',
    },
    topbar: {
      signInGoogle: 'Se connecter avec Google',
      connecting: 'Connexion...',
      newConversation: 'Nouvelle conversation',
      openAssistant: 'Ouvrir l’assistant',
    },
    sidebar: {
      githubLabel: 'GitHub',
      vscodeLabel: 'VS Code · Terminal',
      vercelLabel: 'Vercel',
      connected: 'Connecté',
      connect: 'Connecter',
      online: 'En ligne',
      autoSynced: 'Auto · GitHub',
      downloadZip: 'Télécharger le code (.zip)',
    },
    welcome: {
      headline: 'Agent d’ingénierie autonome pour VS Code, GitHub & Vercel',
      subtitlePrefix: 'Écrivez du code directement dans ',
      subtitleSuffix:
        ' (jamais affiché dans le chat), pilotez votre terminal, versionnez sur GitHub et publiez directement sur Vercel.',
      workspaceConnected: 'Chaîne d’ingénierie',
      activeServicesSummary: 'VS Code · GitHub · Vercel',
      viewBriefing: 'Voir la vue ingénierie',
      syncing: 'Synchronisation...',
      offline: 'Hors ligne',
      notConnected: 'Non connecté',
      vscodeOnline: 'Bridge actif',
      autoViaGithub: 'Auto via GitHub',
      reposCount: (n) => `${n} dépôt(s)`,
      projectsCount: (n) => `${n} projet(s)`,
      connectVscodeBtn: 'Connecter GitHub (Auto)',
      connectGithubTitle: 'Une seule connexion GitHub active VS Code et Vercel automatiquement',
      connectGithubDesc:
        'Dès que GitHub est connecté à Cadence, votre VS Code et votre Vercel liés à ce compte GitHub sont synchronisés automatiquement sans configuration manuelle.',
      connectGithubBtn: 'Connecter GitHub',
      connectVercelBtn: 'Connecter GitHub (Auto)',
    },
    workflows: [
      {
        title: 'Coder dans VS Code & vérifier au terminal',
        cardTitle: 'Inspecter le workspace VS Code et lancer un build',
        serviceLabel: 'VS Code · Terminal',
        prompt:
          'Explore les fichiers de mon workspace VS Code, vérifie git status et la compilation dans le terminal intégré, puis indique les prochaines améliorations sans afficher de code dans le chat.',
      },
      {
        title: 'Explorer un dépôt GitHub',
        cardTitle: 'Analyser un dépôt GitHub et préparer du code',
        serviceLabel: 'GitHub · VS Code',
        prompt:
          'Liste mes dépôts GitHub récents, explore la structure du dépôt principal et identifie une amélioration utile à écrire dans VS Code ou sur branche GitHub.',
      },
      {
        title: 'Gérer versions & Pull Request GitHub',
        cardTitle: 'Préparer une branche, un commit ou une release',
        serviceLabel: 'GitHub · Versioning',
        prompt:
          'Liste mes dépôts et derniers commits GitHub puis aide-moi à préparer une modification propre sur une nouvelle branche avec Pull Request ou tag de version.',
      },
      {
        title: 'Déployer directement sur Vercel',
        cardTitle: 'Vérifier mes projets Vercel et publier en prod',
        serviceLabel: 'Vercel · Production',
        prompt:
          'Liste mes projets Vercel connectés avec leurs URL actuelles et prépare un déploiement preview ou production depuis ma branche GitHub.',
      },
    ],
    chat: {
      placeholder:
        'Décrivez votre mission (ex : « Crée un composant dans VS Code et vérifie npm run build » ou « Déploie mon dépôt sur Vercel »)...',
      sendAria: 'Envoyer la demande',
      safetyNotice: 'Validation obligatoire avant tout commit, commande modificatrice ou déploiement Vercel',
      keyboardHint: 'Entrée pour envoyer · Maj+Entrée pour saut de ligne',
      thinking: 'Orchestration VS Code · GitHub · Vercel en cours...',
      operationDone: 'Opération terminée.',
      unexpectedError: 'Erreur inattendue.',
      requestErrorPrefix: "Une erreur s'est produite :",
      tracesCount: (n) => `${n} opération${n > 1 ? 's' : ''} exécutée${n > 1 ? 's' : ''}`,
      statusAttention: 'Attention requise',
      statusPending: 'Validation requise',
      statusVerified: 'Vérifié',
      openLink: 'Ouvrir',
      reconnectNeeded: 'Connexion requise :',
      connectedAccountsBtn: 'Comptes connectés',
      confirmPrefix: 'Confirmation exécutée :',
      openItem: "Ouvrir l'élément",
    },
    pending: {
      validationRequired: 'Validation explicite requise',
      statusPending: 'En attente',
      statusExecuting: 'Exécution...',
      statusExecuted: 'Exécutée',
      statusCancelled: 'Annulée',
      statusError: 'Échec',
      defaultExecutedMsg: 'Opération confirmée et exécutée.',
      cancelledMsg: "Action annulée. Aucune modification n'a été apportée.",
      defaultErrorMsg: 'Erreur lors de l’exécution.',
      checkConnections: 'Vérifier les connexions',
      cancel: 'Annuler',
      confirmAndExecute: 'Confirmer et exécuter',
      openItem: 'Ouvrir l’élément',
    },
    briefing: {
      title: 'Vue d’ensemble Ingénierie',
      subtitle: 'État en direct de votre workspace VS Code, vos dépôts GitHub et vos déploiements Vercel.',
      synthesizeBtn: 'Synthétiser avec Cadence',
      synthesizePrompt:
        'Fais-moi un point complet sur mon environnement d’ingénierie : état du workspace VS Code, dépôts et commits récents sur GitHub, et état de mes projets Vercel.',
      refreshBtn: 'Actualiser',
      connected: 'Connecté',
      notConnected: 'Non connecté',
      open: 'Ouvrir',
      vscodeTitle: 'VS Code · Workspace & Terminal',
      vscodeOnline: 'Bridge actif',
      vscodeAutoMode: 'Sync GitHub active',
      vscodeOffline: 'Hors ligne',
      vscodeConnectFallback:
        'Connectez GitHub une seule fois pour activer automatiquement la synchronisation VS Code (ou lancez le Bridge local en option).',
      vscodeWorkspace: 'Workspace',
      vscodeBranch: 'Branche Git',
      vscodeInspectBtn: 'Inspecter avec Cadence',
      vscodeInspectPrompt:
        'Liste les fichiers de mon workspace VS Code actif et vérifie l’état du projet.',
      configureBridgeBtn: 'Connecter GitHub',
      githubTitle: 'GitHub · Dépôts récents',
      reposCount: (n) => `${n} dépôt(s)`,
      githubEmpty: 'Aucun dépôt GitHub trouvé.',
      githubConnectFallback:
        'Connectez votre compte GitHub pour activer automatiquement VS Code, le versioning et Vercel.',
      privateRepo: 'Privé',
      publicRepo: 'Public',
      branch: 'Branche',
      updatedOn: 'Mis à jour le',
      explore: 'Explorer',
      explorePrompt: (fullName, owner, repo, branch) =>
        `Explore la structure du dépôt GitHub "${fullName}" (owner: "${owner}", repo: "${repo}", branche: "${branch}") et propose une amélioration dans VS Code ou sur GitHub.`,
      vercelTitle: 'Vercel · Projets & Déploiements',
      projectsCount: (n) => `${n} projet(s)`,
      vercelEmpty: 'Aucun projet Vercel détecté pour le moment.',
      vercelAutoEmpty:
        'Vercel est relié automatiquement via GitHub. Lancez un premier déploiement ou vérifiez vos dépôts liés sur Vercel.',
      vercelAutoDeployPrompt:
        'Liste mes dépôts GitHub et prépare un déploiement automatique sur Vercel depuis la branche principale.',
      vercelConnectFallback:
        'Connectez votre compte GitHub pour activer automatiquement vos déploiements Vercel.',
      vercelConnectBtn: 'Connecter GitHub',
      deployBtn: 'Déployer',
      deployPrompt: (projectName, gitRepo) =>
        `Vérifie l’état du projet Vercel "${projectName}"${gitRepo ? ` (dépôt ${gitRepo})` : ''} et prépare un déploiement sur Vercel.`,
      latestState: 'État',
      linkedRepo: 'Dépôt lié',
    },
    connections: {
      title: 'Comptes connectés',
      subtitle:
        'Une seule connexion GitHub relie automatiquement Cadence à votre VS Code et à votre compte Vercel.',
      githubHubBadge: 'Hub automatique unique',
      autoViaGithub: 'Connecté automatiquement via GitHub',
      vscodeAutoActive:
        'Synchronisation automatique active via GitHub : le code rédigé par Cadence est poussé sur votre dépôt GitHub et prêt dans VS Code / github.dev sans aucune commande manuelle.',
      vscodeManualOptional: 'Option avancée : connecter aussi le terminal local VS Code en direct',
      vercelAutoActive:
        'Synchronisation automatique active via GitHub : les déploiements et aperçus Vercel sont détectés et déclenchés automatiquement via votre intégration GitHub ↔ Vercel.',
      vercelManualOptional: 'Option avancée : utiliser un jeton Vercel direct (facultatif)',
      googleTitle: 'Session Cadence (Compte Google)',
      googleSubtitle: 'Connexion persistante · Portefeuille de crédits & préférences sauvegardés automatiquement',
      googlePersistentBadge: 'Session persistante active',
      notConnected: 'Non connecté',
      googleDefaultName: 'Compte Google',
      switchAccount: 'Changer de compte',
      signOut: 'Se déconnecter',
      googlePromptDesc:
        'Votre compte Google sert uniquement à maintenir votre session et vos crédits Cadence d’une visite à l’autre, sans aucune réactivation requise.',
      githubTitle: 'GitHub · Hub central (VS Code & Vercel automatiques)',
      githubSubtitle: 'Une connexion unique active le code, VS Code, le versioning et Vercel',
      connected: 'Connecté',
      disconnectGithub: 'Déconnecter GitHub',
      githubPromptDesc:
        "Connectez votre compte GitHub une seule fois : Cadence activera automatiquement la synchro VS Code et le déploiement Vercel liés à votre GitHub.",
      connectGithub: 'Connecter GitHub',
      oauthConfigTitle: 'Configuration OAuth requise (GITHUB_CLIENT_ID et GITHUB_CLIENT_SECRET)',
      oauthConfigDesc:
        "Créez une application OAuth sur GitHub Developer Settings avec l'URL de rappel suivante, puis ajoutez vos identifiants dans les Secrets / Variables d'environnement :",
      copy: 'Copier',
      copied: 'Copié',
      codeReadTitle: 'Lecture de code',
      codeReadDesc: 'Liste les dépôts, branches et commits pour analyser votre projet avant toute modification.',
      vscodeSyncTitle: 'VS Code automatique',
      vscodeSyncDesc: 'Synchronisé dès la connexion GitHub : code poussé sans encombrer le chat et ouvrable en 1 clic.',
      vercelDeployTitle: 'Vercel automatique',
      vercelDeployDesc: 'Les déploiements Vercel sont déclenchés et suivis automatiquement via votre compte GitHub.',
      vscodeCardTitle: 'VS Code & Terminal intégré',
      vscodeCardSubtitle: 'Actif automatiquement via GitHub · Bridge terminal local en option',
      vscodeConnected: 'Bridge actif',
      vscodeOffline: 'Non connecté',
      vscodeWorkspaceLabel: 'Workspace ouvert',
      vscodeBranchLabel: 'Branche Git',
      vscodePromptDesc:
        'Optionnel : exécutez cette commande dans le terminal intégré de VS Code si vous souhaitez aussi piloter votre dossier et terminal local en temps réel :',
      vscodeCommandLabel: 'Commande de liaison VS Code (macOS / Linux / Windows)',
      vscodeDownloadScript: 'Télécharger cadence-bridge.mjs',
      vscodeRefreshStatus: 'Vérifier l’état',
      vscodeFeature1Title: 'Code dans VS Code uniquement',
      vscodeFeature1Desc: 'Cadence crée et ouvre les fichiers directement dans VS Code ou github.dev, sans encombrer le chat.',
      vscodeFeature2Title: 'Terminal VS Code piloté',
      vscodeFeature2Desc: 'Lint, build et tests s’exécutent en direct ; git push ou npm install demandent votre validation 1-clic.',
      vscodeFeature3Title: 'Périmètre protégé',
      vscodeFeature3Desc: 'Le bridge reste strictement confiné au dossier ouvert et bloque l’accès à .env et .git.',
      vercelCardTitle: 'Vercel · Déploiement automatique',
      vercelCardSubtitle: 'Actif automatiquement via GitHub · Jeton API direct facultatif',
      vercelConnectDesc:
        'Connectez simplement GitHub ci-dessus pour déployer automatiquement sur Vercel. Vous pouvez aussi ajouter un jeton Vercel ici en option :',
      vercelTokenLabel: 'Jeton personnel Vercel (vercel.com/account/tokens)',
      vercelTokenPlaceholder: 'Collez votre jeton Vercel...',
      vercelConnectBtn: 'Connecter Vercel',
      vercelConnectingBtn: 'Vérification...',
      vercelDisconnectBtn: 'Déconnecter Vercel',
      vercelSourceEnv: 'Connecté via VERCEL_TOKEN serveur',
      vercelSourceCookie: 'Session chiffrée (cookie HttpOnly)',
      vercelSecurityNote: 'Votre jeton est chiffré côté serveur (AES-256-GCM) et n’est jamais exposé au navigateur.',
    },
  },
  en: {
    languageButtonAria: 'Change language',
    languageMenuLabel: 'Interface language',
    splashSubtitle: 'VS Code · GitHub · Vercel',
    nav: {
      assistant: 'Assistant',
      briefing: 'Engineering Overview',
      connections: 'Connected Accounts',
      quickActions: 'Quick Actions',
      openMenu: 'Open menu',
      closeMenu: 'Close navigation',
      backToAssistant: 'Cadence — Back to assistant',
    },
    breadcrumbs: {
      assistant: 'Engineering Agent',
      briefing: 'Engineering Overview',
      connections: 'Connected Accounts',
    },
    topbar: {
      signInGoogle: 'Sign in with Google',
      connecting: 'Connecting...',
      newConversation: 'New conversation',
      openAssistant: 'Open assistant',
    },
    sidebar: {
      githubLabel: 'GitHub',
      vscodeLabel: 'VS Code · Terminal',
      vercelLabel: 'Vercel',
      connected: 'Connected',
      connect: 'Connect',
      online: 'Online',
      autoSynced: 'Auto · GitHub',
      downloadZip: 'Download code (.zip)',
    },
    welcome: {
      headline: 'Autonomous engineering agent for VS Code, GitHub & Vercel',
      subtitlePrefix: 'Write code straight into ',
      subtitleSuffix:
        ' (never dumped in chat), drive your integrated terminal, version on GitHub, and deploy straight to Vercel.',
      workspaceConnected: 'Engineering pipeline',
      activeServicesSummary: 'VS Code · GitHub · Vercel',
      viewBriefing: 'Open engineering view',
      syncing: 'Syncing...',
      offline: 'Offline',
      notConnected: 'Not connected',
      vscodeOnline: 'Bridge active',
      autoViaGithub: 'Auto via GitHub',
      reposCount: (n) => `${n} repo(s)`,
      projectsCount: (n) => `${n} project(s)`,
      connectVscodeBtn: 'Connect GitHub (Auto)',
      connectGithubTitle: 'One GitHub sign-in connects VS Code and Vercel automatically',
      connectGithubDesc:
        'Once GitHub is connected to Cadence, your GitHub-linked VS Code workspace and Vercel projects sync automatically without manual token setup.',
      connectGithubBtn: 'Connect GitHub',
      connectVercelBtn: 'Connect GitHub (Auto)',
    },
    workflows: [
      {
        title: 'Code in VS Code & check terminal',
        cardTitle: 'Inspect VS Code workspace and run build checks',
        serviceLabel: 'VS Code · Terminal',
        prompt:
          'List the files in my active VS Code workspace, run git status and build verification in the integrated terminal, and summarize findings without printing code blocks in chat.',
      },
      {
        title: 'Explore a GitHub repository',
        cardTitle: 'Inspect a GitHub repo and propose code improvements',
        serviceLabel: 'GitHub · VS Code',
        prompt:
          'List my recent GitHub repositories, inspect the main repository structure, and suggest a helpful code improvement to write in VS Code or on a GitHub branch.',
      },
      {
        title: 'Manage versions & GitHub PRs',
        cardTitle: 'Prepare a branch, commit, or version release',
        serviceLabel: 'GitHub · Versioning',
        prompt:
          'List my GitHub repositories and recent commits, then help me prepare a clean code change on a new branch with a Pull Request or release tag.',
      },
      {
        title: 'Deploy directly to Vercel',
        cardTitle: 'Inspect Vercel projects and deploy live',
        serviceLabel: 'Vercel · Production',
        prompt:
          'List my connected Vercel projects with their live URLs and prepare a preview or production deployment from my GitHub branch.',
      },
    ],
    chat: {
      placeholder:
        'Describe your mission (e.g. "Create a component in VS Code and run npm run build" or "Deploy my repo to Vercel")...',
      sendAria: 'Send request',
      safetyNotice: 'Explicit confirmation required before commits, write terminal commands, or Vercel deploys',
      keyboardHint: 'Enter to send · Shift+Enter for new line',
      thinking: 'Orchestrating VS Code · GitHub · Vercel...',
      operationDone: 'Operation complete.',
      unexpectedError: 'Unexpected error.',
      requestErrorPrefix: 'An error occurred:',
      tracesCount: (n) => `${n} operation${n > 1 ? 's' : ''} executed`,
      statusAttention: 'Attention needed',
      statusPending: 'Approval required',
      statusVerified: 'Verified',
      openLink: 'Open',
      reconnectNeeded: 'Connection required:',
      connectedAccountsBtn: 'Connected Accounts',
      confirmPrefix: 'Confirmed and executed:',
      openItem: 'Open item',
    },
    pending: {
      validationRequired: 'Explicit confirmation required',
      statusPending: 'Pending',
      statusExecuting: 'Executing...',
      statusExecuted: 'Executed',
      statusCancelled: 'Cancelled',
      statusError: 'Failed',
      defaultExecutedMsg: 'Action confirmed and executed.',
      cancelledMsg: 'Action cancelled. No changes were made.',
      defaultErrorMsg: 'Execution failed.',
      checkConnections: 'Check connections',
      cancel: 'Cancel',
      confirmAndExecute: 'Confirm and execute',
      openItem: 'Open item',
    },
    briefing: {
      title: 'Engineering Overview',
      subtitle: 'Live status across your VS Code workspace, GitHub repositories, and Vercel deployments.',
      synthesizeBtn: 'Synthesize with Cadence',
      synthesizePrompt:
        'Give me an engineering status report: active VS Code workspace state, recent GitHub repositories & commits, and current Vercel project deployments.',
      refreshBtn: 'Refresh',
      connected: 'Connected',
      notConnected: 'Not connected',
      open: 'Open',
      vscodeTitle: 'VS Code · Workspace & Terminal',
      vscodeOnline: 'Bridge active',
      vscodeAutoMode: 'GitHub sync active',
      vscodeOffline: 'Offline',
      vscodeConnectFallback:
        'Connect GitHub once to enable automatic VS Code synchronization (or optionally start the local Bridge).',
      vscodeWorkspace: 'Workspace',
      vscodeBranch: 'Git branch',
      vscodeInspectBtn: 'Inspect with Cadence',
      vscodeInspectPrompt:
        'List the files in my active VS Code workspace and verify project status.',
      configureBridgeBtn: 'Connect GitHub',
      githubTitle: 'GitHub · Recent Repositories',
      reposCount: (n) => `${n} repo(s)`,
      githubEmpty: 'No GitHub repositories found.',
      githubConnectFallback:
        'Connect your GitHub account once to automatically activate VS Code, versioning, and Vercel.',
      privateRepo: 'Private',
      publicRepo: 'Public',
      branch: 'Branch',
      updatedOn: 'Updated',
      explore: 'Explore',
      explorePrompt: (fullName, owner, repo, branch) =>
        `Explore the structure of the GitHub repository "${fullName}" (owner: "${owner}", repo: "${repo}", branch: "${branch}") and suggest improvements in VS Code or GitHub.`,
      vercelTitle: 'Vercel · Projects & Deployments',
      projectsCount: (n) => `${n} project(s)`,
      vercelEmpty: 'No Vercel projects detected yet.',
      vercelAutoEmpty:
        'Vercel is connected automatically via GitHub. Trigger a deployment or link a repository in Vercel.',
      vercelAutoDeployPrompt:
        'List my GitHub repositories and prepare an automatic Vercel deployment from the main branch.',
      vercelConnectFallback:
        'Connect your GitHub account to automatically enable Vercel deployments.',
      vercelConnectBtn: 'Connect GitHub',
      deployBtn: 'Deploy',
      deployPrompt: (projectName, gitRepo) =>
        `Check the Vercel project "${projectName}"${gitRepo ? ` (repo ${gitRepo})` : ''} and prepare a deployment on Vercel.`,
      latestState: 'Status',
      linkedRepo: 'Linked repo',
    },
    connections: {
      title: 'Connected Accounts',
      subtitle:
        'One GitHub connection automatically links Cadence to your VS Code and Vercel accounts.',
      githubHubBadge: 'Single Automatic Hub',
      autoViaGithub: 'Automatically connected via GitHub',
      vscodeAutoActive:
        'Automatic GitHub sync active: code written by Cadence is synced to your GitHub repo and ready in VS Code / github.dev without manual commands.',
      vscodeManualOptional: 'Advanced option: also link local VS Code terminal live',
      vercelAutoActive:
        'Automatic GitHub sync active: Vercel deployments and previews are discovered and triggered automatically through your GitHub ↔ Vercel link.',
      vercelManualOptional: 'Advanced option: use a direct Vercel token (optional)',
      googleTitle: 'Cadence Session (Google Account)',
      googleSubtitle: 'Persistent sign-in · Credit wallet and settings saved across sessions',
      googlePersistentBadge: 'Persistent session active',
      notConnected: 'Not connected',
      googleDefaultName: 'Google Account',
      switchAccount: 'Switch account',
      signOut: 'Sign out',
      googlePromptDesc:
        'Your Google account keeps your Cadence session and credit wallet signed in automatically across reloads without reactivation.',
      githubTitle: 'GitHub · Central Hub (Auto VS Code & Vercel)',
      githubSubtitle: 'One sign-in activates code sync, VS Code, versioning, and Vercel',
      connected: 'Connected',
      disconnectGithub: 'Disconnect GitHub',
      githubPromptDesc:
        'Connect your GitHub account once: Cadence automatically enables VS Code sync and Vercel deployment linked to your GitHub.',
      connectGithub: 'Connect GitHub',
      oauthConfigTitle: 'OAuth configuration required (GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET)',
      oauthConfigDesc:
        'Create an OAuth App in GitHub Developer Settings with the callback URL below, then add your credentials in Secrets / Environment Variables:',
      copy: 'Copy',
      copied: 'Copied',
      codeReadTitle: 'Code inspection',
      codeReadDesc: 'Lists repositories, branches, and commits to understand your project before proposing edits.',
      vscodeSyncTitle: 'Auto VS Code sync',
      vscodeSyncDesc: 'Active right after GitHub sign-in: code is pushed cleanly without cluttering chat.',
      vercelDeployTitle: 'Auto Vercel deploy',
      vercelDeployDesc: 'Vercel builds and previews are tracked and triggered automatically via GitHub.',
      vscodeCardTitle: 'VS Code & Integrated Terminal',
      vscodeCardSubtitle: 'Automatically active via GitHub · Optional live local terminal bridge',
      vscodeConnected: 'Bridge active',
      vscodeOffline: 'Offline',
      vscodeWorkspaceLabel: 'Open workspace',
      vscodeBranchLabel: 'Git branch',
      vscodePromptDesc:
        'Optional: run this command in your VS Code terminal if you also want live local folder & terminal control:',
      vscodeCommandLabel: 'VS Code Bridge command (macOS / Linux / Windows)',
      vscodeDownloadScript: 'Download cadence-bridge.mjs',
      vscodeRefreshStatus: 'Check status',
      vscodeFeature1Title: 'Code opens in VS Code',
      vscodeFeature1Desc: 'Cadence writes and opens source files in VS Code or github.dev without cluttering chat.',
      vscodeFeature2Title: 'Terminal collaboration',
      vscodeFeature2Desc: 'Lint, typecheck, and build run automatically; git push or installs wait for 1-click approval.',
      vscodeFeature3Title: 'Sandboxed workspace',
      vscodeFeature3Desc: 'Strictly confined to your active VS Code folder, blocking access to .env and .git internals.',
      vercelCardTitle: 'Vercel · Automatic Deploy',
      vercelCardSubtitle: 'Automatically active via GitHub · Direct API token optional',
      vercelConnectDesc:
        'Connect GitHub above to deploy automatically on Vercel. You can also optionally paste a personal Vercel token below:',
      vercelTokenLabel: 'Vercel Personal Access Token (vercel.com/account/tokens)',
      vercelTokenPlaceholder: 'Paste your Vercel token...',
      vercelConnectBtn: 'Connect Vercel',
      vercelConnectingBtn: 'Verifying...',
      vercelDisconnectBtn: 'Disconnect Vercel',
      vercelSourceEnv: 'Connected via server VERCEL_TOKEN',
      vercelSourceCookie: 'Encrypted session (HttpOnly cookie)',
      vercelSecurityNote: 'Your token is encrypted on the server (AES-256-GCM) and never exposed to browser storage.',
    },
  },
  es: {
    languageButtonAria: 'Cambiar idioma',
    languageMenuLabel: 'Idioma de la interfaz',
    splashSubtitle: 'VS Code · GitHub · Vercel',
    nav: {
      assistant: 'Asistente',
      briefing: 'Vista Ingeniería',
      connections: 'Cuentas conectadas',
      quickActions: 'Acciones rápidas',
      openMenu: 'Abrir menú',
      closeMenu: 'Cerrar navegación',
      backToAssistant: 'Cadence — Volver al asistente',
    },
    breadcrumbs: {
      assistant: 'Agente de ingeniería',
      briefing: 'Vista Ingeniería',
      connections: 'Cuentas conectadas',
    },
    topbar: {
      signInGoogle: 'Iniciar sesión con Google',
      connecting: 'Conectando...',
      newConversation: 'Nueva conversación',
      openAssistant: 'Abrir asistente',
    },
    sidebar: {
      githubLabel: 'GitHub',
      vscodeLabel: 'VS Code · Terminal',
      vercelLabel: 'Vercel',
      connected: 'Conectado',
      connect: 'Conectar',
      online: 'En línea',
      autoSynced: 'Auto · GitHub',
      downloadZip: 'Descargar código (.zip)',
    },
    welcome: {
      headline: 'Agente autónomo de ingeniería para VS Code, GitHub y Vercel',
      subtitlePrefix: 'Escribe código directamente en ',
      subtitleSuffix:
        ' (nunca en el chat), controla tu terminal, gestiona versiones en GitHub y publica directamente en Vercel.',
      workspaceConnected: 'Cadena de ingeniería',
      activeServicesSummary: 'VS Code · GitHub · Vercel',
      viewBriefing: 'Ver vista ingeniería',
      syncing: 'Sincronizando...',
      offline: 'Sin conexión',
      notConnected: 'No conectado',
      vscodeOnline: 'Bridge activo',
      autoViaGithub: 'Auto vía GitHub',
      reposCount: (n) => `${n} repositorio(s)`,
      projectsCount: (n) => `${n} proyecto(s)`,
      connectVscodeBtn: 'Conectar GitHub (Auto)',
      connectGithubTitle: 'Conectar GitHub activa VS Code y Vercel automáticamente',
      connectGithubDesc:
        'Una vez conectado GitHub en Cadence, tu VS Code y Vercel vinculados a GitHub se sincronizan automáticamente sin configuración manual.',
      connectGithubBtn: 'Conectar GitHub',
      connectVercelBtn: 'Conectar GitHub (Auto)',
    },
    workflows: [
      {
        title: 'Programar en VS Code y validar en terminal',
        cardTitle: 'Inspeccionar VS Code y ejecutar compilación',
        serviceLabel: 'VS Code · Terminal',
        prompt:
          'Lista los archivos de mi workspace en VS Code, ejecuta git status y verificación de compilación en la terminal integrada, y resume el resultado sin mostrar código en el chat.',
      },
      {
        title: 'Explorar un repositorio GitHub',
        cardTitle: 'Analizar repositorio y proponer código',
        serviceLabel: 'GitHub · VS Code',
        prompt:
          'Lista mis repositorios recientes en GitHub, explora la estructura del repositorio principal y propón una mejora de código para VS Code o rama de GitHub.',
      },
      {
        title: 'Versiones y Pull Requests GitHub',
        cardTitle: 'Preparar rama, commit o release de versión',
        serviceLabel: 'GitHub · Versionado',
        prompt:
          'Lista mis repositorios y últimos commits de GitHub para preparar un cambio limpio en una nueva rama con Pull Request o tag de versión.',
      },
      {
        title: 'Desplegar directamente en Vercel',
        cardTitle: 'Revisar proyectos Vercel y publicar en vivo',
        serviceLabel: 'Vercel · Producción',
        prompt:
          'Lista mis proyectos conectados en Vercel con sus URL actuales y prepara un despliegue preview o production desde mi rama GitHub.',
      },
    ],
    chat: {
      placeholder:
        'Describe tu misión (ej. «Crea un componente en VS Code y ejecuta npm run build» o «Despliega mi repo en Vercel»)...',
      sendAria: 'Enviar solicitud',
      safetyNotice: 'Validación obligatoria antes de commits, comandos de escritura o despliegues en Vercel',
      keyboardHint: 'Enter para enviar · Shift+Enter para salto de línea',
      thinking: 'Orquestando VS Code · GitHub · Vercel...',
      operationDone: 'Operación completada.',
      unexpectedError: 'Error inesperado.',
      requestErrorPrefix: 'Ocurrió un error:',
      tracesCount: (n) => `${n} operación${n > 1 ? 'es' : ''} ejecutada${n > 1 ? 's' : ''}`,
      statusAttention: 'Requiere atención',
      statusPending: 'Validación requerida',
      statusVerified: 'Verificado',
      openLink: 'Abrir',
      reconnectNeeded: 'Conexión requerida:',
      connectedAccountsBtn: 'Cuentas conectadas',
      confirmPrefix: 'Confirmado y ejecutado:',
      openItem: 'Abrir elemento',
    },
    pending: {
      validationRequired: 'Validación explícita requerida',
      statusPending: 'Pendiente',
      statusExecuting: 'Ejecutando...',
      statusExecuted: 'Ejecutada',
      statusCancelled: 'Cancelada',
      statusError: 'Error',
      defaultExecutedMsg: 'Acción confirmada y ejecutada.',
      cancelledMsg: 'Acción cancelada. No se realizaron cambios.',
      defaultErrorMsg: 'Error durante la ejecución.',
      checkConnections: 'Verificar conexiones',
      cancel: 'Cancelar',
      confirmAndExecute: 'Confirmar y ejecutar',
      openItem: 'Abrir elemento',
    },
    briefing: {
      title: 'Vista general de Ingeniería',
      subtitle: 'Estado en tiempo real de tu workspace VS Code, repositorios GitHub y proyectos Vercel.',
      synthesizeBtn: 'Sintetizar con Cadence',
      synthesizePrompt:
        'Hazme un resumen técnico completo: estado del workspace VS Code, repositorios y commits recientes en GitHub, y estado de mis proyectos Vercel.',
      refreshBtn: 'Actualizar',
      connected: 'Conectado',
      notConnected: 'No conectado',
      open: 'Abrir',
      vscodeTitle: 'VS Code · Workspace y Terminal',
      vscodeOnline: 'Bridge activo',
      vscodeAutoMode: 'Sync GitHub activa',
      vscodeOffline: 'Sin conexión',
      vscodeConnectFallback:
        'Conecta GitHub una sola vez para activar la sincronización automática con VS Code (o inicia el Bridge local opcionalmente).',
      vscodeWorkspace: 'Workspace',
      vscodeBranch: 'Rama Git',
      vscodeInspectBtn: 'Inspeccionar con Cadence',
      vscodeInspectPrompt:
        'Lista los archivos de mi workspace activo de VS Code y verifica el estado del proyecto.',
      configureBridgeBtn: 'Conectar GitHub',
      githubTitle: 'GitHub · Repositorios recientes',
      reposCount: (n) => `${n} repositorio(s)`,
      githubEmpty: 'No se encontraron repositorios de GitHub.',
      githubConnectFallback:
        'Conecta tu cuenta de GitHub una sola vez para activar VS Code, versionado y Vercel automáticamente.',
      privateRepo: 'Privado',
      publicRepo: 'Público',
      branch: 'Rama',
      updatedOn: 'Actualizado el',
      explore: 'Explorar',
      explorePrompt: (fullName, owner, repo, branch) =>
        `Explora la estructura del repositorio de GitHub "${fullName}" (owner: "${owner}", repo: "${repo}", rama: "${branch}") y propón mejoras en VS Code o GitHub.`,
      vercelTitle: 'Vercel · Proyectos y Despliegues',
      projectsCount: (n) => `${n} proyecto(s)`,
      vercelEmpty: 'No se encontraron proyectos de Vercel aún.',
      vercelAutoEmpty:
        'Vercel está vinculado automáticamente vía GitHub. Lanza un despliegue o vincula un repositorio en Vercel.',
      vercelAutoDeployPrompt:
        'Lista mis repositorios de GitHub y prepara un despliegue automático en Vercel desde la rama principal.',
      vercelConnectFallback:
        'Conecta tu cuenta de GitHub para activar automáticamente los despliegues en Vercel.',
      vercelConnectBtn: 'Conectar GitHub',
      deployBtn: 'Desplegar',
      deployPrompt: (projectName, gitRepo) =>
        `Revisa el proyecto de Vercel "${projectName}"${gitRepo ? ` (repo ${gitRepo})` : ''} y prepara un despliegue en Vercel.`,
      latestState: 'Estado',
      linkedRepo: 'Repo vinculado',
    },
    connections: {
      title: 'Cuentas conectadas',
      subtitle:
        'Una sola conexión de GitHub enlaza automáticamente Cadence con tu VS Code y tu cuenta de Vercel.',
      githubHubBadge: 'Hub automático único',
      autoViaGithub: 'Conectado automáticamente vía GitHub',
      vscodeAutoActive:
        'Sincronización automática vía GitHub activa: el código escrito por Cadence se guarda en GitHub y queda listo en VS Code / github.dev sin comandos manuales.',
      vscodeManualOptional: 'Opción avanzada: conectar también la terminal local de VS Code en vivo',
      vercelAutoActive:
        'Sincronización automática vía GitHub activa: los despliegues de Vercel se detectan y lanzan automáticamente mediante la integración GitHub ↔ Vercel.',
      vercelManualOptional: 'Opción avanzada: usar un token directo de Vercel (opcional)',
      googleTitle: 'Sesión Cadence (Cuenta de Google)',
      googleSubtitle: 'Inicio de sesión persistente · Créditos y preferencias guardados entre sesiones',
      googlePersistentBadge: 'Sesión persistente activa',
      notConnected: 'No conectado',
      googleDefaultName: 'Cuenta de Google',
      switchAccount: 'Cambiar cuenta',
      signOut: 'Cerrar sesión',
      googlePromptDesc:
        'Tu cuenta de Google mantiene automáticamente tu sesión y tu saldo de créditos entre recargas sin necesidad de reactivación.',
      githubTitle: 'GitHub · Hub central (VS Code y Vercel automáticos)',
      githubSubtitle: 'Una sola conexión activa sincronización de código, VS Code, versiones y Vercel',
      connected: 'Conectado',
      disconnectGithub: 'Desconectar GitHub',
      githubPromptDesc:
        'Conecta tu cuenta de GitHub una sola vez: Cadence activará automáticamente VS Code y Vercel vinculados a tu GitHub.',
      connectGithub: 'Conectar GitHub',
      oauthConfigTitle: 'Configuración OAuth requerida (GITHUB_CLIENT_ID y GITHUB_CLIENT_SECRET)',
      oauthConfigDesc:
        'Crea una OAuth App en GitHub Developer Settings con la siguiente URL de callback y añade tus credenciales en Secrets / Variables de entorno:',
      copy: 'Copiar',
      copied: 'Copiado',
      codeReadTitle: 'Lectura de código',
      codeReadDesc: 'Lista repositorios, ramas y commits para analizar tu proyecto antes de modificar.',
      vscodeSyncTitle: 'VS Code automático',
      vscodeSyncDesc: 'Activo automáticamente al conectar GitHub; listo para abrir en VS Code o github.dev.',
      vercelDeployTitle: 'Vercel automático',
      vercelDeployDesc: 'Los despliegues en Vercel se lanzan y siguen automáticamente vía GitHub.',
      vscodeCardTitle: 'VS Code y Terminal integrado',
      vscodeCardSubtitle: 'Activo automáticamente vía GitHub · Bridge local opcional',
      vscodeConnected: 'Bridge activo',
      vscodeOffline: 'Sin conexión',
      vscodeWorkspaceLabel: 'Carpeta abierta',
      vscodeBranchLabel: 'Rama Git',
      vscodePromptDesc:
        'Opcional: ejecuta este comando en la terminal de VS Code si también deseas controlar tu carpeta y terminal local en directo:',
      vscodeCommandLabel: 'Comando de enlace VS Code (macOS / Linux / Windows)',
      vscodeDownloadScript: 'Descargar cadence-bridge.mjs',
      vscodeRefreshStatus: 'Comprobar estado',
      vscodeFeature1Title: 'Código directo en VS Code',
      vscodeFeature1Desc: 'Cadence escribe y abre los archivos en VS Code o github.dev sin saturar el chat.',
      vscodeFeature2Title: 'Terminal conectada',
      vscodeFeature2Desc: 'Lint, compilación y pruebas se ejecutan al instante; git push o instalaciones requieren aprobación.',
      vscodeFeature3Title: 'Entorno aislado',
      vscodeFeature3Desc: 'Limitado estrictamente a la carpeta abierta, protegiendo .env y .git.',
      vercelCardTitle: 'Vercel · Despliegue automático',
      vercelCardSubtitle: 'Activo automáticamente vía GitHub · Token API directo opcional',
      vercelConnectDesc:
        'Conecta GitHub arriba para desplegar automáticamente en Vercel. También puedes añadir un token personal opcional aquí:',
      vercelTokenLabel: 'Token personal de Vercel (vercel.com/account/tokens)',
      vercelTokenPlaceholder: 'Pega tu token de Vercel...',
      vercelConnectBtn: 'Conectar Vercel',
      vercelConnectingBtn: 'Verificando...',
      vercelDisconnectBtn: 'Desconectar Vercel',
      vercelSourceEnv: 'Conectado mediante VERCEL_TOKEN del servidor',
      vercelSourceCookie: 'Sesión cifrada (cookie HttpOnly)',
      vercelSecurityNote: 'Tu token se cifra en el servidor (AES-256-GCM) y nunca se guarda en el navegador.',
    },
  },
  zh: {
    languageButtonAria: '切换语言',
    languageMenuLabel: '界面语言',
    splashSubtitle: 'VS Code · GitHub · Vercel',
    nav: {
      assistant: '智能助手',
      briefing: '工程总览',
      connections: '已连接账户',
      quickActions: '快捷操作',
      openMenu: '打开菜单',
      closeMenu: '关闭导航',
      backToAssistant: 'Cadence — 返回助手',
    },
    breadcrumbs: {
      assistant: '工程助手',
      briefing: '工程总览',
      connections: '已连接账户',
    },
    topbar: {
      signInGoogle: '使用 Google 登录',
      connecting: '连接中...',
      newConversation: '新建对话',
      openAssistant: '打开助手',
    },
    sidebar: {
      githubLabel: 'GitHub',
      vscodeLabel: 'VS Code · 终端',
      vercelLabel: 'Vercel',
      connected: '已连接',
      connect: '连接',
      online: '在线',
      autoSynced: '自动 · GitHub',
      downloadZip: '下载代码 (.zip)',
    },
    welcome: {
      headline: '面向 VS Code、GitHub 与 Vercel 的自主研发助手',
      subtitlePrefix: '直接在 ',
      subtitleSuffix: ' 中编写并打开代码（不在对话中刷屏输出代码），联动终端、管理 GitHub 版本并直连发布至 Vercel。',
      workspaceConnected: '研发流水线',
      activeServicesSummary: 'VS Code · GitHub · Vercel',
      viewBriefing: '查看工程总览',
      syncing: '同步中...',
      offline: '未连接',
      notConnected: '未连接',
      vscodeOnline: 'Bridge 在线',
      autoViaGithub: 'GitHub 自动同步',
      reposCount: (n) => `${n} 个仓库`,
      projectsCount: (n) => `${n} 个项目`,
      connectVscodeBtn: '连接 GitHub（自动）',
      connectGithubTitle: '只需连接 GitHub，VS Code 与 Vercel 将自动同步启用',
      connectGithubDesc: '在 Cadence 连接 GitHub 后，您关联同一 GitHub 账号的 VS Code 与 Vercel 将自动连通，无需逐个手动配置。',
      connectGithubBtn: '连接 GitHub',
      connectVercelBtn: '连接 GitHub（自动）',
    },
    workflows: [
      {
        title: '在 VS Code 编码并联动终端',
        cardTitle: '检查 VS Code 工作区并运行构建测试',
        serviceLabel: 'VS Code · 终端',
        prompt: '列出当前 VS Code 工作区文件，在集成终端运行 git status 与构建检查，并在对话区输出简洁总结（不要输出代码块）。',
      },
      {
        title: '浏览 GitHub 仓库',
        cardTitle: '分析 GitHub 仓库并提出改进方案',
        serviceLabel: 'GitHub · VS Code',
        prompt: '列出我最近的 GitHub 仓库，查看主仓库结构，并提出可在 VS Code 或 GitHub 分支上实施的代码优化建议。',
      },
      {
        title: 'GitHub 版本管理与 PR',
        cardTitle: '准备新分支、提交或版本发布',
        serviceLabel: 'GitHub · 版本管理',
        prompt: '列出我的 GitHub 仓库和近期提交记录，帮助我在新分支上准备规范修改并创建 Pull Request 或版本标签。',
      },
      {
        title: '直接发布到 Vercel',
        cardTitle: '查看 Vercel 项目并触发线上部署',
        serviceLabel: 'Vercel · 生产环境',
        prompt: '列出已连接的 Vercel 项目及其当前访问链接，并准备从 GitHub 分支发起预览或生产部署。',
      },
    ],
    chat: {
      placeholder: '输入您的研发需求（例如：“在 VS Code 创建组件并运行 npm run build”或“部署到 Vercel”）...',
      sendAria: '发送请求',
      safetyNotice: '任何提交、修改性终端命令或 Vercel 发布前均需人工确认',
      keyboardHint: '按 Enter 发送 · Shift+Enter 换行',
      thinking: '正在协调 VS Code · GitHub · Vercel...',
      operationDone: '操作完成。',
      unexpectedError: '发生意外错误。',
      requestErrorPrefix: '发生错误：',
      tracesCount: (n) => `已执行 ${n} 项操作`,
      statusAttention: '需要注意',
      statusPending: '等待确认',
      statusVerified: '已验证',
      openLink: '打开',
      reconnectNeeded: '需要连接：',
      connectedAccountsBtn: '已连接账户',
      confirmPrefix: '已确认并执行：',
      openItem: '打开项目',
    },
    pending: {
      validationRequired: '需要您的明确确认',
      statusPending: '待确认',
      statusExecuting: '执行中...',
      statusExecuted: '已执行',
      statusCancelled: '已取消',
      statusError: '失败',
      defaultExecutedMsg: '操作已确认并执行。',
      cancelledMsg: '操作已取消，未做任何修改。',
      defaultErrorMsg: '执行失败。',
      checkConnections: '检查连接',
      cancel: '取消',
      confirmAndExecute: '确认并执行',
      openItem: '打开项目',
    },
    briefing: {
      title: '工程环境总览',
      subtitle: '实时查看 VS Code 工作区、GitHub 仓库与 Vercel 项目状态。',
      synthesizeBtn: '由 Cadence 总结',
      synthesizePrompt:
        '请汇总我当前的工程环境状态：VS Code 本地工作区情况、GitHub 近期仓库与提交记录，以及 Vercel 项目部署状态。',
      refreshBtn: '刷新',
      connected: '已连接',
      notConnected: '未连接',
      open: '打开',
      vscodeTitle: 'VS Code · 工作区与终端',
      vscodeOnline: 'Bridge 在线',
      vscodeAutoMode: 'GitHub 自动同步',
      vscodeOffline: '离线',
      vscodeConnectFallback: '只需连接一次 GitHub，即可自动开启 VS Code 同步（也可选配本地 Bridge）。',
      vscodeWorkspace: '工作区',
      vscodeBranch: 'Git 分支',
      vscodeInspectBtn: '用 Cadence 检查',
      vscodeInspectPrompt: '列出当前 VS Code 工作区文件并检查项目状态。',
      configureBridgeBtn: '连接 GitHub',
      githubTitle: 'GitHub · 近期仓库',
      reposCount: (n) => `${n} 个仓库`,
      githubEmpty: '未找到 GitHub 仓库。',
      githubConnectFallback: '连接 GitHub 账户后，将自动启用 VS Code 同步、版本管理与 Vercel 发布。',
      privateRepo: '私有',
      publicRepo: '公开',
      branch: '分支',
      updatedOn: '更新于',
      explore: '浏览',
      explorePrompt: (fullName, owner, repo, branch) =>
        `请浏览 GitHub 仓库 "${fullName}"（owner: "${owner}", repo: "${repo}", 分支: "${branch}"）的结构，并提出可在 VS Code 或 GitHub 实施的改进建议。`,
      vercelTitle: 'Vercel · 项目与部署',
      projectsCount: (n) => `${n} 个项目`,
      vercelEmpty: '暂未检测到 Vercel 项目。',
      vercelAutoEmpty: 'Vercel 已通过 GitHub 自动连通。触发一次部署或在 Vercel 关联仓库即可显示。',
      vercelAutoDeployPrompt: '列出我的 GitHub 仓库并准备从主分支自动部署到 Vercel。',
      vercelConnectFallback: '连接 GitHub 账户后将自动启用 Vercel 部署。',
      vercelConnectBtn: '连接 GitHub',
      deployBtn: '部署',
      deployPrompt: (projectName, gitRepo) =>
        `请检查 Vercel 项目 "${projectName}"${gitRepo ? `（仓库 ${gitRepo}）` : ''} 并准备执行部署。`,
      latestState: '状态',
      linkedRepo: '关联仓库',
    },
    connections: {
      title: '已连接账户',
      subtitle: '一次连接 GitHub，即可自动打通 VS Code 与 Vercel 工作流。',
      githubHubBadge: '统一自动枢纽',
      autoViaGithub: '已通过 GitHub 自动连接',
      vscodeAutoActive: 'GitHub 自动同步已启用：Cadence 编写的代码将自动同步至 GitHub，可在 VS Code / github.dev 直接使用，无需手动配置。',
      vscodeManualOptional: '高级选项：同时连接本地 VS Code 实时终端',
      vercelAutoActive: 'GitHub 自动同步已启用：Vercel 部署与预览将通过 GitHub ↔ Vercel 集成自动识别并触发。',
      vercelManualOptional: '高级选项：填写直连 Vercel Token（可选）',
      googleTitle: 'Cadence 会话账户 (Google)',
      googleSubtitle: '持久登录 · 积分钱包与设置跨会话自动保留',
      googlePersistentBadge: '持久会话已启用',
      notConnected: '未连接',
      googleDefaultName: 'Google 账户',
      switchAccount: '切换账户',
      signOut: '退出登录',
      googlePromptDesc: '您的 Google 账户仅用于在多次访问间保持 Cadence 登录状态与积分钱包，无需重复重新激活。',
      githubTitle: 'GitHub · 核心枢纽（自动同步 VS Code & Vercel）',
      githubSubtitle: '一次登录自动启用代码同步、VS Code、版本管理与 Vercel',
      connected: '已连接',
      disconnectGithub: '断开 GitHub',
      githubPromptDesc: '只需连接一次 GitHub，Cadence 将自动激活关联该账号的 VS Code 同步与 Vercel 部署能力。',
      connectGithub: '连接 GitHub',
      oauthConfigTitle: '需要 OAuth 配置 (GITHUB_CLIENT_ID 与 GITHUB_CLIENT_SECRET)',
      oauthConfigDesc: '请在 GitHub Developer Settings 使用以下回调 URL 创建 OAuth App，并将密钥添加到环境变量中：',
      copy: '复制',
      copied: '已复制',
      codeReadTitle: '代码读取',
      codeReadDesc: '在提出任何修改前，自动列出仓库、分支与提交记录进行分析。',
      vscodeSyncTitle: 'VS Code 自动同步',
      vscodeSyncDesc: '连接 GitHub 后自动启用，代码推送直达编辑器且不刷屏对话区。',
      vercelDeployTitle: 'Vercel 自动发布',
      vercelDeployDesc: '自动通过 GitHub 集成跟踪并触发 Vercel 生产与预览部署。',
      vscodeCardTitle: 'VS Code 与集成终端 Bridge',
      vscodeCardSubtitle: '已通过 GitHub 自动同步 · 本地实时终端为可选项',
      vscodeConnected: 'Bridge 在线',
      vscodeOffline: '未连接',
      vscodeWorkspaceLabel: '当前工作区',
      vscodeBranchLabel: 'Git 分支',
      vscodePromptDesc: '可选：如需在本地 VS Code 中实时联动文件夹与终端，可运行以下命令：',
      vscodeCommandLabel: 'VS Code 连接命令（macOS / Linux / Windows）',
      vscodeDownloadScript: '下载 cadence-bridge.mjs',
      vscodeRefreshStatus: '刷新状态',
      vscodeFeature1Title: '代码直达 VS Code',
      vscodeFeature1Desc: 'Cadence 将代码写入 VS Code 或 github.dev，对话区保持简洁摘要。',
      vscodeFeature2Title: '终端双向通信',
      vscodeFeature2Desc: '构建与检查命令自动执行，git push 或安装依赖需经您一键确认。',
      vscodeFeature3Title: '工作区安全隔离',
      vscodeFeature3Desc: '仅限当前 VS Code 目录内读写，自动屏蔽 .env 与 .git 敏感文件。',
      vercelCardTitle: 'Vercel · 自动部署',
      vercelCardSubtitle: '已通过 GitHub 自动同步 · 直连 API Token 为可选项',
      vercelConnectDesc: '只需在上方连接 GitHub 即可自动部署至 Vercel；如有需要也可在此选填个人 Token：',
      vercelTokenLabel: 'Vercel 个人访问令牌 (vercel.com/account/tokens)',
      vercelTokenPlaceholder: '粘贴您的 Vercel Token...',
      vercelConnectBtn: '连接 Vercel',
      vercelConnectingBtn: '验证中...',
      vercelDisconnectBtn: '断开 Vercel',
      vercelSourceEnv: '已通过服务端 VERCEL_TOKEN 连接',
      vercelSourceCookie: '加密会话（HttpOnly Cookie）',
      vercelSecurityNote: '令牌通过服务端 AES-256-GCM 加密保存，绝不暴露给浏览器本地存储。',
    },
  },
  hi: {
    languageButtonAria: 'भाषा बदलें',
    languageMenuLabel: 'इंटरफ़ेस भाषा',
    splashSubtitle: 'VS Code · GitHub · Vercel',
    nav: {
      assistant: 'सहायक',
      briefing: 'इंजीनियरिंग दृश्य',
      connections: 'जुड़े खाते',
      quickActions: 'त्वरित कार्य',
      openMenu: 'मेनू खोलें',
      closeMenu: 'नेविगेशन बंद करें',
      backToAssistant: 'Cadence — सहायक पर लौटें',
    },
    breadcrumbs: {
      assistant: 'इंजीनियरिंग एजेंट',
      briefing: 'इंजीनियरिंग दृश्य',
      connections: 'जुड़े खाते',
    },
    topbar: {
      signInGoogle: 'Google से साइन इन करें',
      connecting: 'कनेक्ट हो रहा है...',
      newConversation: 'नई बातचीत',
      openAssistant: 'सहायक खोलें',
    },
    sidebar: {
      githubLabel: 'GitHub',
      vscodeLabel: 'VS Code · टर्मिनल',
      vercelLabel: 'Vercel',
      connected: 'जुड़ा हुआ',
      connect: 'जोड़ें',
      online: 'ऑनलाइन',
      autoSynced: 'ऑटो · GitHub',
      downloadZip: 'कोड डाउनलोड करें (.zip)',
    },
    welcome: {
      headline: 'VS Code, GitHub और Vercel के लिए स्वायत्त इंजीनियरिंग एजेंट',
      subtitlePrefix: 'सीधे ',
      subtitleSuffix:
        ' में कोड लिखें (चैट में कोड दिखाए बिना), टर्मिनल चलाएँ, GitHub वर्ज़न प्रबंधित करें और सीधे Vercel पर पब्लिश करें।',
      workspaceConnected: 'इंजीनियरिंग पाइपलाइन',
      activeServicesSummary: 'VS Code · GitHub · Vercel',
      viewBriefing: 'इंजीनियरिंग दृश्य देखें',
      syncing: 'सिंक हो रहा है...',
      offline: 'ऑफ़लाइन',
      notConnected: 'जुड़ा नहीं है',
      vscodeOnline: 'Bridge सक्रिय',
      autoViaGithub: 'GitHub से ऑटो',
      reposCount: (n) => `${n} रिपॉज़िटरी`,
      projectsCount: (n) => `${n} प्रोजेक्ट`,
      connectVscodeBtn: 'GitHub जोड़ें (ऑटो)',
      connectGithubTitle: 'एक बार GitHub जोड़ने से VS Code और Vercel स्वतः सक्रिय हो जाते हैं',
      connectGithubDesc:
        'Cadence से GitHub जुड़ते ही आपके GitHub से जुड़े VS Code और Vercel बिना किसी मैनुअल सेटअप के अपने आप सिंक हो जाते हैं।',
      connectGithubBtn: 'GitHub जोड़ें',
      connectVercelBtn: 'GitHub जोड़ें (ऑटो)',
    },
    workflows: [
      {
        title: 'VS Code में कोड करें और टर्मिनल जाँचें',
        cardTitle: 'VS Code कार्यक्षेत्र देखें और बिल्ड चलाएँ',
        serviceLabel: 'VS Code · टर्मिनल',
        prompt:
          'मेरे सक्रिय VS Code कार्यक्षेत्र की फ़ाइलें दिखाएँ, एकीकृत टर्मिनल में git status और बिल्ड जाँच चलाएँ, और चैट में कोड दिखाए बिना सारांश दें।',
      },
      {
        title: 'GitHub रिपॉज़िटरी देखें',
        cardTitle: 'रिपॉज़िटरी का विश्लेषण करें और सुधार सुझाएँ',
        serviceLabel: 'GitHub · VS Code',
        prompt:
          'मेरी हाल की GitHub रिपॉज़िटरी सूचीबद्ध करें, मुख्य रिपॉज़िटरी की संरचना देखें और VS Code या GitHub ब्रांच के लिए उपयोगी कोड सुधार सुझाएँ।',
      },
      {
        title: 'GitHub वर्ज़न और Pull Request',
        cardTitle: 'ब्रांच, कमिट या वर्ज़न रिलीज़ तैयार करें',
        serviceLabel: 'GitHub · वर्ज़निंग',
        prompt:
          'मेरी GitHub रिपॉज़िटरी और हालिया कमिट दिखाएँ ताकि हम एक नई ब्रांच पर स्वच्छ बदलाव और Pull Request या रिलीज़ टैग तैयार कर सकें।',
      },
      {
        title: 'सीधे Vercel पर डिप्लॉय करें',
        cardTitle: 'Vercel प्रोजेक्ट देखें और लाइव पब्लिश करें',
        serviceLabel: 'Vercel · प्रोडक्शन',
        prompt:
          'मेरे जुड़े हुए Vercel प्रोजेक्ट और उनके लाइव URL दिखाएँ, और मेरी GitHub ब्रांच से प्रीव्यू या प्रोडक्शन डिप्लॉयमेंट तैयार करें।',
      },
    ],
    chat: {
      placeholder:
        'अपना कार्य लिखें (उदा. "VS Code में नया घटक बनाएँ और npm run build चलाएँ" या "Vercel पर डिप्लॉय करें")...',
      sendAria: 'अनुरोध भेजें',
      safetyNotice: 'किसी भी कमिट, टर्मिनल बदलाव या Vercel डिप्लॉय से पहले आपकी पुष्टि अनिवार्य है',
      keyboardHint: 'भेजने के लिए Enter · नई पंक्ति के लिए Shift+Enter',
      thinking: 'VS Code · GitHub · Vercel समन्वय जारी है...',
      operationDone: 'कार्य पूरा हुआ।',
      unexpectedError: 'अनपेक्षित त्रुटि।',
      requestErrorPrefix: 'एक त्रुटि हुई:',
      tracesCount: (n) => `${n} क्रियाएँ निष्पादित`,
      statusAttention: 'ध्यान आवश्यक',
      statusPending: 'स्वीकृति आवश्यक',
      statusVerified: 'सत्यापित',
      openLink: 'खोलें',
      reconnectNeeded: 'कनेक्शन आवश्यक:',
      connectedAccountsBtn: 'जुड़े खाते',
      confirmPrefix: 'पुष्टि और निष्पादित:',
      openItem: 'आइटम खोलें',
    },
    pending: {
      validationRequired: 'स्पष्ट स्वीकृति आवश्यक',
      statusPending: 'लंबित',
      statusExecuting: 'निष्पादित हो रहा है...',
      statusExecuted: 'पूर्ण',
      statusCancelled: 'रद्द',
      statusError: 'विफल',
      defaultExecutedMsg: 'क्रिया की पुष्टि हुई और सफलतापूर्वक निष्पादित की गई।',
      cancelledMsg: 'क्रिया रद्द कर दी गई। कोई बदलाव नहीं किया गया।',
      defaultErrorMsg: 'निष्पादन के दौरान त्रुटि।',
      checkConnections: 'कनेक्शन जाँचें',
      cancel: 'रद्द करें',
      confirmAndExecute: 'पुष्टि करें और चलाएँ',
      openItem: 'आइटम खोलें',
    },
    briefing: {
      title: 'इंजीनियरिंग अवलोकन',
      subtitle: 'आपके VS Code कार्यक्षेत्र, GitHub रिपॉज़िटरी और Vercel डिप्लॉयमेंट की लाइव स्थिति।',
      synthesizeBtn: 'Cadence से सारांश लें',
      synthesizePrompt:
        'मुझे मेरे इंजीनियरिंग परिवेश की पूरी रिपोर्ट दें: सक्रिय VS Code कार्यक्षेत्र, हालिया GitHub रिपॉज़िटरी व कमिट, और Vercel प्रोजेक्ट स्थिति।',
      refreshBtn: 'रीफ़्रेश करें',
      connected: 'जुड़ा हुआ',
      notConnected: 'जुड़ा नहीं है',
      open: 'खोलें',
      vscodeTitle: 'VS Code · कार्यक्षेत्र और टर्मिनल',
      vscodeOnline: 'Bridge सक्रिय',
      vscodeAutoMode: 'GitHub सिंक सक्रिय',
      vscodeOffline: 'ऑफ़लाइन',
      vscodeConnectFallback:
        'स्वचालित VS Code सिंक चालू करने के लिए एक बार GitHub जोड़ें (या वैकल्पिक रूप से लोकल Bridge चलाएँ)।',
      vscodeWorkspace: 'कार्यक्षेत्र',
      vscodeBranch: 'Git ब्रांच',
      vscodeInspectBtn: 'Cadence से जाँचें',
      vscodeInspectPrompt: 'सक्रिय VS Code कार्यक्षेत्र की फ़ाइलें दिखाएँ और प्रोजेक्ट स्थिति जाँचें।',
      configureBridgeBtn: 'GitHub जोड़ें',
      githubTitle: 'GitHub · हालिया रिपॉज़िटरी',
      reposCount: (n) => `${n} रिपॉज़िटरी`,
      githubEmpty: 'कोई GitHub रिपॉज़िटरी नहीं मिली।',
      githubConnectFallback:
        'VS Code, वर्ज़निंग और Vercel को स्वतः चालू करने के लिए अपना GitHub खाता जोड़ें।',
      privateRepo: 'निजी',
      publicRepo: 'सार्वजनिक',
      branch: 'ब्रांच',
      updatedOn: 'अपडेट किया गया',
      explore: 'एक्सप्लोर करें',
      explorePrompt: (fullName, owner, repo, branch) =>
        `GitHub रिपॉज़िटरी "${fullName}" (owner: "${owner}", repo: "${repo}", ब्रांच: "${branch}") की संरचना देखें और VS Code या GitHub के लिए सुधार सुझाएँ।`,
      vercelTitle: 'Vercel · प्रोजेक्ट और डिप्लॉयमेंट',
      projectsCount: (n) => `${n} प्रोजेक्ट`,
      vercelEmpty: 'अभी तक कोई Vercel प्रोजेक्ट नहीं मिला।',
      vercelAutoEmpty:
        'Vercel आपके GitHub से स्वतः जुड़ा है। पहला डिप्लॉय शुरू करें या Vercel में रिपॉज़िटरी लिंक करें।',
      vercelAutoDeployPrompt:
        'मेरी GitHub रिपॉज़िटरी सूचीबद्ध करें और मुख्य ब्रांच से Vercel पर स्वचालित डिप्लॉय तैयार करें।',
      vercelConnectFallback:
        'स्वचालित Vercel डिप्लॉयमेंट सक्रिय करने के लिए अपना GitHub खाता जोड़ें।',
      vercelConnectBtn: 'GitHub जोड़ें',
      deployBtn: 'डिप्लॉय करें',
      deployPrompt: (projectName, gitRepo) =>
        `Vercel प्रोजेक्ट "${projectName}"${gitRepo ? ` (रिपॉज़िटरी ${gitRepo})` : ''} की स्थिति जाँचें और डिप्लॉयमेंट तैयार करें।`,
      latestState: 'स्थिति',
      linkedRepo: 'जुड़ी रिपॉज़िटरी',
    },
    connections: {
      title: 'जुड़े खाते',
      subtitle: 'केवल एक GitHub कनेक्शन Cadence को आपके VS Code और Vercel से स्वतः जोड़ देता है।',
      githubHubBadge: 'एकल स्वचालित हब',
      autoViaGithub: 'GitHub के माध्यम से स्वतः जुड़ा',
      vscodeAutoActive:
        'GitHub स्वचालित सिंक सक्रिय: Cadence द्वारा लिखा गया कोड बिना किसी मैनुअल कमांड के GitHub और VS Code / github.dev के लिए तैयार रहता है।',
      vscodeManualOptional: 'उन्नत विकल्प: लोकल VS Code लाइव टर्मिनल भी जोड़ें',
      vercelAutoActive:
        'GitHub स्वचालित सिंक सक्रिय: GitHub ↔ Vercel एकीकरण से Vercel डिप्लॉयमेंट स्वतः पहचाने और चलाए जाते हैं।',
      vercelManualOptional: 'उन्नत विकल्प: सीधा Vercel टोकन उपयोग करें (वैकल्पिक)',
      googleTitle: 'Cadence सत्र (Google खाता)',
      googleSubtitle: 'स्थायी साइन-इन · क्रेडिट वॉलेट और प्राथमिकताएँ स्वतः सुरक्षित रहती हैं',
      googlePersistentBadge: 'स्थायी सत्र सक्रिय',
      notConnected: 'जुड़ा नहीं है',
      googleDefaultName: 'Google खाता',
      switchAccount: 'खाता बदलें',
      signOut: 'साइन आउट',
      googlePromptDesc:
        'आपका Google खाता बिना बार-बार पुनः सक्रिय किए हर सत्र में आपकी Cadence पहचान और क्रेडिट वॉलेट को लॉग-इन रखता है।',
      githubTitle: 'GitHub · केंद्रीय हब (ऑटो VS Code व Vercel)',
      githubSubtitle: 'एक कनेक्शन से कोड सिंक, VS Code, वर्ज़निंग और Vercel स्वतः चालू होते हैं',
      connected: 'जुड़ा हुआ',
      disconnectGithub: 'GitHub डिस्कनेक्ट करें',
      githubPromptDesc:
        'एक बार GitHub जोड़ें: Cadence आपके GitHub से जुड़े VS Code सिंक और Vercel डिप्लॉयमेंट को स्वतः सक्रिय कर देगा।',
      connectGithub: 'GitHub जोड़ें',
      oauthConfigTitle: 'OAuth कॉन्फ़िगरेशन आवश्यक (GITHUB_CLIENT_ID और GITHUB_CLIENT_SECRET)',
      oauthConfigDesc:
        'नीचे दिए गए कॉल बैक URL के साथ GitHub Developer Settings में एक OAuth App बनाएँ और Secrets / Environment Variables में क्रेडेंशियल जोड़ें:',
      copy: 'कॉपी करें',
      copied: 'कॉपी हो गया',
      codeReadTitle: 'कोड निरीक्षण',
      codeReadDesc: 'बदलाव सुझाने से पहले रिपॉज़िटरी, ब्रांच और कमिट का विश्लेषण करता है।',
      vscodeSyncTitle: 'ऑटो VS Code सिंक',
      vscodeSyncDesc: 'GitHub जुड़ते ही सक्रिय; कोड चैट में नहीं दिखता और 1-क्लिक में खुलता है।',
      vercelDeployTitle: 'ऑटो Vercel प्रकाशन',
      vercelDeployDesc: 'आपके GitHub खाते से Vercel डिप्लॉय स्वतः ट्रिगर और ट्रैक होते हैं।',
      vscodeCardTitle: 'VS Code और एकीकृत टर्मिनल Bridge',
      vscodeCardSubtitle: 'GitHub से स्वतः सक्रिय · लोकल टर्मिनल Bridge वैकल्पिक',
      vscodeConnected: 'Bridge सक्रिय',
      vscodeOffline: 'ऑफ़लाइन',
      vscodeWorkspaceLabel: 'खुला कार्यक्षेत्र',
      vscodeBranchLabel: 'Git ब्रांच',
      vscodePromptDesc: 'वैकल्पिक: यदि आप लोकल फ़ोल्डर और टर्मिनल को भी लाइव जोड़ना चाहते हैं तो VS Code टर्मिनल में यह कमांड चलाएँ:',
      vscodeCommandLabel: 'VS Code Bridge कमांड (macOS / Linux / Windows)',
      vscodeDownloadScript: 'cadence-bridge.mjs डाउनलोड करें',
      vscodeRefreshStatus: 'स्थिति जाँचें',
      vscodeFeature1Title: 'कोड केवल VS Code में',
      vscodeFeature1Desc: 'Cadence सीधे VS Code या github.dev में फ़ाइलें लिखता है; चैट साफ़ रहता है।',
      vscodeFeature2Title: 'टर्मिनल संवाद',
      vscodeFeature2Desc: 'लिंट, बिल्ड और टेस्ट तुरंत चलते हैं; git push या इंस्टॉल के लिए 1-क्लिक पुष्टि आवश्यक है।',
      vscodeFeature3Title: 'सुरक्षित दायरा',
      vscodeFeature3Desc: 'केवल खुले VS Code फ़ोल्डर तक सीमित; .env और .git सुरक्षित रहते हैं।',
      vercelCardTitle: 'Vercel · स्वचालित डिप्लॉयमेंट',
      vercelCardSubtitle: 'GitHub से स्वतः सक्रिय · सीधा API टोकन वैकल्पिक',
      vercelConnectDesc:
        'Vercel पर स्वतः डिप्लॉय करने के लिए ऊपर GitHub जोड़ें। वैकल्पिक रूप से आप यहाँ अपना Vercel टोकन भी जोड़ सकते हैं:',
      vercelTokenLabel: 'Vercel पर्सनल एक्सेस टोकन (vercel.com/account/tokens)',
      vercelTokenPlaceholder: 'अपना Vercel टोकन पेस्ट करें...',
      vercelConnectBtn: 'Vercel जोड़ें',
      vercelConnectingBtn: 'सत्यापन हो रहा है...',
      vercelDisconnectBtn: 'Vercel डिस्कनेक्ट करें',
      vercelSourceEnv: 'सर्वर VERCEL_TOKEN के माध्यम से जुड़ा',
      vercelSourceCookie: 'एन्क्रिप्टेड सत्र (HttpOnly कुकी)',
      vercelSecurityNote: 'आपका टोकन सर्वर पर (AES-256-GCM) एन्क्रिप्ट रहता है और ब्राउज़र में कभी संग्रहीत नहीं होता।',
    },
  },
};
