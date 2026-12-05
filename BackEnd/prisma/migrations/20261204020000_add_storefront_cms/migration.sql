CREATE TYPE "CmsStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TABLE "CmsSection" (
  "id" TEXT NOT NULL, "key" VARCHAR(120) NOT NULL, "status" "CmsStatus" NOT NULL DEFAULT 'DRAFT', "visible" BOOLEAN NOT NULL DEFAULT true, "position" INTEGER NOT NULL DEFAULT 0,
  "imageUrl" VARCHAR(2048), "seoTitle" VARCHAR(160), "seoDescription" VARCHAR(320), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CmsSection_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CmsSectionTranslation" (
  "id" TEXT NOT NULL, "sectionId" TEXT NOT NULL, "locale" VARCHAR(5) NOT NULL, "heading" VARCHAR(400), "body" TEXT, "ctaLabel" VARCHAR(160), "ctaHref" VARCHAR(2048), "payload" JSONB,
  CONSTRAINT "CmsSectionTranslation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CmsSection_key_key" ON "CmsSection"("key");
CREATE UNIQUE INDEX "CmsSectionTranslation_sectionId_locale_key" ON "CmsSectionTranslation"("sectionId", "locale");
CREATE INDEX "CmsSection_status_visible_position_idx" ON "CmsSection"("status", "visible", "position");
ALTER TABLE "CmsSectionTranslation" ADD CONSTRAINT "CmsSectionTranslation_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "CmsSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
