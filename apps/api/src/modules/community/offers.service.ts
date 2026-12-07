import { Inject, Injectable } from '@nestjs/common';
import {
  contactTypeSchema,
  type CreateOfferInput,
  ERROR_CODES,
  type MyOfferDto,
  type OfferDto,
  type OwnIdeaDto,
  type Resource,
  RESOURCE_LABELS,
} from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../database/prisma.service';
import { UsersRepository } from '../../database/repositories/users.repository';
import type { HelpOffer } from '../../generated/prisma/client';
import { buildAad, EncryptionService } from '../../infra/crypto/encryption.service';
import { CLOCK, type Clock } from '../../platform/clock';
import { NotificationsService } from '../notifications';
import { IdeaViewService } from './idea-view.service';
import { parseResources } from './idea.mapper';

const aad = (field: 'message' | 'contact', offer: { ideaId: string; userId: string }) =>
  buildAad('help_offers', field, `${offer.ideaId}:${offer.userId}`);

/** Пропозиції допомоги. Текст і контакт — лише зашифровані (правило 5). */
@Injectable()
export class OffersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(IdeaViewService) private readonly view: IdeaViewService,
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(EncryptionService) private readonly encryption: EncryptionService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  message(offer: HelpOffer): string {
    return this.encryption.decrypt(offer.messageEncrypted, aad('message', offer));
  }

  contact(offer: HelpOffer): string {
    return this.encryption.decrypt(offer.contactEncrypted, aad('contact', offer));
  }

  async create(userId: string, ideaId: string, input: CreateOfferInput): Promise<void> {
    const idea = await this.view.requireVisible(ideaId);
    if (idea.authorId === userId) {
      throw new AppException(409, ERROR_CODES.CONFLICT, 'Own idea');
    }
    const key = { ideaId, userId };
    const data = {
      types: JSON.stringify(input.types),
      messageEncrypted: this.encryption.encrypt(input.message, aad('message', key)),
      contactType: input.contactType,
      contactEncrypted: this.encryption.encrypt(input.contact, aad('contact', key)),
      seenAt: null,
    };
    const existing = await this.prisma.helpOffer.findUnique({ where: { ideaId_userId: key } });
    await this.prisma.helpOffer.upsert({
      where: { ideaId_userId: key },
      create: { ...key, ...data },
      update: data,
    });
    // Повторне надсилання оновлює пропозицію, але не сповіщає автора вдруге.
    if (existing !== null) return;
    const names = await this.users.findDisplayNames([userId]);
    const types = input.types.map((type) => RESOURCE_LABELS[type].toLowerCase()).join(', ');
    await this.notifications.notify([idea.authorId], {
      kind: 'help',
      text: `${names.get(userId) ?? 'Хтось'} пропонує допомогу (${types}) для «${idea.title}».`,
      link: `/my-idea/${ideaId}`,
    });
  }

  async mine(userId: string): Promise<MyOfferDto[]> {
    const rows = await this.prisma.helpOffer.findMany({
      where: { userId, idea: { deletedAt: null } },
      include: { idea: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((row) => ({
      id: row.id,
      ideaId: row.ideaId,
      ideaTitle: row.idea.title,
      types: parseResources(row.types),
      seen: row.seenAt !== null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  /** Сторінка «Моя ініціатива»: лише автор бачить контакти; перегляд позначає пропозиції. */
  async ownIdea(userId: string, ideaId: string): Promise<OwnIdeaDto> {
    const idea = await this.view.requireOwn(userId, ideaId);
    const offers = await this.prisma.helpOffer.findMany({
      where: { ideaId },
      orderBy: { createdAt: 'desc' },
    });
    const names = await this.users.findDisplayNames(offers.map((offer) => offer.userId));
    const dtos: OfferDto[] = offers.map((offer) => ({
      id: offer.id,
      helperName: names.get(offer.userId) ?? '—',
      types: parseResources(offer.types),
      message: this.message(offer),
      contactType: contactTypeSchema.catch('email').parse(offer.contactType),
      contact: this.contact(offer),
      isNew: offer.seenAt === null,
      createdAt: offer.createdAt.toISOString(),
    }));
    await this.prisma.helpOffer.updateMany({
      where: { ideaId, seenAt: null },
      data: { seenAt: this.clock.now() },
    });
    const weekAgo = new Date(this.clock.now().getTime() - 7 * 24 * 60 * 60 * 1000);
    return {
      ...(await this.view.view(idea)),
      hiddenReason: idea.hiddenReason,
      canReschedule: idea.hiddenAt === null && (await this.view.cancelledByAuthor(idea)),
      weekInterest: await this.prisma.ideaInterest.count({
        where: { ideaId, createdAt: { gte: weekAgo } },
      }),
      offers: dtos,
    };
  }

  /** Автор позначає ресурс знайденим; помічники з цим ресурсом отримують сповіщення. */
  async markCovered(userId: string, ideaId: string, resource: Resource): Promise<void> {
    const idea = await this.view.requireOwn(userId, ideaId);
    if (!parseResources(idea.resources).includes(resource)) {
      throw new AppException(400, ERROR_CODES.VALIDATION_FAILED, 'Validation failed', [
        { path: 'resource', code: 'custom' },
      ]);
    }
    const covered = parseResources(idea.covered);
    if (covered.includes(resource)) return;
    await this.prisma.idea.update({
      where: { id: ideaId },
      data: { covered: JSON.stringify([...covered, resource]) },
    });
    const offers = await this.prisma.helpOffer.findMany({
      where: { ideaId, types: { contains: `"${resource}"` } },
      select: { userId: true },
    });
    await this.notifications.notify(
      offers.map((offer) => offer.userId),
      {
        kind: 'help',
        text: `«${idea.title}»: ${RESOURCE_LABELS[resource].toLowerCase()} — знайдено. Дякуємо за пропозицію!`,
        link: `/ideas/${ideaId}`,
      },
    );
  }
}
