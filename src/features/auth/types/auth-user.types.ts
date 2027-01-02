import type { RegisterCredentials } from "./register.types";

export type CreateAuthUserInput = Pick<RegisterCredentials, "name" | "email" | "password"> & {
  registrationAttemptId: string;
  processingToken: string;
};

export type CreateAuthUserResult =
  { status: "created"; userId: string } | { status: "already-exists" };
