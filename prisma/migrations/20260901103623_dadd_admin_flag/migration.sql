-- CreateTable
CREATE TABLE "RouterCommand" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "routerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "result" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" DATETIME,
    "completedAt" DATETIME,
    CONSTRAINT "RouterCommand_routerId_fkey" FOREIGN KEY ("routerId") REFERENCES "MikrotikRouter" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MikrotikRouter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "zoneId" TEXT NOT NULL,
    "host" TEXT,
    "apiPort" INTEGER NOT NULL DEFAULT 8728,
    "username" TEXT,
    "encryptedPassword" TEXT,
    "connectionMode" TEXT NOT NULL DEFAULT 'direct',
    "encryptedAgentToken" TEXT,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MikrotikRouter_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_MikrotikRouter" ("apiPort", "connectionMode", "createdAt", "encryptedPassword", "host", "id", "isOnline", "lastSeenAt", "username", "zoneId") SELECT "apiPort", "connectionMode", "createdAt", "encryptedPassword", "host", "id", "isOnline", "lastSeenAt", "username", "zoneId" FROM "MikrotikRouter";
DROP TABLE "MikrotikRouter";
ALTER TABLE "new_MikrotikRouter" RENAME TO "MikrotikRouter";
CREATE UNIQUE INDEX "MikrotikRouter_zoneId_key" ON "MikrotikRouter"("zoneId");
CREATE TABLE "new_Operator" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Operator" ("createdAt", "email", "id", "name", "passwordHash", "phone", "updatedAt") SELECT "createdAt", "email", "id", "name", "passwordHash", "phone", "updatedAt" FROM "Operator";
DROP TABLE "Operator";
ALTER TABLE "new_Operator" RENAME TO "Operator";
CREATE UNIQUE INDEX "Operator_email_key" ON "Operator"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "RouterCommand_routerId_status_idx" ON "RouterCommand"("routerId", "status");
