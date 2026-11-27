CREATE TABLE "WebsiteEvent" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "kind" TEXT NOT NULL,
  "path" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "visitorId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "version" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "WebsiteEvent_createdAt_idx" ON "WebsiteEvent"("createdAt");
CREATE INDEX "WebsiteEvent_kind_createdAt_idx" ON "WebsiteEvent"("kind", "createdAt");

CREATE TABLE "AdminActivity" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "action" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AdminActivity_createdAt_idx" ON "AdminActivity"("createdAt");
