-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'PANDIT', 'ADMIN');

-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('en', 'hi');

-- CreateEnum
CREATE TYPE "Theme" AS ENUM ('terracotta', 'navy', 'sage', 'plum');

-- CreateEnum
CREATE TYPE "ThemeMode" AS ENUM ('dark', 'light');

-- CreateEnum
CREATE TYPE "ChartStyle" AS ENUM ('north', 'south');

-- CreateEnum
CREATE TYPE "TimeAccuracy" AS ENUM ('EXACT', 'APPROX', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "OffsetSource" AS ENUM ('TZDB', 'MANUAL');

-- CreateEnum
CREATE TYPE "Preset" AS ENUM ('PARASHARI', 'KP', 'CUSTOM');

-- CreateEnum
CREATE TYPE "Ayanamsha" AS ENUM ('LAHIRI', 'KP', 'RAMAN', 'TRUE_CHITRAPAKSHA', 'YUKTESHWAR', 'FAGAN_BRADLEY');

-- CreateEnum
CREATE TYPE "HouseSystem" AS ENUM ('WHOLE_SIGN', 'SRIPATI', 'PLACIDUS');

-- CreateEnum
CREATE TYPE "NodeType" AS ENUM ('MEAN', 'TRUE');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "banned" BOOLEAN DEFAULT false,
    "banReason" TEXT,
    "banExpires" TIMESTAMP(3),
    "locale" "Locale" NOT NULL DEFAULT 'en',
    "theme" "Theme" NOT NULL DEFAULT 'terracotta',
    "themeMode" "ThemeMode" NOT NULL DEFAULT 'dark',
    "chartStyle" "ChartStyle" NOT NULL DEFAULT 'north',
    "defaultPlaceId" INTEGER,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "impersonatedBy" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pandit_profiles" (
    "userId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "logoUrl" TEXT,
    "phone" TEXT,
    "bio" TEXT,

    CONSTRAINT "pandit_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL,
    "panditId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "birth_records" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "clientId" TEXT,
    "name" TEXT NOT NULL,
    "birthDateLocal" DATE NOT NULL,
    "birthTimeLocal" TIME(0) NOT NULL,
    "timeAccuracy" "TimeAccuracy" NOT NULL DEFAULT 'EXACT',
    "placeName" TEXT NOT NULL,
    "geonameId" INTEGER,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "tzId" TEXT NOT NULL,
    "utcOffsetSeconds" INTEGER NOT NULL,
    "offsetSource" "OffsetSource" NOT NULL DEFAULT 'TZDB',
    "datetimeUtc" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "supersedesId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "birth_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "charts" (
    "id" TEXT NOT NULL,
    "birthRecordId" TEXT NOT NULL,
    "preset" "Preset" NOT NULL,
    "ayanamsha" "Ayanamsha" NOT NULL,
    "houseSystem" "HouseSystem" NOT NULL,
    "nodeType" "NodeType" NOT NULL,
    "config" JSONB NOT NULL,
    "engineVersion" TEXT NOT NULL,
    "ephemerisVersion" TEXT NOT NULL,
    "resultJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "charts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chart_notes" (
    "id" TEXT NOT NULL,
    "chartId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chart_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_results" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "chartAId" TEXT NOT NULL,
    "chartBId" TEXT NOT NULL,
    "engineVersion" TEXT NOT NULL,
    "resultJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "places" (
    "geonameId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "asciiName" TEXT NOT NULL,
    "altNamesHi" TEXT,
    "admin1" TEXT,
    "country" CHAR(2) NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "tzId" TEXT NOT NULL,
    "population" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "places_pkey" PRIMARY KEY ("geonameId")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "accounts_userId_idx" ON "accounts"("userId");

-- CreateIndex
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");

-- CreateIndex
CREATE INDEX "clients_panditId_name_idx" ON "clients"("panditId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "birth_records_supersedesId_key" ON "birth_records"("supersedesId");

-- CreateIndex
CREATE INDEX "birth_records_ownerUserId_idx" ON "birth_records"("ownerUserId");

-- CreateIndex
CREATE INDEX "birth_records_clientId_idx" ON "birth_records"("clientId");

-- CreateIndex
CREATE INDEX "charts_birthRecordId_idx" ON "charts"("birthRecordId");

-- CreateIndex
CREATE INDEX "chart_notes_chartId_idx" ON "chart_notes"("chartId");

-- CreateIndex
CREATE INDEX "match_results_ownerUserId_idx" ON "match_results"("ownerUserId");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_defaultPlaceId_fkey" FOREIGN KEY ("defaultPlaceId") REFERENCES "places"("geonameId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pandit_profiles" ADD CONSTRAINT "pandit_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_panditId_fkey" FOREIGN KEY ("panditId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birth_records" ADD CONSTRAINT "birth_records_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birth_records" ADD CONSTRAINT "birth_records_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birth_records" ADD CONSTRAINT "birth_records_geonameId_fkey" FOREIGN KEY ("geonameId") REFERENCES "places"("geonameId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birth_records" ADD CONSTRAINT "birth_records_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "birth_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "charts" ADD CONSTRAINT "charts_birthRecordId_fkey" FOREIGN KEY ("birthRecordId") REFERENCES "birth_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chart_notes" ADD CONSTRAINT "chart_notes_chartId_fkey" FOREIGN KEY ("chartId") REFERENCES "charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chart_notes" ADD CONSTRAINT "chart_notes_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_chartAId_fkey" FOREIGN KEY ("chartAId") REFERENCES "charts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_chartBId_fkey" FOREIGN KEY ("chartBId") REFERENCES "charts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
