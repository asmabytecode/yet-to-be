import { Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, type IdeaDto } from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { UsersRepository } from '../../database/repositories/users.repository';
import type { Idea } from '../../generated/prisma/client';
import { MediaService } from '../media';
import { toIdeaDto } from './idea.mapper';

export const ideaNotFound = () => new AppException(404, ERROR_CODES.NOT_FOUND, 'Idea not found');

/** Читання ідей і збирання DTO одним набором запитів (без N+1). */
@Injectable()
export class IdeaViewService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(MediaService) private readonly media: MediaService,
  ) {}

  async views(ideas: readonly Idea[]): Promise<IdeaDto[]> {
    if (ideas.length === 0) return [];
    const [authors, cities, events, covers] = await Promise.all([
      this.users.findAuthors(ideas.map((idea) => idea.authorId)),
      this.prisma.city.findMany({ where: { id: { in: ideas.map((idea) => idea.cityId) } } }),
      this.prisma.event.findMany({
        where: {
          id: { in: ideas.flatMap((idea) => (idea.eventId === null ? [] : [idea.eventId])) },
          deletedAt: null,
          status: { in: ['published', 'cancelled'] },
        },
        select: { id: true, slug: true },
      }),
      this.media.publicImages(
        ideas.flatMap((idea) => (idea.coverAssetId === null ? [] : [idea.coverAssetId])),
      ),
    ]);
    const cityNames = new Map(cities.map((city) => [city.id, city.name]));
    const slugs = new Map(events.map((event) => [event.id, event.slug]));
    return ideas.map((idea) =>
      toIdeaDto(idea, {
        authorName: authors.get(idea.authorId)?.displayName ?? '—',
        authorHandle: authors.get(idea.authorId)?.handle ?? '',
        city: { id: idea.cityId, name: cityNames.get(idea.cityId) ?? '—' },
        cover: idea.coverAssetId === null ? null : (covers.get(idea.coverAssetId) ?? null),
        eventSlug: idea.eventId === null ? null : (slugs.get(idea.eventId) ?? null),
      }),
    );
  }

  async view(idea: Idea): Promise<IdeaDto> {
    const [dto] = await this.views([idea]);
    if (dto === undefined) throw ideaNotFound();
    return dto;
  }

  /** Подію ідеї скасував сам автор (а не команда сайту). */
  async cancelledByAuthor(idea: Pick<Idea, 'eventId' | 'authorId'>): Promise<boolean> {
    if (idea.eventId === null) return false;
    const count = await this.prisma.event.count({
      where: {
        id: idea.eventId,
        status: 'cancelled',
        updatedById: idea.authorId,
        deletedAt: null,
      },
    });
    return count > 0;
  }

  /** Видима всім: не видалена й не прихована. */
  async requireVisible(id: string): Promise<Idea> {
    const idea = await this.prisma.idea.findFirst({
      where: { id, deletedAt: null, hiddenAt: null },
    });
    if (idea === null) throw ideaNotFound();
    return idea;
  }

  /** Власна ідея (навіть прихована). Чужа дає той самий 404, що й неіснуюча. */
  async requireOwn(userId: string, id: string): Promise<Idea> {
    const idea = await this.prisma.idea.findFirst({
      where: { id, authorId: userId, deletedAt: null },
    });
    if (idea === null) throw ideaNotFound();
    return idea;
  }
}
