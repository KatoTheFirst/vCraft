-- Order code (A14): a plain number shown as VC-000123. Existing orders are numbered
-- in the order they were created; the default lets older code keep inserting.
ALTER TABLE "QuoteRequest" ADD COLUMN "number" INTEGER;
CREATE SEQUENCE "QuoteRequest_number_seq" AS INTEGER OWNED BY "QuoteRequest"."number";
UPDATE "QuoteRequest" q SET "number" = n.rank
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rank FROM "QuoteRequest") n
  WHERE n."id" = q."id";
SELECT setval('"QuoteRequest_number_seq"', COALESCE(max("number"), 1), max("number") IS NOT NULL) FROM "QuoteRequest";
ALTER TABLE "QuoteRequest" ALTER COLUMN "number" SET DEFAULT nextval('"QuoteRequest_number_seq"'),
  ALTER COLUMN "number" SET NOT NULL;
CREATE UNIQUE INDEX "QuoteRequest_number_key" ON "QuoteRequest"("number");

-- A25: a request meant for one workshop only.
ALTER TABLE "QuoteRequest" ADD COLUMN "onlyArtisanId" TEXT,
-- B40: the request made for the cancelled part of another one, at most one each.
  ADD COLUMN "replacesId" TEXT;
CREATE INDEX "QuoteRequest_onlyArtisanId_idx" ON "QuoteRequest"("onlyArtisanId");
CREATE UNIQUE INDEX "QuoteRequest_replacesId_key" ON "QuoteRequest"("replacesId");
ALTER TABLE "QuoteRequest" ADD CONSTRAINT "QuoteRequest_onlyArtisanId_fkey" FOREIGN KEY ("onlyArtisanId") REFERENCES "ArtisanProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "QuoteRequest_replacesId_fkey" FOREIGN KEY ("replacesId") REFERENCES "QuoteRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hosted databases may grant new sequences to their public API roles.
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON SEQUENCE "QuoteRequest_number_seq" FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
