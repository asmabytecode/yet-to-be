/* eslint-disable n/no-process-env, no-console -- консольна команда: читає env і звітує в термінал */
// Застосовує prisma/migrations до Turso (Prisma Migrate туди не підключається).
//   DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… node scripts/migrate-turso.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';

export async function migrate(client, directory, log = () => undefined) {
  await client.execute(
    'CREATE TABLE IF NOT EXISTS "_ytb_migrations" ("name" TEXT PRIMARY KEY, "appliedAt" TEXT NOT NULL)',
  );
  const done = new Set(
    (await client.execute('SELECT "name" FROM "_ytb_migrations"')).rows.map((row) => row.name),
  );
  const names = readdirSync(directory)
    .filter((name) => existsSync(join(directory, name, 'migration.sql')))
    .sort();
  const applied = [];
  for (const name of names) {
    if (done.has(name)) continue;
    if (!/^[0-9a-z_]+$/i.test(name)) throw new Error(`Unexpected migration name: ${name}`);
    const sql = readFileSync(join(directory, name, 'migration.sql'), 'utf8');
    const record = `INSERT INTO "_ytb_migrations" VALUES ('${name}', datetime('now'));`;
    // PRAGMA foreign_keys не діє всередині транзакції, тож перебудову таблиць не загортаємо.
    const script = /PRAGMA\s+foreign_keys/i.test(sql)
      ? `${sql}\n;${record}`
      : `BEGIN;\n${sql}\n;${record}\nCOMMIT;`;
    await client.executeMultiple(script);
    log(`applied ${name}`);
    applied.push(name);
  }
  return applied;
}

const isMain = process.argv[1]?.endsWith('migrate-turso.mjs');
if (isMain) {
  const url = process.env.DATABASE_URL;
  if (!url?.startsWith('libsql:')) {
    console.error('DATABASE_URL must be a libsql:// address');
    process.exit(2);
  }
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  const here = dirname(fileURLToPath(import.meta.url));
  const applied = await migrate(client, join(here, '../prisma/migrations'), console.log);
  console.log(`Database is up to date (${String(applied.length)} new).`);
  const keys = await client.execute('PRAGMA foreign_keys');
  if (Number(keys.rows[0]?.foreign_keys) !== 1) console.warn('WARNING: foreign keys are OFF');
  client.close();
}
