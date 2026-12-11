-- Additive MUST Lost & Found feature. Existing application tables are untouched.
CREATE TYPE "LostFoundType" AS ENUM ('LOST', 'FOUND');
CREATE TYPE "LostFoundCategory" AS ENUM ('PHONE', 'LAPTOP', 'WALLET', 'ID_CARD', 'STUDENT_ID', 'BOOKS', 'KEYS', 'BAGS', 'CLOTHING', 'ELECTRONICS', 'OTHER');
CREATE TYPE "LostFoundStatus" AS ENUM ('PENDING', 'REJECTED', 'LOST', 'FOUND', 'CLAIMED', 'RETURNED');
CREATE TYPE "LostFoundClaimStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

CREATE TABLE "LostFoundReport" (
  "id" TEXT NOT NULL,
  "type" "LostFoundType" NOT NULL,
  "title" TEXT NOT NULL,
  "category" "LostFoundCategory" NOT NULL,
  "description" TEXT NOT NULL,
  "photoUrl" TEXT,
  "location" TEXT NOT NULL,
  "itemDate" TIMESTAMP(3) NOT NULL,
  "reporterId" TEXT,
  "reporterName" TEXT NOT NULL,
  "reporterContact" TEXT NOT NULL,
  "collectionStatus" TEXT,
  "status" "LostFoundStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "returnedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LostFoundReport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LostFoundClaim" (
  "id" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "claimantId" TEXT,
  "name" TEXT NOT NULL,
  "studentId" TEXT,
  "contact" TEXT NOT NULL,
  "proof" TEXT NOT NULL,
  "status" "LostFoundClaimStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LostFoundClaim_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LostFoundReport_status_createdAt_idx" ON "LostFoundReport"("status", "createdAt");
CREATE INDEX "LostFoundReport_type_category_status_idx" ON "LostFoundReport"("type", "category", "status");
CREATE INDEX "LostFoundReport_location_idx" ON "LostFoundReport"("location");
CREATE INDEX "LostFoundReport_reporterId_createdAt_idx" ON "LostFoundReport"("reporterId", "createdAt");
CREATE UNIQUE INDEX "LostFoundClaim_reportId_claimantId_key" ON "LostFoundClaim"("reportId", "claimantId");
CREATE INDEX "LostFoundClaim_status_createdAt_idx" ON "LostFoundClaim"("status", "createdAt");
CREATE INDEX "LostFoundClaim_claimantId_createdAt_idx" ON "LostFoundClaim"("claimantId", "createdAt");

ALTER TABLE "LostFoundReport" ADD CONSTRAINT "LostFoundReport_reporterId_fkey"
  FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LostFoundClaim" ADD CONSTRAINT "LostFoundClaim_reportId_fkey"
  FOREIGN KEY ("reportId") REFERENCES "LostFoundReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LostFoundClaim" ADD CONSTRAINT "LostFoundClaim_claimantId_fkey"
  FOREIGN KEY ("claimantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
