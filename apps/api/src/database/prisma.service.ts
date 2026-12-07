import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { AppConfigService } from '../config/app-config.service';
import { PrismaClient } from '../generated/prisma/client';
import { resolveSqliteUrl, sqliteFilePath } from './sqlite-url';

/** Єдина точка доступу до БД. Налаштовує SQLite (WAL, foreign keys, busy timeout). */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly remote: boolean;

  constructor(
    @Inject(AppConfigService) config: { database: { url: string; authToken?: string | undefined } },
  ) {
    const { url, authToken } = config.database;
    const remote = url.startsWith('libsql:');
    super({
      adapter: remote
        ? new PrismaLibSql({ url, ...(authToken === undefined ? {} : { authToken }) })
        : PrismaService.createFileAdapter(url),
    });
    this.remote = remote;
  }

  private static createFileAdapter(rawUrl: string): PrismaBetterSqlite3 {
    // Відносні шляхи рахуються від робочої директорії API (apps/api).
    const url = resolveSqliteUrl(rawUrl, process.cwd());
    const file = sqliteFilePath(url);
    if (file !== null) {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- шлях з конфігурації, не з вводу користувача
      mkdirSync(dirname(file), { recursive: true });
    }
    return new PrismaBetterSqlite3({ url });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    // Turso сам керує журналом і блокуваннями; PRAGMA нижче — лише для локального файлу.
    if (this.remote) {
      this.logger.log('Turso connected');
      return;
    }
    // PRAGMA-и повертають рядки, тому використовуємо $queryRaw, а не $executeRaw.
    await this.$queryRaw`PRAGMA journal_mode = WAL`;
    await this.$queryRaw`PRAGMA foreign_keys = ON`;
    await this.$queryRaw`PRAGMA busy_timeout = 5000`;
    await this.$queryRaw`PRAGMA synchronous = NORMAL`;
    this.logger.log('SQLite connected (WAL, foreign_keys=ON)');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
