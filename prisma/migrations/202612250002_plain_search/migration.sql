-- B45: search without accents. PostgreSQL keeps a plain copy of each searched text
-- (accents removed, đ -> d, lower case), so nothing is computed per row at search
-- time and no extension is needed. src/lib/plain.ts does the same to the query.
ALTER TABLE "Product" ADD COLUMN "searchText" TEXT NOT NULL GENERATED ALWAYS AS (
  lower(replace(replace(regexp_replace(normalize("name", NFD), '[\u0300-\u036f]', '', 'g'), 'đ', 'd'), 'Đ', 'D'))) STORED;
ALTER TABLE "ArtisanProfile" ADD COLUMN "searchText" TEXT NOT NULL GENERATED ALWAYS AS (
  lower(replace(replace(regexp_replace(normalize("name", NFD), '[\u0300-\u036f]', '', 'g'), 'đ', 'd'), 'Đ', 'D'))) STORED;
ALTER TABLE "CraftVillage" ADD COLUMN "searchText" TEXT NOT NULL GENERATED ALWAYS AS (
  lower(replace(replace(regexp_replace(normalize("name", NFD), '[\u0300-\u036f]', '', 'g'), 'đ', 'd'), 'Đ', 'D'))) STORED;
ALTER TABLE "User" ADD COLUMN "searchText" TEXT NOT NULL GENERATED ALWAYS AS (
  lower(replace(replace(regexp_replace(normalize("name", NFD), '[\u0300-\u036f]', '', 'g'), 'đ', 'd'), 'Đ', 'D'))) STORED;
ALTER TABLE "CommunityNews" ADD COLUMN "searchText" TEXT NOT NULL GENERATED ALWAYS AS (
  lower(replace(replace(regexp_replace(normalize("title" || ' ' || "content", NFD), '[\u0300-\u036f]', '', 'g'), 'đ', 'd'), 'Đ', 'D'))) STORED;
