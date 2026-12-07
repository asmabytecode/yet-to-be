import { describe, expect, it } from 'vitest';
import {
  createIdeaSchema,
  createOfferSchema,
  internalPathSchema,
  scheduleIdeaSchema,
  sendNotificationSchema,
  updateIdeaSchema,
} from './community';

const CITY = '00000000-0000-4000-8000-000000000101';
const idea = {
  title: 'Кінопоказ',
  category: 'cinema',
  cityId: CITY,
  description: 'Покажемо кіно у дворі.',
};

describe('ідея', () => {
  it('заповнює значення за замовчуванням і не приймає зайвих полів', () => {
    expect(createIdeaSchema.parse(idea)).toMatchObject({ resources: [], goal: null });
    expect(createIdeaSchema.safeParse({ ...idea, authorId: 'x' }).success).toBe(false);
    expect(createIdeaSchema.safeParse({ ...idea, fundUrl: 'http://a.com' }).success).toBe(false);
    expect(createIdeaSchema.safeParse({ ...idea, resources: ['org', 'org'] }).success).toBe(false);
    expect(updateIdeaSchema.safeParse({}).success).toBe(false);
  });
});

describe('пропозиція, подія та сповіщення', () => {
  const offer = { types: ['org'], contactType: 'email', contact: 'a@example.com' };

  it('вимагає тип допомоги й коректний email', () => {
    expect(createOfferSchema.parse(offer).message).toBe('');
    expect(createOfferSchema.safeParse({ ...offer, types: [] }).success).toBe(false);
    expect(createOfferSchema.safeParse({ ...offer, contact: 'abc' }).success).toBe(false);
  });

  it('квиток вимагає ціну', () => {
    const base = { startsAt: '2030-01-01T10:00:00Z', place: 'Двір' };
    expect(scheduleIdeaSchema.safeParse({ ...base, entry: 'free' }).success).toBe(true);
    expect(scheduleIdeaSchema.safeParse({ ...base, entry: 'ticket' }).success).toBe(false);
  });

  it('посилання в сповіщенні — лише внутрішній шлях', () => {
    expect(internalPathSchema.safeParse('/ideas/abc-1').success).toBe(true);
    for (const bad of ['//evil.com', 'https://evil.com', 'javascript:alert(1)', '/a/../b']) {
      expect(internalPathSchema.safeParse(bad).success).toBe(false);
    }
    expect(
      sendNotificationSchema.parse({ audience: { type: 'all' }, text: 'Привіт' }).link,
    ).toBeNull();
  });
});
