import { Inject, Injectable } from '@nestjs/common';
import { type PushConfig, type PushSubscribeInput, pushSubscribeSchema } from '@yet-to-be/shared';
import { sendNotification } from 'web-push';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../database/prisma.service';
import { buildAad, EncryptionService } from '../../infra/crypto/encryption.service';
import { HashingService } from '../../infra/crypto/hashing.service';
import { CLOCK, type Clock } from '../../platform/clock';
import { JobQueue } from '../../platform/job-queue';

const JOB = 'notifications.push';
/** Скільки людей читається одним запитом (ліміт параметрів SQLite). */
const USERS_BATCH = 500;
/** Скільки пристроїв отримує сповіщення одночасно. */
const PARALLEL = 20;
/** Пристроїв на людину: старіші забуваються. */
const MAX_DEVICES = 10;

export interface PushMessage {
  text: string;
  link: string | null;
}

const aad = (id: string) => buildAad('push_subscriptions', 'subscription', id);

@Injectable()
export class PushService {
  constructor(
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(EncryptionService) private readonly encryption: EncryptionService,
    @Inject(HashingService) private readonly hashing: HashingService,
    @Inject(JobQueue) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.jobs.register(JOB, (payload) =>
      this.deliver(JSON.parse(payload.userIds ?? '[]') as string[], {
        text: payload.text ?? '',
        link: payload.link ?? null,
      }),
    );
  }

  publicConfig(): PushConfig {
    return { publicKey: this.config.push?.publicKey ?? null };
  }

  /** Пристрій належить тому, хто підписав його останнім. */
  async subscribe(userId: string, sessionId: string, input: PushSubscribeInput): Promise<void> {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
      select: { familyId: true },
    });
    if (session === null) return;
    const endpointHash = this.hashing.sha256(input.endpoint);
    await this.prisma.pushSubscription.deleteMany({ where: { endpointHash } });
    const id = crypto.randomUUID();
    await this.prisma.pushSubscription.create({
      data: {
        id,
        userId,
        sessionFamilyId: session.familyId,
        endpointHash,
        subscriptionEncrypted: this.encryption.encrypt(JSON.stringify(input), aad(id)),
      },
    });
    const extra = await this.prisma.pushSubscription.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: MAX_DEVICES,
      select: { id: true },
    });
    if (extra.length > 0) {
      await this.prisma.pushSubscription.deleteMany({
        where: { id: { in: extra.map((row) => row.id) } },
      });
    }
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpointHash: this.hashing.sha256(endpoint) },
    });
  }

  /** Надсилання після відповіді клієнту. Без повторів, щоб ніхто не отримав двічі. */
  enqueue(userIds: readonly string[], message: PushMessage): void {
    if (this.config.push === null || userIds.length === 0) return;
    this.jobs.enqueue(
      JOB,
      {
        userIds: JSON.stringify(userIds),
        text: message.text,
        ...(message.link === null ? {} : { link: message.link }),
      },
      { retries: 0 },
    );
  }

  private async deliver(userIds: string[], message: PushMessage): Promise<void> {
    const vapidDetails = this.config.push;
    if (vapidDetails === null) return;
    const payload = JSON.stringify({
      title: 'YET TO BE',
      body: message.text.slice(0, 300),
      url: message.link ?? '/notifications',
    });
    for (let start = 0; start < userIds.length; start += USERS_BATCH) {
      const rows = await this.activeSubscriptions(userIds.slice(start, start + USERS_BATCH));
      for (let at = 0; at < rows.length; at += PARALLEL) {
        // Збій одного пристрою не зупиняє решту.
        await Promise.allSettled(
          rows.slice(at, at + PARALLEL).map(async (row) => {
            const subscription = pushSubscribeSchema.parse(
              JSON.parse(this.encryption.decrypt(row.subscriptionEncrypted, aad(row.id))),
            );
            try {
              await sendNotification(subscription, payload, {
                vapidDetails,
                TTL: 86_400,
                timeout: 10_000,
              });
            } catch (error) {
              const status = (error as { statusCode?: number }).statusCode;
              // Підписки більше не існує — прибираємо.
              if (status === 404 || status === 410) {
                await this.prisma.pushSubscription.deleteMany({ where: { id: row.id } });
              }
            }
          }),
        );
      }
    }
  }

  /** Лише активні акаунти й пристрої, з яких не вийшли (вихід, відкликання сесії, пароль). */
  private async activeSubscriptions(userIds: string[]) {
    const rows = await this.prisma.pushSubscription.findMany({
      where: { userId: { in: userIds } },
    });
    if (rows.length === 0) return [];
    const [sessions, users] = await Promise.all([
      this.prisma.session.findMany({
        where: {
          userId: { in: userIds },
          revokedAt: null,
          expiresAt: { gt: this.clock.now() },
        },
        select: { familyId: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: userIds }, status: 'active' },
        select: { id: true },
      }),
    ]);
    const families = new Set(sessions.map((session) => session.familyId));
    const active = new Set(users.map((user) => user.id));
    return rows.filter((row) => families.has(row.sessionFamilyId) && active.has(row.userId));
  }
}
