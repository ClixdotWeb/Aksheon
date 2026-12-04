-- DropIndex
DROP INDEX "Coupon_code_key";

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "custom" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "stage" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "stageAt" DATETIME;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Coupon";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Review";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "EarlyOrderRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT,
    "slug" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "neededBy" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "reply" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Enquiry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "about" TEXT NOT NULL DEFAULT 'other',
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "city" TEXT,
    "preferredDate" TEXT,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Enquiry" ("createdAt", "email", "id", "message", "name", "notes", "phone", "status", "subject") SELECT "createdAt", "email", "id", "message", "name", "notes", "phone", "status", "subject" FROM "Enquiry";
DROP TABLE "Enquiry";
ALTER TABLE "new_Enquiry" RENAME TO "Enquiry";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "EarlyOrderRequest_status_idx" ON "EarlyOrderRequest"("status");

