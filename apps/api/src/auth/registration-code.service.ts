import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@yet-to-be/shared';
import { AppException } from '../common/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../database/prisma.service';
import { HashingService } from '../infra/crypto/hashing.service';

@Injectable()
export class RegistrationCodeService {
  constructor(
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(HashingService) private readonly hashing: HashingService,
  ) {}

  async confirm(email: string, code?: string): Promise<Date | undefined> {
    const delivery = this.config.emailDelivery;
    if (!delivery) return undefined;
    const emailKey = this.hashing.blindIndex(email);
    const now = Math.floor(Date.now() / 1000);
    if (code !== undefined) {
      const digest = this.hashing.registrationCodeHash(emailKey, code);
      const active = { emailKey, attempts: { gt: 0 }, sentAt: { gt: now - 600 } };
      const accepted = await this.db.registrationCode.deleteMany({ where: { ...active, digest } });
      if (accepted.count === 1) return new Date();
      await this.db.registrationCode.updateMany({
        where: { ...active, digest: { not: digest } },
        data: { attempts: { decrement: 1 } },
      });
      throw new AppException(400, ERROR_CODES.EMAIL_CODE_INVALID, 'Invalid or expired email code');
    }
    const value = randomInt(1_000_000).toString().padStart(6, '0');
    const digest = this.hashing.registrationCodeHash(emailKey, value);
    await this.db.registrationCode.deleteMany({ where: { sentAt: { lte: now - 600 } } });
    const reserved = await this.db.$executeRaw`
      INSERT INTO registration_codes (emailKey, digest, sentAt, attempts)
      VALUES (${emailKey}, ${digest}, ${now}, 5)
      ON CONFLICT(emailKey) DO UPDATE SET digest = excluded.digest, sentAt = excluded.sentAt, attempts = 5
      WHERE registration_codes.sentAt <= ${now - 60}`;
    if (reserved === 0)
      throw new AppException(429, ERROR_CODES.RATE_LIMITED, 'Please wait before resending');
    try {
      const subject = 'Підтвердження пошти YET TO BE';
      const text = `Ваш код реєстрації: ${value}. Він діє 10 хвилин. Якщо ви не реєструвалися, проігноруйте лист.`;
      const brevo = delivery.provider === 'brevo';
      const endpoint = brevo
        ? 'https://api.brevo.com/v3/smtp/email'
        : 'https://api.resend.com/emails';
      const headers = new Headers({ 'Content-Type': 'application/json' });
      if (brevo) headers.set('api-key', delivery.key);
      else headers.set('Authorization', `Bearer ${delivery.key}`);
      const body = brevo
        ? {
            sender: { email: delivery.from, name: 'YET TO BE' },
            to: [{ email }],
            subject,
            textContent: text,
          }
        : { from: delivery.from, to: [email], subject, text };
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers,
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error('Mail service unavailable');
    } catch {
      await this.db.registrationCode.deleteMany({ where: { emailKey, digest, sentAt: now } });
      throw new AppException(503, ERROR_CODES.NOT_READY, 'Email delivery unavailable');
    }
    throw new AppException(428, ERROR_CODES.EMAIL_CODE_SENT, 'Check your email');
  }
}
