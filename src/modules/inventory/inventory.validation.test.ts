import { describe, expect, test } from "vitest";

import { inventoryOperationSchema } from "./inventory.validation";

const validInput = {
  organizationId: "550e8400-e29b-41d4-a716-446655440000",
  warehouseId: "550e8400-e29b-41d4-a716-446655440001",
  productId: "550e8400-e29b-41d4-a716-446655440002",
  membershipId: "550e8400-e29b-41d4-a716-446655440003",
  quantity: "50.000",
};

describe("inventoryOperationSchema", () => {
  describe("quantity validation", () => {
    test.each(["0", "0.000", "00.000", "-10", "-0.001"])(
      "rejects zero or negative quantity: %s",
      (quantity) => {
        const result = inventoryOperationSchema.safeParse({
          ...validInput,
          quantity,
        });

        expect(result.success).toBe(false);
      },
    );

    test.each(["1.0000", "1.1234", "10.12345", "abc", "1.2.3", ""])(
      "rejects invalid decimal quantity: %s",
      (quantity) => {
        const result = inventoryOperationSchema.safeParse({
          ...validInput,
          quantity,
        });

        expect(result.success).toBe(false);
      },
    );

    test.each(["0.001", "1", "1.1", "1.12", "1.123", "50.000"])(
      "accepts valid positive quantity: %s",
      (quantity) => {
        const result = inventoryOperationSchema.safeParse({
          ...validInput,
          quantity,
        });

        expect(result.success).toBe(true);
      },
    );

    test("accepts the maximum Decimal(14,3) quantity", () => {
      const result = inventoryOperationSchema.safeParse({
        ...validInput,
        quantity: "99999999999.999",
      });

      expect(result.success).toBe(true);
    });

    test.each(["100000000000", "100000000000.001"])(
      "rejects quantity exceeding Decimal(14,3): %s",
      (quantity) => {
        const result = inventoryOperationSchema.safeParse({
          ...validInput,
          quantity,
        });

        expect(result.success).toBe(false);
      },
    );
  });

  describe("UUID validation", () => {
    test.each(["organizationId", "warehouseId", "productId", "membershipId"] as const)(
      "rejects an invalid %s",
      (field) => {
        const result = inventoryOperationSchema.safeParse({
          ...validInput,
          [field]: "invalid-uuid",
        });

        expect(result.success).toBe(false);
      },
    );

    test("rejects an invalid optional referenceId", () => {
      const result = inventoryOperationSchema.safeParse({
        ...validInput,
        referenceId: "invalid-uuid",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("optional field validation", () => {
    test("accepts a referenceType containing 50 characters", () => {
      const result = inventoryOperationSchema.safeParse({
        ...validInput,
        referenceType: "A".repeat(50),
      });

      expect(result.success).toBe(true);
    });

    test("rejects a referenceType containing more than 50 characters", () => {
      const result = inventoryOperationSchema.safeParse({
        ...validInput,
        referenceType: "A".repeat(51),
      });

      expect(result.success).toBe(false);
    });

    test("accepts omitted optional fields", () => {
      const result = inventoryOperationSchema.safeParse(validInput);

      expect(result.success).toBe(true);
    });
  });

  describe("required fields", () => {
    test.each(["organizationId", "warehouseId", "productId", "membershipId", "quantity"] as const)(
      "rejects missing %s",
      (field) => {
        const input = { ...validInput };
        delete (input as Partial<typeof validInput>)[field];

        const result = inventoryOperationSchema.safeParse(input);

        expect(result.success).toBe(false);
      },
    );
  });
});
