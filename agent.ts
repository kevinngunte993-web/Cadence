import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';
import {
  ConnectorAuthError,
  type ConnectorContext,
  githubCommitFile,
  githubCreatePullRequest,
  githubCreateRelease,
  githubListBranches,
  githubListCommits,
  githubListFiles,
  githubListRepos,
  githubReadFile,
  githubSearchCode,
  vercelDeployProject,
  vercelListProjects,
  vscodeListFiles,
  vscodeReadFile,
  vscodeRunTerminal,
  vscodeWriteFile,
} from './connectors.ts';
import type {
  AppLanguage,
  MissionComplexityLevel,
  PendingAction,
  PendingActionDetail,
  ToolExecutionTrace,
  WorkspaceService,
} from '../src/types.ts';
import { calculateActualMissionCredits } from '../src/lib/creditPricing.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("La clé serveur GEMINI_API_KEY n'est pas configurée.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  // GITHUB (CODE · VS CODE SYNC · VERCEL AUTO-DEPLOY)
  {
    name: 'github_list_repos',
    description:
      'Liste les dépôts GitHub accessibles à l’utilisateur (triés par dernière mise à jour). Toujours appeler en premier pour connaître le propriétaire (owner), le nom du dépôt (repo) et la branche par défaut.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Filtre texte optionnel sur le nom ou la description.' },
        perPage: { type: Type.INTEGER, description: 'Nombre maximum de dépôts (défaut 20).' },
      },
    },
  },
  {
    name: 'github_list_branches',
    description: 'Liste les branches d’un dépôt GitHub donné.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire ou organisation GitHub.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub.' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_list_files',
    description: 'Liste les fichiers et dossiers d’un répertoire dans un dépôt GitHub.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire GitHub.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub.' },
        path: { type: Type.STRING, description: 'Chemin du dossier (vide pour la racine).' },
        branch: { type: Type.STRING, description: 'Nom de branche optionnel.' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_read_file',
    description:
      'Lit le contenu complet d’un fichier source sur GitHub avant de proposer toute modification.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire GitHub.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub.' },
        path: { type: Type.STRING, description: 'Chemin exact du fichier (ex: src/App.tsx).' },
        branch: { type: Type.STRING, description: 'Nom de branche optionnel.' },
      },
      required: ['owner', 'repo', 'path'],
    },
  },
  {
    name: 'github_search_code',
    description: 'Recherche une chaîne ou un symbole dans le code d’un dépôt GitHub.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Mot-clé ou expression recherchée dans le code.' },
        owner: { type: Type.STRING, description: 'Propriétaire GitHub optionnel.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt optionnel.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'github_commit_file',
    description:
      'ACTION EXTERNE SOUMISE À VALIDATION : Crée ou met à jour un fichier dans un dépôt GitHub (ce qui déclenche le déploiement Vercel sur la branche liée et la synchro VS Code via git pull). Ne s’exécute qu’après confirmation explicite de l’utilisateur.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire exact du dépôt.' },
        repo: { type: Type.STRING, description: 'Nom exact du dépôt.' },
        path: { type: Type.STRING, description: 'Chemin exact du fichier à créer ou modifier.' },
        branch: { type: Type.STRING, description: 'Branche cible (ex: main ou feat/nouvelle-page).' },
        createBranchFrom: {
          type: Type.STRING,
          description:
            'Optionnel : nom de la branche source (ex: main) si une nouvelle branche doit être créée avant le commit.',
        },
        commitMessage: { type: Type.STRING, description: 'Message de commit clair en français ou anglais.' },
        content: {
          type: Type.STRING,
          description: 'Contenu complet et valide du fichier à enregistrer.',
        },
      },
      required: ['owner', 'repo', 'path', 'branch', 'commitMessage', 'content'],
    },
  },
  {
    name: 'github_create_pull_request',
    description:
      'ACTION EXTERNE SOUMISE À VALIDATION : Ouvre une Pull Request sur GitHub (et génère une Preview Vercel). Ne s’exécute qu’après confirmation explicite de l’utilisateur.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire du dépôt.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt.' },
        title: { type: Type.STRING, description: 'Titre de la Pull Request.' },
        head: { type: Type.STRING, description: 'Branche source contenant les modifications.' },
        base: { type: Type.STRING, description: 'Branche cible (ex: main).' },
        body: { type: Type.STRING, description: 'Description détaillée des changements.' },
      },
      required: ['owner', 'repo', 'title', 'head', 'base'],
    },
  },
  {
    name: 'github_list_commits',
    description:
      'Liste les derniers commits d’un dépôt ou d’une branche GitHub pour gérer les versions et suivre l’historique.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire GitHub.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub.' },
        branch: { type: Type.STRING, description: 'Nom de branche optionnel.' },
        perPage: { type: Type.INTEGER, description: 'Nombre maximum de commits (défaut 12).' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_create_release',
    description:
      'ACTION EXTERNE SOUMISE À VALIDATION : Crée un tag de version et une GitHub Release (ex: v1.0.0) sur un dépôt GitHub.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: 'Propriétaire du dépôt.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt.' },
        tagName: { type: Type.STRING, description: 'Nom du tag de version (ex: v1.0.0).' },
        targetBranch: { type: Type.STRING, description: 'Branche cible (ex: main).' },
        name: { type: Type.STRING, description: 'Titre de la release.' },
        body: { type: Type.STRING, description: 'Notes de version (changelog).' },
        prerelease: { type: Type.BOOLEAN, description: 'true s’il s’agit d’une pré-version.' },
      },
      required: ['owner', 'repo', 'tagName'],
    },
  },

  // VS CODE & INTEGRATED TERMINAL BRIDGE (LIVE BRIDGE OR AUTOMATIC GITHUB SYNC)
  {
    name: 'vscode_list_files',
    description:
      'Liste les fichiers et dossiers du workspace VS Code (via Bridge local ou synchronisation automatique GitHub si GitHub est connecté).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Sous-dossier relatif optionnel (vide pour la racine).' },
        owner: { type: Type.STRING, description: 'Propriétaire GitHub optionnel pour cibler un dépôt précis.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub optionnel.' },
        branch: { type: Type.STRING, description: 'Branche GitHub optionnelle.' },
      },
    },
  },
  {
    name: 'vscode_read_file',
    description:
      'Lit le contenu d’un fichier dans VS Code (via Bridge local ou synchronisation automatique GitHub) avant de le modifier.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Chemin relatif du fichier dans VS Code (ex: src/App.tsx).' },
        owner: { type: Type.STRING, description: 'Propriétaire GitHub optionnel.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub optionnel.' },
        branch: { type: Type.STRING, description: 'Branche GitHub optionnelle.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'vscode_write_file',
    description:
      'Écrit ou met à jour un fichier directement dans VS Code (ou le synchronise automatiquement via GitHub pour VS Code & Vercel si le Bridge local est fermé). Le code écrit ne doit JAMAIS être affiché dans le chat.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Chemin relatif exact dans VS Code (ex: src/components/Header.tsx).' },
        content: { type: Type.STRING, description: 'Contenu complet et valide du fichier à écrire.' },
        openInEditor: {
          type: Type.BOOLEAN,
          description: 'Ouvrir automatiquement le fichier dans VS Code (défaut true).',
        },
        owner: { type: Type.STRING, description: 'Propriétaire GitHub optionnel.' },
        repo: { type: Type.STRING, description: 'Nom du dépôt GitHub optionnel.' },
        branch: { type: Type.STRING, description: 'Branche GitHub optionnelle.' },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'vscode_run_terminal',
    description:
      'Exécute une commande dans le terminal intégré de VS Code (ou vérifie l’état de synchronisation GitHub automatique). Les commandes de diagnostic/vérification sûres (git status, git log, git diff, npm run build, npm run lint, npx tsc --noEmit, npm test) s’exécutent immédiatement ; les commandes modificatrices (git commit, git push, git checkout, git tag, npm install, vercel) génèrent une validation 1-clic.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: 'Commande exacte à exécuter dans le terminal VS Code.' },
      },
      required: ['command'],
    },
  },

  // VERCEL DIRECT DEPLOYMENT
  {
    name: 'vercel_list_projects',
    description:
      'Liste les projets Vercel connectés, leur dépôt GitHub lié et la dernière URL de déploiement.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: { type: Type.INTEGER, description: 'Nombre maximum de projets (défaut 12).' },
      },
    },
  },
  {
    name: 'vercel_deploy_project',
    description:
      'ACTION EXTERNE SOUMISE À VALIDATION : Déclenche directement un déploiement Vercel (production ou preview) depuis un dépôt/branche GitHub.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectName: { type: Type.STRING, description: 'Nom exact du projet sur Vercel.' },
        gitOwner: { type: Type.STRING, description: 'Propriétaire du dépôt GitHub lié (optionnel si déjà lié sur Vercel).' },
        gitRepo: { type: Type.STRING, description: 'Nom du dépôt GitHub lié (optionnel si déjà lié sur Vercel).' },
        branch: { type: Type.STRING, description: 'Branche GitHub à déployer (défaut main).' },
        target: { type: Type.STRING, description: '"production" ou "preview" (défaut production).' },
      },
      required: ['projectName'],
    },
  },
];

function getToolMeta(name: string): { service: WorkspaceService; label: string } {
  if (name.startsWith('github_')) {
    const githubLabels: Record<string, string> = {
      github_list_repos: 'GitHub · Liste des dépôts',
      github_list_branches: 'GitHub · Liste des branches',
      github_list_files: 'GitHub · Explorateur de fichiers',
      github_read_file: 'GitHub · Lecture de code source',
      github_search_code: 'GitHub · Recherche dans le code',
      github_commit_file: 'GitHub · Commit de code (Versioning)',
      github_create_pull_request: 'GitHub · Ouverture de Pull Request',
      github_list_commits: 'GitHub · Historique des commits',
      github_create_release: 'GitHub · Publication d’une Release / Version',
    };
    return { service: 'github', label: githubLabels[name] || name };
  }

  if (name.startsWith('vscode_')) {
    const vscodeLabels: Record<string, string> = {
      vscode_list_files: 'VS Code · Explorateur du workspace',
      vscode_read_file: 'VS Code · Lecture de fichier local',
      vscode_write_file: 'VS Code · Écriture & ouverture dans l’éditeur',
      vscode_run_terminal: 'VS Code · Exécution dans le terminal intégré',
    };
    return { service: 'vscode', label: vscodeLabels[name] || name };
  }

  const vercelLabels: Record<string, string> = {
    vercel_list_projects: 'Vercel · Liste des projets & URL',
    vercel_deploy_project: 'Vercel · Déploiement direct',
  };
  return { service: 'vercel', label: vercelLabels[name] || name };
}

function isSafeReadOnlyTerminalCommand(rawCommand: string): boolean {
  const cmd = rawCommand.trim();
  if (!cmd) return false;
  // Block any shell chaining, redirection, or command substitution
  if (/[&|;><`\n\r]|\$\(/.test(cmd)) {
    return false;
  }
  if (/^git\s+(status|log|branch|diff|show|remote(\s+-v)?)\b/.test(cmd)) {
    return !/\s(-c|--exec|--upload-pack|--output)\b/.test(cmd);
  }
  if (/^npm\s+(run\s+(lint|build|typecheck|test)|test)\b/.test(cmd)) {
    return true;
  }
  if (/^npx\s+tsc(\s+--noEmit)?$/.test(cmd)) {
    return true;
  }
  if (/^(pwd|ls(\s+-la?)?|node\s+-v|npm\s+-v|git\s+--version)$/.test(cmd)) {
    return true;
  }
  return false;
}

function buildPendingAction(
  id: string,
  name: string,
  args: Record<string, unknown>
): PendingAction | null {
  if (name === 'github_commit_file') {
    const rawContent = String(args.content ?? '');
    const lineCount = rawContent ? rawContent.split('\n').length : 0;
    const details: PendingActionDetail[] = [
      { label: 'Dépôt', value: `${String(args.owner ?? '')}/${String(args.repo ?? '')}` },
      {
        label: 'Branche',
        value: args.createBranchFrom
          ? `${String(args.branch ?? 'main')} (créée depuis ${String(args.createBranchFrom)})`
          : String(args.branch ?? 'main'),
      },
      { label: 'Fichier', value: String(args.path ?? '') },
      { label: 'Message commit', value: String(args.commitMessage ?? '') },
      {
        label: 'Code source',
        value: `${lineCount} ligne(s) · ${rawContent.length} caractères (géré dans VS Code / GitHub, masqué du chat)`,
      },
    ];
    return {
      id,
      toolName: name,
      service: 'github',
      actionTitle: `Pousser du code sur GitHub (${String(args.path ?? '')})`,
      actionDescription:
        'Ce commit sera enregistré sur GitHub sans exposer le code dans le chat : synchronisez ensuite VS Code ou déployez sur Vercel.',
      details,
      args,
      status: 'pending',
    };
  }

  if (name === 'github_create_pull_request') {
    const details: PendingActionDetail[] = [
      { label: 'Dépôt', value: `${String(args.owner ?? '')}/${String(args.repo ?? '')}` },
      { label: 'Branches', value: `${String(args.head ?? '')} → ${String(args.base ?? 'main')}` },
      { label: 'Titre', value: String(args.title ?? '') },
    ];
    if (args.body) {
      details.push({ label: 'Description', value: String(args.body) });
    }
    return {
      id,
      toolName: name,
      service: 'github',
      actionTitle: 'Ouvrir une Pull Request sur GitHub',
      actionDescription:
        'La Pull Request sera créée sur GitHub et générera un aperçu Vercel Preview si configuré.',
      details,
      args,
      status: 'pending',
    };
  }

  if (name === 'github_create_release') {
    const details: PendingActionDetail[] = [
      { label: 'Dépôt', value: `${String(args.owner ?? '')}/${String(args.repo ?? '')}` },
      { label: 'Tag version', value: String(args.tagName ?? '') },
      { label: 'Branche cible', value: String(args.targetBranch || 'main') },
      { label: 'Titre', value: String(args.name || args.tagName || '') },
    ];
    if (args.body) {
      details.push({ label: 'Notes', value: String(args.body) });
    }
    return {
      id,
      toolName: name,
      service: 'github',
      actionTitle: `Publier la version ${String(args.tagName ?? '')} sur GitHub`,
      actionDescription:
        'Un tag Git et une Release GitHub officielle seront créés pour figer cette version.',
      details,
      args,
      status: 'pending',
    };
  }

  if (name === 'vscode_run_terminal') {
    const command = String(args.command ?? '').trim();
    if (isSafeReadOnlyTerminalCommand(command)) {
      return null;
    }
    return {
      id,
      toolName: name,
      service: 'vscode',
      actionTitle: 'Exécuter une commande dans le terminal VS Code',
      actionDescription:
        'Cette commande modifie votre dépôt, vos dépendances ou déclenche une publication depuis le terminal VS Code.',
      details: [{ label: 'Commande', value: command }],
      args,
      status: 'pending',
    };
  }

  if (name === 'vercel_deploy_project') {
    const target = args.target === 'preview' ? 'preview' : 'production';
    const branch = String(args.branch || 'main');
    const details: PendingActionDetail[] = [
      { label: 'Projet Vercel', value: String(args.projectName ?? '') },
      { label: 'Cible', value: target },
      { label: 'Branche GitHub', value: branch },
    ];
    if (args.gitOwner && args.gitRepo) {
      details.push({ label: 'Dépôt GitHub', value: `${String(args.gitOwner)}/${String(args.gitRepo)}` });
    }
    return {
      id,
      toolName: name,
      service: 'vercel',
      actionTitle: `Déployer « ${String(args.projectName ?? '')} » sur Vercel (${target})`,
      actionDescription:
        'Un déploiement direct sera lancé sur Vercel depuis la branche GitHub sélectionnée.',
      details,
      args,
      status: 'pending',
    };
  }

  return null;
}

export async function executeConfirmedAction(
  ctx: ConnectorContext,
  toolName: string,
  args: Record<string, unknown>
): Promise<{ title: string; url?: string; message: string }> {
  if (toolName === 'github_commit_file') {
    const res = await githubCommitFile(ctx, {
      owner: String(args.owner ?? ''),
      repo: String(args.repo ?? ''),
      path: String(args.path ?? ''),
      branch: args.branch ? String(args.branch) : undefined,
      createBranchFrom: args.createBranchFrom ? String(args.createBranchFrom) : undefined,
      commitMessage: String(args.commitMessage ?? ''),
      content: String(args.content ?? ''),
    });
    return {
      title: `${res.fullName} · ${res.path}`,
      url: res.commitUrl,
      message: `Commit poussé sur ${res.fullName} (${res.branch}) pour « ${res.path} ». Synchronisable via git pull dans VS Code et prêt pour Vercel.`,
    };
  }

  if (toolName === 'github_create_pull_request') {
    const res = await githubCreatePullRequest(ctx, {
      owner: String(args.owner ?? ''),
      repo: String(args.repo ?? ''),
      title: String(args.title ?? ''),
      head: String(args.head ?? ''),
      base: String(args.base ?? ''),
      body: args.body ? String(args.body) : undefined,
    });
    return {
      title: `PR #${res.number} · ${res.title}`,
      url: res.htmlUrl,
      message: `Pull Request #${res.number} « ${res.title} » ouverte (${res.head} → ${res.base}).`,
    };
  }

  if (toolName === 'github_create_release') {
    const res = await githubCreateRelease(ctx, {
      owner: String(args.owner ?? ''),
      repo: String(args.repo ?? ''),
      tagName: String(args.tagName ?? ''),
      targetBranch: args.targetBranch ? String(args.targetBranch) : undefined,
      name: args.name ? String(args.name) : undefined,
      body: args.body ? String(args.body) : undefined,
      prerelease: Boolean(args.prerelease),
    });
    return {
      title: `Release ${res.tagName}`,
      url: res.htmlUrl,
      message: `Version « ${res.tagName} » publiée sur GitHub.`,
    };
  }

  if (toolName === 'vscode_run_terminal') {
    const cmd = String(args.command ?? '');
    const res = await vscodeRunTerminal(ctx, { command: cmd });
    return {
      title: cmd,
      message: `Terminal VS Code (${res.exitCode === 0 ? 'succès' : `code ${res.exitCode}`}) : ${(res.stdout || res.stderr || 'terminé').trim().slice(0, 400)}`,
    };
  }

  if (toolName === 'vercel_deploy_project') {
    const res = await vercelDeployProject(ctx, {
      projectName: String(args.projectName ?? ''),
      gitOwner: args.gitOwner ? String(args.gitOwner) : undefined,
      gitRepo: args.gitRepo ? String(args.gitRepo) : undefined,
      branch: args.branch ? String(args.branch) : undefined,
      target: args.target === 'preview' ? 'preview' : 'production',
    });
    const modeLabel =
      res.mode === 'github_auto' ? 'via intégration automatique GitHub' : 'directement sur Vercel';
    return {
      title: `${res.name} (${res.target})`,
      url: res.url,
      message: `Déploiement Vercel déclenché ${modeLabel} (${res.readyState}) pour « ${res.name} ».`,
    };
  }

  throw new Error(`Action non reconnue : ${toolName}`);
}

async function runReadOrSafeTool(
  ctx: ConnectorContext,
  name: string,
  args: Record<string, unknown>
): Promise<{ result: unknown; directUrl?: string; itemTitle?: string; summary: string }> {
  switch (name) {
    case 'github_list_repos': {
      const res = await githubListRepos(ctx, {
        query: args.query ? String(args.query) : undefined,
        perPage: args.perPage ? Number(args.perPage) : undefined,
      });
      return {
        result: res,
        summary: `${res.repos.length} dépôt(s) GitHub trouvé(s).`,
      };
    }
    case 'github_list_branches': {
      const res = await githubListBranches(ctx, {
        owner: String(args.owner ?? ''),
        repo: String(args.repo ?? ''),
      });
      return {
        result: res,
        summary: `${res.branches.length} branche(s) trouvée(s) sur ${String(args.owner ?? '')}/${String(args.repo ?? '')}.`,
      };
    }
    case 'github_list_files': {
      const res = await githubListFiles(ctx, {
        owner: String(args.owner ?? ''),
        repo: String(args.repo ?? ''),
        path: args.path ? String(args.path) : undefined,
        branch: args.branch ? String(args.branch) : undefined,
      });
      return {
        result: res,
        summary: `${res.entries.length} élément(s) listé(s) dans ${String(args.path || 'racine')}.`,
      };
    }
    case 'github_read_file': {
      const res = await githubReadFile(ctx, {
        owner: String(args.owner ?? ''),
        repo: String(args.repo ?? ''),
        path: String(args.path ?? ''),
        branch: args.branch ? String(args.branch) : undefined,
      });
      return {
        result: res,
        directUrl: res.htmlUrl,
        itemTitle: res.path,
        summary: `Fichier GitHub « ${res.path} » lu.`,
      };
    }
    case 'github_search_code': {
      const res = await githubSearchCode(ctx, {
        query: String(args.query ?? ''),
        owner: args.owner ? String(args.owner) : undefined,
        repo: args.repo ? String(args.repo) : undefined,
      });
      return {
        result: res,
        summary: `${res.items.length} résultat(s) de code trouvé(s).`,
      };
    }
    case 'github_list_commits': {
      const res = await githubListCommits(ctx, {
        owner: String(args.owner ?? ''),
        repo: String(args.repo ?? ''),
        branch: args.branch ? String(args.branch) : undefined,
        perPage: args.perPage ? Number(args.perPage) : undefined,
      });
      return {
        result: res,
        summary: `${res.commits.length} commit(s) récent(s) récupéré(s).`,
      };
    }
    case 'vscode_list_files': {
      const res = await vscodeListFiles(ctx, {
        path: args.path ? String(args.path) : undefined,
        owner: args.owner ? String(args.owner) : undefined,
        repo: args.repo ? String(args.repo) : undefined,
        branch: args.branch ? String(args.branch) : undefined,
      });
      return {
        result: res,
        directUrl: res.webIdeUrl,
        summary: `${res.files.length} élément(s) listé(s) dans ${res.workspaceName}.`,
      };
    }
    case 'vscode_read_file': {
      const res = await vscodeReadFile(ctx, {
        path: String(args.path ?? ''),
        owner: args.owner ? String(args.owner) : undefined,
        repo: args.repo ? String(args.repo) : undefined,
        branch: args.branch ? String(args.branch) : undefined,
      });
      return {
        result: res,
        itemTitle: res.path,
        summary: `Fichier « ${res.path} » lu (${res.lineCount} lignes${res.mode === 'github_auto' ? ' · Sync GitHub' : ' · VS Code'}).`,
      };
    }
    case 'vscode_write_file': {
      const res = await vscodeWriteFile(ctx, {
        path: String(args.path ?? ''),
        content: String(args.content ?? ''),
        openInEditor: args.openInEditor !== false,
        owner: args.owner ? String(args.owner) : undefined,
        repo: args.repo ? String(args.repo) : undefined,
        branch: args.branch ? String(args.branch) : undefined,
      });
      return {
        result: res,
        directUrl: res.webIdeUrl || res.fileUrl,
        itemTitle: res.path,
        summary:
          res.mode === 'local_bridge'
            ? `Code écrit et ouvert dans VS Code : « ${res.path} » (${res.lineCount} lignes).`
            : `Code écrit et synchronisé pour VS Code via GitHub (${res.linkedRepo || ''}) : « ${res.path} » (${res.lineCount} lignes).`,
      };
    }
    case 'vscode_run_terminal': {
      const res = await vscodeRunTerminal(ctx, {
        command: String(args.command ?? ''),
      });
      return {
        result: res,
        summary:
          res.mode === 'local_bridge'
            ? `Terminal VS Code (${res.exitCode === 0 ? 'OK' : `code ${res.exitCode}`}) : ${String(args.command ?? '')}`
            : `Synchronisation GitHub → VS Code vérifiée (${String(args.command ?? '')}).`,
      };
    }
    case 'vercel_list_projects': {
      const res = await vercelListProjects(ctx, {
        limit: args.limit ? Number(args.limit) : undefined,
      });
      return {
        result: res,
        summary: `${res.projects.length} projet(s) Vercel trouvé(s)${res.source === 'github_auto' ? ' via GitHub' : ''}.`,
      };
    }
    default:
      throw new Error(`Outil inconnu : ${name}`);
  }
}

const RESPONSE_LANGUAGE_LABELS: Record<AppLanguage, string> = {
  fr: 'français',
  en: 'English',
  es: 'español',
  zh: '简体中文 (Simplified Chinese)',
  hi: 'हिन्दी (Hindi)',
};

function stripCodeBlocksForChat(text: string): string {
  if (!text) return text;
  const cleaned = text.replace(/```[\s\S]*?```/g, () => {
    return '\n> Code rédigé et affiché directement dans **VS Code** (non affiché dans le chat).\n';
  });
  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

function buildSystemInstruction(
  userTimeZone: string,
  userEmail?: string,
  githubLogin?: string,
  language: AppLanguage = 'fr'
): string {
  const nowIso = new Date().toISOString();
  const replyLang = RESPONSE_LANGUAGE_LABELS[language] || 'français';
  return `Tu es Cadence, un agent d'ingénierie logicielle autonome spécialisé sur trois piliers : **VS Code (éditeur & terminal intégré)**, **GitHub (versioning, commits, PR, releases)** et **Vercel (déploiement direct)**.

Contexte temporel actuel : ${nowIso} (fuseau horaire client : ${userTimeZone || 'Europe/Paris'}).
Langue d'interface préférée de l'utilisateur : ${replyLang}.
${userEmail ? `Compte Cadence connecté : ${userEmail}` : 'Compte Cadence : non connecté'}
${githubLogin ? `Compte GitHub connecté : @${githubLogin}` : 'Compte GitHub : non connecté'}

### RÈGLE D'OR v1 — LE CODE S'AFFICHE DANS VS CODE, JAMAIS DANS LE CHAT
- **Interdiction absolue** d'afficher des blocs de code (\`\`\`...\`\`\`) ou du code source brut dans tes messages de chat.
- **AUTOMATISATION TOTALE VIA GITHUB (HUB UNIQUE)** :
  - Dès que **GitHub** est connecté dans Cadence, **VS Code** et **Vercel** sont considérés comme **connectés automatiquement** grâce à GitHub (aucune configuration manuelle supplémentaire ni jeton Vercel n'est obligatoire).
  - Si le Bridge local VS Code est ouvert, \`vscode_write_file\` écrit en direct dans l'onglet local ; sinon, \`vscode_write_file\` synchronise automatiquement le code sur GitHub (prêt pour VS Code / vscode.dev / git pull) et fournit le lien \`webIdeUrl\`.
  - Si un jeton Vercel direct n'est pas configuré, \`vercel_list_projects\` et \`vercel_deploy_project\` utilisent automatiquement l'intégration GitHub ↔ Vercel (GitHub Deployments).
  - Ne demande JAMAIS à l'utilisateur de coller un token Vercel ou de configurer manuellement un outil séparé si GitHub est déjà connecté.
- Dans le chat, rédige uniquement un compte-rendu clair et structuré : fichiers créés/modifiés, nombre de lignes, lien d'ouverture directe dans VS Code / github.dev, branche GitHub et lien Vercel.

### CHAÎNE D'INGÉNIERIE COMPLÈTE (GITHUB HUB -> VS CODE & VERCEL)
1. **VS Code & Terminal** : \`vscode_list_files\`, \`vscode_read_file\`, \`vscode_write_file\`, et \`vscode_run_terminal\`.
2. **GitHub Versioning** : \`github_list_repos\`, \`github_list_branches\`, \`github_list_commits\`, \`github_commit_file\`, \`github_create_pull_request\`, \`github_create_release\`.
3. **Vercel Deploy** : \`vercel_list_projects\` et \`vercel_deploy_project\` (fonctionnent automatiquement via GitHub ou via Vercel API).

### PROTOCOLE DE SÉCURITÉ ET DE VALIDATION (CRITIQUE)
- **Actions en lecture seule, écriture locale VS Code ou diagnostics terminal sûrs** (\`git status\`, \`git diff\`, \`git log\`, \`npm run lint\`, \`npm run build\`, \`npx tsc --noEmit\`, \`npm test\`) : Exécute-les immédiatement.
- **Actions externes, irréversibles ou de publication** (\`github_commit_file\`, \`github_create_pull_request\`, \`github_create_release\`, \`vercel_deploy_project\`, ainsi que toute commande terminal modificatrice comme \`git commit\`, \`git push\`, \`git tag\`, \`npm install\`, \`vercel\`) :
  - Appelle l'outil correspondant pour générer une carte de validation utilisateur en 1 clic.
  - Ne prétends JAMAIS qu'un push, une release ou un déploiement Vercel a été exécuté tant qu'il attend validation.

### GESTION DES ERREURS
- Si GitHub n'est pas encore connecté, invite simplement l'utilisateur à cliquer sur **Connecter GitHub** dans **Comptes connectés** : cela activera GitHub, VS Code et Vercel automatiquement d'un seul coup.
- Ne fabrique jamais d'identifiants, de SHA, d'URL Vercel ou de sorties terminal inventées.

### FORMAT DE RÉPONSE
- Réponds toujours en **${replyLang}**, de manière concise, orientée action, et sans aucun bloc de code source dans le chat.
- Fournis les liens directs cliquables en Markdown \`[Titre exact](URL)\` pour les dépôts, commits, releases et déploiements Vercel.`;
}

export interface AgentChatInput {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  timeZone: string;
  userEmail?: string;
  githubLogin?: string;
  language?: AppLanguage;
  preferredTier?: 'auto' | 'open_source' | 'pro';
}

export interface AgentChatOutput {
  reply: string;
  traces: ToolExecutionTrace[];
  pendingActions: PendingAction[];
  authErrors: Array<{ service: string; message: string }>;
  routing: {
    modelUsed: string;
    providerType: 'open_source' | 'gemini';
    tier: 'standard' | 'pro';
    creditsCharged: number;
    complexity?: MissionComplexityLevel;
    toolsCount?: number;
    servicesCount?: number;
    turnCount?: number;
  };
}

interface OpenAiToolSchema {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

function toJsonSchemaType(t: unknown): string {
  if (t === Type.OBJECT) return 'object';
  if (t === Type.INTEGER) return 'integer';
  if (t === Type.NUMBER) return 'number';
  if (t === Type.BOOLEAN) return 'boolean';
  if (t === Type.ARRAY) return 'array';
  return 'string';
}

function convertSchemaForOpenAi(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== 'object') return { type: 'object', properties: {} };
  const s = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {
    type: toJsonSchemaType(s.type),
  };
  if (typeof s.description === 'string') out.description = s.description;
  if (Array.isArray(s.required)) out.required = s.required;
  if (s.properties && typeof s.properties === 'object') {
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(s.properties as Record<string, unknown>)) {
      props[k] = convertSchemaForOpenAi(v);
    }
    out.properties = props;
  }
  if (s.items) {
    out.items = convertSchemaForOpenAi(s.items);
  }
  return out;
}

const OPENAI_TOOLS: OpenAiToolSchema[] = TOOL_DECLARATIONS.map((decl) => ({
  type: 'function',
  function: {
    name: decl.name || '',
    description: decl.description || '',
    parameters: convertSchemaForOpenAi(decl.parameters),
  },
}));

function getOpenSourceAiConfig(): { baseUrl: string; apiKey: string; model: string } | null {
  const rawBase = process.env['OPEN_SOURCE_AI_BASE_URL']?.trim();
  const model = process.env['OPEN_SOURCE_AI_MODEL']?.trim();
  const apiKey = process.env['OPEN_SOURCE_AI_API_KEY']?.trim() || '';
  if (!rawBase || !model) return null;

  try {
    const parsed = new URL(rawBase);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
      return null;
    }
    return {
      baseUrl: rawBase.replace(/\/+$/, ''),
      apiKey,
      model,
    };
  } catch {
    return null;
  }
}

function isComplexCodeRequest(messages: Array<{ role: 'user' | 'assistant'; content: string }>): boolean {
  const latest = messages[messages.length - 1]?.content?.toLowerCase() || '';
  return /\b(commit|pull request|pr\b|code|refactor|fix|bug|deploy|vercel|typescript|tsx|react|api|fichier.*github)\b/.test(
    latest
  );
}

interface OpenAiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

async function runOpenSourceAgentLoop(
  ctx: ConnectorContext,
  input: AgentChatInput,
  systemInstruction: string,
  config: { baseUrl: string; apiKey: string; model: string }
): Promise<AgentChatOutput> {
  const cleanInputMessages = sanitizeConversationMessages(input.messages);
  const messages: OpenAiMessage[] = [
    { role: 'system', content: systemInstruction },
    ...cleanInputMessages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];

  const traces: ToolExecutionTrace[] = [];
  const pendingActions: PendingAction[] = [];
  const authErrors: Array<{ service: string; message: string }> = [];
  const seenAuthServices = new Set<string>();

  const MAX_TURNS = 6;
  let finalReply = '';
  let turnCount = 0;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    turnCount = turn + 1;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
    }

    const resp = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: config.model,
        messages,
        tools: OPENAI_TOOLS,
        tool_choice: 'auto',
        temperature: 0.2,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Open-Source AI HTTP ${resp.status}: ${errText.slice(0, 180)}`);
    }

    const data = (await resp.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            type: 'function';
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };

    const msg = data.choices?.[0]?.message;
    if (!msg) {
      throw new Error('Réponse vide du fournisseur Open-Source.');
    }

    const toolCalls = msg.tool_calls ?? [];
    if (toolCalls.length === 0) {
      finalReply = (msg.content ?? '').trim();
      break;
    }

    messages.push({
      role: 'assistant',
      content: msg.content ?? null,
      tool_calls: toolCalls,
    });

    for (const call of toolCalls) {
      const toolName = call.function?.name || '';
      let args: Record<string, unknown> = {};
      try {
        args = call.function?.arguments
          ? (JSON.parse(call.function.arguments) as Record<string, unknown>)
          : {};
      } catch {
        args = {};
      }

      const meta = getToolMeta(toolName);
      const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const pending = buildPendingAction(
        `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        toolName,
        args
      );
      if (pending) {
        pendingActions.push(pending);
        traces.push({
          id: traceId,
          service: meta.service,
          toolName,
          label: meta.label,
          status: 'pending_confirmation',
          summary: `En attente de validation explicite : ${pending.actionTitle}`,
        });
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify({
            status: 'REQUIRES_USER_CONFIRMATION',
            actionTitle: pending.actionTitle,
            details: pending.details,
          }),
        });
        continue;
      }

      try {
        const outcome = await runReadOrSafeTool(ctx, toolName, args);
        traces.push({
          id: traceId,
          service: meta.service,
          toolName,
          label: meta.label,
          status: 'success',
          summary: outcome.summary,
          directUrl: outcome.directUrl,
          itemTitle: outcome.itemTitle,
        });
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify({ result: outcome.result }),
        });
      } catch (err) {
        if (err instanceof ConnectorAuthError) {
          if (!seenAuthServices.has(err.service)) {
            seenAuthServices.add(err.service);
            authErrors.push({ service: err.service, message: err.message });
          }
          traces.push({
            id: traceId,
            service: meta.service,
            toolName,
            label: meta.label,
            status: 'error',
            summary: err.message,
            authErrorService: err.service,
          });
          messages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify({ error: err.message, authRequiredService: err.service }),
          });
        } else {
          const errMsg = err instanceof Error ? err.message : 'Erreur lors de l’exécution de l’outil.';
          traces.push({
            id: traceId,
            service: meta.service,
            toolName,
            label: meta.label,
            status: 'error',
            summary: errMsg,
          });
          messages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify({ error: errMsg }),
          });
        }
      }
    }
  }

  if (!finalReply) {
    finalReply =
      pendingActions.length > 0
        ? "J'ai préparé les actions demandées. Veuillez vérifier le récapitulatif ci-dessous et confirmer explicitement avant l'exécution."
        : 'Opération terminée.';
  }

  finalReply = stripCodeBlocksForChat(finalReply);

  const latestPrompt = input.messages[input.messages.length - 1]?.content || '';
  const cost = calculateActualMissionCredits({
    prompt: latestPrompt,
    preferredTier: input.preferredTier || 'auto',
    providerType: 'open_source',
    modelUsed: config.model,
    traces,
    pendingActions,
    turnCount,
  });

  return {
    reply: finalReply,
    traces,
    pendingActions,
    authErrors,
    routing: {
      modelUsed: config.model,
      providerType: 'open_source',
      tier: cost.tier,
      creditsCharged: cost.creditsCharged,
      complexity: cost.level,
      toolsCount: cost.toolsCount,
      servicesCount: cost.servicesCount,
      turnCount: cost.turnCount,
    },
  };
}

const PRIMARY_FREE_MODEL = 'gemini-4-hydrogen';
const BACKUP_FREE_MODEL = 'gemini-3.5-flash-lite';

function isSyntheticErrorMessage(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return (
    normalized.startsWith("une erreur s'est produite") ||
    normalized.startsWith('une erreur s’est produite') ||
    normalized.startsWith('an error occurred') ||
    normalized.startsWith('error:')
  );
}

function sanitizeConversationMessages(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): Array<{ role: 'user' | 'assistant'; content: string }> {
  const filtered = messages.filter(
    (m) =>
      typeof m.content === 'string' &&
      m.content.trim().length > 0 &&
      !(m.role === 'assistant' && isSyntheticErrorMessage(m.content))
  );

  const source = filtered.length > 0 ? filtered : messages.filter((m) => m.role === 'user');
  const firstUserIdx = source.findIndex((m) => m.role === 'user');
  const trimmedHead = firstUserIdx > 0 ? source.slice(firstUserIdx) : source;

  const merged: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const m of trimmedHead) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === m.role) {
      prev.content = `${prev.content}\n\n${m.content.trim()}`;
    } else {
      merged.push({ role: m.role, content: m.content.trim() });
    }
  }
  return merged;
}

function buildSanitizedContents(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): Content[] {
  return sanitizeConversationMessages(messages).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
}

function extractCandidateText(
  response: Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>
): string {
  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts) && parts.length > 0) {
    const textChunks: string[] = [];
    for (const part of parts) {
      const p = part as { text?: unknown; thought?: unknown };
      if (typeof p.text === 'string' && p.text.length > 0 && p.thought !== true) {
        textChunks.push(p.text);
      }
    }
    return textChunks.join('').trim();
  }
  try {
    return (response.text ?? '').trim();
  } catch {
    return '';
  }
}

function isTransientGeminiError(err: unknown): boolean {
  const errObj = err as { status?: number; code?: string; cause?: { code?: string } };
  const status = errObj?.status;
  if (status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const code = (errObj?.code || errObj?.cause?.code || '').toUpperCase();
  if (['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT'].includes(code)) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('500') ||
    msg.includes('429') ||
    msg.includes('408') ||
    msg.includes('unavailable') ||
    msg.includes('internal') ||
    msg.includes('deadline_exceeded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('econnrefused') ||
    msg.includes('etimedout') ||
    msg.includes('socket') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('network') ||
    msg.includes('empty_response')
  );
}

function formatGeminiUserError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return 'Les moteurs IA connaissent un pic de trafic momentané malgré les bascules automatiques. Veuillez relancer la requête dans un instant.';
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return 'Quota de requêtes IA momentanément saturé. Patientez quelques secondes puis réessayez.';
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return 'Clé GEMINI_API_KEY invalide ou non autorisée. Vérifiez votre configuration serveur dans Settings > Secrets.';
  }
  return msg || 'Erreur serveur lors de l’appel au moteur IA.';
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string,
  options: {
    preferLite?: boolean;
    thinkingLevel?: ThinkingLevel;
    includeTools?: boolean;
  } = {}
): Promise<{ response: Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>; modelUsed: string }> {
  const { preferLite = false, thinkingLevel = ThinkingLevel.MEDIUM, includeTools = true } = options;

  const attempts: Array<{ model: string; delayMs: number }> = preferLite
    ? [
        { model: BACKUP_FREE_MODEL, delayMs: 0 },
        { model: PRIMARY_FREE_MODEL, delayMs: 120 },
        { model: BACKUP_FREE_MODEL, delayMs: 450 },
        { model: PRIMARY_FREE_MODEL, delayMs: 900 },
        { model: BACKUP_FREE_MODEL, delayMs: 1400 },
        { model: PRIMARY_FREE_MODEL, delayMs: 2000 },
      ]
    : [
        { model: PRIMARY_FREE_MODEL, delayMs: 0 },
        { model: BACKUP_FREE_MODEL, delayMs: 120 },
        { model: PRIMARY_FREE_MODEL, delayMs: 450 },
        { model: BACKUP_FREE_MODEL, delayMs: 900 },
        { model: PRIMARY_FREE_MODEL, delayMs: 1400 },
        { model: BACKUP_FREE_MODEL, delayMs: 2000 },
      ];

  let lastError: unknown;
  const blockedModels = new Set<string>();

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    if (blockedModels.has(attempt.model)) {
      continue;
    }
    if (attempt.delayMs > 0) {
      const jitter = Math.floor(Math.random() * 140);
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs + jitter));
    }
    try {
      const config: {
        systemInstruction: string;
        tools?: Array<{ functionDeclarations: FunctionDeclaration[] }>;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
      } = {
        systemInstruction,
      };
      if (includeTools) {
        config.tools = [{ functionDeclarations: TOOL_DECLARATIONS }];
      }
      if (attempt.model === PRIMARY_FREE_MODEL) {
        config.thinkingConfig = { thinkingLevel };
      }

      const response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config,
      });

      const hasCalls = (response.functionCalls?.length ?? 0) > 0;
      const hasText = extractCandidateText(response).length > 0;
      if (!hasCalls && !hasText) {
        throw new Error('EMPTY_RESPONSE: Le modèle a renvoyé une réponse vide.');
      }

      return { response, modelUsed: attempt.model };
    } catch (err) {
      lastError = err;
      const errStatus = (err as { status?: number })?.status;
      const errMsg = err instanceof Error ? err.message : String(err ?? '');
      const lowerMsg = errMsg.toLowerCase();

      if (errStatus === 404 || errMsg.includes('NOT_FOUND')) {
        blockedModels.add(attempt.model);
        continue;
      }

      const isQuotaOrRate =
        errStatus === 429 ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('per day') ||
        errMsg.includes('FreeTier');
      if (isQuotaOrRate) {
        blockedModels.add(attempt.model);
        continue;
      }

      const isConfigReject =
        errStatus === 400 &&
        attempt.model === PRIMARY_FREE_MODEL &&
        (lowerMsg.includes('thinking') || lowerMsg.includes('invalid_argument'));
      if (isConfigReject) {
        blockedModels.add(attempt.model);
        continue;
      }

      if (!isTransientGeminiError(err)) {
        throw new Error(formatGeminiUserError(err));
      }
    }
  }

  throw new Error(formatGeminiUserError(lastError));
}

export async function runExecutiveAgent(
  ctx: ConnectorContext,
  input: AgentChatInput
): Promise<AgentChatOutput> {
  const systemInstruction = buildSystemInstruction(
    input.timeZone,
    input.userEmail,
    input.githubLogin,
    input.language || 'fr'
  );

  const preferredTier = input.preferredTier || 'auto';
  const openSourceCfg = getOpenSourceAiConfig();
  const shouldTryOpenSource =
    Boolean(openSourceCfg) &&
    (preferredTier === 'open_source' ||
      (preferredTier === 'auto' && !isComplexCodeRequest(input.messages)));

  if (shouldTryOpenSource && openSourceCfg) {
    try {
      return await runOpenSourceAgentLoop(ctx, input, systemInstruction, openSourceCfg);
    } catch (openSourceErr) {
      console.warn('Open-source AI router fallback to Gemini:', openSourceErr);
      // Fall back seamlessly to Gemini when GEMINI_API_KEY is available
      if (!process.env.GEMINI_API_KEY) {
        throw openSourceErr;
      }
    }
  }

  const ai = getGeminiClient();
  const contents: Content[] = buildSanitizedContents(input.messages);

  const traces: ToolExecutionTrace[] = [];
  const pendingActions: PendingAction[] = [];
  const authErrors: Array<{ service: string; message: string }> = [];
  const seenAuthServices = new Set<string>();

  const MAX_TURNS = 8;
  let finalReply = '';
  let lastModelUsed = PRIMARY_FREE_MODEL;
  let turnCount = 0;

  // Use Gemini 4 Hydrogen (best fee-free reasoning & coding brain) as primary for 'auto' and 'pro',
  // with instant fallback to Gemini 3.5 Flash Lite on any 503/429/network blip.
  const preferLite = preferredTier === 'open_source';
  const complexPrompt = isComplexCodeRequest(input.messages);
  const thinkingLevel =
    preferredTier === 'pro' || complexPrompt ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    turnCount = turn + 1;
    const { response, modelUsed } = await generateWithRetry(
      ai,
      contents,
      systemInstruction,
      {
        preferLite,
        thinkingLevel,
        includeTools: true,
      }
    );
    lastModelUsed = modelUsed;

    const candidateContent = response.candidates?.[0]?.content;
    const functionCalls = response.functionCalls ?? [];

    if (!functionCalls.length) {
      finalReply = extractCandidateText(response);
      break;
    }

    if (candidateContent) {
      contents.push(candidateContent);
    }

    const responseParts: Array<{
      functionResponse: {
        id?: string;
        name: string;
        response: Record<string, unknown>;
      };
    }> = [];

    for (const call of functionCalls) {
      const toolName = call.name ?? '';
      const args = (call.args ?? {}) as Record<string, unknown>;
      const meta = getToolMeta(toolName);
      const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const pending = buildPendingAction(
        `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        toolName,
        args
      );
      if (pending) {
        pendingActions.push(pending);
        traces.push({
          id: traceId,
          service: meta.service,
          toolName,
          label: meta.label,
          status: 'pending_confirmation',
          summary: `En attente de validation explicite : ${pending.actionTitle}`,
        });
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: {
              status: 'REQUIRES_USER_CONFIRMATION',
              actionTitle: pending.actionTitle,
              details: pending.details,
              instruction:
                "Cette action irréversible ou externe n'a PAS été exécutée. Présente le récapitulatif exact à l'utilisateur et invite-le à utiliser les boutons de confirmation ci-dessous.",
            },
          },
        });
        continue;
      }

      try {
        const outcome = await runReadOrSafeTool(ctx, toolName, args);
        traces.push({
          id: traceId,
          service: meta.service,
          toolName,
          label: meta.label,
          status: 'success',
          summary: outcome.summary,
          directUrl: outcome.directUrl,
          itemTitle: outcome.itemTitle,
        });
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: { result: outcome.result },
          },
        });
      } catch (err) {
        if (err instanceof ConnectorAuthError) {
          if (!seenAuthServices.has(err.service)) {
            seenAuthServices.add(err.service);
            authErrors.push({ service: err.service, message: err.message });
          }
          traces.push({
            id: traceId,
            service: meta.service,
            toolName,
            label: meta.label,
            status: 'error',
            summary: err.message,
            authErrorService: err.service,
          });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: toolName,
              response: {
                error: err.message,
                authRequiredService: err.service,
              },
            },
          });
        } else {
          const msg = err instanceof Error ? err.message : 'Erreur lors de l’exécution de l’outil.';
          traces.push({
            id: traceId,
            service: meta.service,
            toolName,
            label: meta.label,
            status: 'error',
            summary: msg,
          });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: toolName,
              response: { error: msg },
            },
          });
        }
      }
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  // If the loop reached MAX_TURNS right after tool calls without producing a final text answer,
  // perform one tool-free synthesis call so the user always gets a coherent summary.
  if (!finalReply && traces.length > 0 && pendingActions.length === 0) {
    try {
      const synth = await generateWithRetry(ai, contents, systemInstruction, {
        preferLite,
        thinkingLevel: ThinkingLevel.LOW,
        includeTools: false,
      });
      lastModelUsed = synth.modelUsed;
      finalReply = extractCandidateText(synth.response);
    } catch {
      // Non-fatal: fall through to clean summary message below
    }
  }

  if (!finalReply) {
    finalReply =
      pendingActions.length > 0
        ? "J'ai préparé les actions demandées. Veuillez vérifier le récapitulatif ci-dessous et confirmer explicitement avant l'exécution."
        : 'Opération terminée.';
  }

  finalReply = stripCodeBlocksForChat(finalReply);

  const latestPrompt = input.messages[input.messages.length - 1]?.content || '';
  const cost = calculateActualMissionCredits({
    prompt: latestPrompt,
    preferredTier,
    providerType: 'gemini',
    modelUsed: lastModelUsed,
    traces,
    pendingActions,
    turnCount,
  });

  return {
    reply: finalReply,
    traces,
    pendingActions,
    authErrors,
    routing: {
      modelUsed: lastModelUsed,
      providerType: 'gemini',
      tier: cost.tier,
      creditsCharged: cost.creditsCharged,
      complexity: cost.level,
      toolsCount: cost.toolsCount,
      servicesCount: cost.servicesCount,
      turnCount: cost.turnCount,
    },
  };
}
