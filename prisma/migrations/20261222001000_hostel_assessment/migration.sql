-- MUST SRC Hostel Assessment & Accommodation Guide: additive tables only
CREATE TYPE "HostelStatus" AS ENUM ('PENDING_VERIFICATION','REGISTERED','ACTIVE','INACTIVE','SUSPENDED','ARCHIVED');
CREATE TYPE "HostelInspectionStatus" AS ENUM ('DRAFT','SUBMITTED','APPROVED','REJECTED');
CREATE TYPE "HostelSurveyStatus" AS ENUM ('DRAFT','OPEN','CLOSED');
CREATE TYPE "HostelComplaintStatus" AS ENUM ('RECEIVED','UNDER_REVIEW','ACTION_REQUIRED','RESOLVED','CLOSED');

CREATE TABLE "Hostel" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT NOT NULL DEFAULT '',
  "location" TEXT NOT NULL, "distanceKm" DOUBLE PRECISION, "contactName" TEXT,
  "contactPhone" TEXT, "contactEmail" TEXT, "contactApproved" BOOLEAN NOT NULL DEFAULT false,
  "monthlyRentMin" DECIMAL(12,2), "monthlyRentMax" DECIMAL(12,2),
  "paymentArrangement" TEXT NOT NULL DEFAULT '', "roomTypes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "facilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "waterAvailable" BOOLEAN,
  "electricityAvailable" BOOLEAN, "internetAvailable" BOOLEAN,
  "securityDetails" TEXT NOT NULL DEFAULT '', "sanitationDetails" TEXT NOT NULL DEFAULT '',
  "photoUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "status" "HostelStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "submittedById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Hostel_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Hostel_status_location_idx" ON "Hostel"("status","location");
CREATE INDEX "Hostel_createdAt_idx" ON "Hostel"("createdAt");

CREATE TABLE "HostelInspection" (
  "id" TEXT NOT NULL, "hostelId" TEXT NOT NULL, "inspectorId" TEXT NOT NULL,
  "inspectedAt" TIMESTAMP(3) NOT NULL, "validUntil" TIMESTAMP(3),
  "status" "HostelInspectionStatus" NOT NULL DEFAULT 'DRAFT',
  "securityScore" INTEGER NOT NULL, "sanitationScore" INTEGER NOT NULL,
  "waterScore" INTEGER NOT NULL, "electricityScore" INTEGER NOT NULL,
  "roomConditionScore" INTEGER NOT NULL, "internetScore" INTEGER NOT NULL,
  "affordabilityScore" INTEGER NOT NULL, "managementScore" INTEGER NOT NULL,
  "notes" TEXT NOT NULL DEFAULT '', "evidenceUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "seriousSafetyConcern" BOOLEAN NOT NULL DEFAULT false, "reviewNote" TEXT,
  "approvedById" TEXT, "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HostelInspection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelInspection_hostelId_fkey" FOREIGN KEY ("hostelId") REFERENCES "Hostel"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HostelInspection_scores_check" CHECK (
    "securityScore" BETWEEN 1 AND 10 AND "sanitationScore" BETWEEN 1 AND 10 AND
    "waterScore" BETWEEN 1 AND 10 AND "electricityScore" BETWEEN 1 AND 10 AND
    "roomConditionScore" BETWEEN 1 AND 10 AND "internetScore" BETWEEN 1 AND 10 AND
    "affordabilityScore" BETWEEN 1 AND 10 AND "managementScore" BETWEEN 1 AND 10
  )
);
CREATE INDEX "HostelInspection_hostelId_status_inspectedAt_idx" ON "HostelInspection"("hostelId","status","inspectedAt");
CREATE INDEX "HostelInspection_validUntil_idx" ON "HostelInspection"("validUntil");

CREATE TABLE "HostelSurveyPeriod" (
  "id" TEXT NOT NULL, "hostelId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "opensAt" TIMESTAMP(3) NOT NULL, "closesAt" TIMESTAMP(3) NOT NULL,
  "status" "HostelSurveyStatus" NOT NULL DEFAULT 'DRAFT',
  "minResponses" INTEGER NOT NULL DEFAULT 5, "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HostelSurveyPeriod_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelSurveyPeriod_hostelId_fkey" FOREIGN KEY ("hostelId") REFERENCES "Hostel"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HostelSurveyPeriod_dates_check" CHECK ("closesAt" > "opensAt"),
  CONSTRAINT "HostelSurveyPeriod_minResponses_check" CHECK ("minResponses" >= 3)
);
CREATE INDEX "HostelSurveyPeriod_hostelId_status_opensAt_closesAt_idx" ON "HostelSurveyPeriod"("hostelId","status","opensAt","closesAt");

CREATE TABLE "HostelSurveyResponse" (
  "id" TEXT NOT NULL, "periodId" TEXT NOT NULL, "studentId" TEXT NOT NULL,
  "security" INTEGER NOT NULL, "cleanliness" INTEGER NOT NULL, "water" INTEGER NOT NULL,
  "electricity" INTEGER NOT NULL, "bathrooms" INTEGER NOT NULL, "roomCondition" INTEGER NOT NULL,
  "internet" INTEGER NOT NULL, "affordability" INTEGER NOT NULL, "management" INTEGER NOT NULL,
  "recommend" INTEGER NOT NULL, "feedback" TEXT NOT NULL DEFAULT '',
  "moderated" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HostelSurveyResponse_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelSurveyResponse_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "HostelSurveyPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HostelSurveyResponse_one_per_student_period_key" UNIQUE ("periodId","studentId"),
  CONSTRAINT "HostelSurveyResponse_scores_check" CHECK (
    "security" BETWEEN 1 AND 5 AND "cleanliness" BETWEEN 1 AND 5 AND "water" BETWEEN 1 AND 5 AND
    "electricity" BETWEEN 1 AND 5 AND "bathrooms" BETWEEN 1 AND 5 AND "roomCondition" BETWEEN 1 AND 5 AND
    "internet" BETWEEN 1 AND 5 AND "affordability" BETWEEN 1 AND 5 AND "management" BETWEEN 1 AND 5 AND "recommend" BETWEEN 1 AND 5
  )
);
CREATE INDEX "HostelSurveyResponse_periodId_createdAt_idx" ON "HostelSurveyResponse"("periodId","createdAt");

CREATE TABLE "HostelComplaint" (
  "id" TEXT NOT NULL, "hostelId" TEXT NOT NULL, "reporterId" TEXT,
  "category" TEXT NOT NULL, "description" TEXT NOT NULL,
  "confidential" BOOLEAN NOT NULL DEFAULT true, "urgent" BOOLEAN NOT NULL DEFAULT false,
  "status" "HostelComplaintStatus" NOT NULL DEFAULT 'RECEIVED',
  "assignedToId" TEXT, "resolutionNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HostelComplaint_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelComplaint_hostelId_fkey" FOREIGN KEY ("hostelId") REFERENCES "Hostel"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "HostelComplaint_hostelId_status_createdAt_idx" ON "HostelComplaint"("hostelId","status","createdAt");
CREATE INDEX "HostelComplaint_reporterId_idx" ON "HostelComplaint"("reporterId");
CREATE INDEX "HostelComplaint_urgent_status_idx" ON "HostelComplaint"("urgent","status");
