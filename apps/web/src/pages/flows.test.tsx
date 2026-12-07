import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { PublicEventDto } from '@yet-to-be/shared';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { rememberIntent } from '../features/auth/intent';
import { CITIES, makeIdea, makeOwnIdea, mockCommunity } from '../test/community';
import { API, mockSession, renderApp, USER } from '../test/render-app';
import { server } from '../test/server';

const EVENT: PublicEventDto = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'open-mic',
  status: 'published',
  title: 'Open-mic у крамниці',
  summary: 'Відкритий мікрофон',
  startsAt: '2099-05-01T15:00:00.000Z',
  endsAt: '2099-05-01T18:00:00.000Z',
  timezone: 'Europe/Kyiv',
  venueName: 'Крамниця',
  online: false,
  tags: [],
  cover: null,
  category: 'music',
  cityName: 'Київ',
  entry: 'ticket',
  price: 150,
  goingCount: 3,
  description: 'Опис',
  address: null,
  onlineUrl: null,
  capacity: null,
  spotsLeft: null,
  registrationOpen: true,
  blocks: [],
};

describe('своя подія', () => {
  it('переноситься з заповненою формою і скасовується з підтвердженням', async () => {
    mockSession(USER);
    const own = makeOwnIdea({ status: 'scheduled', eventSlug: 'open-mic', offers: [] });
    mockCommunity({ own });
    const calls: string[] = [];
    let status: PublicEventDto['status'] = 'published';
    server.use(
      http.get(`*${API}/events/open-mic`, () => HttpResponse.json({ ...EVENT, status })),
      http.put(`*${API}/ideas/m1/schedule`, () => {
        calls.push('move');
        return HttpResponse.json({ slug: 'open-mic' });
      }),
      http.delete(`*${API}/ideas/m1/schedule`, () => {
        calls.push('cancel');
        status = 'cancelled';
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp('/my-idea/m1');

    await user.click(await screen.findByRole('button', { name: 'Перенести подію' }));
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByLabelText('Місце')).toHaveValue('Крамниця');
    expect(sheet.getByLabelText('Сума, грн')).toHaveValue(150);
    await user.click(sheet.getByRole('button', { name: 'Зберегти зміни' }));
    expect(await screen.findByText('Подію оновлено')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Скасувати подію' }));
    await user.click(screen.getByRole('button', { name: 'Так, скасувати' }));
    expect(await screen.findByText('Подію скасовано.')).toBeInTheDocument();
    expect(screen.queryByText(/Подію призначено/)).toBeNull();
    expect(calls).toEqual(['move', 'cancel']);
  });
});

describe('гість', () => {
  it('бачить шторку на «Створити» й порожнє «Моє» без входу', async () => {
    mockSession(null);
    mockCommunity();
    const { user, router } = renderApp('/ideas');

    await user.click(await screen.findByRole('link', { name: 'Створити' }));
    const dialog = screen.getByRole('dialog', { name: 'Потрібен акаунт' });
    expect(router.state.location.pathname).toBe('/ideas');
    // Свайп униз закриває шторку.
    const panel = within(dialog).getByText(/Щоб підтримувати ідеї/);
    fireEvent.touchStart(panel, { touches: [{ clientY: 100 }] });
    fireEvent.touchEnd(panel, { changedTouches: [{ clientY: 220 }] });
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('link', { name: 'Створити ідею' }));
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('link', { name: 'Моє' }));
    expect(await screen.findByText('Поки нічого не цікавить')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/my');
  });

  it('отримує повідомлення про перегляд без входу', async () => {
    mockSession(null);
    mockCommunity();
    const { user } = renderApp('/login');
    await user.click(await screen.findByRole('link', { name: 'Дивитись без входу' }));
    expect(await screen.findByText('Дивишся без входу')).toBeInTheDocument();
  });
});

describe('чернетка, профіль і збір', () => {
  it('чернетка переживає перехід на інший екран', async () => {
    mockSession(USER);
    mockCommunity();
    const { user, router } = renderApp('/create');

    await user.type(await screen.findByLabelText(/Назва майбутньої події/), 'Моя чернетка');
    await user.click(screen.getByRole('link', { name: 'Моє' }));
    await screen.findByRole('heading', { level: 1, name: 'Моє' });
    await router.navigate('/create');
    expect(await screen.findByLabelText(/Назва майбутньої події/)).toHaveValue('Моя чернетка');
  });

  it('профіль ділиться застосунком і повторює онбординг', async () => {
    mockSession(USER);
    mockCommunity();
    const { user, router } = renderApp('/profile');

    await user.click(await screen.findByRole('button', { name: /Поділитися застосунком/ }));
    expect(await screen.findByText('Посилання скопійовано')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Онбординг знову/ }));
    await user.click(await screen.findByRole('button', { name: 'Пропустити' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/profile');
    });
  });

  it('показує суми збору, підказку на 100% і «Написати»', async () => {
    mockSession(USER);
    mockCommunity({
      ideas: [makeIdea({ fundGot: 4200, fundNeed: 15000 })],
      own: makeOwnIdea({ interestCount: 100 }),
    });
    const { router } = renderApp('/ideas/i1');
    expect(await screen.findByText(/зібрано 4\s200 \/ 15\s000 ₴/)).toBeInTheDocument();

    await router.navigate('/my-idea/m1');
    expect(await screen.findByText('Час перетворити на подію')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Написати' })).toHaveAttribute(
      'href',
      'https://t.me/andriy_sound',
    );
  });

  it('після самостійного скасування пропонує нову дату', async () => {
    mockSession(USER);
    mockCommunity({
      own: makeOwnIdea({ status: 'scheduled', eventSlug: 'open-mic', canReschedule: true }),
    });
    server.use(
      http.get(`*${API}/events/open-mic`, () =>
        HttpResponse.json({ ...EVENT, status: 'cancelled' }),
      ),
    );
    const { user } = renderApp('/my-idea/m1');
    await user.click(await screen.findByRole('button', { name: 'Призначити нову дату' }));
    expect(screen.getByRole('dialog', { name: 'Запланувати подію' })).toBeInTheDocument();
  });
});

describe('стрічка', () => {
  it('лічильник росте одразу, а помилка повертає його назад', async () => {
    mockSession(USER);
    mockCommunity();
    let fail: () => void = () => undefined;
    server.use(
      http.put(`*${API}/ideas/i1/interest`, async () => {
        await new Promise<void>((resolve) => {
          fail = resolve;
        });
        return HttpResponse.json({ code: 'INTERNAL', message: 'x' }, { status: 500 });
      }),
    );
    const { user } = renderApp('/ideas');

    await user.click(await screen.findByRole('button', { name: /Хочу відвідати/ }));
    expect(await screen.findByText('87')).toBeInTheDocument();
    fail();
    await vi.waitFor(() => {
      expect(screen.getByText('86')).toBeInTheDocument();
    });
  });

  it('показує статус на власному флаєрі й повідомляє про вибір міста', async () => {
    mockSession(USER);
    mockCommunity({ ideas: [makeIdea({ id: 'm1' })] });
    const saveCity = vi.fn();
    server.use(
      http.patch(`*${API}/users/me`, async ({ request }) => {
        const { cityId } = (await request.json()) as { cityId: string };
        saveCity(cityId);
        return HttpResponse.json({ ...USER, cityId });
      }),
    );
    const { user } = renderApp('/ideas');

    expect(await screen.findByText('Збір зацікавлених')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Усі міста/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Львів' }));
    expect(await screen.findByText('Місто: Львів')).toBeInTheDocument();
    await waitFor(() => {
      expect(saveCity).toHaveBeenCalledWith(CITIES.find((city) => city.name === 'Львів')?.id);
    });
  });

  it('«Огляд» повертає на останню відкриту вкладку', async () => {
    mockSession(USER);
    mockCommunity();
    server.use(
      http.get(`*${API}/events`, () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    const { user, router } = renderApp('/events');

    await user.click(await screen.findByRole('link', { name: 'Моє' }));
    await user.click(screen.getByRole('link', { name: 'Огляд' }));
    expect(router.state.location.pathname).toBe('/events');
  });
});

describe('дія гостя після входу', () => {
  it('«Хочу відвідати» і «Допомогти» виконуються самі', async () => {
    mockSession(USER);
    mockCommunity({ ideas: [makeIdea()] });
    const calls: string[] = [];
    server.use(
      http.put(`*${API}/ideas/:id/interest`, () => {
        calls.push('want');
        return HttpResponse.json(makeIdea({ interestCount: 1 }));
      }),
    );
    rememberIntent({ kind: 'want', id: makeIdea().id });
    renderApp(`/ideas/${makeIdea().id}`);
    expect(await screen.findByText(/Флаєр у «Моє»/)).toBeInTheDocument();
    expect(calls).toEqual(['want']);
  });

  it('відкриває форму допомоги', async () => {
    mockSession(USER);
    mockCommunity({ ideas: [makeIdea()] });
    rememberIntent({ kind: 'help', id: makeIdea().id });
    renderApp(`/ideas/${makeIdea().id}`);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('записує на подію; гість бачить шторку, а закриття скасовує намір', async () => {
    mockSession(null);
    mockCommunity();
    server.use(http.get(`*${API}/events/open-mic`, () => HttpResponse.json(EVENT)));
    const guest = renderApp('/events/open-mic');
    await guest.user.click(await screen.findByRole('button', { name: 'Увійдіть, щоб записатися' }));
    expect(sessionStorage.getItem('ytb_intent')).toContain(EVENT.id);
    await guest.user.keyboard('{Escape}');
    expect(sessionStorage.getItem('ytb_intent')).toBeNull();
    cleanup();

    mockSession(USER);
    const calls: string[] = [];
    server.use(
      http.post(`*${API}/events/${EVENT.id}/registrations`, () => {
        calls.push('go');
        return HttpResponse.json({ event: EVENT, createdAt: EVENT.startsAt }, { status: 201 });
      }),
    );
    rememberIntent({ kind: 'go', id: EVENT.id });
    renderApp('/events/open-mic');
    await vi.waitFor(() => {
      expect(calls).toEqual(['go']);
    });
  });
});

describe('назад після призначення події', () => {
  it('веде в профіль', async () => {
    mockSession(USER);
    mockCommunity();
    server.use(http.get(`*${API}/events/open-mic`, () => HttpResponse.json(EVENT)));
    const { user, router } = renderApp('/ideas');
    await router.navigate('/events/open-mic', { state: { backTo: '/profile' } });
    await user.click(await screen.findByRole('button', { name: 'Назад' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/profile');
    });
  });
});
