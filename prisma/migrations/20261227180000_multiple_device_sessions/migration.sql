CREATE TABLE "AuthSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "AuthSession_userId_createdAt_idx" ON "AuthSession"("userId", "createdAt");

-- Preserve currently authenticated devices by migrating their existing session IDs.
INSERT INTO "AuthSession" ("id", "userId", "createdAt")
SELECT "activeSessionId", "id", CURRENT_TIMESTAMP
FROM "User"
WHERE "activeSessionId" IS NOT NULL
ON CONFLICT ("id") DO NOTHING;

-- User.activeSessionId is intentionally retained for backward compatibility.
