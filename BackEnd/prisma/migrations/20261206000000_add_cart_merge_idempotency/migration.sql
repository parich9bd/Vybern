CREATE TABLE "CartMerge" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "guestCartId" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CartMerge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CartMerge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CartMerge_userId_guestCartId_key" ON "CartMerge"("userId", "guestCartId");
