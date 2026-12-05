CREATE TYPE "PromotionTarget" AS ENUM ('PRODUCT', 'VARIANT');

CREATE TABLE "ProductPromotion" (
  "id" TEXT NOT NULL,
  "target" "PromotionTarget" NOT NULL,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  "type" "DiscountType" NOT NULL,
  "amount" INTEGER NOT NULL,
  "startsAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductPromotion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProductPromotion_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProductPromotion_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProductPromotion_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "ProductPromotion_percentage_check" CHECK ("type" <> 'PERCENTAGE' OR "amount" <= 100),
  CONSTRAINT "ProductPromotion_target_check" CHECK (("target" = 'PRODUCT' AND "variantId" IS NULL) OR ("target" = 'VARIANT' AND "variantId" IS NOT NULL)),
  CONSTRAINT "ProductPromotion_schedule_check" CHECK ("expiresAt" IS NULL OR "startsAt" IS NULL OR "expiresAt" > "startsAt")
);
CREATE INDEX "ProductPromotion_productId_isActive_startsAt_expiresAt_idx" ON "ProductPromotion"("productId", "isActive", "startsAt", "expiresAt");
CREATE INDEX "ProductPromotion_variantId_isActive_startsAt_expiresAt_idx" ON "ProductPromotion"("variantId", "isActive", "startsAt", "expiresAt");
