import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('vercel.json', () => {
  const config = JSON.parse(read('vercel.json'));

  it('sends the same security headers as Nginx', () => {
    const nginx = [
      ...read('infra/nginx/snippets/security-headers.conf').matchAll(
        /add_header ([A-Za-z-]+) "([^"]*)" always;/g,
      ),
    ];
    expect(nginx.length).toBeGreaterThan(4);
    for (const [, key, value] of nginx) {
      expect(config.headers[0].headers).toContainEqual({ key, value });
    }
  });

  it('routes the API and media to the single function', () => {
    const targets = config.rewrites.map((rule) => rule.destination);
    expect(targets).toContain('/api/index?__path=api/:path*');
    expect(targets).toContain('/api/index?__path=media/:path*');
  });
});

describe('Vercel build', () => {
  const script = fileURLToPath(new URL('./vercel-build.mjs', import.meta.url));
  let project;

  function write(path, content = '') {
    const file = join(project, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  function build(commit = '') {
    execFileSync(process.execPath, [script], {
      cwd: project,
      env: { ...process.env, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_SHA: commit },
      stdio: 'pipe',
    });
  }

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), 'ytb-vercel-'));
    write('apps/api/dist/serverless.js');
    write('apps/web/dist/index.html', '<script src="/assets/web.js"></script>');
    write('apps/web/dist/assets/web.js');
    write('apps/web/dist/sw.js');
    write('apps/web/dist/manifest.webmanifest', '{"icons":[{"src":"/icons/app.png"}]}');
    write('apps/web/dist/icons/app.png');
    write('apps/admin/dist/index.html', '<script src="/admin/assets/admin.js"></script>');
    write('apps/admin/dist/assets/admin.js');
  });

  afterEach(() => rmSync(project, { recursive: true, force: true }));

  it('assembles both applications and replaces stale assets', () => {
    write('vercel-dist/assets/stale.js');
    build();
    expect(existsSync(join(project, 'vercel-dist/admin/assets/admin.js'))).toBe(true);
    expect(existsSync(join(project, 'vercel-dist/assets/stale.js'))).toBe(false);
    expect(existsSync(join(project, 'vercel-dist/release.json'))).toBe(false);
  });

  it('identifies the commit served by a Git deployment', () => {
    const commit = '0123456789abcdef0123456789abcdef01234567';
    build(commit);
    expect(JSON.parse(readFileSync(join(project, 'vercel-dist/release.json'), 'utf8'))).toEqual({
      commit,
    });
  });

  it.each([
    'apps/api/dist/serverless.js',
    'apps/web/dist/assets/web.js',
    'apps/admin/dist/assets/admin.js',
    'apps/web/dist/icons/app.png',
    'apps/web/dist/sw.js',
  ])('fails before deployment when %s is missing', (path) => {
    rmSync(join(project, path));
    expect(build).toThrow(/Missing Vercel deployment file/);
  });
});
