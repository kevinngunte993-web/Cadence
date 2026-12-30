import type { AppLanguage, MissionComplexityLevel } from '../types';
import type { ComplexityFactorKey } from './creditPricing';

export interface BillingTranslations {
  navBilling: string;
  breadcrumbBilling: string;
  creditsBadge: (n: number) => string;
  gate: {
    badgeLabel: string;
    headline: string;
    subtitle: string;
    step1Title: string;
    step1Desc: string;
    signedInAs: string;
    switchAccount: string;
    step2Title: string;
    step2Desc: string;
    recommended: string;
    selectedBadge: string;
    selectPackHint: string;
    creditsUnit: string;
    perStandardMission: string;
    featureAccount: string;
    featureConnectors: string;
    featureHybridAi: string;
    payAndCreateBtn: (priceEur: number) => string;
    processing: string;
    redirectingStripe: string;
    stripeRedirectHint: string;
    openStripeLink: string;
    verifyPaymentBtn: string;
    verifying: string;
    stripeNotConfigured: string;
    ownerDetectedTitle: string;
    ownerDetectedDesc: string;
    ownerActivateBtn: string;
    backToWorkspaceBtn: string;
    pricingRule1: string;
    pricingRule2: string;
    footerNote: string;
    checkoutCancelled: string;
    trialBannerTitle: (credits: number) => string;
    trialBannerDesc: string;
    trialStartBtn: (credits: number) => string;
    trialSignInStartBtn: (credits: number) => string;
    trialActivating: string;
    trialAlreadyUsedNote: string;
    trialNoCardRequired: string;
  };
  billing: {
    title: string;
    subtitle: string;
    previewGateBtn: string;
    balanceLabel: string;
    spentLabel: string;
    planLabel: string;
    trialPlanName: string;
    trialActiveTitle: (remaining: number, total: number) => string;
    trialActiveDesc: string;
    trialLowDesc: string;
    trialExhaustedTitle: string;
    trialExhaustedDesc: string;
    upgradeNowBtn: string;
    routerTitle: string;
    routerSubtitle: string;
    openSourceActive: (model: string) => string;
    openSourceFallbackNote: string;
    tierAutoTitle: string;
    tierAutoDesc: string;
    tierOpenTitle: string;
    tierOpenDesc: string;
    tierProTitle: string;
    tierProDesc: string;
    topUpTitle: string;
    topUpSubtitle: string;
    buyCreditsBtn: (priceEur: number) => string;
    missionsTitle: string;
    missionsEmpty: string;
    paymentsTitle: string;
    paymentsEmpty: string;
    filterAll: string;
    filterStandard: string;
    filterPro: string;
    modelCol: string;
    creditsCol: string;
    statusCol: string;
    completed: string;
    pending: string;
    failed: string;
    paid: string;
  };
  chat: {
    standardTierTag: string;
    proTierTag: string;
    creditCharged: (n: number) => string;
    insufficientTitle: string;
    rechargeNowBtn: string;
    complexityLabels: Record<MissionComplexityLevel, string>;
    factorLabels: Record<ComplexityFactorKey, string>;
    estimatedDeduction: (min: number, max: number) => string;
    idleDynamicNotice: string;
    insufficientEstimateWarning: (min: number, available: number) => string;
    confirmDeductionTitle: (min: number, max: number, balance: number) => string;
    confirmDeductionBtn: string;
    cancelDeductionBtn: string;
    confirmActionNoExtraCost: string;
    trialBadgeLabel: (remaining: number, total: number) => string;
    trialRemainingBanner: (remaining: number, total: number) => string;
    trialExhaustedBanner: string;
    trialUpgradeCta: string;
  };
}

export const BILLING_TRANSLATIONS: Record<AppLanguage, BillingTranslations> = {
  fr: {
    navBilling: 'Crédits & Paiement',
    breadcrumbBilling: 'Crédits & Abonnement',
    creditsBadge: (n) => `${n} crédit${n > 1 ? 's' : ''}`,
    gate: {
      badgeLabel: 'Accès Premium · Tarification dynamique par mission',
      headline: 'Créez votre compte Cadence AI Agent',
      subtitle:
        'Un paiement d’activation unique débloque votre compte, vos connecteurs VS Code, GitHub et Vercel et crédite votre portefeuille de missions.',
      step1Title: '1. Vérifiez votre identité Google',
      step1Desc: 'Connectez votre compte Google une seule fois pour sécuriser votre portefeuille de crédits.',
      signedInAs: 'Compte vérifié :',
      switchAccount: 'Changer de compte',
      step2Title: '2. Choisissez un pack pour activer votre compte',
      step2Desc:
        'Le coût s’adapte automatiquement à la complexité réelle (1–15 cr pour une tâche simple, 16–200 cr pour du multi-outils, écriture VS Code ou code GitHub/PR) avec estimation affichée avant l’envoi.',
      recommended: 'Recommandé',
      selectedBadge: 'Sélectionné',
      selectPackHint: 'Cliquez sur une offre pour la sélectionner puis payez en un clic via Stripe :',
      creditsUnit: 'crédits mission',
      perStandardMission: 'soit',
      featureAccount: 'Création & activation immédiate du compte',
      featureConnectors: 'VS Code · Terminal intégré, GitHub & Vercel',
      featureHybridAi: 'Coût variable (1–200 cr) & préavis avant chaque débit',
      payAndCreateBtn: (price) => `Payer ${price} € sur Stripe`,
      processing: 'Redirection vers Stripe...',
      redirectingStripe: 'Redirection immédiate vers Stripe Checkout...',
      stripeRedirectHint:
        'Si l’onglet Stripe ne s’est pas ouvert automatiquement, cliquez ci-dessous :',
      openStripeLink: 'Ouvrir le paiement Stripe',
      verifyPaymentBtn: 'Vérifier mon paiement',
      verifying: 'Vérification...',
      stripeNotConfigured:
        'Paiement carte Stripe en attente de configuration : ajoutez STRIPE_SECRET_KEY dans Settings > Secrets ou vos variables Vercel.',
      ownerDetectedTitle: 'Accès Propriétaire détecté (Admin)',
      ownerDetectedDesc:
        'Vous êtes connecté avec le compte administrateur. Vous pouvez activer votre espace avec 2 000 crédits de test ou tester le tunnel Stripe.',
      ownerActivateBtn: 'Activer mon accès Propriétaire (2 000 crédits)',
      backToWorkspaceBtn: 'Revenir à l’espace de travail',
      pricingRule1: 'Lecture rapide / diagnostic terminal (1 outil, simple)',
      pricingRule2: 'Écriture VS Code, commits/PR GitHub & déploiements Vercel',
      footerNote: 'Paiement sécurisé en 1 clic via Stripe Checkout · Aucun abonnement caché.',
      checkoutCancelled: 'Le paiement a été annulé. Sélectionnez un pack pour réessayer.',
      trialBannerTitle: (credits) => `Essai gratuit · ${credits} crédits offerts`,
      trialBannerDesc:
        'Testez Cadence en conditions réelles (plusieurs diagnostics, lectures GitHub ou une mission de code complète) avant d’acheter un pack.',
      trialStartBtn: (credits) => `Démarrer l’essai gratuit (${credits} crédits)`,
      trialSignInStartBtn: (credits) => `Connexion Google & essai gratuit (${credits} cr)`,
      trialActivating: 'Activation de l’essai...',
      trialAlreadyUsedNote:
        'Votre essai gratuit de 100 crédits a déjà été utilisé sur ce compte. Choisissez un pack ci-dessous pour continuer.',
      trialNoCardRequired: 'Sans carte bancaire · Activation immédiate',
    },
    billing: {
      title: 'Crédits, Routeur IA & Facturation',
      subtitle:
        'Gérez votre solde (1–200 crédits par mission selon complexité), choisissez le moteur IA et consultez vos reçus.',
      previewGateBtn: 'Prévisualiser le portail payant',
      balanceLabel: 'Crédits disponibles',
      spentLabel: 'Crédits consommés',
      planLabel: 'Offre active',
      trialPlanName: 'Essai gratuit',
      trialActiveTitle: (remaining, total) =>
        `Essai gratuit actif · ${remaining} / ${total} crédits restants`,
      trialActiveDesc:
        'Explorez VS Code, GitHub et Vercel. Vos crédits restants seront conservés lors du passage à un pack Stripe.',
      trialLowDesc:
        'Votre solde d’essai approche de la fin. Choisissez un pack ci-dessous pour conserver vos accès sans interruption.',
      trialExhaustedTitle: 'Essai gratuit terminé (0 crédit restant)',
      trialExhaustedDesc:
        'Vous avez utilisé vos 100 crédits de découverte. Débloquez un pack Starter, Builder ou Studio pour relancer vos missions.',
      upgradeNowBtn: 'Choisir un pack dès 19 €',
      routerTitle: 'Routeur IA Hybride (1–200 crédits selon complexité)',
      routerSubtitle:
        'Cadence estime le coût avant chaque exécution puis déduit entre 1 et 200 crédits selon les outils, services et profondeur de raisonnement.',
      openSourceActive: (model) => `Modèle Open-Weight connecté : ${model}`,
      openSourceFallbackNote:
        'Routage économique actif avec repli automatique Gemini (ajoutez OPEN_SOURCE_AI_BASE_URL & OPEN_SOURCE_AI_MODEL pour brancher Qwen/Llama/DeepSeek).',
      tierAutoTitle: 'Hybride Automatique',
      tierAutoDesc: 'Ajuste le modèle selon la tâche (1–15 cr simple · 16–200 cr multi-outils & code).',
      tierOpenTitle: 'Priorité Open-Weight',
      tierOpenDesc: 'À partir de 1 cr — privilégie les modèles légers économiques.',
      tierProTitle: 'Mode Pro Code',
      tierProDesc: '12–200 cr selon complexité — raisonnement maximal, refactoring et PR.',
      topUpTitle: 'Recharger des crédits',
      topUpSubtitle: 'Sélectionnez un pack ci-dessous puis cliquez sur Payer pour accéder directement à Stripe.',
      buyCreditsBtn: (price) => `Payer ${price} € sur Stripe`,
      missionsTitle: 'Historique récent des missions',
      missionsEmpty: 'Aucune mission enregistrée pour le moment.',
      paymentsTitle: 'Reçus et paiements',
      paymentsEmpty: 'Aucun paiement Stripe enregistré.',
      filterAll: 'Toutes',
      filterStandard: 'Standard',
      filterPro: 'Pro',
      modelCol: 'Modèle',
      creditsCol: 'Crédits',
      statusCol: 'Statut',
      completed: 'Réussie',
      pending: 'En attente',
      failed: 'Échec',
      paid: 'Payé',
    },
    chat: {
      standardTierTag: 'Standard · Routage dynamique',
      proTierTag: 'Pro · Raisonnement avancé',
      creditCharged: (n) => `${n} crédit${n > 1 ? 's' : ''} déduit${n > 1 ? 's' : ''}`,
      insufficientTitle: 'Crédits insuffisants',
      rechargeNowBtn: 'Recharger mes crédits',
      complexityLabels: {
        simple: 'Simple',
        moderate: 'Modérée',
        complex: 'Complexe',
        expert: 'Avancée',
      },
      factorLabels: {
        pro_engine: 'Moteur Pro',
        open_weight_engine: 'Éco Open-Weight',
        multi_service: 'Multi-services',
        code_github: 'Code & GitHub',
        write_action: 'Action d’écriture',
        multi_step: 'Multi-étapes',
      },
      estimatedDeduction: (min, max) =>
        min === max
          ? `Déduction prévue : ~${min} crédit${min > 1 ? 's' : ''}`
          : `Déduction prévue : ~${min} à ${max} crédits`,
      idleDynamicNotice: 'Coût variable (1–200 cr) estimé en direct avant chaque envoi',
      insufficientEstimateWarning: (min, available) =>
        `Solde insuffisant : cette tâche requiert au moins ${min} crédit${min > 1 ? 's' : ''} (disponible : ${available}).`,
      confirmDeductionTitle: (min, max, balance) =>
        min === max
          ? `Préavis de débit : cette mission consommera environ ${min} crédit${min > 1 ? 's' : ''} sur vos ${balance} disponibles.`
          : `Préavis de débit : cette mission consommera environ ${min} à ${max} crédits sur vos ${balance} disponibles.`,
      confirmDeductionBtn: 'Confirmer et lancer',
      cancelDeductionBtn: 'Annuler',
      confirmActionNoExtraCost: 'Validation d’exécution · 0 crédit supplémentaire déduit',
      trialBadgeLabel: (remaining, total) => `Essai · ${remaining}/${total} cr`,
      trialRemainingBanner: (remaining, total) =>
        `Essai gratuit : ${remaining} / ${total} crédit${remaining > 1 ? 's' : ''} restant${remaining > 1 ? 's' : ''}`,
      trialExhaustedBanner:
        'Essai gratuit épuisé (0 crédit restant) — achetez un pack pour continuer.',
      trialUpgradeCta: 'Acheter des crédits',
    },
  },
  en: {
    navBilling: 'Credits & Billing',
    breadcrumbBilling: 'Credits & Billing',
    creditsBadge: (n) => `${n} credit${n === 1 ? '' : 's'}`,
    gate: {
      badgeLabel: 'Paid Access · Dynamic Complexity Pricing',
      headline: 'Create your Cadence AI Agent account',
      subtitle:
        'A one-time activation pack unlocks your account, connects VS Code, GitHub & Vercel, and loads your mission credits.',
      step1Title: '1. Verify your Google identity',
      step1Desc: 'Sign in once with Google to secure your account and persistent credit wallet.',
      signedInAs: 'Verified account:',
      switchAccount: 'Switch account',
      step2Title: '2. Select a pack to activate your account',
      step2Desc:
        'Credits scale dynamically with real task complexity (1–15 cr for quick checks, 16–200 cr for multi-tool synthesis, VS Code edits, or GitHub PRs), with a live estimate before sending.',
      recommended: 'Recommended',
      selectedBadge: 'Selected',
      selectPackHint: 'Click any pack card to select it, then pay in one click via Stripe:',
      creditsUnit: 'mission credits',
      perStandardMission: 'approx.',
      featureAccount: 'Instant paid account creation & activation',
      featureConnectors: 'VS Code · Integrated Terminal, GitHub & Vercel',
      featureHybridAi: 'Variable 1–200 cr complexity pricing & upfront notice',
      payAndCreateBtn: (price) => `Pay €${price} with Stripe`,
      processing: 'Redirecting to Stripe...',
      redirectingStripe: 'Redirecting directly to Stripe Checkout...',
      stripeRedirectHint:
        'If the Stripe tab did not open automatically, click below to finish checkout:',
      openStripeLink: 'Open Stripe Checkout',
      verifyPaymentBtn: 'Verify my payment',
      verifying: 'Verifying...',
      stripeNotConfigured:
        'Stripe card checkout requires configuration: add STRIPE_SECRET_KEY in Settings > Secrets or Vercel Environment Variables.',
      ownerDetectedTitle: 'Owner Account Detected (Admin)',
      ownerDetectedDesc:
        'You are signed in as the platform owner. You can activate your workspace with 2,000 test credits or preview the Stripe signup flow.',
      ownerActivateBtn: 'Activate Owner Access (2,000 credits)',
      backToWorkspaceBtn: 'Back to workspace',
      pricingRule1: 'Quick lookup / terminal check (1 tool, fast)',
      pricingRule2: 'VS Code writes, GitHub commits/PRs & Vercel deploys',
      footerNote: 'One-click Stripe Checkout · No hidden subscriptions.',
      checkoutCancelled: 'Checkout was cancelled. Select a pack to try again.',
      trialBannerTitle: (credits) => `Free Trial · ${credits} credits included`,
      trialBannerDesc:
        'Test Cadence on real engineering tasks (multiple repo checks or a full VS Code/GitHub coding mission) before picking a pack.',
      trialStartBtn: (credits) => `Start Free Trial (${credits} credits)`,
      trialSignInStartBtn: (credits) => `Sign in with Google & start trial (${credits} cr)`,
      trialActivating: 'Activating trial...',
      trialAlreadyUsedNote:
        'Your 100-credit free trial has already been claimed on this account. Choose a pack below to continue.',
      trialNoCardRequired: 'No credit card required · Instant activation',
    },
    billing: {
      title: 'Credits, Hybrid AI Router & Billing',
      subtitle: 'Manage your dynamic 1–200 credit balance, AI routing mode, and payment history.',
      previewGateBtn: 'Preview paid signup gate',
      balanceLabel: 'Available credits',
      spentLabel: 'Credits spent',
      planLabel: 'Active plan',
      trialPlanName: 'Free Trial',
      trialActiveTitle: (remaining, total) =>
        `Free Trial Active · ${remaining} / ${total} credits remaining`,
      trialActiveDesc:
        'Explore VS Code, GitHub, and Vercel. Remaining trial credits carry over when you upgrade to any Stripe pack.',
      trialLowDesc:
        'Your trial balance is running low. Choose a credit pack below to keep shipping without interruption.',
      trialExhaustedTitle: 'Free trial completed (0 credits remaining)',
      trialExhaustedDesc:
        'You have used your 100 trial credits. Unlock a Starter, Builder, or Studio pack to continue running missions.',
      upgradeNowBtn: 'Choose a pack from €19',
      routerTitle: 'Hybrid AI Router (1–200 Credits by Complexity)',
      routerSubtitle:
        'Cadence estimates cost before dispatch and deducts 1–200 credits based on tools, connectors, and reasoning depth.',
      openSourceActive: (model) => `Connected Open-Weight model: ${model}`,
      openSourceFallbackNote:
        'Cost-optimized routing active with automatic Gemini fallback (set OPEN_SOURCE_AI_BASE_URL & OPEN_SOURCE_AI_MODEL to attach Qwen/Llama/DeepSeek).',
      tierAutoTitle: 'Auto Hybrid',
      tierAutoDesc: 'Scales dynamically by task (1–15 cr simple · 16–200 cr multi-tool & code).',
      tierOpenTitle: 'Open-Weight First',
      tierOpenDesc: 'Starts at 1 cr — prioritizes fast, low-cost open-weight models.',
      tierProTitle: 'Pro Code Mode',
      tierProDesc: '12–200 cr by complexity — maximum reasoning for refactors & PRs.',
      topUpTitle: 'Top up credits',
      topUpSubtitle: 'Select a pack below, then click Pay to jump straight to Stripe Checkout.',
      buyCreditsBtn: (price) => `Pay €${price} with Stripe`,
      missionsTitle: 'Recent mission ledger',
      missionsEmpty: 'No missions recorded yet.',
      paymentsTitle: 'Payment receipts',
      paymentsEmpty: 'No Stripe payments recorded yet.',
      filterAll: 'All',
      filterStandard: 'Standard',
      filterPro: 'Pro',
      modelCol: 'Model',
      creditsCol: 'Credits',
      statusCol: 'Status',
      completed: 'Completed',
      pending: 'Pending',
      failed: 'Failed',
      paid: 'Paid',
    },
    chat: {
      standardTierTag: 'Standard · Dynamic Router',
      proTierTag: 'Pro · Advanced Reasoning',
      creditCharged: (n) => `${n} credit${n === 1 ? '' : 's'} deducted`,
      insufficientTitle: 'Insufficient credits',
      rechargeNowBtn: 'Top up credits',
      complexityLabels: {
        simple: 'Simple',
        moderate: 'Moderate',
        complex: 'Complex',
        expert: 'Expert',
      },
      factorLabels: {
        pro_engine: 'Pro Engine',
        open_weight_engine: 'Eco Open-Weight',
        multi_service: 'Multi-service',
        code_github: 'Code & GitHub',
        write_action: 'Write Action',
        multi_step: 'Multi-step',
      },
      estimatedDeduction: (min, max) =>
        min === max
          ? `Estimated deduction: ~${min} credit${min === 1 ? '' : 's'}`
          : `Estimated deduction: ~${min}–${max} credits`,
      idleDynamicNotice: 'Dynamic cost (1–200 cr) previewed live before every send',
      insufficientEstimateWarning: (min, available) =>
        `Insufficient balance: this mission requires at least ${min} credit${min === 1 ? '' : 's'} (available: ${available}).`,
      confirmDeductionTitle: (min, max, balance) =>
        min === max
          ? `Credit notice: this mission will deduct ~${min} credit${min === 1 ? '' : 's'} from your ${balance} available.`
          : `Credit notice: this mission will deduct ~${min}–${max} credits from your ${balance} available.`,
      confirmDeductionBtn: 'Confirm & launch',
      cancelDeductionBtn: 'Cancel',
      confirmActionNoExtraCost: 'Execution approval · 0 extra credits deducted',
      trialBadgeLabel: (remaining, total) => `Trial · ${remaining}/${total} cr`,
      trialRemainingBanner: (remaining, total) =>
        `Free Trial: ${remaining} / ${total} credit${remaining === 1 ? '' : 's'} left`,
      trialExhaustedBanner:
        'Free trial exhausted (0 credits left) — buy a credit pack to continue.',
      trialUpgradeCta: 'Buy credits',
    },
  },
  es: {
    navBilling: 'Créditos y Pagos',
    breadcrumbBilling: 'Créditos y Suscripción',
    creditsBadge: (n) => `${n} crédito${n === 1 ? '' : 's'}`,
    gate: {
      badgeLabel: 'Acceso Premium · Tarifa dinámica por complejidad',
      headline: 'Crea tu cuenta de Cadence AI Agent',
      subtitle:
        'Un pago único de activación desbloquea tu cuenta, conecta VS Code, GitHub y Vercel, y carga tus créditos.',
      step1Title: '1. Verifica tu identidad con Google',
      step1Desc: 'Inicia sesión una vez con Google para proteger tu cuenta y saldo persistente.',
      signedInAs: 'Cuenta verificada:',
      switchAccount: 'Cambiar cuenta',
      step2Title: '2. Elige un pack para activar tu cuenta',
      step2Desc:
        'El coste varía según la complejidad real (1–15 cr en tareas simples, 16–200 cr en multi-herramienta, VS Code o código GitHub/PR), con aviso previo antes de enviar.',
      recommended: 'Recomendado',
      selectedBadge: 'Seleccionado',
      selectPackHint: 'Haz clic en una oferta para seleccionarla y paga en un clic con Stripe:',
      creditsUnit: 'créditos de misión',
      perStandardMission: 'aprox.',
      featureAccount: 'Creación y activación inmediata de la cuenta',
      featureConnectors: 'VS Code · Terminal integrada, GitHub y Vercel',
      featureHybridAi: 'Coste variable (1–200 cr) y aviso antes de cobrar',
      payAndCreateBtn: (price) => `Pagar ${price} € con Stripe`,
      processing: 'Redirigiendo a Stripe...',
      redirectingStripe: 'Redirigiendo directamente a Stripe Checkout...',
      stripeRedirectHint:
        'Si la pestaña de Stripe no se abrió automáticamente, pulsa abajo para finalizar el pago:',
      openStripeLink: 'Abrir pago en Stripe',
      verifyPaymentBtn: 'Verificar mi pago',
      verifying: 'Verificando...',
      stripeNotConfigured:
        'Pago con tarjeta Stripe pendiente de configuración: añade STRIPE_SECRET_KEY en Settings > Secrets o Vercel.',
      ownerDetectedTitle: 'Cuenta de Propietario detectada (Admin)',
      ownerDetectedDesc:
        'Has iniciado sesión como administrador. Puedes activar tu acceso con 2 000 créditos de prueba o previsualizar el flujo de pago.',
      ownerActivateBtn: 'Activar acceso Propietario (2 000 créditos)',
      backToWorkspaceBtn: 'Volver al espacio de trabajo',
      pricingRule1: 'Consulta rápida / diagnóstico terminal (1 servicio)',
      pricingRule2: 'Escritura en VS Code, commits/PR GitHub y despliegues Vercel',
      footerNote: 'Pago directo con Stripe Checkout · Sin suscripciones ocultas.',
      checkoutCancelled: 'El pago fue cancelado. Selecciona un pack para reintentar.',
      trialBannerTitle: (credits) => `Prueba gratuita · ${credits} créditos incluidos`,
      trialBannerDesc:
        'Prueba Cadence en tareas reales (múltiples inspecciones o una misión completa en VS Code/GitHub) antes de comprar.',
      trialStartBtn: (credits) => `Iniciar prueba gratuita (${credits} créditos)`,
      trialSignInStartBtn: (credits) => `Entrar con Google y probar (${credits} cr)`,
      trialActivating: 'Activando prueba...',
      trialAlreadyUsedNote:
        'Tu prueba gratuita de 100 créditos ya se usó en esta cuenta. Elige un pack para continuar.',
      trialNoCardRequired: 'Sin tarjeta bancaria · Activación inmediata',
    },
    billing: {
      title: 'Créditos, Router IA y Facturación',
      subtitle: 'Gestiona tu saldo dinámico (1–200 créditos por misión), motor IA y recibos.',
      previewGateBtn: 'Previsualizar registro de pago',
      balanceLabel: 'Créditos disponibles',
      spentLabel: 'Créditos usados',
      planLabel: 'Plan activo',
      trialPlanName: 'Prueba gratuita',
      trialActiveTitle: (remaining, total) =>
        `Prueba gratuita activa · ${remaining} / ${total} créditos restantes`,
      trialActiveDesc:
        'Explora VS Code, GitHub y Vercel. Los créditos restantes se conservan al pasar a un pack Stripe.',
      trialLowDesc:
        'Tu saldo de prueba se está agotando. Elige un pack abajo para seguir trabajando sin pausas.',
      trialExhaustedTitle: 'Prueba gratuita finalizada (0 créditos restantes)',
      trialExhaustedDesc:
        'Has consumido tus 100 créditos de prueba. Adquiere un pack Starter, Builder o Studio para continuar.',
      upgradeNowBtn: 'Elegir pack desde 19 €',
      routerTitle: 'Router IA Híbrido (1–200 créditos según complejidad)',
      routerSubtitle:
        'Cadence estima el coste antes de ejecutar y deduce entre 1 y 200 créditos según herramientas, conectores y profundidad.',
      openSourceActive: (model) => `Modelo Open-Weight conectado: ${model}`,
      openSourceFallbackNote:
        'Enrutamiento económico activo con respaldo automático Gemini (configura OPEN_SOURCE_AI_BASE_URL y OPEN_SOURCE_AI_MODEL para usar Qwen/Llama/DeepSeek).',
      tierAutoTitle: 'Híbrido Automático',
      tierAutoDesc: 'Ajuste dinámico por tarea (1–15 cr simple · 16–200 cr código y multi-servicio).',
      tierOpenTitle: 'Prioridad Open-Weight',
      tierOpenDesc: 'Desde 1 cr — prioriza modelos rápidos y económicos.',
      tierProTitle: 'Modo Pro Código',
      tierProDesc: '12–200 cr según complejidad — máximo razonamiento para código y PR.',
      topUpTitle: 'Recargar créditos',
      topUpSubtitle: 'Selecciona un pack y pulsa Pagar para ir directamente a Stripe Checkout.',
      buyCreditsBtn: (price) => `Pagar ${price} € con Stripe`,
      missionsTitle: 'Historial reciente de misiones',
      missionsEmpty: 'Aún no hay misiones registradas.',
      paymentsTitle: 'Recibos y pagos',
      paymentsEmpty: 'Aún no hay pagos registrados.',
      filterAll: 'Todas',
      filterStandard: 'Estándar',
      filterPro: 'Pro',
      modelCol: 'Modelo',
      creditsCol: 'Créditos',
      statusCol: 'Estado',
      completed: 'Completada',
      pending: 'Pendiente',
      failed: 'Error',
      paid: 'Pagado',
    },
    chat: {
      standardTierTag: 'Estándar · Router dinámico',
      proTierTag: 'Pro · Razonamiento avanzado',
      creditCharged: (n) => `${n} crédito${n === 1 ? '' : 's'} deducido${n === 1 ? '' : 's'}`,
      insufficientTitle: 'Créditos insuficientes',
      rechargeNowBtn: 'Recargar créditos',
      complexityLabels: {
        simple: 'Simple',
        moderate: 'Moderada',
        complex: 'Compleja',
        expert: 'Avanzada',
      },
      factorLabels: {
        pro_engine: 'Motor Pro',
        open_weight_engine: 'Eco Open-Weight',
        multi_service: 'Multi-servicio',
        code_github: 'Código y GitHub',
        write_action: 'Acción de escritura',
        multi_step: 'Multi-paso',
      },
      estimatedDeduction: (min, max) =>
        min === max
          ? `Deducción estimada: ~${min} crédito${min === 1 ? '' : 's'}`
          : `Deducción estimada: ~${min}–${max} créditos`,
      idleDynamicNotice: 'Coste variable (1–200 cr) estimado en vivo antes de enviar',
      insufficientEstimateWarning: (min, available) =>
        `Saldo insuficiente: esta tarea requiere al menos ${min} crédito${min === 1 ? '' : 's'} (disponible: ${available}).`,
      confirmDeductionTitle: (min, max, balance) =>
        min === max
          ? `Aviso de cobro: esta misión consumirá aprox. ${min} crédito${min === 1 ? '' : 's'} de tus ${balance} disponibles.`
          : `Aviso de cobro: esta misión consumirá aprox. ${min}–${max} créditos de tus ${balance} disponibles.`,
      confirmDeductionBtn: 'Confirmar y lanzar',
      cancelDeductionBtn: 'Cancelar',
      confirmActionNoExtraCost: 'Validación segura · 0 créditos adicionales deducidos',
      trialBadgeLabel: (remaining, total) => `Prueba · ${remaining}/${total} cr`,
      trialRemainingBanner: (remaining, total) =>
        `Prueba gratuita: ${remaining} / ${total} crédito${remaining === 1 ? '' : 's'} restante${remaining === 1 ? '' : 's'}`,
      trialExhaustedBanner:
        'Prueba gratuita agotada (0 créditos restantes) — compra un pack para continuar.',
      trialUpgradeCta: 'Comprar créditos',
    },
  },
  zh: {
    navBilling: '积分与账单',
    breadcrumbBilling: '积分与订阅',
    creditsBadge: (n) => `${n} 积分`,
    gate: {
      badgeLabel: '付费准入 · 按任务复杂度动态计费',
      headline: '创建您的 Cadence AI Agent 账户',
      subtitle:
        '一次性购买激活包即可开通账户，连接 VS Code、GitHub 与 Vercel，并充值任务积分。',
      step1Title: '1. 验证 Google 身份',
      step1Desc: '使用 Google 一次登录即可持久保留您的账户与积分钱包。',
      signedInAs: '已验证账户：',
      switchAccount: '切换账户',
      step2Title: '2. 选择套餐以激活账户',
      step2Desc:
        '消耗积分随任务复杂度自动调整（简单任务 1–15 积分，多工具协作或 GitHub 代码/PR 16–200 积分），发送前实时提示预计扣费。',
      recommended: '推荐',
      selectedBadge: '已选择',
      selectPackHint: '点击下方任意套餐卡片选中后，一键直达 Stripe 完成支付：',
      creditsUnit: '任务积分',
      perStandardMission: '约',
      featureAccount: '即时创建并激活付费账户',
      featureConnectors: 'VS Code · 集成终端、GitHub 与 Vercel',
      featureHybridAi: '按复杂度浮动计费（1–200 积分），执行前明确提示扣费',
      payAndCreateBtn: (price) => `前往 Stripe 支付 €${price}`,
      processing: '正在跳转 Stripe...',
      redirectingStripe: '正在直接跳转到 Stripe Checkout...',
      stripeRedirectHint: '如果 Stripe 支付页面未自动打开，请点击下方按钮：',
      openStripeLink: '打开 Stripe 支付',
      verifyPaymentBtn: '验证我的支付',
      verifying: '验证中...',
      stripeNotConfigured:
        'Stripe 支付尚未配置：请在 Settings > Secrets 或 Vercel 环境变量中添加 STRIPE_SECRET_KEY。',
      ownerDetectedTitle: '检测到所有者账户（管理员）',
      ownerDetectedDesc:
        '您已使用管理员账户登录，可直接激活含 2,000 测试积分的工作区，或预览付费注册流程。',
      ownerActivateBtn: '激活所有者访问权限（2,000 积分）',
      backToWorkspaceBtn: '返回工作区',
      pricingRule1: '快速查询 / 终端诊断（单一工具）',
      pricingRule2: 'VS Code 编写代码、GitHub 提交/PR 与 Vercel 发布',
      footerNote: 'Stripe Checkout 一键安全支付 · 无任何隐藏订阅。',
      checkoutCancelled: '支付已取消，请选择一个积分包重试。',
      trialBannerTitle: (credits) => `免费试用 · 赠送 ${credits} 任务积分`,
      trialBannerDesc:
        '无需绑卡即可体验多次仓库诊断或完整 VS Code / GitHub 编程任务，满意后再购买积分包。',
      trialStartBtn: (credits) => `开启免费试用 (${credits} 积分)`,
      trialSignInStartBtn: (credits) => `登录 Google 并开启试用 (${credits} 积分)`,
      trialActivating: '正在激活试用...',
      trialAlreadyUsedNote: '该账户已领取过 100 积分免费试用，请选择下方积分包继续使用。',
      trialNoCardRequired: '无需银行卡 · 即刻体验',
    },
    billing: {
      title: '积分、混合 AI 路由与账单',
      subtitle: '管理按复杂度动态计费（1–200 积分/任务）的钱包、切换 AI 引擎并查看记录。',
      previewGateBtn: '预览付费注册门户',
      balanceLabel: '可用积分',
      spentLabel: '已消耗积分',
      planLabel: '当前方案',
      trialPlanName: '免费试用',
      trialActiveTitle: (remaining, total) => `免费试用中 · 剩余 ${remaining} / ${total} 积分`,
      trialActiveDesc:
        '正在体验 VS Code、GitHub 与 Vercel；购买正式积分包后，剩余试用积分将继续保留。',
      trialLowDesc: '您的试用积分即将用尽，建议立即购买下方积分包以确保持续工作流不中断。',
      trialExhaustedTitle: '免费试用积分已用完（剩余 0 积分）',
      trialExhaustedDesc:
        '您已完成 100 积分体验任务，请选择 Starter、Builder 或 Studio 积分包以继续执行任务。',
      upgradeNowBtn: '选择积分包（€19 起）',
      routerTitle: '混合 AI 路由器（1–200 积分按复杂度计费）',
      routerSubtitle: '每次发送前实时估算积分范围，并依据实际调用的工具数量与推理深度扣费。',
      openSourceActive: (model) => `已连接开源模型：${model}`,
      openSourceFallbackNote:
        '已启用成本优化路由与 Gemini 自动回退（配置 OPEN_SOURCE_AI_BASE_URL 与 OPEN_SOURCE_AI_MODEL 可接入 Qwen/Llama/DeepSeek）。',
      tierAutoTitle: '智能混合路由',
      tierAutoDesc: '随任务复杂度自动匹配（简单 1–15 积分 · 复杂与代码 16–200 积分）。',
      tierOpenTitle: '开源模型优先',
      tierOpenDesc: '1 积分起 — 优先使用高速低成本开源模型。',
      tierProTitle: '专业代码模式',
      tierProDesc: '12–200 积分（视复杂度而定）— 适合深度重构与多步骤 PR。',
      topUpTitle: '充值任务积分',
      topUpSubtitle: '选中任意套餐后点击支付，即可一键直接跳转至 Stripe Checkout。',
      buyCreditsBtn: (price) => `前往 Stripe 支付 €${price}`,
      missionsTitle: '近期任务记录',
      missionsEmpty: '暂无任务执行记录。',
      paymentsTitle: '支付凭证',
      paymentsEmpty: '暂无 Stripe 支付记录。',
      filterAll: '全部',
      filterStandard: '标准',
      filterPro: '专业',
      modelCol: '模型',
      creditsCol: '积分',
      statusCol: '状态',
      completed: '已完成',
      pending: '待确认',
      failed: '失败',
      paid: '已支付',
    },
    chat: {
      standardTierTag: '标准 · 动态路由',
      proTierTag: '专业 · 深度推理',
      creditCharged: (n) => `已扣除 ${n} 积分`,
      insufficientTitle: '积分不足',
      rechargeNowBtn: '立即充值',
      complexityLabels: {
        simple: '简单',
        moderate: '中等',
        complex: '复杂',
        expert: '高阶',
      },
      factorLabels: {
        pro_engine: '专业引擎',
        open_weight_engine: '经济开源',
        multi_service: '多服务协作',
        code_github: '代码与 GitHub',
        write_action: '写入操作',
        multi_step: '多步骤任务',
      },
      estimatedDeduction: (min, max) =>
        min === max ? `预计扣费：~${min} 积分` : `预计扣费：~${min}–${max} 积分`,
      idleDynamicNotice: '动态计费 (1–200 积分)：输入任务后将实时显示预计扣费',
      insufficientEstimateWarning: (min, available) =>
        `余额不足：此任务至少需要 ${min} 积分（当前可用：${available}）。`,
      confirmDeductionTitle: (min, max, balance) =>
        min === max
          ? `扣费提示：本次任务预计扣除约 ${min} 积分（当前余额 ${balance}）。`
          : `扣费提示：本次任务预计扣除约 ${min}–${max} 积分（当前余额 ${balance}）。`,
      confirmDeductionBtn: '确认并执行',
      cancelDeductionBtn: '取消',
      confirmActionNoExtraCost: '确认执行操作 · 不额外扣除积分',
      trialBadgeLabel: (remaining, total) => `试用 · ${remaining}/${total} 积分`,
      trialRemainingBanner: (remaining, total) =>
        `免费试用：剩余 ${remaining} / ${total} 积分`,
      trialExhaustedBanner: '免费试用已用完（剩余 0 积分）— 请购买积分包继续。',
      trialUpgradeCta: '购买积分',
    },
  },
  hi: {
    navBilling: 'क्रेडिट और बिलिंग',
    breadcrumbBilling: 'क्रेडिट और सदस्यता',
    creditsBadge: (n) => `${n} क्रेडिट`,
    gate: {
      badgeLabel: 'पेड एक्सेस · कार्य जटिलता के अनुसार डायनेमिक मूल्य',
      headline: 'अपना Cadence AI Agent खाता बनाएँ',
      subtitle:
        'एक बार का एक्टिवेशन पैक आपका खाता अनलॉक करता है, VS Code, GitHub और Vercel जोड़ता है और मिशन क्रेडिट लोड करता है।',
      step1Title: '1. अपनी Google पहचान सत्यापित करें',
      step1Desc: 'अपना खाता और स्थायी क्रेडिट वॉलेट सुरक्षित करने के लिए एक बार Google से साइन इन करें।',
      signedInAs: 'सत्यापित खाता:',
      switchAccount: 'खाता बदलें',
      step2Title: '2. खाता सक्रिय करने के लिए पैक चुनें',
      step2Desc:
        'क्रेडिट वास्तविक जटिलता के आधार पर बदलते हैं (सरल कार्य 1–15 क्र, मल्टी-टूल या GitHub कोड/PR 16–200 क्र) और भेजने से पहले अनुमान दिखाया जाता है।',
      recommended: 'अनुशंसित',
      selectedBadge: 'चयनित',
      selectPackHint: 'किसी भी पैक को चुनने के लिए क्लिक करें, फिर Stripe से एक क्लिक में भुगतान करें:',
      creditsUnit: 'मिशन क्रेडिट',
      perStandardMission: 'लगभग',
      featureAccount: 'तुरंत पेड खाता निर्माण और सक्रियण',
      featureConnectors: 'VS Code · एकीकृत टर्मिनल, GitHub और Vercel',
      featureHybridAi: '1–200 क्र जटिलता मूल्य और कटौती से पहले स्पष्ट चेतावनी',
      payAndCreateBtn: (price) => `Stripe से €${price} भुगतान करें`,
      processing: 'Stripe पर भेजा जा रहा है...',
      redirectingStripe: 'सीधे Stripe Checkout पर भेजा जा रहा है...',
      stripeRedirectHint:
        'यदि Stripe पेज अपने आप नहीं खुला, तो नीचे क्लिक करें:',
      openStripeLink: 'Stripe भुगतान खोलें',
      verifyPaymentBtn: 'मेरा भुगतान सत्यापित करें',
      verifying: 'सत्यापित हो रहा है...',
      stripeNotConfigured:
        'Stripe कार्ड भुगतान कॉन्फ़िगर नहीं है: Settings > Secrets या Vercel में STRIPE_SECRET_KEY जोड़ें।',
      ownerDetectedTitle: 'ओनर खाता पहचाना गया (एडमिन)',
      ownerDetectedDesc:
        'आप प्लेटफ़ॉर्म मालिक के रूप में लॉग इन हैं। आप 2,000 टेस्ट क्रेडिट के साथ अपना कार्यक्षेत्र सक्रिय कर सकते हैं या Stripe स्क्रीन देख सकते हैं।',
      ownerActivateBtn: 'ओनर एक्सेस सक्रिय करें (2,000 क्रेडिट)',
      backToWorkspaceBtn: 'कार्यक्षेत्र पर लौटें',
      pricingRule1: 'त्वरित जाँच / टर्मिनल निदान (1 टूल)',
      pricingRule2: 'VS Code कोडिंग, GitHub कमिट/PR और Vercel डिप्लॉय',
      footerNote: 'Stripe Checkout से 1-क्लिक सुरक्षित भुगतान · कोई छुपी हुई सदस्यता नहीं।',
      checkoutCancelled: 'भुगतान रद्द किया गया। पुनः प्रयास करने के लिए पैक चुनें।',
      trialBannerTitle: (credits) => `निःशुल्क ट्रायल · ${credits} क्रेडिट शामिल`,
      trialBannerDesc:
        'पैक खरीदने से पहले Cadence को वास्तविक कार्यों (कई जाँच या एक पूर्ण VS Code/GitHub मिशन) पर परखें।',
      trialStartBtn: (credits) => `निःशुल्क ट्रायल शुरू करें (${credits} क्रेडिट)`,
      trialSignInStartBtn: (credits) => `Google से साइन इन व ट्रायल शुरू (${credits} क्र)`,
      trialActivating: 'ट्रायल सक्रिय हो रहा है...',
      trialAlreadyUsedNote:
        'इस खाते पर 100-क्रेडिट निःशुल्क ट्रायल पहले ही उपयोग हो चुका है। जारी रखने के लिए पैक चुनें।',
      trialNoCardRequired: 'कार्ड की आवश्यकता नहीं · तुरंत सक्रियण',
    },
    billing: {
      title: 'क्रेडिट, हाइब्रिड AI राउटर और बिलिंग',
      subtitle: 'अपना डायनेमिक (1–200 क्र) क्रेडिट बैलेंस, AI राउटिंग और इतिहास प्रबंधित करें।',
      previewGateBtn: 'पेड साइनअप स्क्रीन देखें',
      balanceLabel: 'उपलब्ध क्रेडिट',
      spentLabel: 'उपयोग किए गए क्रेडिट',
      planLabel: 'सक्रिय प्लान',
      trialPlanName: 'निःशुल्क ट्रायल',
      trialActiveTitle: (remaining, total) =>
        `निःशुल्क ट्रायल सक्रिय · ${remaining} / ${total} क्रेडिट शेष`,
      trialActiveDesc:
        'VS Code, GitHub और Vercel का अनुभव करें। पैक खरीदने पर शेष ट्रायल क्रेडिट जुड़े रहते हैं।',
      trialLowDesc:
        'आपके ट्रायल क्रेडिट समाप्त होने वाले हैं। बिना रुकावट काम जारी रखने के लिए नीचे से एक पैक चुनें।',
      trialExhaustedTitle: 'निःशुल्क ट्रायल समाप्त (0 क्रेडिट शेष)',
      trialExhaustedDesc:
        'आपने अपने 100 ट्रायल क्रेडिट उपयोग कर लिए हैं। मिशन जारी रखने के लिए Starter, Builder या Studio पैक चुनें।',
      upgradeNowBtn: '€19 से पैक चुनें',
      routerTitle: 'हाइब्रिड AI राउटर (जटिलता आधारित 1–200 क्र)',
      routerSubtitle:
        'Cadence भेजने से पहले अनुमानित क्रेडिट दिखाता है और वास्तविक टूल्स व तर्क की गहराई के अनुसार 1–200 क्रेडिट लेता है।',
      openSourceActive: (model) => `जुड़ा ओपन-वेट मॉडल: ${model}`,
      openSourceFallbackNote:
        'Gemini फ़ॉलबैक के साथ लागत-अनुकूलित राउटिंग सक्रिय है (Qwen/Llama/DeepSeek जोड़ने के लिए OPEN_SOURCE_AI_BASE_URL और OPEN_SOURCE_AI_MODEL सेट करें)।',
      tierAutoTitle: 'ऑटो हाइब्रिड',
      tierAutoDesc: 'कार्य के अनुसार ऑटो स्केल (सरल 1–15 क्र · मल्टी-टूल और कोड 16–200 क्र)।',
      tierOpenTitle: 'ओपन-वेट प्राथमिकता',
      tierOpenDesc: '1 क्र से शुरू — तेज़ और किफ़ायती ओपन-वेट मॉडल को प्राथमिकता।',
      tierProTitle: 'प्रो कोड मोड',
      tierProDesc: 'जटिलता के अनुसार 12–200 क्र — रीफैक्टरिंग और PR के लिए अधिकतम क्षमता।',
      topUpTitle: 'क्रेडिट रिचार्ज करें',
      topUpSubtitle: 'पैक चुनें और एक क्लिक में सीधे Stripe Checkout पर जाएँ।',
      buyCreditsBtn: (price) => `Stripe से €${price} भुगतान करें`,
      missionsTitle: 'हालिया मिशन इतिहास',
      missionsEmpty: 'अभी तक कोई मिशन दर्ज नहीं है।',
      paymentsTitle: 'भुगतान रसीदें',
      paymentsEmpty: 'अभी तक कोई Stripe भुगतान दर्ज नहीं है।',
      filterAll: 'सभी',
      filterStandard: 'स्टैंडर्ड',
      filterPro: 'प्रो',
      modelCol: 'मॉडल',
      creditsCol: 'क्रेडिट',
      statusCol: 'स्थिति',
      completed: 'पूर्ण',
      pending: 'लंबित',
      failed: 'विफल',
      paid: 'भुगतान किया गया',
    },
    chat: {
      standardTierTag: 'स्टैंडर्ड · डायनेमिक राउटर',
      proTierTag: 'प्रो · उन्नत तर्क',
      creditCharged: (n) => `${n} क्रेडिट काटे गए`,
      insufficientTitle: 'अपर्याप्त क्रेडिट',
      rechargeNowBtn: 'क्रेडिट रिचार्ज करें',
      complexityLabels: {
        simple: 'सरल',
        moderate: 'मध्यम',
        complex: 'जटिल',
        expert: 'उच्च',
      },
      factorLabels: {
        pro_engine: 'प्रो इंजन',
        open_weight_engine: 'इको ओपन-वेट',
        multi_service: 'मल्टी-सेवा',
        code_github: 'कोड और GitHub',
        write_action: 'लेखन क्रिया',
        multi_step: 'बहु-चरणीय',
      },
      estimatedDeduction: (min, max) =>
        min === max ? `अनुमानित कटौती: ~${min} क्रेडिट` : `अनुमानित कटौती: ~${min}–${max} क्रेडिट`,
      idleDynamicNotice: 'डायनेमिक शुल्क (1–200 क्र) — टाइप करते ही लाइव अनुमान दिखता है',
      insufficientEstimateWarning: (min, available) =>
        `अपर्याप्त शेष: इस कार्य के लिए कम से कम ${min} क्रेडिट चाहिए (उपलब्ध: ${available})।`,
      confirmDeductionTitle: (min, max, balance) =>
        min === max
          ? `कटौती सूचना: यह मिशन आपके ${balance} में से लगभग ${min} क्रेडिट उपयोग करेगा।`
          : `कटौती सूचना: यह मिशन आपके ${balance} में से लगभग ${min}–${max} क्रेडिट उपयोग करेगा।`,
      confirmDeductionBtn: 'पुष्टि करें और चलाएँ',
      cancelDeductionBtn: 'रद्द करें',
      confirmActionNoExtraCost: 'निष्पादन स्वीकृति · 0 अतिरिक्त क्रेडिट कटेंगे',
      trialBadgeLabel: (remaining, total) => `ट्रायल · ${remaining}/${total} क्र`,
      trialRemainingBanner: (remaining, total) =>
        `निःशुल्क ट्रायल: ${remaining} / ${total} क्रेडिट शेष`,
      trialExhaustedBanner:
        'निःशुल्क ट्रायल समाप्त (0 क्रेडिट शेष) — जारी रखने के लिए पैक खरीदें।',
      trialUpgradeCta: 'क्रेडिट खरीदें',
    },
  },
};
