CREATE TYPE "AcademicCaseStatus" AS ENUM ('SUBMITTED','RECEIVED','UNDER_REVIEW','FOLLOW_UP','AWAITING_STUDENT','ESCALATED','RESOLVED','CLOSED');
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ACADEMIC_AFFAIRS_DIRECTOR';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ACADEMIC_AFFAIRS_OFFICER';
CREATE TABLE "AcademicCategory" ("id" TEXT NOT NULL,"name" TEXT NOT NULL,"isActive" BOOLEAN NOT NULL DEFAULT true,"sortOrder" INTEGER NOT NULL DEFAULT 100,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "AcademicCategory_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "AcademicCategory_name_key" ON "AcademicCategory"("name");
CREATE TABLE "AcademicCase" ("id" TEXT NOT NULL,"reference" TEXT NOT NULL,"studentId" TEXT NOT NULL,"studentName" TEXT NOT NULL,"registrationNumber" TEXT NOT NULL,"studentEmail" TEXT NOT NULL,"programme" TEXT,"yearOfStudy" INTEGER,"categoryId" TEXT,"categoryName" TEXT NOT NULL,"moduleName" TEXT,"moduleCode" TEXT,"academicPeriod" TEXT,"examinationPeriod" TEXT,"description" TEXT NOT NULL,"firstNoticedAt" TIMESTAMP(3),"evidenceUrl" TEXT,"status" "AcademicCaseStatus" NOT NULL DEFAULT 'SUBMITTED',"assignedToId" TEXT,"resolvedAt" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "AcademicCase_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "AcademicCase_reference_key" ON "AcademicCase"("reference");
CREATE INDEX "AcademicCase_studentId_createdAt_idx" ON "AcademicCase"("studentId","createdAt");
CREATE INDEX "AcademicCase_registrationNumber_idx" ON "AcademicCase"("registrationNumber");
CREATE INDEX "AcademicCase_status_createdAt_idx" ON "AcademicCase"("status","createdAt");
CREATE INDEX "AcademicCase_categoryId_idx" ON "AcademicCase"("categoryId");
CREATE INDEX "AcademicCase_assignedToId_idx" ON "AcademicCase"("assignedToId");
ALTER TABLE "AcademicCase" ADD CONSTRAINT "AcademicCase_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AcademicCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "AcademicCaseUpdate" ("id" TEXT NOT NULL,"caseId" TEXT NOT NULL,"authorId" TEXT NOT NULL,"kind" TEXT NOT NULL,"message" TEXT NOT NULL,"attachmentUrl" TEXT,"visibleToStudent" BOOLEAN NOT NULL DEFAULT true,"fromStatus" "AcademicCaseStatus","toStatus" "AcademicCaseStatus","createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "AcademicCaseUpdate_pkey" PRIMARY KEY ("id"));
CREATE INDEX "AcademicCaseUpdate_caseId_createdAt_idx" ON "AcademicCaseUpdate"("caseId","createdAt");
ALTER TABLE "AcademicCaseUpdate" ADD CONSTRAINT "AcademicCaseUpdate_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "AcademicCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "AcademicFollowUp" ("id" TEXT NOT NULL,"caseId" TEXT NOT NULL,"officeContacted" TEXT NOT NULL,"followedUpAt" TIMESTAMP(3) NOT NULL,"response" TEXT NOT NULL,"actionTaken" TEXT NOT NULL,"nextFollowUpAt" TIMESTAMP(3),"recordedById" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "AcademicFollowUp_pkey" PRIMARY KEY ("id"));
CREATE INDEX "AcademicFollowUp_caseId_followedUpAt_idx" ON "AcademicFollowUp"("caseId","followedUpAt");
ALTER TABLE "AcademicFollowUp" ADD CONSTRAINT "AcademicFollowUp_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "AcademicCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "AcademicCaseCounter" ("id" TEXT NOT NULL,"value" INTEGER NOT NULL DEFAULT 0,CONSTRAINT "AcademicCaseCounter_pkey" PRIMARY KEY ("id"));
INSERT INTO "AcademicCategory" ("id","name","sortOrder") VALUES
('acad_missing_grades','Missing examination grades',10),('acad_incorrect_results','Incorrect examination results',20),('acad_sup','Supplementary examinations (SUP)',30),('acad_carry_over','Carry-over modules',40),('acad_missing_records','Missing examination records',50),('acad_registration','Academic registration problems',60),('acad_timetable','Examination timetable concerns',70),('acad_module','Course or module-related challenges',80),('acad_progression','Academic progression issues',90),('acad_other','Other academic complaints',100);

CREATE TABLE "AcademicSettings" ("id" TEXT NOT NULL DEFAULT 'default',"enabled" BOOLEAN NOT NULL DEFAULT true,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "AcademicSettings_pkey" PRIMARY KEY ("id"));
INSERT INTO "AcademicSettings" ("id","enabled","updatedAt") VALUES ('default',true,CURRENT_TIMESTAMP);
