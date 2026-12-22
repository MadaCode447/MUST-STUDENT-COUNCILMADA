CREATE TABLE "HostelSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "inspectionValidityMonths" INTEGER NOT NULL DEFAULT 6,
  "minSurveyResponses" INTEGER NOT NULL DEFAULT 5,
  "highlyRecommendedThreshold" INTEGER NOT NULL DEFAULT 85,
  "recommendedThreshold" INTEGER NOT NULL DEFAULT 70,
  "conditionalThreshold" INTEGER NOT NULL DEFAULT 50,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HostelSettings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelSettings_validity_check" CHECK ("inspectionValidityMonths" BETWEEN 1 AND 24),
  CONSTRAINT "HostelSettings_responses_check" CHECK ("minSurveyResponses" BETWEEN 3 AND 500),
  CONSTRAINT "HostelSettings_thresholds_check" CHECK (
    "highlyRecommendedThreshold" BETWEEN 1 AND 100 AND
    "recommendedThreshold" BETWEEN 1 AND 99 AND
    "conditionalThreshold" BETWEEN 0 AND 98 AND
    "highlyRecommendedThreshold" > "recommendedThreshold" AND
    "recommendedThreshold" > "conditionalThreshold"
  )
);
INSERT INTO "HostelSettings" ("id","updatedAt") VALUES ('default', CURRENT_TIMESTAMP);
