/*
  Warnings:

  - You are about to drop the `ProjectFile` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "ProjectFile" DROP CONSTRAINT "ProjectFile_requestId_fkey";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "receivesNewLeads" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "ProjectFile";

-- CreateTable
CREATE TABLE "RequestLink" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "RequestLink_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "RequestLink" ADD CONSTRAINT "RequestLink_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ProjectRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
