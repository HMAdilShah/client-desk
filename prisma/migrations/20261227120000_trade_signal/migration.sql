-- CreateTable
CREATE TABLE "TradeSignal" (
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

-- CreateIndex
CREATE UNIQUE INDEX "TradeSignal_signalKey_key" ON "TradeSignal"("signalKey");

-- CreateIndex
CREATE INDEX "TradeSignal_status_createdAt_idx" ON "TradeSignal"("status", "createdAt");
