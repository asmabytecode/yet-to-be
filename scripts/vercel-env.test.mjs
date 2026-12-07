import { describe, expect, it } from 'vitest';
import { vercelEnv } from './vercel-env.mjs';

describe('vercelEnv', () => {
  const values = Object.fromEntries(
    vercelEnv()
      .split('\n')
      .filter((line) => /^[A-Z0-9_]+=/.test(line))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );

  it('generates fresh secrets and leaves provider keys empty', () => {
    expect(values.JWT_ACCESS_SECRET.length).toBeGreaterThanOrEqual(64);
    expect(values.CRON_SECRET).toHaveLength(64);
    expect(JSON.parse(values.DATA_ENCRYPTION_KEYS).k1).toBeDefined();
    expect(values.S3_SECRET_ACCESS_KEY).toBe('');
    expect(values.TURSO_AUTH_TOKEN).toBe('');
  });
});
