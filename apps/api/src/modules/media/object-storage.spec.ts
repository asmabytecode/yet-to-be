import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DiskObjectStorage, ObjectTooLargeError } from './object-storage';

describe('DiskObjectStorage', () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'ytb-media-'));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('keeps files for a new instance (survives an API restart) and deletes them', async () => {
    await new DiskObjectStorage(root).put('media', 'a/thumb.webp', Buffer.from('img'));
    const restarted = new DiskObjectStorage(root);
    await expect(restarted.get('media', 'a/thumb.webp', 10)).resolves.toEqual(Buffer.from('img'));
    await expect(restarted.get('media', 'a/thumb.webp', 1)).rejects.toThrow(ObjectTooLargeError);
    await restarted.delete('media', 'a/thumb.webp');
    await expect(restarted.get('media', 'a/thumb.webp', 10)).rejects.toThrow();
  });

  it('never leaves its folder', async () => {
    const storage = new DiskObjectStorage(root);
    await expect(storage.put('media', '../../escape', Buffer.from('x'))).rejects.toThrow('Invalid');
  });
});
