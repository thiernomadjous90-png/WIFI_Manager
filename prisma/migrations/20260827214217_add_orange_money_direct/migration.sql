-- AlterTable
ALTER TABLE "SubscriptionInvoice" ADD COLUMN "providerPaymentToken" TEXT;

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN "providerPaymentToken" TEXT;
