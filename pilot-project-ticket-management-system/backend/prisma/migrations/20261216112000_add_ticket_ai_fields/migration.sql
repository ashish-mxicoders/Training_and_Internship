-- CreateEnum
CREATE TYPE "Sentiment" AS ENUM ('POSITIVE', 'NEUTRAL', 'NEGATIVE', 'ANGRY');

-- CreateEnum
CREATE TYPE "AiStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'SKIPPED');

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'AI_TRIAGED';

-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "aiReasoning" TEXT,
ADD COLUMN     "aiSentiment" "Sentiment",
ADD COLUMN     "aiStatus" "AiStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "aiSuggestedReply" TEXT,
ADD COLUMN     "aiSummary" TEXT,
ADD COLUMN     "isEscalated" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "tickets_aiSentiment_idx" ON "tickets"("aiSentiment");

-- CreateIndex
CREATE INDEX "tickets_isEscalated_idx" ON "tickets"("isEscalated");
