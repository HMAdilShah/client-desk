ALTER TABLE "DemoOutreach" ADD COLUMN IF NOT EXISTS "outreachSubject" TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS "FounderPref" (
    "ownerId" TEXT NOT NULL,
    "tradeSignalsOn" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FounderPref_pkey" PRIMARY KEY ("ownerId")
);
