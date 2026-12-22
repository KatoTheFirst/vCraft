-- 7.2: news categories, and images that belong to no workshop (admin uploads).
CREATE TYPE "NewsCategory" AS ENUM ('NOTICE', 'EVENT', 'INTRO');
ALTER TABLE "CommunityNews" ADD COLUMN "category" "NewsCategory" NOT NULL DEFAULT 'NOTICE';
ALTER TABLE "MediaAsset" ALTER COLUMN "artisanId" DROP NOT NULL;
