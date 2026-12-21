import { describe, expect, test } from "vitest";
import { z } from "zod";
import { handleZodError } from "./zod-errors";

describe("handleZodError", () => {
  test("should handle a Zod validation error", () => {
    const schema = z.object({
      email: z.email(),
    });

    const result = schema.safeParse({
      email: "invalid-email",
    });

    if (result.success) {
      throw new Error("Expected validation to fail");
    }

    const response = handleZodError(result.error);

    expect(response).toEqual({
      code: "validation-error",
      message: "Validation failed.",
      status: 400,
      errors: [
        {
          field: "email",
          message: expect.any(String),
        },
      ],
    });
  });

  test("should handle multiple validation issues", () => {
    const schema = z.object({
      email: z.email(),
      password: z.string().min(8),
      name: z.string().min(3),
    });

    const result = schema.safeParse({
      email: "invalid-email",
      password: "123",
      name: "Jo",
    });

    if (result.success) {
      throw new Error("Expected validation to fail");
    }

    const response = handleZodError(result.error);

    expect(response?.errors).toHaveLength(3);

    expect(response?.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "email" }),
        expect.objectContaining({ field: "password" }),
        expect.objectContaining({ field: "name" }),
      ]),
    );
  });

  test("should handle nested field paths", () => {
    const schema = z.object({
      address: z.object({
        city: z.string().min(1),
      }),
    });

    const result = schema.safeParse({
      address: {
        city: "",
      },
    });

    if (result.success) {
      throw new Error("Expected validation to fail");
    }

    const response = handleZodError(result.error);

    expect(response?.errors).toEqual([
      {
        field: "address.city",
        message: expect.any(String),
      },
    ]);
  });

  test("should return null for a normal JavaScript error", () => {
    const error = new Error("Something went wrong");

    const response = handleZodError(error);

    expect(response).toBeNull();
  });

  test("should return null for a non-error value", () => {
    const response = handleZodError("Something went wrong");

    expect(response).toBeNull();
  });
});
