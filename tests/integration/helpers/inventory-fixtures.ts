import { randomUUID } from "node:crypto";

import { prisma } from "../../../src/lib/prisma";
import type { InventoryOperationInput } from "../../../src/modules/inventory/inventory.types";

export async function createInventoryFixture() {
  const suffix = randomUUID();
  const unit = await prisma.unitOfMeasurement.findUnique({
    where: { code: "KG" },
    select: { id: true, isActive: true },
  });

  if (!unit || !unit.isActive) {
    throw new Error(
      'Integration test prerequisite missing: active "KG" measurement unit. Run the Prisma seed command.',
    );
  }

  const records = await prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({
      data: {
        name: `Integration Test Organization ${suffix}`,
        slug: `integration-test-${suffix}`,
        email: `integration-${suffix}@example.test`,
        country: "Sri Lanka",
        currency: "LKR",
      },
    });

    const user = await tx.user.create({
      data: {
        name: "Integration Test User",
        email: `integration-user-${suffix}@example.test`,
        passwordHash: "integration-test-password-hash",
      },
    });

    const membership = await tx.membership.create({
      data: {
        userId: user.id,
        organizationId: organization.id,
        role: "INVENTORY_STAFF",
      },
    });

    const warehouse = await tx.warehouse.create({
      data: {
        organizationId: organization.id,
        name: "Integration Test Warehouse",
        code: `WH-${suffix}`,
        address: "Integration Test Address",
      },
    });

    const category = await tx.category.create({
      data: {
        organizationId: organization.id,
        name: `Integration Test Category ${suffix}`,
      },
    });

    const product = await tx.product.create({
      data: {
        organizationId: organization.id,
        categoryId: category.id,
        unitId: unit.id,
        sku: `TEST-${suffix}`,
        name: "Integration Test Product",
        costPrice: "100.00",
        sellingPrice: "150.00",
      },
    });

    return {
      organizationId: organization.id,
      userId: user.id,
      membershipId: membership.id,
      warehouseId: warehouse.id,
      categoryId: category.id,
      productId: product.id,
    };
  });

  const input: InventoryOperationInput = {
    organizationId: records.organizationId,
    warehouseId: records.warehouseId,
    productId: records.productId,
    membershipId: records.membershipId,
    quantity: "50.000",
  };

  async function cleanup(): Promise<void> {
    await prisma.$transaction(async (tx) => {
      // Delete reversal movements before the movements they reference.
      // Repeat to support reversal chains of arbitrary depth.
      while (true) {
        const deleted = await tx.stockMovement.deleteMany({
          where: {
            organizationId: records.organizationId,
            reversals: { none: {} },
          },
        });

        if (deleted.count === 0) {
          break;
        }
      }

      await tx.inventoryBalance.deleteMany({
        where: { organizationId: records.organizationId },
      });

      await tx.product.deleteMany({
        where: { organizationId: records.organizationId },
      });

      await tx.category.deleteMany({
        where: { organizationId: records.organizationId },
      });

      await tx.warehouse.deleteMany({
        where: { organizationId: records.organizationId },
      });

      await tx.membership.deleteMany({
        where: { organizationId: records.organizationId },
      });

      await tx.user.deleteMany({
        where: { id: records.userId },
      });

      await tx.organization.deleteMany({
        where: { id: records.organizationId },
      });
    });
  }

  return {
    ...records,
    input,
    cleanup,
  };
}
