import type { AttachedFileContext, ChatMessage, ConversationThread } from '../types';

const THREADS_STORAGE_PREFIX = 'cadence_threads_v2_';
const MAX_STORED_THREADS = 24;
const MAX_MESSAGES_PER_THREAD = 60;
const MAX_ATTACHED_FILES = 4;
const MAX_FILE_CHARS = 18000;

const ALLOWED_TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'json',
  'css',
  'scss',
  'html',
  'xml',
  'svg',
  'yml',
  'yaml',
  'toml',
  'sql',
  'py',
  'go',
  'rs',
  'java',
  'kt',
  'swift',
  'sh',
  'bash',
  'csv',
  'log',
  'prisma',
  'graphql',
]);

export function deriveConversationTitle(messages: ChatMessage[], fallbackTitle: string): string {
  const firstUser = messages.find((m) => m.role === 'user' && m.content.trim().length > 0);
  if (!firstUser) return fallbackTitle;
  const cleanLine = firstUser.content
    .replace(/\[Fichier joint:[^\]]+\][\s\S]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanLine) return fallbackTitle;
  return cleanLine.length > 52 ? `${cleanLine.slice(0, 52).trim()}…` : cleanLine;
}

export function loadUserConversations(uid: string): ConversationThread[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${THREADS_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ConversationThread =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as ConversationThread).id === 'string' &&
          Array.isArray((item as ConversationThread).messages)
      )
      .slice(0, MAX_STORED_THREADS);
  } catch {
    return [];
  }
}

export function saveUserConversations(uid: string, threads: ConversationThread[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const compact = threads.slice(0, MAX_STORED_THREADS).map((th) => ({
      ...th,
      messages: th.messages.slice(-MAX_MESSAGES_PER_THREAD),
    }));
    window.localStorage.setItem(`${THREADS_STORAGE_PREFIX}${uid}`, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors
  }
}

export async function readAttachedFiles(
  fileList: FileList | File[],
  existingCount = 0
): Promise<{ files: AttachedFileContext[]; rejectedNames: string[] }> {
  const incoming = Array.from(fileList);
  const availableSlots = Math.max(0, MAX_ATTACHED_FILES - existingCount);
  const files: AttachedFileContext[] = [];
  const rejectedNames: string[] = [];

  for (const file of incoming.slice(0, availableSlots)) {
    const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() || '' : '';
    const isTextMime =
      file.type.startsWith('text/') ||
      file.type === 'application/json' ||
      file.type === 'application/javascript' ||
      file.type === 'application/xml';

    if (!isTextMime && !ALLOWED_TEXT_EXTENSIONS.has(ext)) {
      rejectedNames.push(file.name);
      continue;
    }

    if (file.size > 256 * 1024) {
      rejectedNames.push(file.name);
      continue;
    }

    try {
      const text = await file.text();
      if (!text.trim()) continue;
      files.push({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        size: file.size,
        content: text.slice(0, MAX_FILE_CHARS),
      });
    } catch {
      rejectedNames.push(file.name);
    }
  }

  return { files, rejectedNames };
}

export function formatPromptWithAttachments(
  prompt: string,
  attachments: AttachedFileContext[]
): { displayPrompt: string; agentPrompt: string } {
  const cleanPrompt = prompt.trim();
  if (attachments.length === 0) {
    return { displayPrompt: cleanPrompt, agentPrompt: cleanPrompt };
  }

  const fileNames = attachments.map((a) => a.name).join(', ');
  const displayPrompt = `${cleanPrompt}\n\n[Pièces jointes : ${fileNames}]`;
  const contextBlocks = attachments
    .map((a) => `[Fichier joint: ${a.name}]\n\`\`\`\n${a.content}\n\`\`\``)
    .join('\n\n');

  return {
    displayPrompt,
    agentPrompt: `${cleanPrompt}\n\n${contextBlocks}`,
  };
}
