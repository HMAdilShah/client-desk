import { prisma } from "./db";

let ready: Promise<void> | null = null;

async function createType(name: string, values: string[]) {
  const list = values.map((value) => `'${value}'`).join(", ");
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "${name}" AS ENUM (${list});
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);
}

export async function ensureFounderSchema() {
  if (!ready) {
    ready = (async () => {
      await createType("TodoCategory", ["TRADING", "OUTREACH", "TEAM", "AGENCY", "GENERAL"]);
      await createType("TodoPriority", ["HIGH", "MEDIUM", "LOW"]);
      await createType("TodoStatus", ["PENDING", "IN_PROGRESS", "DONE"]);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "FounderTodo" (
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
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "ReportReview" (
          "id" TEXT NOT NULL,
          "reviewerId" TEXT NOT NULL,
          "subjectId" TEXT NOT NULL,
          "workDate" DATE NOT NULL,
          "note" TEXT NOT NULL DEFAULT '',
          "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ReportReview_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "FounderTodo_ownerId_routineKey_routineDate_key" ON "FounderTodo"("ownerId", "routineKey", "routineDate");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "FounderTodo_ownerId_status_idx" ON "FounderTodo"("ownerId", "status");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "FounderTodo_ownerId_dueDate_idx" ON "FounderTodo"("ownerId", "dueDate");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "FounderTodo_linkedUserId_idx" ON "FounderTodo"("linkedUserId");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "ReportReview_reviewerId_subjectId_workDate_key" ON "ReportReview"("reviewerId", "subjectId", "workDate");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ReportReview_subjectId_workDate_idx" ON "ReportReview"("subjectId", "workDate");`,
      );
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "FounderTodo" ADD CONSTRAINT "FounderTodo_ownerId_fkey"
            FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "FounderTodo" ADD CONSTRAINT "FounderTodo_linkedUserId_fkey"
            FOREIGN KEY ("linkedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "ReportReview" ADD CONSTRAINT "ReportReview_reviewerId_fkey"
            FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "ReportReview" ADD CONSTRAINT "ReportReview_subjectId_fkey"
            FOREIGN KEY ("subjectId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "DemoOutreach" (
          "id" TEXT NOT NULL,
          "ownerId" TEXT NOT NULL,
          "businessName" TEXT NOT NULL,
          "businessArea" TEXT NOT NULL DEFAULT '',
          "category" TEXT NOT NULL DEFAULT '',
          "demoUrl" TEXT,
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
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "DailyTaskTemplate" (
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
      `);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "DemoOutreach_demoUrl_key" ON "DemoOutreach"("demoUrl");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "DemoOutreach_todoId_key" ON "DemoOutreach"("todoId");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "DemoOutreach_ownerId_status_idx" ON "DemoOutreach"("ownerId", "status");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "DailyTaskTemplate_ownerId_key_key" ON "DailyTaskTemplate"("ownerId", "key");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "DailyTaskTemplate_ownerId_active_idx" ON "DailyTaskTemplate"("ownerId", "active");`,
      );
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "DemoOutreach" ADD CONSTRAINT "DemoOutreach_ownerId_fkey"
            FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "DemoOutreach" ADD CONSTRAINT "DemoOutreach_todoId_fkey"
            FOREIGN KEY ("todoId") REFERENCES "FounderTodo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "DailyTaskTemplate" ADD CONSTRAINT "DailyTaskTemplate_ownerId_fkey"
            FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "DailyLinkedInPost" (
          "id" TEXT NOT NULL,
          "dateKey" TEXT NOT NULL,
          "topic" TEXT NOT NULL,
          "competitorAngle" TEXT,
          "content" TEXT NOT NULL,
          "trendSource" TEXT,
          "imageUrl" TEXT,
          "hashtags" TEXT,
          "status" TEXT NOT NULL DEFAULT 'draft',
          "postedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL,
          CONSTRAINT "DailyLinkedInPost_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "DailyLinkedInPost_dateKey_key" ON "DailyLinkedInPost"("dateKey");`,
      );
      await prisma.$executeRawUnsafe(`ALTER TABLE "DailyLinkedInPost" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DailyLinkedInPost" ADD COLUMN IF NOT EXISTS "hashtags" TEXT;`);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "TradeSignal" (
          "id" TEXT NOT NULL,
          "signalKey" TEXT NOT NULL,
          "symbol" TEXT NOT NULL,
          "category" TEXT NOT NULL DEFAULT 'v3',
          "direction" TEXT NOT NULL,
          "timeframe" TEXT NOT NULL DEFAULT '4H',
          "orderType" TEXT NOT NULL DEFAULT 'limit',
          "entry" TEXT NOT NULL,
          "sl" TEXT NOT NULL,
          "tp1" TEXT,
          "tp2" TEXT,
          "tp3" TEXT,
          "risk" TEXT NOT NULL DEFAULT '1%',
          "cancelIf" TEXT,
          "notes" TEXT,
          "status" TEXT NOT NULL DEFAULT 'pending',
          "decidedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL,
          CONSTRAINT "TradeSignal_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ALTER COLUMN "demoUrl" DROP NOT NULL;`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "followUpMessage" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "followUpCount" INTEGER NOT NULL DEFAULT 0;`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "nextFollowUp" DATE;`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "followUpClosed" BOOLEAN NOT NULL DEFAULT false;`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "contactStatus" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "demoApproval" TEXT NOT NULL DEFAULT 'NONE';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "bestTimeLabel" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "bestTimeStart" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "bestTimeEnd" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "outreachSubject" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "FounderPref" (
          "ownerId" TEXT NOT NULL,
          "tradeSignalsOn" BOOLEAN NOT NULL DEFAULT true,
          "updatedAt" TIMESTAMP(3) NOT NULL,
          CONSTRAINT "FounderPref_pkey" PRIMARY KEY ("ownerId")
        );
      `);
      await prisma.$executeRawUnsafe(`ALTER TABLE "FounderTodo" ADD COLUMN IF NOT EXISTS "dueTime" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`ALTER TABLE "DailyTaskTemplate" ADD COLUMN IF NOT EXISTS "dueTime" TEXT NOT NULL DEFAULT '';`);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "FounderWork" (
          "id" TEXT NOT NULL,
          "ownerId" TEXT NOT NULL,
          "key" TEXT NOT NULL,
          "title" TEXT NOT NULL,
          "detail" TEXT NOT NULL DEFAULT '',
          "prompt" TEXT NOT NULL DEFAULT '',
          "kind" TEXT NOT NULL DEFAULT 'PACKAGE',
          "status" TEXT NOT NULL DEFAULT 'NEEDS_APPROVAL',
          "resultUrl" TEXT NOT NULL DEFAULT '',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL,
          CONSTRAINT "FounderWork_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "FounderWork_ownerId_key_key" ON "FounderWork"("ownerId", "key");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "FounderWork_ownerId_status_idx" ON "FounderWork"("ownerId", "status");`);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "TradeSignal_signalKey_key" ON "TradeSignal"("signalKey");`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "TradeSignal_status_createdAt_idx" ON "TradeSignal"("status", "createdAt");`,
      );
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  await ready;
}
