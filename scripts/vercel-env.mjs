// Створює .env.vercel із новими секретами для production (наявний файл не чіпає).
// Порожні рядки заповніть самі, потім перенесіть усе у Vercel → Settings → Environment Variables.
//   node scripts/vercel-env.mjs
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateEnvContent } from './generate-secrets.mjs';

export const TEMPLATE = `# Секрети production. Файл не комітиться; збережіть копію в менеджері паролів:
# без DATA_ENCRYPTION_KEYS і BLIND_INDEX_KEY дані користувачів не відновити.
APP_URL=
GOOGLE_CALLBACK_URL=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DATABASE_URL=
TURSO_AUTH_TOKEN=
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_REGION=auto
S3_BUCKET_MEDIA=ytb-media
S3_BUCKET_QUARANTINE=ytb-quarantine
STORAGE_DRIVER=s3
MALWARE_SCANNER=none
MEDIA_MAX_BYTES=4000000
TRUST_PROXY=true
NODEJS_HELPERS=0
JWT_ACCESS_SECRET=x
JWT_ACCESS_TTL=15m
JWT_ISSUER=yet-to-be
JWT_AUDIENCE=yet-to-be-web
PASSWORD_PEPPER=x
COOKIE_SECRET=x
BLIND_INDEX_KEY=x
DATA_ENCRYPTION_KEYS=x
DATA_ENCRYPTION_ACTIVE_KEY_ID=k1
CRON_SECRET=
VAPID_PUBLIC_KEY=x
VAPID_PRIVATE_KEY=x
`;

export function vercelEnv() {
  // Ключ сховища R2 видає Cloudflare, тому його, на відміну від локального, не вигадуємо.
  return generateEnvContent(TEMPLATE)
    .replace(/^S3_SECRET_ACCESS_KEY=.*$/m, 'S3_SECRET_ACCESS_KEY=')
    .replace(/^CRON_SECRET=$/m, `CRON_SECRET=${randomBytes(32).toString('hex')}`);
}

const isMain = process.argv[1]?.endsWith('vercel-env.mjs');
if (isMain) {
  const target = resolve(dirname(fileURLToPath(import.meta.url)), '../.env.vercel');
  // 'wx': не перезаписати вже створені секрети.
  writeFileSync(target, vercelEnv(), { flag: 'wx', mode: 0o600 });
  console.log(`Created ${target}`);
}
