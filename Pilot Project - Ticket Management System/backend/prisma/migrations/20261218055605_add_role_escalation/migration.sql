-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'ESCALATED';

-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "escalatedToRole" "Role";
