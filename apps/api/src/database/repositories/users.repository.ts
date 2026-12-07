import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { handleSchema } from '@yet-to-be/shared';
import { handleBase } from '../../common/handle';
import type { Session, User } from '../../generated/prisma/client';
import {
  isNotFound,
  isUniqueViolation,
  RecordNotFoundError,
  UniqueConstraintError,
} from '../errors';
import { PrismaService } from '../prisma.service';
import type { CreateSessionInput } from './sessions.repository';

export interface CreateUserInput {
  /** id генерується застосунком заздалегідь: він потрібен як частина AAD при шифруванні. */
  id: string;
  /** Уже зашифрований email (шифрування — відповідальність сервісного шару). */
  emailEncrypted: string;
  emailBlindIndex: string;
  /** null для акаунтів, створених лише через Google. */
  passwordHash: string | null;
  displayName: string;
  /** Не заданий — репозиторій підбере вільний за іменем. */
  handle?: string;
  cityId?: string;
  /** Для акаунтів, створених через Google (email підтверджено провайдером). */
  emailVerifiedAt?: Date;
}

export interface OAuthLinkInput {
  provider: string;
  providerAccountId: string;
}

export interface ProfileUpdate {
  displayName?: string;
  handle?: string;
  firstNameEncrypted?: string | null;
  lastNameEncrypted?: string | null;
  bio?: string | null;
  cityId?: string | null;
}

interface UserUpdate extends ProfileUpdate {
  displayName?: string;
  emailEncrypted?: string;
  emailBlindIndex?: string;
  emailVerifiedAt?: Date | null;
  passwordHash?: string;
  lastLoginAt?: Date;
  failedLogins?: number;
  lockedUntil?: Date | null;
}

/** Доступ до таблиці users. Репозиторій не шифрує й не хешує: він зберігає готові значення. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(input: CreateUserInput): Promise<User> {
    try {
      return await this.prisma.user.create({ data: await this.withHandle(input) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('email');
      }
      throw error;
    }
  }

  /** Атомарно створює користувача разом із першою сесією (реєстрація). */
  async createWithSession(
    input: CreateUserInput,
    session: Omit<CreateSessionInput, 'userId'>,
  ): Promise<{ user: User; session: Session }> {
    const data = await this.withHandle(input);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({ data });
        const createdSession = await tx.session.create({ data: { ...session, userId: user.id } });
        return { user, session: createdSession };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('email');
      }
      throw error;
    }
  }

  /** Створює Google-користувача, його першу сесію та зв'язок з провайдером в одній транзакції. */
  async createOAuthUser(
    input: CreateUserInput,
    session: Omit<CreateSessionInput, 'userId'>,
    oauth: OAuthLinkInput,
  ): Promise<{ user: User; session: Session }> {
    const data = await this.withHandle(input);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({ data });
        const createdSession = await tx.session.create({ data: { ...session, userId: user.id } });
        await tx.oAuthAccount.create({ data: { ...oauth, userId: user.id } });
        return { user, session: createdSession };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('email');
      }
      throw error;
    }
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async cityExists(id: string): Promise<boolean> {
    return (await this.prisma.city.count({ where: { id } })) > 0;
  }

  /** Відображувані імена за id (для журналу й списків адмінки). */
  async findDisplayNames(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, displayName: true },
    });
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }

  /** Ім'я та нікнейм за id — підпис автора на флаєрах. */
  async findAuthors(
    ids: readonly string[],
  ): Promise<Map<string, { displayName: string; handle: string }>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, displayName: true, handle: true },
    });
    return new Map(
      rows.map((row) => [row.id, { displayName: row.displayName, handle: row.handle ?? '' }]),
    );
  }

  async handleTaken(handle: string, exceptUserId?: string): Promise<boolean> {
    const found = await this.prisma.user.findUnique({ where: { handle }, select: { id: true } });
    return found !== null && found.id !== exceptUserId;
  }

  private async withHandle(input: CreateUserInput): Promise<CreateUserInput> {
    if (input.handle !== undefined) return input;
    const base = handleBase(input.displayName);
    let handle = base;
    while (!handleSchema.safeParse(handle).success || (await this.handleTaken(handle))) {
      handle = `${base}_${String(randomInt(1000, 10_000))}`;
    }
    return { ...input, handle };
  }

  findByEmailBlindIndex(emailBlindIndex: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { emailBlindIndex } });
  }

  updateDisplayName(id: string, displayName: string): Promise<User> {
    return this.update(id, { displayName });
  }

  updateProfile(id: string, update: ProfileUpdate): Promise<User> {
    return this.update(id, update);
  }

  updateEmail(id: string, emailEncrypted: string, emailBlindIndex: string): Promise<User> {
    return this.update(id, { emailEncrypted, emailBlindIndex, emailVerifiedAt: null });
  }

  updatePasswordHash(id: string, passwordHash: string): Promise<User> {
    return this.update(id, { passwordHash });
  }

  markEmailVerified(id: string, at: Date): Promise<User> {
    return this.update(id, { emailVerifiedAt: at });
  }

  touchLastLogin(id: string, at: Date): Promise<User> {
    return this.update(id, { lastLoginAt: at });
  }

  /** Фіксує невдалу спробу входу; lockedUntil = null, якщо блокування ще не потрібне. */
  recordLoginFailure(id: string, failedLogins: number, lockedUntil: Date | null): Promise<User> {
    return this.update(id, { failedLogins, lockedUntil });
  }

  resetLoginFailures(id: string): Promise<User> {
    return this.update(id, { failedLogins: 0, lockedUntil: null });
  }

  /** Видаляє користувача; сесії й OAuth-акаунти видаляються каскадом, журнал аудиту лишається. */
  async delete(id: string): Promise<void> {
    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      if (isNotFound(error)) {
        throw new RecordNotFoundError('User');
      }
      throw error;
    }
  }

  private async update(id: string, data: UserUpdate): Promise<User> {
    try {
      return await this.prisma.user.update({ where: { id }, data });
    } catch (error) {
      if (isNotFound(error)) {
        throw new RecordNotFoundError('User');
      }
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('email');
      }
      throw error;
    }
  }
}
