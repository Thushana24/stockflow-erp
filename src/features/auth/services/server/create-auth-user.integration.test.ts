import { afterEach, describe, expect, test, vi } from "vitest";

import { prisma } from "@/lib/prisma";

import { acquireRegistrationLease } from "./registration-attempt.service";
import { createAuthUser } from "./create-auth-user.service";

vi.mock("@/lib/email/send-email", () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
}));

describe("Create auth user integration tests", () => {
  const createdEmails: string[] = [];
  const createdUserIds: string[] = [];

  afterEach(async () => {
    if (createdEmails.length > 0) {
      await prisma.registrationAttempt.deleteMany({
        where: { email: { in: createdEmails } },
      });

      createdEmails.length = 0;
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });

      createdUserIds.length = 0;
    }
  });

  test("creates a user when the registration lease is valid", async () => {
    const email = `auth-user-${crypto.randomUUID()}@example.com`;
    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (lease.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    const result = await createAuthUser({
      name: "Test User",
      email,
      password: "TestPassword123!",
      registrationAttemptId: lease.attemptId,
      processingToken: lease.processingToken,
    });

    expect(result.status).toBe("created");

    if (result.status === "created") {
      createdUserIds.push(result.userId);
    }
  });

  test("rejects user creation when the processing token is invalid", async () => {
    const email = `auth-user-${crypto.randomUUID()}@example.com`;
    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (lease.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    await expect(
      createAuthUser({
        name: "Test User",
        email,
        password: "TestPassword123!",
        registrationAttemptId: lease.attemptId,
        processingToken: crypto.randomUUID(),
      }),
    ).rejects.toThrow();

    const user = await prisma.user.findUnique({
      where: { email },
    });

    expect(user).toBeNull();
  });

  test("rejects user creation when the registration lease has expired", async () => {
    const email = `auth-user-${crypto.randomUUID()}@example.com`;
    createdEmails.push(email);

    const lease = await acquireRegistrationLease({
      email,
      organizationName: "Test Organization",
    });

    if (lease.status !== "acquired") {
      throw new Error("Expected registration lease to be acquired.");
    }

    await prisma.registrationAttempt.update({
      where: { id: lease.attemptId },
      data: {
        lockedUntil: new Date(Date.now() - 1000),
      },
    });

    await expect(
      createAuthUser({
        name: "Test User",
        email,
        password: "TestPassword123!",
        registrationAttemptId: lease.attemptId,
        processingToken: lease.processingToken,
      }),
    ).rejects.toThrow();

    const user = await prisma.user.findUnique({
      where: { email },
    });

    expect(user).toBeNull();
  });
});
