ALTER TABLE "WebsiteEvent" ADD COLUMN "network" TEXT;
ALTER TABLE "WebsiteEvent" ADD COLUMN "classified" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "WebsiteEvent_classified_kind_createdAt_idx" ON "WebsiteEvent"("classified", "kind", "createdAt");
CREATE TABLE "WebsiteVisitorExclusion" ("visitorId" TEXT NOT NULL PRIMARY KEY);
