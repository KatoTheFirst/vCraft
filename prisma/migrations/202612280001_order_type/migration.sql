-- Kind of wholesale request. Null on requests made before the kinds existed.
ALTER TABLE "QuoteRequest" ADD COLUMN "orderType" TEXT
  CONSTRAINT "QuoteRequest_orderType_check" CHECK ("orderType" IN ('READY', 'CUSTOM'));
