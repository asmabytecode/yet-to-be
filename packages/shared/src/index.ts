import { z } from 'zod';

export * from './admin-users';
export * from './audit';
export * from './auth';
export * from './catalog';
export * from './community';
export * from './events';
export * from './iam';
export * from './media';
export * from './mfa';
export * from './pagination';
export * from './registrations';
export * from './text';
export * from './users';

export const APP_NAME = 'YET TO BE';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export * from './comments';
