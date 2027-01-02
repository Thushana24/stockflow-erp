import { afterEach, describe, expect, test } from "vitest";

import { prisma } from "../../lib/prisma";

import {
  acquireRegistrationLease,
  releaseRegistrationLease,
  renewRegistrationLease,
  updateRegistrationAttempt,
} from "./services/server/registration-attempt.service";

describe("Registration attempt integration tests", () => {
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

  test("acquires a registration lease for a new email", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const result = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(result.status).toBe("acquired");

    if (result.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    expect(result.attemptId).toBeTruthy();
    expect(result.processingToken).toBeTruthy();
    expect(result.registrationStatus).toBe("PENDING");
    expect(result.organizationName).toBe("Test Organization");
    expect(result.userId).toBeNull();
    expect(result.organizationId).toBeNull();
  });

  test("prevents acquiring a second active lease for the same email", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const firstResult = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    const secondResult = await acquireRegistrationLease({
      email,
      organizationName: "Another Organization",
    });

    expect(firstResult.status).toBe("acquired");
    expect(secondResult.status).toBe("already-processing");
  });

  test("allows only one concurrent request to acquire a lease", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const results = await Promise.all([
      acquireRegistrationLease({
        email,
        organizationName: "Organization A",
      }),
      acquireRegistrationLease({
        email,
        organizationName: "Organization B",
      }),
    ]);

    const acquiredResults = results.filter((result) => result.status === "acquired");

    const processingResults = results.filter((result) => result.status === "already-processing");

    expect(acquiredResults).toHaveLength(1);
    expect(processingResults).toHaveLength(1);
  });

  test("allows another request to acquire an expired lease", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const firstResult = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (firstResult.status !== "acquired") {
      throw new Error("Expected first registration lease to be acquired.");
    }

    await prisma.registrationAttempt.update({
      where: {
        id: firstResult.attemptId,
      },
      data: {
        lockedUntil: new Date(Date.now() - 60_000),
      },
    });

    const secondResult = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(secondResult.status).toBe("acquired");

    if (secondResult.status !== "acquired") {
      throw new Error("Expected expired lease to be acquired again.");
    }

    expect(secondResult.attemptId).toBe(firstResult.attemptId);
    expect(secondResult.processingToken).not.toBe(firstResult.processingToken);
  });

  test("renews an active registration lease", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const result = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (result.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const beforeRenewal = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: result.attemptId,
      },
      select: {
        lockedUntil: true,
      },
    });

    await renewRegistrationLease(result.attemptId, result.processingToken);

    const afterRenewal = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: result.attemptId,
      },
      select: {
        lockedUntil: true,
      },
    });

    expect(afterRenewal.lockedUntil).not.toBeNull();
    expect(afterRenewal.lockedUntil!.getTime()).toBeGreaterThan(
      beforeRenewal.lockedUntil!.getTime(),
    );
  });

  test("updates registration progress and persists the user ID", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const result = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (result.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email: `user-${crypto.randomUUID()}@example.com`,
      },
      select: {
        id: true,
      },
    });

    createdUserIds.push(user.id);

    await updateRegistrationAttempt({
      attemptId: result.attemptId,
      processingToken: result.processingToken,
      status: "USER_CREATED",
      userId: user.id,
    });

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: result.attemptId,
      },
    });

    expect(attempt.status).toBe("USER_CREATED");
    expect(attempt.userId).toBe(user.id);
  });

  test("updates registration progress and persists the organization ID", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const result = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (result.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email,
      },
    });

    createdUserIds.push(user.id);

    await updateRegistrationAttempt({
      attemptId: result.attemptId,
      processingToken: result.processingToken,
      status: "USER_CREATED",
      userId: user.id,
    });

    const organization = await prisma.organization.create({
      data: {
        name: "Test Organization",
        slug: `test-org-${crypto.randomUUID()}`,
        email: `org-${crypto.randomUUID()}@example.com`,
        country: "Qatar",
        currency: "QAR",
      },
      select: {
        id: true,
      },
    });

    createdOrganizationIds.push(organization.id);

    await updateRegistrationAttempt({
      attemptId: result.attemptId,
      processingToken: result.processingToken,
      status: "ORGANIZATION_CREATED",
      organizationId: organization.id,
    });

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: result.attemptId,
      },
    });

    expect(attempt.status).toBe("ORGANIZATION_CREATED");
    expect(attempt.organizationId).toBe(organization.id);
  });

  test("prevents an expired lease owner from updating registration progress", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    // Request A acquires the first lease.
    const firstLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(firstLease.status).toBe("acquired");

    if (firstLease.status !== "acquired") {
      throw new Error("Expected the first lease to be acquired.");
    }

    // Simulate the first lease expiring.
    await prisma.registrationAttempt.update({
      where: {
        id: firstLease.attemptId,
      },
      data: {
        lockedUntil: new Date(Date.now() - 60_000),
      },
    });

    // Request B acquires a new lease.
    const secondLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(secondLease.status).toBe("acquired");

    if (secondLease.status !== "acquired") {
      throw new Error("Expected the second lease to be acquired.");
    }

    // The new request must have a different processing token.
    expect(secondLease.processingToken).not.toBe(firstLease.processingToken);

    // Request A must not be allowed to update the attempt.
    await expect(
      updateRegistrationAttempt({
        attemptId: firstLease.attemptId,
        processingToken: firstLease.processingToken,
        status: "USER_CREATED",
      }),
    ).rejects.toThrow(
      "Registration lease is no longer valid or the status transition is not allowed.",
    );

    // Confirm that the registration status has not changed.
    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: firstLease.attemptId,
      },
    });

    expect(attempt.status).toBe("PENDING");
    expect(attempt.processingToken).toBe(secondLease.processingToken);
  });

  test("allows another request to acquire a released lease", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const firstLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(firstLease.status).toBe("acquired");

    if (firstLease.status !== "acquired") {
      throw new Error("Expected the first lease to be acquired.");
    }

    await releaseRegistrationLease(firstLease.attemptId, firstLease.processingToken);

    const secondLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(secondLease.status).toBe("acquired");

    if (secondLease.status !== "acquired") {
      throw new Error("Expected the second lease to be acquired.");
    }

    expect(secondLease.attemptId).toBe(firstLease.attemptId);
    expect(secondLease.processingToken).not.toBe(firstLease.processingToken);
  });

  test("prevents an expired lease owner from releasing a new owner's lease", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const firstLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(firstLease.status).toBe("acquired");

    if (firstLease.status !== "acquired") {
      throw new Error("Expected the first lease to be acquired.");
    }

    await prisma.registrationAttempt.update({
      where: { id: firstLease.attemptId },
      data: {
        lockedUntil: new Date(Date.now() - 60_000),
      },
    });

    const secondLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(secondLease.status).toBe("acquired");

    if (secondLease.status !== "acquired") {
      throw new Error("Expected the second lease to be acquired.");
    }

    await releaseRegistrationLease(firstLease.attemptId, firstLease.processingToken);

    const thirdLease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(thirdLease.status).toBe("already-processing");
  });

  test("prevents skipping registration stages", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(lease.status).toBe("acquired");

    if (lease.status !== "acquired") {
      throw new Error("Expected the registration lease to be acquired.");
    }

    await expect(
      updateRegistrationAttempt({
        attemptId: lease.attemptId,
        processingToken: lease.processingToken,
        status: "ORGANIZATION_CREATED",
      }),
    ).rejects.toThrow(
      "Registration lease is no longer valid or the status transition is not allowed.",
    );

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: { id: lease.attemptId },
      select: { status: true },
    });

    expect(attempt.status).toBe("PENDING");
  });

  test("allows valid progression through all registration stages", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    // Stage 1: Acquire a new registration attempt.
    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(lease.status).toBe("acquired");

    if (lease.status !== "acquired") {
      throw new Error("Expected the registration lease to be acquired.");
    }

    // Stage 2: Create the user.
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

    // Stage 3: Create the organization.
    const organization = await prisma.organization.create({
      data: {
        name: "Test Organization",
        slug: `test-org-${crypto.randomUUID()}`,
        email,
        country: "Qatar",
        currency: "QAR",
      },
      select: {
        id: true,
      },
    });

    createdOrganizationIds.push(organization.id);

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "ORGANIZATION_CREATED",
      organizationId: organization.id,
    });

    // Stage 4: Mark the verification email as requested.
    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "VERIFICATION_EMAIL_REQUESTED",
    });

    // Verify the final persisted registration state.
    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: lease.attemptId,
      },
    });

    expect(attempt.status).toBe("VERIFICATION_EMAIL_REQUESTED");
    expect(attempt.userId).toBe(user.id);
    expect(attempt.organizationId).toBe(organization.id);
  });

  test("prevents moving registration progress backwards", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(lease.status).toBe("acquired");

    if (lease.status !== "acquired") {
      throw new Error("Expected the registration lease to be acquired.");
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
      updateRegistrationAttempt({
        attemptId: lease.attemptId,
        processingToken: lease.processingToken,
        status: "PENDING",
      }),
    ).rejects.toThrow(
      "Registration lease is no longer valid or the status transition is not allowed.",
    );

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: {
        id: lease.attemptId,
      },
    });

    expect(attempt.status).toBe("USER_CREATED");
    expect(attempt.userId).toBe(user.id);
  });

  test("prevents advancing registration after verification email is requested", async () => {
    const email = `registration-${crypto.randomUUID()}@example.com`;

    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    expect(lease.status).toBe("acquired");

    if (lease.status !== "acquired") {
      throw new Error("Expected the registration lease to be acquired.");
    }

    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email,
      },
      select: { id: true },
    });

    createdUserIds.push(user.id);

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "USER_CREATED",
      userId: user.id,
    });

    const organization = await prisma.organization.create({
      data: {
        name: "Test Organization",
        slug: `test-org-${crypto.randomUUID()}`,
        email,
        country: "Qatar",
        currency: "QAR",
      },
      select: { id: true },
    });

    createdOrganizationIds.push(organization.id);

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "ORGANIZATION_CREATED",
      organizationId: organization.id,
    });

    await updateRegistrationAttempt({
      attemptId: lease.attemptId,
      processingToken: lease.processingToken,
      status: "VERIFICATION_EMAIL_REQUESTED",
    });

    await expect(
      updateRegistrationAttempt({
        attemptId: lease.attemptId,
        processingToken: lease.processingToken,
        status: "VERIFICATION_EMAIL_REQUESTED",
      }),
    ).rejects.toThrow(
      "Registration lease is no longer valid or the status transition is not allowed.",
    );

    const attempt = await prisma.registrationAttempt.findUniqueOrThrow({
      where: { id: lease.attemptId },
    });

    expect(attempt.status).toBe("VERIFICATION_EMAIL_REQUESTED");
  });
});
