import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../database/prisma.service';
import { CLOCK, type Clock } from '../../platform/clock';
import { NotificationsService } from '../notifications';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 60 * 1000;
const BATCH = 200;
const PLURAL = new Intl.PluralRules('uk');

/** «1 людина зацікавилась», «3 людини зацікавились», «12 людей зацікавились». */
export function growthText(count: number): string {
  const form = PLURAL.select(count);
  if (form === 'one') return `+${String(count)} людина зацікавилась`;
  return `+${String(count)} ${form === 'few' ? 'людини' : 'людей'} зацікавились`;
}

/**
 * Раз на тиждень автор дізнається, скільки людей додалось до його ідеї.
 * Перевірка щогодини в процесі API, а на Vercel — щодня з cron; `digestAt` не дає надіслати двічі.
 */
@Injectable()
export class InterestDigestService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InterestDigestService.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AppConfigService) private readonly config: AppConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.serverless) return;
    this.timer = setInterval(() => {
      this.run().catch((error: unknown) => {
        this.logger.error(
          `Interest digest failed: ${error instanceof Error ? error.message : 'unknown error'}`,
        );
      });
    }, CHECK_EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    const now = this.clock.now();
    const weekAgo = new Date(now.getTime() - WEEK_MS);
    const due = await this.prisma.idea.findMany({
      where: {
        deletedAt: null,
        hiddenAt: null,
        eventId: null,
        OR: [{ digestAt: { lte: weekAgo } }, { digestAt: null, createdAt: { lte: weekAgo } }],
      },
      take: BATCH,
    });
    for (const idea of due) {
      // Умовне оновлення: паралельний запуск не надішле те саме вдруге.
      const { count } = await this.prisma.idea.updateMany({
        where: { id: idea.id, digestAt: idea.digestAt },
        data: { digestAt: now },
      });
      if (count === 0) continue;
      const growth = await this.prisma.ideaInterest.count({
        where: { ideaId: idea.id, createdAt: { gt: idea.digestAt ?? idea.createdAt } },
      });
      if (growth === 0) continue;
      const goal = idea.goal === null ? '' : ` із ${String(idea.goal)}`;
      await this.notifications.notify([idea.authorId], {
        kind: 'interest',
        text: `${growthText(growth)} твоєю ідеєю «${idea.title}». Уже ${String(idea.interestCount)}${goal}.`,
        link: `/my-idea/${idea.id}`,
      });
    }
  }
}
