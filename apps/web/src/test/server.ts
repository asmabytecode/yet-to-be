import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

const empty = () => HttpResponse.json({ items: [], nextCursor: null });

/** Порожні відповіді за замовчуванням для запитів, які сторінки роблять «попутно». */
export const server = setupServer(
  http.get('*/api/v1/cities', () => HttpResponse.json([])),
  http.get('*/api/v1/ideas', empty),
  http.get('*/api/v1/events/:eventId/comments', empty),
  http.get('*/api/v1/users/me/interests', () => HttpResponse.json([])),
  http.get('*/api/v1/users/me/registrations', empty),
  http.get('*/api/v1/users/me/community', () =>
    HttpResponse.json({
      interestedIdeaIds: [],
      ownIdeaIds: [],
      goingEventIds: [],
      interestedEventIds: [],
      unreadNotifications: 0,
    }),
  ),
  http.get('*/api/v1/users/me/ideas', () => HttpResponse.json([])),
  http.get('*/api/v1/users/me/offers', () => HttpResponse.json([])),
  http.get('*/api/v1/users/me/interest-events', () => HttpResponse.json([])),
  http.get('*/api/v1/community/counts', () => HttpResponse.json({ ideas: 0, events: 0 })),
  http.get('*/api/v1/community/events/:slug', () => HttpResponse.json({ idea: null })),
);
