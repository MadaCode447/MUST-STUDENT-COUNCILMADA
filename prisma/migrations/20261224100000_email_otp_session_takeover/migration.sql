ALTER TYPE "TokenType" ADD VALUE 'SESSION_TAKEOVER';
ALTER TABLE "EmailToken" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EmailToken" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- Clear legacy sessions because their JWTs still have the old one-hour expiry.
UPDATE "User" SET "activeSessionId" = NULL;
ALTER TABLE "User" DROP COLUMN "activeSessionExpiresAt";
