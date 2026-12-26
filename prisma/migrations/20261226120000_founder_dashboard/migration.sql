-- CreateEnum
CREATE TYPE "TodoCategory" AS ENUM ('TRADING', 'OUTREACH', 'TEAM', 'AGENCY', 'GENERAL');

-- CreateEnum
CREATE TYPE "TodoPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "TodoStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DONE');

-- CreateTable
CREATE TABLE "FounderTodo" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "category" "TodoCategory" NOT NULL DEFAULT 'GENERAL',
    "priority" "TodoPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TodoStatus" NOT NULL DEFAULT 'PENDING',
    "dueDate" DATE,
    "linkedUserId" TEXT,
    "routineKey" TEXT,
    "routineDate" DATE,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FounderTodo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportReview" (
    "id" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FounderTodo_ownerId_routineKey_routineDate_key" ON "FounderTodo"("ownerId", "routineKey", "routineDate");

-- CreateIndex
CREATE INDEX "FounderTodo_ownerId_status_idx" ON "FounderTodo"("ownerId", "status");

-- CreateIndex
CREATE INDEX "FounderTodo_ownerId_dueDate_idx" ON "FounderTodo"("ownerId", "dueDate");

-- CreateIndex
CREATE INDEX "FounderTodo_linkedUserId_idx" ON "FounderTodo"("linkedUserId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportReview_reviewerId_subjectId_workDate_key" ON "ReportReview"("reviewerId", "subjectId", "workDate");

-- CreateIndex
CREATE INDEX "ReportReview_subjectId_workDate_idx" ON "ReportReview"("subjectId", "workDate");

-- AddForeignKey
ALTER TABLE "FounderTodo" ADD CONSTRAINT "FounderTodo_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FounderTodo" ADD CONSTRAINT "FounderTodo_linkedUserId_fkey" FOREIGN KEY ("linkedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportReview" ADD CONSTRAINT "ReportReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportReview" ADD CONSTRAINT "ReportReview_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
