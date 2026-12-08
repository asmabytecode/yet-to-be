import { z } from 'zod';
import { emailSchema } from './auth';
import {
  categorySchema,
  entryTypeSchema,
  ideaStatusSchema,
  RESOURCES,
  resourceSchema,
} from './catalog';
import { httpsUrlSchema } from './events';
import { paginationQuerySchema } from './pagination';
import { publicImageSchema } from './registrations';
import { safeText } from './text';

export const CONTACT_TYPES = ['telegram', 'instagram', 'email'] as const;
export const contactTypeSchema = z.enum(CONTACT_TYPES);
export type ContactType = z.infer<typeof contactTypeSchema>;

export const COVER_PALETTES = 6;

const uniqueResources = (min: number) =>
  z
    .array(resourceSchema)
    .min(min)
    .max(RESOURCES.length)
    .refine((list) => new Set(list).size === list.length, 'Values must be unique');

// ---------- Міста ----------

export const cityDtoSchema = z.object({ id: z.string(), name: z.string() });
export type CityDto = z.infer<typeof cityDtoSchema>;

// ---------- Ідеї ----------

const ideaFields = {
  title: safeText({ min: 3, max: 80 }),
  category: categorySchema,
  cityId: z.uuid(),
  description: safeText({ min: 10, max: 5000, multiline: true }),
  resources: uniqueResources(0),
  needs: safeText({ max: 1000, multiline: true }).nullable(),
  goal: z.number().int().min(1).max(100_000).nullable(),
  fundUrl: httpsUrlSchema.nullable(),
  fundGot: z.number().int().min(0).max(1_000_000_000).nullable(),
  fundNeed: z.number().int().min(1).max(1_000_000_000).nullable(),
  coverPalette: z
    .number()
    .int()
    .min(0)
    .max(COVER_PALETTES - 1),
  coverAssetId: z.uuid().nullable(),
};

export const createIdeaSchema = z.strictObject({
  ...ideaFields,
  resources: ideaFields.resources.default([]),
  needs: ideaFields.needs.default(null),
  goal: ideaFields.goal.default(null),
  fundUrl: ideaFields.fundUrl.default(null),
  fundGot: ideaFields.fundGot.default(null),
  fundNeed: ideaFields.fundNeed.default(null),
  coverPalette: ideaFields.coverPalette.default(0),
  coverAssetId: ideaFields.coverAssetId.default(null),
});
export type CreateIdeaInput = z.infer<typeof createIdeaSchema>;

export const updateIdeaSchema = z
  .strictObject(ideaFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');
export type UpdateIdeaInput = z.infer<typeof updateIdeaSchema>;

export const ideaQuerySchema = paginationQuerySchema.extend({
  city: z.uuid().optional(),
  category: categorySchema.optional(),
  q: safeText({ min: 1, max: 100 }).optional(),
});
export type IdeaQuery = z.infer<typeof ideaQuerySchema>;

/** Публічні дані ідеї: однакові для всіх. Особисте — у `communityStateSchema`. */
export const ideaDtoSchema = z.object({
  id: z.string(),
  number: z.number().int(),
  title: z.string(),
  category: categorySchema,
  city: cityDtoSchema,
  authorName: z.string(),
  authorHandle: z.string(),
  description: z.string(),
  resources: z.array(resourceSchema),
  covered: z.array(resourceSchema),
  needs: z.string().nullable(),
  goal: z.number().int().nullable(),
  fundUrl: z.string().nullable(),
  fundGot: z.number().int().nullable(),
  fundNeed: z.number().int().nullable(),
  coverPalette: z.number().int(),
  cover: publicImageSchema.nullable(),
  status: ideaStatusSchema,
  interestCount: z.number().int(),
  /** Slug події, якщо ідея вже стала подією. */
  eventSlug: z.string().nullable(),
  createdAt: z.string(),
});
export type IdeaDto = z.infer<typeof ideaDtoSchema>;

/** Що поточний користувач уже зробив: щоб показати натиснуті кнопки. */
export const communityStateSchema = z.object({
  interestedIdeaIds: z.array(z.string()),
  ownIdeaIds: z.array(z.string()),
  goingEventIds: z.array(z.string()),
  /** Події, що виросли з ідей, які мене цікавили. */
  interestedEventIds: z.array(z.string()),
  unreadNotifications: z.number().int(),
});
export type CommunityState = z.infer<typeof communityStateSchema>;

/** Лічильники вкладок «Ідеї» та «Афіша». */
export const communityCountsQuerySchema = z.strictObject({ city: z.uuid().optional() });
export type CommunityCountsQuery = z.infer<typeof communityCountsQuerySchema>;
export const communityCountsSchema = z.object({
  ideas: z.number().int(),
  events: z.number().int(),
});
export type CommunityCounts = z.infer<typeof communityCountsSchema>;

/** Ідея, з якої виросла подія; null — подію створено напряму. */
export const eventOriginSchema = z.object({
  idea: z.object({ id: z.string(), interestCount: z.number().int() }).nullable(),
});
export type EventOrigin = z.infer<typeof eventOriginSchema>;

// ---------- Пропозиції допомоги ----------

export const createOfferSchema = z
  .strictObject({
    types: uniqueResources(1),
    message: safeText({ max: 1000, multiline: true }).default(''),
    contactType: contactTypeSchema,
    contact: safeText({ min: 3, max: 120 }),
  })
  .refine(
    (value) => value.contactType !== 'email' || emailSchema.safeParse(value.contact).success,
    {
      path: ['contact'],
      error: 'Invalid email',
    },
  );
export type CreateOfferInput = z.infer<typeof createOfferSchema>;

/** Пропозиція очима автора ідеї: з контактом. */
export const offerDtoSchema = z.object({
  id: z.string(),
  helperName: z.string(),
  types: z.array(resourceSchema),
  message: z.string(),
  contactType: contactTypeSchema,
  contact: z.string(),
  isNew: z.boolean(),
  createdAt: z.string(),
});
export type OfferDto = z.infer<typeof offerDtoSchema>;

/** Моя власна пропозиція: чи бачив її автор. */
export const myOfferDtoSchema = z.object({
  id: z.string(),
  ideaId: z.string(),
  ideaTitle: z.string(),
  types: z.array(resourceSchema),
  seen: z.boolean(),
  createdAt: z.string(),
});
export type MyOfferDto = z.infer<typeof myOfferDtoSchema>;

/** Власна ідея: з причиною приховання та пропозиціями. */
export const ownIdeaDtoSchema = ideaDtoSchema.extend({
  hiddenReason: z.string().nullable(),
  /** Скільки людей зацікавилось за останні 7 днів. */
  weekInterest: z.number().int(),
  /** Автор сам скасував подію й може призначити нову дату. */
  canReschedule: z.boolean(),
  offers: z.array(offerDtoSchema),
});
export type OwnIdeaDto = z.infer<typeof ownIdeaDtoSchema>;

export const ownIdeaSummarySchema = ideaDtoSchema.extend({
  hiddenReason: z.string().nullable(),
  offerCount: z.number().int(),
  newOfferCount: z.number().int(),
  /** Початок опублікованої події; null — події немає або її скасовано. */
  eventStartsAt: z.string().nullable(),
});
export type OwnIdeaSummary = z.infer<typeof ownIdeaSummarySchema>;

export const coverResourceSchema = z.strictObject({ resource: resourceSchema });
export type CoverResourceInput = z.infer<typeof coverResourceSchema>;

// ---------- Ідея → подія ----------

export const scheduleIdeaSchema = z
  .strictObject({
    startsAt: z.iso.datetime({ offset: true }),
    place: safeText({ min: 2, max: 120 }),
    entry: entryTypeSchema,
    price: z.number().int().min(1).max(1_000_000).nullable().default(null),
  })
  .refine((value) => value.entry !== 'ticket' || value.price !== null, {
    path: ['price'],
    error: 'Price is required for tickets',
  });
export type ScheduleIdeaInput = z.infer<typeof scheduleIdeaSchema>;

// ---------- Скарги й модерація ----------

export const reportIdeaSchema = z.strictObject({
  reason: safeText({ min: 3, max: 500, multiline: true }),
});
export type ReportIdeaInput = z.infer<typeof reportIdeaSchema>;

export const hideIdeaSchema = z.strictObject({
  reason: safeText({ min: 3, max: 500, multiline: true }),
});
export type HideIdeaInput = z.infer<typeof hideIdeaSchema>;

export const ADMIN_IDEA_FILTERS = ['all', 'reported', 'hidden'] as const;
export const adminIdeaQuerySchema = paginationQuerySchema.extend({
  filter: z.enum(ADMIN_IDEA_FILTERS).default('all'),
  q: safeText({ min: 1, max: 100 }).optional(),
});
export type AdminIdeaQuery = z.infer<typeof adminIdeaQuerySchema>;

export const adminIdeaDtoSchema = ideaDtoSchema.extend({
  authorId: z.string(),
  hiddenReason: z.string().nullable(),
  openReports: z.number().int(),
});
export type AdminIdeaDto = z.infer<typeof adminIdeaDtoSchema>;

export const adminIdeaDetailDtoSchema = adminIdeaDtoSchema.extend({
  reports: z.array(z.object({ id: z.string(), reason: z.string(), createdAt: z.string() })),
});
export type AdminIdeaDetailDto = z.infer<typeof adminIdeaDetailDtoSchema>;

/** В адмінці пропозиція без контакту: контакт — окремим запитом з окремим правом. */
export const adminOfferDtoSchema = z.object({
  id: z.string(),
  ideaId: z.string(),
  ideaTitle: z.string(),
  helperName: z.string(),
  types: z.array(resourceSchema),
  message: z.string(),
  contactType: contactTypeSchema,
  createdAt: z.string(),
});
export type AdminOfferDto = z.infer<typeof adminOfferDtoSchema>;

export const offerContactDtoSchema = z.object({
  contactType: contactTypeSchema,
  contact: z.string(),
});
export type OfferContactDto = z.infer<typeof offerContactDtoSchema>;

// ---------- Сповіщення ----------

export const NOTIFICATION_KINDS = ['event', 'help', 'interest', 'system'] as const;
export const notificationKindSchema = z.enum(NOTIFICATION_KINDS);
export type NotificationKind = z.infer<typeof notificationKindSchema>;

export const notificationDtoSchema = z.object({
  id: z.string(),
  kind: notificationKindSchema,
  text: z.string(),
  /** Внутрішній шлях сайту або null. */
  link: z.string().nullable(),
  read: z.boolean(),
  createdAt: z.string(),
});
export type NotificationDto = z.infer<typeof notificationDtoSchema>;

/** Лише внутрішні шляхи сайту: жодних зовнішніх адрес чи `//host`. */
export const internalPathSchema = z
  .string()
  .max(200)
  .regex(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);

export const sendNotificationSchema = z.strictObject({
  audience: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('all') }),
    z.strictObject({ type: z.literal('city'), cityId: z.uuid() }),
    z.strictObject({ type: z.literal('user'), email: emailSchema }),
  ]),
  text: safeText({ min: 3, max: 500, multiline: true }),
  link: internalPathSchema.nullable().default(null),
});
export type SendNotificationInput = z.infer<typeof sendNotificationSchema>;

export const sendNotificationResultSchema = z.object({ recipients: z.number().int() });
export type SendNotificationResult = z.infer<typeof sendNotificationResultSchema>;

// ---- Push-сповіщення ----

/**
 * Лише служби браузерів: сервер сам надсилає запит на цю адресу, тож довільна відкрила б SSRF.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/,
];

// Хост — лише літери, цифри, крапки й дефіси, одразу після нього «/»: без порту, логіна чи «\».
const ENDPOINT = /^https:\/\/([a-z0-9.-]+)\/[!-~]*$/;

export const pushEndpointSchema = z
  .string()
  .max(1000)
  .refine((value) => {
    const host = ENDPOINT.exec(value)?.[1];
    return host !== undefined && PUSH_HOSTS.some((allowed) => allowed.test(host));
  }, 'unknown push service');

const base64Url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);

export const pushSubscribeSchema = z.strictObject({
  endpoint: pushEndpointSchema,
  keys: z.strictObject({ p256dh: base64Url.length(87), auth: base64Url.min(22).max(24) }),
});
export type PushSubscribeInput = z.infer<typeof pushSubscribeSchema>;

export const pushUnsubscribeSchema = z.strictObject({ endpoint: pushEndpointSchema });
export type PushUnsubscribeInput = z.infer<typeof pushUnsubscribeSchema>;

/** publicKey = null: push на цьому сервері не налаштований. */
export const pushConfigSchema = z.object({ publicKey: z.string().nullable() });
export type PushConfig = z.infer<typeof pushConfigSchema>;
