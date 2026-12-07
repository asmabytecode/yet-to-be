import type {
  CityDto,
  CommunityCounts,
  EventOrigin,
  PublicEventSummary,
  CommunityState,
  CreateIdeaInput,
  CreateOfferInput,
  IdeaDto,
  ListResponse,
  MediaAssetDto,
  MyOfferDto,
  NotificationDto,
  OwnIdeaDto,
  OwnIdeaSummary,
  Resource,
  ScheduleIdeaInput,
  UpdateIdeaInput,
} from '@yet-to-be/shared';
import { request } from '../../shared/api/http';

const GUEST = { onUnauthorized: 'ignore' } as const;
const id = (value: string) => encodeURIComponent(value);

export interface IdeaFilter {
  city?: string | undefined;
  category?: string | undefined;
  q?: string | undefined;
  cursor?: string | undefined;
}

const query = (params: object): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value !== '') search.set(key, value);
  }
  const text = search.toString();
  return text === '' ? '' : `?${text}`;
};

export const communityApi = {
  cities: () => request<CityDto[]>('/cities', GUEST),
  ideas: (filter: IdeaFilter) =>
    request<ListResponse<IdeaDto>>(`/ideas${query({ ...filter, limit: '24' })}`, GUEST),
  idea: (ideaId: string) => request<IdeaDto>(`/ideas/${id(ideaId)}`, GUEST),
  create: (body: CreateIdeaInput) => request<IdeaDto>('/ideas', { method: 'POST', body }),
  update: (ideaId: string, body: UpdateIdeaInput) =>
    request<IdeaDto>(`/ideas/${id(ideaId)}`, { method: 'PATCH', body }),
  remove: (ideaId: string) => request<undefined>(`/ideas/${id(ideaId)}`, { method: 'DELETE' }),
  uploadCover: (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return request<MediaAssetDto>('/ideas/cover', { method: 'POST', body });
  },
  setInterest: (ideaId: string, wanted: boolean) =>
    request<IdeaDto>(`/ideas/${id(ideaId)}/interest`, { method: wanted ? 'PUT' : 'DELETE' }),
  offer: (ideaId: string, body: CreateOfferInput) =>
    request<undefined>(`/ideas/${id(ideaId)}/offers`, { method: 'POST', body }),
  report: (ideaId: string, reason: string) =>
    request<undefined>(`/ideas/${id(ideaId)}/reports`, { method: 'POST', body: { reason } }),
  schedule: (ideaId: string, body: ScheduleIdeaInput) =>
    request<{ slug: string }>(`/ideas/${id(ideaId)}/schedule`, { method: 'POST', body }),

  reschedule: (ideaId: string, body: ScheduleIdeaInput) =>
    request<{ slug: string }>(`/ideas/${id(ideaId)}/schedule`, { method: 'PUT', body }),
  cancelEvent: (ideaId: string) =>
    request<undefined>(`/ideas/${id(ideaId)}/schedule`, { method: 'DELETE' }),

  counts: (city?: string) => request<CommunityCounts>(`/community/counts${query({ city })}`, GUEST),
  eventOrigin: (slug: string) => request<EventOrigin>(`/community/events/${id(slug)}`, GUEST),
  interestEvents: () => request<PublicEventSummary[]>('/users/me/interest-events'),
  state: () => request<CommunityState>('/users/me/community'),
  interests: () => request<IdeaDto[]>('/users/me/interests'),
  myIdeas: () => request<OwnIdeaSummary[]>('/users/me/ideas'),
  myIdea: (ideaId: string) => request<OwnIdeaDto>(`/users/me/ideas/${id(ideaId)}`),
  myOffers: () => request<MyOfferDto[]>('/users/me/offers'),
  cover: (ideaId: string, resource: Resource) =>
    request<undefined>(`/users/me/ideas/${id(ideaId)}/covered`, {
      method: 'POST',
      body: { resource },
    }),
  notifications: () => request<ListResponse<NotificationDto>>('/users/me/notifications?limit=50'),
  read: (notificationId: string) =>
    request<undefined>(`/users/me/notifications/${id(notificationId)}/read`, { method: 'POST' }),
};
