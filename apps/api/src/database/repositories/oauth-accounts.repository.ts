import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { OAuthAccount } from '../../generated/prisma/client';
import { isUniqueViolation, UniqueConstraintError } from '../errors';
import { PrismaService } from '../prisma.service';

export interface LinkOAuthAccountInput {
  userId: string;
  provider: string;
  providerAccountId: string;
}

@Injectable()
export class OAuthAccountsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async link(input: LinkOAuthAccountInput): Promise<OAuthAccount> {
    try {
      return await this.prisma.oAuthAccount.create({
        data: {
          userId: input.userId,
          provider: input.provider,
          providerAccountId: input.providerAccountId,
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UniqueConstraintError('oauthAccount');
      }
      throw error;
    }
  }

  async linkFirstIdentity(input: LinkOAuthAccountInput): Promise<boolean> {
    const { userId, provider, providerAccountId } = input;
    await this.prisma.$executeRaw`
      INSERT INTO oauth_accounts (id, userId, provider, providerAccountId)
      SELECT ${randomUUID()}, ${userId}, ${provider}, ${providerAccountId}
      WHERE NOT EXISTS (
        SELECT 1 FROM oauth_accounts WHERE userId = ${userId} AND provider = ${provider}
      )
      ON CONFLICT(provider, providerAccountId) DO NOTHING`;
    const linked = await this.findByProviderAccount(provider, providerAccountId);
    return linked?.userId === userId;
  }

  findByProviderAccount(provider: string, providerAccountId: string): Promise<OAuthAccount | null> {
    return this.prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider, providerAccountId } },
    });
  }

  listForUser(userId: string): Promise<OAuthAccount[]> {
    return this.prisma.oAuthAccount.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  async unlink(userId: string, provider: string): Promise<boolean> {
    const { count } = await this.prisma.oAuthAccount.deleteMany({ where: { userId, provider } });
    return count > 0;
  }
}
