import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AppRequest, AuthUser } from './request-context';

export const IS_PUBLIC_KEY = 'yet-to-be:public';
export const SKIP_CSRF_KEY = 'yet-to-be:skip-csrf';

export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

export const SkipCsrf = (): MethodDecorator & ClassDecorator => SetMetadata(SKIP_CSRF_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const user = ctx.switchToHttp().getRequest<AppRequest>().user;
    if (user === undefined) {
      throw new Error('CurrentUser used on a route without an authenticated user.');
    }
    return user;
  },
);
