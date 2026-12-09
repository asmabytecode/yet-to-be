import { z } from 'zod';

const webEnvSchema = z.object({
  VITE_PUBLIC_APP_NAME: z.string().min(1).default('YET TO BE'),
});

export type WebEnv = z.output<typeof webEnvSchema>;

export function parseWebEnv(raw: Record<string, unknown>): WebEnv {
  return webEnvSchema.parse(raw);
}

export const webEnv: WebEnv = parseWebEnv(import.meta.env);
