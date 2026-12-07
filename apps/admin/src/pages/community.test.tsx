import { screen, within } from '@testing-library/react';
import type { AdminIdeaDetailDto, AdminOfferDto, CityDto } from '@yet-to-be/shared';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { access, API, apiError, mockAdmin, OWNER, renderAdmin } from '../test/render-admin';
import { server } from '../test/server';

const KYIV: CityDto = { id: '00000000-0000-4000-8000-000000000101', name: 'Київ' };
const IDEA: AdminIdeaDetailDto = {
  id: '11111111-1111-4111-8111-111111111111',
  number: 7,
  title: 'Квартирник',
  category: 'music',
  city: KYIV,
  authorName: 'Марта',
  authorHandle: 'marta.k',
  description: 'Теплий акустичний вечір.',
  resources: ['equipment'],
  covered: [],
  needs: 'Колонки',
  goal: null,
  fundUrl: 'https://example.com/jar',
  fundGot: null,
  fundNeed: null,
  coverPalette: 0,
  cover: null,
  status: 'interest',
  interestCount: 3,
  eventSlug: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  authorId: 'u2',
  hiddenReason: null,
  openReports: 1,
  reports: [{ id: 'r1', reason: 'Це реклама', createdAt: '2026-12-02T10:00:00.000Z' }],
};
const OFFER: AdminOfferDto = {
  id: 'o1',
  ideaId: IDEA.id,
  ideaTitle: IDEA.title,
  helperName: 'Андрій',
  types: ['equipment'],
  message: 'Маю мікрофон',
  contactType: 'telegram',
  createdAt: '2026-12-02T10:00:00.000Z',
};
const empty = () => new HttpResponse(null, { status: 204 });
const page = (items: unknown[]) => HttpResponse.json({ items, nextCursor: null });

function ideaHandlers() {
  const calls: { path: string; body: unknown }[] = [];
  let idea = IDEA;
  const record = async (request: Request) => {
    const body: unknown = request.headers.get('content-type')?.includes('json')
      ? await request.json()
      : null;
    calls.push({ path: `${request.method} ${new URL(request.url).pathname}`, body });
  };
  server.use(
    http.get(`*${API}/cities`, () => HttpResponse.json([KYIV])),
    http.get(`*${API}/admin/ideas`, () => page([idea])),
    http.get(`*${API}/admin/ideas/:id`, () => HttpResponse.json(idea)),
    http.patch(`*${API}/admin/ideas/:id`, async ({ request }) => {
      await record(request);
      return empty();
    }),
    http.post(`*${API}/admin/ideas/:id/:action`, async ({ request, params }) => {
      await record(request);
      if (params.action === 'hide') idea = { ...idea, hiddenReason: 'Реклама' };
      if (params.action === 'unhide') idea = { ...idea, hiddenReason: null };
      if (params.action === 'dismiss-reports') idea = { ...idea, reports: [], openReports: 0 };
      return empty();
    }),
    http.delete(`*${API}/admin/ideas/:id`, async ({ request }) => {
      await record(request);
      return empty();
    }),
  );
  return calls;
}

describe('модерація ідей', () => {
  it('список веде в ідею; приховати, повернути, відхилити скарги, змінити, видалити', async () => {
    mockAdmin(OWNER);
    const calls = ideaHandlers();
    const { user, router } = renderAdmin('/ideas');
    expect(await screen.findByText('Скарг: 1')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Квартирник' }));

    await user.click(await screen.findByRole('button', { name: 'Приховати' }));
    let dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Приховати' }));
    expect(dialog.getByRole('alert')).toBeInTheDocument();
    await user.type(dialog.getByLabelText(/Причина/), 'Реклама');
    await user.click(dialog.getByRole('button', { name: 'Приховати' }));
    expect(await screen.findByText('Приховано з причиною: Реклама')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Повернути' }));
    await screen.findByRole('button', { name: 'Приховати' });

    await user.click(screen.getByRole('button', { name: 'Відхилити скарги' }));
    await vi.waitFor(() => {
      expect(screen.queryByText('Це реклама')).toBeNull();
    });

    const title = screen.getByLabelText('Назва');
    await user.clear(title);
    await user.type(title, 'Аб');
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.type(title, 'в');
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    await vi.waitFor(() => {
      expect(calls.at(-1)?.body).toMatchObject({ title: 'Абв' });
    });

    await user.click(screen.getByRole('button', { name: 'Видалити' }));
    dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox'), 'Квартирник');
    await user.click(dialog.getByRole('button', { name: 'Видалити' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/ideas');
    });
    expect(calls.some((call) => call.path.startsWith('DELETE'))).toBe(true);
  });

  it('без права модерувати кнопок немає', async () => {
    mockAdmin(access('ideas:read'));
    ideaHandlers();
    renderAdmin(`/ideas/${IDEA.id}`);
    expect(await screen.findByText('Це реклама')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Приховати' })).toBeNull();
  });
});

describe('пропозиції допомоги', () => {
  it('контакт відкривається на вимогу, пропозицію можна видалити', async () => {
    mockAdmin(OWNER);
    let removed = false;
    server.use(
      http.get(`*${API}/admin/offers`, () => page(removed ? [] : [OFFER])),
      http.get(`*${API}/admin/offers/o1/contact`, () =>
        HttpResponse.json({ contactType: 'telegram', contact: '@andriy' }),
      ),
      http.delete(`*${API}/admin/offers/o1`, () => {
        removed = true;
        return empty();
      }),
    );
    const { user } = renderAdmin('/offers');
    await user.click(await screen.findByRole('button', { name: 'Показати контакт' }));
    expect(await screen.findByText('telegram: @andriy')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Видалити' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Видалити' }));
    expect(await screen.findByText('Нічого не знайдено')).toBeInTheDocument();
  });

  it('без окремого права контакт недоступний', async () => {
    mockAdmin(access('offers:read'));
    server.use(http.get(`*${API}/admin/offers`, () => page([OFFER])));
    renderAdmin('/offers');
    expect(await screen.findByText('Андрій')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Показати контакт' })).toBeNull();
  });
});

describe('міста', () => {
  it('додає, перейменовує та пояснює, чому не вдалося видалити', async () => {
    mockAdmin(OWNER);
    let cities = [KYIV];
    server.use(
      http.get(`*${API}/admin/cities`, () => HttpResponse.json(cities)),
      http.post(`*${API}/admin/cities`, async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        const city = { id: '2', name };
        cities = [...cities, city];
        return HttpResponse.json(city, { status: 201 });
      }),
      http.patch(`*${API}/admin/cities/2`, async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        cities = [KYIV, { id: '2', name }];
        return HttpResponse.json({ id: '2', name });
      }),
      http.delete(`*${API}/admin/cities/:id`, () => apiError(409, 'CONFLICT')),
    );
    const { user } = renderAdmin('/cities');
    await screen.findByText('Київ');
    await user.click(screen.getByRole('button', { name: 'Додати' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Нове місто'), 'Суми');
    await user.click(screen.getByRole('button', { name: 'Додати' }));
    await user.click(await screen.findByRole('button', { name: 'Перейменувати Суми' }));
    await user.type(screen.getByLabelText('Назва міста'), ' Нові');
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    await user.click(await screen.findByRole('button', { name: 'Видалити Суми Нові' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Видалити' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('уже існує');
  });
});

describe('сповіщення', () => {
  it('перевіряє поля, питає підтвердження та показує кількість отримувачів', async () => {
    mockAdmin(OWNER);
    let sent: unknown;
    server.use(
      http.get(`*${API}/cities`, () => HttpResponse.json([KYIV])),
      http.post(`*${API}/admin/notifications`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ recipients: 5 });
      }),
    );
    const { user } = renderAdmin('/notifications');
    await user.click(await screen.findByRole('button', { name: 'Надіслати' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Текст');
    await user.type(screen.getByLabelText('Текст'), 'Привіт усім');
    await user.type(screen.getByLabelText(/Посилання/), 'https://evil.example');
    await user.click(screen.getByRole('button', { name: 'Надіслати' }));
    expect(screen.getByRole('alert')).toHaveTextContent('шляхом сайту');
    await user.clear(screen.getByLabelText(/Посилання/));
    await user.selectOptions(screen.getByLabelText('Кому'), 'user');
    await user.click(screen.getByRole('button', { name: 'Надіслати' }));
    expect(screen.getByRole('alert')).toHaveTextContent('кому');
    await user.selectOptions(screen.getByLabelText('Кому'), 'city');
    await screen.findByRole('option', { name: 'Київ' });
    await user.click(screen.getByRole('button', { name: 'Надіслати' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Надіслати' }));
    expect(await screen.findByText('Надіслано. Отримувачів: 5')).toBeInTheDocument();
    expect(sent).toEqual({
      audience: { type: 'city', cityId: KYIV.id },
      text: 'Привіт усім',
      link: null,
    });
  });
});
