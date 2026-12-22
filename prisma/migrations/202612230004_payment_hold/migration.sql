-- CreateEnum
CREATE TYPE "EscrowStatus" AS ENUM ('HELD', 'RELEASED', 'REFUNDED');


-- AlterTable
ALTER TABLE "QuoteBid" ADD COLUMN     "cancelledAt" TIMESTAMPTZ(3),
ADD COLUMN     "deliveredAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "PaymentHold" (
    "id" TEXT NOT NULL,
    "bidId" TEXT NOT NULL,
    "amount" DECIMAL(30,0) NOT NULL,
    "status" "EscrowStatus" NOT NULL DEFAULT 'HELD',
    "heldAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "disputedAt" TIMESTAMPTZ(3),
    "disputeNote" TEXT,
    "settledAt" TIMESTAMPTZ(3),
    "settledById" TEXT,
    "settleReason" TEXT,

    CONSTRAINT "PaymentHold_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentHold_bidId_idx" ON "PaymentHold"("bidId");

-- CreateIndex
CREATE INDEX "PaymentHold_status_idx" ON "PaymentHold"("status");

-- CreateIndex
CREATE INDEX "PaymentHold_settledById_idx" ON "PaymentHold"("settledById");

-- AddForeignKey
ALTER TABLE "PaymentHold" ADD CONSTRAINT "PaymentHold_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "QuoteBid"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentHold" ADD CONSTRAINT "PaymentHold_settledById_fkey" FOREIGN KEY ("settledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "PaymentHold" ADD CONSTRAINT "hold_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "hold_settled_once" CHECK (("status" = 'HELD') = ("settledAt" IS NULL));
-- A share has at most one payment that is held or released; refunded ones remain as history.
CREATE UNIQUE INDEX "PaymentHold_one_live_per_bid" ON "PaymentHold"("bidId") WHERE "status" <> 'REFUNDED';
-- A settled payment is final and no payment is ever removed.
CREATE FUNCTION protect_payment_hold() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD."status" <> 'HELD' THEN
    RAISE EXCEPTION 'A settled payment cannot change';
  END IF;
  IF NEW."amount" <> OLD."amount" OR NEW."bidId" <> OLD."bidId" THEN
    RAISE EXCEPTION 'A payment cannot change its share or amount';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payment_hold_final BEFORE UPDATE OR DELETE ON "PaymentHold"
  FOR EACH ROW EXECUTE FUNCTION protect_payment_hold();

-- Existing data. The last update of a fully delivered share was its delivery.
UPDATE "QuoteBid" SET "deliveredAt" = "updatedAt"
WHERE "acceptedQuantity" > 0 AND "deliveredQuantity" = "acceptedQuantity";

-- Paid orders: delivered shares were released, the others are held. A workshop
-- already banned gets its undelivered share back to the buyer at once.
INSERT INTO "PaymentHold" ("id", "bidId", "amount", "status", "heldAt", "settledAt", "settledById", "settleReason")
SELECT 'legacy-' || b."id", b."id", b."unitPrice" * b."acceptedQuantity", s.status, q."mockPaidAt",
  CASE WHEN s.status <> 'HELD' THEN CURRENT_TIMESTAMP END,
  CASE WHEN s.status = 'RELEASED' THEN q."buyerId" END,
  CASE s.status WHEN 'RELEASED' THEN 'Đã giao trước khi có giữ tiền trung gian'
    WHEN 'REFUNDED' THEN 'Xưởng không còn hoạt động' END
FROM "QuoteBid" b
JOIN "QuoteRequest" q ON q."id" = b."requestId"
JOIN "ArtisanProfile" a ON a."id" = b."artisanId"
CROSS JOIN LATERAL (SELECT (CASE
    WHEN b."deliveredQuantity" = b."acceptedQuantity" THEN 'RELEASED'
    WHEN a."approval" = 'BANNED' THEN 'REFUNDED'
    ELSE 'HELD' END)::"EscrowStatus" AS status) s
WHERE q."mockPaidAt" IS NOT NULL AND b."acceptedQuantity" > 0;

UPDATE "QuoteBid" b SET "cancelledAt" = CURRENT_TIMESTAMP
FROM "ArtisanProfile" a, "QuoteRequest" q
WHERE a."id" = b."artisanId" AND q."id" = b."requestId" AND a."approval" = 'BANNED'
  AND b."acceptedQuantity" > 0 AND b."deliveredQuantity" < b."acceptedQuantity"
  AND q."state" IN ('BUYER_ACCEPTED', 'IN_PRODUCTION');

UPDATE "QuoteRequest" q SET "version" = q."version" + 1, "state" = (CASE
    WHEN NOT EXISTS (SELECT FROM "QuoteBid" b WHERE b."requestId" = q."id"
      AND b."acceptedQuantity" > 0 AND b."cancelledAt" IS NULL) THEN 'CANCELLED'
    WHEN NOT EXISTS (SELECT FROM "QuoteBid" b WHERE b."requestId" = q."id"
      AND b."cancelledAt" IS NULL AND b."deliveredQuantity" < b."acceptedQuantity") THEN 'DELIVERED'
    ELSE q."state"::text END)::"QuoteState"
WHERE EXISTS (SELECT FROM "QuoteBid" b WHERE b."requestId" = q."id" AND b."cancelledAt" IS NOT NULL);

DO $$ BEGIN
  IF EXISTS (SELECT FROM "QuoteRequest" q WHERE coalesce(q."mockPaidAmount", 0) <>
    (SELECT coalesce(sum(h."amount"), 0) FROM "PaymentHold" h
      JOIN "QuoteBid" b ON b."id" = h."bidId" WHERE b."requestId" = q."id")) THEN
    RAISE EXCEPTION 'Payments do not add up to what an order paid';
  END IF;
END $$;
