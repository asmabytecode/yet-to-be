import { z } from 'zod';
import { PASSWORD_MAX_LENGTH } from './auth';

export const totpCodeSchema = z
  .string()
  .max(16)
  .transform((value) => value.replaceAll(/\s/g, ''))
  .pipe(z.string().regex(/^\d{6}$/));

export const recoveryCodeSchema = z
  .string()
  .max(16)
  .transform((value) => value.trim().toUpperCase())
  .pipe(z.string().regex(/^[A-Z2-7]{5}-[A-Z2-7]{5}$/));

export const mfaCodeInputSchema = z.strictObject({ code: totpCodeSchema });
export type MfaCodeInput = z.infer<typeof mfaCodeInputSchema>;

export const mfaVerifySchema = z.union([
  z.strictObject({ code: totpCodeSchema }),
  z.strictObject({ recoveryCode: recoveryCodeSchema }),
]);
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

export const stepUpSchema = z.strictObject({
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type StepUpInput = z.infer<typeof stepUpSchema>;

export const mfaStatusSchema = z.object({
  enabled: z.boolean(),
  required: z.boolean(),
  sessionVerified: z.boolean(),
  stepUpUntil: z.string().nullable(),
});
export type MfaStatus = z.infer<typeof mfaStatusSchema>;

export const mfaSetupResponseSchema = z.object({ secret: z.string(), otpauthUri: z.string() });
export type MfaSetupResponse = z.infer<typeof mfaSetupResponseSchema>;

export const mfaEnableResponseSchema = z.object({ recoveryCodes: z.array(z.string()) });
export type MfaEnableResponse = z.infer<typeof mfaEnableResponseSchema>;
