import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../database/test-database.fixture';
import { DatabaseThrottlerStorage } from './database-throttler-storage';

describe('DatabaseThrottlerStorage', () => {
  let db: TestDatabase;
  beforeAll(async () => {
    db = await createTestDatabase();
  });
  afterAll(async () => {
    await db.cleanup();
  });

  it('counts, blocks over the limit and starts over after the block', async () => {
    let now = 1_000_000;
    const storage = new DatabaseThrottlerStorage(db.prisma, () => now);
    const hit = () => storage.increment('ip', 60_000, 2, 60_000, 'default');

    expect(await hit()).toMatchObject({ totalHits: 1, isBlocked: false, timeToExpire: 60 });
    // Друга копія функції бачить той самий лічильник.
    const other = new DatabaseThrottlerStorage(db.prisma, () => now);
    expect(await other.increment('ip', 60_000, 2, 60_000, 'default')).toMatchObject({
      totalHits: 2,
      isBlocked: false,
    });
    expect(await hit()).toMatchObject({ isBlocked: true, timeToBlockExpire: 60 });
    now += 30_000;
    expect(await hit()).toMatchObject({ isBlocked: true, timeToBlockExpire: 30 });
    now += 31_000;
    expect(await hit()).toMatchObject({ totalHits: 1, isBlocked: false });
  });
});
