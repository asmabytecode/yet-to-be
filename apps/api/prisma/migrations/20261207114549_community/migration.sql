-- AlterTable
ALTER TABLE "events" ADD COLUMN "category" TEXT;
ALTER TABLE "events" ADD COLUMN "cityId" TEXT;
ALTER TABLE "events" ADD COLUMN "entry" TEXT;
ALTER TABLE "events" ADD COLUMN "price" INTEGER;

-- AlterTable
ALTER TABLE "users" ADD COLUMN "cityId" TEXT;

-- CreateTable
CREATE TABLE "cities" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ideas" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" INTEGER NOT NULL,
    "authorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "resources" TEXT NOT NULL DEFAULT '[]',
    "covered" TEXT NOT NULL DEFAULT '[]',
    "needs" TEXT,
    "goal" INTEGER,
    "fundUrl" TEXT,
    "coverPalette" INTEGER NOT NULL DEFAULT 0,
    "coverAssetId" TEXT,
    "interestCount" INTEGER NOT NULL DEFAULT 0,
    "notifiedCount" INTEGER NOT NULL DEFAULT 0,
    "eventId" TEXT,
    "hiddenAt" DATETIME,
    "hiddenReason" TEXT,
    "hiddenById" TEXT,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "idea_interests" (
    "ideaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("ideaId", "userId"),
    CONSTRAINT "idea_interests_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "ideas" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "help_offers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ideaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "types" TEXT NOT NULL,
    "messageEncrypted" TEXT NOT NULL,
    "contactType" TEXT NOT NULL,
    "contactEncrypted" TEXT NOT NULL,
    "seenAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "help_offers_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "ideas" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "idea_reports" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ideaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "resolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "idea_reports_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "ideas" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "link" TEXT,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "cities_name_key" ON "cities"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ideas_number_key" ON "ideas"("number");

-- CreateIndex
CREATE INDEX "ideas_cityId_createdAt_idx" ON "ideas"("cityId", "createdAt");

-- CreateIndex
CREATE INDEX "ideas_authorId_idx" ON "ideas"("authorId");

-- CreateIndex
CREATE INDEX "ideas_coverAssetId_idx" ON "ideas"("coverAssetId");

-- CreateIndex
CREATE INDEX "idea_interests_userId_idx" ON "idea_interests"("userId");

-- CreateIndex
CREATE INDEX "help_offers_userId_idx" ON "help_offers"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "help_offers_ideaId_userId_key" ON "help_offers"("ideaId", "userId");

-- CreateIndex
CREATE INDEX "idea_reports_resolvedAt_idx" ON "idea_reports"("resolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "idea_reports_ideaId_userId_key" ON "idea_reports"("ideaId", "userId");

-- CreateIndex
CREATE INDEX "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "events_cityId_startsAt_idx" ON "events"("cityId", "startsAt");

-- Початкові міста (з прототипу); адмін може додавати інші.
INSERT INTO "cities" ("id", "name") VALUES
    ('00000000-0000-4000-8000-000000000101', 'Київ'),
    ('00000000-0000-4000-8000-000000000102', 'Львів'),
    ('00000000-0000-4000-8000-000000000103', 'Харків'),
    ('00000000-0000-4000-8000-000000000104', 'Одеса'),
    ('00000000-0000-4000-8000-000000000105', 'Дніпро'),
    ('00000000-0000-4000-8000-000000000106', 'Вінниця');

-- Нові права системної ролі admin. Контакти помічників (offers:read_contacts) — лише окремо.
INSERT INTO "role_permissions" ("roleId", "permission") VALUES
    ('00000000-0000-4000-8000-000000000002', 'ideas:read'),
    ('00000000-0000-4000-8000-000000000002', 'ideas:moderate'),
    ('00000000-0000-4000-8000-000000000002', 'offers:read'),
    ('00000000-0000-4000-8000-000000000002', 'cities:manage'),
    ('00000000-0000-4000-8000-000000000002', 'notifications:send');
