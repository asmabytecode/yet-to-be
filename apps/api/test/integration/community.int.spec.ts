import {
  type AdminEventDetailDto,
  type AdminIdeaDetailDto,
  type AdminIdeaDto,
  type AdminOfferDto,
  type CityDto,
  type CommunityCounts,
  type EventOrigin,
  type OwnIdeaSummary,
  type PublicEventSummary,
  type UserDto,
  type CommunityState,
  type IdeaDto,
  type ListResponse,
  type MyOfferDto,
  type NotificationDto,
  type OwnIdeaDto,
  type PublicEventDto,
} from '@yet-to-be/shared';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  InterestDigestService,
  growthText,
} from '../../src/modules/community/interest-digest.service';
import { ADMIN_ROLE_ID, OwnerBootstrapService } from '../../src/modules/iam';
import {
  PASSWORD,
  API,
  type AuthSession,
  createTestApp,
  enableMfa,
  signUp,
  stepUp,
  type TestApp,
} from '../test-app';

const LVIV = '00000000-0000-4000-8000-000000000102';
const png = () =>
  sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 10, g: 120, b: 200 } } })
    .png()
    .toBuffer();

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';

describe('community (integration)', () => {
  let ctx: TestApp;
  let owner: AuthSession;
  let editor: AuthSession;
  let counter = 0;
  const email = (): string => `com${String((counter += 1))}@example.com`;

  const call = (session: AuthSession, method: Method, path: string, body?: object) =>
    session.agent[method](`${API}${path}`).set('X-CSRF-Token', session.csrf).send(body);

  async function member() {
    const address = email();
    const session = await signUp(ctx, address);
    return { ...session, address, id: (session.res.body as { user: { id: string } }).user.id };
  }

  const draft = {
    title: 'Кінопоказ у Дворі',
    category: 'cinema',
    cityId: LVIV,
    description: 'Покажемо короткий метр просто неба.',
    resources: ['equipment', 'volunteer'],
    goal: 10,
  };

  async function idea(author: AuthSession, fields: object = {}): Promise<IdeaDto> {
    const res = await call(author, 'post', '/ideas', { ...draft, ...fields }).expect(201);
    return res.body as IdeaDto;
  }

  const notices = async (session: AuthSession) =>
    (
      (await call(session, 'get', '/users/me/notifications').expect(200))
        .body as ListResponse<NotificationDto>
    ).items;

  /** Увімкнення MFA вже дає свіже підтвердження — для перевірок скидаємо його. */
  async function forgetStepUp() {
    await ctx.db.prisma.session.updateMany({ data: { stepUpAt: null } });
  }

  beforeAll(async () => {
    ctx = await createTestApp();
    const ownerEmail = email();
    owner = await signUp(ctx, ownerEmail);
    await ctx.app.get(OwnerBootstrapService).grantOwner(ownerEmail);
    await enableMfa(owner);
    await stepUp(owner);

    const editorEmail = email();
    editor = await signUp(ctx, editorEmail);
    await call(owner, 'post', '/admin/members', {
      email: editorEmail,
      roleId: ADMIN_ROLE_ID,
    }).expect(204);
    await enableMfa(editor);
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('seeds cities and publishes ideas immediately, searchable in any case', async () => {
    const guest = ctx.agent();
    const cities = (await guest.get(`${API}/cities`).expect(200)).body as CityDto[];
    expect(cities.map((city) => city.name)).toEqual(['Львів']);

    const author = await member();
    const created = await idea(author);
    expect(created).toMatchObject({ authorName: 'Ada', status: 'res', interestCount: 0 });
    expect(created).not.toHaveProperty('authorId');

    const found = await guest
      .get(`${API}/ideas`)
      .query({ city: LVIV, category: 'cinema', q: 'ДВОРІ' })
      .expect(200);
    expect((found.body as ListResponse<IdeaDto>).items.map((item) => item.id)).toContain(
      created.id,
    );
    const other = await guest.get(`${API}/ideas`).query({ city: author.id }).expect(200);
    expect((other.body as ListResponse<IdeaDto>).items).toHaveLength(0);

    await call(author, 'post', '/ideas', { ...draft, authorId: 'x' }).expect(400);
    await call(author, 'post', '/ideas', { ...draft, cityId: author.id }).expect(400);
    await guest.get(`${API}/ideas/${author.id}`).expect(404);
  });

  it('lets only the author change or delete an idea', async () => {
    const author = await member();
    const stranger = await member();
    const created = await idea(author);

    await call(stranger, 'patch', `/ideas/${created.id}`, { title: 'Чуже' }).expect(404);
    await call(stranger, 'delete', `/ideas/${created.id}`).expect(404);
    await call(stranger, 'get', `/users/me/ideas/${created.id}`).expect(404);
    const updated = await call(author, 'patch', `/ideas/${created.id}`, {
      title: 'Нова назва',
      resources: ['equipment'],
    }).expect(200);
    expect(updated.body).toMatchObject({ title: 'Нова назва', resources: ['equipment'] });

    await call(author, 'delete', `/ideas/${created.id}`).expect(204);
    await ctx.agent().get(`${API}/ideas/${created.id}`).expect(404);
  });

  it('counts interest once and does not notify on every click', async () => {
    const author = await member();
    const fan = await member();
    const created = await idea(author);

    await call(author, 'put', `/ideas/${created.id}/interest`).expect(409);
    await call(fan, 'put', `/ideas/${created.id}/interest`).expect(200);
    const again = await call(fan, 'put', `/ideas/${created.id}/interest`).expect(200);
    expect((again.body as IdeaDto).interestCount).toBe(1);

    const state = (await call(fan, 'get', '/users/me/community').expect(200))
      .body as CommunityState;
    expect(state.interestedIdeaIds).toEqual([created.id]);
    const mine = (await call(fan, 'get', '/users/me/interests').expect(200)).body as IdeaDto[];
    expect(mine.map((item) => item.id)).toEqual([created.id]);

    const off = await call(fan, 'delete', `/ideas/${created.id}/interest`).expect(200);
    expect((off.body as IdeaDto).interestCount).toBe(0);
    await call(fan, 'put', `/ideas/${created.id}/interest`).expect(200);
    // Про приріст автор дізнається раз на тиждень, а не після кожного «хочу».
    expect((await notices(author)).filter((item) => item.kind === 'interest')).toHaveLength(0);
  });

  it('keeps helper contacts private, encrypted and behind a separate permission', async () => {
    const author = await member();
    const helper = await member();
    const created = await idea(author);
    const offer = {
      types: ['equipment'],
      message: 'Маю проєктор',
      contactType: 'telegram',
      contact: '@helper_secret',
    };
    await call(author, 'post', `/ideas/${created.id}/offers`, offer).expect(409);
    await call(helper, 'post', `/ideas/${created.id}/offers`, offer).expect(204);
    await call(helper, 'post', `/ideas/${created.id}/offers`, offer).expect(204);

    const row = await ctx.db.prisma.helpOffer.findFirstOrThrow({ where: { userId: helper.id } });
    expect(row.contactEncrypted).not.toContain('helper_secret');
    expect(row.messageEncrypted).not.toContain('проєктор');

    const own = (await call(author, 'get', `/users/me/ideas/${created.id}`).expect(200))
      .body as OwnIdeaDto;
    expect(own.offers).toHaveLength(1);
    expect(own.offers[0]).toMatchObject({ contact: '@helper_secret', isNew: true });
    const sent = (await call(helper, 'get', '/users/me/offers').expect(200)).body as MyOfferDto[];
    expect(sent[0]).toMatchObject({ ideaId: created.id, seen: true });
    expect((await notices(author)).filter((item) => item.kind === 'help')).toHaveLength(1);

    await call(author, 'post', `/users/me/ideas/${created.id}/covered`, {
      resource: 'space',
    }).expect(400);
    await call(author, 'post', `/users/me/ideas/${created.id}/covered`, {
      resource: 'equipment',
    }).expect(204);
    expect((await notices(helper)).some((item) => item.text.includes('знайдено'))).toBe(true);

    const list = (await call(editor, 'get', '/admin/offers').expect(200))
      .body as ListResponse<AdminOfferDto>;
    expect(JSON.stringify(list)).not.toContain('helper_secret');
    const offerId = list.items.find((item) => item.ideaId === created.id)?.id ?? '';
    await call(editor, 'get', `/admin/offers/${offerId}/contact`).expect(403);
    const contact = await call(owner, 'get', `/admin/offers/${offerId}/contact`).expect(200);
    expect(contact.body).toEqual({ contactType: 'telegram', contact: '@helper_secret' });
    expect(
      await ctx.db.prisma.auditLog.count({ where: { action: 'admin.offer.view_contact' } }),
    ).toBe(1);

    await call(editor, 'delete', `/admin/offers/${offerId}`).expect(204);
    await call(editor, 'delete', `/admin/offers/${offerId}`).expect(404);
  });

  it('moderates reported ideas and tells the author why', async () => {
    const author = await member();
    const reporter = await member();
    const created = await idea(author);
    await call(reporter, 'post', `/ideas/${created.id}/reports`, { reason: 'Спам' }).expect(204);
    await call(reporter, 'get', '/admin/ideas').expect(403);

    const reported = (await call(editor, 'get', '/admin/ideas?filter=reported').expect(200))
      .body as ListResponse<AdminIdeaDto>;
    expect(reported.items.map((item) => item.id)).toContain(created.id);
    const detail = (await call(editor, 'get', `/admin/ideas/${created.id}`).expect(200))
      .body as AdminIdeaDetailDto;
    expect(detail.reports.map((report) => report.reason)).toEqual(['Спам']);

    await call(editor, 'post', `/admin/ideas/${created.id}/hide`, {
      reason: 'Реклама',
    }).expect(204);
    await ctx.agent().get(`${API}/ideas/${created.id}`).expect(404);
    await call(reporter, 'put', `/ideas/${created.id}/interest`).expect(404);
    const own = (await call(author, 'get', `/users/me/ideas/${created.id}`).expect(200))
      .body as OwnIdeaDto;
    expect(own.hiddenReason).toBe('Реклама');
    expect((await notices(author)).some((item) => item.text.includes('Реклама'))).toBe(true);

    await call(editor, 'post', `/admin/ideas/${created.id}/unhide`).expect(204);
    await call(editor, 'patch', `/admin/ideas/${created.id}`, { title: 'Без реклами' }).expect(204);
    await call(editor, 'post', `/admin/ideas/${created.id}/dismiss-reports`).expect(204);
    const visible = await ctx.agent().get(`${API}/ideas/${created.id}`).expect(200);
    expect((visible.body as IdeaDto).title).toBe('Без реклами');

    // Видалення — критична дія: без свіжого підтвердження не можна.
    await forgetStepUp();
    await call(editor, 'delete', `/admin/ideas/${created.id}`).expect(403);
    await stepUp(owner);
    await call(owner, 'delete', `/admin/ideas/${created.id}`).expect(204);
    await ctx.agent().get(`${API}/ideas/${created.id}`).expect(404);
    expect(await ctx.db.prisma.auditLog.count({ where: { action: 'admin.idea.hide' } })).toBe(1);
  });

  it('turns an idea into an event and notifies about changes', async () => {
    const author = await member();
    const fan = await member();
    const created = await idea(author);
    await call(fan, 'put', `/ideas/${created.id}/interest`).expect(200);
    const when = { place: 'Двір', entry: 'free' };

    await call(fan, 'post', `/ideas/${created.id}/schedule`, {
      ...when,
      startsAt: '2030-05-01T18:00:00Z',
    }).expect(404);
    await call(author, 'post', `/ideas/${created.id}/schedule`, {
      ...when,
      startsAt: '2020-05-01T18:00:00Z',
    }).expect(400);
    const res = await call(author, 'post', `/ideas/${created.id}/schedule`, {
      ...when,
      startsAt: '2030-05-01T18:00:00Z',
    }).expect(201);
    const { slug } = res.body as { slug: string };
    await call(author, 'post', `/ideas/${created.id}/schedule`, {
      ...when,
      startsAt: '2030-05-01T18:00:00Z',
    }).expect(409);

    const event = (await ctx.agent().get(`${API}/events/${slug}`).expect(200))
      .body as PublicEventDto;
    expect(event).toMatchObject({
      cityName: 'Львів',
      category: 'cinema',
      entry: 'free',
      goingCount: 0,
    });
    const after = (await ctx.agent().get(`${API}/ideas/${created.id}`).expect(200)).body as IdeaDto;
    expect(after).toMatchObject({ status: 'scheduled', eventSlug: slug });
    expect((await notices(fan)).some((item) => item.link === `/events/${slug}`)).toBe(true);
    const filtered = await ctx
      .agent()
      .get(`${API}/events`)
      .query({ city: LVIV, category: 'cinema' })
      .expect(200);
    expect((filtered.body as ListResponse<PublicEventDto>).items).not.toHaveLength(0);

    await call(fan, 'post', `/events/${event.id}/registrations`).expect(201);
    const admin = (await call(editor, 'get', `/admin/events/${event.id}`).expect(200))
      .body as AdminEventDetailDto;
    await call(editor, 'patch', `/admin/events/${event.id}`, {
      version: admin.version,
      venueName: 'Інший двір',
    }).expect(200);
    await call(editor, 'post', `/admin/events/${event.id}/transition`, {
      action: 'cancel',
      version: admin.version + 1,
    }).expect(200);
    const texts = (await notices(fan)).map((item) => item.text).join('\n');
    expect(texts).toContain('змінилися дата або місце');
    expect(texts).toContain('скасовано');

    const first = (await notices(fan))[0];
    await call(author, 'post', `/users/me/notifications/${first?.id ?? ''}/read`).expect(204);
    expect((await notices(fan))[0]?.read).toBe(false);
    await call(fan, 'post', `/users/me/notifications/${first?.id ?? ''}/read`).expect(204);
    expect((await notices(fan))[0]?.read).toBe(true);
  });

  it('manages cities and refuses to delete one in use', async () => {
    const made = (await call(editor, 'post', '/admin/cities', { name: 'Тернопіль' }).expect(201))
      .body as CityDto;
    await call(editor, 'post', '/admin/cities', { name: 'Тернопіль' }).expect(409);
    await call(editor, 'patch', `/admin/cities/${made.id}`, { name: 'Луцьк' }).expect(200);
    const resident = await member();
    await call(resident, 'patch', '/users/me', { cityId: made.id }).expect(200);
    await call(resident, 'patch', '/users/me', { cityId: resident.id }).expect(400);
    await call(editor, 'delete', `/admin/cities/${LVIV}`).expect(409);
    const names = (await call(editor, 'get', '/admin/cities').expect(200)).body as CityDto[];
    expect(names.map((city) => city.name)).toContain('Луцьк');

    // Розсилка мешканцям міста — лише з підтвердженням.
    await forgetStepUp();
    const message = { audience: { type: 'city', cityId: made.id }, text: 'Привіт, Луцьк' };
    await call(editor, 'post', '/admin/notifications', message).expect(403);
    await stepUp(owner);
    const sent = await call(owner, 'post', '/admin/notifications', message).expect(200);
    expect(sent.body).toEqual({ recipients: 1 });
    await call(owner, 'post', '/admin/notifications', {
      audience: { type: 'user', email: resident.address },
      text: 'Особисто тобі',
    }).expect(200);
    await call(owner, 'post', '/admin/notifications', {
      audience: { type: 'user', email: 'nobody@example.com' },
      text: 'Нікому',
    }).expect(404);
    const all = await call(owner, 'post', '/admin/notifications', {
      audience: { type: 'all' },
      text: 'Усім',
    }).expect(200);
    expect((all.body as { recipients: number }).recipients).toBeGreaterThan(2);
    expect((await notices(resident)).length).toBe(3);

    await call(editor, 'delete', `/admin/cities/${made.id}`).expect(204);
    await call(editor, 'delete', `/admin/cities/${made.id}`).expect(404);
  });

  it('accepts a cover photo only from its uploader', async () => {
    const author = await member();
    const stranger = await member();
    const upload = (session: AuthSession, data: Buffer) =>
      session.agent
        .post(`${API}/ideas/cover`)
        .set('X-CSRF-Token', session.csrf)
        .attach('file', data, 'a.png');

    await upload(author, Buffer.from('not an image')).expect(415);
    const asset = (await upload(author, await png()).expect(201)).body as { id: string };
    await call(stranger, 'post', '/ideas', { ...draft, coverAssetId: asset.id }).expect(409);
    const posted = await call(author, 'post', '/ideas', { ...draft, coverAssetId: asset.id });
    expect(posted.status).toBe(201);
    await call(author, 'post', '/ideas/cover').expect(400);

    // Локальна роздача фото зі сховища в пам'яті.
    let url: string | undefined;
    await vi.waitFor(async () => {
      const list = (await call(author, 'get', '/users/me/ideas').expect(200))
        .body as OwnIdeaSummary[];
      url = list.find((item) => item.cover !== null)?.cover?.thumb;
      expect(url).toBeDefined();
    });
    const image = await ctx
      .agent()
      .get(url ?? '')
      .expect(200);
    expect(image.headers['content-type']).toBe('image/webp');
    expect(image.headers['content-security-policy']).toContain('sandbox');

    // Фото ідеї переходить у подію, створену з неї.
    const made = await call(author, 'post', `/ideas/${(posted.body as IdeaDto).id}/schedule`, {
      place: 'Двір',
      entry: 'free',
      startsAt: '2030-05-01T18:00:00Z',
    }).expect(201);
    const event = await ctx.agent().get(`${API}/events/${(made.body as { slug: string }).slug}`);
    expect((event.body as PublicEventDto).cover).not.toBeNull();
  });

  it('shows nicknames, counters and the idea behind an event', async () => {
    const author = await member();
    const fan = await member();
    const created = await idea(author, { title: 'Вечір платівок', resources: ['space'] });
    expect(created.authorHandle).toMatch(/^[a-z0-9._]{3,30}$/);
    await call(fan, 'put', `/ideas/${created.id}/interest`).expect(200);
    await call(fan, 'post', `/ideas/${created.id}/offers`, {
      types: ['space'],
      contactType: 'telegram',
      contact: '@fan_contact',
    }).expect(204);

    const mine = (await call(author, 'get', '/users/me/ideas').expect(200))
      .body as OwnIdeaSummary[];
    expect(mine[0]).toMatchObject({ offerCount: 1, newOfferCount: 1 });
    const own = (await call(author, 'get', `/users/me/ideas/${created.id}`).expect(200))
      .body as OwnIdeaDto;
    expect(own.weekInterest).toBe(1);

    const before = (await ctx.agent().get(`${API}/community/counts?city=${LVIV}`).expect(200))
      .body as CommunityCounts;
    const { slug } = (
      await call(author, 'post', `/ideas/${created.id}/schedule`, {
        startsAt: '2031-05-01T18:00:00+03:00',
        place: 'Двір',
        entry: 'free',
      }).expect(201)
    ).body as { slug: string };
    const after = (await ctx.agent().get(`${API}/community/counts?city=${LVIV}`).expect(200))
      .body as CommunityCounts;
    expect(after).toEqual({ ideas: before.ideas - 1, events: before.events + 1 });

    const origin = (await ctx.agent().get(`${API}/community/events/${slug}`).expect(200))
      .body as EventOrigin;
    expect(origin.idea).toEqual({ id: created.id, interestCount: 1 });
    const unknown = await ctx.agent().get(`${API}/community/events/no-such-event`).expect(200);
    expect(unknown.body).toEqual({ idea: null });

    const bands = (await call(fan, 'get', '/users/me/interest-events').expect(200))
      .body as PublicEventSummary[];
    expect(bands.map((event) => event.slug)).toEqual([slug]);
    const state = (await call(fan, 'get', '/users/me/community').expect(200))
      .body as CommunityState;
    expect(state.interestedEventIds).toEqual(bands.map((event) => event.id));
    expect((await call(author, 'get', '/users/me/interest-events').expect(200)).body).toEqual([]);
  });

  it('lets the author move and cancel their event, telling those who go', async () => {
    const author = await member();
    const fan = await member();
    const stranger = await member();
    const created = await idea(author);
    const body = { startsAt: '2032-05-01T18:00:00+03:00', place: 'Двір', entry: 'free' };
    await call(author, 'put', `/ideas/${created.id}/schedule`, body).expect(409);
    const { slug } = (await call(author, 'post', `/ideas/${created.id}/schedule`, body).expect(201))
      .body as { slug: string };
    const event = (await ctx.agent().get(`${API}/events/${slug}`).expect(200))
      .body as PublicEventDto;
    await call(fan, 'post', `/events/${event.id}/registrations`).expect(201);

    await call(stranger, 'put', `/ideas/${created.id}/schedule`, body).expect(404);
    await call(stranger, 'delete', `/ideas/${created.id}/schedule`).expect(404);
    await call(author, 'put', `/ideas/${created.id}/schedule`, {
      ...body,
      startsAt: '2020-05-01T18:00:00Z',
    }).expect(400);
    await call(author, 'put', `/ideas/${created.id}/schedule`, {
      ...body,
      startsAt: '2032-06-02T19:00:00+03:00',
    }).expect(200);
    const moved = (await ctx.agent().get(`${API}/events/${slug}`).expect(200))
      .body as PublicEventDto;
    expect(moved.startsAt).toBe('2032-06-02T16:00:00.000Z');

    await call(author, 'delete', `/ideas/${created.id}/schedule`).expect(204);
    await call(author, 'delete', `/ideas/${created.id}/schedule`).expect(409);
    const texts = (await notices(fan)).map((item) => item.text).join('\n');
    expect(texts).toContain('2 червня');
    expect(texts).toContain('Львів');
    expect(texts).toContain('скасовано');
  });

  it('lets the team remove a comment and writes it to the audit log', async () => {
    const author = await member();
    const created = await idea(author);
    const made = await call(author, 'post', `/ideas/${created.id}/schedule`, {
      place: 'Двір',
      entry: 'free',
      startsAt: '2030-05-01T18:00:00Z',
    }).expect(201);
    const { slug } = made.body as { slug: string };
    const event = (await ctx.agent().get(`${API}/events/${slug}`)).body as { id: string };
    const comment = await call(author, 'post', `/events/${event.id}/comments`, { body: 'Спам' });
    const { id } = comment.body as { id: string };

    const listed = await call(editor, 'get', `/admin/events/${event.id}/comments`).expect(200);
    expect((listed.body as ListResponse<{ id: string }>).items.map((item) => item.id)).toEqual([
      id,
    ]);
    await call(editor, 'delete', `/admin/events/${event.id}/comments/${id}`).expect(204);
    await call(editor, 'delete', `/admin/events/${event.id}/comments/${id}`).expect(404);
    expect(await ctx.db.prisma.auditLog.count({ where: { action: 'event.comment_removed' } })).toBe(
      1,
    );
  });

  it('lets the author pick a new date after cancelling, but not after the team did', async () => {
    const author = await member();
    const created = await idea(author, { fundUrl: 'https://example.com/jar', fundNeed: 500 });
    expect(created).toMatchObject({ fundNeed: 500, fundGot: null });
    const funded = await call(author, 'patch', `/ideas/${created.id}`, { fundGot: 120 }).expect(
      200,
    );
    expect(funded.body).toMatchObject({ fundGot: 120, fundNeed: 500 });

    const body = { startsAt: '2033-05-01T18:00:00+03:00', place: 'Двір', entry: 'free' };
    const first = (await call(author, 'post', `/ideas/${created.id}/schedule`, body).expect(201))
      .body as { slug: string };
    const list = (await call(author, 'get', '/users/me/ideas').expect(200))
      .body as OwnIdeaSummary[];
    expect(list.find((item) => item.id === created.id)?.eventStartsAt).toBe(
      '2033-05-01T15:00:00.000Z',
    );

    await call(author, 'delete', `/ideas/${created.id}/schedule`).expect(204);
    const own = async () =>
      (await call(author, 'get', `/users/me/ideas/${created.id}`).expect(200)).body as OwnIdeaDto;
    expect((await own()).canReschedule).toBe(true);
    const second = (await call(author, 'post', `/ideas/${created.id}/schedule`, body).expect(201))
      .body as { slug: string };
    expect(second.slug).not.toBe(first.slug);
    expect(await own()).toMatchObject({ canReschedule: false, eventSlug: second.slug });

    const event = (await ctx.agent().get(`${API}/events/${second.slug}`).expect(200))
      .body as PublicEventDto;
    const admin = (await call(editor, 'get', `/admin/events/${event.id}`).expect(200))
      .body as AdminEventDetailDto;
    await call(editor, 'post', `/admin/events/${event.id}/transition`, {
      action: 'cancel',
      version: admin.version,
    }).expect(200);
    expect((await own()).canReschedule).toBe(false);
    await call(author, 'post', `/ideas/${created.id}/schedule`, body).expect(409);
  });

  it('serves only generated variants from the in-memory storage', async () => {
    const guest = ctx.agent();
    const missing = '00000000-0000-4000-8000-000000000000';
    await guest.get(`/media/${missing}/thumb-000000000000.webp`).expect(404);
    await guest.get(`/media/${missing}/original`).expect(404);
  });

  it('tells the author about weekly growth once', async () => {
    const author = await member();
    const fan = await member();
    const created = await idea(author, { title: 'Тижневий приріст' });
    await call(fan, 'put', `/ideas/${created.id}/interest`).expect(200);
    const digest = ctx.app.get(InterestDigestService);
    const mine = async () =>
      (await notices(author)).filter((item) => item.text.includes('Тижневий приріст'));

    await digest.run();
    expect(await mine()).toHaveLength(0);

    const weekAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    await ctx.db.prisma.idea.update({ where: { id: created.id }, data: { createdAt: weekAgo } });
    await digest.run();
    await digest.run();
    const sent = await mine();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.text).toContain('+1 людина зацікавилась');
    expect(sent[0]?.text).toContain('Уже 1 із 10');
    expect([growthText(3), growthText(12)]).toEqual([
      '+3 людини зацікавились',
      '+12 людей зацікавились',
    ]);
  });

  it('lets a person change the nickname but not take a taken or reserved one', async () => {
    const first = await member();
    const second = await member();
    const changed = await call(first, 'patch', '/users/me', { handle: 'Marta.K' }).expect(200);
    expect((changed.body as UserDto).handle).toBe('marta.k');
    await call(first, 'patch', '/users/me', { handle: 'marta.k' }).expect(200);
    const taken = await call(second, 'patch', '/users/me', { handle: 'marta.k' }).expect(409);
    expect(taken.body).toMatchObject({ code: 'PROFILE_HANDLE_TAKEN' });
    for (const handle of ['admin', 'ab', 'є-тут', '.dot']) {
      await call(second, 'patch', '/users/me', { handle }).expect(400);
    }
  });

  it('keeps the city chosen at registration and rejects an unknown one', async () => {
    const register = async (cityId: string, status: number) => {
      const agent = ctx.agent();
      const csrf = ((await agent.get(`${API}/auth/csrf`)).body as { csrfToken: string }).csrfToken;
      return agent
        .post(`${API}/auth/register`)
        .set('X-CSRF-Token', csrf)
        .send({ email: email(), password: PASSWORD, displayName: 'Ліна', cityId })
        .expect(status);
    };
    const ok = await register(LVIV, 201);
    expect((ok.body as { user: UserDto }).user).toMatchObject({ cityId: LVIV });
    await register('00000000-0000-4000-8000-000000000999', 400);
  });
});
