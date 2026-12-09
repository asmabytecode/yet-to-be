import type { PushConfig } from '@yet-to-be/shared';
import { request } from '../api/http';

const OWNER_KEY = 'ytb.push.user';
const PATH = '/users/me/push';

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const needsInstall = () => !pushSupported() && /iPhone|iPad|iPod/.test(navigator.userAgent);

export const pushConfig = () => request<PushConfig>(PATH);

async function current(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function save(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  await request<undefined>(PATH, {
    method: 'PUT',
    body: { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth } },
  });
}

export async function isPushOn(userId: string): Promise<boolean> {
  return localStorage.getItem(OWNER_KEY) === userId && (await current()) !== null;
}

export async function enablePush(userId: string, publicKey: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  });
  await save(subscription);
  localStorage.setItem(OWNER_KEY, userId);
  return true;
}

export async function disablePush(): Promise<void> {
  if (localStorage.getItem(OWNER_KEY) === null) return;
  const subscription = await current();
  if (subscription === null) return;
  localStorage.removeItem(OWNER_KEY);
  try {
    await request<undefined>(PATH, { method: 'DELETE', body: { endpoint: subscription.endpoint } });
  } finally {
    await subscription.unsubscribe();
  }
}

export async function syncPush(userId: string): Promise<void> {
  if (localStorage.getItem(OWNER_KEY) !== userId) return;
  const subscription = await current();
  if (subscription !== null) await save(subscription);
}
