CREATE TABLE "SavedStudent" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "nickname" VARCHAR(60) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SavedStudent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SavedStudent_ownerId_studentId_key" ON "SavedStudent"("ownerId", "studentId");
CREATE INDEX "SavedStudent_ownerId_createdAt_idx" ON "SavedStudent"("ownerId", "createdAt");
CREATE INDEX "SavedStudent_studentId_idx" ON "SavedStudent"("studentId");