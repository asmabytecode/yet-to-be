import { Controller, Get, Headers, Inject } from '@nestjs/common';
import { ERROR_CODES } from '@yet-to-be/shared';
import { AppException } from '../../common/app-exception';
import { Public } from '../../common/decorators';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../database/prisma.service';
import { HashingService } from '../../infra/crypto/hashing.service';
import { InterestDigestService } from './interest-digest.service';

/** Щоденний запуск з Vercel Cron: тижневі сповіщення й прибирання старих лічильників. */
@Controller('cron')
export class CronController {
  constructor(
    @Inject(InterestDigestService) private readonly digest: InterestDigestService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(HashingService) private readonly hashing: HashingService,
    @Inject(AppConfigService) private readonly config: AppConfigService,
  ) {}

  @Get('daily')
  @Public()
  async daily(@Headers('authorization') header: string | undefined): Promise<{ status: 'ok' }> {
    const secret = this.config.cronSecret;
    // Без секрету чи з чужим — «такої сторінки немає».
    if (secret === undefined || !this.hashing.safeEqual(header ?? '', `Bearer ${secret}`)) {
      throw new AppException(404, ERROR_CODES.NOT_FOUND, 'Not found');
    }
    await this.digest.run();
    const now = Date.now();
    await this.prisma.rateLimit.deleteMany({
      where: { resetAt: { lt: now }, blockedUntil: { lt: now } },
    });
    return { status: 'ok' };
  }
}
