-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RouterCommand" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "routerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "result" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" DATETIME,
    "completedAt" DATETIME,
    CONSTRAINT "RouterCommand_routerId_fkey" FOREIGN KEY ("routerId") REFERENCES "MikrotikRouter" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_RouterCommand" ("completedAt", "createdAt", "dispatchedAt", "id", "payload", "result", "routerId", "status", "type") SELECT "completedAt", "createdAt", "dispatchedAt", "id", "payload", "result", "routerId", "status", "type" FROM "RouterCommand";
DROP TABLE "RouterCommand";
ALTER TABLE "new_RouterCommand" RENAME TO "RouterCommand";
CREATE INDEX "RouterCommand_routerId_status_idx" ON "RouterCommand"("routerId", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
