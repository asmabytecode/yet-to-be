import { describe, expect, it } from 'vitest';
import { ago } from './ago';

const NOW = new Date('2026-12-07T12:00:00.000Z');

describe('ago', () => {
  it.each([
    ['2026-12-07T11:59:30.000Z', /щойно/],
    ['2026-12-07T11:48:00.000Z', /12.*тому/],
    ['2026-12-07T10:00:00.000Z', /2.*тому/],
    ['2026-12-06T10:00:00.000Z', /[ву]чора/],
    ['2026-10-01T10:00:00.000Z', /2026/],
  ])('%s', (iso, expected) => {
    expect(ago(iso, NOW)).toMatch(expected);
  });
});
