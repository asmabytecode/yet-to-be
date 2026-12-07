import { Inject, Injectable } from '@nestjs/common';
import {
  type AdminIdeaDetailDto,
  type AdminIdeaDto,
  type AdminIdeaQuery,
  type AdminOfferDto,
  type CityDto,
  type CityInput,
  contactTypeSchema,
  ERROR_CODES,
  type ListResponse,
  type OfferContactDto,
  type PaginationQuery,
  type UpdateIdeaInput,
} from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { isUniqueViolation } from '../../database/errors';
import { PrismaService } from '../../database/prisma.service';
import { UsersRepository } from '../../database/repositories/users.repository';
import type { Idea, Prisma } from '../../generated/prisma/client';
import { CLOCK, type Clock } from '../../platform/clock';
import { pageArgs, toPage } from '../../platform/pagination';
import { ADMIN_AUDIT, AuditService } from '../audit';
import { NotificationsService } from '../notifications';
import { IdeaViewService } from './idea-view.service';
import { parseResources } from './idea.mapper';
import { IdeasService } from './ideas.service';
import { OffersService } from './offers.service';

export interface Moderator {
  userId: string;
  ip: string | null;
}

const notFound = (what: string) =>
  new AppException(404, ERROR_CODES.NOT_FOUND, `${what} not found`);

/**
 * Адмін-дії над ідеями, пропозиціями та містами. Кожна зміна пишеться в журнал у тій самій
 * транзакції, що й сама зміна (правило 18).
 */
@Injectable()
export class ModerationService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(IdeaViewService) private readonly view: IdeaViewService,
    @Inject(IdeasService) private readonly ideas: IdeasService,
    @Inject(OffersService) private readonly offers: OffersService,
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // ---------- Ідеї ----------

  async listIdeas(query: AdminIdeaQuery): Promise<ListResponse<AdminIdeaDto>> {
    const rows = await this.prisma.idea.findMany({
      ...pageArgs(query),
      where: {
        deletedAt: null,
        ...(query.filter === 'hidden' ? { hiddenAt: { not: null } } : {}),
        ...(query.filter === 'reported' ? { reports: { some: { resolvedAt: null } } } : {}),
        ...(query.q === undefined
          ? {}
          : { searchText: { contains: query.q.toLocaleLowerCase('uk') } }),
      },
      orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
    });
    const page = toPage(rows, query.limit, (row) => row);
    return { items: await this.adminViews(page.items), nextCursor: page.nextCursor };
  }

  async getIdea(id: string): Promise<AdminIdeaDetailDto> {
    const idea = await this.ideas.requireAny(id);
    const [dto] = await this.adminViews([idea]);
    if (dto === undefined) throw notFound('Idea');
    const reports = await this.prisma.ideaReport.findMany({
      where: { ideaId: id, resolvedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return {
      ...dto,
      reports: reports.map((report) => ({
        id: report.id,
        reason: report.reason,
        createdAt: report.createdAt.toISOString(),
      })),
    };
  }

  async updateIdea(actor: Moderator, id: string, input: UpdateIdeaInput): Promise<void> {
    const current = await this.ideas.requireAny(id);
    // Фото адміністратор лише прибирає; чуже підставити не може.
    if (typeof input.coverAssetId === 'string' && input.coverAssetId !== current.coverAssetId) {
      throw new AppException(400, ERROR_CODES.VALIDATION_FAILED, 'Validation failed', [
        { path: 'coverAssetId', code: 'custom' },
      ]);
    }
    const data = await this.ideas.changes(current, input);
    await this.prisma.$transaction(async (tx) => {
      await tx.idea.update({ where: { id }, data });
      await this.record(actor, ADMIN_AUDIT.IDEA_UPDATE, 'idea', id, tx, {
        changed: Object.keys(input).sort(),
      });
    });
  }

  async hide(actor: Moderator, id: string, reason: string): Promise<void> {
    const idea = await this.ideas.requireAny(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.idea.update({
        where: { id },
        data: { hiddenAt: this.clock.now(), hiddenReason: reason, hiddenById: actor.userId },
      });
      await this.resolve(id, tx);
      await this.record(actor, ADMIN_AUDIT.IDEA_HIDE, 'idea', id, tx);
    });
    await this.notifications.notify([idea.authorId], {
      kind: 'system',
      text: `Ідею «${idea.title}» приховано. Причина: ${reason}`,
      link: `/my-idea/${id}`,
    });
  }

  async unhide(actor: Moderator, id: string): Promise<void> {
    const idea = await this.ideas.requireAny(id);
    if (idea.hiddenAt === null) return;
    await this.prisma.$transaction(async (tx) => {
      await tx.idea.update({
        where: { id },
        data: { hiddenAt: null, hiddenReason: null, hiddenById: null },
      });
      await this.record(actor, ADMIN_AUDIT.IDEA_UNHIDE, 'idea', id, tx);
    });
    await this.notifications.notify([idea.authorId], {
      kind: 'system',
      text: `Ідею «${idea.title}» знову видно всім.`,
      link: `/ideas/${id}`,
    });
  }

  async dismissReports(actor: Moderator, id: string): Promise<void> {
    await this.ideas.requireAny(id);
    await this.prisma.$transaction(async (tx) => {
      await this.resolve(id, tx);
      await this.record(actor, ADMIN_AUDIT.IDEA_DISMISS_REPORTS, 'idea', id, tx);
    });
  }

  async deleteIdea(actor: Moderator, id: string): Promise<void> {
    await this.ideas.requireAny(id);
    await this.prisma.$transaction(async (tx) => {
      await this.ideas.erase(id, tx);
      await this.record(actor, ADMIN_AUDIT.IDEA_DELETE, 'idea', id, tx);
    });
  }

  // ---------- Пропозиції допомоги ----------

  async listOffers(query: PaginationQuery): Promise<ListResponse<AdminOfferDto>> {
    const rows = await this.prisma.helpOffer.findMany({
      ...pageArgs(query),
      where: { idea: { deletedAt: null } },
      include: { idea: { select: { title: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const names = await this.users.findDisplayNames(rows.map((row) => row.userId));
    return toPage(rows, query.limit, (row) => ({
      id: row.id,
      ideaId: row.ideaId,
      ideaTitle: row.idea.title,
      helperName: names.get(row.userId) ?? '—',
      types: parseResources(row.types),
      message: this.offers.message(row),
      contactType: contactTypeSchema.catch('email').parse(row.contactType),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  /** Контакт — окреме право, і кожен перегляд лишається в журналі. */
  async offerContact(actor: Moderator, id: string): Promise<OfferContactDto> {
    const offer = await this.prisma.helpOffer.findUnique({ where: { id } });
    if (offer === null) throw notFound('Offer');
    await this.record(actor, ADMIN_AUDIT.OFFER_VIEW_CONTACT, 'offer', id);
    return {
      contactType: contactTypeSchema.catch('email').parse(offer.contactType),
      contact: this.offers.contact(offer),
    };
  }

  async deleteOffer(actor: Moderator, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.helpOffer.deleteMany({ where: { id } });
      if (count === 0) throw notFound('Offer');
      await this.record(actor, ADMIN_AUDIT.OFFER_DELETE, 'offer', id, tx);
    });
  }

  // ---------- Міста ----------

  async listCities(): Promise<CityDto[]> {
    const rows = await this.prisma.city.findMany();
    return rows
      .map((row) => ({ id: row.id, name: row.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  }

  async createCity(actor: Moderator, input: CityInput): Promise<CityDto> {
    return this.uniqueName(() =>
      this.prisma.$transaction(async (tx) => {
        const city = await tx.city.create({ data: { name: input.name } });
        await this.record(actor, ADMIN_AUDIT.CITY_CREATE, 'city', city.id, tx);
        return { id: city.id, name: city.name };
      }),
    );
  }

  async renameCity(actor: Moderator, id: string, input: CityInput): Promise<CityDto> {
    return this.uniqueName(() =>
      this.prisma.$transaction(async (tx) => {
        const { count } = await tx.city.updateMany({ where: { id }, data: { name: input.name } });
        if (count === 0) throw notFound('City');
        await this.record(actor, ADMIN_AUDIT.CITY_UPDATE, 'city', id, tx);
        return { id, name: input.name };
      }),
    );
  }

  /** Місто з ідеями чи подіями видалити не можна; з профілів воно просто знімається. */
  async deleteCity(actor: Moderator, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const used =
        (await tx.idea.count({ where: { cityId: id, deletedAt: null } })) +
        (await tx.event.count({ where: { cityId: id, deletedAt: null } }));
      if (used > 0) throw new AppException(409, ERROR_CODES.CONFLICT, 'City is in use');
      await tx.user.updateMany({ where: { cityId: id }, data: { cityId: null } });
      const { count } = await tx.city.deleteMany({ where: { id } });
      if (count === 0) throw notFound('City');
      await this.record(actor, ADMIN_AUDIT.CITY_DELETE, 'city', id, tx);
    });
  }

  // ---------- Внутрішнє ----------

  private async uniqueName<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppException(409, ERROR_CODES.CONFLICT, 'City already exists');
      }
      throw error;
    }
  }

  private async resolve(ideaId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.ideaReport.updateMany({
      where: { ideaId, resolvedAt: null },
      data: { resolvedAt: this.clock.now() },
    });
  }

  private async adminViews(rows: Idea[]): Promise<AdminIdeaDto[]> {
    const views = await this.view.views(rows);
    const reports = await this.prisma.ideaReport.groupBy({
      by: ['ideaId'],
      where: { ideaId: { in: rows.map((row) => row.id) }, resolvedAt: null },
      _count: { _all: true },
    });
    const counts = new Map(reports.map((row) => [row.ideaId, row._count._all]));
    const byId = new Map(rows.map((row) => [row.id, row]));
    return views.map((dto) => ({
      ...dto,
      authorId: byId.get(dto.id)?.authorId ?? '',
      hiddenReason: byId.get(dto.id)?.hiddenReason ?? null,
      openReports: counts.get(dto.id) ?? 0,
    }));
  }

  private record(
    actor: Moderator,
    action: string,
    type: string,
    id: string,
    tx?: Prisma.TransactionClient,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    return this.audit.record(
      {
        actorId: actor.userId,
        action,
        target: { type, id },
        ip: actor.ip,
        ...(metadata === undefined ? {} : { metadata }),
      },
      tx,
    );
  }
}
