ALTER TABLE "Product" ADD COLUMN "extraCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "QuoteRequest" ADD COLUMN "mockPaidAt" TIMESTAMPTZ(3), ADD COLUMN "mockPaidAmount" DECIMAL(30,0), ADD CHECK (("mockPaidAt" IS NULL) = ("mockPaidAmount" IS NULL) AND "mockPaidAmount" > 0);
