import { Prisma } from "../../../../generated/prisma/client";
import { OrganizationRole } from "../../../../generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { createOrganizationSlug } from "../organization-slug";

const DEFAULT_COUNTRY = "Qatar";
const DEFAULT_CURRENCY = "QAR";
const MAX_SLUG_ATTEMPTS = 5;

type CreateOrganizationInput = {
  userId: string;
  organizationName: string;
  email: string;
  registrationAttemptId: string;
  processingToken: string;
};

function isSlugConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const meta = error.meta as
    | {
        target?: unknown;
        driverAdapterError?: {
          cause?: {
            originalMessage?: string;
          };
        };
      }
    | undefined;

  const originalMessage = meta?.driverAdapterError?.cause?.originalMessage;

  if (originalMessage?.includes("organizations_slug_key")) {
    return true;
  }

  const target = meta?.target;

  return Array.isArray(target)
    ? target.includes("slug")
    : typeof target === "string" && target.includes("slug");
}

export async function createOrganizationWithOwner({
  userId,
  organizationName,
  email,
  registrationAttemptId,
  processingToken,
}: CreateOrganizationInput) {
  const baseSlug = createOrganizationSlug(organizationName);

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    const suffix = attempt === 0 ? "" : `-${attempt + 1}`;

    const slug = `${baseSlug.slice(0, 100 - suffix.length)}${suffix}`;

    try {
      return await prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: {
            name: organizationName,
            slug,
            email,
            country: DEFAULT_COUNTRY,
            currency: DEFAULT_CURRENCY,
          },
        });

        await tx.membership.create({
          data: {
            userId,
            organizationId: organization.id,
            role: OrganizationRole.OWNER,
          },
        });

        const updatedAttempts = await tx.$queryRaw<{ id: string }[]>`
          UPDATE registration_attempts
          SET
            status = 'ORGANIZATION_CREATED'::"RegistrationStatus",
            organization_id = ${organization.id}::uuid,
            updated_at = CURRENT_TIMESTAMP
          WHERE
            id = ${registrationAttemptId}::uuid
            AND processing_token = ${processingToken}::uuid
            AND locked_until > CURRENT_TIMESTAMP
            AND status = 'USER_CREATED'::"RegistrationStatus"
          RETURNING id
        `;

        if (updatedAttempts.length !== 1) {
          throw new Error(
            "Registration lease is no longer valid or the status transition is not allowed.",
          );
        }

        return organization;
      });
    } catch (error) {
      if (isSlugConflict(error)) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Unable to generate a unique organization slug.");
}
