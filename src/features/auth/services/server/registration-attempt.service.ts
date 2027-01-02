import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/prisma";

import type {
  AcquireRegistrationLeaseInput,
  AcquireRegistrationLeaseResult,
  RegistrationAttemptRow,
  UpdateRegistrationAttemptInput,
} from "../../types/registration-attempt.types";
import { REGISTRATION_LEASE_DURATION_MS } from "../../constants/registration-attempt.constants";

export async function acquireRegistrationLease(
  input: AcquireRegistrationLeaseInput,
): Promise<AcquireRegistrationLeaseResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const processingToken = randomUUID();
  const attemptId = randomUUID();

  const rows = await prisma.$queryRaw<RegistrationAttemptRow[]>`
        INSERT INTO registration_attempts (
          id,
          email,
          organization_name,
          processing_token,
          locked_until,
          created_at,
          updated_at
        )
        VALUES (
          ${attemptId}::uuid,
          ${normalizedEmail},
          ${input.organizationName},
          ${processingToken}::uuid,
          CURRENT_TIMESTAMP +
            (${REGISTRATION_LEASE_DURATION_MS} * INTERVAL '1 millisecond'),
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (email)
        DO UPDATE SET
          processing_token = EXCLUDED.processing_token,
          locked_until = EXCLUDED.locked_until,
          updated_at = CURRENT_TIMESTAMP
        WHERE
          registration_attempts.locked_until IS NULL
          OR registration_attempts.locked_until <= CURRENT_TIMESTAMP
        RETURNING
          id,
          status,
          organization_name,
          user_id,
          organization_id
      `;

  const attempt = rows[0];

  if (!attempt) {
    return { status: "already-processing" };
  }

  return {
    status: "acquired",
    attemptId: attempt.id,
    processingToken,
    registrationStatus: attempt.status,
    organizationName: attempt.organization_name,
    userId: attempt.user_id,
    organizationId: attempt.organization_id,
  };
}

export async function updateRegistrationAttempt(
  input: UpdateRegistrationAttemptInput,
): Promise<void> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
        UPDATE registration_attempts
        SET
          status = ${input.status}::"RegistrationStatus",
          user_id = COALESCE(${input.userId ?? null}::uuid, user_id),
          organization_id = COALESCE(${input.organizationId ?? null}::uuid, organization_id),
          last_error_code = CASE
            WHEN ${input.lastErrorCode !== undefined}
            THEN ${input.lastErrorCode ?? null}
            ELSE last_error_code
          END,
          updated_at = CURRENT_TIMESTAMP
        WHERE
          id = ${input.attemptId}::uuid
          AND processing_token = ${input.processingToken}::uuid
          AND locked_until > CURRENT_TIMESTAMP
          AND status = CASE ${input.status}::"RegistrationStatus"
            WHEN 'USER_CREATED'::"RegistrationStatus"
                  THEN 'PENDING'::"RegistrationStatus"
            WHEN 'ORGANIZATION_CREATED'::"RegistrationStatus"
                  THEN 'USER_CREATED'::"RegistrationStatus"
            WHEN 'VERIFICATION_EMAIL_REQUESTED'::"RegistrationStatus"
                  THEN 'ORGANIZATION_CREATED'::"RegistrationStatus"
            ELSE NULL::"RegistrationStatus"
          END
        RETURNING id
      `;

  if (rows.length !== 1) {
    throw new Error(
      "Registration lease is no longer valid or the status transition is not allowed.",
    );
  }
}

export async function releaseRegistrationLease(
  attemptId: string,
  processingToken: string,
): Promise<void> {
  await prisma.registrationAttempt.updateMany({
    where: {
      id: attemptId,
      processingToken,
    },
    data: {
      processingToken: null,
      lockedUntil: null,
    },
  });
}

export async function renewRegistrationLease(
  attemptId: string,
  processingToken: string,
): Promise<void> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
        UPDATE registration_attempts
        SET
          locked_until = CURRENT_TIMESTAMP +
            (${REGISTRATION_LEASE_DURATION_MS} * INTERVAL '1 millisecond'),
          updated_at = CURRENT_TIMESTAMP
        WHERE
          id = ${attemptId}::uuid
          AND processing_token = ${processingToken}::uuid
          AND locked_until > CURRENT_TIMESTAMP
        RETURNING id
      `;

  if (rows.length !== 1) {
    throw new Error("Registration processing lease was lost.");
  }
}
