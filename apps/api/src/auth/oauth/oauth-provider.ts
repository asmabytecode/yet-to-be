export interface OAuthTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  link?: { sessionId: string; userId: string; expiresAt: number } | undefined;
}

export interface OAuthProfile {
  provider: string;
  subject: string;
  email: string;
  emailVerified: boolean;
  hostedDomain?: string;
  name: string | null;
}

export interface OAuthAuthorization {
  url: string;
  transaction: Omit<OAuthTransaction, 'returnTo'>;
}

export interface OAuthProvider {
  readonly name: string;
  createAuthorization(): OAuthAuthorization;
  handleCallback(code: string, transaction: OAuthTransaction): Promise<OAuthProfile>;
}

export const OAUTH_PROVIDER = Symbol('OAUTH_PROVIDER');

export class OAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OAuthError';
  }
}
