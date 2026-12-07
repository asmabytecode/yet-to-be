-- Назва й опис у нижньому регістрі: LIKE у SQLite не згортає регістр кирилиці.
ALTER TABLE "ideas" ADD COLUMN "searchText" TEXT NOT NULL DEFAULT '';
