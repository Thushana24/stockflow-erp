import { Prisma } from "../../../generated/prisma/client";

type PrismaErrorResponse = {
  code: string;
  message: string;
  status: number;
};

export function handlePrismaError(error: unknown): PrismaErrorResponse | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }

  switch (error.code) {
    case "P2002":
      return {
        code: "unique-constraint-violation",
        message: "A record with this value already exists.",
        status: 409,
      };

    case "P2003":
      return {
        code: "foreign-key-constraint-violation",
        message: "This operation violates a database relationship.",
        status: 409,
      };

    case "P2025":
      return {
        code: "record-not-found",
        message: "The requested record was not found.",
        status: 404,
      };

    case "P2014":
      return {
        code: "relation-constraint-violation",
        message: "This operation violates a required relationship.",
        status: 409,
      };

    case "P2021":
    case "P2022":
      return {
        code: "database-schema-error",
        message: "A database configuration error occurred.",
        status: 500,
      };

    default:
      return null;
  }
}
