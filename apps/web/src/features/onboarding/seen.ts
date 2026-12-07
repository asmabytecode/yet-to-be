// Лише прапорець інтерфейсу, не токен і не персональні дані.
const KEY = 'ytb_onboarding_seen';

/** Якщо сховище недоступне (приватний режим), онбординг не нав'язуємо. */
export function onboardingSeen(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
}

export function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    // Не критично: покажемо ще раз наступного візиту.
  }
}
