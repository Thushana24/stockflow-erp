import { afterEach, describe, expect, test } from "vitest";
import { receiveStock } from "./inventory.service";
import { prisma } from "../../lib/prisma";
import { createInventoryFixture } from "../../../tests/integration/helpers/inventory-fixtures";
describe("Inventory integration fixtures", () => {
  let fixture: Awaited<ReturnType<typeof createInventoryFixture>> | undefined;
  let secondFixture: Awaited<ReturnType<typeof createInventoryFixture>> | undefined;

  afterEach(async () => {
    if (secondFixture) {
      await secondFixture.cleanup();
      secondFixture = undefined;
    }

    if (fixture) {
      await fixture.cleanup();
      fixture = undefined;
    }
  });

  test("creates and safely cleans up all required inventory records", async () => {
    fixture = await createInventoryFixture();

    const organization = await prisma.organization.findUnique({
      where: { id: fixture.organizationId },
    });

    const user = await prisma.user.findUnique({
      where: { id: fixture.userId },
    });

    const membership = await prisma.membership.findUnique({
      where: { id: fixture.membershipId },
    });

    const warehouse = await prisma.warehouse.findUnique({
      where: { id: fixture.warehouseId },
    });

    const category = await prisma.category.findUnique({
      where: { id: fixture.categoryId },
    });

    const product = await prisma.product.findUnique({
      where: { id: fixture.productId },
    });

    expect(organization).not.toBeNull();
    expect(user).not.toBeNull();
    expect(membership).not.toBeNull();
    expect(warehouse).not.toBeNull();
    expect(category).not.toBeNull();
    expect(product).not.toBeNull();

    expect(fixture.input.quantity).toBe("50.000");

    // Explicitly test cleanup.
    await fixture.cleanup();

    const deletedOrganization = await prisma.organization.findUnique({
      where: { id: fixture.organizationId },
    });

    const deletedProduct = await prisma.product.findUnique({
      where: { id: fixture.productId },
    });

    expect(deletedOrganization).toBeNull();
    expect(deletedProduct).toBeNull();
  });

  test("receives stock and persists the movement and inventory balance", async () => {
    fixture = await createInventoryFixture();

    const result = await receiveStock(fixture.input);

    // Verify the service response.
    expect(result.movementType).toBe("PURCHASE_RECEIPT");
    expect(result.quantity).toBe("50");
    expect(result.quantityOnHand).toBe("50");
    expect(result.quantityReserved).toBe("0");
    expect(result.availableQuantity).toBe("50");

    // Verify the persisted inventory balance.
    const balance = await prisma.inventoryBalance.findUnique({
      where: {
        warehouseId_productId: {
          warehouseId: fixture.warehouseId,
          productId: fixture.productId,
        },
      },
    });

    expect(balance).not.toBeNull();
    expect(balance!.quantityOnHand.toString()).toBe("50");
    expect(balance!.quantityReserved.toString()).toBe("0");

    // Verify the permanent stock movement.
    const movement = await prisma.stockMovement.findUnique({
      where: { id: result.movementId },
    });

    expect(movement).not.toBeNull();
    expect(movement!.organizationId).toBe(fixture.organizationId);
    expect(movement!.warehouseId).toBe(fixture.warehouseId);
    expect(movement!.productId).toBe(fixture.productId);
    expect(movement!.membershipId).toBe(fixture.membershipId);
    expect(movement!.movementType).toBe("PURCHASE_RECEIPT");
    expect(movement!.quantity.toString()).toBe("50");
  });

  test("increments the existing balance when stock is received multiple times", async () => {
    fixture = await createInventoryFixture();

    const firstReceipt = await receiveStock({
      ...fixture.input,
      quantity: "50.000",
    });

    const secondReceipt = await receiveStock({
      ...fixture.input,
      quantity: "25.000",
    });

    // Both receipts must create separate movements.
    expect(firstReceipt.movementId).not.toBe(secondReceipt.movementId);

    // The balance must accumulate both receipts.
    const balance = await prisma.inventoryBalance.findUnique({
      where: {
        warehouseId_productId: {
          warehouseId: fixture.warehouseId,
          productId: fixture.productId,
        },
      },
    });

    expect(balance).not.toBeNull();
    expect(balance!.quantityOnHand.toString()).toBe("75");
    expect(balance!.quantityReserved.toString()).toBe("0");

    // Both movements must be permanently recorded.
    const movementCount = await prisma.stockMovement.count({
      where: {
        organizationId: fixture.organizationId,
        warehouseId: fixture.warehouseId,
        productId: fixture.productId,
      },
    });

    expect(movementCount).toBe(2);

    expect(secondReceipt.quantityOnHand).toBe("75");
    expect(secondReceipt.availableQuantity).toBe("75");
  });

  test("prevents inventory operations using resources from another organization", async () => {
    fixture = await createInventoryFixture();
    secondFixture = await createInventoryFixture();

    // Organization A must not use Organization B's warehouse.
    await expect(
      receiveStock({
        ...fixture.input,
        warehouseId: secondFixture.warehouseId,
      }),
    ).rejects.toMatchObject({
      code: "warehouse-not-found",
    });

    // Organization A must not use Organization B's product.
    await expect(
      receiveStock({
        ...fixture.input,
        productId: secondFixture.productId,
      }),
    ).rejects.toMatchObject({
      code: "product-not-found",
    });

    // Organization A must not use Organization B's membership.
    await expect(
      receiveStock({
        ...fixture.input,
        membershipId: secondFixture.membershipId,
      }),
    ).rejects.toMatchObject({
      code: "membership-not-found",
    });

    // Neither organization should have received stock.
    const balanceCount = await prisma.inventoryBalance.count({
      where: {
        organizationId: {
          in: [fixture.organizationId, secondFixture.organizationId],
        },
      },
    });

    const movementCount = await prisma.stockMovement.count({
      where: {
        organizationId: {
          in: [fixture.organizationId, secondFixture.organizationId],
        },
      },
    });

    expect(balanceCount).toBe(0);
    expect(movementCount).toBe(0);
  });

  test("rejects inactive warehouses, products, and memberships", async () => {
    fixture = await createInventoryFixture();

    // Deactivate the warehouse.
    await prisma.warehouse.update({
      where: { id: fixture.warehouseId },
      data: { isActive: false },
    });

    await expect(receiveStock(fixture.input)).rejects.toMatchObject({
      code: "warehouse-inactive",
    });

    // Reactivate the warehouse and deactivate the product.
    await prisma.warehouse.update({
      where: { id: fixture.warehouseId },
      data: { isActive: true },
    });

    await prisma.product.update({
      where: { id: fixture.productId },
      data: { isActive: false },
    });

    await expect(receiveStock(fixture.input)).rejects.toMatchObject({
      code: "product-inactive",
    });

    // Reactivate the product and deactivate the membership.
    await prisma.product.update({
      where: { id: fixture.productId },
      data: { isActive: true },
    });

    await prisma.membership.update({
      where: { id: fixture.membershipId },
      data: { isActive: false },
    });

    await expect(receiveStock(fixture.input)).rejects.toMatchObject({
      code: "membership-inactive",
    });

    // Verify rejected operations did not modify inventory.
    const balanceCount = await prisma.inventoryBalance.count({
      where: { organizationId: fixture.organizationId },
    });

    const movementCount = await prisma.stockMovement.count({
      where: { organizationId: fixture.organizationId },
    });

    expect(balanceCount).toBe(0);
    expect(movementCount).toBe(0);
  });

  test("rolls back the inventory balance when stock movement creation fails", async () => {
    fixture = await createInventoryFixture();

    const triggerName = "test_reject_stock_movement";
    const functionName = "test_reject_stock_movement_fn";

    try {
      // Create a PostgreSQL function that deliberately rejects stock movements.
      await prisma.$executeRaw`
        CREATE OR REPLACE FUNCTION test_reject_stock_movement_fn()
        RETURNS TRIGGER AS $$
        BEGIN
          RAISE EXCEPTION 'Simulated stock movement failure';
        END;
        $$ LANGUAGE plpgsql;
      `;

      // Attach the trigger to stock movement inserts.
      await prisma.$executeRaw`
        CREATE TRIGGER test_reject_stock_movement
        BEFORE INSERT ON stock_movements
        FOR EACH ROW
        EXECUTE FUNCTION test_reject_stock_movement_fn();
      `;

      // The balance upsert should happen, but movement insertion must fail.
      await expect(receiveStock(fixture.input)).rejects.toThrow("Simulated stock movement failure");

      // The entire transaction must have been rolled back.
      const balanceCount = await prisma.inventoryBalance.count({
        where: {
          organizationId: fixture.organizationId,
        },
      });

      const movementCount = await prisma.stockMovement.count({
        where: {
          organizationId: fixture.organizationId,
        },
      });

      expect(balanceCount).toBe(0);
      expect(movementCount).toBe(0);
    } finally {
      // Always remove the test trigger and function.
      await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${triggerName}" ON stock_movements`);

      await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS "${functionName}"()`);
    }
  });

  test("handles concurrent stock receipts without losing inventory quantities", async () => {
    fixture = await createInventoryFixture();

    // Start two independent stock receipt transactions concurrently.
    const [firstReceipt, secondReceipt] = await Promise.all([
      receiveStock({
        ...fixture.input,
        quantity: "50.000",
      }),
      receiveStock({
        ...fixture.input,
        quantity: "30.000",
      }),
    ]);

    // Both operations must succeed and create separate movements.
    expect(firstReceipt.movementId).not.toBe(secondReceipt.movementId);

    // Verify the final inventory balance.
    const balance = await prisma.inventoryBalance.findUnique({
      where: {
        warehouseId_productId: {
          warehouseId: fixture.warehouseId,
          productId: fixture.productId,
        },
      },
    });

    expect(balance).not.toBeNull();
    expect(balance!.quantityOnHand.toString()).toBe("80");
    expect(balance!.quantityReserved.toString()).toBe("0");

    // Verify both movements were permanently recorded.
    const movementCount = await prisma.stockMovement.count({
      where: {
        organizationId: fixture.organizationId,
        warehouseId: fixture.warehouseId,
        productId: fixture.productId,
      },
    });

    expect(movementCount).toBe(2);

    const movementAggregate = await prisma.stockMovement.aggregate({
      where: {
        organizationId: fixture.organizationId,
        warehouseId: fixture.warehouseId,
        productId: fixture.productId,
      },
      _sum: {
        quantity: true,
      },
    });

    expect(movementAggregate._sum.quantity?.toString()).toBe("80");
  });
});
