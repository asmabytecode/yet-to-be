import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { API, createTestApp, type TestApp } from '../test-app';

const SECRET = 'cron-secret-for-tests';
// Конфіг зчитується під час імпорту AppModule, тож оточення задаємо раніше за імпорти.
vi.hoisted(() => {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('THROTTLE_DISABLED', 'false');
  vi.stubEnv('CRON_SECRET', 'cron-secret-for-tests');
});

describe('Vercel mode (integration)', () => {
  let ctx: TestApp;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.close();
    vi.unstubAllEnvs();
  });

  it('runs the daily job only for the scheduler', async () => {
    await ctx.agent().get(`${API}/cron/daily`).expect(404);
    await ctx.agent().get(`${API}/cron/daily`).set('Authorization', 'Bearer wrong').expect(404);
    await ctx.agent().get(`${API}/cron/daily`).set('Authorization', `Bearer ${SECRET}`).expect(200);
  });

  it('keeps the request counter in the database, shared by all copies', async () => {
    await ctx.agent().get(`${API}/cities`).expect(200);
    expect(await ctx.db.prisma.rateLimit.count()).toBeGreaterThan(0);
  });
});

describe('migrations for Turso', () => {
  it('applies every migration once', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ytb-turso-'));
    const { createClient } = await import('@libsql/client');
    const client = createClient({ url: pathToFileURL(join(root, 'db.sqlite')).href });
    const script = pathToFileURL(join(process.cwd(), 'scripts/migrate-turso.mjs')).href;
    const { migrate } = (await import(script)) as {
      migrate: (db: unknown, directory: string) => Promise<string[]>;
    };
    const directory = join(process.cwd(), 'prisma/migrations');
    try {
      expect((await migrate(client, directory)).length).toBeGreaterThan(10);
      expect(await migrate(client, directory)).toEqual([]);
      const cities = await client.execute('SELECT "name" FROM "cities"');
      expect(cities.rows.map((row) => row.name)).toEqual(['Львів']);
      expect((await client.execute('PRAGMA foreign_key_check')).rows).toEqual([]);
    } finally {
      client.close();
      await rm(root, { recursive: true, force: true }).catch(() => undefined);
    }
  });
});
