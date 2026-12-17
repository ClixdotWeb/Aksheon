-- CreateTable
CREATE TABLE "Consultation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "mode" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 45,
    "timeZone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "occasion" TEXT NOT NULL,
    "eventDate" TEXT,
    "budget" TEXT,
    "size" TEXT,
    "preferences" TEXT,
    "references" TEXT,
    "stylistSlug" TEXT,
    "meetingUrl" TEXT,
    "editSlugs" TEXT,
    "editNote" TEXT,
    "notes" TEXT,
    "followUpOf" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Consultation_code_key" ON "Consultation"("code");

-- CreateIndex
CREATE INDEX "Consultation_startsAt_idx" ON "Consultation"("startsAt");
