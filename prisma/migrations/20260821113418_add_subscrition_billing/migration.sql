-- AlterTable
ALTER TABLE "Operator" ADD COLUMN "phone" TEXT;

-- CreateTable
CREATE TABLE "SubscriptionInvoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operatorId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "amountGnf" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paymentProvider" TEXT NOT NULL,
    "paymentReference" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    CONSTRAINT "SubscriptionInvoice_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "Operator" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionInvoice_paymentReference_key" ON "SubscriptionInvoice"("paymentReference");

-- CreateIndex
CREATE INDEX "SubscriptionInvoice_operatorId_idx" ON "SubscriptionInvoice"("operatorId");
