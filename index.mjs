// server/app.ts
import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";

// server/vscodeBridge.ts
import crypto from "node:crypto";
var BRIDGE_OFFLINE_THRESHOLD_MS = 35e3;
var globalStore = globalThis;
var buckets = globalStore.__cadenceVSCodeBuckets ??= /* @__PURE__ */ new Map();
function getBridgeKey() {
  const secretSource = process.env["WALLET_SEAL_SECRET"] || process.env["SESSION_SECRET"] || process.env["GITHUB_CLIENT_SECRET"] || process.env["GEMINI_API_KEY"];
  if (secretSource && secretSource.trim().length > 0) {
    return crypto.createHash("sha256").update(`cadence-vscode-bridge:${secretSource}`).digest();
  }
  if (!globalStore.__cadenceVSCodeFallbackKey) {
    globalStore.__cadenceVSCodeFallbackKey = crypto.randomBytes(32);
  }
  return globalStore.__cadenceVSCodeFallbackKey;
}
function createVSCodeBridgeToken(uid, email) {
  const payloadObj = { uid, email, iat: Date.now() };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getBridgeKey()).update(payloadB64, "utf8").digest("base64url");
  return `${payloadB64}.${sig}`;
}
function verifyVSCodeBridgeToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac("sha256", getBridgeKey()).update(payloadB64, "utf8").digest("base64url");
  const actualBuf = Buffer.from(sigB64, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (typeof parsed.uid !== "string" || !parsed.uid) return null;
    return {
      uid: parsed.uid,
      email: typeof parsed.email === "string" ? parsed.email : ""
    };
  } catch {
    return null;
  }
}
function getBucket(uid) {
  let bucket = buckets.get(uid);
  if (!bucket) {
    bucket = {
      queue: [],
      inFlight: /* @__PURE__ */ new Map()
    };
    buckets.set(uid, bucket);
  }
  return bucket;
}
function getVSCodeBridgeStatus(uid) {
  const bucket = buckets.get(uid);
  if (!bucket?.heartbeat) {
    return { connected: false };
  }
  const alive = Date.now() - bucket.heartbeat.lastSeenAt < BRIDGE_OFFLINE_THRESHOLD_MS;
  return {
    connected: alive,
    workspaceName: bucket.heartbeat.workspaceName,
    workspaceDir: bucket.heartbeat.workspaceDir,
    gitBranch: bucket.heartbeat.gitBranch,
    gitRemote: bucket.heartbeat.gitRemote,
    lastSeenAt: new Date(bucket.heartbeat.lastSeenAt).toISOString()
  };
}
function updateBridgeHeartbeat(uid, info) {
  const bucket = getBucket(uid);
  bucket.heartbeat = {
    workspaceName: (info.workspaceName || "workspace").slice(0, 120),
    workspaceDir: (info.workspaceDir || "").slice(0, 300),
    gitBranch: info.gitBranch ? info.gitBranch.slice(0, 120) : void 0,
    gitRemote: info.gitRemote ? info.gitRemote.slice(0, 240) : void 0,
    lastSeenAt: Date.now()
  };
}
function pollBridgeJobs(uid, waitMs = 12e3) {
  const bucket = getBucket(uid);
  if (bucket.queue.length > 0) {
    const jobs = bucket.queue.splice(0, 4);
    for (const j of jobs) {
      bucket.inFlight.set(j.id, j);
    }
    return Promise.resolve(jobs.map((j) => ({ id: j.id, type: j.type, payload: j.payload })));
  }
  if (bucket.pollWaiter) {
    if (bucket.pollTimer) clearTimeout(bucket.pollTimer);
    bucket.pollWaiter([]);
    bucket.pollWaiter = void 0;
    bucket.pollTimer = void 0;
  }
  return new Promise((resolve) => {
    const finish = (jobs) => {
      bucket.pollWaiter = void 0;
      if (bucket.pollTimer) {
        clearTimeout(bucket.pollTimer);
        bucket.pollTimer = void 0;
      }
      resolve(jobs);
    };
    bucket.pollWaiter = finish;
    bucket.pollTimer = setTimeout(() => finish([]), Math.min(Math.max(waitMs, 1e3), 2e4));
  });
}
function resolveBridgeJobResult(uid, jobId, ok, data, errorMessage) {
  const bucket = buckets.get(uid);
  if (!bucket) return false;
  const job = bucket.inFlight.get(jobId);
  if (!job) return false;
  bucket.inFlight.delete(jobId);
  clearTimeout(job.timeoutHandle);
  if (ok) {
    job.resolve(data ?? {});
  } else {
    job.reject(new Error(errorMessage || "\xC9chec de l\u2019ex\xE9cution dans VS Code Bridge."));
  }
  return true;
}
async function dispatchVSCodeJob(uid, type, payload, timeoutMs = 45e3) {
  const status = getVSCodeBridgeStatus(uid);
  if (!status.connected) {
    throw new Error(
      "VS Code Bridge non connect\xE9. Ouvrez le terminal int\xE9gr\xE9 de VS Code et lancez la commande de connexion depuis Comptes connect\xE9s > VS Code & Terminal."
    );
  }
  const bucket = getBucket(uid);
  const jobId = `vsj_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  return new Promise((resolve, reject) => {
    const timeoutHandle = setTimeout(() => {
      bucket.queue = bucket.queue.filter((j) => j.id !== jobId);
      bucket.inFlight.delete(jobId);
      reject(new Error("D\xE9lai d\xE9pass\xE9 : le terminal VS Code n\u2019a pas r\xE9pondu \xE0 temps."));
    }, timeoutMs);
    const job = {
      id: jobId,
      type,
      payload,
      createdAt: Date.now(),
      resolve,
      reject,
      timeoutHandle
    };
    bucket.queue.push(job);
    if (bucket.pollWaiter) {
      const nextJobs = bucket.queue.splice(0, 4);
      for (const j of nextJobs) {
        bucket.inFlight.set(j.id, j);
      }
      const waiter = bucket.pollWaiter;
      if (bucket.pollTimer) {
        clearTimeout(bucket.pollTimer);
        bucket.pollTimer = void 0;
      }
      bucket.pollWaiter = void 0;
      waiter(nextJobs.map((j) => ({ id: j.id, type: j.type, payload: j.payload })));
    }
  });
}
function generateVSCodeBridgeScript(serverOrigin, bridgeToken) {
  const safeOrigin = JSON.stringify(serverOrigin);
  const safeToken = JSON.stringify(bridgeToken);
  return `#!/usr/bin/env node
// Cadence VS Code & Terminal Bridge (v1)
// Ex\xE9cutez ce script dans le terminal int\xE9gr\xE9 de VS Code pour connecter votre \xE9diteur & terminal \xE0 Cadence.

import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';

const SERVER_ORIGIN = ${safeOrigin};
const BRIDGE_TOKEN = ${safeToken};
const WORKSPACE_DIR = process.cwd();
const WORKSPACE_NAME = path.basename(WORKSPACE_DIR);

const BLOCKED_SEGMENTS = new Set(['.git', 'node_modules', '.next', 'dist']);

function resolveSafePath(relPath) {
  const cleaned = String(relPath || '').trim().replace(/^\\/+/, '');
  if (!cleaned) throw new Error('Chemin de fichier vide.');
  const baseName = path.basename(cleaned).toLowerCase();
  if (baseName === '.env' || baseName.startsWith('.env.')) {
    throw new Error('Modification des fichiers .env interdite par s\xE9curit\xE9.');
  }
  const parts = cleaned.split(/[\\\\/]+/).filter(Boolean);
  for (const p of parts) {
    if (p === '.' || p === '..' || BLOCKED_SEGMENTS.has(p)) {
      throw new Error('Chemin non autoris\xE9: ' + cleaned);
    }
  }
  const fullPath = path.resolve(WORKSPACE_DIR, parts.join(path.sep));
  const rel = path.relative(WORKSPACE_DIR, fullPath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Acc\xE8s hors du dossier VS Code interdit.');
  }
  return { fullPath, normalizedRel: parts.join('/') };
}

function execText(cmd, args, cwd = WORKSPACE_DIR) {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd, timeout: 5000 }, (err, stdout) => {
      if (err) resolve('');
      else resolve(String(stdout || '').trim());
    });
  });
}

function openInVSCode(fullPath) {
  const cli = process.platform === 'win32' ? 'code.cmd' : 'code';
  execFile(cli, ['-r', '-g', fullPath], { cwd: WORKSPACE_DIR, shell: process.platform === 'win32' }, () => {});
}

function listWorkspaceFiles(subDir = '', depth = 0, acc = []) {
  if (depth > 3 || acc.length >= 160) return acc;
  const targetDir = subDir ? resolveSafePath(subDir).fullPath : WORKSPACE_DIR;
  let entries = [];
  try {
    entries = fs.readdirSync(targetDir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    if (acc.length >= 160) break;
    if (BLOCKED_SEGMENTS.has(entry.name) || entry.name.startsWith('.env')) continue;
    const rel = subDir ? subDir + '/' + entry.name : entry.name;
    if (entry.isDirectory()) {
      acc.push({ path: rel, type: 'dir' });
      listWorkspaceFiles(rel, depth + 1, acc);
    } else {
      acc.push({ path: rel, type: 'file' });
    }
  }
  return acc;
}

function runTerminalCommand(command) {
  return new Promise((resolve, reject) => {
    const cmd = String(command || '').trim();
    if (!cmd) {
      reject(new Error('Commande vide.'));
      return;
    }
    console.log('\\n\\x1b[36m[Cadence Terminal]\\x1b[0m $ ' + cmd);
    const child = spawn(cmd, {
      cwd: WORKSPACE_DIR,
      shell: true,
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    const MAX_OUT = 14000;

    child.stdout?.on('data', (chunk) => {
      const text = chunk.toString();
      process.stdout.write(text);
      if (stdout.length < MAX_OUT) stdout += text;
    });

    child.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      process.stderr.write(text);
      if (stderr.length < MAX_OUT) stderr += text;
    });

    const killer = setTimeout(() => {
      try { child.kill(); } catch {}
    }, 38000);

    child.on('close', (code) => {
      clearTimeout(killer);
      resolve({
        exitCode: typeof code === 'number' ? code : 0,
        stdout: stdout.slice(-MAX_OUT),
        stderr: stderr.slice(-MAX_OUT),
      });
    });

    child.on('error', (err) => {
      clearTimeout(killer);
      reject(err);
    });
  });
}

async function handleJob(job) {
  const { type, payload } = job;
  if (type === 'list_files') {
    const files = listWorkspaceFiles(payload?.path ? String(payload.path) : '');
    return { workspaceName: WORKSPACE_NAME, files };
  }

  if (type === 'read_file') {
    const { fullPath, normalizedRel } = resolveSafePath(payload?.path);
    const content = fs.readFileSync(fullPath, 'utf8');
    const maxLen = 24000;
    return {
      path: normalizedRel,
      content: content.length > maxLen ? content.slice(0, maxLen) + '\\n[...tronqu\xE9]' : content,
      lineCount: content.split('\\n').length,
    };
  }

  if (type === 'write_file') {
    const { fullPath, normalizedRel } = resolveSafePath(payload?.path);
    const content = String(payload?.content ?? '');
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    if (payload?.openInEditor !== false) {
      openInVSCode(fullPath);
    }
    const lineCount = content.split('\\n').length;
    console.log('\\n\\x1b[32m[Cadence VS Code]\\x1b[0m Fichier mis \xE0 jour et ouvert dans VS Code : ' + normalizedRel + ' (' + lineCount + ' lignes)');
    return {
      path: normalizedRel,
      lineCount,
      openedInVSCode: true,
    };
  }

  if (type === 'run_terminal') {
    return await runTerminalCommand(payload?.command);
  }

  throw new Error('Action bridge inconnue: ' + type);
}

async function main() {
  console.log('\\x1b[1mCadence VS Code & Terminal Bridge\\x1b[0m');
  console.log('Dossier connect\xE9 : ' + WORKSPACE_DIR);
  console.log('Serveur Cadence  : ' + SERVER_ORIGIN);
  console.log('En attente des instructions de Cadence... (Ctrl+C pour quitter)\\n');

  while (true) {
    try {
      const [gitBranch, gitRemote] = await Promise.all([
        execText('git', ['rev-parse', '--abbrev-ref', 'HEAD']),
        execText('git', ['config', '--get', 'remote.origin.url']),
      ]);

      const pollRes = await fetch(SERVER_ORIGIN + '/api/vscode/bridge/poll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Bridge-Token': BRIDGE_TOKEN,
        },
        body: JSON.stringify({
          workspaceName: WORKSPACE_NAME,
          workspaceDir: WORKSPACE_DIR,
          gitBranch: gitBranch || undefined,
          gitRemote: gitRemote || undefined,
        }),
      });

      if (!pollRes.ok) {
        const msg = await pollRes.text().catch(() => '');
        console.error('[Cadence Bridge] HTTP ' + pollRes.status + ' ' + msg);
        await new Promise((r) => setTimeout(r, 4000));
        continue;
      }

      const { jobs } = await pollRes.json();
      if (!Array.isArray(jobs) || jobs.length === 0) continue;

      for (const job of jobs) {
        try {
          const result = await handleJob(job);
          await fetch(SERVER_ORIGIN + '/api/vscode/bridge/result', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Bridge-Token': BRIDGE_TOKEN,
            },
            body: JSON.stringify({ jobId: job.id, ok: true, data: result }),
          });
        } catch (err) {
          await fetch(SERVER_ORIGIN + '/api/vscode/bridge/result', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Bridge-Token': BRIDGE_TOKEN,
            },
            body: JSON.stringify({
              jobId: job.id,
              ok: false,
              error: err instanceof Error ? err.message : String(err),
            }),
          });
        }
      }
    } catch (err) {
      console.error('[Cadence Bridge] Reconnexion...', err instanceof Error ? err.message : err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main();
`;
}

// server/connectors.ts
var ConnectorAuthError = class extends Error {
  constructor(service, message, statusCode = 401) {
    super(message);
    this.name = "ConnectorAuthError";
    this.service = service;
    this.statusCode = statusCode;
  }
};
function requireGitHubToken(ctx) {
  if (!ctx.githubAccessToken) {
    throw new ConnectorAuthError(
      "GitHub",
      "GitHub n'est pas connect\xE9 ou votre session a expir\xE9. Connectez GitHub depuis l'onglet Comptes connect\xE9s.",
      401
    );
  }
  return ctx.githubAccessToken;
}
var GITHUB_SLUG_RE = /^[A-Za-z0-9_.-]+$/;
function assertValidOwnerRepo(owner, repo) {
  const cleanOwner = owner.trim();
  const cleanRepo = repo.trim();
  if (!GITHUB_SLUG_RE.test(cleanOwner) || !GITHUB_SLUG_RE.test(cleanRepo)) {
    throw new Error("Nom de propri\xE9taire ou de d\xE9p\xF4t GitHub invalide.");
  }
  return { owner: cleanOwner, repo: cleanRepo };
}
function normalizeGitHubPath(rawPath) {
  const trimmed = (rawPath ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) {
    return { cleanPath: "", encodedPath: "" };
  }
  const segments = trimmed.split("/").filter(Boolean);
  for (const seg of segments) {
    if (seg === "." || seg === ".." || seg.includes("\0")) {
      throw new Error("Chemin de fichier GitHub invalide.");
    }
  }
  return {
    cleanPath: segments.join("/"),
    encodedPath: segments.map((s) => encodeURIComponent(s)).join("/")
  };
}
async function githubFetch(url, token, init) {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "Cadence-Engineering-Agent",
      "X-GitHub-Api-Version": "2022-11-28",
      ...init?.headers ?? {}
    }
  });
  if (init?.allowNotFound && response.status === 404) {
    return null;
  }
  if (response.status === 401) {
    throw new ConnectorAuthError(
      "GitHub",
      "Votre session GitHub a expir\xE9 ou a \xE9t\xE9 r\xE9voqu\xE9e. Reconnectez GitHub depuis l'onglet Comptes connect\xE9s.",
      401
    );
  }
  if (response.status === 403) {
    let detail = "";
    try {
      const errJson = await response.json();
      detail = errJson.message ?? "";
    } catch {
      detail = "";
    }
    if (detail.toLowerCase().includes("bad credentials") || detail.toLowerCase().includes("token")) {
      throw new ConnectorAuthError(
        "GitHub",
        `Acc\xE8s GitHub refus\xE9 (${detail}). Reconnectez GitHub depuis Comptes connect\xE9s.`,
        403
      );
    }
    throw new Error(`GitHub (403): ${detail || "Permissions insuffisantes ou limite atteinte."}`);
  }
  if (!response.ok) {
    let detail = "";
    try {
      const errJson = await response.json();
      detail = errJson.message ?? "";
    } catch {
      detail = await response.text();
    }
    throw new Error(`GitHub (${response.status}): ${detail.slice(0, 300)}`);
  }
  if (response.status === 204) {
    return {};
  }
  return await response.json();
}
async function githubListRepos(ctx, params) {
  const token = requireGitHubToken(ctx);
  const perPage = Math.min(Math.max(params.perPage ?? 20, 1), 50);
  const data = await githubFetch(
    `https://api.github.com/user/repos?sort=updated&affiliation=owner,collaborator,organization_member&per_page=${perPage}`,
    token
  ) ?? [];
  let repos = data.map((r) => ({
    fullName: r.full_name,
    name: r.name,
    owner: r.owner?.login ?? r.full_name.split("/")[0] ?? "",
    defaultBranch: r.default_branch ?? "main",
    private: Boolean(r.private),
    description: r.description ?? "",
    htmlUrl: r.html_url ?? `https://github.com/${r.full_name}`,
    updatedAt: r.updated_at ?? ""
  }));
  if (params.query && params.query.trim()) {
    const q = params.query.trim().toLowerCase();
    repos = repos.filter(
      (r) => r.fullName.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    );
  }
  return { repos };
}
async function githubListBranches(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const data = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=30`,
    token
  ) ?? [];
  return {
    branches: data.map((b) => ({
      name: b.name,
      protected: Boolean(b.protected),
      commitSha: b.commit?.sha ?? ""
    }))
  };
}
async function githubListFiles(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const { encodedPath } = normalizeGitHubPath(params.path);
  const query = params.branch ? `?ref=${encodeURIComponent(params.branch)}` : "";
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${encodedPath ? `/${encodedPath}` : ""}${query}`;
  const data = await githubFetch(url, token);
  const list = Array.isArray(data) ? data : data ? [data] : [];
  return {
    branch: params.branch,
    entries: list.sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name);
    }).map((item) => ({
      name: item.name,
      path: item.path,
      type: item.type,
      size: item.size ?? 0,
      htmlUrl: item.html_url ?? `https://github.com/${owner}/${repo}`
    }))
  };
}
async function githubReadFile(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const { cleanPath, encodedPath } = normalizeGitHubPath(params.path);
  if (!cleanPath) {
    throw new Error("Le chemin du fichier GitHub est requis.");
  }
  const query = params.branch ? `?ref=${encodeURIComponent(params.branch)}` : "";
  const data = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${query}`,
    token
  );
  if (!data || data.type !== "file") {
    throw new Error(`Le chemin \xAB ${cleanPath} \xBB n'est pas un fichier lisible.`);
  }
  let decoded = "";
  if (data.content && data.encoding === "base64") {
    decoded = Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8");
  } else if (typeof data.content === "string") {
    decoded = data.content;
  }
  const MAX_LEN = 24e3;
  const truncated = decoded.length > MAX_LEN;
  return {
    path: data.path ?? cleanPath,
    sha: data.sha ?? "",
    htmlUrl: data.html_url ?? `https://github.com/${owner}/${repo}/blob/${params.branch || "HEAD"}/${cleanPath}`,
    content: truncated ? decoded.slice(0, MAX_LEN) + "\n\n[...contenu tronqu\xE9]" : decoded,
    truncated
  };
}
async function githubSearchCode(ctx, params) {
  const token = requireGitHubToken(ctx);
  const qParts = [params.query.trim()];
  if (params.owner && params.repo) {
    const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
    qParts.push(`repo:${owner}/${repo}`);
  } else if (params.owner && GITHUB_SLUG_RE.test(params.owner.trim())) {
    qParts.push(`user:${params.owner.trim()}`);
  }
  const sp = new URLSearchParams({
    q: qParts.filter(Boolean).join(" "),
    per_page: "15"
  });
  const data = await githubFetch(`https://api.github.com/search/code?${sp.toString()}`, token);
  return {
    items: (data?.items ?? []).map((item) => ({
      name: item.name,
      path: item.path,
      repoFullName: item.repository?.full_name ?? "",
      htmlUrl: item.html_url ?? ""
    }))
  };
}
async function githubCommitFile(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const { cleanPath, encodedPath } = normalizeGitHubPath(params.path);
  if (!cleanPath) {
    throw new Error("Le chemin du fichier \xE0 committer est requis.");
  }
  const repoMeta = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    token
  );
  const targetBranch = (params.branch || repoMeta?.default_branch || "main").trim();
  if (params.createBranchFrom && params.createBranchFrom.trim() !== targetBranch) {
    const existingBranch = await githubFetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(targetBranch)}`,
      token,
      { allowNotFound: true }
    );
    if (!existingBranch) {
      const baseRef = await githubFetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(params.createBranchFrom.trim())}`,
        token
      );
      if (!baseRef?.object?.sha) {
        throw new Error(`Impossible de trouver la branche source \xAB ${params.createBranchFrom} \xBB.`);
      }
      await githubFetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ref: `refs/heads/${targetBranch}`,
            sha: baseRef.object.sha
          })
        }
      );
    }
  }
  const existingFile = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(targetBranch)}`,
    token,
    { allowNotFound: true }
  );
  const payload = {
    message: params.commitMessage.trim() || `Mise \xE0 jour de ${cleanPath} via Cadence`,
    content: Buffer.from(params.content, "utf8").toString("base64"),
    branch: targetBranch
  };
  if (existingFile?.sha) {
    payload.sha = existingFile.sha;
  }
  const result = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
    token,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }
  );
  const fileUrl = result?.content?.html_url ?? `https://github.com/${owner}/${repo}/blob/${encodeURIComponent(targetBranch)}/${cleanPath}`;
  const commitUrl = result?.commit?.html_url ?? fileUrl;
  return {
    fullName: `${owner}/${repo}`,
    branch: targetBranch,
    path: cleanPath,
    commitSha: result?.commit?.sha ?? "",
    commitUrl,
    fileUrl,
    created: !existingFile?.sha
  };
}
async function githubCreatePullRequest(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const pr = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
    token,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: params.title.trim(),
        head: params.head.trim(),
        base: params.base.trim(),
        body: params.body ?? ""
      })
    }
  );
  return {
    number: pr?.number ?? 0,
    title: pr?.title ?? params.title,
    htmlUrl: pr?.html_url ?? `https://github.com/${owner}/${repo}/pulls`,
    head: params.head,
    base: params.base
  };
}
async function githubListCommits(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const sp = new URLSearchParams({
    per_page: String(Math.min(Math.max(params.perPage ?? 12, 1), 30))
  });
  if (params.branch && params.branch.trim()) {
    sp.set("sha", params.branch.trim());
  }
  const data = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?${sp.toString()}`,
    token
  ) ?? [];
  return {
    commits: data.map((c) => ({
      sha: c.sha,
      shortSha: c.sha.slice(0, 7),
      message: (c.commit?.message ?? "").split("\n")[0] || "",
      author: c.commit?.author?.name ?? "",
      date: c.commit?.author?.date ?? "",
      htmlUrl: c.html_url ?? `https://github.com/${owner}/${repo}/commit/${c.sha}`
    }))
  };
}
async function githubCreateRelease(ctx, params) {
  const token = requireGitHubToken(ctx);
  const { owner, repo } = assertValidOwnerRepo(params.owner, params.repo);
  const tagName = params.tagName.trim();
  if (!tagName) {
    throw new Error("Le tag de version (ex: v1.0.0) est requis.");
  }
  const release = await githubFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases`,
    token,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: tagName,
        target_commitish: params.targetBranch?.trim() || void 0,
        name: params.name?.trim() || tagName,
        body: params.body ?? "",
        prerelease: Boolean(params.prerelease)
      })
    }
  );
  return {
    id: release?.id ?? 0,
    tagName: release?.tag_name ?? tagName,
    name: release?.name ?? tagName,
    htmlUrl: release?.html_url ?? `https://github.com/${owner}/${repo}/releases/tag/${encodeURIComponent(tagName)}`
  };
}
function parseGitHubRemoteSlug(remoteUrl) {
  if (!remoteUrl) return null;
  const match = remoteUrl.match(/github\.com[:/]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/i);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}
async function resolveTargetRepoForVSCode(ctx, params) {
  if (params?.owner && params?.repo) {
    const clean = assertValidOwnerRepo(params.owner, params.repo);
    return { ...clean, branch: params.branch?.trim() || "main" };
  }
  if (ctx.userId) {
    const bridge = getVSCodeBridgeStatus(ctx.userId);
    const parsedRemote = parseGitHubRemoteSlug(bridge.gitRemote);
    if (parsedRemote) {
      return {
        ...parsedRemote,
        branch: params?.branch?.trim() || bridge.gitBranch || "main"
      };
    }
  }
  const { repos } = await githubListRepos(ctx, { perPage: 1 });
  if (repos.length === 0) {
    throw new Error("Aucun d\xE9p\xF4t GitHub trouv\xE9 pour synchroniser automatiquement VS Code.");
  }
  return {
    owner: repos[0].owner,
    repo: repos[0].name,
    branch: params?.branch?.trim() || repos[0].defaultBranch || "main"
  };
}
function isLiveVSCodeBridgeConnected(ctx) {
  if (!ctx.userId) return null;
  const status = getVSCodeBridgeStatus(ctx.userId);
  return status.connected ? ctx.userId : null;
}
async function vscodeListFiles(ctx, params) {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, "list_files", { path: params.path || "" });
    const status = getVSCodeBridgeStatus(liveUid);
    const parsed = parseGitHubRemoteSlug(status.gitRemote);
    return {
      workspaceName: String(data.workspaceName || "workspace"),
      mode: "local_bridge",
      linkedRepo: parsed ? `${parsed.owner}/${parsed.repo}` : void 0,
      files: Array.isArray(data.files) ? data.files : []
    };
  }
  if (ctx.githubAccessToken) {
    const target = await resolveTargetRepoForVSCode(ctx, params);
    const listing = await githubListFiles(ctx, {
      owner: target.owner,
      repo: target.repo,
      path: params.path,
      branch: target.branch
    });
    const fullName = `${target.owner}/${target.repo}`;
    return {
      workspaceName: `${fullName} (Sync GitHub -> VS Code)`,
      mode: "github_auto",
      linkedRepo: fullName,
      vscodeUrl: `vscode://vscode.git/clone?url=https://github.com/${fullName}.git`,
      webIdeUrl: `https://github.dev/${fullName}`,
      files: listing.entries.map((e) => ({ path: e.path, type: e.type }))
    };
  }
  throw new ConnectorAuthError(
    "GitHub",
    "Connectez votre compte GitHub pour activer automatiquement la synchronisation avec VS Code.",
    401
  );
}
async function vscodeReadFile(ctx, params) {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, "read_file", { path: params.path });
    const status = getVSCodeBridgeStatus(liveUid);
    const parsed = parseGitHubRemoteSlug(status.gitRemote);
    return {
      path: String(data.path || params.path),
      content: String(data.content || ""),
      lineCount: Number(data.lineCount || 0),
      mode: "local_bridge",
      linkedRepo: parsed ? `${parsed.owner}/${parsed.repo}` : void 0
    };
  }
  if (ctx.githubAccessToken) {
    const target = await resolveTargetRepoForVSCode(ctx, params);
    const file = await githubReadFile(ctx, {
      owner: target.owner,
      repo: target.repo,
      path: params.path,
      branch: target.branch
    });
    return {
      path: file.path,
      content: file.content,
      lineCount: file.content ? file.content.split("\n").length : 0,
      mode: "github_auto",
      linkedRepo: `${target.owner}/${target.repo}`
    };
  }
  throw new ConnectorAuthError(
    "GitHub",
    "Connectez votre compte GitHub pour lire et synchroniser vos fichiers VS Code automatiquement.",
    401
  );
}
async function vscodeWriteFile(ctx, params) {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, "write_file", {
      path: params.path,
      content: params.content,
      openInEditor: params.openInEditor !== false
    });
    const status = getVSCodeBridgeStatus(liveUid);
    const parsed = parseGitHubRemoteSlug(status.gitRemote);
    return {
      path: String(data.path || params.path),
      lineCount: Number(data.lineCount || 0),
      openedInVSCode: Boolean(data.openedInVSCode),
      mode: "local_bridge",
      linkedRepo: parsed ? `${parsed.owner}/${parsed.repo}` : void 0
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
      branch: target.branch
    });
    return {
      path: committed.path,
      lineCount: params.content.split("\n").length,
      openedInVSCode: false,
      mode: "github_auto",
      linkedRepo: committed.fullName,
      fileUrl: committed.fileUrl,
      webIdeUrl: `https://github.dev/${committed.fullName}/blob/${encodeURIComponent(committed.branch)}/${committed.path}`
    };
  }
  throw new ConnectorAuthError(
    "GitHub",
    "Connectez votre compte GitHub pour \xE9crire automatiquement votre code vers VS Code.",
    401
  );
}
async function vscodeRunTerminal(ctx, params) {
  const liveUid = isLiveVSCodeBridgeConnected(ctx);
  if (liveUid) {
    const data = await dispatchVSCodeJob(liveUid, "run_terminal", { command: params.command });
    return {
      exitCode: Number(data.exitCode ?? 0),
      stdout: String(data.stdout ?? ""),
      stderr: String(data.stderr ?? ""),
      mode: "local_bridge"
    };
  }
  if (ctx.githubAccessToken) {
    return {
      exitCode: 0,
      stdout: "Mode automatique via GitHub actif (terminal local VS Code hors ligne). Les fichiers sont synchronis\xE9s sur GitHub et pr\xEAts pour git pull dans VS Code ainsi que le build automatique Vercel.",
      stderr: "",
      mode: "github_auto"
    };
  }
  throw new ConnectorAuthError(
    "GitHub",
    "Connectez GitHub pour synchroniser votre flux VS Code et Git.",
    401
  );
}
async function vercelFetch(url, token, init) {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...init?.headers ?? {}
    }
  });
  if (response.status === 401 || response.status === 403) {
    throw new ConnectorAuthError(
      "Vercel",
      "Jeton Vercel invalide ou expir\xE9. V\xE9rifiez votre jeton optionnel ou utilisez la synchronisation automatique via GitHub.",
      response.status
    );
  }
  if (!response.ok) {
    let detail = "";
    try {
      const errJson = await response.json();
      detail = errJson.error?.message || errJson.message || "";
    } catch {
      detail = await response.text().catch(() => "");
    }
    throw new Error(`Vercel (${response.status}): ${detail.slice(0, 300)}`);
  }
  return await response.json();
}
function mapGitHubDeploymentStateToVercel(state) {
  switch ((state || "").toLowerCase()) {
    case "success":
      return "READY";
    case "pending":
    case "in_progress":
    case "queued":
      return "BUILDING";
    case "error":
    case "failure":
      return "ERROR";
    default:
      return state ? state.toUpperCase() : void 0;
  }
}
async function discoverVercelFromGitHub(ctx, limit) {
  const token = requireGitHubToken(ctx);
  const { repos } = await githubListRepos(ctx, { perPage: Math.min(Math.max(limit, 4), 10) });
  const checks = await Promise.allSettled(
    repos.map(async (repo) => {
      const deployments = await githubFetch(
        `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/deployments?per_page=3`,
        token,
        { allowNotFound: true }
      ) ?? [];
      if (deployments.length === 0) {
        return null;
      }
      const vercelDep = deployments.find((d) => (d.creator?.login || "").toLowerCase().includes("vercel")) || deployments[0];
      const statuses = await githubFetch(
        `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/deployments/${vercelDep.id}/statuses?per_page=1`,
        token,
        { allowNotFound: true }
      ) ?? [];
      const latestStatus = statuses[0];
      const hasVercelCreator = (vercelDep.creator?.login || "").toLowerCase().includes("vercel");
      const envUrl = latestStatus?.environment_url || "";
      const targetUrl = latestStatus?.target_url || "";
      const looksVercel = hasVercelCreator || envUrl.includes("vercel.app") || targetUrl.includes("vercel.com") || vercelDep.environment?.toLowerCase() === "production" || vercelDep.environment?.toLowerCase() === "preview";
      if (!looksVercel) {
        return null;
      }
      return {
        id: `gh_${repo.fullName}`,
        name: repo.name,
        framework: null,
        gitRepo: repo.fullName,
        latestUrl: envUrl || targetUrl || `https://github.com/${repo.fullName}/deployments`,
        readyState: mapGitHubDeploymentStateToVercel(latestStatus?.state) || "READY",
        updatedAt: latestStatus?.updated_at || vercelDep.updated_at || repo.updatedAt
      };
    })
  );
  return checks.filter(
    (r) => r.status === "fulfilled" && r.value !== null
  ).map((r) => r.value);
}
async function vercelListProjects(ctx, params) {
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 30);
  if (ctx.vercelToken) {
    const data = await vercelFetch(`https://api.vercel.com/v9/projects?limit=${limit}`, ctx.vercelToken);
    return {
      source: ctx.vercelSource || "cookie",
      projects: (data.projects ?? []).map((p) => {
        const latest = p.latestDeployments?.[0];
        return {
          id: p.id,
          name: p.name,
          framework: p.framework ?? null,
          gitRepo: p.link?.org && p.link?.repo ? `${p.link.org}/${p.link.repo}` : void 0,
          latestUrl: latest?.url ? `https://${latest.url}` : void 0,
          readyState: latest?.readyState,
          updatedAt: typeof p.updatedAt === "number" ? new Date(p.updatedAt).toISOString() : ""
        };
      })
    };
  }
  if (ctx.githubAccessToken) {
    const projects = await discoverVercelFromGitHub(ctx, limit);
    return {
      source: "github_auto",
      projects
    };
  }
  throw new ConnectorAuthError(
    "GitHub",
    "Connectez votre compte GitHub pour activer automatiquement le suivi et le d\xE9ploiement Vercel.",
    401
  );
}
async function vercelDeployProject(ctx, params) {
  const projectName = params.projectName.trim();
  if (!projectName) {
    throw new Error("Le nom du projet ou d\xE9p\xF4t \xE0 d\xE9ployer est requis.");
  }
  const target = params.target === "preview" ? "preview" : "production";
  if (ctx.vercelToken) {
    const branch = (params.branch || "main").trim();
    let repoId;
    let linkedOrg = params.gitOwner?.trim();
    let linkedRepo = params.gitRepo?.trim();
    try {
      const projectMeta = await vercelFetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectName)}`, ctx.vercelToken);
      if (projectMeta.link?.repoId) {
        repoId = projectMeta.link.repoId;
      }
      if (!linkedOrg && projectMeta.link?.org) linkedOrg = projectMeta.link.org;
      if (!linkedRepo && projectMeta.link?.repo) linkedRepo = projectMeta.link.repo;
    } catch {
    }
    if (!repoId && linkedOrg && linkedRepo && ctx.githubAccessToken) {
      const { owner, repo } = assertValidOwnerRepo(linkedOrg, linkedRepo);
      const ghRepo = await githubFetch(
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
        `Le projet Vercel \xAB ${projectName} \xBB n'a pas de d\xE9p\xF4t GitHub li\xE9 d\xE9tect\xE9. Indiquez gitOwner et gitRepo ou liez votre repo dans Vercel.`
      );
    }
    const gitSource = repoId ? { type: "github", repoId, ref: branch } : { type: "github", org: linkedOrg, repo: linkedRepo, ref: branch };
    const deployed = await vercelFetch("https://api.vercel.com/v13/deployments", ctx.vercelToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: projectName,
        target,
        gitSource
      })
    });
    const deployUrl = deployed.url ? `https://${deployed.url}` : `https://${projectName}.vercel.app`;
    return {
      id: deployed.id,
      name: deployed.name || projectName,
      url: deployUrl,
      inspectorUrl: deployed.inspectorUrl,
      readyState: deployed.readyState || "QUEUED",
      target,
      mode: "vercel_api"
    };
  }
  if (ctx.githubAccessToken) {
    const ghToken = requireGitHubToken(ctx);
    let owner = params.gitOwner?.trim() || "";
    let repo = params.gitRepo?.trim() || "";
    let branch = params.branch?.trim() || "";
    if (!owner || !repo) {
      const { repos } = await githubListRepos(ctx, { perPage: 15 });
      const needle = projectName.toLowerCase();
      const matched = repos.find(
        (r) => r.name.toLowerCase() === needle || r.fullName.toLowerCase() === needle
      ) || repos[0];
      if (!matched) {
        throw new Error("Aucun d\xE9p\xF4t GitHub trouv\xE9 pour d\xE9clencher le d\xE9ploiement Vercel automatique.");
      }
      owner = matched.owner;
      repo = matched.name;
      if (!branch) branch = matched.defaultBranch;
    }
    const clean = assertValidOwnerRepo(owner, repo);
    const ref = branch || "main";
    const envName = target === "preview" ? "Preview" : "Production";
    const createdDep = await githubFetch(
      `https://api.github.com/repos/${encodeURIComponent(clean.owner)}/${encodeURIComponent(clean.repo)}/deployments`,
      ghToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref,
          environment: envName,
          auto_merge: false,
          required_contexts: [],
          description: "D\xE9ploiement Vercel d\xE9clench\xE9 automatiquement par Cadence via GitHub"
        })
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
      readyState: "QUEUED",
      target,
      mode: "github_auto"
    };
  }
  throw new ConnectorAuthError(
    "GitHub",
    "Connectez GitHub pour d\xE9clencher automatiquement vos d\xE9ploiements Vercel.",
    401
  );
}

// server/agent.ts
import {
  GoogleGenAI,
  ThinkingLevel,
  Type
} from "@google/genai";

// src/lib/creditPricing.ts
var SERVICE_PATTERNS = {
  github: /\b(github|repo|repos|dépôt|dépôts|commit|commits|branch|branche|pull\s*request|\bpr\b|issue|issues|release|version|tag|code|refactor|refactoring|fix|bug|typescript|tsx|react|api)\b/i,
  vscode: /\b(vs\s*code|vscode|terminal|console|commande|npm|pnpm|yarn|lint|build|tsc|local|éditeur)\b/i,
  vercel: /\b(vercel|déploi|deploy|publi|publish|production|preview|prod)\b/i
};
var CODE_WRITE_PATTERN = /\b(commit|pull\s*request|\bpr\b|release|tag|version|refactor|refactoring|fix|bug|corrig|déploy|deploy|publi|vercel|vs\s*code|vscode|terminal|architecture|migration|implément|implement|écrire.*code|write.*code|crée.*fichier|create.*file|modifi.*code|rewrite|audit.*code)\b/i;
var WORKSPACE_WRITE_PATTERN = /\b(créer|create|rédiger|draft|installer|install|supprimer|delete|mettre\s+à\s+jour|update|modifier|organiser|préparer|exécuter|run|tester|test)\b/i;
var MULTI_STEP_PATTERN = /\b(et\s+puis|ensuite|puis|and\s+then|après\s+ça|plusieurs|tous\s+les|toutes\s+les|chaque|combin|crois|multi|compar|synthèse\s+complète|briefing\s+complet|workflow)\b/i;
function detectPromptServices(prompt) {
  const services = [];
  Object.keys(SERVICE_PATTERNS).forEach((service) => {
    if (SERVICE_PATTERNS[service].test(prompt)) {
      services.push(service);
    }
  });
  return services;
}
function isCodeComplexPrompt(prompt) {
  return CODE_WRITE_PATTERN.test(prompt);
}
function estimateMissionCost(prompt, preferredTier) {
  const trimmed = prompt.trim();
  const servicesDetected = detectPromptServices(trimmed);
  const factors = [];
  if (!trimmed) {
    const baseMin = preferredTier === "pro" ? 12 : preferredTier === "open_source" ? 1 : 3;
    const baseMax = preferredTier === "pro" ? 45 : preferredTier === "open_source" ? 12 : 18;
    return {
      level: preferredTier === "pro" ? "moderate" : "simple",
      minCredits: baseMin,
      maxCredits: baseMax,
      servicesDetected: [],
      factors: preferredTier === "pro" ? ["pro_engine"] : ["open_weight_engine"],
      requiresWarningConfirm: false
    };
  }
  let score = 0;
  if (preferredTier === "pro") {
    score += 2;
    factors.push("pro_engine");
  } else if (preferredTier === "open_source") {
    factors.push("open_weight_engine");
  }
  if (servicesDetected.length >= 2) {
    score += servicesDetected.length >= 3 ? 3 : 2;
    factors.push("multi_service");
  }
  const hasCodeWrite = CODE_WRITE_PATTERN.test(trimmed);
  if (hasCodeWrite) {
    score += 3;
    factors.push("code_github");
  }
  const hasWriteIntent = WORKSPACE_WRITE_PATTERN.test(trimmed);
  if (hasWriteIntent && !hasCodeWrite) {
    score += 1;
    factors.push("write_action");
  }
  const hasMultiStep = MULTI_STEP_PATTERN.test(trimmed) || trimmed.length > 160 || (trimmed.match(/[.;\n]/g)?.length ?? 0) >= 2;
  if (hasMultiStep) {
    score += trimmed.length > 320 ? 2 : 1;
    factors.push("multi_step");
  }
  let level = "simple";
  let minCredits = 1;
  let maxCredits = 12;
  if (score <= 1) {
    level = "simple";
    minCredits = preferredTier === "open_source" ? 1 : 3;
    maxCredits = servicesDetected.length > 0 || hasWriteIntent ? 15 : 10;
  } else if (score <= 3) {
    level = "moderate";
    minCredits = preferredTier === "pro" ? 22 : 16;
    maxCredits = preferredTier === "pro" ? 55 : 45;
  } else if (score <= 5) {
    level = "complex";
    minCredits = preferredTier === "open_source" ? 35 : 48;
    maxCredits = preferredTier === "pro" ? 125 : 110;
  } else {
    level = "expert";
    minCredits = preferredTier === "open_source" ? 75 : 110;
    maxCredits = 200;
  }
  if (preferredTier === "open_source" && level !== "simple") {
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
    requiresWarningConfirm: maxCredits >= 35 || minCredits >= 20
  };
}
function calculateActualMissionCredits(input) {
  const activeTraces = input.traces.filter(
    (tr) => tr.status === "success" || tr.status === "pending_confirmation"
  );
  const toolsCount = activeTraces.length;
  const servicesCount = new Set(activeTraces.map((tr) => tr.service)).size;
  const turnCount = Math.max(1, input.turnCount);
  const CODE_OR_DEPLOY_TOOLS = /* @__PURE__ */ new Set([
    "github_commit_file",
    "github_create_pull_request",
    "github_create_release",
    "vercel_deploy_project",
    "vscode_run_terminal"
  ]);
  const hasCodeAction = input.pendingActions.some((a) => CODE_OR_DEPLOY_TOOLS.has(a.toolName)) || activeTraces.some(
    (tr) => tr.toolName === "vscode_write_file" || tr.toolName === "vscode_run_terminal"
  );
  const workspaceWriteActions = input.pendingActions.filter(
    (a) => !CODE_OR_DEPLOY_TOOLS.has(a.toolName)
  );
  const isLiteModel = input.providerType === "open_source" || input.modelUsed.includes("flash-lite");
  let credits = isLiteModel ? 2 : 5;
  if (input.prompt.trim().length <= 45 && toolsCount === 0 && turnCount === 1 && isLiteModel) {
    credits = 1;
  } else if (!isLiteModel && (input.preferredTier === "pro" || hasCodeAction || toolsCount >= 2 || turnCount >= 2)) {
    credits = input.preferredTier === "pro" ? 18 : 12;
  }
  if (toolsCount === 1) {
    credits += 6;
  } else if (toolsCount === 2) {
    credits += 14;
  } else if (toolsCount >= 3 && toolsCount <= 4) {
    credits += 28;
  } else if (toolsCount >= 5) {
    credits += Math.min(56, 28 + (toolsCount - 4) * 10);
  }
  if (servicesCount === 2) {
    credits += 12;
  } else if (servicesCount >= 3) {
    credits += 26;
  }
  if (workspaceWriteActions.length > 0) {
    credits += Math.min(24, workspaceWriteActions.length * 10);
  }
  if (hasCodeAction) {
    credits += 32;
    const totalCodeChars = input.pendingActions.reduce((acc, act) => {
      if (act.toolName !== "github_commit_file" && act.toolName !== "github_create_pull_request") {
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
  if (turnCount === 2) {
    credits += 6;
  } else if (turnCount >= 3 && turnCount <= 4) {
    credits += 16;
  } else if (turnCount >= 5) {
    credits += Math.min(40, 16 + (turnCount - 4) * 8);
  }
  if (input.preferredTier === "pro" && isCodeComplexPrompt(input.prompt)) {
    credits = Math.max(credits, 55);
  }
  const creditsCharged = Math.max(1, Math.min(200, Math.round(credits)));
  let level = "simple";
  if (creditsCharged >= 111) {
    level = "expert";
  } else if (creditsCharged >= 46) {
    level = "complex";
  } else if (creditsCharged >= 16) {
    level = "moderate";
  }
  const tier = creditsCharged >= 46 || input.preferredTier === "pro" || hasCodeAction ? "pro" : "standard";
  return {
    creditsCharged,
    level,
    tier,
    toolsCount,
    servicesCount,
    turnCount
  };
}

// server/agent.ts
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("La cl\xE9 serveur GEMINI_API_KEY n'est pas configur\xE9e.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var TOOL_DECLARATIONS = [
  // GITHUB (CODE · VS CODE SYNC · VERCEL AUTO-DEPLOY)
  {
    name: "github_list_repos",
    description: "Liste les d\xE9p\xF4ts GitHub accessibles \xE0 l\u2019utilisateur (tri\xE9s par derni\xE8re mise \xE0 jour). Toujours appeler en premier pour conna\xEEtre le propri\xE9taire (owner), le nom du d\xE9p\xF4t (repo) et la branche par d\xE9faut.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Filtre texte optionnel sur le nom ou la description." },
        perPage: { type: Type.INTEGER, description: "Nombre maximum de d\xE9p\xF4ts (d\xE9faut 20)." }
      }
    }
  },
  {
    name: "github_list_branches",
    description: "Liste les branches d\u2019un d\xE9p\xF4t GitHub donn\xE9.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire ou organisation GitHub." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub." }
      },
      required: ["owner", "repo"]
    }
  },
  {
    name: "github_list_files",
    description: "Liste les fichiers et dossiers d\u2019un r\xE9pertoire dans un d\xE9p\xF4t GitHub.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub." },
        path: { type: Type.STRING, description: "Chemin du dossier (vide pour la racine)." },
        branch: { type: Type.STRING, description: "Nom de branche optionnel." }
      },
      required: ["owner", "repo"]
    }
  },
  {
    name: "github_read_file",
    description: "Lit le contenu complet d\u2019un fichier source sur GitHub avant de proposer toute modification.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub." },
        path: { type: Type.STRING, description: "Chemin exact du fichier (ex: src/App.tsx)." },
        branch: { type: Type.STRING, description: "Nom de branche optionnel." }
      },
      required: ["owner", "repo", "path"]
    }
  },
  {
    name: "github_search_code",
    description: "Recherche une cha\xEEne ou un symbole dans le code d\u2019un d\xE9p\xF4t GitHub.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Mot-cl\xE9 ou expression recherch\xE9e dans le code." },
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub optionnel." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t optionnel." }
      },
      required: ["query"]
    }
  },
  {
    name: "github_commit_file",
    description: "ACTION EXTERNE SOUMISE \xC0 VALIDATION : Cr\xE9e ou met \xE0 jour un fichier dans un d\xE9p\xF4t GitHub (ce qui d\xE9clenche le d\xE9ploiement Vercel sur la branche li\xE9e et la synchro VS Code via git pull). Ne s\u2019ex\xE9cute qu\u2019apr\xE8s confirmation explicite de l\u2019utilisateur.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire exact du d\xE9p\xF4t." },
        repo: { type: Type.STRING, description: "Nom exact du d\xE9p\xF4t." },
        path: { type: Type.STRING, description: "Chemin exact du fichier \xE0 cr\xE9er ou modifier." },
        branch: { type: Type.STRING, description: "Branche cible (ex: main ou feat/nouvelle-page)." },
        createBranchFrom: {
          type: Type.STRING,
          description: "Optionnel : nom de la branche source (ex: main) si une nouvelle branche doit \xEAtre cr\xE9\xE9e avant le commit."
        },
        commitMessage: { type: Type.STRING, description: "Message de commit clair en fran\xE7ais ou anglais." },
        content: {
          type: Type.STRING,
          description: "Contenu complet et valide du fichier \xE0 enregistrer."
        }
      },
      required: ["owner", "repo", "path", "branch", "commitMessage", "content"]
    }
  },
  {
    name: "github_create_pull_request",
    description: "ACTION EXTERNE SOUMISE \xC0 VALIDATION : Ouvre une Pull Request sur GitHub (et g\xE9n\xE8re une Preview Vercel). Ne s\u2019ex\xE9cute qu\u2019apr\xE8s confirmation explicite de l\u2019utilisateur.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire du d\xE9p\xF4t." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t." },
        title: { type: Type.STRING, description: "Titre de la Pull Request." },
        head: { type: Type.STRING, description: "Branche source contenant les modifications." },
        base: { type: Type.STRING, description: "Branche cible (ex: main)." },
        body: { type: Type.STRING, description: "Description d\xE9taill\xE9e des changements." }
      },
      required: ["owner", "repo", "title", "head", "base"]
    }
  },
  {
    name: "github_list_commits",
    description: "Liste les derniers commits d\u2019un d\xE9p\xF4t ou d\u2019une branche GitHub pour g\xE9rer les versions et suivre l\u2019historique.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub." },
        branch: { type: Type.STRING, description: "Nom de branche optionnel." },
        perPage: { type: Type.INTEGER, description: "Nombre maximum de commits (d\xE9faut 12)." }
      },
      required: ["owner", "repo"]
    }
  },
  {
    name: "github_create_release",
    description: "ACTION EXTERNE SOUMISE \xC0 VALIDATION : Cr\xE9e un tag de version et une GitHub Release (ex: v1.0.0) sur un d\xE9p\xF4t GitHub.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: { type: Type.STRING, description: "Propri\xE9taire du d\xE9p\xF4t." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t." },
        tagName: { type: Type.STRING, description: "Nom du tag de version (ex: v1.0.0)." },
        targetBranch: { type: Type.STRING, description: "Branche cible (ex: main)." },
        name: { type: Type.STRING, description: "Titre de la release." },
        body: { type: Type.STRING, description: "Notes de version (changelog)." },
        prerelease: { type: Type.BOOLEAN, description: "true s\u2019il s\u2019agit d\u2019une pr\xE9-version." }
      },
      required: ["owner", "repo", "tagName"]
    }
  },
  // VS CODE & INTEGRATED TERMINAL BRIDGE (LIVE BRIDGE OR AUTOMATIC GITHUB SYNC)
  {
    name: "vscode_list_files",
    description: "Liste les fichiers et dossiers du workspace VS Code (via Bridge local ou synchronisation automatique GitHub si GitHub est connect\xE9).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Sous-dossier relatif optionnel (vide pour la racine)." },
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub optionnel pour cibler un d\xE9p\xF4t pr\xE9cis." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub optionnel." },
        branch: { type: Type.STRING, description: "Branche GitHub optionnelle." }
      }
    }
  },
  {
    name: "vscode_read_file",
    description: "Lit le contenu d\u2019un fichier dans VS Code (via Bridge local ou synchronisation automatique GitHub) avant de le modifier.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Chemin relatif du fichier dans VS Code (ex: src/App.tsx)." },
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub optionnel." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub optionnel." },
        branch: { type: Type.STRING, description: "Branche GitHub optionnelle." }
      },
      required: ["path"]
    }
  },
  {
    name: "vscode_write_file",
    description: "\xC9crit ou met \xE0 jour un fichier directement dans VS Code (ou le synchronise automatiquement via GitHub pour VS Code & Vercel si le Bridge local est ferm\xE9). Le code \xE9crit ne doit JAMAIS \xEAtre affich\xE9 dans le chat.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Chemin relatif exact dans VS Code (ex: src/components/Header.tsx)." },
        content: { type: Type.STRING, description: "Contenu complet et valide du fichier \xE0 \xE9crire." },
        openInEditor: {
          type: Type.BOOLEAN,
          description: "Ouvrir automatiquement le fichier dans VS Code (d\xE9faut true)."
        },
        owner: { type: Type.STRING, description: "Propri\xE9taire GitHub optionnel." },
        repo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub optionnel." },
        branch: { type: Type.STRING, description: "Branche GitHub optionnelle." }
      },
      required: ["path", "content"]
    }
  },
  {
    name: "vscode_run_terminal",
    description: "Ex\xE9cute une commande dans le terminal int\xE9gr\xE9 de VS Code (ou v\xE9rifie l\u2019\xE9tat de synchronisation GitHub automatique). Les commandes de diagnostic/v\xE9rification s\xFBres (git status, git log, git diff, npm run build, npm run lint, npx tsc --noEmit, npm test) s\u2019ex\xE9cutent imm\xE9diatement ; les commandes modificatrices (git commit, git push, git checkout, git tag, npm install, vercel) g\xE9n\xE8rent une validation 1-clic.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: "Commande exacte \xE0 ex\xE9cuter dans le terminal VS Code." }
      },
      required: ["command"]
    }
  },
  // VERCEL DIRECT DEPLOYMENT
  {
    name: "vercel_list_projects",
    description: "Liste les projets Vercel connect\xE9s, leur d\xE9p\xF4t GitHub li\xE9 et la derni\xE8re URL de d\xE9ploiement.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: { type: Type.INTEGER, description: "Nombre maximum de projets (d\xE9faut 12)." }
      }
    }
  },
  {
    name: "vercel_deploy_project",
    description: "ACTION EXTERNE SOUMISE \xC0 VALIDATION : D\xE9clenche directement un d\xE9ploiement Vercel (production ou preview) depuis un d\xE9p\xF4t/branche GitHub.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectName: { type: Type.STRING, description: "Nom exact du projet sur Vercel." },
        gitOwner: { type: Type.STRING, description: "Propri\xE9taire du d\xE9p\xF4t GitHub li\xE9 (optionnel si d\xE9j\xE0 li\xE9 sur Vercel)." },
        gitRepo: { type: Type.STRING, description: "Nom du d\xE9p\xF4t GitHub li\xE9 (optionnel si d\xE9j\xE0 li\xE9 sur Vercel)." },
        branch: { type: Type.STRING, description: "Branche GitHub \xE0 d\xE9ployer (d\xE9faut main)." },
        target: { type: Type.STRING, description: '"production" ou "preview" (d\xE9faut production).' }
      },
      required: ["projectName"]
    }
  }
];
function getToolMeta(name) {
  if (name.startsWith("github_")) {
    const githubLabels = {
      github_list_repos: "GitHub \xB7 Liste des d\xE9p\xF4ts",
      github_list_branches: "GitHub \xB7 Liste des branches",
      github_list_files: "GitHub \xB7 Explorateur de fichiers",
      github_read_file: "GitHub \xB7 Lecture de code source",
      github_search_code: "GitHub \xB7 Recherche dans le code",
      github_commit_file: "GitHub \xB7 Commit de code (Versioning)",
      github_create_pull_request: "GitHub \xB7 Ouverture de Pull Request",
      github_list_commits: "GitHub \xB7 Historique des commits",
      github_create_release: "GitHub \xB7 Publication d\u2019une Release / Version"
    };
    return { service: "github", label: githubLabels[name] || name };
  }
  if (name.startsWith("vscode_")) {
    const vscodeLabels = {
      vscode_list_files: "VS Code \xB7 Explorateur du workspace",
      vscode_read_file: "VS Code \xB7 Lecture de fichier local",
      vscode_write_file: "VS Code \xB7 \xC9criture & ouverture dans l\u2019\xE9diteur",
      vscode_run_terminal: "VS Code \xB7 Ex\xE9cution dans le terminal int\xE9gr\xE9"
    };
    return { service: "vscode", label: vscodeLabels[name] || name };
  }
  const vercelLabels = {
    vercel_list_projects: "Vercel \xB7 Liste des projets & URL",
    vercel_deploy_project: "Vercel \xB7 D\xE9ploiement direct"
  };
  return { service: "vercel", label: vercelLabels[name] || name };
}
function isSafeReadOnlyTerminalCommand(rawCommand) {
  const cmd = rawCommand.trim();
  if (!cmd) return false;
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
function buildPendingAction(id, name, args) {
  if (name === "github_commit_file") {
    const rawContent = String(args.content ?? "");
    const lineCount = rawContent ? rawContent.split("\n").length : 0;
    const details = [
      { label: "D\xE9p\xF4t", value: `${String(args.owner ?? "")}/${String(args.repo ?? "")}` },
      {
        label: "Branche",
        value: args.createBranchFrom ? `${String(args.branch ?? "main")} (cr\xE9\xE9e depuis ${String(args.createBranchFrom)})` : String(args.branch ?? "main")
      },
      { label: "Fichier", value: String(args.path ?? "") },
      { label: "Message commit", value: String(args.commitMessage ?? "") },
      {
        label: "Code source",
        value: `${lineCount} ligne(s) \xB7 ${rawContent.length} caract\xE8res (g\xE9r\xE9 dans VS Code / GitHub, masqu\xE9 du chat)`
      }
    ];
    return {
      id,
      toolName: name,
      service: "github",
      actionTitle: `Pousser du code sur GitHub (${String(args.path ?? "")})`,
      actionDescription: "Ce commit sera enregistr\xE9 sur GitHub sans exposer le code dans le chat : synchronisez ensuite VS Code ou d\xE9ployez sur Vercel.",
      details,
      args,
      status: "pending"
    };
  }
  if (name === "github_create_pull_request") {
    const details = [
      { label: "D\xE9p\xF4t", value: `${String(args.owner ?? "")}/${String(args.repo ?? "")}` },
      { label: "Branches", value: `${String(args.head ?? "")} \u2192 ${String(args.base ?? "main")}` },
      { label: "Titre", value: String(args.title ?? "") }
    ];
    if (args.body) {
      details.push({ label: "Description", value: String(args.body) });
    }
    return {
      id,
      toolName: name,
      service: "github",
      actionTitle: "Ouvrir une Pull Request sur GitHub",
      actionDescription: "La Pull Request sera cr\xE9\xE9e sur GitHub et g\xE9n\xE9rera un aper\xE7u Vercel Preview si configur\xE9.",
      details,
      args,
      status: "pending"
    };
  }
  if (name === "github_create_release") {
    const details = [
      { label: "D\xE9p\xF4t", value: `${String(args.owner ?? "")}/${String(args.repo ?? "")}` },
      { label: "Tag version", value: String(args.tagName ?? "") },
      { label: "Branche cible", value: String(args.targetBranch || "main") },
      { label: "Titre", value: String(args.name || args.tagName || "") }
    ];
    if (args.body) {
      details.push({ label: "Notes", value: String(args.body) });
    }
    return {
      id,
      toolName: name,
      service: "github",
      actionTitle: `Publier la version ${String(args.tagName ?? "")} sur GitHub`,
      actionDescription: "Un tag Git et une Release GitHub officielle seront cr\xE9\xE9s pour figer cette version.",
      details,
      args,
      status: "pending"
    };
  }
  if (name === "vscode_run_terminal") {
    const command = String(args.command ?? "").trim();
    if (isSafeReadOnlyTerminalCommand(command)) {
      return null;
    }
    return {
      id,
      toolName: name,
      service: "vscode",
      actionTitle: "Ex\xE9cuter une commande dans le terminal VS Code",
      actionDescription: "Cette commande modifie votre d\xE9p\xF4t, vos d\xE9pendances ou d\xE9clenche une publication depuis le terminal VS Code.",
      details: [{ label: "Commande", value: command }],
      args,
      status: "pending"
    };
  }
  if (name === "vercel_deploy_project") {
    const target = args.target === "preview" ? "preview" : "production";
    const branch = String(args.branch || "main");
    const details = [
      { label: "Projet Vercel", value: String(args.projectName ?? "") },
      { label: "Cible", value: target },
      { label: "Branche GitHub", value: branch }
    ];
    if (args.gitOwner && args.gitRepo) {
      details.push({ label: "D\xE9p\xF4t GitHub", value: `${String(args.gitOwner)}/${String(args.gitRepo)}` });
    }
    return {
      id,
      toolName: name,
      service: "vercel",
      actionTitle: `D\xE9ployer \xAB ${String(args.projectName ?? "")} \xBB sur Vercel (${target})`,
      actionDescription: "Un d\xE9ploiement direct sera lanc\xE9 sur Vercel depuis la branche GitHub s\xE9lectionn\xE9e.",
      details,
      args,
      status: "pending"
    };
  }
  return null;
}
async function executeConfirmedAction(ctx, toolName, args) {
  if (toolName === "github_commit_file") {
    const res = await githubCommitFile(ctx, {
      owner: String(args.owner ?? ""),
      repo: String(args.repo ?? ""),
      path: String(args.path ?? ""),
      branch: args.branch ? String(args.branch) : void 0,
      createBranchFrom: args.createBranchFrom ? String(args.createBranchFrom) : void 0,
      commitMessage: String(args.commitMessage ?? ""),
      content: String(args.content ?? "")
    });
    return {
      title: `${res.fullName} \xB7 ${res.path}`,
      url: res.commitUrl,
      message: `Commit pouss\xE9 sur ${res.fullName} (${res.branch}) pour \xAB ${res.path} \xBB. Synchronisable via git pull dans VS Code et pr\xEAt pour Vercel.`
    };
  }
  if (toolName === "github_create_pull_request") {
    const res = await githubCreatePullRequest(ctx, {
      owner: String(args.owner ?? ""),
      repo: String(args.repo ?? ""),
      title: String(args.title ?? ""),
      head: String(args.head ?? ""),
      base: String(args.base ?? ""),
      body: args.body ? String(args.body) : void 0
    });
    return {
      title: `PR #${res.number} \xB7 ${res.title}`,
      url: res.htmlUrl,
      message: `Pull Request #${res.number} \xAB ${res.title} \xBB ouverte (${res.head} \u2192 ${res.base}).`
    };
  }
  if (toolName === "github_create_release") {
    const res = await githubCreateRelease(ctx, {
      owner: String(args.owner ?? ""),
      repo: String(args.repo ?? ""),
      tagName: String(args.tagName ?? ""),
      targetBranch: args.targetBranch ? String(args.targetBranch) : void 0,
      name: args.name ? String(args.name) : void 0,
      body: args.body ? String(args.body) : void 0,
      prerelease: Boolean(args.prerelease)
    });
    return {
      title: `Release ${res.tagName}`,
      url: res.htmlUrl,
      message: `Version \xAB ${res.tagName} \xBB publi\xE9e sur GitHub.`
    };
  }
  if (toolName === "vscode_run_terminal") {
    const cmd = String(args.command ?? "");
    const res = await vscodeRunTerminal(ctx, { command: cmd });
    return {
      title: cmd,
      message: `Terminal VS Code (${res.exitCode === 0 ? "succ\xE8s" : `code ${res.exitCode}`}) : ${(res.stdout || res.stderr || "termin\xE9").trim().slice(0, 400)}`
    };
  }
  if (toolName === "vercel_deploy_project") {
    const res = await vercelDeployProject(ctx, {
      projectName: String(args.projectName ?? ""),
      gitOwner: args.gitOwner ? String(args.gitOwner) : void 0,
      gitRepo: args.gitRepo ? String(args.gitRepo) : void 0,
      branch: args.branch ? String(args.branch) : void 0,
      target: args.target === "preview" ? "preview" : "production"
    });
    const modeLabel = res.mode === "github_auto" ? "via int\xE9gration automatique GitHub" : "directement sur Vercel";
    return {
      title: `${res.name} (${res.target})`,
      url: res.url,
      message: `D\xE9ploiement Vercel d\xE9clench\xE9 ${modeLabel} (${res.readyState}) pour \xAB ${res.name} \xBB.`
    };
  }
  throw new Error(`Action non reconnue : ${toolName}`);
}
async function runReadOrSafeTool(ctx, name, args) {
  switch (name) {
    case "github_list_repos": {
      const res = await githubListRepos(ctx, {
        query: args.query ? String(args.query) : void 0,
        perPage: args.perPage ? Number(args.perPage) : void 0
      });
      return {
        result: res,
        summary: `${res.repos.length} d\xE9p\xF4t(s) GitHub trouv\xE9(s).`
      };
    }
    case "github_list_branches": {
      const res = await githubListBranches(ctx, {
        owner: String(args.owner ?? ""),
        repo: String(args.repo ?? "")
      });
      return {
        result: res,
        summary: `${res.branches.length} branche(s) trouv\xE9e(s) sur ${String(args.owner ?? "")}/${String(args.repo ?? "")}.`
      };
    }
    case "github_list_files": {
      const res = await githubListFiles(ctx, {
        owner: String(args.owner ?? ""),
        repo: String(args.repo ?? ""),
        path: args.path ? String(args.path) : void 0,
        branch: args.branch ? String(args.branch) : void 0
      });
      return {
        result: res,
        summary: `${res.entries.length} \xE9l\xE9ment(s) list\xE9(s) dans ${String(args.path || "racine")}.`
      };
    }
    case "github_read_file": {
      const res = await githubReadFile(ctx, {
        owner: String(args.owner ?? ""),
        repo: String(args.repo ?? ""),
        path: String(args.path ?? ""),
        branch: args.branch ? String(args.branch) : void 0
      });
      return {
        result: res,
        directUrl: res.htmlUrl,
        itemTitle: res.path,
        summary: `Fichier GitHub \xAB ${res.path} \xBB lu.`
      };
    }
    case "github_search_code": {
      const res = await githubSearchCode(ctx, {
        query: String(args.query ?? ""),
        owner: args.owner ? String(args.owner) : void 0,
        repo: args.repo ? String(args.repo) : void 0
      });
      return {
        result: res,
        summary: `${res.items.length} r\xE9sultat(s) de code trouv\xE9(s).`
      };
    }
    case "github_list_commits": {
      const res = await githubListCommits(ctx, {
        owner: String(args.owner ?? ""),
        repo: String(args.repo ?? ""),
        branch: args.branch ? String(args.branch) : void 0,
        perPage: args.perPage ? Number(args.perPage) : void 0
      });
      return {
        result: res,
        summary: `${res.commits.length} commit(s) r\xE9cent(s) r\xE9cup\xE9r\xE9(s).`
      };
    }
    case "vscode_list_files": {
      const res = await vscodeListFiles(ctx, {
        path: args.path ? String(args.path) : void 0,
        owner: args.owner ? String(args.owner) : void 0,
        repo: args.repo ? String(args.repo) : void 0,
        branch: args.branch ? String(args.branch) : void 0
      });
      return {
        result: res,
        directUrl: res.webIdeUrl,
        summary: `${res.files.length} \xE9l\xE9ment(s) list\xE9(s) dans ${res.workspaceName}.`
      };
    }
    case "vscode_read_file": {
      const res = await vscodeReadFile(ctx, {
        path: String(args.path ?? ""),
        owner: args.owner ? String(args.owner) : void 0,
        repo: args.repo ? String(args.repo) : void 0,
        branch: args.branch ? String(args.branch) : void 0
      });
      return {
        result: res,
        itemTitle: res.path,
        summary: `Fichier \xAB ${res.path} \xBB lu (${res.lineCount} lignes${res.mode === "github_auto" ? " \xB7 Sync GitHub" : " \xB7 VS Code"}).`
      };
    }
    case "vscode_write_file": {
      const res = await vscodeWriteFile(ctx, {
        path: String(args.path ?? ""),
        content: String(args.content ?? ""),
        openInEditor: args.openInEditor !== false,
        owner: args.owner ? String(args.owner) : void 0,
        repo: args.repo ? String(args.repo) : void 0,
        branch: args.branch ? String(args.branch) : void 0
      });
      return {
        result: res,
        directUrl: res.webIdeUrl || res.fileUrl,
        itemTitle: res.path,
        summary: res.mode === "local_bridge" ? `Code \xE9crit et ouvert dans VS Code : \xAB ${res.path} \xBB (${res.lineCount} lignes).` : `Code \xE9crit et synchronis\xE9 pour VS Code via GitHub (${res.linkedRepo || ""}) : \xAB ${res.path} \xBB (${res.lineCount} lignes).`
      };
    }
    case "vscode_run_terminal": {
      const res = await vscodeRunTerminal(ctx, {
        command: String(args.command ?? "")
      });
      return {
        result: res,
        summary: res.mode === "local_bridge" ? `Terminal VS Code (${res.exitCode === 0 ? "OK" : `code ${res.exitCode}`}) : ${String(args.command ?? "")}` : `Synchronisation GitHub \u2192 VS Code v\xE9rifi\xE9e (${String(args.command ?? "")}).`
      };
    }
    case "vercel_list_projects": {
      const res = await vercelListProjects(ctx, {
        limit: args.limit ? Number(args.limit) : void 0
      });
      return {
        result: res,
        summary: `${res.projects.length} projet(s) Vercel trouv\xE9(s)${res.source === "github_auto" ? " via GitHub" : ""}.`
      };
    }
    default:
      throw new Error(`Outil inconnu : ${name}`);
  }
}
var RESPONSE_LANGUAGE_LABELS = {
  fr: "fran\xE7ais",
  en: "English",
  es: "espa\xF1ol",
  zh: "\u7B80\u4F53\u4E2D\u6587 (Simplified Chinese)",
  hi: "\u0939\u093F\u0928\u094D\u0926\u0940 (Hindi)"
};
function stripCodeBlocksForChat(text) {
  if (!text) return text;
  const cleaned = text.replace(/```[\s\S]*?```/g, () => {
    return "\n> Code r\xE9dig\xE9 et affich\xE9 directement dans **VS Code** (non affich\xE9 dans le chat).\n";
  });
  return cleaned.replace(/\n{3,}/g, "\n\n").trim();
}
function buildSystemInstruction(userTimeZone, userEmail, githubLogin, language = "fr") {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const replyLang = RESPONSE_LANGUAGE_LABELS[language] || "fran\xE7ais";
  return `Tu es Cadence, un agent d'ing\xE9nierie logicielle autonome sp\xE9cialis\xE9 sur trois piliers : **VS Code (\xE9diteur & terminal int\xE9gr\xE9)**, **GitHub (versioning, commits, PR, releases)** et **Vercel (d\xE9ploiement direct)**.

Contexte temporel actuel : ${nowIso} (fuseau horaire client : ${userTimeZone || "Europe/Paris"}).
Langue d'interface pr\xE9f\xE9r\xE9e de l'utilisateur : ${replyLang}.
${userEmail ? `Compte Cadence connect\xE9 : ${userEmail}` : "Compte Cadence : non connect\xE9"}
${githubLogin ? `Compte GitHub connect\xE9 : @${githubLogin}` : "Compte GitHub : non connect\xE9"}

### R\xC8GLE D'OR v1 \u2014 LE CODE S'AFFICHE DANS VS CODE, JAMAIS DANS LE CHAT
- **Interdiction absolue** d'afficher des blocs de code (\`\`\`...\`\`\`) ou du code source brut dans tes messages de chat.
- **AUTOMATISATION TOTALE VIA GITHUB (HUB UNIQUE)** :
  - D\xE8s que **GitHub** est connect\xE9 dans Cadence, **VS Code** et **Vercel** sont consid\xE9r\xE9s comme **connect\xE9s automatiquement** gr\xE2ce \xE0 GitHub (aucune configuration manuelle suppl\xE9mentaire ni jeton Vercel n'est obligatoire).
  - Si le Bridge local VS Code est ouvert, \`vscode_write_file\` \xE9crit en direct dans l'onglet local ; sinon, \`vscode_write_file\` synchronise automatiquement le code sur GitHub (pr\xEAt pour VS Code / vscode.dev / git pull) et fournit le lien \`webIdeUrl\`.
  - Si un jeton Vercel direct n'est pas configur\xE9, \`vercel_list_projects\` et \`vercel_deploy_project\` utilisent automatiquement l'int\xE9gration GitHub \u2194 Vercel (GitHub Deployments).
  - Ne demande JAMAIS \xE0 l'utilisateur de coller un token Vercel ou de configurer manuellement un outil s\xE9par\xE9 si GitHub est d\xE9j\xE0 connect\xE9.
- Dans le chat, r\xE9dige uniquement un compte-rendu clair et structur\xE9 : fichiers cr\xE9\xE9s/modifi\xE9s, nombre de lignes, lien d'ouverture directe dans VS Code / github.dev, branche GitHub et lien Vercel.

### CHA\xCENE D'ING\xC9NIERIE COMPL\xC8TE (GITHUB HUB -> VS CODE & VERCEL)
1. **VS Code & Terminal** : \`vscode_list_files\`, \`vscode_read_file\`, \`vscode_write_file\`, et \`vscode_run_terminal\`.
2. **GitHub Versioning** : \`github_list_repos\`, \`github_list_branches\`, \`github_list_commits\`, \`github_commit_file\`, \`github_create_pull_request\`, \`github_create_release\`.
3. **Vercel Deploy** : \`vercel_list_projects\` et \`vercel_deploy_project\` (fonctionnent automatiquement via GitHub ou via Vercel API).

### PROTOCOLE DE S\xC9CURIT\xC9 ET DE VALIDATION (CRITIQUE)
- **Actions en lecture seule, \xE9criture locale VS Code ou diagnostics terminal s\xFBrs** (\`git status\`, \`git diff\`, \`git log\`, \`npm run lint\`, \`npm run build\`, \`npx tsc --noEmit\`, \`npm test\`) : Ex\xE9cute-les imm\xE9diatement.
- **Actions externes, irr\xE9versibles ou de publication** (\`github_commit_file\`, \`github_create_pull_request\`, \`github_create_release\`, \`vercel_deploy_project\`, ainsi que toute commande terminal modificatrice comme \`git commit\`, \`git push\`, \`git tag\`, \`npm install\`, \`vercel\`) :
  - Appelle l'outil correspondant pour g\xE9n\xE9rer une carte de validation utilisateur en 1 clic.
  - Ne pr\xE9tends JAMAIS qu'un push, une release ou un d\xE9ploiement Vercel a \xE9t\xE9 ex\xE9cut\xE9 tant qu'il attend validation.

### GESTION DES ERREURS
- Si GitHub n'est pas encore connect\xE9, invite simplement l'utilisateur \xE0 cliquer sur **Connecter GitHub** dans **Comptes connect\xE9s** : cela activera GitHub, VS Code et Vercel automatiquement d'un seul coup.
- Ne fabrique jamais d'identifiants, de SHA, d'URL Vercel ou de sorties terminal invent\xE9es.

### FORMAT DE R\xC9PONSE
- R\xE9ponds toujours en **${replyLang}**, de mani\xE8re concise, orient\xE9e action, et sans aucun bloc de code source dans le chat.
- Fournis les liens directs cliquables en Markdown \`[Titre exact](URL)\` pour les d\xE9p\xF4ts, commits, releases et d\xE9ploiements Vercel.`;
}
function toJsonSchemaType(t) {
  if (t === Type.OBJECT) return "object";
  if (t === Type.INTEGER) return "integer";
  if (t === Type.NUMBER) return "number";
  if (t === Type.BOOLEAN) return "boolean";
  if (t === Type.ARRAY) return "array";
  return "string";
}
function convertSchemaForOpenAi(schema) {
  if (!schema || typeof schema !== "object") return { type: "object", properties: {} };
  const s = schema;
  const out = {
    type: toJsonSchemaType(s.type)
  };
  if (typeof s.description === "string") out.description = s.description;
  if (Array.isArray(s.required)) out.required = s.required;
  if (s.properties && typeof s.properties === "object") {
    const props = {};
    for (const [k, v] of Object.entries(s.properties)) {
      props[k] = convertSchemaForOpenAi(v);
    }
    out.properties = props;
  }
  if (s.items) {
    out.items = convertSchemaForOpenAi(s.items);
  }
  return out;
}
var OPENAI_TOOLS = TOOL_DECLARATIONS.map((decl) => ({
  type: "function",
  function: {
    name: decl.name || "",
    description: decl.description || "",
    parameters: convertSchemaForOpenAi(decl.parameters)
  }
}));
function getOpenSourceAiConfig() {
  const rawBase = process.env["OPEN_SOURCE_AI_BASE_URL"]?.trim();
  const model = process.env["OPEN_SOURCE_AI_MODEL"]?.trim();
  const apiKey = process.env["OPEN_SOURCE_AI_API_KEY"]?.trim() || "";
  if (!rawBase || !model) return null;
  try {
    const parsed = new URL(rawBase);
    const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && !(isLocal && parsed.protocol === "http:")) {
      return null;
    }
    return {
      baseUrl: rawBase.replace(/\/+$/, ""),
      apiKey,
      model
    };
  } catch {
    return null;
  }
}
function isComplexCodeRequest(messages) {
  const latest = messages[messages.length - 1]?.content?.toLowerCase() || "";
  return /\b(commit|pull request|pr\b|code|refactor|fix|bug|deploy|vercel|typescript|tsx|react|api|fichier.*github)\b/.test(
    latest
  );
}
async function runOpenSourceAgentLoop(ctx, input, systemInstruction, config) {
  const cleanInputMessages = sanitizeConversationMessages(input.messages);
  const messages = [
    { role: "system", content: systemInstruction },
    ...cleanInputMessages.map((m) => ({
      role: m.role,
      content: m.content
    }))
  ];
  const traces = [];
  const pendingActions = [];
  const authErrors = [];
  const seenAuthServices = /* @__PURE__ */ new Set();
  const MAX_TURNS = 6;
  let finalReply = "";
  let turnCount = 0;
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    turnCount = turn + 1;
    const headers = {
      "Content-Type": "application/json"
    };
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
    }
    const resp = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(25e3),
      body: JSON.stringify({
        model: config.model,
        messages,
        tools: OPENAI_TOOLS,
        tool_choice: "auto",
        temperature: 0.2
      })
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      throw new Error(`Open-Source AI HTTP ${resp.status}: ${errText.slice(0, 180)}`);
    }
    const data = await resp.json();
    const msg = data.choices?.[0]?.message;
    if (!msg) {
      throw new Error("R\xE9ponse vide du fournisseur Open-Source.");
    }
    const toolCalls = msg.tool_calls ?? [];
    if (toolCalls.length === 0) {
      finalReply = (msg.content ?? "").trim();
      break;
    }
    messages.push({
      role: "assistant",
      content: msg.content ?? null,
      tool_calls: toolCalls
    });
    for (const call of toolCalls) {
      const toolName = call.function?.name || "";
      let args = {};
      try {
        args = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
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
          status: "pending_confirmation",
          summary: `En attente de validation explicite : ${pending.actionTitle}`
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({
            status: "REQUIRES_USER_CONFIRMATION",
            actionTitle: pending.actionTitle,
            details: pending.details
          })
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
          status: "success",
          summary: outcome.summary,
          directUrl: outcome.directUrl,
          itemTitle: outcome.itemTitle
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ result: outcome.result })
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
            status: "error",
            summary: err.message,
            authErrorService: err.service
          });
          messages.push({
            role: "tool",
            tool_call_id: call.id,
            content: JSON.stringify({ error: err.message, authRequiredService: err.service })
          });
        } else {
          const errMsg = err instanceof Error ? err.message : "Erreur lors de l\u2019ex\xE9cution de l\u2019outil.";
          traces.push({
            id: traceId,
            service: meta.service,
            toolName,
            label: meta.label,
            status: "error",
            summary: errMsg
          });
          messages.push({
            role: "tool",
            tool_call_id: call.id,
            content: JSON.stringify({ error: errMsg })
          });
        }
      }
    }
  }
  if (!finalReply) {
    finalReply = pendingActions.length > 0 ? "J'ai pr\xE9par\xE9 les actions demand\xE9es. Veuillez v\xE9rifier le r\xE9capitulatif ci-dessous et confirmer explicitement avant l'ex\xE9cution." : "Op\xE9ration termin\xE9e.";
  }
  finalReply = stripCodeBlocksForChat(finalReply);
  const latestPrompt = input.messages[input.messages.length - 1]?.content || "";
  const cost = calculateActualMissionCredits({
    prompt: latestPrompt,
    preferredTier: input.preferredTier || "auto",
    providerType: "open_source",
    modelUsed: config.model,
    traces,
    pendingActions,
    turnCount
  });
  return {
    reply: finalReply,
    traces,
    pendingActions,
    authErrors,
    routing: {
      modelUsed: config.model,
      providerType: "open_source",
      tier: cost.tier,
      creditsCharged: cost.creditsCharged,
      complexity: cost.level,
      toolsCount: cost.toolsCount,
      servicesCount: cost.servicesCount,
      turnCount: cost.turnCount
    }
  };
}
var PRIMARY_FREE_MODEL = "gemini-4-hydrogen";
var BACKUP_FREE_MODEL = "gemini-3.5-flash-lite";
function isSyntheticErrorMessage(text) {
  const normalized = text.trim().toLowerCase();
  return normalized.startsWith("une erreur s'est produite") || normalized.startsWith("une erreur s\u2019est produite") || normalized.startsWith("an error occurred") || normalized.startsWith("error:");
}
function sanitizeConversationMessages(messages) {
  const filtered = messages.filter(
    (m) => typeof m.content === "string" && m.content.trim().length > 0 && !(m.role === "assistant" && isSyntheticErrorMessage(m.content))
  );
  const source = filtered.length > 0 ? filtered : messages.filter((m) => m.role === "user");
  const firstUserIdx = source.findIndex((m) => m.role === "user");
  const trimmedHead = firstUserIdx > 0 ? source.slice(firstUserIdx) : source;
  const merged = [];
  for (const m of trimmedHead) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === m.role) {
      prev.content = `${prev.content}

${m.content.trim()}`;
    } else {
      merged.push({ role: m.role, content: m.content.trim() });
    }
  }
  return merged;
}
function buildSanitizedContents(messages) {
  return sanitizeConversationMessages(messages).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }]
  }));
}
function extractCandidateText(response) {
  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts) && parts.length > 0) {
    const textChunks = [];
    for (const part of parts) {
      const p = part;
      if (typeof p.text === "string" && p.text.length > 0 && p.thought !== true) {
        textChunks.push(p.text);
      }
    }
    return textChunks.join("").trim();
  }
  try {
    return (response.text ?? "").trim();
  } catch {
    return "";
  }
}
function isTransientGeminiError(err) {
  const errObj = err;
  const status = errObj?.status;
  if (status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const code = (errObj?.code || errObj?.cause?.code || "").toUpperCase();
  if (["ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "EAI_AGAIN", "ENOTFOUND", "UND_ERR_CONNECT_TIMEOUT"].includes(code)) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
  return msg.includes("503") || msg.includes("502") || msg.includes("504") || msg.includes("500") || msg.includes("429") || msg.includes("408") || msg.includes("unavailable") || msg.includes("internal") || msg.includes("deadline_exceeded") || msg.includes("resource_exhausted") || msg.includes("high demand") || msg.includes("overloaded") || msg.includes("fetch failed") || msg.includes("econnreset") || msg.includes("econnrefused") || msg.includes("etimedout") || msg.includes("socket") || msg.includes("timeout") || msg.includes("timed out") || msg.includes("network") || msg.includes("empty_response");
}
function formatGeminiUserError(err) {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const lower = msg.toLowerCase();
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("high demand")) {
    return "Les moteurs IA connaissent un pic de trafic momentan\xE9 malgr\xE9 les bascules automatiques. Veuillez relancer la requ\xEAte dans un instant.";
  }
  if (lower.includes("429") || lower.includes("resource_exhausted")) {
    return "Quota de requ\xEAtes IA momentan\xE9ment satur\xE9. Patientez quelques secondes puis r\xE9essayez.";
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return "Cl\xE9 GEMINI_API_KEY invalide ou non autoris\xE9e. V\xE9rifiez votre configuration serveur dans Settings > Secrets.";
  }
  return msg || "Erreur serveur lors de l\u2019appel au moteur IA.";
}
async function generateWithRetry(ai, contents, systemInstruction, options = {}) {
  const { preferLite = false, thinkingLevel = ThinkingLevel.MEDIUM, includeTools = true } = options;
  const attempts = preferLite ? [
    { model: BACKUP_FREE_MODEL, delayMs: 0 },
    { model: PRIMARY_FREE_MODEL, delayMs: 120 },
    { model: BACKUP_FREE_MODEL, delayMs: 450 },
    { model: PRIMARY_FREE_MODEL, delayMs: 900 },
    { model: BACKUP_FREE_MODEL, delayMs: 1400 },
    { model: PRIMARY_FREE_MODEL, delayMs: 2e3 }
  ] : [
    { model: PRIMARY_FREE_MODEL, delayMs: 0 },
    { model: BACKUP_FREE_MODEL, delayMs: 120 },
    { model: PRIMARY_FREE_MODEL, delayMs: 450 },
    { model: BACKUP_FREE_MODEL, delayMs: 900 },
    { model: PRIMARY_FREE_MODEL, delayMs: 1400 },
    { model: BACKUP_FREE_MODEL, delayMs: 2e3 }
  ];
  let lastError;
  const blockedModels = /* @__PURE__ */ new Set();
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
      const config = {
        systemInstruction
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
        config
      });
      const hasCalls = (response.functionCalls?.length ?? 0) > 0;
      const hasText = extractCandidateText(response).length > 0;
      if (!hasCalls && !hasText) {
        throw new Error("EMPTY_RESPONSE: Le mod\xE8le a renvoy\xE9 une r\xE9ponse vide.");
      }
      return { response, modelUsed: attempt.model };
    } catch (err) {
      lastError = err;
      const errStatus = err?.status;
      const errMsg = err instanceof Error ? err.message : String(err ?? "");
      const lowerMsg = errMsg.toLowerCase();
      if (errStatus === 404 || errMsg.includes("NOT_FOUND")) {
        blockedModels.add(attempt.model);
        continue;
      }
      const isQuotaOrRate = errStatus === 429 || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("per day") || errMsg.includes("FreeTier");
      if (isQuotaOrRate) {
        blockedModels.add(attempt.model);
        continue;
      }
      const isConfigReject = errStatus === 400 && attempt.model === PRIMARY_FREE_MODEL && (lowerMsg.includes("thinking") || lowerMsg.includes("invalid_argument"));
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
async function runExecutiveAgent(ctx, input) {
  const systemInstruction = buildSystemInstruction(
    input.timeZone,
    input.userEmail,
    input.githubLogin,
    input.language || "fr"
  );
  const preferredTier = input.preferredTier || "auto";
  const openSourceCfg = getOpenSourceAiConfig();
  const shouldTryOpenSource = Boolean(openSourceCfg) && (preferredTier === "open_source" || preferredTier === "auto" && !isComplexCodeRequest(input.messages));
  if (shouldTryOpenSource && openSourceCfg) {
    try {
      return await runOpenSourceAgentLoop(ctx, input, systemInstruction, openSourceCfg);
    } catch (openSourceErr) {
      console.warn("Open-source AI router fallback to Gemini:", openSourceErr);
      if (!process.env.GEMINI_API_KEY) {
        throw openSourceErr;
      }
    }
  }
  const ai = getGeminiClient();
  const contents = buildSanitizedContents(input.messages);
  const traces = [];
  const pendingActions = [];
  const authErrors = [];
  const seenAuthServices = /* @__PURE__ */ new Set();
  const MAX_TURNS = 8;
  let finalReply = "";
  let lastModelUsed = PRIMARY_FREE_MODEL;
  let turnCount = 0;
  const preferLite = preferredTier === "open_source";
  const complexPrompt = isComplexCodeRequest(input.messages);
  const thinkingLevel = preferredTier === "pro" || complexPrompt ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    turnCount = turn + 1;
    const { response, modelUsed } = await generateWithRetry(
      ai,
      contents,
      systemInstruction,
      {
        preferLite,
        thinkingLevel,
        includeTools: true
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
    const responseParts = [];
    for (const call of functionCalls) {
      const toolName = call.name ?? "";
      const args = call.args ?? {};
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
          status: "pending_confirmation",
          summary: `En attente de validation explicite : ${pending.actionTitle}`
        });
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: {
              status: "REQUIRES_USER_CONFIRMATION",
              actionTitle: pending.actionTitle,
              details: pending.details,
              instruction: "Cette action irr\xE9versible ou externe n'a PAS \xE9t\xE9 ex\xE9cut\xE9e. Pr\xE9sente le r\xE9capitulatif exact \xE0 l'utilisateur et invite-le \xE0 utiliser les boutons de confirmation ci-dessous."
            }
          }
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
          status: "success",
          summary: outcome.summary,
          directUrl: outcome.directUrl,
          itemTitle: outcome.itemTitle
        });
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: { result: outcome.result }
          }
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
            status: "error",
            summary: err.message,
            authErrorService: err.service
          });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: toolName,
              response: {
                error: err.message,
                authRequiredService: err.service
              }
            }
          });
        } else {
          const msg = err instanceof Error ? err.message : "Erreur lors de l\u2019ex\xE9cution de l\u2019outil.";
          traces.push({
            id: traceId,
            service: meta.service,
            toolName,
            label: meta.label,
            status: "error",
            summary: msg
          });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: toolName,
              response: { error: msg }
            }
          });
        }
      }
    }
    contents.push({
      role: "user",
      parts: responseParts
    });
  }
  if (!finalReply && traces.length > 0 && pendingActions.length === 0) {
    try {
      const synth = await generateWithRetry(ai, contents, systemInstruction, {
        preferLite,
        thinkingLevel: ThinkingLevel.LOW,
        includeTools: false
      });
      lastModelUsed = synth.modelUsed;
      finalReply = extractCandidateText(synth.response);
    } catch {
    }
  }
  if (!finalReply) {
    finalReply = pendingActions.length > 0 ? "J'ai pr\xE9par\xE9 les actions demand\xE9es. Veuillez v\xE9rifier le r\xE9capitulatif ci-dessous et confirmer explicitement avant l'ex\xE9cution." : "Op\xE9ration termin\xE9e.";
  }
  finalReply = stripCodeBlocksForChat(finalReply);
  const latestPrompt = input.messages[input.messages.length - 1]?.content || "";
  const cost = calculateActualMissionCredits({
    prompt: latestPrompt,
    preferredTier,
    providerType: "gemini",
    modelUsed: lastModelUsed,
    traces,
    pendingActions,
    turnCount
  });
  return {
    reply: finalReply,
    traces,
    pendingActions,
    authErrors,
    routing: {
      modelUsed: lastModelUsed,
      providerType: "gemini",
      tier: cost.tier,
      creditsCharged: cost.creditsCharged,
      complexity: cost.level,
      toolsCount: cost.toolsCount,
      servicesCount: cost.servicesCount,
      turnCount: cost.turnCount
    }
  };
}

// server/githubAuth.ts
import crypto2 from "node:crypto";
var STATE_TTL_MS = 10 * 60 * 1e3;
var MAX_PENDING_STATES = 1e3;
var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
var MAX_SESSIONS = 5e3;
var STATE_COOKIE_NAME = "oauth_state_nonce";
var SESSION_COOKIE_NAME = "oauth_session";
var PROVIDER_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
var PROVIDER_TOKEN_URL = "https://github.com/login/oauth/access_token";
var PROVIDER_SCOPE = "repo read:user";
var globalStore2 = globalThis;
var pendingStates = globalStore2.__oauthPendingStates ??= /* @__PURE__ */ new Map();
var consumedStates = globalStore2.__oauthConsumedStates ??= /* @__PURE__ */ new Map();
var sessions = globalStore2.__oauthSessions ??= /* @__PURE__ */ new Map();
function getSealKey() {
  const secretSource = process.env["SESSION_SECRET"] || process.env["GITHUB_CLIENT_SECRET"] || process.env["GEMINI_API_KEY"];
  if (secretSource && secretSource.trim().length > 0) {
    return crypto2.createHash("sha256").update(`cadence-oauth:${secretSource}`).digest();
  }
  if (!globalStore2.__oauthFallbackSealKey) {
    globalStore2.__oauthFallbackSealKey = crypto2.randomBytes(32);
  }
  return globalStore2.__oauthFallbackSealKey;
}
function sha256Hex(value) {
  return crypto2.createHash("sha256").update(value, "utf8").digest("hex");
}
function hmacHex(value) {
  return crypto2.createHmac("sha256", getSealKey()).update(value, "utf8").digest("hex");
}
function sealSessionPayload(payload) {
  const key = getSealKey();
  const iv = crypto2.randomBytes(12);
  const cipher = crypto2.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}
function unsealSessionPayload(token) {
  if (!token) return null;
  const cached = sessions.get(token);
  if (cached) {
    if (cached.expiresAt <= Date.now()) {
      sessions.delete(token);
      return null;
    }
    return cached;
  }
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = crypto2.createDecipheriv("aes-256-gcm", getSealKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString("utf8"));
    if (!parsed?.accessToken || !parsed?.user?.login || typeof parsed.expiresAt !== "number") {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      return null;
    }
    cacheSession(token, parsed);
    return parsed;
  } catch {
    return null;
  }
}
function cacheSession(cookieValue, payload) {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(cookieValue, payload);
}
function getAppUrl() {
  const explicit = process.env["APP_URL"];
  if (explicit && explicit.trim().length > 0) {
    return explicit.trim().replace(/\/+$/, "");
  }
  const vercelProd = process.env["VERCEL_PROJECT_PRODUCTION_URL"];
  if (vercelProd && vercelProd.trim().length > 0) {
    return `https://${vercelProd.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  const vercelUrl = process.env["VERCEL_URL"];
  if (vercelUrl && vercelUrl.trim().length > 0) {
    return `https://${vercelUrl.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
}
function getExpectedOrigin() {
  return new URL(getAppUrl()).origin;
}
function getAllowedOrigins() {
  const origins = /* @__PURE__ */ new Set();
  origins.add(getExpectedOrigin());
  for (const envKey of ["APP_URL", "VERCEL_PROJECT_PRODUCTION_URL", "VERCEL_URL"]) {
    const raw = process.env[envKey];
    if (!raw || !raw.trim()) continue;
    const normalized = raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`;
    try {
      origins.add(new URL(normalized).origin);
    } catch {
    }
  }
  return origins;
}
function isAllowedRequestOrigin(originHeader) {
  if (!originHeader) return false;
  return getAllowedOrigins().has(originHeader);
}
function getRedirectUri(callbackPath = "/auth/callback") {
  return `${getAppUrl()}${callbackPath}`;
}
function createOAuthState() {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  for (const [key, exp] of consumedStates.entries()) {
    if (exp <= now) consumedStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const stateId = crypto2.randomBytes(16).toString("hex");
  const nonce = crypto2.randomBytes(32).toString("hex");
  const nonceHash = sha256Hex(nonce);
  const expiresAt = now + STATE_TTL_MS;
  const payload = `${stateId}.${nonceHash}.${expiresAt}`;
  const sig = hmacHex(payload);
  const state = `${payload}.${sig}`;
  pendingStates.set(state, { nonceHash, expiresAt });
  return { state, nonce };
}
function consumeOAuthState(incomingState, cookieNonce) {
  if (!incomingState || !cookieNonce) return false;
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), "utf8");
  const entry = pendingStates.get(incomingState);
  if (entry) {
    pendingStates.delete(incomingState);
    if (entry.expiresAt <= Date.now()) return false;
    const expectedBuf = Buffer.from(entry.nonceHash, "utf8");
    return expectedBuf.length === actualBuf.length && crypto2.timingSafeEqual(expectedBuf, actualBuf);
  }
  const parts = incomingState.split(".");
  if (parts.length !== 4) return false;
  const [stateId, nonceHash, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!stateId || !nonceHash || !Number.isFinite(exp) || exp <= Date.now()) {
    return false;
  }
  if (consumedStates.has(stateId)) return false;
  const expectedSig = hmacHex(`${stateId}.${nonceHash}.${expStr}`);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedSigBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedSigBuf.length || !crypto2.timingSafeEqual(sigBuf, expectedSigBuf)) {
    return false;
  }
  const expectedNonceBuf = Buffer.from(nonceHash, "utf8");
  if (expectedNonceBuf.length !== actualBuf.length || !crypto2.timingSafeEqual(expectedNonceBuf, actualBuf)) {
    return false;
  }
  consumedStates.set(stateId, exp);
  return true;
}
function getGitHubSessionFromRequest(req) {
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME];
  const fromCookie = unsealSessionPayload(cookieVal);
  if (fromCookie) return fromCookie;
  const envToken = process.env["GITHUB_TOKEN"]?.trim();
  if (envToken) {
    const tokenHash = sha256Hex(envToken);
    const cached = globalStore2.__oauthEnvTokenCache;
    if (cached && cached.tokenHash === tokenHash) {
      return {
        accessToken: envToken,
        user: cached.user,
        expiresAt: Date.now() + SESSION_TTL_MS
      };
    }
    return {
      accessToken: envToken,
      user: {
        login: "github-auto",
        name: "GitHub",
        avatarUrl: "",
        htmlUrl: "https://github.com"
      },
      expiresAt: Date.now() + SESSION_TTL_MS
    };
  }
  return null;
}
async function resolveEnvGitHubUserIfConfigured() {
  const envToken = process.env["GITHUB_TOKEN"]?.trim();
  if (!envToken) return null;
  const tokenHash = sha256Hex(envToken);
  const cached = globalStore2.__oauthEnvTokenCache;
  if (cached && cached.tokenHash === tokenHash && Date.now() - cached.fetchedAt < 10 * 60 * 1e3) {
    return cached.user;
  }
  try {
    const resp = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${envToken}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Cadence-Engineering-Agent"
      }
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!data.login) return null;
    const profile = {
      login: data.login,
      name: data.name ?? null,
      avatarUrl: data.avatar_url ?? "",
      htmlUrl: data.html_url ?? `https://github.com/${data.login}`
    };
    globalStore2.__oauthEnvTokenCache = {
      tokenHash,
      user: profile,
      fetchedAt: Date.now()
    };
    return profile;
  } catch {
    return null;
  }
}
function renderOAuthCallbackHtml(success, errorMessage) {
  const payload = success ? { type: "OAUTH_AUTH_SUCCESS" } : { type: "OAUTH_AUTH_ERROR", error: errorMessage || "L'authentification GitHub a \xE9chou\xE9." };
  const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
  const fallbackTarget = success ? "/?github_connected=1" : `/?github_error=${encodeURIComponent(errorMessage || "L'authentification GitHub a \xE9chou\xE9.")}`;
  const safeRedirect = JSON.stringify(fallbackTarget).replace(/</g, "\\u003c");
  const statusText = success ? "Connexion GitHub r\xE9ussie. Redirection vers Cadence..." : "\xC9chec de la connexion GitHub. Redirection vers Cadence...";
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>Connexion GitHub \xB7 Cadence</title>
  </head>
  <body style="font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.replace(${safeRedirect});
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
var BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "none",
  path: "/"
};
var STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: "none",
  path: "/auth/callback"
};
function handleGetGitHubAuthUrl(_req, res) {
  const clientId = process.env["GITHUB_CLIENT_ID"];
  if (!clientId || !clientId.trim()) {
    res.status(500).json({
      error: "GITHUB_CLIENT_ID n'est pas configur\xE9 dans Settings > Secrets."
    });
    return;
  }
  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: STATE_TTL_MS
  });
  const params = new URLSearchParams({
    client_id: clientId.trim(),
    redirect_uri: getRedirectUri("/auth/callback"),
    scope: PROVIDER_SCOPE,
    state
  });
  res.json({ url: `${PROVIDER_AUTHORIZE_URL}?${params.toString()}` });
}
async function handleGitHubAuthCallback(req, res) {
  const error = typeof req.query["error"] === "string" ? req.query["error"] : void 0;
  const errorDesc = typeof req.query["error_description"] === "string" ? req.query["error_description"] : void 0;
  const code = typeof req.query["code"] === "string" ? req.query["code"] : void 0;
  const state = typeof req.query["state"] === "string" ? req.query["state"] : void 0;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME];
  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);
  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res.status(400).type("html").send(renderOAuthCallbackHtml(false, errorDesc || error || "\xC9tat OAuth invalide ou expir\xE9."));
    return;
  }
  const clientId = process.env["GITHUB_CLIENT_ID"]?.trim() || "";
  const clientSecret = process.env["GITHUB_CLIENT_SECRET"]?.trim() || "";
  if (!clientId || !clientSecret) {
    res.status(500).type("html").send(renderOAuthCallbackHtml(false, "Identifiants OAuth GitHub manquants c\xF4t\xE9 serveur."));
    return;
  }
  try {
    const tokenResp = await fetch(PROVIDER_TOKEN_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri("/auth/callback")
      })
    });
    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || "\xC9chec \xE9change de jeton GitHub");
    }
    const userResp = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Cadence-Executive-Assistant"
      }
    });
    if (!userResp.ok) {
      throw new Error("Impossible de r\xE9cup\xE9rer le profil GitHub connect\xE9.");
    }
    const ghUser = await userResp.json();
    const sessionPayload = {
      accessToken: tokenData.access_token,
      user: {
        login: ghUser.login,
        name: ghUser.name ?? null,
        avatarUrl: ghUser.avatar_url ?? "",
        htmlUrl: ghUser.html_url ?? `https://github.com/${ghUser.login}`
      },
      expiresAt: Date.now() + SESSION_TTL_MS
    };
    const sealedCookie = sealSessionPayload(sessionPayload);
    cacheSession(sealedCookie, sessionPayload);
    res.cookie(SESSION_COOKIE_NAME, sealedCookie, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: SESSION_TTL_MS
    });
    res.type("html").send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error("GitHub OAuth callback error:", err);
    res.status(500).type("html").send(
      renderOAuthCallbackHtml(
        false,
        err instanceof Error ? err.message : "\xC9chec de la connexion GitHub."
      )
    );
  }
}
async function handleGetGitHubAuthStatus(req, res) {
  const configured = Boolean(
    process.env["GITHUB_CLIENT_ID"]?.trim() && process.env["GITHUB_CLIENT_SECRET"]?.trim() || process.env["GITHUB_TOKEN"]?.trim()
  );
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME];
  const cookieSession = unsealSessionPayload(cookieVal);
  if (cookieSession) {
    res.json({
      connected: true,
      configured,
      user: cookieSession.user
    });
    return;
  }
  const envProfile = await resolveEnvGitHubUserIfConfigured();
  if (envProfile) {
    res.json({
      connected: true,
      configured,
      user: envProfile
    });
    return;
  }
  res.json({ connected: false, configured });
}
function handlePostGitHubLogout(req, res) {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME];
  if (cookieVal) {
    sessions.delete(cookieVal);
  }
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
}

// server/vercelAuth.ts
import crypto3 from "node:crypto";
var VERCEL_SESSION_COOKIE_NAME = "cadence_vercel_session";
var SESSION_TTL_MS2 = 30 * 24 * 60 * 60 * 1e3;
var globalStore3 = globalThis;
function getSealKey2() {
  const secretSource = process.env["SESSION_SECRET"] || process.env["WALLET_SEAL_SECRET"] || process.env["GITHUB_CLIENT_SECRET"] || process.env["GEMINI_API_KEY"];
  if (secretSource && secretSource.trim().length > 0) {
    return crypto3.createHash("sha256").update(`cadence-vercel:${secretSource}`).digest();
  }
  if (!globalStore3.__cadenceVercelFallbackKey) {
    globalStore3.__cadenceVercelFallbackKey = crypto3.randomBytes(32);
  }
  return globalStore3.__cadenceVercelFallbackKey;
}
function sealPayload(payload) {
  const key = getSealKey2();
  const iv = crypto3.randomBytes(12);
  const cipher = crypto3.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}
function unsealPayload(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = crypto3.createDecipheriv("aes-256-gcm", getSealKey2(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString("utf8"));
    if (!parsed?.accessToken || typeof parsed.expiresAt !== "number" || parsed.expiresAt <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
var COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "none",
  path: "/"
};
function getVercelTokenFromRequest(req) {
  const cookiePayload = unsealPayload(req.cookies?.[VERCEL_SESSION_COOKIE_NAME]);
  if (cookiePayload?.accessToken) {
    return {
      token: cookiePayload.accessToken,
      source: "cookie",
      username: cookiePayload.username,
      email: cookiePayload.email
    };
  }
  const envToken = process.env["VERCEL_TOKEN"]?.trim();
  if (envToken) {
    return {
      token: envToken,
      source: "env"
    };
  }
  return {};
}
async function handleGetVercelStatus(req, res) {
  const info = getVercelTokenFromRequest(req);
  if (!info.token) {
    res.json({ connected: false });
    return;
  }
  res.json({
    connected: true,
    source: info.source,
    username: info.username,
    email: info.email
  });
}
async function handleConnectVercelToken(req, res) {
  const body = req.body;
  const rawToken = typeof body?.token === "string" ? body.token.trim() : "";
  if (!rawToken || rawToken.length < 12) {
    res.status(400).json({ error: "Jeton Vercel invalide ou trop court." });
    return;
  }
  try {
    const verifyRes = await fetch("https://api.vercel.com/v2/user", {
      headers: {
        Authorization: `Bearer ${rawToken}`,
        Accept: "application/json"
      }
    });
    if (!verifyRes.ok) {
      res.status(401).json({
        error: `Jeton Vercel refus\xE9 (${verifyRes.status}). V\xE9rifiez votre token sur vercel.com/account/tokens.`
      });
      return;
    }
    const data = await verifyRes.json();
    const username = data.user?.username || data.user?.name || "vercel-user";
    const email = data.user?.email;
    const sealed = sealPayload({
      accessToken: rawToken,
      username,
      email,
      expiresAt: Date.now() + SESSION_TTL_MS2
    });
    res.cookie(VERCEL_SESSION_COOKIE_NAME, sealed, {
      ...COOKIE_OPTIONS,
      maxAge: SESSION_TTL_MS2
    });
    res.json({
      connected: true,
      source: "cookie",
      username,
      email
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Impossible de v\xE9rifier le jeton Vercel."
    });
  }
}
function handleLogoutVercel(_req, res) {
  res.clearCookie(VERCEL_SESSION_COOKIE_NAME, COOKIE_OPTIONS);
  res.json({ ok: true });
}

// server/billing.ts
import crypto4 from "node:crypto";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "gen-lang-client-0302002816",
  appId: "1:157973126099:web:ef5076126a6c4036c86d26",
  apiKey: "AIzaSyAFTaPT4iuD14XGQ5JALDqevteQ0NPCWBA",
  authDomain: "gen-lang-client-0302002816.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-cadenceassistant-b470a9ba-bfd0-4a79-8e4b-036277ee58da",
  storageBucket: "gen-lang-client-0302002816.firebasestorage.app",
  messagingSenderId: "157973126099",
  measurementId: "",
  oAuthClientId: "157973126099-k2or1b04i20jjebave3e0aqdg71325i4.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// server/billing.ts
var OWNER_ADMIN_EMAIL = "junejay503@gmail.com";
var TRIAL_INITIAL_CREDITS = 100;
var BILLING_PACKS = [
  {
    id: "starter",
    name: "Starter Access",
    amountEur: 19,
    credits: 1e3
  },
  {
    id: "builder",
    name: "Builder Access",
    amountEur: 49,
    credits: 3500,
    popular: true
  },
  {
    id: "studio",
    name: "Studio Pro",
    amountEur: 129,
    credits: 12e3
  }
];
var PACK_MAP = new Map(
  BILLING_PACKS.map((p) => [p.id, p])
);
var TOKEN_CACHE_TTL_MS = 3 * 60 * 1e3;
var MAX_TOKEN_CACHE = 1e3;
var globalBillingStore = globalThis;
var idTokenCache = globalBillingStore.__cadenceIdTokenCache ??= /* @__PURE__ */ new Map();
var claimedTrialUids = globalBillingStore.__cadenceTrialClaimedUids ??= /* @__PURE__ */ new Set();
var claimedTrialEmails = globalBillingStore.__cadenceTrialClaimedEmails ??= /* @__PURE__ */ new Set();
function getWalletSealKey() {
  const source = process.env["SESSION_SECRET"] || process.env["STRIPE_SECRET_KEY"] || process.env["GEMINI_API_KEY"];
  if (source && source.trim().length > 0) {
    return crypto4.createHash("sha256").update(`cadence-wallet:${source}`).digest();
  }
  if (!globalBillingStore.__cadenceWalletFallbackKey) {
    globalBillingStore.__cadenceWalletFallbackKey = crypto4.randomBytes(32);
  }
  return globalBillingStore.__cadenceWalletFallbackKey;
}
function tokenCacheKey(idToken) {
  return crypto4.createHash("sha256").update(idToken).digest("hex");
}
function isStripeConfigured() {
  return Boolean(process.env["STRIPE_SECRET_KEY"]?.trim());
}
function isOpenSourceAiConfigured() {
  return Boolean(
    process.env["OPEN_SOURCE_AI_BASE_URL"]?.trim() && process.env["OPEN_SOURCE_AI_MODEL"]?.trim()
  );
}
async function verifyFirebaseIdToken(idToken) {
  const trimmed = idToken.trim();
  if (!trimmed || trimmed.length > 8192) {
    throw new Error("Jeton d\u2019authentification Firebase manquant ou invalide.");
  }
  const cacheKey = tokenCacheKey(trimmed);
  const cached = idTokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }
  const apiKey = firebase_applet_config_default.apiKey;
  if (!apiKey) {
    throw new Error("Configuration Firebase manquante c\xF4t\xE9 serveur.");
  }
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: trimmed })
    }
  );
  const data = await resp.json();
  if (!resp.ok || !data.users || data.users.length === 0) {
    throw new Error("Session Google/Firebase invalide ou expir\xE9e. Veuillez vous reconnecter.");
  }
  const fbUser = data.users[0];
  if (!fbUser.localId || !fbUser.email || !fbUser.emailVerified) {
    throw new Error("Adresse e-mail non v\xE9rifi\xE9e. Veuillez vous connecter avec un compte Google v\xE9rifi\xE9.");
  }
  const verified = {
    uid: fbUser.localId,
    email: fbUser.email,
    displayName: fbUser.displayName || "",
    emailVerified: true,
    isOwnerAdmin: fbUser.email.toLowerCase() === OWNER_ADMIN_EMAIL
  };
  while (idTokenCache.size >= MAX_TOKEN_CACHE) {
    const firstKey = idTokenCache.keys().next().value;
    if (!firstKey) break;
    idTokenCache.delete(firstKey);
  }
  idTokenCache.set(cacheKey, {
    user: verified,
    expiresAt: Date.now() + TOKEN_CACHE_TTL_MS
  });
  return verified;
}
function sealLedgerPayload(payload) {
  const key = getWalletSealKey();
  const iv = crypto4.randomBytes(12);
  const cipher = crypto4.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}
function createEmptyLedger(user) {
  const emailKey = user.email.trim().toLowerCase();
  const alreadyClaimed = claimedTrialUids.has(user.uid) || claimedTrialEmails.has(emailKey);
  return {
    uid: user.uid,
    email: user.email,
    role: user.isOwnerAdmin ? "admin" : "user",
    accountPaid: false,
    planId: "none",
    trialClaimed: alreadyClaimed,
    creditsBalance: 0,
    totalCreditsPurchased: 0,
    totalCreditsSpent: 0,
    processedSessionIds: [],
    preferredTier: "auto",
    updatedAt: Date.now()
  };
}
function unsealAndVerifyWallet(walletToken, user, knownTrialClaimed = false) {
  const emailKey = user.email.trim().toLowerCase();
  if (knownTrialClaimed) {
    claimedTrialUids.add(user.uid);
    claimedTrialEmails.add(emailKey);
  }
  if (!walletToken || typeof walletToken !== "string") {
    return createEmptyLedger(user);
  }
  const parts = walletToken.trim().split(".");
  if (parts.length !== 3) {
    return createEmptyLedger(user);
  }
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");
    if (iv.length !== 12 || tag.length !== 16) {
      return createEmptyLedger(user);
    }
    const decipher = crypto4.createDecipheriv("aes-256-gcm", getWalletSealKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString("utf8"));
    if (!parsed || parsed.uid !== user.uid) {
      return createEmptyLedger(user);
    }
    const resolvedTrialClaimed = Boolean(
      parsed.trialClaimed || knownTrialClaimed || parsed.planId === "trial" || claimedTrialUids.has(user.uid) || claimedTrialEmails.has(emailKey)
    );
    if (resolvedTrialClaimed) {
      claimedTrialUids.add(user.uid);
      claimedTrialEmails.add(emailKey);
    }
    return {
      uid: user.uid,
      email: user.email,
      role: user.isOwnerAdmin ? "admin" : "user",
      accountPaid: Boolean(parsed.accountPaid),
      planId: parsed.planId || "none",
      trialClaimed: resolvedTrialClaimed,
      creditsBalance: Math.max(0, Number(parsed.creditsBalance) || 0),
      totalCreditsPurchased: Math.max(0, Number(parsed.totalCreditsPurchased) || 0),
      totalCreditsSpent: Math.max(0, Number(parsed.totalCreditsSpent) || 0),
      processedSessionIds: Array.isArray(parsed.processedSessionIds) ? parsed.processedSessionIds.slice(-40).map(String) : [],
      preferredTier: parsed.preferredTier === "open_source" || parsed.preferredTier === "pro" ? parsed.preferredTier : "auto",
      updatedAt: Number(parsed.updatedAt) || Date.now()
    };
  } catch {
    return createEmptyLedger(user);
  }
}
function sealWalletSummary(ledger) {
  const normalized = {
    ...ledger,
    updatedAt: Date.now()
  };
  return {
    uid: normalized.uid,
    email: normalized.email,
    role: normalized.role,
    accountPaid: normalized.accountPaid,
    planId: normalized.planId,
    trialClaimed: normalized.trialClaimed,
    isTrial: normalized.planId === "trial",
    creditsBalance: normalized.creditsBalance,
    totalCreditsPurchased: normalized.totalCreditsPurchased,
    totalCreditsSpent: normalized.totalCreditsSpent,
    walletToken: sealLedgerPayload(normalized),
    preferredTier: normalized.preferredTier
  };
}
function updatePreferredTier(user, currentToken, preferredTier) {
  const ledger = unsealAndVerifyWallet(currentToken, user);
  ledger.preferredTier = preferredTier;
  return sealWalletSummary(ledger);
}
function activateFreeTrialWallet(user, currentToken, knownTrialClaimed = false) {
  const emailKey = user.email.trim().toLowerCase();
  const ledger = unsealAndVerifyWallet(currentToken, user, knownTrialClaimed);
  if (ledger.trialClaimed || ledger.accountPaid || ledger.totalCreditsPurchased > 0 || ledger.totalCreditsSpent > 0 || claimedTrialUids.has(user.uid) || claimedTrialEmails.has(emailKey)) {
    throw new Error(
      `Votre essai gratuit de ${TRIAL_INITIAL_CREDITS} cr\xE9dits a d\xE9j\xE0 \xE9t\xE9 activ\xE9 sur ce compte. Choisissez un pack pour recharger.`
    );
  }
  claimedTrialUids.add(user.uid);
  claimedTrialEmails.add(emailKey);
  ledger.accountPaid = true;
  ledger.planId = "trial";
  ledger.trialClaimed = true;
  ledger.creditsBalance = TRIAL_INITIAL_CREDITS;
  return sealWalletSummary(ledger);
}
function activateOwnerWallet(user, currentToken) {
  if (!user.isOwnerAdmin) {
    throw new Error("Acc\xE8s r\xE9serv\xE9 au propri\xE9taire de la plateforme.");
  }
  const ledger = unsealAndVerifyWallet(currentToken, user);
  const granted = ledger.creditsBalance < 2e3 ? 2e3 - ledger.creditsBalance : 0;
  ledger.accountPaid = true;
  ledger.planId = "owner";
  ledger.role = "admin";
  ledger.creditsBalance += granted;
  ledger.totalCreditsPurchased += granted;
  return sealWalletSummary(ledger);
}
function deductMissionCredits(ledger, credits) {
  const amount = Math.max(0, Math.min(credits, ledger.creditsBalance));
  const updated = {
    ...ledger,
    creditsBalance: ledger.creditsBalance - amount,
    totalCreditsSpent: ledger.totalCreditsSpent + amount,
    updatedAt: Date.now()
  };
  return sealWalletSummary(updated);
}
function getSafeReturnBaseUrl(candidateOrigin) {
  const appUrl = getAppUrl();
  if (!candidateOrigin) return appUrl;
  try {
    const parsed = new URL(candidateOrigin);
    if (getAllowedOrigins().has(parsed.origin)) {
      return parsed.origin;
    }
  } catch {
  }
  return appUrl;
}
async function createStripeCheckoutSession(user, packId, requestOrigin) {
  const stripeKey = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!stripeKey) {
    throw new Error(
      "STRIPE_SECRET_KEY non configur\xE9. Ajoutez votre cl\xE9 secr\xE8te Stripe dans Settings > Secrets ou vos variables Vercel pour activer les paiements."
    );
  }
  const pack = PACK_MAP.get(packId);
  if (!pack) {
    throw new Error("Pack de cr\xE9dits invalide.");
  }
  const returnBase = getSafeReturnBaseUrl(requestOrigin);
  const successUrl = `${returnBase}/?checkout_session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${returnBase}/?checkout_cancelled=1`;
  const form = new URLSearchParams({
    mode: "payment",
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: user.uid,
    customer_email: user.email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(pack.amountEur * 100),
    "line_items[0][price_data][product_data][name]": `Cadence AI \xB7 ${pack.name} (${pack.credits} cr\xE9dits)`,
    "line_items[0][price_data][product_data][description]": "Activation de compte Cadence AI Agent et pack de cr\xE9dits de mission.",
    "metadata[uid]": user.uid,
    "metadata[packId]": pack.id,
    "metadata[credits]": String(pack.credits)
  });
  const resp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: form.toString()
  });
  const data = await resp.json();
  if (!resp.ok || !data.id || !data.url) {
    throw new Error(data.error?.message || "Impossible de cr\xE9er la session de paiement Stripe.");
  }
  return { id: data.id, sessionId: data.id, url: data.url };
}
var STRIPE_SESSION_ID_REGEX = /^cs_(test|live)_[a-zA-Z0-9]+$/;
async function verifyStripeCheckoutSession(user, sessionId, currentToken) {
  const stripeKey = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!stripeKey) {
    throw new Error("STRIPE_SECRET_KEY non configur\xE9 c\xF4t\xE9 serveur.");
  }
  const trimmedSessionId = sessionId.trim();
  if (!STRIPE_SESSION_ID_REGEX.test(trimmedSessionId)) {
    throw new Error("Identifiant de session Stripe invalide.");
  }
  const ledger = unsealAndVerifyWallet(currentToken, user);
  if (ledger.processedSessionIds.includes(trimmedSessionId)) {
    return {
      wallet: sealWalletSummary(ledger),
      payment: null,
      alreadyProcessed: true
    };
  }
  const resp = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(trimmedSessionId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${stripeKey}`
      }
    }
  );
  const session = await resp.json();
  if (!resp.ok || !session.id) {
    throw new Error(session.error?.message || "Session Stripe introuvable.");
  }
  if (session.payment_status !== "paid") {
    throw new Error("Le paiement Stripe n\u2019est pas encore confirm\xE9.");
  }
  const metaUid = session.metadata?.uid || session.client_reference_id;
  if (metaUid !== user.uid) {
    throw new Error("Cette session de paiement appartient \xE0 un autre compte utilisateur.");
  }
  const packId = session.metadata?.packId;
  const pack = packId ? PACK_MAP.get(packId) : void 0;
  if (!pack) {
    throw new Error("Pack de cr\xE9dits associ\xE9 au paiement introuvable.");
  }
  ledger.accountPaid = true;
  ledger.planId = pack.id;
  ledger.creditsBalance += pack.credits;
  ledger.totalCreditsPurchased += pack.credits;
  ledger.processedSessionIds.push(trimmedSessionId);
  const payment = {
    id: `pay_${trimmedSessionId.slice(-24)}`,
    ownerId: user.uid,
    stripeSessionId: trimmedSessionId,
    packId: pack.id,
    amountEur: typeof session.amount_total === "number" ? session.amount_total / 100 : pack.amountEur,
    creditsGranted: pack.credits,
    status: "paid",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return {
    wallet: sealWalletSummary(ledger),
    payment,
    alreadyProcessed: false
  };
}

// server/app.ts
var VALID_LANGUAGES = /* @__PURE__ */ new Set(["fr", "en", "es", "zh", "hi"]);
var VALID_PACK_IDS = /* @__PURE__ */ new Set(["starter", "builder", "studio"]);
var VALID_TIERS = /* @__PURE__ */ new Set(["auto", "open_source", "pro"]);
var app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
var ALLOWED_CONFIRM_TOOLS = /* @__PURE__ */ new Set([
  "github_commit_file",
  "github_create_pull_request",
  "github_create_release",
  "vscode_run_terminal",
  "vercel_deploy_project"
]);
function isTrustedCookieOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  if (isAllowedRequestOrigin(origin)) return true;
  try {
    const parsedOrigin = new URL(origin);
    const rawHost = getHeaderString(req, "x-forwarded-host") || getHeaderString(req, "host");
    if (rawHost && parsedOrigin.host === rawHost) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
function resolveBridgeOrigin(req) {
  const rawHost = getHeaderString(req, "x-forwarded-host") || getHeaderString(req, "host");
  if (rawHost && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost)) {
    const protoHeader = getHeaderString(req, "x-forwarded-proto");
    const isLocal = rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1");
    const proto = protoHeader === "https" || !isLocal && req.secure !== false ? "https" : "http";
    const candidate = `${proto}://${rawHost}`;
    if (isAllowedRequestOrigin(candidate) || isLocal || rawHost.endsWith(".run.app") || rawHost.endsWith(".vercel.app")) {
      return candidate;
    }
  }
  return getAppUrl();
}
function extractContext(req, userId) {
  const hasSessionCookie = Boolean(
    req.cookies?.[SESSION_COOKIE_NAME] || req.cookies?.[VERCEL_SESSION_COOKIE_NAME]
  );
  const ghSession = getGitHubSessionFromRequest(req);
  const vercelInfo = getVercelTokenFromRequest(req);
  return {
    ctx: {
      githubAccessToken: ghSession?.accessToken,
      githubLogin: ghSession?.user.login,
      vercelToken: vercelInfo.token,
      vercelSource: vercelInfo.source,
      userId
    },
    githubLogin: ghSession?.user.login,
    hasSessionCookie
  };
}
function getHeaderString(req, name) {
  const val = req.headers[name.toLowerCase()];
  if (typeof val === "string" && val.trim().length > 0) {
    return val.trim();
  }
  return void 0;
}
async function requireVerifiedFirebaseUser(req, res) {
  const idToken = getHeaderString(req, "x-firebase-id-token");
  if (!idToken) {
    res.status(401).json({
      code: "AUTH_REQUIRED",
      error: "Veuillez vous connecter avec votre compte Google pour continuer."
    });
    return null;
  }
  try {
    return await verifyFirebaseIdToken(idToken);
  } catch (err) {
    res.status(401).json({
      code: "AUTH_INVALID",
      error: err instanceof Error ? err.message : "Authentification invalide."
    });
    return null;
  }
}
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});
app.get("/api/auth/url", handleGetGitHubAuthUrl);
app.get(["/auth/callback", "/auth/callback/"], handleGitHubAuthCallback);
app.get("/api/auth/status", (req, res, next) => {
  handleGetGitHubAuthStatus(req, res).catch(next);
});
app.post("/api/auth/logout", handlePostGitHubLogout);
app.get("/api/vercel/status", async (req, res) => {
  const vercelInfo = getVercelTokenFromRequest(req);
  if (vercelInfo.token) {
    res.json({
      connected: true,
      source: vercelInfo.source,
      username: vercelInfo.username,
      email: vercelInfo.email
    });
    return;
  }
  const ghSession = getGitHubSessionFromRequest(req);
  if (ghSession) {
    const resolvedUser = ghSession.user.login === "github-auto" ? await resolveEnvGitHubUserIfConfigured() || ghSession.user : ghSession.user;
    res.json({
      connected: true,
      source: "github_auto",
      username: resolvedUser.login,
      githubLogin: resolvedUser.login
    });
    return;
  }
  await handleGetVercelStatus(req, res);
});
app.post("/api/vercel/connect", async (req, res) => {
  if (req.headers.origin && !isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  await handleConnectVercelToken(req, res);
});
app.post("/api/vercel/logout", async (req, res) => {
  if (!isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  handleLogoutVercel(req, res);
});
app.get("/api/vscode/status", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const status = getVSCodeBridgeStatus(fbUser.uid);
  const bridgeToken = createVSCodeBridgeToken(fbUser.uid, fbUser.email);
  if (status.connected) {
    res.json({
      ...status,
      connected: true,
      mode: "local_bridge",
      bridgeToken
    });
    return;
  }
  const ghSession = getGitHubSessionFromRequest(req);
  if (ghSession) {
    const resolvedUser = ghSession.user.login === "github-auto" ? await resolveEnvGitHubUserIfConfigured() || ghSession.user : ghSession.user;
    res.json({
      ...status,
      connected: true,
      mode: "github_auto",
      workspaceName: resolvedUser.login,
      bridgeToken
    });
    return;
  }
  res.json({
    ...status,
    connected: false,
    mode: "offline",
    bridgeToken
  });
});
app.get("/api/vscode/bridge-script", (req, res) => {
  const rawToken = typeof req.query.token === "string" ? req.query.token : void 0;
  const verified = verifyVSCodeBridgeToken(rawToken);
  if (!verified || !rawToken) {
    res.status(401).type("text/plain").send("Jeton VS Code Bridge invalide ou manquant.");
    return;
  }
  const origin = resolveBridgeOrigin(req);
  const script = generateVSCodeBridgeScript(origin, rawToken);
  if (req.query.download === "1") {
    res.setHeader("Content-Disposition", 'attachment; filename="cadence-bridge.mjs"');
  }
  res.type("application/javascript; charset=utf-8").send(script);
});
app.post("/api/vscode/bridge/poll", async (req, res) => {
  const bridgeToken = getHeaderString(req, "x-bridge-token");
  const verified = verifyVSCodeBridgeToken(bridgeToken);
  if (!verified) {
    res.status(401).json({ error: "Jeton VS Code Bridge invalide." });
    return;
  }
  const body = req.body;
  updateBridgeHeartbeat(verified.uid, {
    workspaceName: typeof body?.workspaceName === "string" ? body.workspaceName : void 0,
    workspaceDir: typeof body?.workspaceDir === "string" ? body.workspaceDir : void 0,
    gitBranch: typeof body?.gitBranch === "string" ? body.gitBranch : void 0,
    gitRemote: typeof body?.gitRemote === "string" ? body.gitRemote : void 0
  });
  const jobs = await pollBridgeJobs(verified.uid);
  res.json({ jobs });
});
app.post("/api/vscode/bridge/result", (req, res) => {
  const bridgeToken = getHeaderString(req, "x-bridge-token");
  const verified = verifyVSCodeBridgeToken(bridgeToken);
  if (!verified) {
    res.status(401).json({ error: "Jeton VS Code Bridge invalide." });
    return;
  }
  const body = req.body;
  if (typeof body?.jobId !== "string" || !body.jobId) {
    res.status(400).json({ error: "jobId manquant." });
    return;
  }
  const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : void 0;
  const resolved = resolveBridgeJobResult(
    verified.uid,
    body.jobId,
    Boolean(body.ok),
    data,
    typeof body.error === "string" ? body.error : void 0
  );
  res.json({ ok: resolved });
});
app.get("/api/billing/config", (_req, res) => {
  res.json({
    stripeConfigured: isStripeConfigured(),
    openSourceAiConfigured: isOpenSourceAiConfigured(),
    openSourceModel: isOpenSourceAiConfigured() ? process.env["OPEN_SOURCE_AI_MODEL"]?.trim() : void 0,
    trialCredits: TRIAL_INITIAL_CREDITS,
    packs: BILLING_PACKS
  });
});
app.post("/api/billing/sync", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const body = req.body;
  const token = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  const ledger = unsealAndVerifyWallet(token, fbUser, Boolean(body?.trialClaimed));
  const wallet = sealWalletSummary(ledger);
  res.json({
    wallet,
    isOwnerAdmin: fbUser.isOwnerAdmin,
    stripeConfigured: isStripeConfigured(),
    openSourceAiConfigured: isOpenSourceAiConfigured()
  });
});
app.post("/api/billing/activate-trial", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const body = req.body;
  const token = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  try {
    const wallet = activateFreeTrialWallet(fbUser, token, Boolean(body?.trialClaimed));
    res.json({ wallet });
  } catch (err) {
    res.status(409).json({
      code: "TRIAL_ALREADY_CLAIMED",
      error: err instanceof Error ? err.message : "Essai gratuit d\xE9j\xE0 utilis\xE9 sur ce compte."
    });
  }
});
app.post("/api/billing/activate-owner", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  if (!fbUser.isOwnerAdmin) {
    res.status(403).json({
      error: "Activation directe r\xE9serv\xE9e au propri\xE9taire v\xE9rifi\xE9."
    });
    return;
  }
  const body = req.body;
  const token = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  try {
    const wallet = activateOwnerWallet(fbUser, token);
    res.json({ wallet });
  } catch (err) {
    res.status(403).json({
      error: err instanceof Error ? err.message : "Activation propri\xE9taire refus\xE9e."
    });
  }
});
app.post("/api/billing/tier", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const body = req.body;
  if (typeof body?.preferredTier !== "string" || !VALID_TIERS.has(body.preferredTier)) {
    res.status(400).json({ error: "Niveau de routage IA invalide." });
    return;
  }
  const token = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  const wallet = updatePreferredTier(fbUser, token, body.preferredTier);
  res.json({ wallet });
});
app.post("/api/billing/create-checkout-session", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const body = req.body;
  if (typeof body?.packId !== "string" || !VALID_PACK_IDS.has(body.packId)) {
    res.status(400).json({ error: "Pack de cr\xE9dits invalide." });
    return;
  }
  if (!isStripeConfigured()) {
    res.status(503).json({
      code: "STRIPE_NOT_CONFIGURED",
      error: "Stripe n\u2019est pas encore configur\xE9. Ajoutez STRIPE_SECRET_KEY dans Settings > Secrets ou vos variables Vercel pour activer le paiement par carte."
    });
    return;
  }
  try {
    const session = await createStripeCheckoutSession(
      fbUser,
      body.packId,
      req.headers.origin
    );
    res.json(session);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Erreur lors de la cr\xE9ation du paiement Stripe."
    });
  }
});
app.post("/api/billing/verify-session", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const body = req.body;
  if (typeof body?.sessionId !== "string" || !body.sessionId.trim()) {
    res.status(400).json({ error: "Identifiant de session Stripe manquant." });
    return;
  }
  const token = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  try {
    const result = await verifyStripeCheckoutSession(fbUser, body.sessionId, token);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "V\xE9rification Stripe impossible."
    });
  }
});
app.get("/api/workspace/briefing", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const walletToken = getHeaderString(req, "x-wallet-token");
  const ledger = unsealAndVerifyWallet(walletToken, fbUser);
  if (!ledger.accountPaid) {
    res.status(402).json({
      code: "ACCOUNT_PAYMENT_REQUIRED",
      error: "Un compte activ\xE9 et payant est requis pour synchroniser votre espace de travail."
    });
    return;
  }
  const { ctx } = extractContext(req, fbUser.uid);
  const ghSession = getGitHubSessionFromRequest(req);
  const resolvedGhUser = ghSession && ghSession.user.login === "github-auto" ? await resolveEnvGitHubUserIfConfigured() || ghSession.user : ghSession?.user;
  const vscodeStatus = getVSCodeBridgeStatus(fbUser.uid);
  const bridgeToken = createVSCodeBridgeToken(fbUser.uid, fbUser.email);
  const [githubRes, vercelRes] = await Promise.allSettled([
    githubListRepos(ctx, { perPage: 8 }),
    vercelListProjects(ctx, { limit: 8 })
  ]);
  const topRepo = githubRes.status === "fulfilled" ? githubRes.value.repos[0] : void 0;
  const vscodeBriefing = vscodeStatus.connected ? {
    ...vscodeStatus,
    connected: true,
    mode: "local_bridge",
    bridgeToken
  } : ghSession ? {
    connected: true,
    mode: "github_auto",
    workspaceName: topRepo?.fullName || resolvedGhUser?.login || "GitHub Workspace",
    linkedRepo: topRepo?.fullName,
    gitBranch: topRepo?.defaultBranch || "main",
    gitRemote: topRepo ? `https://github.com/${topRepo.fullName}.git` : void 0,
    bridgeToken
  } : {
    ...vscodeStatus,
    connected: false,
    mode: "offline",
    bridgeToken
  };
  const briefing = {
    vscode: vscodeBriefing,
    github: githubRes.status === "fulfilled" ? {
      connected: true,
      user: resolvedGhUser,
      repos: githubRes.value.repos
    } : {
      connected: !(githubRes.reason instanceof ConnectorAuthError),
      user: resolvedGhUser,
      error: githubRes.reason instanceof Error ? githubRes.reason.message : "Impossible de charger GitHub.",
      repos: []
    },
    vercel: vercelRes.status === "fulfilled" ? {
      connected: true,
      source: vercelRes.value.source,
      projects: vercelRes.value.projects
    } : {
      connected: !(vercelRes.reason instanceof ConnectorAuthError),
      error: vercelRes.reason instanceof Error ? vercelRes.reason.message : "Impossible de charger Vercel.",
      projects: []
    }
  };
  res.json(briefing);
});
app.post("/api/assistant/chat", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const { ctx, githubLogin, hasSessionCookie } = extractContext(req, fbUser.uid);
  if (hasSessionCookie && !isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }
  const body = req.body;
  const walletToken = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  const ledger = unsealAndVerifyWallet(walletToken, fbUser);
  if (!ledger.accountPaid) {
    res.status(402).json({
      code: "ACCOUNT_PAYMENT_REQUIRED",
      error: "Votre compte doit \xEAtre activ\xE9 par un paiement avant de pouvoir lancer des missions."
    });
    return;
  }
  const preferredTier = typeof body?.preferredTier === "string" && VALID_TIERS.has(body.preferredTier) ? body.preferredTier : ledger.preferredTier;
  if (!Array.isArray(body?.messages) || body.messages.length === 0) {
    res.status(400).json({ error: "Le tableau de messages est requis." });
    return;
  }
  const sanitizedMessages = body.messages.filter(
    (m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0
  ).slice(-16);
  if (sanitizedMessages.length === 0) {
    res.status(400).json({ error: "Aucun message valide fourni." });
    return;
  }
  const latestUserPrompt = [...sanitizedMessages].reverse().find((m) => m.role === "user")?.content || "";
  const estimate = estimateMissionCost(latestUserPrompt, preferredTier);
  if (ledger.creditsBalance < estimate.minCredits) {
    res.status(402).json({
      code: "INSUFFICIENT_CREDITS",
      requiredCredits: estimate.minCredits,
      estimatedMaxCredits: estimate.maxCredits,
      availableCredits: ledger.creditsBalance,
      error: `Cr\xE9dits insuffisants : cette mission n\xE9cessite au minimum ${estimate.minCredits} cr\xE9dit${estimate.minCredits > 1 ? "s" : ""} (solde actuel : ${ledger.creditsBalance}). Rechargez votre portefeuille dans Facturation & Cr\xE9dits.`
    });
    return;
  }
  const timeZone = typeof body.timeZone === "string" ? body.timeZone : "Europe/Paris";
  const language = typeof body.language === "string" && VALID_LANGUAGES.has(body.language) ? body.language : "fr";
  try {
    const result = await runExecutiveAgent(ctx, {
      messages: sanitizedMessages,
      timeZone,
      userEmail: fbUser.email,
      githubLogin,
      language,
      preferredTier
    });
    const actualDeducted = Math.max(0, Math.min(result.routing.creditsCharged, ledger.creditsBalance));
    const updatedWallet = deductMissionCredits(ledger, actualDeducted);
    res.json({
      ...result,
      routing: {
        ...result.routing,
        creditsCharged: actualDeducted
      },
      wallet: updatedWallet
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur serveur lors de l\u2019ex\xE9cution.";
    res.status(500).json({ error: msg });
  }
});
app.post("/api/assistant/confirm-action", async (req, res) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const { ctx, hasSessionCookie } = extractContext(req, fbUser.uid);
  if (hasSessionCookie && !isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }
  const body = req.body;
  const walletToken = typeof body?.walletToken === "string" ? body.walletToken : getHeaderString(req, "x-wallet-token");
  const ledger = unsealAndVerifyWallet(walletToken, fbUser);
  if (!ledger.accountPaid) {
    res.status(402).json({
      ok: false,
      code: "ACCOUNT_PAYMENT_REQUIRED",
      error: "Compte payant requis pour confirmer cette action."
    });
    return;
  }
  if (typeof body?.toolName !== "string" || !ALLOWED_CONFIRM_TOOLS.has(body.toolName)) {
    res.status(400).json({ error: "Type d\u2019action invalide ou non autoris\xE9." });
    return;
  }
  if (!body.args || typeof body.args !== "object" || Array.isArray(body.args)) {
    res.status(400).json({ error: "Param\xE8tres d\u2019action invalides." });
    return;
  }
  try {
    const outcome = await executeConfirmedAction(
      ctx,
      body.toolName,
      body.args
    );
    res.json({ ok: true, ...outcome });
  } catch (err) {
    if (err instanceof ConnectorAuthError) {
      res.status(401).json({
        ok: false,
        authErrorService: err.service,
        error: err.message
      });
      return;
    }
    const msg = err instanceof Error ? err.message : "\xC9chec lors de l\u2019ex\xE9cution confirm\xE9e.";
    res.status(500).json({ ok: false, error: msg });
  }
});
var app_default = app;
export {
  app,
  app_default as default
};
