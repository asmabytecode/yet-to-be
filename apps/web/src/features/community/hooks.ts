import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../auth/use-session';
import { communityApi } from './api';

export const COMMUNITY_KEY = 'community';

export function useCities() {
  return useQuery({
    queryKey: [COMMUNITY_KEY, 'cities'],
    queryFn: communityApi.cities,
    staleTime: 5 * 60_000,
  });
}

export function useCommunityState() {
  const { data: user } = useSession();
  return useQuery({
    queryKey: [COMMUNITY_KEY, 'state', user?.id],
    queryFn: communityApi.state,
    enabled: user !== null && user !== undefined,
    staleTime: 30_000,
  });
}

export function useRefreshCommunity(): () => Promise<void> {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: [COMMUNITY_KEY] });
}

export function useLviv() {
  const cities = useCities().data ?? [];
  return cities.find((city) => city.name === 'Львів') ?? cities[0];
}
