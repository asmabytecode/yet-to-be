import { describe, expect, it } from 'vitest';
import { originalUrl } from './serverless-url';

describe('originalUrl', () => {
  it('restores the path the client asked for and keeps its query', () => {
    expect(originalUrl('/api/index?__path=api/v1/ideas&city=1&limit=2')).toBe(
      '/api/v1/ideas?city=1&limit=2',
    );
    expect(originalUrl('/api/index?__path=media/a/thumb.webp')).toBe('/media/a/thumb.webp');
    // Саме так запит приходить на Vercel.
    expect(originalUrl('/api/index?__path=api/v1/ideas&limit=2&path=v1%2Fideas')).toBe(
      '/api/v1/ideas?limit=2',
    );
    expect(originalUrl('/api/v1/health/live')).toBe('/api/v1/health/live');
  });
});
