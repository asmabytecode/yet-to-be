import { Body, Controller, Get, Inject, Logger, Post, Query, Req, Res } from '@nestjs/common';
import { ERROR_CODES, stepUpSchema, type StepUpInput } from '@yet-to-be/shared';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AppException } from '../../common/app-exception';
import { CurrentUser, Public } from '../../common/decorators';
import type { AuthUser } from '../../common/request-context';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { MfaService } from '../../modules/iam';
import { clientContext } from '../../common/request-context';
import { AppConfigService } from '../../config/app-config.service';
import { AuthCookies } from '../auth-cookies';
import { GoogleLinkRequired, OAuthService } from './oauth.service';

const OAUTH_LIMIT = { default: { limit: 20, ttl: 60_000 } };
const FAILURE_PATH = '/login?error=oauth_failed';
const BLOCKED_PATH = '/login?error=account_blocked';
const STATE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const MOCK_CONSENT_CSP =
  "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

@Controller('auth/google')
export class OAuthController {
  private readonly logger = new Logger(OAuthController.name);

  constructor(
    @Inject(OAuthService) private readonly oauth: OAuthService,
    @Inject(MfaService) private readonly mfa: MfaService,
    @Inject(AuthCookies) private readonly cookies: AuthCookies,
    @Inject(AppConfigService) private readonly config: Pick<AppConfigService, 'app' | 'google'>,
  ) {}

  @Public()
  @Throttle(OAUTH_LIMIT)
  @Get()
  start(@Query('returnTo') returnTo: unknown, @Res() res: Response): void {
    const { url, transaction } = this.oauth.start(returnTo);
    this.cookies.setOAuthTransaction(res, transaction);
    res.redirect(302, url);
  }

  @Public()
  @Throttle(OAUTH_LIMIT)
  @Get('callback')
  async callback(
    @Query() query: Record<string, unknown>,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const transaction = this.cookies.readOAuthTransaction(req);
    this.cookies.clearOAuthTransaction(res);
    try {
      const { result, returnTo } = await this.oauth.complete(
        query,
        transaction,
        clientContext(req),
      );
      this.cookies.setSession(res, result.tokens);
      res.redirect(302, this.absolute(returnTo));
    } catch (error) {
      this.logger.warn(
        `Google sign-in failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      const blocked = error instanceof AppException && error.code === ERROR_CODES.ACCOUNT_BLOCKED;
      const path =
        error instanceof GoogleLinkRequired ? '/login?error=google_link_required' : FAILURE_PATH;
      res.redirect(302, this.absolute(blocked ? BLOCKED_PATH : path));
    }
  }

  @Public()
  @Throttle(OAUTH_LIMIT)
  @Get('mock-consent')
  mockConsent(@Query('state') state: unknown, @Res() res: Response): void {
    if (!this.config.google.mock) {
      throw new AppException(404, ERROR_CODES.NOT_FOUND, 'Not found');
    }
    if (typeof state !== 'string' || !STATE_PATTERN.test(state)) {
      throw new AppException(400, ERROR_CODES.BAD_REQUEST, 'Invalid state');
    }
    const action = `/${this.config.app.apiPrefix}/v1/auth/google/callback`;
    res.setHeader('Content-Security-Policy', MOCK_CONSENT_CSP);
    res
      .type('html')
      .send(
        [
          '<!doctype html>',
          '<html lang="en"><head><meta charset="utf-8"><title>Mock Google sign-in</title></head><body>',
          '<h1>Mock Google sign-in</h1>',
          '<p>E2E only. Real Google is not contacted.</p>',
          `<form method="get" action="${action}">`,
          `<input type="hidden" name="state" value="${state}">`,
          '<label for="code">Email</label> <input id="code" name="code" type="email" required>',
          '<button type="submit">Continue</button>',
          '</form></body></html>',
        ].join(''),
      );
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('link')
  async link(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(stepUpSchema)) input: StepUpInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ url: string }> {
    await this.mfa.stepUpWithPassword(user.id, user.sessionId, input.password, req.ip ?? null);
    const { url, transaction } = this.oauth.start('/settings');
    transaction.link = {
      userId: user.id,
      sessionId: user.sessionId,
      expiresAt: Date.now() + 600_000,
    };
    this.cookies.setOAuthTransaction(res, transaction);
    return { url };
  }

  private absolute(path: string): string {
    return new URL(path, this.config.app.appUrl).toString();
  }
}
