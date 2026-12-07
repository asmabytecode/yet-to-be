import type { ThrottlerStorage } from '@nestjs/throttler';
import type { PrismaService } from '../database/prisma.service';

interface Row {
  hits: number | bigint;
  resetAt: number;
  blockedUntil: number;
}

/** Лічильник запитів у базі: один на всі копії функції. */
export class DatabaseThrottlerStorage implements ThrottlerStorage {
  constructor(
    private readonly prisma: PrismaService,
    private readonly now: () => number = Date.now,
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ) {
    const now = this.now();
    const id = `${throttlerName}:${key}`;
    const until = now + ttl;
    // Одним запитом: паралельні копії не загублять жодного звернення.
    const rows = await this.prisma.$queryRaw<Row[]>`
      INSERT INTO "rate_limits" ("key", "hits", "resetAt", "blockedUntil")
      VALUES (${id}, 1, ${until}, 0)
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN ("blockedUntil" > 0 AND "blockedUntil" <= ${now})
          OR ("blockedUntil" = 0 AND "resetAt" <= ${now}) THEN 1 ELSE "hits" + 1 END,
        "resetAt" = CASE WHEN ("blockedUntil" > 0 AND "blockedUntil" <= ${now})
          OR ("blockedUntil" = 0 AND "resetAt" <= ${now}) THEN ${until} ELSE "resetAt" END,
        "blockedUntil" = CASE WHEN "blockedUntil" <= ${now} THEN 0 ELSE "blockedUntil" END
      RETURNING "hits", "resetAt", "blockedUntil"`;
    const row = rows[0];
    if (row === undefined) throw new Error('Rate limit row was not returned');
    const totalHits = Number(row.hits);
    let blockedUntil = row.blockedUntil;
    if (blockedUntil === 0 && totalHits > limit) {
      blockedUntil = now + blockDuration;
      await this.prisma.rateLimit.update({ where: { key: id }, data: { blockedUntil } });
    }
    const seconds = (at: number) => Math.max(0, Math.ceil((at - now) / 1000));
    return {
      totalHits,
      timeToExpire: seconds(row.resetAt),
      isBlocked: blockedUntil > now,
      timeToBlockExpire: seconds(blockedUntil),
    };
  }
}
