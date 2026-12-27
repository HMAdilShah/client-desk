-- AlterTable
ALTER TABLE "DailyLinkedInPost" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "DailyLinkedInPost" ADD COLUMN IF NOT EXISTS "hashtags" TEXT;
