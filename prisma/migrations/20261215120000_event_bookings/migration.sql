-- CreateTable
CREATE TABLE "EventBooking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "event" TEXT NOT NULL,
    "eventDate" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "address" TEXT,
    "stylistSlug" TEXT,
    "artistSlug" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "budget" TEXT,
    "brief" TEXT,
    "quote" INTEGER,
    "advance" INTEGER,
    "quoteNote" TEXT,
    "quotedAt" DATETIME,
    "acceptedAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "EventBooking_code_key" ON "EventBooking"("code");

-- CreateIndex
CREATE INDEX "EventBooking_eventDate_idx" ON "EventBooking"("eventDate");

-- CreateIndex
CREATE INDEX "EventBooking_status_idx" ON "EventBooking"("status");
