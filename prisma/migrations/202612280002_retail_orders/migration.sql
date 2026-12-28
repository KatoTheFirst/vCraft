-- CreateEnum
CREATE TYPE "RetailState" AS ENUM ('PLACED', 'SHIPPING', 'RECEIVED', 'CANCELLED');

-- CreateTable
CREATE TABLE "RetailOrder" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "buyerId" TEXT NOT NULL,
    "artisanId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "note" TEXT,
    "state" "RetailState" NOT NULL DEFAULT 'PLACED',
    "cancelReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RetailOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetailOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unitPrice" DECIMAL(14,0) NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "RetailOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RetailOrder_number_key" ON "RetailOrder"("number");

-- CreateIndex
CREATE INDEX "RetailOrder_buyerId_createdAt_idx" ON "RetailOrder"("buyerId", "createdAt");

-- CreateIndex
CREATE INDEX "RetailOrder_artisanId_createdAt_idx" ON "RetailOrder"("artisanId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RetailOrder_requestKey_artisanId_key" ON "RetailOrder"("requestKey", "artisanId");

-- CreateIndex
CREATE INDEX "RetailOrderItem_productId_idx" ON "RetailOrderItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "RetailOrderItem_orderId_productId_key" ON "RetailOrderItem"("orderId", "productId");

-- AddForeignKey
ALTER TABLE "RetailOrder" ADD CONSTRAINT "RetailOrder_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailOrder" ADD CONSTRAINT "RetailOrder_artisanId_fkey" FOREIGN KEY ("artisanId") REFERENCES "ArtisanProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailOrderItem" ADD CONSTRAINT "RetailOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "RetailOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailOrderItem" ADD CONSTRAINT "RetailOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "RetailOrderItem"
  ADD CONSTRAINT "RetailOrderItem_quantity_check" CHECK ("quantity" BETWEEN 1 AND 9),
  ADD CONSTRAINT "RetailOrderItem_unitPrice_check" CHECK ("unitPrice" > 0);

-- Only the server reads these; hosted public API roles get nothing.
ALTER TABLE "RetailOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RetailOrderItem" ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE "RetailOrder", "RetailOrderItem" FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON SEQUENCE "RetailOrder_number_seq" FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
