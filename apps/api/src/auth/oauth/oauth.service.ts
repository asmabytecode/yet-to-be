import { Inject, Injectable } from '@nestjs/common';
import { safeReturnTo } from '@yet-to-be/shared';
import type { ClientContext } from '../../common/request-context';
import { UniqueConstraintError } from '../../database/errors';
import { AuditLogRepository } from '../../database/repositories/audit-log.repository';
import { OAuthAccountsRepository } from '../../database/repositories/oauth-accounts.repository';
import { UsersRepository } from '../../database/repositories/users.repository';
import { SessionsRepository } from '../../database/repositories/sessions.repository';
import { HashingService } from '../../infra/crypto/hashing.service';
import { UsersService } from '../../users/users.service';
import { AUDIT } from '../audit-actions';
import { type AuthResult, AuthService } from '../auth.service';
import {
  OAUTH_PROVIDER,
  OAuthError,
  type OAuthProfile,
  type OAuthProvider,
  type OAuthTransaction,
} from './oauth-provider';

export class GoogleLinkRequired extends OAuthError {
  constructor() {
    super('Explicit linking required');
  }
}

export interface OAuthCallbackQuery {
  code?: unknown;
  state?: unknown;
  error?: unknown;
}

export interface OAuthStart {
  url: string;
  transaction: OAuthTransaction;
}

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

export function deriveDisplayName(name: string | null, email: string): string {
  const candidate = (name ?? '')
    .replaceAll(/\p{Cc}/gu, '')
    .trim()
    .slice(0, 60);
  if (candidate.length >= 2) return candidate;
  const local = (email.split('@')[0] ?? '').slice(0, 60);
  return local.length >= 2 ? local : 'User';
}

@Injectable()
export class OAuthService {
  constructor(
    @Inject(OAUTH_PROVIDER) private readonly provider: OAuthProvider,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(UsersService) private readonly usersService: UsersService,
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(SessionsRepository) private readonly sessions: SessionsRepository,
    @Inject(OAuthAccountsRepository) private readonly accounts: OAuthAccountsRepository,
    @Inject(AuditLogRepository) private readonly audit: AuditLogRepository,
    @Inject(HashingService) private readonly hashing: HashingService,
  ) {}

  start(returnTo: unknown): OAuthStart {
    const { url, transaction } = this.provider.createAuthorization();
    return { url, transaction: { ...transaction, returnTo: safeReturnTo(returnTo) } };
  }

  async complete(
    query: OAuthCallbackQuery,
    transaction: OAuthTransaction | undefined,
    ctx: ClientContext,
  ): Promise<{ result: AuthResult; returnTo: string }> {
    if (transaction === undefined) throw new OAuthError('OAuth transaction cookie is missing');
    if (query.error !== undefined) throw new OAuthError('Provider returned an error');

    const code = asString(query.code);
    const state = asString(query.state);
    if (code === undefined || state === undefined) throw new OAuthError('Missing code or state');
    if (!this.hashing.safeEqual(state, transaction.state)) throw new OAuthError('State mismatch');

    const profile = await this.provider.handleCallback(code, transaction);
    if (transaction.link) {
      const { sessionId, userId, expiresAt } = transaction.link;
      const session = await this.sessions.findActiveById(sessionId, new Date());
      const user = await this.users.findById(userId);
      if (
        Date.now() >= expiresAt ||
        session?.userId !== userId ||
        !user ||
        user.status !== 'active' ||
        !profile.emailVerified ||
        user.emailBlindIndex !== this.hashing.blindIndex(profile.email)
      )
        throw new OAuthError('Account linking could not be verified');
      const linked = await this.accounts.findByProviderAccount(profile.provider, profile.subject);
      if (linked && linked.userId !== userId) throw new OAuthError('Account already linked');
      if (!linked) {
        await this.accounts.link({
          userId,
          provider: profile.provider,
          providerAccountId: profile.subject,
        });
        await this.record(AUDIT.OAUTH_LINKED, userId, ctx, { provider: profile.provider });
      }
      await this.users.markEmailVerified(userId, new Date());
    }
    const result = await this.signIn(profile, ctx);
    return { result, returnTo: safeReturnTo(transaction.returnTo) };
  }

  async signIn(profile: OAuthProfile, ctx: ClientContext, now = new Date()): Promise<AuthResult> {
    const linked = await this.accounts.findByProviderAccount(profile.provider, profile.subject);
    if (linked !== null) {
      const user = await this.users.findById(linked.userId);
      if (user === null) throw new OAuthError('Linked user no longer exists');
      await this.users.touchLastLogin(user.id, now);
      return this.auth.startSession(user, ctx, now);
    }

    if (!profile.emailVerified) throw new OAuthError('Provider email is not verified');

    const existing = await this.users.findByEmailBlindIndex(this.hashing.blindIndex(profile.email));
    if (existing !== null) {
      const googleHostsEmail =
        profile.email.toLowerCase().endsWith('@gmail.com') || Boolean(profile.hostedDomain);
      if (!existing.emailVerifiedAt || !googleHostsEmail || existing.status !== 'active') {
        throw new GoogleLinkRequired();
      }
      const accepted = await this.accounts.linkFirstIdentity({
        userId: existing.id,
        provider: profile.provider,
        providerAccountId: profile.subject,
      });
      if (!accepted) throw new GoogleLinkRequired();
      await this.record(AUDIT.OAUTH_LINKED, existing.id, ctx, { provider: profile.provider });
      await this.users.touchLastLogin(existing.id, now);
      return this.auth.startSession(existing, ctx, now);
    }

    const input = this.usersService.buildNewUser(
      profile.email,
      deriveDisplayName(profile.name, profile.email),
      null,
      now,
    );
    const { refreshToken, session: sessionInput } = this.auth.prepareSession(ctx, now);
    try {
      const { user, session } = await this.users.createOAuthUser(input, sessionInput, {
        provider: profile.provider,
        providerAccountId: profile.subject,
      });
      await this.record(AUDIT.OAUTH_REGISTER, user.id, ctx, { provider: profile.provider });
      return await this.auth.buildResult(user, session, refreshToken);
    } catch (error) {
      if (error instanceof UniqueConstraintError) throw new OAuthError('Account already exists');
      throw error;
    }
  }

  private record(
    action: string,
    userId: string,
    ctx: ClientContext,
    metadata: Record<string, unknown>,
  ): Promise<unknown> {
    return this.audit.record({
      userId,
      action,
      ipHash: ctx.ip === null ? null : this.hashing.ipHash(ctx.ip),
      metadata,
    });
  }
}
