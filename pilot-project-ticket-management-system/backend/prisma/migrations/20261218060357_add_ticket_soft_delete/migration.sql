-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "userDeletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "tickets_deletedAt_idx" ON "tickets"("deletedAt");

-- CreateIndex
CREATE INDEX "tickets_userDeletedAt_idx" ON "tickets"("userDeletedAt");
