import { createECDH, randomBytes } from 'node:crypto';
import { closeSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const b64 = (bytes) => randomBytes(bytes).toString('base64');

export function vapidKeys() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const privateKey = Buffer.concat([Buffer.alloc(32), ecdh.getPrivateKey()]).subarray(-32);
  return {
    VAPID_PUBLIC_KEY: ecdh.getPublicKey().toString('base64url'),
    VAPID_PRIVATE_KEY: privateKey.toString('base64url'),
  };
}

const GENERATORS = {
  JWT_ACCESS_SECRET: () => b64(64),
  PASSWORD_PEPPER: () => b64(32),
  COOKIE_SECRET: () => b64(32),
  BLIND_INDEX_KEY: () => b64(32),
  DATA_ENCRYPTION_KEYS: () => JSON.stringify({ k1: b64(32) }),
  S3_SECRET_ACCESS_KEY: () => randomBytes(32).toString('hex'),
};

const CI_GENERATORS = {
  GOOGLE_CLIENT_ID: () => 'ci-client.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: () => `ci-${randomBytes(12).toString('hex')}`,
};

export function generateEnvContent(exampleText, { ci = false } = {}) {
  const vapid = vapidKeys();
  return exampleText
    .split(/\r?\n/)
    .map((line) => {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
      if (!match) return line;
      const name = match[1];
      if (Object.hasOwn(vapid, name)) return `${name}=${vapid[name]}`;
      const generate = GENERATORS[name] ?? (ci ? CI_GENERATORS[name] : undefined);
      return generate ? `${name}=${generate()}` : line;
    })
    .join('\n');
}

const NAME_RE = /^([A-Z0-9_]+)=/;

export function missingEnvLines(existingText, exampleText, { ci = false } = {}) {
  const present = new Set(
    existingText
      .split(/\r?\n/)
      .map((line) => NAME_RE.exec(line)?.[1])
      .filter(Boolean),
  );
  return generateEnvContent(exampleText, { ci })
    .split('\n')
    .filter((line) => {
      const name = NAME_RE.exec(line)?.[1];
      return name !== undefined && !present.has(name);
    });
}

export function createEnvFile({ rootDir, ci = false }) {
  const target = resolve(rootDir, ci ? '.env.test' : '.env');
  const example = readFileSync(resolve(rootDir, '.env.example'), 'utf8');

  const fd = openSync(target, 'a+', 0o600);
  try {
    const existing = readFileSync(fd, 'utf8');
    if (existing.trim() === '') {
      writeFileSync(fd, generateEnvContent(example, { ci }));
      return { created: true, path: target, added: [] };
    }
    const lines = missingEnvLines(existing, example, { ci });
    if (lines.length > 0) {
      const separator = existing.endsWith('\n') ? '' : '\n';
      const block = [
        '',
        '# ---- Додано pnpm secrets:generate (нові змінні з .env.example) ----',
        ...lines,
      ];
      writeFileSync(fd, `${separator}${block.join('\n')}\n`);
    }
    return { created: false, path: target, added: lines.map((line) => NAME_RE.exec(line)?.[1]) };
  } finally {
    closeSync(fd);
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const ci = process.argv.includes('--ci');
  const { created, path, added } = createEnvFile({ rootDir, ci });

  if (!created) {
    console.log(
      added.length === 0
        ? `${path} already exists and is up to date — nothing changed.`
        : `${path} already exists — appended new variables: ${added.join(', ')}`,
    );
  } else {
    console.log(`Created ${path} with freshly generated secrets.`);
    if (!ci) {
      console.log('Next: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see stage 7).');
    }
  }
}
