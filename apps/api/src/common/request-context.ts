import type { Request } from 'express';

export interface AuthUser {
  id: string;
  sessionId: string;
}

export interface AccessSnapshot {
  userId: string;
  roleKeys: readonly string[];
  permissions: ReadonlySet<string>;
  isOwner: boolean;
  requiresMfa: boolean;
}

export type AppRequest = Request & { user?: AuthUser; access?: AccessSnapshot };

export interface ClientContext {
  ip: string | null;
  userAgent: string | null;
}

export function clientContext(req: Request): ClientContext {
  const agent = req.headers['user-agent'];
  return {
    ip: req.ip ?? null,
    userAgent: typeof agent === 'string' ? agent.slice(0, 256) : null,
  };
}

export function requestIdOf(req: Request): string {
  const id = (req as { id?: unknown }).id;
  return typeof id === 'string' ? id : 'unknown';
}
