const KEY = 'ytb_onboarding_seen';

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
    return;
  }
}
