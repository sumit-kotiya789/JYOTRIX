-- AlterTable
ALTER TABLE "users" ADD COLUMN     "matchingPrefs" JSONB NOT NULL DEFAULT '{}';
