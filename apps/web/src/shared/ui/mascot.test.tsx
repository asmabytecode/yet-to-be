import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockSession, renderApp } from '../../test/render-app';

const shown = () => document.querySelector('img[src*="mascot-"]')?.getAttribute('src') ?? '';

describe('маскот', () => {
  it('на трьох кроках онбордингу — три різні персонажі', async () => {
    mockSession(null);
    const { user } = renderApp('/onboarding');
    const next = await screen.findByRole('button', { name: 'Далі' });
    const seen = [shown()];
    await user.click(next);
    seen.push(shown());
    await user.click(next);
    seen.push(shown());
    expect(seen.map((src) => /mascot-(\w+)/.exec(src)?.[1])).toEqual(['cheeky', 'rebel', 'riot']);
  });

  it.each([
    ['/login', 'nonchalant'],
    ['/register', 'cheeky'],
    ['/profile', 'nonchalant'],
  ])('%s показує %s', async (path, mood) => {
    mockSession(null);
    renderApp(path);
    await screen.findAllByRole('heading');
    expect(shown()).toContain(`mascot-${mood}`);
  });
});
