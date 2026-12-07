# YET TO BE

Спільнота Львова для публікації ідей, пошуку допомоги та реєстрації на події. Сайт і адмінка працюють на React, API — на NestJS.

[Відкрити сайт](https://yet-to-be.vercel.app)

## Локальний запуск

```bash
corepack enable          # pnpm 10 з "packageManager"
pnpm install
pnpm secrets:generate    # .env з випадковими секретами (існуючий не перезаписує)
pnpm db:migrate          # локальна SQLite-БД у apps/api/data
pnpm dev                 # сайт: http://localhost:5173, адмінка: http://localhost:5173/admin/, API: :3000
```

Для перевірки проєкту виконайте `pnpm lint`, `pnpm typecheck` і `pnpm test:cov`.

## Деплой

Сайт і API розгортаються на Vercel.

У Vercel виберіть корінь репозиторію та гілку `main` для production. Перелік змінних наведено в `.env.example`. Для бази потрібен доступ до Turso, для фото — до приватних бакетів Cloudflare R2. Готовність API перевіряється за `/api/v1/health/ready`.
