-- Create semester snapshots and associate elections with the roster used for eligibility.
CREATE TABLE "StudentSemester" (
  "id" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP(3),
  "isCurrent" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "StudentSemester_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "StudentSemesterStudent" (
  "id" TEXT NOT NULL,
  "semesterId" TEXT NOT NULL,
  "regNumber" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "faculty" TEXT NOT NULL,
  "programme" TEXT NOT NULL,
  CONSTRAINT "StudentSemesterStudent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StudentSemester_label_key" ON "StudentSemester"("label");
CREATE INDEX "StudentSemester_isCurrent_idx" ON "StudentSemester"("isCurrent");
CREATE UNIQUE INDEX "StudentSemesterStudent_semesterId_regNumber_key" ON "StudentSemesterStudent"("semesterId", "regNumber");
CREATE INDEX "StudentSemesterStudent_regNumber_idx" ON "StudentSemesterStudent"("regNumber");
ALTER TABLE "StudentSemesterStudent" ADD CONSTRAINT "StudentSemesterStudent_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "StudentSemester"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Election" ADD COLUMN "semesterId" TEXT;
ALTER TABLE "Election" ADD CONSTRAINT "Election_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "StudentSemester"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce at most one active semester, including concurrent administrator uploads.
CREATE UNIQUE INDEX "StudentSemester_single_current_idx" ON "StudentSemester" ("isCurrent") WHERE "isCurrent" = true;
