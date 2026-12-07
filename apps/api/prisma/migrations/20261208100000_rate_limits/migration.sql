-- CreateTable
CREATE TABLE "rate_limits" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "hits" INTEGER NOT NULL,
    "resetAt" REAL NOT NULL,
    "blockedUntil" REAL NOT NULL DEFAULT 0
);
