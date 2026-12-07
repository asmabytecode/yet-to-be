// Після `turbo run build`: складає сайт і адмінку в одну теку та оновлює базу Turso.
import { execFileSync } from 'node:child_process';
import { cpSync, readdirSync, rmSync } from 'node:fs';

export function assemble(out = 'vercel-dist') {
  rmSync(out, { recursive: true, force: true });
  cpSync('apps/web/dist', out, { recursive: true });
  cpSync('apps/admin/dist', `${out}/admin`, { recursive: true });
  // Source maps у production не публікуються.
  const maps = readdirSync(out, { recursive: true }).filter((name) =>
    String(name).endsWith('.map'),
  );
  if (maps.length > 0) throw new Error(`Source maps in the output: ${maps.join(', ')}`);
}

const isMain = process.argv[1]?.endsWith('vercel-build.mjs');
if (isMain) {
  assemble();
  // Лише production: попередні перегляди не повинні міняти справжню базу.
  if (process.env.VERCEL_ENV === 'production') {
    execFileSync(process.execPath, ['apps/api/scripts/migrate-turso.mjs'], { stdio: 'inherit' });
  }
}
