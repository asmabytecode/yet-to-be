import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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
