-- AlterTable
ALTER TABLE "users" ADD COLUMN "handle" TEXT;

-- Наявні акаунти отримують тимчасовий нікнейм; власник може змінити його в налаштуваннях.
UPDATE "users" SET "handle" = 'user_' || substr(replace("id", '-', ''), 1, 12);

-- CreateIndex
CREATE UNIQUE INDEX "users_handle_key" ON "users"("handle");
