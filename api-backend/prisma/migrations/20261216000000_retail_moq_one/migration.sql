-- Retail customers can buy a single sheet: new products default to a minimum of 1,
-- and every existing product drops to 1. Wholesale and trade buyers get bulk pricing by quote.

-- Keep the old minimums so this can be undone:
--   UPDATE "Product" p SET "moq" = b."moq" FROM "_moq_backup_20261216" b WHERE p."id" = b."id";
CREATE TABLE IF NOT EXISTS "_moq_backup_20261216" AS SELECT "id", "moq" FROM "Product";

ALTER TABLE "Product" ALTER COLUMN "moq" SET DEFAULT 1;
UPDATE "Product" SET "moq" = 1 WHERE "moq" <> 1;
