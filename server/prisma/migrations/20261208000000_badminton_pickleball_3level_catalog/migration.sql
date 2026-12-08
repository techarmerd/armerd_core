-- 3-Level Equipment Taxonomy (Level 1 Sport -> Level 2 Subcategory + Level 3 Spec Schema -> Level 4 Club Categories & Venue Products)
-- Focused on Badminton & Pickleball Retail POS + Online Store + Stringing.

-- 1. Level 1: Sports
CREATE TABLE "admin"."Sport" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Sport_slug_key" ON "admin"."Sport"("slug");
CREATE UNIQUE INDEX "Sport_name_key" ON "admin"."Sport"("name");

-- 2. Level 2: Upgrade admin.CategoryTemplate with sport FK, slug, sortOrder, active, stringing default
ALTER TABLE "admin"."CategoryTemplate"
    ADD COLUMN "sportId" TEXT,
    ADD COLUMN "slug" TEXT,
    ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "allowStringingDefault" BOOLEAN NOT NULL DEFAULT false;

-- Backfill slug safely for any pre-existing template rows before adding NOT NULL / unique constraints
UPDATE "admin"."CategoryTemplate"
SET "slug" = TRIM(BOTH '-' FROM regexp_replace(lower("name"), '[^a-z0-9]+', '-', 'g'))
WHERE "slug" IS NULL;

ALTER TABLE "admin"."CategoryTemplate" ALTER COLUMN "slug" SET NOT NULL;

CREATE UNIQUE INDEX "CategoryTemplate_sport_slug_key" ON "admin"."CategoryTemplate"("sport", "slug");
CREATE UNIQUE INDEX "CategoryTemplate_sport_name_key" ON "admin"."CategoryTemplate"("sport", "name");

ALTER TABLE "admin"."CategoryTemplate"
    ADD CONSTRAINT "CategoryTemplate_sportId_fkey"
    FOREIGN KEY ("sportId") REFERENCES "admin"."Sport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Level 2 (Per-Venue): Custom & inherited subcategories per club
CREATE TABLE "club"."ClubCategory" (
    "id" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "sport" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "templateId" TEXT,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClubCategory_clubId_sport_slug_key" ON "club"."ClubCategory"("clubId", "sport", "slug");
CREATE UNIQUE INDEX "ClubCategory_clubId_sport_name_key" ON "club"."ClubCategory"("clubId", "sport", "name");
CREATE INDEX "ClubCategory_clubId_active_idx" ON "club"."ClubCategory"("clubId", "active");

ALTER TABLE "club"."ClubCategory"
    ADD CONSTRAINT "ClubCategory_clubId_fkey"
    FOREIGN KEY ("clubId") REFERENCES "club"."Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "club"."ClubCategory"
    ADD CONSTRAINT "ClubCategory_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "admin"."CategoryTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Master Catalogue: Link to Level 1 Sport, Level 2 CategoryTemplate, and structured model
ALTER TABLE "admin"."CatalogItem"
    ADD COLUMN "sportId" TEXT,
    ADD COLUMN "templateId" TEXT,
    ADD COLUMN "model" TEXT;

CREATE INDEX "CatalogItem_sportId_templateId_idx" ON "admin"."CatalogItem"("sportId", "templateId");

ALTER TABLE "admin"."CatalogItem"
    ADD CONSTRAINT "CatalogItem_sportId_fkey"
    FOREIGN KEY ("sportId") REFERENCES "admin"."Sport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "admin"."CatalogItem"
    ADD CONSTRAINT "CatalogItem_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "admin"."CategoryTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Venue Product: Link to ClubCategory & CatalogItem, add explicit model & POS availability flag
ALTER TABLE "club"."Product"
    ADD COLUMN "clubCategoryId" TEXT,
    ADD COLUMN "catalogItemId" TEXT,
    ADD COLUMN "model" TEXT,
    ADD COLUMN "sellPos" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "Product_clubId_sport_category_idx" ON "club"."Product"("clubId", "sport", "category");
CREATE INDEX "Product_catalogItemId_idx" ON "club"."Product"("catalogItemId");

ALTER TABLE "club"."Product"
    ADD CONSTRAINT "Product_clubCategoryId_fkey"
    FOREIGN KEY ("clubCategoryId") REFERENCES "club"."ClubCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "club"."Product"
    ADD CONSTRAINT "Product_catalogItemId_fkey"
    FOREIGN KEY ("catalogItemId") REFERENCES "admin"."CatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
