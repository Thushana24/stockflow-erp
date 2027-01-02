import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import type { CreateAuthUserInput, CreateAuthUserResult } from "../../types/auth-user.types";

export async function createAuthUser(input: CreateAuthUserInput): Promise<CreateAuthUserResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const result = await auth.api.signUpEmail({
    body: {
      name: input.name,
      email: normalizedEmail,
      password: input.password,
    },
    headers: {
      "x-stockflow-registration-attempt-id": input.registrationAttemptId,
      "x-stockflow-registration-processing-token": input.processingToken,
    },
  });

  const persistedUser = await prisma.user.findUnique({
    where: { id: result.user.id },
    select: { id: true },
  });

  if (persistedUser) {
    return { status: "created", userId: persistedUser.id };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingUser) {
    return { status: "already-exists" };
  }

  throw new Error("Better Auth returned a user that was not persisted.");
}
