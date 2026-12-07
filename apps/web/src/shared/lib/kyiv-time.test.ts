import { describe, expect, it } from 'vitest';
import { fromKyiv, kyivInputs } from './kyiv-time';

describe('київський час', () => {
  it('читає поля за Києвом узимку та влітку', () => {
    expect(fromKyiv('2026-12-21', '19:00').toISOString()).toBe('2026-12-21T17:00:00.000Z');
    expect(fromKyiv('2027-07-01', '19:00').toISOString()).toBe('2027-07-01T16:00:00.000Z');
    expect(Number.isNaN(fromKyiv('', '19:00').getTime())).toBe(true);
  });

  it('повертає ті самі значення назад', () => {
    expect(kyivInputs(fromKyiv('2027-03-28', '12:30'))).toEqual({
      date: '2027-03-28',
      time: '12:30',
    });
  });
});
