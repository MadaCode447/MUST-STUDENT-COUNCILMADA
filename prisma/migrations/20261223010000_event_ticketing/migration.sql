CREATE TYPE "TicketType" AS ENUM ('SINGLE', 'COUPLE');
CREATE TYPE "TicketOrderStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED');
CREATE TYPE "TicketSalesChannel" AS ENUM ('ONLINE', 'PHYSICAL');

CREATE TABLE "TicketCategory" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "type" "TicketType" NOT NULL,
  "price" DECIMAL(14,2) NOT NULL,
  "quantity" INTEGER NOT NULL,
  "sold" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TicketCategory_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TicketOrder" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "userId" TEXT,
  "buyerName" TEXT NOT NULL,
  "buyerEmail" TEXT NOT NULL,
  "buyerPhone" TEXT,
  "quantity" INTEGER NOT NULL,
  "unitPrice" DECIMAL(14,2) NOT NULL,
  "total" DECIMAL(14,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'MWK',
  "status" "TicketOrderStatus" NOT NULL DEFAULT 'PENDING',
  "channel" "TicketSalesChannel" NOT NULL DEFAULT 'ONLINE',
  "txRef" TEXT NOT NULL,
  "providerRef" TEXT,
  "sellerId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "paidAt" TIMESTAMP(3),
  CONSTRAINT "TicketOrder_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventTicket" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "admissionCount" INTEGER NOT NULL DEFAULT 1,
  "scannedAt" TIMESTAMP(3),
  "scannedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EventTicket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TicketCategory_eventId_type_key" ON "TicketCategory"("eventId", "type");
CREATE INDEX "TicketCategory_eventId_active_idx" ON "TicketCategory"("eventId", "active");
CREATE UNIQUE INDEX "TicketOrder_txRef_key" ON "TicketOrder"("txRef");
CREATE INDEX "TicketOrder_eventId_status_idx" ON "TicketOrder"("eventId", "status");
CREATE INDEX "TicketOrder_buyerEmail_idx" ON "TicketOrder"("buyerEmail");
CREATE UNIQUE INDEX "EventTicket_code_key" ON "EventTicket"("code");
CREATE INDEX "EventTicket_orderId_idx" ON "EventTicket"("orderId");
ALTER TABLE "TicketCategory" ADD CONSTRAINT "TicketCategory_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketOrder" ADD CONSTRAINT "TicketOrder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TicketOrder" ADD CONSTRAINT "TicketOrder_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TicketCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TicketOrder" ADD CONSTRAINT "TicketOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EventTicket" ADD CONSTRAINT "EventTicket_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "TicketOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
