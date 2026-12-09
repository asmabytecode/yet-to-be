import { type Draft, EMPTY_DRAFT } from './idea-form';

const KEY = 'ytb_draft';
let memory: string | null = null;

function read(): { userId?: unknown; draft?: unknown } {
  let raw = memory;
  try {
    raw = localStorage.getItem(KEY) ?? memory;
  } catch {
    raw = memory;
  }
  try {
    return (JSON.parse(raw ?? 'null') as object | null) ?? {};
  } catch {
    return {};
  }
}

export function loadDraft(userId: string): Draft {
  const saved = read();
  if (saved.userId !== userId || typeof saved.draft !== 'object' || saved.draft === null) {
    return EMPTY_DRAFT;
  }
  const stored = saved.draft as Record<string, unknown>;
  const entries = Object.entries(EMPTY_DRAFT).map(([key, empty]) => {
    const value = stored[key];
    const same =
      empty === null
        ? typeof value === 'string'
        : Array.isArray(empty)
          ? Array.isArray(value)
          : typeof value === typeof empty;
    return [key, same ? value : (empty as unknown)];
  });
  return Object.fromEntries(entries) as Draft;
}

export function saveDraft(userId: string, draft: Draft): void {
  memory = JSON.stringify({ userId, draft });
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    return;
  }
}

export function clearDraft(): void {
  memory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    return;
  }
}
