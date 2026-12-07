-- Суми зовнішнього збору, які автор вводить вручну.
ALTER TABLE "ideas" ADD COLUMN "fundGot" INTEGER;
ALTER TABLE "ideas" ADD COLUMN "fundNeed" INTEGER;
