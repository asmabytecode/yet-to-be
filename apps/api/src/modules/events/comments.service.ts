import { Inject, Injectable } from '@nestjs/common';
import type { CommentDto, ListResponse, PaginationQuery } from '@yet-to-be/shared';
import { ERROR_CODES } from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { pageArgs, toPage } from '../../platform/pagination';
import { AuditService } from '../audit';
import type { EventActor } from './events.service';

const AUTHOR = { user: { select: { displayName: true, handle: true } } } as const;

interface CommentRow {
  id: string;
  body: string;
  createdAt: Date;
  user: { displayName: string; handle: string | null };
}

const toDto = (row: CommentRow): CommentDto => ({
  id: row.id,
  authorName: row.user.displayName,
  authorHandle: row.user.handle ?? '',
  body: row.body,
  createdAt: row.createdAt.toISOString(),
});

const notFound = () => new AppException(404, ERROR_CODES.NOT_FOUND, 'Not found');

@Injectable()
export class CommentsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /** Читати й писати можна лише там, де є публічна сторінка (опублікована або скасована подія). */
  async listPublic(eventId: string, query: PaginationQuery): Promise<ListResponse<CommentDto>> {
    await this.requireEvent(eventId, true);
    return this.page(eventId, query);
  }

  /** Для команди: коментарі будь-якої невидаленої події. */
  async listForTeam(eventId: string, query: PaginationQuery): Promise<ListResponse<CommentDto>> {
    await this.requireEvent(eventId, false);
    return this.page(eventId, query);
  }

  async create(userId: string, eventId: string, body: string): Promise<CommentDto> {
    await this.requireEvent(eventId, true);
    const row = await this.prisma.eventComment.create({
      data: { eventId, userId, body },
      include: AUTHOR,
    });
    return toDto(row);
  }

  /** Свій коментар; чужий для автора запиту «не існує». */
  async removeOwn(userId: string, eventId: string, id: string): Promise<void> {
    const { count } = await this.prisma.eventComment.deleteMany({
      where: { id, eventId, userId },
    });
    if (count === 0) throw notFound();
  }

  async removeByTeam(actor: EventActor, eventId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.eventComment.deleteMany({ where: { id, eventId } });
      if (count === 0) throw notFound();
      await this.audit.record(
        {
          actorId: actor.userId,
          action: 'event.comment_removed',
          target: { type: 'event', id: eventId },
          metadata: { commentId: id },
          ip: actor.ip,
        },
        tx,
      );
    });
  }

  private async page(eventId: string, query: PaginationQuery): Promise<ListResponse<CommentDto>> {
    const rows = await this.prisma.eventComment.findMany({
      ...pageArgs(query),
      where: { eventId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: AUTHOR,
    });
    return toPage(rows, query.limit, toDto);
  }

  private async requireEvent(id: string, publicOnly: boolean): Promise<void> {
    const count = await this.prisma.event.count({
      where: {
        id,
        deletedAt: null,
        ...(publicOnly ? { status: { in: ['published', 'cancelled'] } } : {}),
      },
    });
    if (count === 0) throw notFound();
  }
}
