import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

export interface ObjectStorage {
  put(bucket: string, key: string, body: Buffer, options: PutOptions): Promise<void>;
  get(bucket: string, key: string, maxBytes: number): Promise<Buffer>;
  delete(bucket: string, key: string): Promise<void>;
}

export interface PutOptions {
  contentType: string;
  cacheControl?: string;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');

export class ObjectTooLargeError extends Error {
  constructor() {
    super('Stored object exceeds the allowed size');
    this.name = 'ObjectTooLargeError';
  }
}

export class InMemoryObjectStorage implements ObjectStorage {
  readonly objects = new Map<string, { body: Buffer; options: PutOptions }>();

  put(bucket: string, key: string, body: Buffer, options: PutOptions): Promise<void> {
    this.objects.set(`${bucket}/${key}`, { body: Buffer.from(body), options });
    return Promise.resolve();
  }

  get(bucket: string, key: string, maxBytes: number): Promise<Buffer> {
    const entry = this.objects.get(`${bucket}/${key}`);
    if (entry === undefined) return Promise.reject(new Error('Object not found'));
    if (entry.body.length > maxBytes) return Promise.reject(new ObjectTooLargeError());
    return Promise.resolve(Buffer.from(entry.body));
  }

  delete(bucket: string, key: string): Promise<void> {
    this.objects.delete(`${bucket}/${key}`);
    return Promise.resolve();
  }
}

export class DiskObjectStorage implements ObjectStorage {
  private readonly root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  async put(bucket: string, key: string, body: Buffer): Promise<void> {
    const path = this.path(bucket, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  async get(bucket: string, key: string, maxBytes: number): Promise<Buffer> {
    const body = await readFile(this.path(bucket, key));
    if (body.length > maxBytes) throw new ObjectTooLargeError();
    return body;
  }

  async delete(bucket: string, key: string): Promise<void> {
    await rm(this.path(bucket, key), { force: true });
  }

  private path(bucket: string, key: string): string {
    const path = resolve(this.root, bucket, key);
    if (!path.startsWith(this.root + sep)) throw new Error('Invalid object key');
    return path;
  }
}
