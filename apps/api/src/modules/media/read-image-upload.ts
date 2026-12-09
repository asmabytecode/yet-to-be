import { ERROR_CODES } from '@yet-to-be/shared';
import type { Request } from 'express';
import { AppException } from '../../common/app-exception';
import { readSingleFile, UploadError } from './multipart';

const MULTIPART_OVERHEAD = 64 * 1024;

const tooLarge = () => new AppException(413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'File is too large');

export async function readImageUpload(req: Request, maxBytes: number): Promise<Buffer | null> {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (!Number.isFinite(declared) || declared > maxBytes + MULTIPART_OVERHEAD) throw tooLarge();
  try {
    return await readSingleFile(req, maxBytes);
  } catch (error) {
    if (error instanceof UploadError && error.kind === 'too_large') throw tooLarge();
    return null;
  }
}
