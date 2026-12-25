import { z } from "zod";

const quantitySchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,3})?$/, {
    message: "Quantity must be a valid positive decimal with up to 3 decimal places.",
  })
  .refine((value) => /[1-9]/.test(value.replace(".", "")), {
    message: "Quantity must be greater than zero.",
  })
  .refine(
    (value) => {
      const integerPart = value.split(".")[0];
      const significantIntegerDigits = integerPart.replace(/^0+/, "").length;

      return significantIntegerDigits <= 11;
    },
    {
      message: "Quantity exceeds the maximum allowed value for Decimal(14,3).",
    },
  );

export const inventoryOperationSchema = z.object({
  organizationId: z.uuid(),
  warehouseId: z.uuid(),
  productId: z.uuid(),
  membershipId: z.uuid(),
  quantity: quantitySchema,
  notes: z.string().optional(),
  referenceType: z.string().trim().max(50).optional(),
  referenceId: z.uuid().optional(),
});
