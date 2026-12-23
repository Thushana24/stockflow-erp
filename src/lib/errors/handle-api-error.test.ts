import { afterEach, describe, expect, test, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client";
import { z } from "zod";
import { AppError } from "./app-error";
import { handleApiError } from "./handle-api-error";
import { logger } from "../logger";

describe("handleApiError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("should handle AppError correctly", async () => {
    const error = new AppError(404, "organization-not-found", "Organization not found.");

    const response = handleApiError(error);

    expect(response.status).toBe(404);

    const body = await response.json();

    expect(body).toEqual({
      success: false,
      error: {
        code: "organization-not-found",
        message: "Organization not found.",
      },
    });
  });

  test("should handle Prisma unique constraint errors", async () => {
    const error = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "7.10.1",
    });

    const response = handleApiError(error);

    expect(response.status).toBe(409);

    const body = await response.json();

    expect(body).toEqual({
      success: false,
      error: {
        code: "unique-constraint-violation",
        message: "A record with this value already exists.",
      },
    });
  });

  test("should handle Zod validation errors", async () => {
    const schema = z.object({
      email: z.email(),
    });

    const result = schema.safeParse({
      email: "invalid-email",
    });

    if (result.success) {
      throw new Error("Expected validation to fail");
    }

    const response = handleApiError(result.error);

    expect(response.status).toBe(400);

    const body = await response.json();

    expect(body).toEqual({
      success: false,
      error: {
        code: "validation-error",
        message: "Validation failed.",
        details: [
          {
            field: "email",
            message: expect.any(String),
          },
        ],
      },
    });
  });

  test("should log unexpected errors and return a safe response", async () => {
    const error = new Error("Database connection failed");

    const loggerSpy = vi.spyOn(logger, "error");

    const response = handleApiError(error);

    expect(response.status).toBe(500);

    expect(loggerSpy).toHaveBeenCalledWith({ err: error }, "Unhandled API error");

    const body = await response.json();

    expect(body).toEqual({
      success: false,
      error: {
        code: "internal-server-error",
        message: "An unexpected error occurred.",
      },
    });

    expect(JSON.stringify(body)).not.toContain(error.message);
  });
});
