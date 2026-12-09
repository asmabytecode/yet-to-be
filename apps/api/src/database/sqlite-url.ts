import { isAbsolute, resolve } from 'node:path';

const FILE_PREFIX = 'file:';
const IN_MEMORY = ':memory:';

export function resolveSqliteUrl(url: string, baseDir: string): string {
  if (!url.startsWith(FILE_PREFIX)) {
    throw new Error('DATABASE_URL must start with "file:" (SQLite).');
  }
  const target = url.slice(FILE_PREFIX.length);
  if (target === '' || target === IN_MEMORY) {
    return url;
  }
  const absolute = isAbsolute(target) ? target : resolve(baseDir, target);
  return `${FILE_PREFIX}${absolute.replaceAll('\\', '/')}`;
}

export function sqliteFilePath(url: string): string | null {
  if (!url.startsWith(FILE_PREFIX)) {
    throw new Error('Not a SQLite file URL.');
  }
  const target = url.slice(FILE_PREFIX.length);
  return target === '' || target === IN_MEMORY ? null : target;
}
