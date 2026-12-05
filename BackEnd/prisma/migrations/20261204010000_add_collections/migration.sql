CREATE TABLE "Collection" (
  "id" TEXT NOT NULL, "slug" VARCHAR(160) NOT NULL, "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT', "position" INTEGER NOT NULL DEFAULT 0,
  "coverImageUrl" VARCHAR(2048), "seoTitle" VARCHAR(160), "seoDescription" VARCHAR(320), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CollectionTranslation" ("id" TEXT NOT NULL, "collectionId" TEXT NOT NULL, "locale" VARCHAR(5) NOT NULL, "name" VARCHAR(180) NOT NULL, "description" TEXT, CONSTRAINT "CollectionTranslation_pkey" PRIMARY KEY ("id"));
CREATE TABLE "CollectionProduct" ("collectionId" TEXT NOT NULL, "productId" TEXT NOT NULL, "position" INTEGER NOT NULL DEFAULT 0, CONSTRAINT "CollectionProduct_pkey" PRIMARY KEY ("collectionId","productId"));
CREATE UNIQUE INDEX "Collection_slug_key" ON "Collection"("slug");
CREATE UNIQUE INDEX "CollectionTranslation_collectionId_locale_key" ON "CollectionTranslation"("collectionId","locale");
CREATE INDEX "Collection_status_position_idx" ON "Collection"("status","position");
CREATE INDEX "CollectionProduct_productId_idx" ON "CollectionProduct"("productId");
ALTER TABLE "CollectionTranslation" ADD CONSTRAINT "CollectionTranslation_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CollectionProduct" ADD CONSTRAINT "CollectionProduct_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CollectionProduct" ADD CONSTRAINT "CollectionProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
