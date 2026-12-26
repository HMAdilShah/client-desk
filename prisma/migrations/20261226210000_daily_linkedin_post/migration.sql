-- CreateTable
CREATE TABLE "DailyLinkedInPost" (
    "id" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "competitorAngle" TEXT,
    "content" TEXT NOT NULL,
    "trendSource" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyLinkedInPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyLinkedInPost_dateKey_key" ON "DailyLinkedInPost"("dateKey");
