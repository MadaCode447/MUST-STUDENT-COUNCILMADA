CREATE TABLE "AuthSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "AuthSession_userId_createdAt_idx" ON "AuthSession"("userId", "createdAt");

-- Preserve every currently authenticated device: its JWT sid matches User.activeSessionId.
INSERT INTO "AuthSession" ("id", "userId", "createdAt")
SELECT "activeSessionId", "id", CURRENT_TIMESTAMP
FROM "User"
WHERE "activeSessionId" IS NOT NULL
ON CONFLICT ("id") DO NOTHING;

-- Keep User.activeSessionId in place for rollback compatibility; do not drop or rewrite it.
