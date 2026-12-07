import { type Draft, EMPTY_DRAFT } from './idea-form';

// localStorage: чернетка переживає перезавантаження, але не вихід і не чужий акаунт.
const KEY = 'ytb_draft';
// Запас на випадок, коли сховище вимкнене (приватний режим): чернетка живе, доки відкрита вкладка.
let memory: string | null = null;

function read(): { userId?: unknown; draft?: unknown } {
  let raw = memory;
  try {
    raw = localStorage.getItem(KEY) ?? memory;
  } catch {
    // Лишаємо копію з пам'яті.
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
  // Беремо лише відомі поля того самого типу: старий чи зіпсований запис форму не зламає.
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
    // Вимкнене або переповнене сховище: є копія в пам'яті.
  }
}

export function clearDraft(): void {
  memory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Нема сховища — нема що стирати.
  }
}
