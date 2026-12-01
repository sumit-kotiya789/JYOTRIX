-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Ayanamsha" ADD VALUE 'LAHIRI_1940';
ALTER TYPE "Ayanamsha" ADD VALUE 'LAHIRI_VP285';
ALTER TYPE "Ayanamsha" ADD VALUE 'LAHIRI_ICRC';
ALTER TYPE "Ayanamsha" ADD VALUE 'KP_VP291';
