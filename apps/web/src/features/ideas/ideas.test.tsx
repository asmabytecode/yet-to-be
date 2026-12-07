import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CITIES, mockCommunity } from '../../test/community';
import { mockSession, renderApp, USER } from '../../test/render-app';

const title = 'Квартирник на даху';

// Node 22+ має власний localStorage, що перекриває jsdom-івський, тож підставляємо простий.
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  });
});

describe('стрічка ідей', () => {
  it('передає серверу місто, категорію й пошук', async () => {
    mockSession(null);
    const { queries } = mockCommunity();
    const { user } = renderApp('/ideas');
    expect(await screen.findByRole('link', { name: title })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Кіно' }));
    await user.type(screen.getByRole('searchbox', { name: 'Пошук' }), 'дах');
    await user.click(screen.getByRole('button', { name: /Усі міста/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Львів' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    await vi.waitFor(() => {
      const last = queries.at(-1);
      expect(last?.get('city')).toBe(CITIES[1]?.id);
      expect(last?.get('category')).toBe('cinema');
      expect(last?.get('q')).toBe('дах');
    });
  });

  it('гостю замість «Хочу відвідати» показує шторку входу, Escape її закриває', async () => {
    mockSession(null);
    mockCommunity();
    const { user } = renderApp('/ideas/i1');
    await user.click(await screen.findByRole('button', { name: 'Хочу відвідати' }));
    expect(screen.getByRole('dialog', { name: 'Потрібен акаунт' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('учасник позначає інтерес, і лічильник росте', async () => {
    mockSession(USER);
    mockCommunity();
    const { user } = renderApp('/ideas/i1');
    // Чекаємо, доки завантажиться сесія: інакше клік вважатиметься гостьовим.
    await screen.findByRole('button', { name: 'Вийти' });
    await user.click(await screen.findByRole('button', { name: 'Хочу відвідати' }));
    expect(await screen.findByRole('button', { name: 'Цікавить' })).toBeInTheDocument();
    expect(await screen.findByText('87')).toBeInTheDocument();
  });

  it('невідома ідея', async () => {
    mockSession(null);
    mockCommunity();
    renderApp('/ideas/nope');
    expect(await screen.findByRole('heading', { name: 'Ідею не знайдено' })).toBeInTheDocument();
  });
});

describe('онбординг', () => {
  it('гість проходить три кроки один раз', async () => {
    mockSession(null);
    const { user } = renderApp('/');
    expect(await screen.findByRole('heading', { name: /Знаходь/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Далі/ }));
    await user.click(screen.getByRole('button', { name: /Далі/ }));
    await user.click(screen.getByRole('button', { name: /Почати/ }));
    expect(await screen.findByRole('heading', { name: 'Привіт' })).toBeInTheDocument();
    expect(window.localStorage.getItem('ytb_onboarding_seen')).toBe('1');
  });

  it('після першого візиту головна веде на стрічку', async () => {
    window.localStorage.setItem('ytb_onboarding_seen', '1');
    mockSession(null);
    mockCommunity();
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Огляд' })).toBeInTheDocument();
  });
});
