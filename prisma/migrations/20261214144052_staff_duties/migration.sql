-- CreateEnum
CREATE TYPE "Duty" AS ENUM ('ALL', 'OUTREACH', 'DELIVERY');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "duty" "Duty" NOT NULL DEFAULT 'ALL';
