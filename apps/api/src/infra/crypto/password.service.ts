import { Inject, Injectable } from '@nestjs/common';
import { argon2id, hash, needsRehash, verify } from 'argon2';
import { AppConfigService } from '../../config/app-config.service';

export const ARGON2_PARAMS = {
  type: argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

const DUMMY_PASSWORD = 'dummy-password-for-timing-equalization';

@Injectable()
export class PasswordService {
  private readonly pepper: Buffer;
  private dummyHash: Promise<string> | undefined;

  constructor(@Inject(AppConfigService) config: Pick<AppConfigService, 'auth'>) {
    this.pepper = Buffer.from(config.auth.passwordPepper, 'utf8');
  }

  hash(plain: string): Promise<string> {
    return hash(plain, { ...ARGON2_PARAMS, secret: this.pepper });
  }

  async verify(digest: string, plain: string): Promise<boolean> {
    try {
      return await verify(digest, plain, { secret: this.pepper });
    } catch {
      return false;
    }
  }

  needsRehash(digest: string): boolean {
    return needsRehash(digest, ARGON2_PARAMS);
  }

  async verifyAgainstDummy(plain: string): Promise<void> {
    this.dummyHash ??= this.hash(DUMMY_PASSWORD);
    await this.verify(await this.dummyHash, plain);
  }
}
