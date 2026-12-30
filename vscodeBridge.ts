import crypto from 'node:crypto';

export type VSCodeJobType = 'list_files' | 'read_file' | 'write_file' | 'run_terminal';

export interface VSCodeBridgeHeartbeat {
  workspaceName: string;
  workspaceDir: string;
  gitBranch?: string;
  gitRemote?: string;
  lastSeenAt: number;
}

export interface VSCodePendingJob {
  id: string;
  type: VSCodeJobType;
  payload: Record<string, unknown>;
  createdAt: number;
  resolve: (result: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timeoutHandle: ReturnType<typeof setTimeout>;
}

interface UserBridgeBucket {
  heartbeat?: VSCodeBridgeHeartbeat;
  queue: VSCodePendingJob[];
  inFlight: Map<string, VSCodePendingJob>;
  pollWaiter?: (jobs: Array<{ id: string; type: VSCodeJobType; payload: Record<string, unknown> }>) => void;
  pollTimer?: ReturnType<typeof setTimeout>;
}

const BRIDGE_OFFLINE_THRESHOLD_MS = 35_000;

const globalStore = globalThis as typeof globalThis & {
  __cadenceVSCodeBuckets?: Map<string, UserBridgeBucket>;
  __cadenceVSCodeFallbackKey?: Buffer;
};

const buckets = (globalStore.__cadenceVSCodeBuckets ??= new Map());

function getBridgeKey(): Buffer {
  const secretSource =
    process.env['WALLET_SEAL_SECRET'] ||
    process.env['SESSION_SECRET'] ||
    process.env['GITHUB_CLIENT_SECRET'] ||
    process.env['GEMINI_API_KEY'];

  if (secretSource && secretSource.trim().length > 0) {
    return crypto.createHash('sha256').update(`cadence-vscode-bridge:${secretSource}`).digest();
  }

  if (!globalStore.__cadenceVSCodeFallbackKey) {
    globalStore.__cadenceVSCodeFallbackKey = crypto.randomBytes(32);
  }
  return globalStore.__cadenceVSCodeFallbackKey;
}

export function createVSCodeBridgeToken(uid: string, email: string): string {
  const payloadObj = { uid, email, iat: Date.now() };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getBridgeKey())
    .update(payloadB64, 'utf8')
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyVSCodeBridgeToken(token: string | undefined): { uid: string; email: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getBridgeKey())
    .update(payloadB64, 'utf8')
    .digest('base64url');

  const actualBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      uid?: unknown;
      email?: unknown;
    };
    if (typeof parsed.uid !== 'string' || !parsed.uid) return null;
    return {
      uid: parsed.uid,
      email: typeof parsed.email === 'string' ? parsed.email : '',
    };
  } catch {
    return null;
  }
}

function getBucket(uid: string): UserBridgeBucket {
  let bucket = buckets.get(uid);
  if (!bucket) {
    bucket = {
      queue: [],
      inFlight: new Map(),
    };
    buckets.set(uid, bucket);
  }
  return bucket;
}

export function getVSCodeBridgeStatus(uid: string): {
  connected: boolean;
  workspaceName?: string;
  workspaceDir?: string;
  gitBranch?: string;
  gitRemote?: string;
  lastSeenAt?: string;
} {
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
    lastSeenAt: new Date(bucket.heartbeat.lastSeenAt).toISOString(),
  };
}

export function updateBridgeHeartbeat(
  uid: string,
  info: {
    workspaceName?: string;
    workspaceDir?: string;
    gitBranch?: string;
    gitRemote?: string;
  }
): void {
  const bucket = getBucket(uid);
  bucket.heartbeat = {
    workspaceName: (info.workspaceName || 'workspace').slice(0, 120),
    workspaceDir: (info.workspaceDir || '').slice(0, 300),
    gitBranch: info.gitBranch ? info.gitBranch.slice(0, 120) : undefined,
    gitRemote: info.gitRemote ? info.gitRemote.slice(0, 240) : undefined,
    lastSeenAt: Date.now(),
  };
}

export function pollBridgeJobs(
  uid: string,
  waitMs = 12_000
): Promise<Array<{ id: string; type: VSCodeJobType; payload: Record<string, unknown> }>> {
  const bucket = getBucket(uid);

  if (bucket.queue.length > 0) {
    const jobs = bucket.queue.splice(0, 4);
    for (const j of jobs) {
      bucket.inFlight.set(j.id, j);
    }
    return Promise.resolve(jobs.map((j) => ({ id: j.id, type: j.type, payload: j.payload })));
  }

  // Cancel any superseded poll waiter cleanly
  if (bucket.pollWaiter) {
    if (bucket.pollTimer) clearTimeout(bucket.pollTimer);
    bucket.pollWaiter([]);
    bucket.pollWaiter = undefined;
    bucket.pollTimer = undefined;
  }

  return new Promise((resolve) => {
    const finish = (jobs: Array<{ id: string; type: VSCodeJobType; payload: Record<string, unknown> }>) => {
      bucket.pollWaiter = undefined;
      if (bucket.pollTimer) {
        clearTimeout(bucket.pollTimer);
        bucket.pollTimer = undefined;
      }
      resolve(jobs);
    };

    bucket.pollWaiter = finish;
    bucket.pollTimer = setTimeout(() => finish([]), Math.min(Math.max(waitMs, 1000), 20_000));
  });
}

export function resolveBridgeJobResult(
  uid: string,
  jobId: string,
  ok: boolean,
  data?: Record<string, unknown>,
  errorMessage?: string
): boolean {
  const bucket = buckets.get(uid);
  if (!bucket) return false;
  const job = bucket.inFlight.get(jobId);
  if (!job) return false;

  bucket.inFlight.delete(jobId);
  clearTimeout(job.timeoutHandle);

  if (ok) {
    job.resolve(data ?? {});
  } else {
    job.reject(new Error(errorMessage || 'Échec de l’exécution dans VS Code Bridge.'));
  }
  return true;
}

export async function dispatchVSCodeJob(
  uid: string,
  type: VSCodeJobType,
  payload: Record<string, unknown>,
  timeoutMs = 45_000
): Promise<Record<string, unknown>> {
  const status = getVSCodeBridgeStatus(uid);
  if (!status.connected) {
    throw new Error(
      'VS Code Bridge non connecté. Ouvrez le terminal intégré de VS Code et lancez la commande de connexion depuis Comptes connectés > VS Code & Terminal.'
    );
  }

  const bucket = getBucket(uid);
  const jobId = `vsj_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  return new Promise((resolve, reject) => {
    const timeoutHandle = setTimeout(() => {
      bucket.queue = bucket.queue.filter((j) => j.id !== jobId);
      bucket.inFlight.delete(jobId);
      reject(new Error('Délai dépassé : le terminal VS Code n’a pas répondu à temps.'));
    }, timeoutMs);

    const job: VSCodePendingJob = {
      id: jobId,
      type,
      payload,
      createdAt: Date.now(),
      resolve,
      reject,
      timeoutHandle,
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
        bucket.pollTimer = undefined;
      }
      bucket.pollWaiter = undefined;
      waiter(nextJobs.map((j) => ({ id: j.id, type: j.type, payload: j.payload })));
    }
  });
}

export function generateVSCodeBridgeScript(serverOrigin: string, bridgeToken: string): string {
  const safeOrigin = JSON.stringify(serverOrigin);
  const safeToken = JSON.stringify(bridgeToken);

  return `#!/usr/bin/env node
// Cadence VS Code & Terminal Bridge (v1)
// Exécutez ce script dans le terminal intégré de VS Code pour connecter votre éditeur & terminal à Cadence.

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
    throw new Error('Modification des fichiers .env interdite par sécurité.');
  }
  const parts = cleaned.split(/[\\\\/]+/).filter(Boolean);
  for (const p of parts) {
    if (p === '.' || p === '..' || BLOCKED_SEGMENTS.has(p)) {
      throw new Error('Chemin non autorisé: ' + cleaned);
    }
  }
  const fullPath = path.resolve(WORKSPACE_DIR, parts.join(path.sep));
  const rel = path.relative(WORKSPACE_DIR, fullPath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Accès hors du dossier VS Code interdit.');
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
      content: content.length > maxLen ? content.slice(0, maxLen) + '\\n[...tronqué]' : content,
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
    console.log('\\n\\x1b[32m[Cadence VS Code]\\x1b[0m Fichier mis à jour et ouvert dans VS Code : ' + normalizedRel + ' (' + lineCount + ' lignes)');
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
  console.log('Dossier connecté : ' + WORKSPACE_DIR);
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
