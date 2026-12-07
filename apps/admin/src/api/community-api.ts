import type {
  AdminIdeaDetailDto,
  AdminIdeaDto,
  AdminOfferDto,
  CityDto,
  ListResponse,
  OfferContactDto,
  SendNotificationInput,
  SendNotificationResult,
  UpdateIdeaInput,
} from '@yet-to-be/shared';
import { request } from '@yet-to-be/ui';
import { toQuery } from './admin-api';

export const communityApi = {
  ideas: (params: Record<string, string | number | undefined>) =>
    request<ListResponse<AdminIdeaDto>>(`/admin/ideas${toQuery(params)}`),
  idea: (id: string) => request<AdminIdeaDetailDto>(`/admin/ideas/${id}`),
  updateIdea: (id: string, body: UpdateIdeaInput) =>
    request<undefined>(`/admin/ideas/${id}`, { method: 'PATCH', body }),
  hide: (id: string, reason: string) =>
    request<undefined>(`/admin/ideas/${id}/hide`, { method: 'POST', body: { reason } }),
  unhide: (id: string) => request<undefined>(`/admin/ideas/${id}/unhide`, { method: 'POST' }),
  dismissReports: (id: string) =>
    request<undefined>(`/admin/ideas/${id}/dismiss-reports`, { method: 'POST' }),
  removeIdea: (id: string) => request<undefined>(`/admin/ideas/${id}`, { method: 'DELETE' }),

  offers: (cursor?: string) =>
    request<ListResponse<AdminOfferDto>>(`/admin/offers${toQuery({ cursor, limit: 25 })}`),
  offerContact: (id: string) => request<OfferContactDto>(`/admin/offers/${id}/contact`),
  removeOffer: (id: string) => request<undefined>(`/admin/offers/${id}`, { method: 'DELETE' }),

  /** Публічний список — для випадних списків без права керувати містами. */
  publicCities: () => request<CityDto[]>('/cities'),
  cities: () => request<CityDto[]>('/admin/cities'),
  createCity: (name: string) =>
    request<CityDto>('/admin/cities', { method: 'POST', body: { name } }),
  renameCity: (id: string, name: string) =>
    request<CityDto>(`/admin/cities/${id}`, { method: 'PATCH', body: { name } }),
  removeCity: (id: string) => request<undefined>(`/admin/cities/${id}`, { method: 'DELETE' }),

  notify: (body: SendNotificationInput) =>
    request<SendNotificationResult>('/admin/notifications', { method: 'POST', body }),
};

export const communityKeys = {
  ideas: (params: object) => ['ideas', params] as const,
  idea: (id: string) => ['idea', id] as const,
  offers: ['offers'] as const,
  cities: ['cities'] as const,
  publicCities: ['public-cities'] as const,
};
