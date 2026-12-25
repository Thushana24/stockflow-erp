import { Prisma } from "../../../generated/prisma/client";

export const MAX_TRANSACTION_ATTEMPTS = 3;

export function isSerializationConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}
