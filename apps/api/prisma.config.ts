import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';
import { resolveSqliteUrl } from './src/database/sqlite-url';

loadEnv({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

const raw = process.env.DATABASE_URL;
const databaseUrl = resolveSqliteUrl(
  raw === undefined || raw.startsWith('libsql:') ? 'file:./data/yettobe.db' : raw,
  process.cwd(),
);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: databaseUrl,
  },
});
