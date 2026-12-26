-- CreateTable
CREATE TABLE "DemoOutreach" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "businessArea" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT '',
    "demoUrl" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL DEFAULT '',
    "contactEmail" TEXT NOT NULL DEFAULT '',
    "outreachMessage" TEXT NOT NULL DEFAULT '',
    "status" "TodoStatus" NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMP(3),
    "todoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DemoOutreach_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyTaskTemplate" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "category" "TodoCategory" NOT NULL DEFAULT 'GENERAL',
    "priority" "TodoPriority" NOT NULL DEFAULT 'MEDIUM',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyTaskTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DemoOutreach_demoUrl_key" ON "DemoOutreach"("demoUrl");

-- CreateIndex
CREATE UNIQUE INDEX "DemoOutreach_todoId_key" ON "DemoOutreach"("todoId");

-- CreateIndex
CREATE INDEX "DemoOutreach_ownerId_status_idx" ON "DemoOutreach"("ownerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "DailyTaskTemplate_ownerId_key_key" ON "DailyTaskTemplate"("ownerId", "key");

-- CreateIndex
CREATE INDEX "DailyTaskTemplate_ownerId_active_idx" ON "DailyTaskTemplate"("ownerId", "active");

-- AddForeignKey
ALTER TABLE "DemoOutreach" ADD CONSTRAINT "DemoOutreach_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemoOutreach" ADD CONSTRAINT "DemoOutreach_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "FounderTodo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyTaskTemplate" ADD CONSTRAINT "DailyTaskTemplate_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
