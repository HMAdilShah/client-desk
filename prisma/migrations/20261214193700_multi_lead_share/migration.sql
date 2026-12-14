-- CreateTable
CREATE TABLE "LeadShare" (
    "leadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "LeadShare_pkey" PRIMARY KEY ("leadId","userId")
);

-- CreateIndex
CREATE INDEX "LeadShare_userId_idx" ON "LeadShare"("userId");

-- AddForeignKey
ALTER TABLE "LeadShare" ADD CONSTRAINT "LeadShare_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadShare" ADD CONSTRAINT "LeadShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "LeadShare" ("leadId", "userId")
SELECT l.id, u.id
FROM "Lead" l
JOIN "User" u ON u."receivesNewLeads" = true AND u.role IN ('ADMIN', 'MEMBER')
WHERE l."assigneeId" IS NULL OR l."assigneeId" = u.id
ON CONFLICT DO NOTHING;
