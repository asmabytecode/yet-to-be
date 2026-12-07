import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetIntent, rememberIntent, takeIntent } from './intent';

afterEach(() => {
  forgetIntent();
  vi.useRealTimers();
});

describe('відкладена дія гостя', () => {
  it('спрацьовує один раз і лише для тієї самої картки', () => {
    rememberIntent({ kind: 'want', id: 'a' });
    expect(takeIntent({ kind: 'want', id: 'b' })).toBe(false);
    expect(takeIntent({ kind: 'go', id: 'a' })).toBe(false);
    expect(takeIntent({ kind: 'want', id: 'a' })).toBe(true);
    expect(takeIntent({ kind: 'want', id: 'a' })).toBe(false);
  });

  it('застаріває за 10 хвилин', () => {
    vi.useFakeTimers();
    rememberIntent({ kind: 'go', id: 'a' });
    vi.advanceTimersByTime(11 * 60_000);
    expect(takeIntent({ kind: 'go', id: 'a' })).toBe(false);
  });

  it('не падає на зіпсованому записі', () => {
    sessionStorage.setItem('ytb_intent', '{');
    expect(takeIntent({ kind: 'help', id: 'a' })).toBe(false);
  });
});
