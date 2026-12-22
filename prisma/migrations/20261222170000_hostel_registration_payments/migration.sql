ALTER TABLE "HostelSettings"
  ADD COLUMN "registrationFee" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "registrationFeeEnabled" BOOLEAN NOT NULL DEFAULT false;
CREATE TYPE "HostelRegistrationPaymentStatus" AS ENUM ('PENDING','PAID','FAILED');
CREATE TABLE "HostelRegistrationPayment" (
  "id" TEXT NOT NULL, "hostelId" TEXT NOT NULL, "amount" DECIMAL(14,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'MWK', "status" "HostelRegistrationPaymentStatus" NOT NULL DEFAULT 'PENDING',
  "txRef" TEXT NOT NULL, "providerRef" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "paidAt" TIMESTAMP(3), CONSTRAINT "HostelRegistrationPayment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HostelRegistrationPayment_txRef_key" UNIQUE ("txRef"),
  CONSTRAINT "HostelRegistrationPayment_hostelId_fkey" FOREIGN KEY ("hostelId") REFERENCES "Hostel"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HostelRegistrationPayment_amount_check" CHECK ("amount" >= 500)
);
CREATE INDEX "HostelRegistrationPayment_hostelId_status_idx" ON "HostelRegistrationPayment"("hostelId","status");
