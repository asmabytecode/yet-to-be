import { isPermission, type Permission, PERMISSIONS, SYSTEM_ROLE_KEYS } from '@yet-to-be/shared';
import type { AccessSnapshot } from '../../common/request-context';

export type Access = AccessSnapshot & { permissions: ReadonlySet<Permission> };

export interface AccessRow {
  role: {
    key: string;
    requiresMfa: boolean;
    permissions: { permission: string }[];
  };
}

export function buildAccess(userId: string, rows: readonly AccessRow[]): Access {
  const roleKeys = rows.map((row) => row.role.key);
  const isOwner = roleKeys.includes(SYSTEM_ROLE_KEYS.OWNER);
  const permissions = new Set<Permission>(
    isOwner
      ? PERMISSIONS
      : rows.flatMap((row) =>
          row.role.permissions.map((entry) => entry.permission).filter(isPermission),
        ),
  );
  return {
    userId,
    roleKeys,
    permissions,
    isOwner,
    requiresMfa: rows.some((row) => row.role.requiresMfa),
  };
}
