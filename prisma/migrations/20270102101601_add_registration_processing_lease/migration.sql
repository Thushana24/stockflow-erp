-- AlterTable
ALTER TABLE "registration_attempts" ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "processing_token" UUID;
