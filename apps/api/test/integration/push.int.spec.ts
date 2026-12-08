import { createECDH, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NotificationsService } from '../../src/modules/notifications';
import { JobQueue } from '../../src/platform/job-queue';
import { API, type AuthSession, createTestApp, signUp, type TestApp } from '../test-app';

const send = vi.hoisted(() => vi.fn());
vi.mock('web-push', () => ({ sendNotification: send }));

const device = (name: string) => {
  const ecdh = createECDH('prime256v1');
  return {
    endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
    keys: {
      p256dh: ecdh.generateKeys().toString('base64url'),
      auth: randomBytes(16).toString('base64url'),
    },
  };
};

describe('push (integration)', () => {
  let ctx: TestApp;

  beforeAll(async () => {
    const ecdh = createECDH('prime256v1');
    process.env.VAPID_PUBLIC_KEY = ecdh.generateKeys().toString('base64url');
    process.env.VAPID_PRIVATE_KEY = randomBytes(32).toString('base64url');
    ctx = await createTestApp();
  });

  afterAll(async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    await ctx.close();
  });

  const call = (
    session: AuthSession,
    method: 'get' | 'put' | 'delete' | 'post',
    path: string,
    body?: object,
  ) => session.agent[method](`${API}${path}`).set('X-CSRF-Token', session.csrf).send(body);

  async function member(address: string) {
    const session = await signUp(ctx, address);
    return { ...session, id: (session.res.body as { user: { id: string } }).user.id };
  }

  /** Куди пішли push після сповіщення цих людей. */
  async function notify(...userIds: string[]): Promise<string[]> {
    send.mockClear();
    await ctx.app
      .get(NotificationsService)
      .notify(userIds, { kind: 'system', text: 'Привіт', link: null });
    await ctx.app.get(JobQueue).drain();
    return send.mock.calls.map(([subscription]) => (subscription as { endpoint: string }).endpoint);
  }

  it('віддає публічний ключ лише тому, хто увійшов', async () => {
    const user = await member('push1@example.com');
    const res = await call(user, 'get', '/users/me/push').expect(200);
    expect(res.body).toEqual({ publicKey: process.env.VAPID_PUBLIC_KEY });
    await ctx.agent().get(`${API}/users/me/push`).expect(401);
  });

  it('відхиляє адреси не push-служб і зайві поля', async () => {
    const user = await member('push2@example.com');
    for (const endpoint of [
      'https://example.com/x',
      'http://fcm.googleapis.com/x',
      'https://fcm.googleapis.com:8443/x',
      'https://127.0.0.1/x',
      'https://fcm.googleapis.com@example.com/x',
      String.raw`https://example.com\@fcm.googleapis.com/x`,
      'https://fcm.googleapis.com.example.com/x',
    ]) {
      await call(user, 'put', '/users/me/push', { ...device('a'), endpoint }).expect(400);
    }
    await call(user, 'put', '/users/me/push', { ...device('a'), userId: user.id }).expect(400);
  });

  it('надсилає на пристрій, зберігає його зашифрованим і вимикає за запитом', async () => {
    const user = await member('push3@example.com');
    const phone = device('phone');
    await call(user, 'put', '/users/me/push', phone).expect(204);
    await call(user, 'put', '/users/me/push', phone).expect(204);

    const rows = await ctx.db.prisma.pushSubscription.findMany({ where: { userId: user.id } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain('fcm.googleapis.com');
    expect(await notify(user.id)).toEqual([phone.endpoint]);

    const stranger = await member('push4@example.com');
    await call(stranger, 'delete', '/users/me/push', { endpoint: phone.endpoint }).expect(204);
    expect(await notify(user.id)).toEqual([phone.endpoint]);
    await call(user, 'delete', '/users/me/push', { endpoint: phone.endpoint }).expect(204);
    expect(await notify(user.id)).toEqual([]);
  });

  it('передає пристрій тому, хто увімкнув його останнім', async () => {
    const first = await member('push5@example.com');
    const second = await member('push6@example.com');
    const shared = device('shared');
    await call(first, 'put', '/users/me/push', shared).expect(204);
    await call(second, 'put', '/users/me/push', shared).expect(204);
    expect(await notify(first.id)).toEqual([]);
    expect(await notify(second.id)).toEqual([shared.endpoint]);
  });

  it('не надсилає після виходу', async () => {
    const user = await member('push7@example.com');
    await call(user, 'put', '/users/me/push', device('out')).expect(204);
    await call(user, 'post', '/auth/logout').expect(204);
    expect(await notify(user.id)).toEqual([]);
  });

  it('прибирає підписку, якої вже немає, і переживає інші збої', async () => {
    const user = await member('push8@example.com');
    await call(user, 'put', '/users/me/push', device('gone')).expect(204);
    send.mockRejectedValueOnce(Object.assign(new Error('offline'), { statusCode: 500 }));
    await notify(user.id);
    expect(await ctx.db.prisma.pushSubscription.count({ where: { userId: user.id } })).toBe(1);
    send.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
    await notify(user.id);
    expect(await ctx.db.prisma.pushSubscription.count({ where: { userId: user.id } })).toBe(0);
  });
});
