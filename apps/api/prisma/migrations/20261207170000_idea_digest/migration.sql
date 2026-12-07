-- Щотижневе сповіщення про приріст замість порогів кількості.
ALTER TABLE "ideas" ADD COLUMN "digestAt" DATETIME;
ALTER TABLE "ideas" DROP COLUMN "notifiedCount";
