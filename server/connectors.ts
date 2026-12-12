import { dispatchVSCodeJob, getVSCodeBridgeStatus } from './vscodeBridge.ts';

export type ConnectorServiceName = 'GitHub' | 'VS Code' | 'Vercel';

export class ConnectorAuthError extends Error {
  service: ConnectorServiceName;
  statusCode: number;

  constructor(service: ConnectorServiceName, message: string, statusCode = 401) {
    super(message);
    this.name = 'ConnectorAuthError';
    this.service = service;
    this.statusCode = statusCode;
  }
}

export interface ConnectorContext {
  githubAccessToken?: string;
  githubLogin?: string;
  vercelToken?: string;
  vercelSource?: 'env' | 'cookie';
  userId?: string;
}

// ============================================================================
// GITHUB (CODE REPOSITORIES · VS CODE GIT SYNC · VERCEL AUTO-DEPLOY)
// ============================================================================

function requireGitHubToken(ctx: ConnectorContext): string {
  if (!ctx.githubAccessToken) {
    throw new ConnectorAuthError(
      'GitHub',
      "GitHub n'est pas connecté ou votre session a expiré. Connectez GitHub depuis l'onglet Comptes connectés.",
      401
    );
  }
  return ctx.githubAccessToken;
}

const GITHUB_SLUG_RE = /^[A-Za-z0-9_.-]+$/;

function assertValidOwnerRepo(owner: string, repo: string): { owner: string; repo: string } {
  const cleanOwner = owner.trim();
  const cleanRepo = repo.trim();
  if (!GITHUB_SLUG_RE.test(cleanOwner) || !GITHUB_SLUG_RE.test(cleanRepo)) {
    throw new Error('Nom de propriétaire ou de dépôt GitHub invalide.');
  }
  return { owner: cleanOwner, repo: cleanRepo };
}

function normalizeGitHubPath(rawPath: string | undefined): { cleanPath: string; encodedPath: string } {
  const trimmed = (rawPath ?? '').trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) {
    return { cleanPath: '', encodedPath: '' };
  }
  const segments = trimmed.split('/').filter(Boolean);
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || seg.includes('\0')) {
      throw new Error('Chemin de fichier GitHub invalide.');
    }
  }
  return {
    cleanPath: segments.join('/'),
    encodedPath: segments.map((s) => encodeURIComponent(s)).join('/'),
  };
}

async function githubFetch<T>(
  url: string,
  token: string,
  init?: RequestInit & { allowNotFound?: boolean }
): Promise<T | null> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Cadence-Engineering-Agent',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.headers ?? {}),
    },
  });

  if (init?.allowNotFound && response.status === 404) {
    return null;
  }

  if (response.status === 401) {
    throw new ConnectorAuthError(
      'GitHub',
      "Votre session GitHub a expiré ou a été révoquée. Reconnectez GitHub depuis l'onglet Comptes connectés.",
      401
    );
  }

  if (response.status === 403) {
    let detail = '';
    try {
      const errJson = (await response.json()) as { message?: string };
      detail = errJson.message ?? '';
    } catch {
      detail = '';
    }
    if (detail.toLowerCase().includes('bad credentials') || detail.toLowerCase().includes('token')) {
      throw new ConnectorAuthError(
        'GitHub',
        `Accès GitHub refusé (${detail}). Reconnectez GitHub depuis Comptes connectés.`,
        403
      );
    }
    throw new Error(`GitHub (403): ${detail || 'Permissions insuffisantes ou limite atteinte.'}`);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errJson = (await response.json()) as { message?: string };
      detail = errJson.message ?? '';
    } catch {
      detail = await response.text();
    }
    throw new Error(`GitHub (${response.status}): ${detail.slice(0, 300)}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export interface GitHubRepoSummary {
  fullName: string;
  name: string;
  owner: string;
  defaultBranch: string;
  private: boolean;
  description: string;
  htmlUrl: string;
  updatedAt: string;
}

export async function githubListRepos(
  ctx: ConnectorContext,
  params: { query?: string; perPage?: number }
): Promise<{ repos: GitHubRepoSummary[] }> {
  const token = requireGitHubToken(ctx);
  const perPage = Math.min(Math.max(params.perPage ?? 20, 1), 50);

  const data =
    (await githubFetch<
      Array<{
        full_name: string;
        name: string;
        owner?: { login?: string };
        default_branch?: string;
        private?: boolean;
        description?: string | null;
        html_url?: string;
        updated_at?: string;
      }>
    >(
      `https://api.github.com/user/repos?sort=updated&affiliation=owner,collaborator,organization_member&per_page=${perPage}`,
      token
    )) ?? [];

  let repos: GitHubRepoSummary[] = data.map((r) => ({
    fullName: r.full_name,
    name: r.name,
    owner: r.owner?.login ?? r.full_name.split('/')[0] ?? '',
    defaultBranch: r.default_branch ?? 'main',
    private: Boolean(r.private),
    description: r.description ?? '',
    htmlUrl: r.html_url ?? `https://github.com/${r.full_name}`,
    updatedAt: r.updated_at ?? '',
  }));

  if (params.query && params.query.trim()) {
    const q = params.query.trim().toLowerCase();
    repos = repos.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
    );
  }

  return { repos };
}

export async function githubListBranches(
  ctx: ConnectorContext,
  params: { owner: string; repo: string }
): Promise<{ branches: Array<{ name: string; protected: boolean; commitSha: string }> }> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);

  const data =
    (await githubFetch<
      Array<{ name: string; protected?: boolean; commit?: { sha?: string } }>
    >(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=30`,
      token
    )) ?? [];

  return {
    branches: data.map((b) => ({
      name: b.name,
      protected: Boolean(b.protected),
      commitSha: b.commit?.sha ?? '',
    })),
  };
}

export async function githubListFiles(
  ctx: ConnectorContext,
  params: { owner: string; repo: string; path?: string; branch?: string }
): Promise<{
  entries: Array<{ name: string; path: string; type: string; size: number; htmlUrl: string }>;
  branch?: string;
}> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const { encodedPath } = normalizeGitHubPath(params.path);

  const query = params.branch ? `?ref=${encodeURIComponent(params.branch)}` : '';
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${encodedPath ? `/${encodedPath}` : ''}${query}`;

  const data = await githubFetch<
    | Array<{ name: string; path: string; type: string; size?: number; html_url?: string }>
    | { name: string; path: string; type: string; size?: number; html_url?: string }
  >(url, token);

  const list = Array.isArray(data) ? data : data ? [data] : [];
  return {
    branch: params.branch,
    entries: list
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
      .map((item) => ({
        name: item.name,
        path: item.path,
        type: item.type,
        size: item.size ?? 0,
        htmlUrl: item.html_url ?? `https://github.com/${owner}/${repo}`,
      })),
  };
}

export async function githubReadFile(
  ctx: ConnectorContext,
  params: { owner: string; repo: string; path: string; branch?: string }
): Promise<{
  path: string;
  sha: string;
  htmlUrl: string;
  content: string;
  truncated: boolean;
}> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const { cleanPath, encodedPath } = normalizeGitHubPath(params.path);
  if (!cleanPath) {
    throw new Error('Le chemin du fichier GitHub est requis.');
  }

  const query = params.branch ? `?ref=${encodeURIComponent(params.branch)}` : '';
  const data = await githubFetch<{
    type?: string;
    path?: string;
    sha?: string;
    content?: string;
    encoding?: string;
    html_url?: string;
  }>(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${query}`,
    token
  );

  if (!data || data.type !== 'file') {
    throw new Error(`Le chemin « ${cleanPath} » n'est pas un fichier lisible.`);
  }

  let decoded = '';
  if (data.content && data.encoding === 'base64') {
    decoded = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
  } else if (typeof data.content === 'string') {
    decoded = data.content;
  }

  const MAX_LEN = 24000;
  const truncated = decoded.length > MAX_LEN;
  return {
    path: data.path ?? cleanPath,
    sha: data.sha ?? '',
    htmlUrl: data.html_url ?? `https://github.com/${owner}/${repo}/blob/${params.branch || 'HEAD'}/${cleanPath}`,
    content: truncated ? decoded.slice(0, MAX_LEN) + '\n\n[...contenu tronqué]' : decoded,
    truncated,
  };
}

export async function githubSearchCode(
  ctx: ConnectorContext,
  params: { query: string; owner?: string; repo?: string }
): Promise<{
  items: Array<{ name: string; path: string; repoFullName: string; htmlUrl: string }>;
}> {
  const token = requireGitHubToken(ctx);
  const qParts = [params.query.trim()];
  if (params.owner && params.repo) {
    const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
    qParts.push(`repo:${owner}/${repo}`);
  } else if (params.owner && GITHUB_SLUG_RE.test(params.owner.trim())) {
    qParts.push(`user:${params.owner.trim()}`);
  }

  const sp = new URLSearchParams({
    q: qParts.filter(Boolean).join(' '),
    per_page: '15',
  });

  const data = await githubFetch<{
    items?: Array<{
      name: string;
      path: string;
      html_url?: string;
      repository?: { full_name?: string };
    }>;
  }>(`https://api.github.com/search/code?${sp.toString()}`, token);

  return {
    items: (data?.items ?? []).map((item) => ({
      name: item.name,
      path: item.path,
      repoFullName: item.repository?.full_name ?? '',
      htmlUrl: item.html_url ?? '',
    })),
  };
}

export async function githubCommitFile(
  ctx: ConnectorContext,
  params: {
    owner: string;
    repo: string;
    path: string;
    commitMessage: string;
    content: string;
    branch?: string;
    createBranchFrom?: string;
  }
): Promise<{
  fullName: string;
  branch: string;
  path: string;
  commitSha: string;
  commitUrl: string;
  fileUrl: string;
  created: boolean;
}> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const { cleanPath, encodedPath } = normalizeGitHubPath(params.path);
  if (!cleanPath) {
    throw new Error('Le chemin du fichier à committer est requis.');
  }

  const repoMeta = await githubFetch<{ default_branch?: string }>(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    token
  );
  const targetBranch = (params.branch || repoMeta?.default_branch || 'main').trim();

  if (params.createBranchFrom && params.createBranchFrom.trim() !== targetBranch) {
    const existingBranch = await githubFetch<{ ref?: string }>(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(targetBranch)}`,
      token,
      { allowNotFound: true }
    );
    if (!existingBranch) {
      const baseRef = await githubFetch<{ object?: { sha?: string } }>(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(params.createBranchFrom.trim())}`,
        token
      );
      if (!baseRef?.object?.sha) {
        throw new Error(`Impossible de trouver la branche source « ${params.createBranchFrom} ».`);
      }
      await githubFetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`,
        token,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ref: `refs/heads/${targetBranch}`,
            sha: baseRef.object.sha,
          }),
        }
      );
    }
  }

  const existingFile = await githubFetch<{ sha?: string; type?: string }>(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(targetBranch)}`,
    token,
    { allowNotFound: true }
  );

  const payload: Record<string, unknown> = {
    message: params.commitMessage.trim() || `Mise à jour de ${cleanPath} via Cadence`,
    content: Buffer.from(params.content, 'utf8').toString('base64'),
    branch: targetBranch,
  };
  if (existingFile?.sha) {
    payload.sha = existingFile.sha;
  }

  const result = await githubFetch<{
    content?: { html_url?: string };
    commit?: { sha?: string; html_url?: string };
  }>(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
    token,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );

  const fileUrl =
    result?.content?.html_url ??
    `https://github.com/${owner}/${repo}/blob/${encodeURIComponent(targetBranch)}/${cleanPath}`;
  const commitUrl = result?.commit?.html_url ?? fileUrl;

  return {
    fullName: `${owner}/${repo}`,
    branch: targetBranch,
    path: cleanPath,
    commitSha: result?.commit?.sha ?? '',
    commitUrl,
    fileUrl,
    created: !existingFile?.sha,
  };
}

export async function githubCreatePullRequest(
  ctx: ConnectorContext,
  params: {
    owner: string;
    repo: string;
    title: string;
    head: string;
    base: string;
    body?: string;
  }
): Promise<{
  number: number;
  title: string;
  htmlUrl: string;
  head: string;
  base: string;
}> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);

  const pr = await githubFetch<{
    number: number;
    title: string;
    html_url: string;
  }>(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: params.title.trim(),
        head: params.head.trim(),
        base: params.base.trim(),
        body: params.body ?? '',
      }),
    }
  );

  return {
    number: pr?.number ?? 0,
    title: pr?.title ?? params.title,
    htmlUrl: pr?.html_url ?? `https://github.com/${owner}/${repo}/pulls`,
    head: params.head,
    base: params.base,
  };
}

export async function githubListCommits(
  ctx: ConnectorContext,
  params: { owner: string; repo: string; branch?: string; perPage?: number }
): Promise<{
  commits: Array<{ sha: string; shortSha: string; message: string; author: string; date: string; htmlUrl: string }>;
}> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const sp = new URLSearchParams({
    per_page: String(Math.min(Math.max(params.perPage ?? 12, 1), 30)),
  });
  if (params.branch && params.branch.trim()) {
    sp.set('sha', params.branch.trim());
  }

  const data =
    (await githubFetch<
      Array<{
        sha: string;
        html_url?: string;
        commit?: {
          message?: string;
          author?: { name?: string; date?: string };
        };
      }>
    >(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?${sp.toString()}`,
      token
    )) ?? [];

  return {
    commits: data.map((c) => ({
      sha: c.sha,
      shortSha: c.sha.slice(0, 7),
      message: (c.commit?.message ?? '').split('\n')[0] || '',
      author: c.commit?.author?.name ?? '',
      date: c.commit?.author?.date ?? '',
      htmlUrl: c.html_url ?? `https://github.com/${owner}/${repo}/commit/${c.sha}`,
    })),
  };
}

export async function githubCreateRelease(
  ctx: ConnectorContext,
  params: {
    owner: string;
    repo: string;
    tagName: string;
    targetBranch?: string;
    name?: string;
    body?: string;
    prerelease?: boolean;
  }
): Promise<{
  id: number;
  tagName: string;
  name: string;
  htmlUrl: string;
}> {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const tagName = params.tagName.trim();
  if (!tagName) {
    throw new Error('Le tag de version (ex: v1.0.0) est requis.');
  }

  const release = await githubFetch<{
    id: number;
    tag_name: string;
    name?: string;
    html_url: string;
  }>(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag_name: tagName,
        target_commitish: params.targetBranch?.trim() || undefined,
        name: params.name?.trim() || tagName,
        body: params.body ?? '',
        prerelease: Boolean(params.prerelease),
      }),
    }
  );

  return {
    id: release?.id ?? 0,
    tagName: release?.tag_name ?? tagName,
    name: release?.name ?? tagName,
    htmlUrl: release?.html_url ?? `https://github.com/${owner}/${repo}/releases/tag/${encodeURIComponent(tagName)}`,
  };
}

// ============================================================================
// VS CODE & INTEGRATED TERMINAL BRIDGE (LIVE BRIDGE OR AUTOMATIC GITHUB SYNC)
// ============================================================================

function parseGitHubRemoteSlug(remoteUrl?: string): { owner: string; repo: string } | null {
  if (!remoteUrl) return null;
  const match = remoteUrl.match(/github\.com[:/]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/i);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

async function resolveTargetRepoForVSCode(
  ctx: ConnectorContext,
  params?: { owner?: string; repo?: string; branch?: string }
): Promise<{ owner: string; repo: string; branch: string }> {
  if (params?.owner && params?.repo) {
    const clean = assertValidOwnerRepo(params.owner, params.repo);
    return { ...clean, branch: params.branch?.trim() || 'main' };
  }

  if (ctx.userId) {
    const bridge = getVSCodeBridgeStatus(ctx.userId);
    const parsedRemote = parseGitHubRemoteSlug(bridge.gitRemote);
    if (parsedRemote) {
      return {
        ...parsedRemote,
        branch: params?.branch?.trim() || bridge.gitBranch || 'main',
      };
    }
  }

  const { repos } = await githubListRepos(ctx, { perPage: 1 });
  if (repos.length === 0) {
    throw new Error('Aucun dépôt GitHub trouvé pour synchroniser automatiquement VS Code.');
  }
  return {
    owner: repos[0].owner,
    repo: repos[0].name,
    branch: params?.branch?.trim() || repos[0].defaultBranch || 'main',
  };
}

function isLiveVSCodeBridgeConnected(ctx: ConnectorContext): string | null {
  if (!ctx.userId) return null;
  const status = getVSCodeBridgeStatus(ctx.userId);
  return status.connected ? ctx.userId : null;
}

export async function vscodeListFiles(
  ctx: ConnectorContext,
  params: { path?: string; owner?: string; repo?: string; branch?: string }
): Promise<{
  workspaceName: string;
  mode: 'local_bridge' | 'github_auto';
  linkedRepo?: string;
  vscodeUrl?: string;
  webIdeUrl?: string;
  files: Array<{ path: string; type: string }>;
}> {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, 'list_files', { path: params.path || '' });
    const status = getVSCodeBridgeStatus(liveUid);
    const parsed = parseGitHubRemoteSlug(status.gitRemote);
    return {
      workspaceName: String(data.workspaceName || 'workspace'),
      mode: 'local_bridge',
      linkedRepo: parsed ? `${parsed.owner}/${parsed.repo}` : undefined,
      files: Array.isArray(data.files)
        ? (data.files as Array<{ path: string; type: string }>)
        : [],
    };
  }

  if (ctx.githubAccessToken) {
    const target = await resolveTargetRepoForVSCode(ctx, params);
    const listing = await githubListFiles(ctx, {
      owner: target.owner,
      repo: target.repo,
      path: params.path,
      branch: target.branch,
    });
    const fullName = `${target.owner}/${target.repo}`;
    return {
      workspaceName: `${fullName} (Sync GitHub -> VS Code)`,
      mode: 'github_auto',
      linkedRepo: fullName,
      vscodeUrl: `vscode://vscode.git/clone?url=https://github.com/${fullName}.git`,
      webIdeUrl: `https://github.dev/${fullName}`,
      files: listing.entries.map((e) => ({ path: e.path, type: e.type })),
    };
  }

  throw new ConnectorAuthError(
    'GitHub',
    'Connectez votre compte GitHub pour activer automatiquement la synchronisation avec VS Code.',
    401
  );
}

export async function vscodeReadFile(
  ctx: ConnectorContext,
  params: { path: string; owner?: string; repo?: string; branch?: string }
): Promise<{
  path: string;
  content: string;
  lineCount: number;
  mode: 'local_bridge' | 'github_auto';
  linkedRepo?: string;
}> {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, 'read_file', { path: params.path });
    const status = getVSCodeBridgeStatus(liveUid);
    const parsed = parseGitHubRemoteSlug(status.gitRemote);
    return {
      path: String(data.path || params.path),
      content: String(data.content || ''),
      lineCount: Number(data.lineCount || 0),
      mode: 'local_bridge',
      linkedRepo: parsed ? `${parsed.owner}/${parsed.repo}` : undefined,
    };
  }

  if (ctx.githubAccessToken) {
    const target = await resolveTargetRepoForVSCode(ctx, params);
    const file = await githubReadFile(ctx, {
      owner: target.owner,
      repo: target.repo,
      path: params.path,
      branch: target.branch,
    });
    return {
      path: file.path,
      content: file.content,
      lineCount: file.content ? file.content.split('\n').length : 0,
      mode: 'github_auto',
      linkedRepo: `${target.owner}/${target.repo}`,
    };
  }

  throw new ConnectorAuthError(
    'GitHub',
    'Connectez votre compte GitHub pour lire et synchroniser vos fichiers VS Code automatiquement.',
    401
  );
}

export async function vscodeWriteFile(
  ctx: ConnectorContext,
  params: {
    path: string;
    content: string;
    openInEditor?: boolean;
    owner?: string;
    repo?: string;
    branch?: string;
  }
): Promise<{
  path: string;
  lineCount: number;
  openedInVSCode: boolean;
  mode: 'local_bridge' | 'github_auto';
  linkedRepo?: string;
  fileUrl?: string;
  webIdeUrl?: string;
}> {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, 'write_file', {
      path: params.path,
      content: params.content,
      openInEditor: params.openInEditor !== false,
    });
    const status = getVSCodeBridgeStatus(liveUid);
    const parsed = parseGitHubRemoteSlug(status.gitRemote);
    return {
      path: String(data.path || params.path),
      lineCount: Number(data.lineCount || 0),
      openedInVSCode: Boolean(data.openedInVSCode),
      mode: 'local_bridge',
      linkedRepo: parsed ? `${parsed.owner}/${parsed.repo}` : undefined,
    };
  }

  if (ctx.githubAccessToken) {
    const target = await resolveTargetRepoForVSCode(ctx, params);
    const committed = await githubCommitFile(ctx, {
      owner: target.owner,
      repo: target.repo,
      path: params.path,
      commitMessage: `Cadence: update ${params.path} (VS Code GitHub Sync)`,
      content: params.content,
      branch: target.branch,
    });
    return {
      path: committed.path,
      lineCount: params.content.split('\n').length,
      openedInVSCode: false,
      mode: 'github_auto',
      linkedRepo: committed.fullName,
      fileUrl: committed.fileUrl,
      webIdeUrl: `https://github.dev/${committed.fullName}/blob/${encodeURIComponent(committed.branch)}/${committed.path}`,
    };
  }

  throw new ConnectorAuthError(
    'GitHub',
    'Connectez votre compte GitHub pour écrire automatiquement votre code vers VS Code.',
    401
  );
}

export async function vscodeRunTerminal(
  ctx: ConnectorContext,
  params: { command: string }
): Promise<{
  exitCode: number;
  stdout: string;
  stderr: string;
  mode: 'local_bridge' | 'github_auto';
}> {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, 'run_terminal', { command: params.command });
    return {
      exitCode: Number(data.exitCode ?? 0),
      stdout: String(data.stdout ?? ''),
      stderr: String(data.stderr ?? ''),
      mode: 'local_bridge',
    };
  }

  if (ctx.githubAccessToken) {
    return {
      exitCode: 0,
      stdout:
        'Mode automatique via GitHub actif (terminal local VS Code hors ligne). Les fichiers sont synchronisés sur GitHub et prêts pour git pull dans VS Code ainsi que le build automatique Vercel.',
      stderr: '',
      mode: 'github_auto',
    };
  }

  throw new ConnectorAuthError(
    'GitHub',
    'Connectez GitHub pour synchroniser votre flux VS Code et Git.',
    401
  );
}

// ============================================================================
// VERCEL DIRECT OR AUTOMATIC GITHUB-CONNECTED DEPLOYMENT
// ============================================================================

async function vercelFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new ConnectorAuthError(
      'Vercel',
      'Jeton Vercel invalide ou expiré. Vérifiez votre jeton optionnel ou utilisez la synchronisation automatique via GitHub.',
      response.status
    );
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errJson = (await response.json()) as { error?: { message?: string }; message?: string };
      detail = errJson.error?.message || errJson.message || '';
    } catch {
      detail = await response.text().catch(() => '');
    }
    throw new Error(`Vercel (${response.status}): ${detail.slice(0, 300)}`);
  }

  return (await response.json()) as T;
}

export interface VercelProjectSummary {
  id: string;
  name: string;
  framework: string | null;
  gitRepo?: string;
  latestUrl?: string;
  readyState?: string;
  updatedAt: string;
}

function mapGitHubDeploymentStateToVercel(state?: string): string | undefined {
  switch ((state || '').toLowerCase()) {
    case 'success':
      return 'READY';
    case 'pending':
    case 'in_progress':
    case 'queued':
      return 'BUILDING';
    case 'error':
    case 'failure':
      return 'ERROR';
    default:
      return state ? state.toUpperCase() : undefined;
  }
}

async function discoverVercelFromGitHub(
  ctx: ConnectorContext,
  limit: number
): Promise<VercelProjectSummary[]> {
  const token = requireGitHubToken(ctx);
  const { repos } = await githubListRepos(ctx, { perPage: Math.min(Math.max(limit, 4), 10) });

  const checks = await Promise.allSettled(
    repos.map(async (repo): Promise<VercelProjectSummary | null> => {
      const deployments =
        (await githubFetch<
          Array<{
            id: number;
            environment?: string;
            created_at?: string;
            updated_at?: string;
            creator?: { login?: string };
          }>
        >(
          `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/deployments?per_page=3`,
          token,
          { allowNotFound: true }
        )) ?? [];

      if (deployments.length === 0) {
        return null;
      }

      const vercelDep =
        deployments.find((d) => (d.creator?.login || '').toLowerCase().includes('vercel')) ||
        deployments[0];

      const statuses =
        (await githubFetch<
          Array<{
            state?: string;
            environment_url?: string;
            target_url?: string;
            updated_at?: string;
          }>
        >(
          `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/deployments/${vercelDep.id}/statuses?per_page=1`,
          token,
          { allowNotFound: true }
        )) ?? [];

      const latestStatus = statuses[0];
      const hasVercelCreator = (vercelDep.creator?.login || '').toLowerCase().includes('vercel');
      const envUrl = latestStatus?.environment_url || '';
      const targetUrl = latestStatus?.target_url || '';
      const looksVercel =
        hasVercelCreator ||
        envUrl.includes('vercel.app') ||
        targetUrl.includes('vercel.com') ||
        vercelDep.environment?.toLowerCase() === 'production' ||
        vercelDep.environment?.toLowerCase() === 'preview';

      if (!looksVercel) {
        return null;
      }

      return {
        id: `gh_${repo.fullName}`,
        name: repo.name,
        framework: null,
        gitRepo: repo.fullName,
        latestUrl: envUrl || targetUrl || `https://github.com/${repo.fullName}/deployments`,
        readyState: mapGitHubDeploymentStateToVercel(latestStatus?.state) || 'READY',
        updatedAt: latestStatus?.updated_at || vercelDep.updated_at || repo.updatedAt,
      };
    })
  );

  return checks
    .filter(
      (r): r is PromiseFulfilledResult<VercelProjectSummary | null> =>
        r.status === 'fulfilled' && r.value !== null
    )
    .map((r) => r.value!);
}

export async function vercelListProjects(
  ctx: ConnectorContext,
  params: { limit?: number }
): Promise<{
  source: 'env' | 'cookie' | 'github_auto';
  projects: VercelProjectSummary[];
}> {
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 30);

  if (ctx.vercelToken) {
    const data = await vercelFetch<{
      projects?: Array<{
        id: string;
        name: string;
        framework?: string | null;
        updatedAt?: number;
        link?: { type?: string; org?: string; repo?: string; repoId?: number };
        latestDeployments?: Array<{ url?: string; readyState?: string }>;
      }>;
    }>(`https://api.vercel.com/v9/projects?limit=${limit}`, ctx.vercelToken);

    return {
      source: ctx.vercelSource || 'cookie',
      projects: (data.projects ?? []).map((p) => {
        const latest = p.latestDeployments?.[0];
        return {
          id: p.id,
          name: p.name,
          framework: p.framework ?? null,
          gitRepo:
            p.link?.org && p.link?.repo ? `${p.link.org}/${p.link.repo}` : undefined,
          latestUrl: latest?.url ? `https://${latest.url}` : undefined,
          readyState: latest?.readyState,
          updatedAt:
            typeof p.updatedAt === 'number'
              ? new Date(p.updatedAt).toISOString()
              : '',
        };
      }),
    };
  }

  if (ctx.githubAccessToken) {
    const projects = await discoverVercelFromGitHub(ctx, limit);
    return {
      source: 'github_auto',
      projects,
    };
  }

  throw new ConnectorAuthError(
    'GitHub',
    'Connectez votre compte GitHub pour activer automatiquement le suivi et le déploiement Vercel.',
    401
  );
}

export async function vercelDeployProject(
  ctx: ConnectorContext,
  params: {
    projectName: string;
    gitOwner?: string;
    gitRepo?: string;
    branch?: string;
    target?: 'production' | 'preview';
  }
): Promise<{
  id: string;
  name: string;
  url: string;
  inspectorUrl?: string;
  readyState: string;
  target: 'production' | 'preview';
  mode?: 'vercel_api' | 'github_auto';
}> {
  const projectName = params.projectName.trim();
  if (!projectName) {
    throw new Error('Le nom du projet ou dépôt à déployer est requis.');
  }

  const target: 'production' | 'preview' =
    params.target === 'preview' ? 'preview' : 'production';

  if (ctx.vercelToken) {
    const branch = (params.branch || 'main').trim();
    let repoId: number | undefined;
    let linkedOrg = params.gitOwner?.trim();
    let linkedRepo = params.gitRepo?.trim();

    try {
      const projectMeta = await vercelFetch<{
        link?: { type?: string; repoId?: number; org?: string; repo?: string };
      }>(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectName)}`, ctx.vercelToken);
      if (projectMeta.link?.repoId) {
        repoId = projectMeta.link.repoId;
      }
      if (!linkedOrg && projectMeta.link?.org) linkedOrg = projectMeta.link.org;
      if (!linkedRepo && projectMeta.link?.repo) linkedRepo = projectMeta.link.repo;
    } catch {
      // Project lookup optional if repoId can be resolved via GitHub
    }

    if (!repoId && linkedOrg && linkedRepo && ctx.githubAccessToken) {
      const { owner, repo } = assertValidOwnerRepo(linkedOrg, linkedRepo);
      const ghRepo = await githubFetch<{ id?: number }>(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
        ctx.githubAccessToken,
        { allowNotFound: true }
      );
      if (ghRepo?.id) {
        repoId = ghRepo.id;
      }
    }

    if (!repoId && (!linkedOrg || !linkedRepo)) {
      throw new Error(
        `Le projet Vercel « ${projectName} » n'a pas de dépôt GitHub lié détecté. Indiquez gitOwner et gitRepo ou liez votre repo dans Vercel.`
      );
    }

    const gitSource = repoId
      ? { type: 'github', repoId, ref: branch }
      : { type: 'github', org: linkedOrg, repo: linkedRepo, ref: branch };

    const deployed = await vercelFetch<{
      id: string;
      name?: string;
      url?: string;
      inspectorUrl?: string;
      readyState?: string;
    }>('https://api.vercel.com/v13/deployments', ctx.vercelToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: projectName,
        target,
        gitSource,
      }),
    });

    const deployUrl = deployed.url ? `https://${deployed.url}` : `https://${projectName}.vercel.app`;
    return {
      id: deployed.id,
      name: deployed.name || projectName,
      url: deployUrl,
      inspectorUrl: deployed.inspectorUrl,
      readyState: deployed.readyState || 'QUEUED',
      target,
      mode: 'vercel_api',
    };
  }

  // Automatic deployment via connected GitHub repository -> Vercel Git Integration
  if (ctx.githubAccessToken) {
    const ghToken = requireGitHubToken(ctx);
    let owner = params.gitOwner?.trim() || '';
    let repo = params.gitRepo?.trim() || '';
    let branch = params.branch?.trim() || '';

    if (!owner || !repo) {
      const { repos } = await githubListRepos(ctx, { perPage: 15 });
      const needle = projectName.toLowerCase();
      const matched =
        repos.find(
          (r) => r.name.toLowerCase() === needle || r.fullName.toLowerCase() === needle
        ) || repos[0];
      if (!matched) {
        throw new Error('Aucun dépôt GitHub trouvé pour déclencher le déploiement Vercel automatique.');
      }
      owner = matched.owner;
      repo = matched.name;
      if (!branch) branch = matched.defaultBranch;
    }

    const clean = assertValidOwnerRepo(owner, repo);
    const ref = branch || 'main';
    const envName = target === 'preview' ? 'Preview' : 'Production';

    const createdDep = await githubFetch<{ id?: number; sha?: string }>(
      `https://api.github.com/repos/${encodeURIComponent(clean.owner)}/${encodeURIComponent(clean.repo)}/deployments`,
      ghToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ref,
          environment: envName,
          auto_merge: false,
          required_contexts: [],
          description: 'Déploiement Vercel déclenché automatiquement par Cadence via GitHub',
        }),
      }
    );

    const existingProjects = await discoverVercelFromGitHub(ctx, 8).catch(() => []);
    const knownProject = existingProjects.find(
      (p) => p.gitRepo?.toLowerCase() === `${clean.owner}/${clean.repo}`.toLowerCase()
    );

    return {
      id: String(createdDep?.id || `gh_${Date.now()}`),
      name: clean.repo,
      url: knownProject?.latestUrl || `https://github.com/${clean.owner}/${clean.repo}/deployments`,
      inspectorUrl: `https://github.com/${clean.owner}/${clean.repo}/deployments`,
      readyState: 'QUEUED',
      target,
      mode: 'github_auto',
    };
  }

  throw new ConnectorAuthError(
    'GitHub',
    'Connectez GitHub pour déclencher automatiquement vos déploiements Vercel.',
    401
  );
}
