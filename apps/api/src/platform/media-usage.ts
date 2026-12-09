import { Injectable } from '@nestjs/common';

export type MediaUsageChecker = (assetId: string) => Promise<boolean>;

@Injectable()
export class MediaUsageRegistry {
  private readonly checkers: MediaUsageChecker[] = [];

  register(checker: MediaUsageChecker): void {
    this.checkers.push(checker);
  }

  async isInUse(assetId: string): Promise<boolean> {
    for (const checker of this.checkers) {
      if (await checker(assetId)) return true;
    }
    return false;
  }
}
