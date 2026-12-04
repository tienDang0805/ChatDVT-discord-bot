CREATE TABLE "DiscordQuizRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "channelName" TEXT,
    "creatorId" TEXT NOT NULL,
    "creatorName" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "tone" TEXT NOT NULL,
    "timeLimitSecs" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" DATETIME
);

CREATE TABLE "DiscordQuizQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "options" TEXT NOT NULL,
    "correctAnswerIndex" INTEGER NOT NULL,
    "revealedAt" DATETIME,
    CONSTRAINT "DiscordQuizQuestion_runId_fkey" FOREIGN KEY ("runId") REFERENCES "DiscordQuizRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "DiscordQuizAnswer" (
    "questionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "choice" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    PRIMARY KEY ("questionId", "userId"),
    CONSTRAINT "DiscordQuizAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "DiscordQuizQuestion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "DiscordQuizRun_guildId_startedAt_idx" ON "DiscordQuizRun"("guildId", "startedAt");
CREATE INDEX "DiscordQuizRun_status_idx" ON "DiscordQuizRun"("status");
CREATE UNIQUE INDEX "DiscordQuizQuestion_runId_position_key" ON "DiscordQuizQuestion"("runId", "position");
