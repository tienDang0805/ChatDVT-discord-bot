CREATE TABLE "DiscordAiAttempt" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "guildId" TEXT NOT NULL,
    "entryPoint" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "error" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "totalTokens" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "DiscordAiAttempt_createdAt_idx" ON "DiscordAiAttempt"("createdAt");
CREATE INDEX "DiscordAiAttempt_guildId_createdAt_idx" ON "DiscordAiAttempt"("guildId", "createdAt");
