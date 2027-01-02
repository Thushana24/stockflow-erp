-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('PENDING', 'USER_CREATED', 'ORGANIZATION_CREATED', 'VERIFICATION_EMAIL_REQUESTED');

-- CreateTable
CREATE TABLE "registration_attempts" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "organization_name" VARCHAR(255) NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "user_id" UUID,
    "organization_id" UUID,
    "last_error_code" VARCHAR(100),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "registration_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registration_attempts_email_key" ON "registration_attempts"("email");

-- CreateIndex
CREATE UNIQUE INDEX "registration_attempts_user_id_key" ON "registration_attempts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "registration_attempts_organization_id_key" ON "registration_attempts"("organization_id");

-- CreateIndex
CREATE INDEX "registration_attempts_status_idx" ON "registration_attempts"("status");

-- AddForeignKey
ALTER TABLE "registration_attempts" ADD CONSTRAINT "registration_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_attempts" ADD CONSTRAINT "registration_attempts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
