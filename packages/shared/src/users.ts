import { z } from 'zod';
import { handleSchema, PASSWORD_MAX_LENGTH, passwordSchema } from './auth';

const CONTROL_CHARS = /\p{Cc}/u;

const plainText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), 'Control characters are not allowed');

const bioText = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => !CONTROL_CHARS.test(value.replaceAll(/[\n\r]/g, '')),
    'Control characters are not allowed',
  );

export const updateProfileSchema = z
  .strictObject({
    displayName: plainText(60).pipe(z.string().min(2)),
    handle: handleSchema,
    firstName: plainText(50),
    lastName: plainText(50),
    bio: bioText,
    cityId: z.uuid().nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ['newPassword'],
    error: 'New password must differ from the current one',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const setPasswordSchema = z.strictObject({ newPassword: passwordSchema });
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

export const sessionInfoSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string(),
  userAgent: z.string().nullable(),
  isCurrent: z.boolean(),
});
export type SessionInfo = z.infer<typeof sessionInfoSchema>;

export const RETURN_TO_ALLOWLIST: readonly string[] = [
  '/',
  '/profile',
  '/settings',
  '/events',
  '/ideas',
  '/create',
  '/my',
  '/notifications',
];

const RETURN_TO_PATTERNS: readonly RegExp[] = [
  /^\/events\/[a-z0-9]+(?:-[a-z0-9]+)*$/,
  /^\/ideas\/[0-9a-f-]{36}$/,
  /^\/my-idea\/[0-9a-f-]{36}(?:\/edit)?$/,
];

export function safeReturnTo(value: unknown): string {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  const path = value.split(/[?#]/)[0] ?? '/';
  const allowed =
    RETURN_TO_ALLOWLIST.includes(path) || RETURN_TO_PATTERNS.some((pattern) => pattern.test(path));
  return allowed ? path : '/';
}
