import type { AppLanguage } from '../types';

export interface WorkspaceTranslations {
  sidebar: {
    dashboard: string;
    assistant: string;
    conversations: string;
    agentsAndTools: string;
    history: string;
    connections: string;
    billing: string;
    settings: string;
    collapseSidebar: string;
    expandSidebar: string;
    recentThreads: string;
    noThreadsYet: string;
    newThreadBtn: string;
    accountActive: string;
    accountTrial: string;
    helpAndBilling: string;
    quickCommandShortcut: string;
  };
  dashboard: {
    greeting: (name: string) => string;
    subtitle: string;
    commandTitle: string;
    commandPlaceholder: string;
    startTaskBtn: string;
    quickWorkflowsLabel: string;
    kpiBalance: string;
    kpiCompleted: string;
    kpiPending: string;
    kpiServices: string;
    pendingTitle: string;
    pendingEmpty: string;
    pendingJumpBtn: string;
    recentActivityTitle: string;
    recentActivityEmpty: string;
    viewAllHistory: string;
    recentThreadsTitle: string;
    recentThreadsEmpty: string;
    openThreadBtn: string;
    alertsTitle: string;
    githubDisconnectedAlert: string;
    connectNowBtn: string;
    trialLowAlert: (remaining: number) => string;
    allSystemsNominal: string;
    statusOperational: string;
    statusWaiting: string;
    statusError: string;
    statusRunning: string;
  };
  assistant: {
    threadsTitle: string;
    newConversation: string;
    deleteThread: string;
    untitledThread: string;
    toggleHistory: string;
    attachFiles: string;
    attachHint: string;
    attachRejected: (names: string) => string;
    copyResponse: string;
    copiedResponse: string;
    copyCode: string;
    copiedCode: string;
    retryPrompt: string;
    activeAgentLabel: string;
    agentRunningLabel: string;
    agentWaitingLabel: string;
    emptyTitle: string;
    emptySubtitle: string;
    messageCount: (n: number) => string;
  };
  briefingAgents: {
    agentsSectionTitle: string;
    agentsSectionSubtitle: string;
    primaryAgentTitle: string;
    primaryAgentDesc: string;
    connectorStatusTitle: string;
    pendingQueueTitle: string;
    pendingQueueEmpty: string;
    goToAction: string;
    statusOperational: string;
    statusRunning: string;
    statusWaiting: string;
    statusError: string;
    statusOffline: string;
  };
  history: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    filterAll: string;
    filterCompleted: string;
    filterPending: string;
    filterFailed: string;
    tabMissions: string;
    tabConversations: string;
    tabPayments: string;
    emptyMissions: string;
    emptyConversations: string;
    emptyPayments: string;
    rerunPrompt: string;
    openConversation: string;
    allServices: string;
    dateCol: string;
    serviceCol: string;
  };
  settings: {
    title: string;
    subtitle: string;
    navProfile: string;
    navAppearance: string;
    navAgent: string;
    navSecurity: string;
    navHelp: string;
    profileTitle: string;
    profileDesc: string;
    emailLabel: string;
    roleLabel: string;
    planLabel: string;
    switchAccount: string;
    signOut: string;
    appearanceTitle: string;
    appearanceDesc: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
    languageLabel: string;
    agentTitle: string;
    agentDesc: string;
    confirmThresholdLabel: string;
    confirmThresholdDesc: string;
    confirmAlways: string;
    confirmSmart: string;
    securityTitle: string;
    securityDesc: string;
    manageConnectionsBtn: string;
    oauthStatusLabel: string;
    sandboxLabel: string;
    sandboxDesc: string;
    encryptionLabel: string;
    encryptionDesc: string;
    helpTitle: string;
    helpDesc: string;
    pricingGuideTitle: string;
    pricingGuideDesc: string;
    shortcutsTitle: string;
    shortcutCmdK: string;
    shortcutEnter: string;
    openBillingBtn: string;
    exportCodeTitle: string;
    exportCodeDesc: string;
    exportCodeBtn: string;
  };
  commandModal: {
    placeholder: string;
    empty: string;
    groupNavigation: string;
    groupActions: string;
    groupThreads: string;
    toggleTheme: string;
    newChat: string;
  };
}

export const WORKSPACE_TRANSLATIONS: Record<AppLanguage, WorkspaceTranslations> = {
  fr: {
    sidebar: {
      dashboard: 'Tableau de bord',
      assistant: 'Mon assistant IA',
      conversations: 'Conversations',
      agentsAndTools: 'Agents & outils',
      history: 'Historique & activités',
      connections: 'Connexions',
      billing: 'Crédits & paiements',
      settings: 'Paramètres',
      collapseSidebar: 'Réduire la barre latérale',
      expandSidebar: 'Déployer la barre latérale',
      recentThreads: 'Conversations récentes',
      noThreadsYet: 'Aucune conversation enregistrée',
      newThreadBtn: 'Nouvelle tâche',
      accountActive: 'Compte actif',
      accountTrial: 'Essai gratuit',
      helpAndBilling: 'Aide & crédits',
      quickCommandShortcut: 'Recherche rapide',
    },
    dashboard: {
      greeting: (name) => `Bonjour${name ? `, ${name}` : ''}`,
      subtitle: 'Centre de commandement · Démarrez une mission ou supervisez votre environnement d’ingénierie.',
      commandTitle: 'Démarrer une nouvelle tâche avec Cadence',
      commandPlaceholder:
        'Décrivez ce que Cadence doit inspecter, coder dans VS Code, versionner sur GitHub ou déployer sur Vercel...',
      startTaskBtn: 'Lancer la mission',
      quickWorkflowsLabel: 'Actions rapides',
      kpiBalance: 'Crédits disponibles',
      kpiCompleted: 'Missions exécutées',
      kpiPending: 'Validations en attente',
      kpiServices: 'Services actifs',
      pendingTitle: 'Interventions requises',
      pendingEmpty: 'Aucune action sensible en attente de validation.',
      pendingJumpBtn: 'Examiner dans le chat',
      recentActivityTitle: 'Activité récente',
      recentActivityEmpty: 'Vos missions exécutées apparaîtront ici en temps réel.',
      viewAllHistory: 'Tout l’historique',
      recentThreadsTitle: 'Dernières conversations',
      recentThreadsEmpty: 'Démarrez une discussion pour conserver votre historique ici.',
      openThreadBtn: 'Ouvrir',
      alertsTitle: 'Notifications & état système',
      githubDisconnectedAlert:
        'GitHub n’est pas connecté. Connectez-le pour activer automatiquement VS Code et Vercel.',
      connectNowBtn: 'Connecter GitHub',
      trialLowAlert: (remaining) =>
        `Solde d’essai bas (${remaining} crédits restants). Rechargez pour éviter toute interruption.`,
      allSystemsNominal: 'Tous les connecteurs et le portefeuille sont opérationnels.',
      statusOperational: 'Opérationnel',
      statusWaiting: 'En attente',
      statusError: 'Erreur',
      statusRunning: 'En cours',
    },
    assistant: {
      threadsTitle: 'Conversations',
      newConversation: 'Nouvelle conversation',
      deleteThread: 'Supprimer la conversation',
      untitledThread: 'Nouvelle mission',
      toggleHistory: 'Historique',
      attachFiles: 'Joindre des fichiers texte ou code',
      attachHint: 'Fichiers code/texte (max 4)',
      attachRejected: (names) => `Format ou taille non pris en charge (>256 Ko) : ${names}`,
      copyResponse: 'Copier',
      copiedResponse: 'Copié',
      copyCode: 'Copier le code',
      copiedCode: 'Copié',
      retryPrompt: 'Relancer',
      activeAgentLabel: 'Agent prêt',
      agentRunningLabel: 'Exécution en cours',
      agentWaitingLabel: 'Validation requise',
      emptyTitle: 'Que souhaitez-vous accomplir ?',
      emptySubtitle:
        'Donnez une instruction en langage naturel ou choisissez une action rapide ci-dessous.',
      messageCount: (n) => `${n} message${n > 1 ? 's' : ''}`,
    },
    briefingAgents: {
      agentsSectionTitle: 'Agents & tâches actives',
      agentsSectionSubtitle: 'État en temps réel de l’agent Cadence, des connecteurs et des validations en attente.',
      primaryAgentTitle: 'Agent Exécutif Cadence',
      primaryAgentDesc: 'Orchestration autonome VS Code, GitHub et Vercel avec validation avant écriture.',
      connectorStatusTitle: 'Connecteurs actifs',
      pendingQueueTitle: 'Tâches nécessitant une intervention',
      pendingQueueEmpty: 'Aucune tâche en attente d’approbation manuelle.',
      goToAction: 'Ouvrir la validation',
      statusOperational: 'Opérationnel',
      statusRunning: 'En cours',
      statusWaiting: 'En attente',
      statusError: 'Erreur',
      statusOffline: 'Hors ligne',
    },
    history: {
      title: 'Historique & activités',
      subtitle: 'Retrouvez vos missions exécutées, conversations récentes et reçus de facturation.',
      searchPlaceholder: 'Rechercher par instruction, modèle ou mot-clé...',
      filterAll: 'Tous statuts',
      filterCompleted: 'Terminées',
      filterPending: 'En attente',
      filterFailed: 'Erreurs',
      tabMissions: 'Missions IA',
      tabConversations: 'Conversations',
      tabPayments: 'Paiements',
      emptyMissions: 'Aucune mission ne correspond à vos filtres.',
      emptyConversations: 'Aucune conversation enregistrée pour le moment.',
      emptyPayments: 'Aucun paiement enregistré pour le moment.',
      rerunPrompt: 'Relancer',
      openConversation: 'Ouvrir',
      allServices: 'Tous services',
      dateCol: 'Date',
      serviceCol: 'Services',
    },
    settings: {
      title: 'Paramètres',
      subtitle: 'Gérez votre profil, l’affichage, le routeur IA et les intégrations prises en charge.',
      navProfile: 'Profil',
      navAppearance: 'Affichage',
      navAgent: 'Agent IA',
      navSecurity: 'Sécurité & intégrations',
      navHelp: 'Aide & tarification',
      profileTitle: 'Profil & session',
      profileDesc: 'Votre session Google Firebase persiste automatiquement votre portefeuille et historique.',
      emailLabel: 'Adresse e-mail',
      roleLabel: 'Rôle',
      planLabel: 'Offre active',
      switchAccount: 'Changer de compte',
      signOut: 'Se déconnecter',
      appearanceTitle: 'Préférences d’affichage',
      appearanceDesc: 'Choisissez le thème visuel et la langue de l’interface.',
      themeLabel: 'Thème de l’espace de travail',
      themeDark: 'Noir Studio (Sombre)',
      themeLight: 'Studio Clair',
      languageLabel: 'Langue de l’interface',
      agentTitle: 'Configuration de l’agent IA',
      agentDesc: 'Choisissez le moteur par défaut et la confirmation préalable des crédits.',
      confirmThresholdLabel: 'Confirmation avant lancement',
      confirmThresholdDesc:
        'Contrôlez quand Cadence demande une validation de coût estimé avant d’envoyer la mission.',
      confirmAlways: 'Toujours confirmer',
      confirmSmart: 'Uniquement tâches complexes (≥35 CR)',
      securityTitle: 'Connexions & sécurité',
      securityDesc: 'État réel des mécanismes de protection et des sessions OAuth.',
      manageConnectionsBtn: 'Gérer les connexions',
      oauthStatusLabel: 'Authentification OAuth & cookies HttpOnly',
      sandboxLabel: 'Périmètre VS Code Bridge',
      sandboxDesc: 'Accès strictement limité au dossier ouvert ; .env et .git internes bloqués.',
      encryptionLabel: 'Jetons & signatures',
      encryptionDesc: 'Jetons chiffrés AES-256-GCM côté serveur et portefeuille signé HMAC.',
      helpTitle: 'Aide & tarification dynamique',
      helpDesc: 'Comment fonctionne la facturation transparente de 1 à 200 crédits.',
      pricingGuideTitle: 'Barème par complexité réelle',
      pricingGuideDesc:
        '1–15 CR pour les lectures simples et diagnostics · 16–200 CR pour le multi-services, l’écriture VS Code, les PR GitHub et les déploiements Vercel.',
      shortcutsTitle: 'Raccourcis clavier',
      shortcutCmdK: 'Ouvrir la palette de commandes rapide',
      shortcutEnter: 'Envoyer l’instruction (Maj+Entrée pour nouvelle ligne)',
      openBillingBtn: 'Voir crédits & facturation',
      exportCodeTitle: 'Exporter le code source complet',
      exportCodeDesc:
        'Téléchargez l’archive .zip complète du projet incluant toutes les nouvelles interfaces, le backend et la configuration (sans clés secrètes).',
      exportCodeBtn: 'Télécharger le code complet (.zip)',
    },
    commandModal: {
      placeholder: 'Rechercher une page, une action rapide ou une conversation...',
      empty: 'Aucun résultat trouvé.',
      groupNavigation: 'Navigation',
      groupActions: 'Actions rapides',
      groupThreads: 'Conversations récentes',
      toggleTheme: 'Basculer le thème Clair / Noir',
      newChat: 'Démarrer une nouvelle conversation',
    },
  },
  en: {
    sidebar: {
      dashboard: 'Dashboard',
      assistant: 'AI Assistant',
      conversations: 'Conversations',
      agentsAndTools: 'Agents & Tools',
      history: 'Activity History',
      connections: 'Connections',
      billing: 'Credits & Billing',
      settings: 'Settings',
      collapseSidebar: 'Collapse sidebar',
      expandSidebar: 'Expand sidebar',
      recentThreads: 'Recent conversations',
      noThreadsYet: 'No saved conversations yet',
      newThreadBtn: 'New task',
      accountActive: 'Active account',
      accountTrial: 'Free trial',
      helpAndBilling: 'Help & credits',
      quickCommandShortcut: 'Quick search',
    },
    dashboard: {
      greeting: (name) => `Welcome back${name ? `, ${name}` : ''}`,
      subtitle: 'Command Center · Launch an AI mission or monitor your live engineering environment.',
      commandTitle: 'Start a new task with Cadence',
      commandPlaceholder:
        'Describe what Cadence should inspect, code in VS Code, commit on GitHub, or deploy to Vercel...',
      startTaskBtn: 'Launch task',
      quickWorkflowsLabel: 'Quick workflows',
      kpiBalance: 'Available credits',
      kpiCompleted: 'Completed missions',
      kpiPending: 'Pending approvals',
      kpiServices: 'Active connectors',
      pendingTitle: 'Requires your approval',
      pendingEmpty: 'No sensitive write actions waiting for approval.',
      pendingJumpBtn: 'Review in chat',
      recentActivityTitle: 'Recent activity',
      recentActivityEmpty: 'Your executed missions will appear here in real time.',
      viewAllHistory: 'Full history',
      recentThreadsTitle: 'Recent conversations',
      recentThreadsEmpty: 'Start a conversation to keep your thread history here.',
      openThreadBtn: 'Open',
      alertsTitle: 'Notifications & system state',
      githubDisconnectedAlert:
        'GitHub is not connected. Sign in once to enable automatic VS Code and Vercel sync.',
      connectNowBtn: 'Connect GitHub',
      trialLowAlert: (remaining) =>
        `Trial balance is low (${remaining} credits left). Top up to avoid interruptions.`,
      allSystemsNominal: 'All connectors and credit wallet are operational.',
      statusOperational: 'Operational',
      statusWaiting: 'Waiting',
      statusError: 'Error',
      statusRunning: 'Running',
    },
    assistant: {
      threadsTitle: 'Conversations',
      newConversation: 'New conversation',
      deleteThread: 'Delete conversation',
      untitledThread: 'New mission',
      toggleHistory: 'History',
      attachFiles: 'Attach code or text files',
      attachHint: 'Code/text files (max 4)',
      attachRejected: (names) => `Unsupported file type or size (>256 KB): ${names}`,
      copyResponse: 'Copy',
      copiedResponse: 'Copied',
      copyCode: 'Copy code',
      copiedCode: 'Copied',
      retryPrompt: 'Retry',
      activeAgentLabel: 'Agent ready',
      agentRunningLabel: 'Running mission',
      agentWaitingLabel: 'Approval required',
      emptyTitle: 'What would you like to build?',
      emptySubtitle: 'Give a natural language instruction or pick a quick engineering workflow below.',
      messageCount: (n) => `${n} message${n === 1 ? '' : 's'}`,
    },
    briefingAgents: {
      agentsSectionTitle: 'Agents & Active Tasks',
      agentsSectionSubtitle: 'Live status of the Cadence Agent, active connectors, and queued approvals.',
      primaryAgentTitle: 'Cadence Executive Agent',
      primaryAgentDesc: 'Autonomous VS Code, GitHub & Vercel orchestration with mandatory write approvals.',
      connectorStatusTitle: 'Active connectors',
      pendingQueueTitle: 'Tasks awaiting intervention',
      pendingQueueEmpty: 'No pending tasks waiting for manual confirmation.',
      goToAction: 'Review action',
      statusOperational: 'Operational',
      statusRunning: 'Running',
      statusWaiting: 'Waiting',
      statusError: 'Error',
      statusOffline: 'Offline',
    },
    history: {
      title: 'Activity & Mission History',
      subtitle: 'Search across your executed AI missions, saved conversations, and Stripe receipts.',
      searchPlaceholder: 'Search by prompt, model, or keyword...',
      filterAll: 'All statuses',
      filterCompleted: 'Completed',
      filterPending: 'Pending',
      filterFailed: 'Errors',
      tabMissions: 'AI Missions',
      tabConversations: 'Conversations',
      tabPayments: 'Payments',
      emptyMissions: 'No missions match your current filters.',
      emptyConversations: 'No saved conversations yet.',
      emptyPayments: 'No Stripe payments recorded yet.',
      rerunPrompt: 'Re-run',
      openConversation: 'Open',
      allServices: 'All services',
      dateCol: 'Date',
      serviceCol: 'Services',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure your profile, workspace theme, AI routing defaults, and active integrations.',
      navProfile: 'Profile',
      navAppearance: 'Appearance',
      navAgent: 'AI Agent',
      navSecurity: 'Security & Integrations',
      navHelp: 'Help & Pricing',
      profileTitle: 'Profile & Session',
      profileDesc: 'Your Google Firebase session automatically persists your credits and mission history.',
      emailLabel: 'Email address',
      roleLabel: 'Role',
      planLabel: 'Active plan',
      switchAccount: 'Switch account',
      signOut: 'Sign out',
      appearanceTitle: 'Display Preferences',
      appearanceDesc: 'Choose your workspace theme and interface language.',
      themeLabel: 'Workspace theme',
      themeDark: 'Noir Studio (Dark)',
      themeLight: 'Light Studio',
      languageLabel: 'Interface language',
      agentTitle: 'AI Agent Configuration',
      agentDesc: 'Set default routing engine and pre-execution credit confirmation behavior.',
      confirmThresholdLabel: 'Pre-launch cost notice',
      confirmThresholdDesc:
        'Control when Cadence prompts for confirmation of estimated credits before running.',
      confirmAlways: 'Always confirm',
      confirmSmart: 'Complex missions only (≥35 CR)',
      securityTitle: 'Connections & Security',
      securityDesc: 'Live status of sandbox protections and encrypted OAuth sessions.',
      manageConnectionsBtn: 'Manage connections',
      oauthStatusLabel: 'OAuth 2.0 & HttpOnly cookies',
      sandboxLabel: 'VS Code Bridge Sandbox',
      sandboxDesc: 'Strictly scoped to the active project folder; .env and .git internals blocked.',
      encryptionLabel: 'Tokens & Wallet Integrity',
      encryptionDesc: 'Server-side AES-256-GCM token encryption and HMAC-signed wallet ledger.',
      helpTitle: 'Help & Dynamic Pricing',
      helpDesc: 'How transparent 1–200 credit billing scales with mission complexity.',
      pricingGuideTitle: 'Dynamic Complexity Scale',
      pricingGuideDesc:
        '1–15 CR for single-tool reads & terminal checks · 16–200 CR for multi-connector workflows, VS Code writes, GitHub PRs & Vercel deploys.',
      shortcutsTitle: 'Keyboard shortcuts',
      shortcutCmdK: 'Open quick command palette',
      shortcutEnter: 'Send prompt (Shift+Enter for new line)',
      openBillingBtn: 'Open credits & billing',
      exportCodeTitle: 'Export complete source code',
      exportCodeDesc:
        'Download the full workspace .zip archive containing all redesigned interfaces, backend routes, and configuration (excluding secret keys).',
      exportCodeBtn: 'Download full code (.zip)',
    },
    commandModal: {
      placeholder: 'Search pages, quick actions, or conversations...',
      empty: 'No matching results.',
      groupNavigation: 'Navigation',
      groupActions: 'Quick Actions',
      groupThreads: 'Recent Conversations',
      toggleTheme: 'Toggle Light / Noir theme',
      newChat: 'Start new conversation',
    },
  },
  es: {
    sidebar: {
      dashboard: 'Panel principal',
      assistant: 'Mi asistente IA',
      conversations: 'Conversaciones',
      agentsAndTools: 'Agentes y herramientas',
      history: 'Historial y actividad',
      connections: 'Conexiones',
      billing: 'Créditos y pagos',
      settings: 'Ajustes',
      collapseSidebar: 'Contraer barra lateral',
      expandSidebar: 'Expandir barra lateral',
      recentThreads: 'Conversaciones recientes',
      noThreadsYet: 'Sin conversaciones guardadas',
      newThreadBtn: 'Nueva tarea',
      accountActive: 'Cuenta activa',
      accountTrial: 'Prueba gratuita',
      helpAndBilling: 'Ayuda y créditos',
      quickCommandShortcut: 'Búsqueda rápida',
    },
    dashboard: {
      greeting: (name) => `Hola${name ? `, ${name}` : ''}`,
      subtitle: 'Centro de mando · Inicia una misión con IA o supervisa tu entorno de ingeniería.',
      commandTitle: 'Iniciar una nueva tarea con Cadence',
      commandPlaceholder:
        'Describe qué debe inspeccionar, programar en VS Code, versionar en GitHub o desplegar en Vercel...',
      startTaskBtn: 'Lanzar misión',
      quickWorkflowsLabel: 'Acciones rápidas',
      kpiBalance: 'Créditos disponibles',
      kpiCompleted: 'Misiones completadas',
      kpiPending: 'Pendientes de aprobar',
      kpiServices: 'Servicios activos',
      pendingTitle: 'Requieren tu aprobación',
      pendingEmpty: 'No hay acciones pendientes de confirmación.',
      pendingJumpBtn: 'Revisar en el chat',
      recentActivityTitle: 'Actividad reciente',
      recentActivityEmpty: 'Tus misiones ejecutadas aparecerán aquí en tiempo real.',
      viewAllHistory: 'Ver todo el historial',
      recentThreadsTitle: 'Últimas conversaciones',
      recentThreadsEmpty: 'Inicia una conversación para guardar tu historial aquí.',
      openThreadBtn: 'Abrir',
      alertsTitle: 'Notificaciones y estado',
      githubDisconnectedAlert:
        'GitHub no está conectado. Conéctalo una vez para activar VS Code y Vercel automáticamente.',
      connectNowBtn: 'Conectar GitHub',
      trialLowAlert: (remaining) =>
        `Saldo de prueba bajo (${remaining} créditos restantes). Recarga para evitar pausas.`,
      allSystemsNominal: 'Todos los conectores y el monedero están operativos.',
      statusOperational: 'Operativo',
      statusWaiting: 'En espera',
      statusError: 'Error',
      statusRunning: 'En curso',
    },
    assistant: {
      threadsTitle: 'Conversaciones',
      newConversation: 'Nueva conversación',
      deleteThread: 'Eliminar conversación',
      untitledThread: 'Nueva misión',
      toggleHistory: 'Historial',
      attachFiles: 'Adjuntar archivos de código o texto',
      attachHint: 'Archivos texto/código (máx. 4)',
      attachRejected: (names) => `Formato o tamaño no compatible (>256 KB): ${names}`,
      copyResponse: 'Copiar',
      copiedResponse: 'Copiado',
      copyCode: 'Copiar código',
      copiedCode: 'Copiado',
      retryPrompt: 'Reintentar',
      activeAgentLabel: 'Agente listo',
      agentRunningLabel: 'Ejecutando misión',
      agentWaitingLabel: 'Validación requerida',
      emptyTitle: '¿Qué quieres construir hoy?',
      emptySubtitle: 'Escribe una instrucción o selecciona una acción rápida debajo.',
      messageCount: (n) => `${n} mensaje${n === 1 ? '' : 's'}`,
    },
    briefingAgents: {
      agentsSectionTitle: 'Agentes y tareas activas',
      agentsSectionSubtitle: 'Estado en tiempo real del agente Cadence, conectores y aprobaciones pendientes.',
      primaryAgentTitle: 'Agente Ejecutivo Cadence',
      primaryAgentDesc: 'Orquestación autónoma de VS Code, GitHub y Vercel con confirmación antes de escribir.',
      connectorStatusTitle: 'Conectores activos',
      pendingQueueTitle: 'Tareas que requieren intervención',
      pendingQueueEmpty: 'No hay tareas esperando aprobación manual.',
      goToAction: 'Revisar acción',
      statusOperational: 'Operativo',
      statusRunning: 'En curso',
      statusWaiting: 'En espera',
      statusError: 'Error',
      statusOffline: 'Sin conexión',
    },
    history: {
      title: 'Historial y actividad',
      subtitle: 'Consulta tus misiones ejecutadas, conversaciones recientes y recibos de pago.',
      searchPlaceholder: 'Buscar por instrucción, modelo o palabra clave...',
      filterAll: 'Todos',
      filterCompleted: 'Completadas',
      filterPending: 'Pendientes',
      filterFailed: 'Errores',
      tabMissions: 'Misiones IA',
      tabConversations: 'Conversaciones',
      tabPayments: 'Pagos',
      emptyMissions: 'Ninguna misión coincide con tus filtros.',
      emptyConversations: 'Aún no hay conversaciones guardadas.',
      emptyPayments: 'Aún no hay pagos registrados.',
      rerunPrompt: 'Relanzar',
      openConversation: 'Abrir',
      allServices: 'Todos los servicios',
      dateCol: 'Fecha',
      serviceCol: 'Servicios',
    },
    settings: {
      title: 'Ajustes',
      subtitle: 'Configura tu perfil, apariencia, motor de IA por defecto e integraciones reales.',
      navProfile: 'Perfil',
      navAppearance: 'Apariencia',
      navAgent: 'Agente IA',
      navSecurity: 'Seguridad y conexiones',
      navHelp: 'Ayuda y tarifas',
      profileTitle: 'Perfil y sesión',
      profileDesc: 'Tu sesión de Google Firebase guarda automáticamente tus créditos y misiones.',
      emailLabel: 'Correo electrónico',
      roleLabel: 'Rol',
      planLabel: 'Plan activo',
      switchAccount: 'Cambiar cuenta',
      signOut: 'Cerrar sesión',
      appearanceTitle: 'Preferencias visuales',
      appearanceDesc: 'Elige el tema visual y el idioma de la interfaz.',
      themeLabel: 'Tema del espacio de trabajo',
      themeDark: 'Noir Studio (Oscuro)',
      themeLight: 'Estudio Claro',
      languageLabel: 'Idioma de la interfaz',
      agentTitle: 'Configuración del agente IA',
      agentDesc: 'Selecciona el motor por defecto y cuándo confirmar el coste estimado.',
      confirmThresholdLabel: 'Confirmación previa al lanzamiento',
      confirmThresholdDesc:
        'Controla cuándo Cadence pide confirmar los créditos estimados antes de enviar.',
      confirmAlways: 'Confirmar siempre',
      confirmSmart: 'Solo tareas complejas (≥35 CR)',
      securityTitle: 'Conexiones y seguridad',
      securityDesc: 'Estado real de las protecciones y sesiones OAuth.',
      manageConnectionsBtn: 'Gestionar conexiones',
      oauthStatusLabel: 'OAuth 2.0 y cookies HttpOnly',
      sandboxLabel: 'Entorno aislado VS Code',
      sandboxDesc: 'Acceso limitado a la carpeta abierta; .env y .git internos bloqueados.',
      encryptionLabel: 'Tokens e integridad',
      encryptionDesc: 'Tokens cifrados AES-256-GCM en servidor y monedero firmado con HMAC.',
      helpTitle: 'Ayuda y precios dinámicos',
      helpDesc: 'Cómo funciona el cobro transparente de 1 a 200 créditos según complejidad.',
      pricingGuideTitle: 'Escala por complejidad real',
      pricingGuideDesc:
        '1–15 CR para lecturas y diagnósticos rápidos · 16–200 CR para multi-servicio, escritura en VS Code, PR en GitHub y despliegues Vercel.',
      shortcutsTitle: 'Atajos de teclado',
      shortcutCmdK: 'Abrir paleta de comandos rápida',
      shortcutEnter: 'Enviar solicitud (Shift+Enter para nueva línea)',
      openBillingBtn: 'Ver créditos y pagos',
      exportCodeTitle: 'Exportar código fuente completo',
      exportCodeDesc:
        'Descarga el archivo .zip completo del proyecto con todas las nuevas interfaces, backend y configuración (sin claves secretas).',
      exportCodeBtn: 'Descargar código completo (.zip)',
    },
    commandModal: {
      placeholder: 'Buscar páginas, acciones rápidas o conversaciones...',
      empty: 'Sin resultados.',
      groupNavigation: 'Navegación',
      groupActions: 'Acciones rápidas',
      groupThreads: 'Conversaciones recientes',
      toggleTheme: 'Cambiar tema Claro / Noir',
      newChat: 'Nueva conversación',
    },
  },
  zh: {
    sidebar: {
      dashboard: '工作台总览',
      assistant: 'AI 助手',
      conversations: '会话列表',
      agentsAndTools: '智能体与工具',
      history: '活动历史',
      connections: '账户连接',
      billing: '积分与账单',
      settings: '设置',
      collapseSidebar: '收起侧边栏',
      expandSidebar: '展开侧边栏',
      recentThreads: '近期会话',
      noThreadsYet: '暂无保存的会话',
      newThreadBtn: '新建任务',
      accountActive: '已激活账户',
      accountTrial: '免费试用',
      helpAndBilling: '帮助与积分',
      quickCommandShortcut: '快速搜索',
    },
    dashboard: {
      greeting: (name) => `欢迎回来${name ? `，${name}` : ''}`,
      subtitle: '指挥中心 · 直接发起 AI 任务或监控实时研发连接状态。',
      commandTitle: '使用 Cadence 立即开始新任务',
      commandPlaceholder: '输入指令，让 Cadence 检查代码、写入 VS Code、提交 GitHub 或发布 Vercel...',
      startTaskBtn: '启动任务',
      quickWorkflowsLabel: '快捷工作流',
      kpiBalance: '可用积分',
      kpiCompleted: '已完成任务',
      kpiPending: '待确认操作',
      kpiServices: '已连接服务',
      pendingTitle: '需要您确认的操作',
      pendingEmpty: '当前没有等待人工确认的写入或部署操作。',
      pendingJumpBtn: '前往对话确认',
      recentActivityTitle: '近期动态',
      recentActivityEmpty: '已执行的任务将实时显示在此处。',
      viewAllHistory: '查看全部历史',
      recentThreadsTitle: '近期对话',
      recentThreadsEmpty: '开始一段对话即可在此保留会话记录。',
      openThreadBtn: '打开',
      alertsTitle: '通知与系统状态',
      githubDisconnectedAlert: 'GitHub 尚未连接，连接后将自动同步 VS Code 与 Vercel。',
      connectNowBtn: '连接 GitHub',
      trialLowAlert: (remaining) => `试用积分不足（剩余 ${remaining} 积分），请及时充值以免中断。`,
      allSystemsNominal: '所有连接器与积分钱包均运行正常。',
      statusOperational: '运行正常',
      statusWaiting: '等待确认',
      statusError: '异常',
      statusRunning: '进行中',
    },
    assistant: {
      threadsTitle: '会话记录',
      newConversation: '新建对话',
      deleteThread: '删除对话',
      untitledThread: '新任务',
      toggleHistory: '历史会话',
      attachFiles: '附加代码或文本文件',
      attachHint: '支持文本/代码文件（最多 4 个）',
      attachRejected: (names) => `不支持的文件类型或体积过大 (>256 KB)：${names}`,
      copyResponse: '复制',
      copiedResponse: '已复制',
      copyCode: '复制代码',
      copiedCode: '已复制',
      retryPrompt: '重试',
      activeAgentLabel: '智能体就绪',
      agentRunningLabel: '正在执行',
      agentWaitingLabel: '等待确认',
      emptyTitle: '今天想完成什么研发任务？',
      emptySubtitle: '直接输入自然语言指令，或点击下方快捷工作流开始。',
      messageCount: (n) => `${n} 条消息`,
    },
    briefingAgents: {
      agentsSectionTitle: '智能体与活跃任务',
      agentsSectionSubtitle: 'Cadence 执行引擎、已连接服务及待确认任务的实时状态。',
      primaryAgentTitle: 'Cadence 执行智能体',
      primaryAgentDesc: '自主编排 VS Code、GitHub 与 Vercel，并在高风险操作前强制确认。',
      connectorStatusTitle: '服务连接状态',
      pendingQueueTitle: '等待人工介入的任务',
      pendingQueueEmpty: '暂无等待确认的操作。',
      goToAction: '前往确认',
      statusOperational: '运行正常',
      statusRunning: '执行中',
      statusWaiting: '待确认',
      statusError: '错误',
      statusOffline: '离线',
    },
    history: {
      title: '历史与活动记录',
      subtitle: '搜索过往 AI 任务、本地保存的对话和 Stripe 支付凭证。',
      searchPlaceholder: '按指令内容、模型或关键词搜索...',
      filterAll: '全部状态',
      filterCompleted: '已完成',
      filterPending: '待确认',
      filterFailed: '失败',
      tabMissions: 'AI 任务',
      tabConversations: '对话记录',
      tabPayments: '支付记录',
      emptyMissions: '没有符合筛选条件的任务。',
      emptyConversations: '暂无保存的对话。',
      emptyPayments: '暂无 Stripe 支付记录。',
      rerunPrompt: '再次运行',
      openConversation: '打开',
      allServices: '全部服务',
      dateCol: '日期',
      serviceCol: '服务',
    },
    settings: {
      title: '设置',
      subtitle: '管理个人资料、深浅主题、语言、AI 路由偏好与安全连接。',
      navProfile: '个人资料',
      navAppearance: '外观与语言',
      navAgent: 'AI 智能体',
      navSecurity: '安全与集成',
      navHelp: '帮助与计费',
      profileTitle: '资料与登录会话',
      profileDesc: 'Google Firebase 会话会自动同步您的积分钱包和任务历史。',
      emailLabel: '邮箱地址',
      roleLabel: '角色',
      planLabel: '当前方案',
      switchAccount: '切换账户',
      signOut: '退出登录',
      appearanceTitle: '显示偏好',
      appearanceDesc: '选择工作区明暗主题和界面语言。',
      themeLabel: '工作区主题',
      themeDark: 'Noir Studio（深色）',
      themeLight: '浅色模式',
      languageLabel: '界面语言',
      agentTitle: 'AI 路由与确认设置',
      agentDesc: '设置默认推理引擎及执行前的积分确认策略。',
      confirmThresholdLabel: '执行前扣费提示',
      confirmThresholdDesc: '控制何时在发送前弹出预计消耗积分的确认提示。',
      confirmAlways: '始终提示',
      confirmSmart: '仅复杂任务提示 (≥35 积分)',
      securityTitle: '集成与安全机制',
      securityDesc: '沙盒隔离与服务端加密凭证的实际运行状态。',
      manageConnectionsBtn: '管理账户连接',
      oauthStatusLabel: 'OAuth 2.0 与 HttpOnly Cookie',
      sandboxLabel: 'VS Code 桥接沙盒',
      sandboxDesc: '严格限定在当前工作区目录内，屏蔽 .env 与 .git 敏感目录。',
      encryptionLabel: '密钥与账本完整性',
      encryptionDesc: '令牌采用服务端 AES-256-GCM 加密，积分账本采用 HMAC 签名校验。',
      helpTitle: '帮助与动态计费',
      helpDesc: '了解 1–200 积分如何根据任务复杂度动态计算。',
      pricingGuideTitle: '复杂度计费标准',
      pricingGuideDesc: '1–15 积分用于快速读取与终端检查；16–200 积分用于跨服务写入、GitHub PR 与 Vercel 部署。',
      shortcutsTitle: '快捷键',
      shortcutCmdK: '打开快速命令面板',
      shortcutEnter: '发送指令（Shift+Enter 换行）',
      openBillingBtn: '前往积分与账单',
      exportCodeTitle: '导出完整源代码',
      exportCodeDesc: '下载包含所有全新界面、后端路由与配置的完整项目 .zip 压缩包（不含私密密钥）。',
      exportCodeBtn: '下载完整代码 (.zip)',
    },
    commandModal: {
      placeholder: '搜索页面、快捷操作或历史对话...',
      empty: '未找到匹配项。',
      groupNavigation: '页面导航',
      groupActions: '快捷操作',
      groupThreads: '近期对话',
      toggleTheme: '切换浅色 / 深色主题',
      newChat: '新建对话',
    },
  },
  hi: {
    sidebar: {
      dashboard: 'डैशबोर्ड',
      assistant: 'AI सहायक',
      conversations: 'बातचीत',
      agentsAndTools: 'एजेंट और टूल',
      history: 'गतिविधि इतिहास',
      connections: 'कनेक्शन',
      billing: 'क्रेडिट और बिलिंग',
      settings: 'सेटिंग्स',
      collapseSidebar: 'साइडबार छोटा करें',
      expandSidebar: 'साइडबार खोलें',
      recentThreads: 'हाल की बातचीत',
      noThreadsYet: 'कोई सहेजी गई बातचीत नहीं',
      newThreadBtn: 'नया कार्य',
      accountActive: 'सक्रिय खाता',
      accountTrial: 'निःशुल्क ट्रायल',
      helpAndBilling: 'सहायता और क्रेडिट',
      quickCommandShortcut: 'त्वरित खोज',
    },
    dashboard: {
      greeting: (name) => `नमस्ते${name ? `, ${name}` : ''}`,
      subtitle: 'कमांड सेंटर · तुरंत AI मिशन शुरू करें या अपने लाइव इंजीनियरिंग वातावरण की निगरानी करें।',
      commandTitle: 'Cadence के साथ नया कार्य शुरू करें',
      commandPlaceholder:
        'बताएँ कि Cadence को क्या जांचना है, VS Code में कोड करना है, GitHub पर कमिट या Vercel पर डिप्लॉय करना है...',
      startTaskBtn: 'मिशन शुरू करें',
      quickWorkflowsLabel: 'त्वरित कार्यप्रवाह',
      kpiBalance: 'उपलब्ध क्रेडिट',
      kpiCompleted: 'पूर्ण मिशन',
      kpiPending: 'लंबित स्वीकृतियाँ',
      kpiServices: 'सक्रिय कनेक्टर',
      pendingTitle: 'आपकी स्वीकृति आवश्यक है',
      pendingEmpty: 'कोई संवेदनशील कार्य प्रतीक्षा में नहीं है।',
      pendingJumpBtn: 'चैट में देखें',
      recentActivityTitle: 'हाल की गतिविधि',
      recentActivityEmpty: 'आपके निष्पादित मिशन यहाँ लाइव दिखाई देंगे।',
      viewAllHistory: 'पूरा इतिहास',
      recentThreadsTitle: 'हाल की बातचीत',
      recentThreadsEmpty: 'बातचीत शुरू करें ताकि इतिहास यहाँ सहेजा जा सके।',
      openThreadBtn: 'खोलें',
      alertsTitle: 'सूचनाएँ और सिस्टम स्थिति',
      githubDisconnectedAlert:
        'GitHub कनेक्ट नहीं है। VS Code और Vercel को स्वचालित रूप से सक्रिय करने के लिए लॉग इन करें।',
      connectNowBtn: 'GitHub जोड़ें',
      trialLowAlert: (remaining) =>
        `ट्रायल बैलेंस कम है (${remaining} क्रेडिट शेष)। बिना रुकावट जारी रखने के लिए रिचार्ज करें।`,
      allSystemsNominal: 'सभी कनेक्टर और क्रेडिट वॉलेट सामान्य रूप से कार्य कर रहे हैं।',
      statusOperational: 'सक्रिय',
      statusWaiting: 'प्रतीक्षारत',
      statusError: 'त्रुटि',
      statusRunning: 'प्रगति पर',
    },
    assistant: {
      threadsTitle: 'बातचीत',
      newConversation: 'नई बातचीत',
      deleteThread: 'बातचीत हटाएँ',
      untitledThread: 'नया मिशन',
      toggleHistory: 'इतिहास',
      attachFiles: 'कोड या टेक्स्ट फ़ाइलें जोड़ें',
      attachHint: 'कोड/टेक्स्ट फ़ाइलें (अधिकतम 4)',
      attachRejected: (names) => `असमर्थित फ़ाइल प्रकार या आकार (>256 KB): ${names}`,
      copyResponse: 'कॉपी करें',
      copiedResponse: 'कॉपी हो गया',
      copyCode: 'कोड कॉपी करें',
      copiedCode: 'कॉपी हो गया',
      retryPrompt: 'पुनः प्रयास करें',
      activeAgentLabel: 'एजेंट तैयार',
      agentRunningLabel: 'मिशन चल रहा है',
      agentWaitingLabel: 'स्वीकृति आवश्यक',
      emptyTitle: 'आज आप क्या बनाना चाहते हैं?',
      emptySubtitle: 'सरल भाषा में निर्देश दें या नीचे से त्वरित कार्य चुनें।',
      messageCount: (n) => `${n} संदेश`,
    },
    briefingAgents: {
      agentsSectionTitle: 'एजेंट और सक्रिय कार्य',
      agentsSectionSubtitle: 'Cadence एजेंट, सक्रिय कनेक्टर और लंबित स्वीकृतियों की लाइव स्थिति।',
      primaryAgentTitle: 'Cadence कार्यकारी एजेंट',
      primaryAgentDesc: 'अनिवार्य स्वीकृति के साथ स्वायत्त VS Code, GitHub और Vercel ऑर्केस्ट्रेशन।',
      connectorStatusTitle: 'सक्रिय कनेक्टर',
      pendingQueueTitle: 'हस्तक्षेप की प्रतीक्षा वाले कार्य',
      pendingQueueEmpty: 'कोई कार्य मैन्युअल पुष्टि की प्रतीक्षा में नहीं है।',
      goToAction: 'कार्रवाई देखें',
      statusOperational: 'सक्रिय',
      statusRunning: 'प्रगति पर',
      statusWaiting: 'प्रतीक्षारत',
      statusError: 'त्रुटि',
      statusOffline: 'ऑफ़लाइन',
    },
    history: {
      title: 'इतिहास और गतिविधियाँ',
      subtitle: 'अपने निष्पादित मिशन, सहेजी गई बातचीत और भुगतान रसीदें खोजें।',
      searchPlaceholder: 'प्रॉम्प्ट, मॉडल या कीवर्ड द्वारा खोजें...',
      filterAll: 'सभी स्थितियाँ',
      filterCompleted: 'पूर्ण',
      filterPending: 'प्रतीक्षारत',
      filterFailed: 'त्रुटियाँ',
      tabMissions: 'AI मिशन',
      tabConversations: 'बातचीत',
      tabPayments: 'भुगतान',
      emptyMissions: 'आपके फ़िल्टर से कोई मिशन मेल नहीं खाता।',
      emptyConversations: 'अभी तक कोई सहेजी गई बातचीत नहीं है।',
      emptyPayments: 'अभी तक कोई Stripe भुगतान दर्ज नहीं है।',
      rerunPrompt: 'फिर से चलाएँ',
      openConversation: 'खोलें',
      allServices: 'सभी सेवाएँ',
      dateCol: 'दिनांक',
      serviceCol: 'सेवाएँ',
    },
    settings: {
      title: 'सेटिंग्स',
      subtitle: 'अपनी प्रोफ़ाइल, थीम, AI राउटर और सक्रिय इंटीग्रेशन प्रबंधित करें।',
      navProfile: 'प्रोफ़ाइल',
      navAppearance: 'प्रदर्शन',
      navAgent: 'AI एजेंट',
      navSecurity: 'सुरक्षा और कनेक्शन',
      navHelp: 'सहायता और मूल्य',
      profileTitle: 'प्रोफ़ाइल और सत्र',
      profileDesc: 'आपका Google Firebase सत्र स्वतः आपके क्रेडिट और इतिहास को सुरक्षित रखता है।',
      emailLabel: 'ईमेल पता',
      roleLabel: 'भूमिका',
      planLabel: 'सक्रिय प्लान',
      switchAccount: 'खाता बदलें',
      signOut: 'साइन आउट',
      appearanceTitle: 'प्रदर्शन प्राथमिकताएँ',
      appearanceDesc: 'कार्यक्षेत्र की थीम और इंटरफ़ेस भाषा चुनें।',
      themeLabel: 'कार्यक्षेत्र थीम',
      themeDark: 'Noir Studio (डार्क)',
      themeLight: 'लाइट स्टूडियो',
      languageLabel: 'इंटरफ़ेस भाषा',
      agentTitle: 'AI एजेंट कॉन्फ़िगरेशन',
      agentDesc: 'डिफ़ॉल्ट मॉडल और क्रेडिट पुष्टि व्यवहार सेट करें।',
      confirmThresholdLabel: 'भेजने से पहले लागत सूचना',
      confirmThresholdDesc: 'नियंत्रित करें कि Cadence कब अनुमानित क्रेडिट की पुष्टि पूछे।',
      confirmAlways: 'हमेशा पूछें',
      confirmSmart: 'केवल जटिल कार्य (≥35 CR)',
      securityTitle: 'कनेक्शन और सुरक्षा',
      securityDesc: 'सैंडबॉक्स सुरक्षा और एन्क्रिप्टेड OAuth सत्रों की वास्तविक स्थिति।',
      manageConnectionsBtn: 'कनेक्शन प्रबंधित करें',
      oauthStatusLabel: 'OAuth 2.0 और HttpOnly कुकीज़',
      sandboxLabel: 'VS Code ब्रिज सैंडबॉक्स',
      sandboxDesc: 'केवल सक्रिय प्रोजेक्ट फ़ोल्डर तक सीमित; .env और .git सुरक्षित।',
      encryptionLabel: 'टोकन और वॉलेट सुरक्षा',
      encryptionDesc: 'सर्वर-साइड AES-256-GCM एन्क्रिप्शन और HMAC हस्ताक्षरित वॉलेट।',
      helpTitle: 'सहायता और डायनेमिक मूल्य',
      helpDesc: 'जानें कि कार्य जटिलता के आधार पर 1–200 क्रेडिट कैसे गिने जाते हैं।',
      pricingGuideTitle: 'जटिलता आधारित स्केल',
      pricingGuideDesc: 'सरल जाँच के लिए 1–15 CR · VS Code लेखन, GitHub PR और Vercel डिप्लॉय के लिए 16–200 CR।',
      shortcutsTitle: 'कीबोर्ड शॉर्टकट',
      shortcutCmdK: 'त्वरित कमांड पैलेट खोलें',
      shortcutEnter: 'संदेश भेजें (नई लाइन के लिए Shift+Enter)',
      openBillingBtn: 'क्रेडिट और बिलिंग खोलें',
      exportCodeTitle: 'पूरा सोर्स कोड एक्सपोर्ट करें',
      exportCodeDesc:
        'सभी नए इंटरफ़ेस, बैकएंड और कॉन्फ़िगरेशन वाला पूरा प्रोजेक्ट .zip आर्काइव डाउनलोड करें (गोपनीय कुंजियों के बिना)।',
      exportCodeBtn: 'पूरा कोड डाउनलोड करें (.zip)',
    },
    commandModal: {
      placeholder: 'पेज, त्वरित कार्य या बातचीत खोजें...',
      empty: 'कोई परिणाम नहीं मिला।',
      groupNavigation: 'नेविगेशन',
      groupActions: 'त्वरित कार्य',
      groupThreads: 'हाल की बातचीत',
      toggleTheme: 'लाइट / Noir थीम बदलें',
      newChat: 'नई बातचीत शुरू करें',
    },
  },
};
