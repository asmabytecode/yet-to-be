import { Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type ListResponse,
  type NotificationDto,
  type NotificationKind,
  notificationKindSchema,
  type PaginationQuery,
  type SendNotificationInput,
  type SendNotificationResult,
} from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import type { Notification } from '../../generated/prisma/client';
import { HashingService } from '../../infra/crypto/hashing.service';
import { CLOCK, type Clock } from '../../platform/clock';
import { pageArgs, toPage } from '../../platform/pagination';
import { ADMIN_AUDIT, AuditService } from '../audit';
import { PushService } from './push.service';

export interface NewNotification {
  kind: NotificationKind;
  text: string;
  /** Внутрішній шлях сайту. */
  link: string | null;
}

/** Скільки рядків вставляється одним запитом (ліміт параметрів SQLite). */
const BATCH = 500;

const toDto = (row: Notification): NotificationDto => ({
  id: row.id,
  kind: notificationKindSchema.catch('system').parse(row.kind),
  text: row.text,
  link: row.link,
  read: row.readAt !== null,
  createdAt: row.createdAt.toISOString(),
});

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(HashingService) private readonly hashing: HashingService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PushService) private readonly push: PushService,
  ) {}

  async notify(userIds: readonly string[], notification: NewNotification): Promise<void> {
    const unique = [...new Set(userIds)];
    for (let start = 0; start < unique.length; start += BATCH) {
      await this.prisma.notification.createMany({
        data: unique.slice(start, start + BATCH).map((userId) => ({ userId, ...notification })),
      });
    }
    this.push.enqueue(unique, notification);
  }

  async listMine(userId: string, query: PaginationQuery): Promise<ListResponse<NotificationDto>> {
    const rows = await this.prisma.notification.findMany({
      ...pageArgs(query),
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return toPage(rows, query.limit, toDto);
  }

  unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  /** Чужий id нічого не змінює: умова завжди містить userId із сесії. */
  async markRead(userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: this.clock.now() },
    });
  }

  /** Розсилка з адмінки: всім, мешканцям міста або одній людині. */
  async send(
    actor: { userId: string; ip: string | null },
    input: SendNotificationInput,
  ): Promise<SendNotificationResult> {
    const recipients = await this.recipients(input.audience);
    await this.notify(recipients, { kind: 'system', text: input.text, link: input.link });
    await this.audit.record({
      actorId: actor.userId,
      action: ADMIN_AUDIT.NOTIFICATION_SEND,
      target: { type: 'notification', id: input.audience.type },
      // Без тексту й email: лише кому й скільки.
      metadata: {
        audience: input.audience.type,
        recipients: recipients.length,
        ...(input.audience.type === 'city' ? { cityId: input.audience.cityId } : {}),
      },
      ip: actor.ip,
    });
    return { recipients: recipients.length };
  }

  private async recipients(audience: SendNotificationInput['audience']): Promise<string[]> {
    if (audience.type === 'user') {
      const user = await this.prisma.user.findUnique({
        where: { emailBlindIndex: this.hashing.blindIndex(audience.email) },
        select: { id: true },
      });
      if (user === null) {
        throw new AppException(404, ERROR_CODES.NOT_FOUND, 'Recipient not found');
      }
      return [user.id];
    }
    const users = await this.prisma.user.findMany({
      where: { status: 'active', ...(audience.type === 'city' ? { cityId: audience.cityId } : {}) },
      select: { id: true },
    });
    return users.map((user) => user.id);
  }
}
