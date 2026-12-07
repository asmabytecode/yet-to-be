import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearDraft, loadDraft, saveDraft } from './draft-store';
import { EMPTY_DRAFT } from './idea-form';

const stored = new Map<string, string>();
beforeEach(() => {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});
afterEach(() => {
  clearDraft();
  stored.clear();
  vi.unstubAllGlobals();
});

describe('чернетка ідеї', () => {
  it('зберігається лише для свого автора й стирається', () => {
    const draft = { ...EMPTY_DRAFT, title: 'Кіно у дворі', coverAssetId: 'a1' };
    saveDraft('u1', draft);
    expect(loadDraft('u1')).toEqual(draft);
    expect(loadDraft('u2')).toEqual(EMPTY_DRAFT);
    clearDraft();
    expect(loadDraft('u1')).toEqual(EMPTY_DRAFT);
  });

  it('відкидає зіпсовані та чужі поля', () => {
    localStorage.setItem('ytb_draft', '{');
    expect(loadDraft('u1')).toEqual(EMPTY_DRAFT);
    localStorage.setItem(
      'ytb_draft',
      JSON.stringify({ userId: 'u1', draft: { title: 5, resources: 'x', extra: 1, needs: 'зал' } }),
    );
    expect(loadDraft('u1')).toEqual({ ...EMPTY_DRAFT, needs: 'зал' });
  });
});
