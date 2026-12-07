import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/** Список міст читають кілька форм, тож за замовчуванням він порожній. */
export const server = setupServer(
  http.get('*/api/v1/cities', () => HttpResponse.json([])),
  http.get('*/api/v1/admin/events/:id/comments', () =>
    HttpResponse.json({ items: [], nextCursor: null }),
  ),
);
