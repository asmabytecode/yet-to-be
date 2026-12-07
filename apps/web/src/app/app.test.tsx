import { cleanup, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { SESSION_KEY } from '../shared/api/query-client';
import { server } from '../test/server';
import { API, mockSession, renderApp, USER } from '../test/render-app';

describe('маршрутизація', () => {
  it('гість на /profile бачить запрошення увійти, а /settings веде на вхід', async () => {
    mockSession(null);
    renderApp('/profile');
    expect(
      await screen.findByRole('heading', { name: 'Увійди, щоб створювати' }),
    ).toBeInTheDocument();
    cleanup();
    renderApp('/settings');
    expect(await screen.findByRole('heading', { name: 'Знову' })).toBeInTheDocument();
  });

  it('авторизований користувач на /login потрапляє на стрічку ідей', async () => {
    mockSession(USER);
    renderApp('/login');
    expect(await screen.findByRole('heading', { level: 1, name: 'Огляд' })).toBeInTheDocument();
  });

  it('у header показано ім’я поточного користувача', async () => {
    mockSession(USER);
    renderApp('/');
    const header = await screen.findByRole('banner');
    expect(await within(header).findByText('Ада')).toBeInTheDocument();
  });

  it('меню веде на «Огляд», перемикач — між ідеями та афішею', async () => {
    mockSession(USER);
    server.use(
      http.get(`*${API}/events`, () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    const { user } = renderApp('/create');

    await user.click(await screen.findByRole('link', { name: 'Огляд' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Огляд' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Афіша' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Огляд' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Моє' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Моє' })).toBeInTheDocument();
  });

  it('гість на /create потрапляє на сторінку входу', async () => {
    mockSession(null);
    renderApp('/create');
    expect(await screen.findByRole('heading', { name: 'Знову' })).toBeInTheDocument();
  });

  it('невідомий шлях показує 404', async () => {
    mockSession(null);
    renderApp('/nope');
    expect(
      await screen.findByRole('heading', { name: 'Сторінку не знайдено' }),
    ).toBeInTheDocument();
  });

  it('вихід питає підтвердження, очищає кеш і веде в стрічку', async () => {
    mockSession(USER);
    server.use(http.post(`*${API}/auth/logout`, () => new HttpResponse(null, { status: 204 })));
    const { queryClient, user } = renderApp('/');

    await user.click(await screen.findByRole('button', { name: 'Вийти' }));
    await user.click(screen.getByRole('button', { name: 'Так, вийти' }));

    expect(await screen.findByText('Ти вийшла з акаунта')).toBeInTheDocument();
    expect(queryClient.getQueryData(SESSION_KEY)).toBeNull();
  });
});
