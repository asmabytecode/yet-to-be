import { Inject, Injectable } from '@nestjs/common';
import type { Session } from '../../generated/prisma/client';
import {
  isNotFound,
  isUniqueViolation,
  RecordNotFoundError,
  UniqueConstraintError,
} from '../errors';
import { PrismaService } from '../prisma.service';

export interface CreateSessionInput {
  userId: string;
  familyId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  userAgent: string | null;
  ipHash: string | null;
}

@Injectable()
export class SessionsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(input: CreateSessionInput): Promise<Session> {
    try {
      return await this.prisma.session.create({ data: input });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('refreshTokenHash');
      }
      throw error;
    }
  }

  findByTokenHash(refreshTokenHash: string): Promise<Session | null> {
    return this.prisma.session.findUnique({ where: { refreshTokenHash } });
  }

  findActiveById(id: string, now: Date): Promise<Session | null> {
    return this.prisma.session.findFirst({
      where: { id, revokedAt: null, expiresAt: { gt: now } },
    });
  }

  async rotate(oldSessionId: string, next: CreateSessionInput, now: Date): Promise<Session> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const old = await tx.session.findUniqueOrThrow({
          where: { id: oldSessionId },
          select: { mfaVerifiedAt: true, stepUpAt: true },
        });
        const created = await tx.session.create({
          data: { ...next, mfaVerifiedAt: old.mfaVerifiedAt, stepUpAt: old.stepUpAt },
        });
        await tx.session.update({
          where: { id: oldSessionId },
          data: { revokedAt: now, replacedById: created.id },
        });
        return created;
      });
    } catch (error) {
      if (isNotFound(error)) {
        throw new RecordNotFoundError('Session');
      }
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('refreshTokenHash');
      }
      throw error;
    }
  }

  async markVerified(
    id: string,
    flags: { mfaVerifiedAt?: Date | null; stepUpAt?: Date | null },
  ): Promise<void> {
    await this.prisma.session.update({ where: { id }, data: flags });
  }

  async revoke(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: now },
    });
    return count > 0;
  }

  async revokeFamily(familyId: string, now: Date): Promise<number> {
    const { count } = await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: now },
    });
    return count;
  }

  async revokeAllForUser(userId: string, now: Date): Promise<number> {
    const { count } = await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return count;
  }

  async revokeOthersForUser(userId: string, exceptSessionId: string, now: Date): Promise<number> {
    const { count } = await this.prisma.session.updateMany({
      where: { userId, revokedAt: null, id: { not: exceptSessionId } },
      data: { revokedAt: now },
    });
    return count;
  }

  listActiveForUser(userId: string, now: Date): Promise<Session[]> {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteExpired(now: Date): Promise<number> {
    const { count } = await this.prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
    return count;
  }
}
