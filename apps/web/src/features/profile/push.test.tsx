import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { disablePush, syncPush } from '../../shared/lib/push';
import { API, mockSession, renderApp, USER } from '../../test/render-app';
import { server } from '../../test/server';

const SUBSCRIPTION = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/x',
  keys: { p256dh: 'p', auth: 'a' },
};

/** Браузер із push: підписка з'являється після subscribe і зникає після unsubscribe. */
function fakeBrowser(permission: NotificationPermission) {
  let current: object | null = null;
  const subscription = {
    ...SUBSCRIPTION,
    toJSON: () => ({ ...SUBSCRIPTION, expirationTime: null }),
    unsubscribe: () => {
      current = null;
      return Promise.resolve(true);
    },
  };
  const registration = {
    pushManager: {
      getSubscription: () => Promise.resolve(current),
      subscribe: () => {
        current = subscription;
        return Promise.resolve(subscription);
      },
    },
  };
  vi.stubGlobal('PushManager', {});
  vi.stubGlobal('Notification', { requestPermission: () => Promise.resolve(permission) });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      ready: Promise.resolve(registration),
      getRegistration: () => Promise.resolve(registration),
    },
  });
}

describe('push-сповіщення', () => {
  let sent: { method: string; body: unknown }[];

  beforeEach(() => {
    sent = [];
    // Node має власний недороблений localStorage, що перекриває jsdom.
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    mockSession(USER);
    const record = async ({ request }: { request: Request }) => {
      sent.push({ method: request.method, body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    };
    server.use(
      http.get(`*${API}/users/me/push`, () => HttpResponse.json({ publicKey: 'key' })),
      http.put(`*${API}/users/me/push`, record),
      http.delete(`*${API}/users/me/push`, record),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('вмикає й вимикає з профілю', async () => {
    fakeBrowser('granted');
    const { user } = renderApp('/profile');
    const row = await screen.findByRole('button', { name: 'Сповіщення на пристрій' });
    expect(row).toHaveAttribute('aria-pressed', 'false');

    await user.click(row);
    await waitFor(() => {
      expect(row).toHaveAttribute('aria-pressed', 'true');
    });
    expect(sent).toEqual([{ method: 'PUT', body: SUBSCRIPTION }]);

    // Інший акаунт у тому ж браузері підписку не перебирає.
    await syncPush('someone-else');
    expect(sent).toHaveLength(1);
    await syncPush(USER.id);
    expect(sent.at(-1)?.method).toBe('PUT');

    await user.click(row);
    await waitFor(() => {
      expect(row).toHaveAttribute('aria-pressed', 'false');
    });
    expect(sent.at(-1)).toEqual({ method: 'DELETE', body: { endpoint: SUBSCRIPTION.endpoint } });
    await disablePush();
  });

  it('не чіпає push API, доки сповіщення не вмикали', async () => {
    fakeBrowser('granted');
    const registration = vi.spyOn(navigator.serviceWorker, 'getRegistration');
    await syncPush(USER.id);
    await disablePush();
    expect(registration).not.toHaveBeenCalled();
  });

  it('пояснює, якщо сповіщення заборонені', async () => {
    fakeBrowser('denied');
    const { user } = renderApp('/profile');
    await user.click(await screen.findByRole('button', { name: 'Сповіщення на пристрій' }));
    expect(
      await screen.findByText('Сповіщення заборонені в налаштуваннях браузера'),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('на iPhone без встановлення радить додати на екран «Додому»', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    const { user } = renderApp('/profile');
    await user.click(await screen.findByRole('button', { name: 'Сповіщення на пристрій' }));
    expect(
      await screen.findByText('Спершу додайте застосунок на екран «Додому»'),
    ).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
