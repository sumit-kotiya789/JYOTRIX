-- trigram search for place autocomplete
CREATE EXTENSION IF NOT EXISTS pg_trgm;

/*
  Warnings:

  - You are about to drop the column `altNamesHi` on the `places` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "places" DROP COLUMN "altNamesHi",
ADD COLUMN     "admin1Hi" TEXT,
ADD COLUMN     "nameHi" TEXT;

-- CreateTable
CREATE TABLE "rate_limits" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rate_limits_key_key" ON "rate_limits"("key");

-- CreateIndex
CREATE INDEX "places_asciiName_idx" ON "places" USING GIN ("asciiName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "places_name_idx" ON "places" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "places_nameHi_idx" ON "places" USING GIN ("nameHi" gin_trgm_ops);
