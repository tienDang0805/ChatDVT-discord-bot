CREATE TABLE "RikiClassMonitor" (
    "channelId" TEXT NOT NULL PRIMARY KEY,
    "initializedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "RikiClassNotice" (
    "channelId" TEXT NOT NULL,
    "classId" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "messageId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("channelId", "classId"),
    CONSTRAINT "RikiClassNotice_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "RikiClassMonitor" ("channelId") ON DELETE CASCADE ON UPDATE CASCADE
);
