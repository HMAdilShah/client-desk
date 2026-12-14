-- AlterTable
ALTER TABLE "WorkReport" ADD COLUMN     "voiceData" BYTEA,
ADD COLUMN     "voiceMime" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "body" SET DEFAULT '';
