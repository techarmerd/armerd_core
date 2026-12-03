-- AlterTable
ALTER TABLE "User" ADD COLUMN     "mfaFails" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mfaLockUntil" TIMESTAMP(3),
ADD COLUMN     "recoveryCodes" JSONB,
ADD COLUMN     "totpEnabledAt" TIMESTAMP(3),
ADD COLUMN     "totpLastStep" INTEGER,
ADD COLUMN     "totpSecret" TEXT;
