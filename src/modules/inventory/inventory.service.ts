import { Prisma } from "../../../generated/prisma/client";
import { StockMovementType } from "../../../generated/prisma/enums";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors/app-error";

import { inventoryOperationSchema } from "./inventory.validation";
import type { InventoryOperationInput, InventoryOperationResult } from "./inventory.types";
import { MAX_TRANSACTION_ATTEMPTS, isSerializationConflict } from "@/lib/database/transaction";

export async function receiveStock(
  input: InventoryOperationInput,
): Promise<InventoryOperationResult> {
  // 1. Validate input
  const validatedInput = inventoryOperationSchema.parse(input);

  const quantity = new Prisma.Decimal(validatedInput.quantity);

  // 2. Execute transaction with retry protection
  for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx): Promise<InventoryOperationResult> => {
          // 3. Verify warehouse ownership and status
          const warehouse = await tx.warehouse.findFirst({
            where: {
              id: validatedInput.warehouseId,
              organizationId: validatedInput.organizationId,
            },
            select: {
              id: true,
              isActive: true,
            },
          });

          if (!warehouse) {
            throw new AppError(
              404,
              "warehouse-not-found",
              "Warehouse not found in this organization.",
            );
          }

          if (!warehouse.isActive) {
            throw new AppError(
              409,
              "warehouse-inactive",
              "Cannot receive stock into an inactive warehouse.",
            );
          }

          // 4. Verify product ownership and status
          const product = await tx.product.findFirst({
            where: {
              id: validatedInput.productId,
              organizationId: validatedInput.organizationId,
            },
            select: {
              id: true,
              isActive: true,
            },
          });

          if (!product) {
            throw new AppError(404, "product-not-found", "Product not found in this organization.");
          }

          if (!product.isActive) {
            throw new AppError(
              409,
              "product-inactive",
              "Cannot receive stock for an inactive product.",
            );
          }

          // 5. Verify employee membership
          const membership = await tx.membership.findFirst({
            where: {
              id: validatedInput.membershipId,
              organizationId: validatedInput.organizationId,
            },
            select: {
              id: true,
              isActive: true,
            },
          });

          if (!membership) {
            throw new AppError(
              404,
              "membership-not-found",
              "Membership not found in this organization.",
            );
          }

          if (!membership.isActive) {
            throw new AppError(403, "membership-inactive", "This membership is inactive.");
          }

          // 6. Create or increment inventory balance
          const balance = await tx.inventoryBalance.upsert({
            where: {
              warehouseId_productId: {
                warehouseId: validatedInput.warehouseId,
                productId: validatedInput.productId,
              },
            },

            create: {
              organizationId: validatedInput.organizationId,
              warehouseId: validatedInput.warehouseId,
              productId: validatedInput.productId,
              quantityOnHand: quantity,
              quantityReserved: new Prisma.Decimal(0),
            },

            update: {
              quantityOnHand: {
                increment: quantity,
              },
            },
          });

          // 7. Create permanent stock movement record
          const movement = await tx.stockMovement.create({
            data: {
              organizationId: validatedInput.organizationId,
              warehouseId: validatedInput.warehouseId,
              productId: validatedInput.productId,
              membershipId: validatedInput.membershipId,

              movementType: StockMovementType.PURCHASE_RECEIPT,
              quantity,

              notes: validatedInput.notes,
              referenceType: validatedInput.referenceType,
              referenceId: validatedInput.referenceId,
            },
          });

          // 8. Calculate available quantity
          const availableQuantity = balance.quantityOnHand.minus(balance.quantityReserved);

          // 9. Return operation result
          return {
            movementId: movement.id,
            balanceId: balance.id,
            movementType: movement.movementType,
            quantity: movement.quantity.toString(),
            quantityOnHand: balance.quantityOnHand.toString(),
            quantityReserved: balance.quantityReserved.toString(),
            availableQuantity: availableQuantity.toString(),
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (isSerializationConflict(error)) {
        if (attempt < MAX_TRANSACTION_ATTEMPTS) {
          continue;
        }

        throw new AppError(
          503,
          "inventory-transaction-failed",
          "Unable to complete the inventory operation. Please try again.",
        );
      }

      throw error;
    }
  }

  throw new AppError(
    503,
    "inventory-transaction-failed",
    "Unable to complete the inventory operation. Please try again.",
  );
}
