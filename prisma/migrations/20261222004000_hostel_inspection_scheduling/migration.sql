CREATE TYPE "HostelScheduleStatus" AS ENUM ('SCHEDULED','COMPLETED','CANCELLED');

CREATE TABLE "HostelInspectionSchedule" (
  "id" TEXT NOT NULL,
  "hostelId" TEXT NOT NULL,
  "inspectorId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" "HostelScheduleStatus" NOT NULL DEFAULT 'SCHEDULED',
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HostelInspectionSchedule_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelInspectionSchedule_hostelId_fkey" FOREIGN KEY ("hostelId") REFERENCES "Hostel"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "HostelInspectionSchedule_hostelId_status_scheduledAt_idx"
  ON "HostelInspectionSchedule"("hostelId","status","scheduledAt");
CREATE INDEX "HostelInspectionSchedule_inspectorId_status_idx"
  ON "HostelInspectionSchedule"("inspectorId","status");

ALTER TABLE "HostelInspection" ADD COLUMN "scheduleId" TEXT;
CREATE UNIQUE INDEX "HostelInspection_scheduleId_key" ON "HostelInspection"("scheduleId");
ALTER TABLE "HostelInspection" ADD CONSTRAINT "HostelInspection_scheduleId_fkey"
  FOREIGN KEY ("scheduleId") REFERENCES "HostelInspectionSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
