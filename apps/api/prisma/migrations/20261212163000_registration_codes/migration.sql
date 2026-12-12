CREATE TABLE "registration_codes" (
  "emailKey" TEXT NOT NULL PRIMARY KEY,
  "digest" TEXT NOT NULL,
  "sentAt" INTEGER NOT NULL,
  "attempts" INTEGER NOT NULL
);
