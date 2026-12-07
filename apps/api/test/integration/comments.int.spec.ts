import type { CommentDto, ListResponse } from '@yet-to-be/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API, createTestApp, signUp, type AuthSession, type TestApp } from '../test-app';

const LVIV = '00000000-0000-4000-8000-000000000102';

describe('event comments (integration)', () => {
  let ctx: TestApp;
  let author: AuthSession;
  let reader: AuthSession;
  let slug: string;
  let eventId: string;

  const send = (session: AuthSession, method: 'post' | 'delete', path: string, body?: object) =>
    session.agent[method](`${API}${path}`).set('X-CSRF-Token', session.csrf).send(body);

  beforeAll(async () => {
    ctx = await createTestApp();
    author = await signUp(ctx, 'comments-author@example.com');
    reader = await signUp(ctx, 'comments-reader@example.com');
    const idea = await send(author, 'post', '/ideas', {
      title: 'Показ у дворі',
      category: 'cinema',
      cityId: LVIV,
      description: 'Покажемо короткий метр просто неба.',
    }).expect(201);
    const made = await send(author, 'post', `/ideas/${(idea.body as { id: string }).id}/schedule`, {
      place: 'Двір',
      entry: 'free',
      startsAt: '2030-05-01T18:00:00Z',
    }).expect(201);
    slug = (made.body as { slug: string }).slug;
    eventId = ((await ctx.agent().get(`${API}/events/${slug}`)).body as { id: string }).id;
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('shows one member’s event and comments to everyone', async () => {
    const list = await ctx.agent().get(`${API}/events`).query({ city: LVIV }).expect(200);
    expect((list.body as ListResponse<{ slug: string }>).items.map((item) => item.slug)).toContain(
      slug,
    );
    // Подія без міста не губиться, коли в людини вибране місто.
    await ctx.db.prisma.event.update({ where: { id: eventId }, data: { cityId: null } });
    const again = await ctx.agent().get(`${API}/events`).query({ city: LVIV }).expect(200);
    expect((again.body as ListResponse<unknown>).items).toHaveLength(1);

    const created = await send(reader, 'post', `/events/${eventId}/comments`, {
      body: 'Буду!',
    }).expect(201);
    expect(Object.keys(created.body as object).sort()).toEqual([
      'authorHandle',
      'authorName',
      'body',
      'createdAt',
      'id',
    ]);
    const seen = await ctx.agent().get(`${API}/events/${eventId}/comments`).expect(200);
    expect((seen.body as ListResponse<CommentDto>).items.map((item) => item.body)).toEqual([
      'Буду!',
    ]);
  });

  it('refuses guests, unknown fields, empty text and other people’s comments', async () => {
    await ctx.agent().post(`${API}/events/${eventId}/comments`).send({ body: 'x' }).expect(403);
    await send(reader, 'post', `/events/${eventId}/comments`, { body: ' ' }).expect(400);
    await send(reader, 'post', `/events/${eventId}/comments`, {
      body: 'ок',
      userId: 'x',
    }).expect(400);
    const mine = await send(reader, 'post', `/events/${eventId}/comments`, { body: 'моє' });
    const { id } = mine.body as CommentDto;
    await send(author, 'delete', `/events/${eventId}/comments/${id}`).expect(404);
    await send(reader, 'delete', `/events/${eventId}/comments/${id}`).expect(204);
    // Звичайний учасник не дістанеться модерації.
    await send(reader, 'delete', `/admin/events/${eventId}/comments/${id}`).expect(403);
  });

  it('closes comments of an event that is not public', async () => {
    await ctx.db.prisma.event.update({ where: { id: eventId }, data: { status: 'draft' } });
    await ctx.agent().get(`${API}/events/${eventId}/comments`).expect(404);
    await send(reader, 'post', `/events/${eventId}/comments`, { body: 'x' }).expect(404);
  });
});
