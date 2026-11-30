ALTER TABLE "WebsiteEvent" ADD COLUMN "campaign" TEXT;
ALTER TABLE "WebsiteEvent" ADD COLUMN "referrerHost" TEXT;

CREATE TABLE "CareerOutcome" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "CareerOutcome_date_idx" ON "CareerOutcome"("date");
