import { z } from 'zod';

// ---------- Довідники (ключі в БД, підписи — для інтерфейсу й сповіщень) ----------

export const CATEGORY_LABELS = {
  music: 'Музика',
  art: 'Мистецтво',
  cinema: 'Кіно',
  perf: 'Перформанс',
  workshop: 'Воркшопи',
  meet: 'Зустрічі',
  fest: 'Фестивалі',
  other: 'Інше',
} as const;
export type Category = keyof typeof CATEGORY_LABELS;
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as [Category, ...Category[]];
export const categorySchema = z.enum(CATEGORIES);

export const RESOURCE_LABELS = {
  space: 'Приміщення',
  equipment: 'Обладнання',
  collab: 'Творча співпраця',
  org: 'Організаційна допомога',
  volunteer: 'Волонтерство',
  funding: 'Фінансова підтримка',
  other: 'Інше',
} as const;
export type Resource = keyof typeof RESOURCE_LABELS;
export const RESOURCES = Object.keys(RESOURCE_LABELS) as [Resource, ...Resource[]];
export const resourceSchema = z.enum(RESOURCES);

export const IDEA_STATUS_LABELS = {
  interest: 'Збір зацікавлених',
  res: 'Шукає ресурси',
  prep: 'Готується',
  scheduled: 'Стала подією',
} as const;
export type IdeaStatus = keyof typeof IDEA_STATUS_LABELS;
export const ideaStatusSchema = z.enum(
  Object.keys(IDEA_STATUS_LABELS) as [IdeaStatus, ...IdeaStatus[]],
);

export const ENTRY_LABELS = {
  free: 'Вхід вільний',
  donation: 'Донат',
  ticket: 'Квиток',
  registration: 'Реєстрація',
} as const;
export type EntryType = keyof typeof ENTRY_LABELS;
export const entryTypeSchema = z.enum(Object.keys(ENTRY_LABELS) as [EntryType, ...EntryType[]]);
