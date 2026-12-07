-- Проєкт працює лише у Львові: усе з інших міст переносимо туди, самі міста прибираємо.
UPDATE "users" SET "cityId" = '00000000-0000-4000-8000-000000000102' WHERE "cityId" IS NOT NULL;
UPDATE "ideas" SET "cityId" = '00000000-0000-4000-8000-000000000102';
UPDATE "events" SET "cityId" = '00000000-0000-4000-8000-000000000102' WHERE "cityId" IS NOT NULL;
DELETE FROM "cities" WHERE "id" <> '00000000-0000-4000-8000-000000000102';

-- Події, створені з ідей раніше, отримують фото своєї ідеї.
UPDATE "events" SET "coverAssetId" = (
    SELECT "coverAssetId" FROM "ideas" WHERE "ideas"."eventId" = "events"."id"
) WHERE "coverAssetId" IS NULL AND "id" IN (SELECT "eventId" FROM "ideas" WHERE "eventId" IS NOT NULL);
