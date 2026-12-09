import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserDto } from '@yet-to-be/shared';
import { SESSION_KEY } from '../../shared/api/query-client';
import { authApi } from './api';

export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: () => authApi.session(), staleTime: 60_000 });
}

export function useIsTeamMember(userId: string | undefined) {
  return useQuery({
    queryKey: ['team-member', userId],
    queryFn: () => authApi.isTeamMember(),
    enabled: userId !== undefined,
    staleTime: 60_000,
  });
}

export function useEndSession(): () => void {
  const client = useQueryClient();
  return () => {
    client.clear();
    client.setQueryData<UserDto | null>(SESSION_KEY, null);
  };
}
