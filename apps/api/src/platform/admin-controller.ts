import { applyDecorators, Controller, SetMetadata } from '@nestjs/common';

export const ADMIN_ROUTE_KEY = 'yet-to-be:admin-route';
export const ADMIN_PREFIX = 'admin';

export function AdminController(path: string): ClassDecorator {
  return applyDecorators(Controller(`${ADMIN_PREFIX}/${path}`), SetMetadata(ADMIN_ROUTE_KEY, true));
}
