import { z } from 'zod';

/** Коди помилок API. Стабільні рядки, на які спирається фронтенд (не залежить від тексту). */
export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_READY: 'NOT_READY',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_LOCKED: 'AUTH_LOCKED',
  AUTH_SESSION_EXPIRED: 'AUTH_SESSION_EXPIRED',
  AUTH_EMAIL_TAKEN: 'AUTH_EMAIL_TAKEN',
  AUTH_WEAK_PASSWORD: 'AUTH_WEAK_PASSWORD',
  CSRF_INVALID: 'CSRF_INVALID',
  CONFLICT: 'CONFLICT',
  AUTH_PASSWORD_ALREADY_SET: 'AUTH_PASSWORD_ALREADY_SET',
  AUTH_LAST_LOGIN_METHOD: 'AUTH_LAST_LOGIN_METHOD',
  IAM_ESCALATION: 'IAM_ESCALATION',
  IAM_SYSTEM_ROLE: 'IAM_SYSTEM_ROLE',
  IAM_SELF_MODIFICATION: 'IAM_SELF_MODIFICATION',
  IAM_ROLE_IN_USE: 'IAM_ROLE_IN_USE',
  IAM_OWNER_EXISTS: 'IAM_OWNER_EXISTS',
  ACCOUNT_BLOCKED: 'ACCOUNT_BLOCKED',
  MFA_REQUIRED: 'MFA_REQUIRED',
  MFA_SETUP_REQUIRED: 'MFA_SETUP_REQUIRED',
  MFA_INVALID_CODE: 'MFA_INVALID_CODE',
  MFA_ALREADY_ENABLED: 'MFA_ALREADY_ENABLED',
  MFA_REQUIRED_BY_ROLE: 'MFA_REQUIRED_BY_ROLE',
  REAUTH_REQUIRED: 'REAUTH_REQUIRED',
  MEDIA_UNSUPPORTED_TYPE: 'MEDIA_UNSUPPORTED_TYPE',
  MEDIA_QUOTA_EXCEEDED: 'MEDIA_QUOTA_EXCEEDED',
  MEDIA_IN_USE: 'MEDIA_IN_USE',
  MEDIA_NOT_READY: 'MEDIA_NOT_READY',
  EVENT_VERSION_CONFLICT: 'EVENT_VERSION_CONFLICT',
  EVENT_INVALID_TRANSITION: 'EVENT_INVALID_TRANSITION',
  EVENT_INCOMPLETE: 'EVENT_INCOMPLETE',
  EVENT_FULL: 'EVENT_FULL',
  PROFILE_HANDLE_TAKEN: 'PROFILE_HANDLE_TAKEN',
  REGISTRATION_CLOSED: 'REGISTRATION_CLOSED',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** Єдиний формат тіла помилки (без відлуння введених значень). */
export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  requestId: z.string(),
  issues: z.array(z.object({ path: z.string(), code: z.string() })).optional(),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const emailSchema = z.email().max(254);

/** Політика пароля: 10–128 символів, не лише пробіли. Перевірка зламаних паролів — на сервері. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH)
  .max(PASSWORD_MAX_LENGTH)
  .refine((value) => value.trim().length > 0, 'Password must not be blank');

export const displayNameSchema = z.string().trim().min(2).max(60);

/** Нікнейми, схожі на службові, нікому не видаються. */
export const RESERVED_HANDLES: readonly string[] = [
  'admin',
  'administrator',
  'moderator',
  'support',
  'yettobe',
  'yet_to_be',
];

/** Нікнейм без «@»: латиниця, цифри, крапка й підкреслення, 3–30 символів. */
export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._]{1,28}[a-z0-9]$/)
  .refine((value) => !RESERVED_HANDLES.includes(value), 'This name is reserved');

/** Строгі схеми: невідоме поле в тілі запиту → 400. */
export const registerSchema = z
  .strictObject({
    email: emailSchema,
    password: passwordSchema,
    displayName: displayNameSchema,
    cityId: z.uuid().optional(),
  })
  .refine((value) => value.password.trim().toLowerCase() !== value.email.trim().toLowerCase(), {
    path: ['password'],
    error: 'Password must differ from email',
  });

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const authProviderSchema = z.enum(['password', 'google']);
export type AuthProvider = z.infer<typeof authProviderSchema>;

/** Те, що API віддає про користувача. Ніколи — хеші, лічильники блокування, службові поля. */
export const userDtoSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  handle: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  cityId: z.string().nullable(),
  providers: z.array(authProviderSchema),
  createdAt: z.string(),
});

export type UserDto = z.infer<typeof userDtoSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string() });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;
