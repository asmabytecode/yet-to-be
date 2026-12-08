import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { CITIES, makeOwnIdea, mockCommunity } from '../test/community';
import { API, mockSession, renderApp, USER } from '../test/render-app';
import { server } from '../test/server';

/** Чекає, доки завантажиться сесія. */
const signedIn = () => screen.findByRole('button', { name: 'Вийти' });

function login() {
  mockSession(USER);
  return mockCommunity();
}

describe('створення ідеї', () => {
  it('валідує, показує перегляд і публікує', async () => {
    const { sent } = login();
    const { user, router } = renderApp('/create');
    await signedIn();
    await user.click(screen.getByRole('button', { name: 'Попередній перегляд' }));
    expect(screen.getByText('Обери категорію')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Назва майбутньої події/), 'Тестовий показ');
    await user.click(screen.getByRole('button', { name: 'Кіно' }));
    await user.type(screen.getByLabelText(/Опис задуму/), 'Покажемо кіно у дворі.');
    await user.click(screen.getByRole('button', { name: 'Обладнання' }));
    await user.click(screen.getByRole('button', { name: 'Обкладинка 3' }));
    expect(screen.getByTestId('cover-preview')).toBeInTheDocument();
    await user.upload(
      screen.getByLabelText('Завантажити фото'),
      new File(['x'], 'a.png', { type: 'image/png' }),
    );
    expect(await screen.findByText(/Фото додано/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Прев’ю фото' })).toHaveAttribute(
      'src',
      expect.stringMatching(/^data:image\/png/),
    );
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByTestId('cover-preview')).toBeNull();
    // Фон замінює фото, а фото — фон.
    await user.click(screen.getByRole('button', { name: 'Обкладинка 3' }));
    expect(screen.queryByRole('img', { name: 'Прев’ю фото' })).toBeNull();
    expect(screen.getByTestId('cover-preview')).toBeInTheDocument();
    await user.upload(
      screen.getByLabelText('Завантажити фото'),
      new File(['x'], 'a.png', { type: 'image/png' }),
    );
    expect(await screen.findByText(/Фото додано/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Посилання на збір/), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'Попередній перегляд' }));
    expect(screen.getByText(/має починатися з https/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Посилання на збір/));
    await user.click(screen.getByRole('button', { name: 'Попередній перегляд' }));

    await user.click(screen.getByRole('button', { name: 'Редагувати' }));
    expect(screen.getByLabelText(/Назва майбутньої події/)).toHaveValue('Тестовий показ');
    await user.click(screen.getByRole('button', { name: 'Попередній перегляд' }));
    await user.click(screen.getByRole('button', { name: 'Опублікувати' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/ideas');
    });
    expect(sent.at(-1)?.body).toMatchObject({
      title: 'Тестовий показ',
      category: 'cinema',
      cityId: CITIES[1]?.id,
      resources: ['equipment'],
      coverPalette: 2,
      fundUrl: null,
    });
  });
});

describe('допомога і скарга', () => {
  it('перевіряє поля й надсилає пропозицію, скаргу та копіює посилання', async () => {
    const { sent } = login();
    const { user } = renderApp('/ideas/i1');
    await signedIn();
    await user.click(await screen.findByRole('button', { name: 'Допомогти' }));
    let sheet = within(screen.getByRole('dialog'));
    await user.click(sheet.getByRole('button', { name: /Наліпити/ }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Обери хоча б один');
    await user.click(sheet.getByRole('button', { name: 'Волонтерство' }));
    await user.click(sheet.getByRole('button', { name: /Наліпити/ }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Залиш контакт');
    await user.click(sheet.getByRole('button', { name: 'Email' }));
    await user.type(sheet.getByLabelText('Контакт'), 'abc');
    await user.click(sheet.getByRole('button', { name: /Наліпити/ }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Перевір контакт');
    await user.type(sheet.getByLabelText('Контакт'), '@example.com');
    await user.type(sheet.getByLabelText('Опиши пропозицію'), 'Допоможу');
    await user.click(sheet.getByRole('button', { name: /Наліпити/ }));
    expect(await screen.findByText('Пропозицію наліплено на ідею')).toBeInTheDocument();
    expect(sent.at(-1)?.body).toMatchObject({ types: ['volunteer'], contactType: 'email' });

    await user.click(screen.getByRole('button', { name: 'Поскаржитися' }));
    sheet = within(screen.getByRole('dialog'));
    await user.click(sheet.getByRole('button', { name: 'Надіслати скаргу' }));
    expect(sheet.getByRole('alert')).toBeInTheDocument();
    await user.type(sheet.getByLabelText('Що не так'), 'Це спам');
    await user.click(sheet.getByRole('button', { name: 'Надіслати скаргу' }));
    expect(await screen.findByText('Дякуємо, модератор перегляне')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Поділитися' }));
    expect(await screen.findByText('Посилання скопійовано')).toBeInTheDocument();
  });

  it('гостю пропонує увійти', async () => {
    mockSession(null);
    mockCommunity();
    const { user } = renderApp('/ideas/i1');
    await user.click(await screen.findByRole('button', { name: 'Допомогти' }));
    expect(screen.getByRole('dialog', { name: 'Потрібен акаунт' })).toBeInTheDocument();
  });
});

describe('моя ініціатива', () => {
  it('позначає ресурс, копіює контакт і призначає подію', async () => {
    const { sent } = login();
    const { user, router } = renderApp('/my-idea/m1');
    await user.click(await screen.findByRole('button', { name: '«Обладнання» — знайдено' }));
    expect(await screen.findByText(/Обладнання: знайдено/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Копіювати' }));
    expect(await screen.findByText('Контакт скопійовано')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Перетворити на подію' }));
    const sheet = within(screen.getByRole('dialog'));
    const submit = sheet.getByRole('button', { name: 'Видати квитки в Афішу' });
    // Дата й час заповнені наперед, місце — ні.
    expect(sheet.getByLabelText('Час')).toHaveValue('19:00');
    await user.click(submit);
    expect(sheet.getByRole('alert')).toHaveTextContent('Вкажи дату');
    await user.clear(sheet.getByLabelText('Дата'));
    await user.type(sheet.getByLabelText('Дата'), '2020-01-10');
    await user.type(sheet.getByLabelText('Місце'), 'Крамниця');
    await user.click(submit);
    expect(sheet.getByRole('alert')).toHaveTextContent('майбутньому');
    await user.clear(sheet.getByLabelText('Дата'));
    await user.type(sheet.getByLabelText('Дата'), '2099-01-10');
    await user.click(sheet.getByRole('button', { name: 'Квиток' }));
    await user.click(submit);
    expect(sheet.getByRole('alert')).toHaveTextContent('ціну');
    await user.type(sheet.getByLabelText('Сума, грн'), '150');
    await user.click(submit);
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/events/open-mic');
    });
    expect(sent.at(-1)?.body).toMatchObject({ place: 'Крамниця', entry: 'ticket', price: 150 });
  });

  it('редагує й видаляє з підтвердженням', async () => {
    const { sent } = login();
    const { user, router } = renderApp('/my-idea/m1/edit');
    const name = await screen.findByLabelText(/Назва майбутньої події/);
    await user.clear(name);
    await user.type(name, 'Нова назва');
    await user.click(screen.getByRole('button', { name: 'Зберегти зміни' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/my-idea/m1');
    });
    expect(sent.at(-1)?.body).toMatchObject({ title: 'Нова назва' });
    expect(sent.at(-1)?.body).not.toHaveProperty('coverAssetId');

    await user.click(await screen.findByRole('button', { name: 'Видалити ідею' }));
    await user.click(screen.getByRole('button', { name: 'Так, видалити' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/profile');
    });
    expect(sent.some((item) => item.path === 'DELETE /api/v1/ideas/m1')).toBe(true);
  });

  it('прихована ідея показує причину й не пропонує дату', async () => {
    mockSession(USER);
    mockCommunity({ own: makeOwnIdea({ hiddenReason: 'Реклама', offers: [] }) });
    renderApp('/my-idea/m1');
    expect(await screen.findByText(/Причина: Реклама/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Перетворити на подію' })).toBeNull();
  });

  it('чужа ідея недоступна', async () => {
    login();
    renderApp('/my-idea/i1');
    expect(await screen.findByRole('heading', { name: 'Ідею не знайдено' })).toBeInTheDocument();
  });
});

describe('моє, профіль і сповіщення', () => {
  it('«Цікавить» наповнюється, вкладка «Браслети» читає записи', async () => {
    login();
    const { user } = renderApp('/ideas/i1');
    await signedIn();
    await user.click(await screen.findByRole('button', { name: 'Хочу відвідати' }));
    await screen.findByRole('button', { name: 'Цікавить' });
    await user.click(screen.getByRole('link', { name: 'Моє' }));
    expect(await screen.findByRole('link', { name: /Квартирник на даху/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Браслети' }));
    expect(await screen.findByText('Браслетів ще нема')).toBeInTheDocument();
  });

  it('сповіщення позначається прочитаним і веде до ініціативи', async () => {
    const { sent } = login();
    const { user } = renderApp('/notifications');
    await user.click(await screen.findByRole('link', { name: /Андрій Бондар/ }));
    expect(await screen.findByRole('button', { name: 'Перетворити на подію' })).toBeInTheDocument();
    expect(sent.some((item) => item.path.endsWith('/notifications/n1/read'))).toBe(true);
  });

  it('профіль показує ініціативи, пропозиції та Львів без вибору міста', async () => {
    login();
    server.use(http.get(`*${API}/users/me/sessions`, () => HttpResponse.json([])));
    renderApp('/profile');
    expect(await screen.findByText('Open-mic у крамниці')).toBeInTheDocument();
    expect(await screen.findByText('надіслано')).toBeInTheDocument();
    expect(await screen.findByText('Львів')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Місто/ })).toBeNull();
  });
});
