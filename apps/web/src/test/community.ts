import type {
  CityDto,
  CommunityState,
  IdeaDto,
  NotificationDto,
  OwnIdeaDto,
} from '@yet-to-be/shared';
import { http, HttpResponse } from 'msw';
import { API } from './render-app';
import { server } from './server';

export const CITIES: CityDto[] = [
  { id: '00000000-0000-4000-8000-000000000101', name: 'Київ' },
  { id: '00000000-0000-4000-8000-000000000102', name: 'Львів' },
];
const [KYIV] = CITIES as [CityDto, CityDto];

export function makeIdea(fields: Partial<IdeaDto> = {}): IdeaDto {
  return {
    id: 'i1',
    number: 42,
    title: 'Квартирник на даху',
    category: 'music',
    city: KYIV,
    authorName: 'Марта Ковальчук',
    authorHandle: 'marta.k',
    description: 'Теплий акустичний вечір на даху.',
    resources: ['equipment', 'volunteer'],
    covered: [],
    needs: null,
    goal: 100,
    fundUrl: 'https://example.com/jar',
    fundGot: null,
    fundNeed: null,
    coverPalette: 0,
    cover: null,
    status: 'interest',
    interestCount: 86,
    eventSlug: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...fields,
  };
}

export function makeOwnIdea(fields: Partial<OwnIdeaDto> = {}): OwnIdeaDto {
  return {
    ...makeIdea({ id: 'm1', number: 77, title: 'Open-mic у крамниці', resources: ['equipment'] }),
    hiddenReason: null,
    weekInterest: 12,
    canReschedule: false,
    offers: [
      {
        id: 'o1',
        helperName: 'Андрій Бондар',
        types: ['equipment'],
        message: 'Маю мікрофон.',
        contactType: 'telegram',
        contact: '@andriy_sound',
        isNew: true,
        createdAt: '2026-12-02T10:00:00.000Z',
      },
    ],
    ...fields,
  };
}

export const NOTICE: NotificationDto = {
  id: 'n1',
  kind: 'help',
  text: 'Андрій Бондар пропонує допомогу.',
  link: '/my-idea/m1',
  read: false,
  createdAt: '2026-12-02T10:00:00.000Z',
};

/** Імітація API спільноти зі станом у пам'яті; `sent` — тіла запитів, що змінюють дані. */
export function mockCommunity(
  options: { ideas?: IdeaDto[]; own?: OwnIdeaDto; notices?: NotificationDto[] } = {},
) {
  const ideas = options.ideas ?? [makeIdea()];
  let own = options.own ?? makeOwnIdea();
  const state: CommunityState = {
    interestedIdeaIds: [],
    ownIdeaIds: [own.id],
    goingEventIds: [],
    interestedEventIds: [],
    unreadNotifications: 1,
  };
  const sent: { path: string; body: unknown }[] = [];
  const queries: URLSearchParams[] = [];

  const record = async (request: Request) => {
    const body: unknown = request.headers.get('content-type')?.includes('json')
      ? await request.json()
      : null;
    sent.push({ path: `${request.method} ${new URL(request.url).pathname}`, body });
    return body;
  };
  const empty = () => new HttpResponse(null, { status: 204 });
  const url = (path: string) => `*${API}${path}`;

  server.use(
    http.get(url('/cities'), () => HttpResponse.json(CITIES)),
    http.get(url('/ideas'), ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json({ items: ideas, nextCursor: null });
    }),
    http.get(url('/ideas/:id'), ({ params }) => {
      const found = ideas.find((idea) => idea.id === params.id);
      return found
        ? HttpResponse.json(found)
        : HttpResponse.json({ code: 'NOT_FOUND', message: 'x' }, { status: 404 });
    }),
    http.post(url('/ideas'), async ({ request }) => {
      const body = (await record(request)) as Partial<IdeaDto>;
      const created = makeIdea({ id: 'new', title: body.title ?? '' });
      ideas.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.post(url('/ideas/cover'), async ({ request }) => {
      await record(request);
      return HttpResponse.json(
        { id: '00000000-0000-4000-8000-00000000a001', status: 'processing' },
        { status: 201 },
      );
    }),
    http.patch(url('/ideas/:id'), async ({ request }) => {
      await record(request);
      return HttpResponse.json(own);
    }),
    http.delete(url('/ideas/:id'), async ({ request }) => {
      await record(request);
      return empty();
    }),
    http.put(url('/ideas/:id/interest'), ({ params }) => {
      state.interestedIdeaIds = [String(params.id)];
      const idea = ideas.find((item) => item.id === params.id) ?? makeIdea();
      idea.interestCount += 1;
      return HttpResponse.json(idea);
    }),
    http.post(url('/ideas/:id/offers'), async ({ request }) => {
      await record(request);
      return empty();
    }),
    http.post(url('/ideas/:id/reports'), async ({ request }) => {
      await record(request);
      return empty();
    }),
    http.post(url('/ideas/:id/schedule'), async ({ request }) => {
      await record(request);
      return HttpResponse.json({ slug: 'open-mic' }, { status: 201 });
    }),
    http.get(url('/users/me/community'), () => HttpResponse.json(state)),
    http.get(url('/users/me/interests'), () =>
      HttpResponse.json(ideas.filter((idea) => state.interestedIdeaIds.includes(idea.id))),
    ),
    http.get(url('/users/me/ideas'), () =>
      HttpResponse.json([
        { ...own, offerCount: own.offers.length, newOfferCount: 1, eventStartsAt: null },
      ]),
    ),
    http.get(url('/users/me/interest-events'), () => HttpResponse.json([])),
    http.get(url('/community/counts'), () => HttpResponse.json({ ideas: ideas.length, events: 1 })),
    http.get(url('/community/events/:slug'), () => HttpResponse.json({ idea: null })),
    http.get(url('/users/me/ideas/:id'), ({ params }) =>
      params.id === own.id
        ? HttpResponse.json(own)
        : HttpResponse.json({ code: 'NOT_FOUND', message: 'x' }, { status: 404 }),
    ),
    http.get(url('/users/me/offers'), () =>
      HttpResponse.json([
        {
          id: 'x1',
          ideaId: 'i1',
          ideaTitle: 'Квартирник на даху',
          types: ['volunteer'],
          seen: false,
          createdAt: '2026-12-02T10:00:00.000Z',
        },
      ]),
    ),
    http.post(url('/users/me/ideas/:id/covered'), async ({ request }) => {
      await record(request);
      own = { ...own, covered: ['equipment'] };
      return empty();
    }),
    http.get(url('/users/me/notifications'), () =>
      HttpResponse.json({ items: options.notices ?? [NOTICE], nextCursor: null }),
    ),
    http.post(url('/users/me/notifications/:id/read'), async ({ request }) => {
      await record(request);
      return empty();
    }),
    http.get(url('/users/me/registrations'), () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
  return { sent, queries };
}
