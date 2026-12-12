# YET TO BE

Веб-спільнота для молоді Львова: люди пропонують ідеї, збирають однодумців і ресурси, а з найкращих ідей
виростають справжні події. Дизайн у стилі зіна — з клаптями паперу, стікерами та маскотами-квітками.

[Відкрити сайт](https://yet-to-be.vercel.app)

[![CI](https://github.com/asmabytecode/yet-to-be/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/asmabytecode/yet-to-be/actions/workflows/ci.yml)
[![Security](https://github.com/asmabytecode/yet-to-be/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/asmabytecode/yet-to-be/actions/workflows/security.yml)

![Перший екран YET TO BE з маскотом та запрошенням знаходити ідеї у своєму місті](.github/images/onboarding.png)

## Що вміє

- **Ідеї.** Будь-хто публікує ідею з обкладинкою, інші відмічають інтерес. Ідея проходить шлях від задуму
  до події, а автор може сам перетворити її на подію.
- **Допомога.** Під ідеєю можна запропонувати свій час, речі чи місце. Контакти бачать лише ті, кому це дозволено.
- **Події.** Афіша, запис із обмеженням місць і коментарі до подій.
- **Профіль.** Вхід за email і паролем або через Google, власний нік, інтереси, сповіщення.
- **Застосунок на телефоні.** Сайт встановлюється як PWA, працює офлайн-оболонкою й надсилає push-сповіщення.
- **Адмінка** (`/admin/`). Ролі й права, двофакторний вхід, журнал дій, медіатека, події, модерація ідей
  і керування командою.

## Технології

| Шар            | Що використано                                                                   |
| -------------- | -------------------------------------------------------------------------------- |
| Сайт й адмін   | React 19, Vite, TypeScript, Tailwind 4, TanStack Query, React Hook Form, i18next |
| API            | NestJS, Prisma, Zod, argon2, JWT у httpOnly-cookies, Web Push                    |
| Дані           | SQLite локально, Turso у продакшні; фото — S3-сумісне сховище (Cloudflare R2)    |
| Інфраструктура | pnpm + Turborepo, Docker + Nginx, GitHub Actions, Vercel                         |
| Якість         | Vitest, Testing Library, Supertest, Playwright у трьох браузерах                 |

## Як це влаштовано

```mermaid
flowchart LR
  B[Браузер] --> V["Vercel · сайт і адмінка"]
  V -- "/api/* і /media/*" --> A["NestJS · серверна функція"]
  A --> D[("Turso · база даних")]
  A --> S[("Cloudflare R2 · фото")]
  A -- "OIDC + PKCE" --> G[Google]
```

- Сайт і API на одному origin, токени лише в httpOnly cookies, без CORS.
- Email та ім'я зберігаються зашифрованими (AES-256-GCM), пошук іде через blind index.
- На Vercel API перевіряє тип зображення, перекодовує його у WebP і видаляє оригінал із карантину. Docker-стек також підтримує перевірку через ClamAV.
- Журнал дій адмінів має хеш-ланцюжок, тож зміни заднім числом видно.
- API — модульний моноліт, межі модулів перевіряє лінтер.

## Структура

```
apps/api      NestJS API
apps/web      сайт (React + Vite)
apps/admin    адмінка
packages/ui   спільні компоненти
packages/shared  Zod-схеми й коди помилок
infra         Nginx, конфіги Docker і CodeQL
```

## Запуск локально

Для локального запуску потрібен Node.js 22.12 або новіший у гілці 22.x. Версію pnpm зафіксовано в `package.json`.

```bash
corepack enable
pnpm install
pnpm secrets:generate   # .env із випадковими секретами
pnpm db:migrate         # локальна SQLite
pnpm dev                # сайт :5173, адмінка :5173/admin/, API :3000
```

Щоб отримати доступ до адмінки, зареєструйтесь на сайті й виконайте `pnpm owner:grant you@example.com`.

Для перевірки проєкту виконайте `pnpm lint`, `pnpm typecheck` і `pnpm test:cov`.

## Деплой

Продакшн працює на Vercel: сайт, адмінка та API в одному проєкті, база в Turso, фото в Cloudflare R2.
Команда `pnpm build:vercel` збирає застосунки й перевіряє файли, з яких Vercel роздає сайт, адмінку та PWA.

У Vercel виберіть корінь репозиторію та гілку `main` для production. Перелік змінних наведено в `.env.example`. Для бази потрібен доступ до Turso, для фото — до приватних бакетів Cloudflare R2. Готовність API перевіряється за `/api/v1/health/ready`.
