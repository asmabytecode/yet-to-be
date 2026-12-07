import { randomUUID } from 'node:crypto';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  CATEGORY_LABELS,
  categorySchema,
  type CommunityCounts,
  type CommunityCountsQuery,
  type CommunityState,
  type EventOrigin,
  type PublicEventSummary,
  type CreateIdeaInput,
  ERROR_CODES,
  type IdeaDto,
  type IdeaQuery,
  type ListResponse,
  type OwnIdeaSummary,
  type ReportIdeaInput,
  type ScheduleIdeaInput,
  type UpdateIdeaInput,
} from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { isUniqueViolation } from '../../database/errors';
import { PrismaService } from '../../database/prisma.service';
import type { Idea, Prisma } from '../../generated/prisma/client';
import { CLOCK, type Clock } from '../../platform/clock';
import { MediaUsageRegistry } from '../../platform/media-usage';
import { pageArgs, toPage } from '../../platform/pagination';
import { AuditService } from '../audit';
import { EventsService, PublicEventsService, RegistrationsService } from '../events';
import { MediaService } from '../media';
import { NotificationsService } from '../notifications';
import { ideaNotFound, IdeaViewService } from './idea-view.service';
import { parseResources, searchTextOf } from './idea.mapper';

const NUMBER_ATTEMPTS = 5;
const EVENT_LENGTH_MS = 3 * 60 * 60 * 1000;

const conflict = (message: string) => new AppException(409, ERROR_CODES.CONFLICT, message);
const invalid = (path: string, code: string) =>
  new AppException(400, ERROR_CODES.VALIDATION_FAILED, 'Validation failed', [{ path, code }]);

@Injectable()
export class IdeasService implements OnModuleInit {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(IdeaViewService) private readonly view: IdeaViewService,
    @Inject(MediaService) private readonly media: MediaService,
    @Inject(MediaUsageRegistry) private readonly mediaUsage: MediaUsageRegistry,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(EventsService) private readonly events: EventsService,
    @Inject(RegistrationsService) private readonly registrations: RegistrationsService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PublicEventsService) private readonly publicEvents: PublicEventsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    // Фото, на яке посилається жива ідея, не видаляється з медіатеки.
    this.mediaUsage.register(
      async (assetId) =>
        (await this.prisma.idea.count({ where: { coverAssetId: assetId, deletedAt: null } })) > 0,
    );
  }

  async list(query: IdeaQuery): Promise<ListResponse<IdeaDto>> {
    const rows = await this.prisma.idea.findMany({
      ...pageArgs(query),
      where: {
        deletedAt: null,
        hiddenAt: null,
        eventId: null,
        ...(query.city === undefined ? {} : { cityId: query.city }),
        ...(query.category === undefined ? {} : { category: query.category }),
        ...(query.q === undefined
          ? {}
          : { searchText: { contains: query.q.toLocaleLowerCase('uk') } }),
      },
      orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
    });
    const page = toPage(rows, query.limit, (row) => row);
    return { items: await this.view.views(page.items), nextCursor: page.nextCursor };
  }

  async get(id: string): Promise<IdeaDto> {
    return this.view.view(await this.view.requireVisible(id));
  }

  async create(userId: string, input: CreateIdeaInput): Promise<IdeaDto> {
    await this.assertCity(input.cityId);
    if (input.coverAssetId !== null) await this.media.assertOwned(input.coverAssetId, userId);
    const data = {
      authorId: userId,
      title: input.title,
      searchText: searchTextOf(input.title, input.description),
      category: input.category,
      cityId: input.cityId,
      description: input.description,
      resources: JSON.stringify(input.resources),
      needs: input.needs,
      goal: input.goal,
      fundUrl: input.fundUrl,
      fundGot: input.fundGot,
      fundNeed: input.fundNeed,
      coverPalette: input.coverPalette,
      coverAssetId: input.coverAssetId,
    };
    for (let attempt = 1; ; attempt += 1) {
      const last = await this.prisma.idea.aggregate({ _max: { number: true } });
      try {
        const idea = await this.prisma.idea.create({
          data: { ...data, number: (last._max.number ?? 0) + 1 },
        });
        return await this.view.view(idea);
      } catch (error) {
        // Паралельне створення взяло той самий номер — беремо наступний.
        if (!isUniqueViolation(error) || attempt >= NUMBER_ATTEMPTS) throw error;
      }
    }
  }

  async update(userId: string, id: string, input: UpdateIdeaInput): Promise<IdeaDto> {
    const current = await this.view.requireOwn(userId, id);
    if (input.coverAssetId !== undefined && input.coverAssetId !== null) {
      if (input.coverAssetId !== current.coverAssetId) {
        await this.media.assertOwned(input.coverAssetId, userId);
      }
    }
    const idea = await this.prisma.idea.update({
      where: { id },
      data: await this.changes(current, input),
    });
    return this.view.view(idea);
  }

  /** Спільне для автора й адміністратора: кожне поле перелічено явно. */
  async changes(current: Idea, input: UpdateIdeaInput): Promise<Prisma.IdeaUpdateInput> {
    if (input.cityId !== undefined) await this.assertCity(input.cityId);
    const data: Prisma.IdeaUpdateInput = {
      searchText: searchTextOf(
        input.title ?? current.title,
        input.description ?? current.description,
      ),
    };
    if (input.title !== undefined) data.title = input.title;
    if (input.category !== undefined) data.category = input.category;
    if (input.cityId !== undefined) data.cityId = input.cityId;
    if (input.description !== undefined) data.description = input.description;
    if (input.needs !== undefined) data.needs = input.needs;
    if (input.goal !== undefined) data.goal = input.goal;
    if (input.fundUrl !== undefined) data.fundUrl = input.fundUrl;
    if (input.fundGot !== undefined) data.fundGot = input.fundGot;
    if (input.fundNeed !== undefined) data.fundNeed = input.fundNeed;
    if (input.coverPalette !== undefined) data.coverPalette = input.coverPalette;
    if (input.coverAssetId !== undefined) data.coverAssetId = input.coverAssetId;
    if (input.resources !== undefined) {
      const resources = input.resources;
      data.resources = JSON.stringify(resources);
      data.covered = JSON.stringify(
        parseResources(current.covered).filter((item) => resources.includes(item)),
      );
    }
    return data;
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.view.requireOwn(userId, id);
    await this.erase(id);
  }

  /** М'яке видалення; пропозиції з контактами та інтерес стираються одразу. */
  async erase(id: string, tx?: Prisma.TransactionClient): Promise<void> {
    const run = async (client: Prisma.TransactionClient) => {
      await client.helpOffer.deleteMany({ where: { ideaId: id } });
      await client.ideaInterest.deleteMany({ where: { ideaId: id } });
      await client.idea.update({
        where: { id },
        data: { deletedAt: this.clock.now(), interestCount: 0 },
      });
    };
    await (tx === undefined ? this.prisma.$transaction(run) : run(tx));
  }

  async setInterest(userId: string, id: string, wanted: boolean): Promise<IdeaDto> {
    const idea = await this.view.requireVisible(id);
    if (idea.authorId === userId) throw conflict('Own idea');
    if (wanted) await this.addInterest(userId, idea);
    else {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.ideaInterest.deleteMany({ where: { ideaId: id, userId } });
        if (count > 0) {
          await tx.idea.update({ where: { id }, data: { interestCount: { decrement: 1 } } });
        }
      });
    }
    return this.get(id);
  }

  private async addInterest(userId: string, idea: Idea): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.ideaInterest.create({ data: { ideaId: idea.id, userId } });
        await tx.idea.update({
          where: { id: idea.id },
          data: { interestCount: { increment: 1 } },
        });
      });
    } catch (error) {
      if (isUniqueViolation(error)) return;
      throw error;
    }
  }

  async report(userId: string, id: string, input: ReportIdeaInput): Promise<void> {
    const idea = await this.view.requireVisible(id);
    if (idea.authorId === userId) throw conflict('Own idea');
    await this.prisma.ideaReport.upsert({
      where: { ideaId_userId: { ideaId: id, userId } },
      create: { ideaId: id, userId, reason: input.reason },
      update: { reason: input.reason, resolvedAt: null },
    });
  }

  /** Автор призначає дату: з ідеї створюється опублікована подія. */
  async schedule(userId: string, id: string, input: ScheduleIdeaInput): Promise<{ slug: string }> {
    const idea = await this.view.requireOwn(userId, id);
    if (idea.hiddenAt !== null) throw conflict('Idea is hidden');
    const startsAt = new Date(input.startsAt);
    if (startsAt <= this.clock.now()) throw invalid('startsAt', 'too_small');

    // Повторно призначити можна лише подію, яку скасував сам автор.
    const previous = idea.eventId;
    if (previous !== null && !(await this.view.cancelledByAuthor(idea))) {
      throw conflict('Already scheduled');
    }

    // Спершу «займаємо» ідею: два паралельні запити не створять дві події.
    const eventId = randomUUID();
    const { count } = await this.prisma.idea.updateMany({
      where: { id, eventId: previous, deletedAt: null },
      data: { eventId },
    });
    if (count === 0) throw conflict('Already scheduled');
    let slug: string;
    let when: string;
    try {
      const category = categorySchema.catch('other').parse(idea.category);
      const event = await this.events.createFromIdea({
        id: eventId,
        authorId: userId,
        title: idea.title,
        summary: idea.description.replace(/\s+/g, ' ').slice(0, 300),
        description: idea.description,
        startsAt,
        endsAt: new Date(startsAt.getTime() + EVENT_LENGTH_MS),
        venueName: input.place,
        category,
        cityId: idea.cityId,
        entry: input.entry,
        price: input.price,
        tags: [category],
        coverAssetId: idea.coverAssetId,
      });
      slug = event.slug;
      when = await this.events.describeWhen(event);
    } catch (error) {
      await this.prisma.idea.update({ where: { id }, data: { eventId: previous } });
      throw error;
    }
    await this.audit.record({
      actorId: userId,
      action: 'idea.scheduled',
      target: { type: 'idea', id },
      metadata: { eventId, category: CATEGORY_LABELS[categorySchema.parse(idea.category)] },
    });
    const interested = await this.prisma.ideaInterest.findMany({
      where: { ideaId: id },
      select: { userId: true },
    });
    await this.notifications.notify(
      interested.map((row) => row.userId),
      {
        kind: 'event',
        text: `«${idea.title}» отримала дату: ${when}. Квиток уже в Афіші.`,
        link: `/events/${slug}`,
      },
    );
    return { slug };
  }

  /** Автор переносить свою подію; записані отримують сповіщення. */
  async reschedule(
    userId: string,
    id: string,
    input: ScheduleIdeaInput,
  ): Promise<{ slug: string }> {
    const eventId = await this.requireOwnEvent(userId, id);
    const startsAt = new Date(input.startsAt);
    if (startsAt <= this.clock.now()) throw invalid('startsAt', 'too_small');
    const event = await this.events.rescheduleByAuthor(eventId, userId, {
      startsAt,
      venueName: input.place,
      entry: input.entry,
      price: input.price,
    });
    await this.audit.record({
      actorId: userId,
      action: 'idea.event_rescheduled',
      target: { type: 'idea', id },
      metadata: { eventId },
    });
    return { slug: event.slug };
  }

  async cancelEvent(userId: string, id: string): Promise<void> {
    const eventId = await this.requireOwnEvent(userId, id);
    await this.events.cancelByAuthor(eventId, userId);
    await this.audit.record({
      actorId: userId,
      action: 'idea.event_cancelled',
      target: { type: 'idea', id },
      metadata: { eventId },
    });
  }

  /** Подія з моєї ідеї; приховану ідею (і її подію) автор не змінює. */
  private async requireOwnEvent(userId: string, id: string): Promise<string> {
    const idea = await this.view.requireOwn(userId, id);
    if (idea.hiddenAt !== null) throw conflict('Idea is hidden');
    if (idea.eventId === null) throw conflict('Not scheduled');
    return idea.eventId;
  }

  async state(userId: string): Promise<CommunityState> {
    const [interests, own, goingEventIds, unreadNotifications] = await Promise.all([
      this.prisma.ideaInterest.findMany({ where: { userId }, select: { ideaId: true } }),
      this.prisma.idea.findMany({
        where: { authorId: userId, deletedAt: null },
        select: { id: true },
      }),
      this.registrations.upcomingEventIds(userId),
      this.notifications.unreadCount(userId),
    ]);
    const fromIdeas = await this.prisma.idea.findMany({
      where: {
        eventId: { not: null },
        deletedAt: null,
        hiddenAt: null,
        interests: { some: { userId } },
      },
      select: { eventId: true },
    });
    return {
      interestedEventIds: fromIdeas.flatMap((row) => (row.eventId === null ? [] : [row.eventId])),
      interestedIdeaIds: interests.map((row) => row.ideaId),
      ownIdeaIds: own.map((row) => row.id),
      goingEventIds,
      unreadNotifications,
    };
  }

  /** «Браслети · цікавила»: майбутні події з ідей, які мене цікавили. */
  async listInterestEvents(userId: string): Promise<PublicEventSummary[]> {
    const { interestedEventIds } = await this.state(userId);
    const events = await this.prisma.event.findMany({
      where: {
        id: { in: interestedEventIds },
        deletedAt: null,
        status: 'published',
        endsAt: { gte: this.clock.now() },
      },
      orderBy: { startsAt: 'asc' },
      take: 100,
    });
    return this.publicEvents.summaries(events);
  }

  async counts(query: CommunityCountsQuery): Promise<CommunityCounts> {
    const city = query.city === undefined ? {} : { cityId: query.city };
    const [ideas, events] = await Promise.all([
      this.prisma.idea.count({
        where: { deletedAt: null, hiddenAt: null, eventId: null, ...city },
      }),
      this.prisma.event.count({
        where: {
          deletedAt: null,
          status: 'published',
          endsAt: { gte: this.clock.now() },
          ...(query.city === undefined ? {} : { OR: [{ cityId: query.city }, { cityId: null }] }),
        },
      }),
    ]);
    return { ideas, events };
  }

  async eventOrigin(slug: string): Promise<EventOrigin> {
    const event = await this.prisma.event.findFirst({
      where: { slug, deletedAt: null, status: { in: ['published', 'cancelled'] } },
      select: { id: true },
    });
    const idea =
      event === null
        ? null
        : await this.prisma.idea.findFirst({
            where: { eventId: event.id, deletedAt: null, hiddenAt: null },
            select: { id: true, interestCount: true },
          });
    return { idea };
  }

  /** «Моє → Цікавить»: приховані й видалені ідеї не показуються. */
  async listInterested(userId: string): Promise<IdeaDto[]> {
    const rows = await this.prisma.ideaInterest.findMany({
      where: { userId, idea: { deletedAt: null, hiddenAt: null } },
      include: { idea: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return this.view.views(rows.map((row) => row.idea));
  }

  async listOwn(userId: string): Promise<OwnIdeaSummary[]> {
    const rows = await this.prisma.idea.findMany({
      where: { authorId: userId, deletedAt: null },
      orderBy: { number: 'desc' },
      take: 100,
    });
    const views = await this.view.views(rows);
    const hidden = new Map(rows.map((row) => [row.id, row.hiddenReason]));
    const offers = await this.prisma.helpOffer.findMany({
      where: { ideaId: { in: rows.map((row) => row.id) } },
      select: { ideaId: true, seenAt: true },
    });
    const events = await this.prisma.event.findMany({
      where: {
        id: { in: rows.flatMap((row) => (row.eventId === null ? [] : [row.eventId])) },
        status: 'published',
        deletedAt: null,
      },
      select: { id: true, startsAt: true },
    });
    const starts = new Map(events.map((event) => [event.id, event.startsAt.toISOString()]));
    const eventIds = new Map(rows.map((row) => [row.id, row.eventId]));
    return views.map((dto) => {
      const own = offers.filter((offer) => offer.ideaId === dto.id);
      return {
        ...dto,
        hiddenReason: hidden.get(dto.id) ?? null,
        offerCount: own.length,
        newOfferCount: own.filter((offer) => offer.seenAt === null).length,
        eventStartsAt: starts.get(eventIds.get(dto.id) ?? '') ?? null,
      };
    });
  }

  private async assertCity(cityId: string): Promise<void> {
    if ((await this.prisma.city.count({ where: { id: cityId } })) === 0) {
      throw invalid('cityId', 'custom');
    }
  }

  /** Для інших сервісів модуля. */
  async requireAny(id: string): Promise<Idea> {
    const idea = await this.prisma.idea.findFirst({ where: { id, deletedAt: null } });
    if (idea === null) throw ideaNotFound();
    return idea;
  }
}
