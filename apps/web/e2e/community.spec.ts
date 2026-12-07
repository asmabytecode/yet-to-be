import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { adminAccount, adminAccounts } from './admin-support';
import { loginViaApi, registerViaApi } from './support';

test.describe('спільнота', () => {
  test('C1. ідея → інтерес і допомога → подія → сповіщення тим, хто чекав', async ({
    page,
    browser,
  }) => {
    const title = `E2E ідея ${randomUUID().slice(0, 8)}`;
    await registerViaApi(page);

    await page.goto('/create');
    await page.getByLabel(/Назва майбутньої події/).fill(title);
    await page.getByRole('button', { name: 'Кіно', exact: true }).click();
    await page.getByLabel(/Опис задуму/).fill('Покажемо кіно просто неба у дворі.');
    await page.getByRole('button', { name: 'Обладнання', exact: true }).click();
    await page.getByRole('button', { name: 'Попередній перегляд' }).click();
    await page.getByRole('button', { name: 'Опублікувати' }).click();
    await expect(page).toHaveURL(/\/ideas\?city=/);
    await page.getByRole('link', { name: title }).click();
    await expect(page).toHaveURL(/\/ideas\/[0-9a-f-]{36}$/);
    const ideaId = page.url().split('/').at(-1) ?? '';

    const helperContext = await browser.newContext();
    const helper = await helperContext.newPage();
    const helperUser = await registerViaApi(helper);
    await helper.goto(`/ideas/${ideaId}`);
    await helper.getByRole('button', { name: 'Хочу відвідати' }).click();
    await expect(helper.getByRole('button', { name: 'Цікавить', exact: true })).toBeVisible();
    await helper.getByRole('button', { name: 'Допомогти' }).click();
    const sheet = helper.getByRole('dialog');
    await sheet.getByRole('button', { name: 'Обладнання' }).click();
    await sheet.getByLabel('Контакт').fill('@e2e_helper');
    await sheet.getByRole('button', { name: /Наліпити/ }).click();
    await expect(helper.getByText('Пропозицію наліплено на ідею')).toBeVisible();

    await page.goto(`/my-idea/${ideaId}`);
    await expect(page.getByText(helperUser.displayName)).toBeVisible();
    await expect(page.getByText('@e2e_helper')).toBeVisible();
    await page.getByRole('button', { name: '«Обладнання» — знайдено' }).click();
    await expect(page.getByText(/Обладнання: знайдено/)).toBeVisible();

    await page.getByRole('button', { name: 'Перетворити на подію' }).click();
    const schedule = page.getByRole('dialog');
    await schedule.getByLabel('Дата').fill('2031-07-01');
    await schedule.getByLabel('Час').fill('19:00');
    await schedule.getByLabel('Місце').fill('Двір на Подолі');
    await schedule.getByRole('button', { name: 'Видати квитки в Афішу' }).click();
    await expect(page).toHaveURL(/\/events\//);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

    const eventUrl = page.url();
    await helper.goto('/notifications');
    await expect(helper.getByText(new RegExp(title)).first()).toBeVisible();

    // Чужа подія видна в афіші, на неї можна записатися й прокоментувати.
    await helper.goto('/events');
    await helper.getByRole('link', { name: title }).first().click();
    await expect(helper).toHaveURL(eventUrl);
    await helper.getByLabel('Твій коментар').fill(`Прийду! ${title}`);
    await helper.getByRole('button', { name: 'Надіслати' }).click();
    await expect(helper.getByText(`Прийду! ${title}`, { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(`Прийду! ${title}`, { exact: true })).toBeVisible();
    await helperContext.close();
  });

  test('C2. скарга → адмін приховує ідею → автор бачить причину', async ({ page, browser }) => {
    test.skip(adminAccounts().length === 0, 'адмін-акаунти є лише на локальному стеку');
    const title = `E2E скарга ${randomUUID().slice(0, 8)}`;
    await registerViaApi(page);
    await page.goto('/create');
    await page.getByLabel(/Назва майбутньої події/).fill(title);
    await page.getByRole('button', { name: 'Мистецтво', exact: true }).click();
    await page.getByLabel(/Опис задуму/).fill('Опис, на який поскаржаться.');
    await page.getByRole('button', { name: 'Попередній перегляд' }).click();
    await page.getByRole('button', { name: 'Опублікувати' }).click();
    await expect(page).toHaveURL(/\/ideas\?city=/);
    await page.getByRole('link', { name: title }).click();
    await expect(page).toHaveURL(/\/ideas\/[0-9a-f-]{36}$/);
    const ideaId = page.url().split('/').at(-1) ?? '';

    const reporterContext = await browser.newContext();
    const reporter = await reporterContext.newPage();
    await registerViaApi(reporter);
    await reporter.goto(`/ideas/${ideaId}`);
    await reporter.getByRole('button', { name: 'Поскаржитися' }).click();
    await reporter.getByLabel('Що не так').fill('Це реклама');
    await reporter.getByRole('button', { name: 'Надіслати скаргу' }).click();
    await expect(reporter.getByText('Дякуємо, модератор перегляне')).toBeVisible();

    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await loginViaApi(admin, adminAccount(0));
    await admin.goto(`/admin/ideas/${ideaId}`);
    await expect(admin.getByText('Це реклама')).toBeVisible();
    await admin.getByRole('button', { name: 'Приховати' }).click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel(/Причина/).fill('Реклама заборонена');
    await dialog.getByRole('button', { name: 'Приховати' }).click();
    await expect(admin.getByText('Приховано з причиною: Реклама заборонена')).toBeVisible();
    await adminContext.close();

    await reporter.goto(`/ideas/${ideaId}`);
    await expect(reporter.getByRole('heading', { name: 'Ідею не знайдено' })).toBeVisible();
    await reporterContext.close();

    await page.goto(`/my-idea/${ideaId}`);
    await expect(page.getByText(/Причина: Реклама заборонена/)).toBeVisible();
  });
});
