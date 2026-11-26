CREATE TABLE "RikiNotificationSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY,
    "enabled" BOOLEAN NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
