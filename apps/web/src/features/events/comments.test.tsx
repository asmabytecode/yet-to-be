import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CommentDto } from '@yet-to-be/shared';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockCommunity } from '../../test/community';
import { API, mockSession, renderApp, renderReadyApp, USER } from '../../test/render-app';
import { server } from '../../test/server';

const EVENT = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'meet',
  status: 'published',
  title: 'Зустріч',
  summary: null,
  startsAt: '2030-05-01T15:00:00.000Z',
  endsAt: '2030-05-01T18:00:00.000Z',
  timezone: 'Europe/Kyiv',
  venueName: null,
  online: false,
  tags: [],
  cover: null,
  category: 'meet',
  cityName: 'Львів',
  entry: 'free',
  price: null,
  goingCount: 0,
  description: null,
  address: null,
  onlineUrl: null,
  capacity: null,
  spotsLeft: null,
  registrationOpen: true,
  blocks: [],
};

const comment = (id: string, handle: string, body: string): CommentDto => ({
  id,
  authorName: handle,
  authorHandle: handle,
  body,
  createdAt: '2030-01-01T10:00:00.000Z',
});

function handlers(items: CommentDto[]) {
  mockCommunity();
  server.use(
    http.get(`${API}/events/meet`, () => HttpResponse.json(EVENT)),
    http.get(`${API}/events/${EVENT.id}/comments`, () =>
      HttpResponse.json({ items, nextCursor: null }),
    ),
    http.post(`${API}/events/${EVENT.id}/comments`, async ({ request }) => {
      const { body } = (await request.json()) as { body: string };
      const made = comment('new', USER.handle, body);
      items.unshift(made);
      return HttpResponse.json(made, { status: 201 });
    }),
    http.delete(`${API}/events/${EVENT.id}/comments/:id`, ({ params }) => {
      items.splice(
        items.findIndex((item) => item.id === params.id),
        1,
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
}

describe('коментарі події', () => {
  it('гість читає, а писати пропонує увійти', async () => {
    mockSession(null);
    handlers([comment('1', 'olia', '<b>привіт</b>')]);
    await renderReadyApp('/events/meet');
    expect(await screen.findByText('<b>привіт</b>')).toBeInTheDocument();
    expect(screen.queryByLabelText('Твій коментар')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Увійди, щоб коментувати' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('учасник пише коментар і видаляє лише свій', async () => {
    handlers([comment('1', 'olia', 'Чужий')]);
    mockSession(USER);
    renderApp('/events/meet');
    await userEvent.type(await screen.findByLabelText('Твій коментар'), 'Буду!');
    await userEvent.click(screen.getByRole('button', { name: 'Надіслати' }));
    const mine = await screen.findByRole('button', { name: 'Видалити коментар: Буду!' });
    expect(
      screen.queryByRole('button', { name: 'Видалити коментар: Чужий' }),
    ).not.toBeInTheDocument();
    await userEvent.click(mine);
    await screen.findByText('Чужий');
    expect(screen.queryByText('Буду!')).not.toBeInTheDocument();
  });
});
