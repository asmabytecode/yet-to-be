import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function requireFile(path) {
  if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Missing Vercel deployment file: ${path}`);
  }
}

export function assemble(out = 'vercel-dist') {
  requireFile('apps/api/dist/serverless.js');
  rmSync(out, { recursive: true, force: true });
  cpSync('apps/web/dist', out, { recursive: true });
  cpSync('apps/admin/dist', `${out}/admin`, { recursive: true });

  for (const page of ['index.html', 'admin/index.html']) {
    const html = readFileSync(join(out, page), 'utf8');
    const assets = [...html.matchAll(/(?:src|href)="(\/(?:admin\/)?assets\/[^"?#]+)"/g)].map(
      (match) => match[1],
    );
    if (!assets.some((asset) => asset.endsWith('.js'))) {
      throw new Error(`Missing JavaScript entry in ${page}`);
    }
    for (const asset of assets) requireFile(join(out, asset.slice(1)));
  }
  requireFile(join(out, 'sw.js'));
  const manifest = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) requireFile(join(out, icon.src));

  const maps = readdirSync(out, { recursive: true }).filter((name) =>
    String(name).endsWith('.map'),
  );
  if (maps.length > 0) throw new Error(`Source maps in the output: ${maps.join(', ')}`);

  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (commit && /^[a-f0-9]{40}$/.test(commit)) {
    writeFileSync(join(out, 'release.json'), JSON.stringify({ commit }) + '\n');
  }
}

const isMain = process.argv[1]?.endsWith('vercel-build.mjs');
if (isMain) {
  assemble();
  if (process.env.VERCEL_ENV === 'production') {
    execFileSync(process.execPath, ['apps/api/scripts/migrate-turso.mjs'], { stdio: 'inherit' });
  }
}
