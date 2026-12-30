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

CREATE UNIQUE INDEX IF NOT EXISTS "FounderWork_ownerId_key_key" ON "FounderWork"("ownerId", "key");
CREATE INDEX IF NOT EXISTS "FounderWork_ownerId_status_idx" ON "FounderWork"("ownerId", "status");
