import { describe, expect, it } from 'vitest';
import { matchesWhen } from './when';

// Середа, 2 грудня 2026.
const NOW = new Date(2026, 11, 2, 12);
const at = (month: number, day: number) => new Date(2026, month, day, 19).toISOString();

describe('фільтр «Коли»', () => {
  it('сьогодні, вихідні, тиждень і місяць', () => {
    expect(matchesWhen('all', at(0, 1), NOW)).toBe(true);
    expect(matchesWhen('today', at(11, 2), NOW)).toBe(true);
    expect(matchesWhen('today', at(11, 3), NOW)).toBe(false);
    expect(matchesWhen('weekend', at(11, 5), NOW)).toBe(true);
    expect(matchesWhen('weekend', at(11, 4), NOW)).toBe(false);
    expect(matchesWhen('week', at(11, 9), NOW)).toBe(true);
    expect(matchesWhen('week', at(11, 10), NOW)).toBe(false);
    expect(matchesWhen('week', at(11, 1), NOW)).toBe(false);
    expect(matchesWhen('month', at(11, 30), NOW)).toBe(true);
    expect(matchesWhen('month', at(10, 30), NOW)).toBe(false);
    expect(matchesWhen('next', at(12, 15), NOW)).toBe(true);
    expect(matchesWhen('next', at(11, 30), NOW)).toBe(false);
  });
});
