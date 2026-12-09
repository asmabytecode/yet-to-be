import { z } from 'zod';

const CONTROL_CHARS = /\p{Cc}/u;
const DECEPTIVE_CHARS = /[\u202A-\u202E\u2066-\u2069\u200B-\u200D\u2060\uFEFF]/u;

export interface SafeTextOptions {
  min?: number;
  max: number;
  multiline?: boolean;
}

export function isSafeText(value: string, multiline = false): boolean {
  const checked = multiline ? value.replaceAll(/[\n\r]/g, '') : value;
  return !CONTROL_CHARS.test(checked) && !DECEPTIVE_CHARS.test(value);
}

export function safeText({ min = 0, max, multiline = false }: SafeTextOptions) {
  return z
    .string()
    .max(max * 4)
    .transform((value) => value.trim().normalize('NFC'))
    .pipe(
      z
        .string()
        .min(min)
        .max(max)
        .refine((value) => isSafeText(value, multiline), 'Unsafe characters are not allowed'),
    );
}

export const keySchema = z
  .string()
  .min(2)
  .max(40)
  .regex(/^[a-z][a-z0-9_-]*$/);
