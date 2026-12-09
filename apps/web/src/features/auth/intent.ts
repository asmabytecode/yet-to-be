import { useEffect } from 'react';

export interface Intent {
  kind: 'want' | 'go' | 'help';
  id: string;
}

const KEY = 'ytb_intent';
const TTL_MS = 10 * 60_000;
type Saved = Partial<Intent & { at: number }> | null;

export function rememberIntent(intent: Intent): void {
  sessionStorage.setItem(KEY, JSON.stringify({ ...intent, at: Date.now() }));
}

export function forgetIntent(): void {
  sessionStorage.removeItem(KEY);
}

function readSaved(): Saved {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved;
  } catch {
    forgetIntent();
    return null;
  }
}

export function takeIntent({ kind, id }: Intent): boolean {
  const saved = readSaved();
  if (saved?.kind !== kind || saved.id !== id) return false;
  forgetIntent();
  return Date.now() - (saved.at ?? 0) < TTL_MS;
}

export function useIntent(intent: Intent, ready: boolean, run: () => void): void {
  useEffect(() => {
    if (ready && takeIntent(intent)) run();
  });
}
