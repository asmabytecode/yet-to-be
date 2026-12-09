import type { NextFunction, Request, Response } from 'express';
import type { ObjectStorage } from './object-storage';

const VARIANT = /^\/([0-9a-f-]{36}\/(?:thumb|md|lg)-[0-9a-f]{12}\.webp)$/;
const MAX_BYTES = 5 * 1024 * 1024;

export function serveMedia(storage: ObjectStorage, bucket: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = VARIANT.exec(req.path)?.[1];
    if ((req.method !== 'GET' && req.method !== 'HEAD') || key === undefined) {
      next();
      return;
    }
    storage.get(bucket, key, MAX_BYTES).then(
      (body) => {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.end(body);
      },
      () => {
        res.status(404).end();
      },
    );
  };
}
