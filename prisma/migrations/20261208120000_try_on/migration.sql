-- AlterTable
ALTER TABLE "Variant" ADD COLUMN "tryOnImage" TEXT;

-- CreateTable
CREATE TABLE "TryOnJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitor" TEXT NOT NULL,
    "personHash" TEXT NOT NULL,
    "garmentKey" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "preset" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL,
    "result" TEXT,
    "colourDelta" REAL,
    "retried" BOOLEAN NOT NULL DEFAULT false,
    "charged" BOOLEAN NOT NULL DEFAULT true,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "TryOnJob_personHash_garmentKey_idx" ON "TryOnJob"("personHash", "garmentKey");

-- CreateIndex
CREATE INDEX "TryOnJob_visitor_createdAt_idx" ON "TryOnJob"("visitor", "createdAt");

