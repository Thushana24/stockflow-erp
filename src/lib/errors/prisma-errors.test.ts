import { describe, expect, test } from "vitest";
import { Prisma } from "../../../generated/prisma/client";
import { handlePrismaError } from "./prisma-errors";

describe("handlePrismaError", () => {
  test("should handle P2002 unique constraint violation", () => {
    const error = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toEqual({
      code: "unique-constraint-violation",
      message: "A record with this value already exists.",
      status: 409,
    });
  });

  test("should handle P2003 foreign-key-constraint-violation", () => {
    const error = new Prisma.PrismaClientKnownRequestError("Foreign key constraint failed", {
      code: "P2003",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toEqual({
      code: "foreign-key-constraint-violation",
      message: "This operation violates a database relationship.",
      status: 409,
    });
  });

  test("should handle P2025 record-not-found", () => {
    const error = new Prisma.PrismaClientKnownRequestError("record-not-found", {
      code: "P2025",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toEqual({
      code: "record-not-found",
      message: "The requested record was not found.",
      status: 404,
    });
  });

  test("should handle P2014 relation-constraint-violation", () => {
    const error = new Prisma.PrismaClientKnownRequestError("relation-constraint-violation", {
      code: "P2014",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toEqual({
      code: "relation-constraint-violation",
      message: "This operation violates a required relationship.",
      status: 409,
    });
  });

  test("should handle P2021 database-schema-error", () => {
    const error = new Prisma.PrismaClientKnownRequestError("database-schema-error", {
      code: "P2021",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toEqual({
      code: "database-schema-error",
      message: "A database configuration error occurred.",
      status: 500,
    });
  });

  test("should handle P2022 database-schema-error", () => {
    const error = new Prisma.PrismaClientKnownRequestError("database-schema-error", {
      code: "P2022",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toEqual({
      code: "database-schema-error",
      message: "A database configuration error occurred.",
      status: 500,
    });
  });

  test("should handle null unknown Prisma error codes", () => {
    const error = new Prisma.PrismaClientKnownRequestError("unknown Prisma error codes", {
      code: "P9999",
      clientVersion: "7.10.1",
    });

    const result = handlePrismaError(error);

    expect(result).toBeNull();
  });
});
