import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { AppConfigService } from './config/app-config.service';
import { originalUrl } from './serverless-url';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

// Один застосунок на копію функції: «холодний старт» лише для першого запиту.
let ready: Promise<Handler> | undefined;

async function start(): Promise<Handler> {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- літерал опцій Nest
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
    abortOnError: false,
  });
  configureApp(app, app.get(AppConfigService));
  await app.init();
  return app.getHttpAdapter().getInstance() as Handler;
}

/** Точка входу Vercel Function (api/index.js). */
export async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  req.url = originalUrl(req.url ?? '/');
  ready ??= start();
  try {
    (await ready)(req, res);
  } catch (error) {
    ready = undefined;
    // У лог — причина, клієнту — нічого про внутрішню будову.
    process.stderr.write(`Startup failed: ${error instanceof Error ? error.message : 'unknown'}\n`);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end('{"code":"INTERNAL_ERROR","message":"Service unavailable"}');
  }
}
