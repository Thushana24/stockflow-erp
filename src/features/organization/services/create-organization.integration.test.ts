import { afterEach, describe, expect, test } from "vitest";

import { prisma } from "../../../lib/prisma";

import {
  acquireRegistrationLease,
  updateRegistrationAttempt,
} from "../../auth/services/server/registration-attempt.service";

import { createOrganizationWithOwner } from "./create-organization.service";

describe("Create organization integration tests", () => {
  const createdEmails: string[] = [];
  const createdUserIds: string[] = [];
  const createdOrganizationIds: string[] = [];

  afterEach(async () => {
    if (createdEmails.length > 0) {
      await prisma.registrationAttempt.deleteMany({
        where: {
          email: {
            in: createdEmails,
          },
        },
      });

      await prisma.organization.deleteMany({
        where: {
          email: {
            in: createdEmails,
          },
        },
      });

      createdEmails.length = 0;
    }

    if (createdOrganizationIds.length > 0) {
      await prisma.organization.deleteMany({
        where: {
          id: {
            in: createdOrganizationIds,
          },
        },
      });

      createdOrganizationIds.length = 0;
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  test("creates an organization, OWNER membership, and updates registration progress atomically", async () => {
    const email = `organization-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (lease.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email,
      },
      select: {
        id: true,
      },
    });

    createdUserIds.push(user.id);

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "USER_CREATED",
      userId: user.id,
    });

    const organization = await createOrganizationWithOwner({
      userId: user.id,
      organizationName: "Test Organization",
      email,
      registrationAttemptId: lease.attemptId,
      processingToken: lease.processingToken,
    });

    const membership = await prisma.membership.findUniqueOrThrow({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: organization.id,
        },
      },
    });

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: lease.attemptId,
      },
    });

    expect(organization.name).toBe("Test Organization");
    expect(organization.email).toBe(email);
    expect(organization.country).toBe("Qatar");
    expect(organization.currency).toBe("QAR");

    expect(membership.role).toBe("OWNER");
    expect(membership.isActive).toBe(true);

    expect(attempt.status).toBe("ORGANIZATION_CREATED");
    expect(attempt.userId).toBe(user.id);
    expect(attempt.organizationId).toBe(organization.id);
  });

  test("rolls back organization and OWNER membership when registration progress cannot be updated", async () => {
    const email = `organization-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (lease.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email,
      },
      select: {
        id: true,
      },
    });

    createdUserIds.push(user.id);

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "USER_CREATED",
      userId: user.id,
    });

    await expect(
      createOrganizationWithOwner({
        userId: user.id,
        organizationName: "Test Organization",
        email,
        registrationAttemptId: lease.attemptId,
        processingToken: crypto.randomUUID(),
      }),
    ).rejects.toThrow(
      "Registration lease is no longer valid or the status transition is not allowed.",
    );

    const organizationCount = await prisma.organization.count({
      where: {
        email,
      },
    });

    const membershipCount = await prisma.membership.count({
      where: {
        userId: user.id,
      },
    });

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: lease.attemptId,
      },
    });

    expect(organizationCount).toBe(0);
    expect(membershipCount).toBe(0);
    expect(attempt.status).toBe("USER_CREATED");
    expect(attempt.organizationId).toBeNull();
  });

  test("retries organization creation when the generated slug already exists", async () => {
    const email = `organization-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (lease.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email,
      },
      select: {
        id: true,
      },
    });

    createdUserIds.push(user.id);

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "USER_CREATED",
      userId: user.id,
    });

    // Create an organization that occupies the first generated slug.
    const existingOrganization = await prisma.organization.create({
      data: {
        name: "Existing Organization",
        slug: "test-organization",
        email: `existing-${crypto.randomUUID()}@example.com`,
        country: "Qatar",
        currency: "QAR",
      },
      select: {
        id: true,
      },
    });

    createdOrganizationIds.push(existingOrganization.id);

    const organization = await createOrganizationWithOwner({
      userId: user.id,
      organizationName: "Test Organization",
      email,
      registrationAttemptId: lease.attemptId,
      processingToken: lease.processingToken,
    });

    expect(organization.slug).toBe("test-organization-2");

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: lease.attemptId,
      },
    });

    expect(attempt.status).toBe("ORGANIZATION_CREATED");
    expect(attempt.organizationId).toBe(organization.id);

    // Confirm the original organization was not modified.
    const existing = await prisma.organization.findUniqueOrThrow({
      where: {
        id: existingOrganization.id,
      },
    });

    expect(existing.slug).toBe("test-organization");
  });
});
