import { beforeEach, describe, expect, test, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client";
import { StockMovementType } from "../../../generated/prisma/enums";
import { AppError } from "../../lib/errors/app-error";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  warehouseFindFirst: vi.fn(),
  productFindFirst: vi.fn(),
  membershipFindFirst: vi.fn(),
  inventoryBalanceUpsert: vi.fn(),
  stockMovementCreate: vi.fn(),
}));

vi.mock("../../lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
  },
}));

import { receiveStock } from "./inventory.service";

const validInput = {
  organizationId: "550e8400-e29b-41d4-a716-446655440000",
  warehouseId: "550e8400-e29b-41d4-a716-446655440001",
  productId: "550e8400-e29b-41d4-a716-446655440002",
  membershipId: "550e8400-e29b-41d4-a716-446655440003",
  quantity: "50.000",
};

const mockBalance = {
  id: "balance-001",
  quantityOnHand: new Prisma.Decimal("150.000"),
  quantityReserved: new Prisma.Decimal("20.000"),
};

const mockMovement = {
  id: "movement-001",
  movementType: StockMovementType.PURCHASE_RECEIPT,
  quantity: new Prisma.Decimal("50.000"),
};

describe("receiveStock", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (callback) =>
      callback({
        warehouse: {
          findFirst: mocks.warehouseFindFirst,
        },
        product: {
          findFirst: mocks.productFindFirst,
        },
        membership: {
          findFirst: mocks.membershipFindFirst,
        },
        inventoryBalance: {
          upsert: mocks.inventoryBalanceUpsert,
        },
        stockMovement: {
          create: mocks.stockMovementCreate,
        },
      }),
    );

    mocks.warehouseFindFirst.mockResolvedValue({
      id: validInput.warehouseId,
      isActive: true,
    });

    mocks.productFindFirst.mockResolvedValue({
      id: validInput.productId,
      isActive: true,
    });

    mocks.membershipFindFirst.mockResolvedValue({
      id: validInput.membershipId,
      isActive: true,
    });

    mocks.inventoryBalanceUpsert.mockResolvedValue(mockBalance);

    mocks.stockMovementCreate.mockResolvedValue(mockMovement);
  });

  test("receives stock and updates inventory balance", async () => {
    const result = await receiveStock(validInput);

    expect(result).toEqual({
      movementId: "movement-001",
      balanceId: "balance-001",
      movementType: StockMovementType.PURCHASE_RECEIPT,
      quantity: "50",
      quantityOnHand: "150",
      quantityReserved: "20",
      availableQuantity: "130",
    });

    expect(mocks.transaction).toHaveBeenCalledOnce();

    expect(mocks.inventoryBalanceUpsert).toHaveBeenCalledOnce();

    expect(mocks.stockMovementCreate).toHaveBeenCalledOnce();
  });

  test("rejects zero quantity", async () => {
    await expect(
      receiveStock({
        ...validInput,
        quantity: "0",
      }),
    ).rejects.toThrow();

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  test("rejects negative quantity", async () => {
    await expect(
      receiveStock({
        ...validInput,
        quantity: "-10",
      }),
    ).rejects.toThrow();

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  test("rejects invalid warehouse", async () => {
    mocks.warehouseFindFirst.mockResolvedValue(null);

    await expect(receiveStock(validInput)).rejects.toMatchObject({
      statusCode: 404,
      code: "warehouse-not-found",
    });

    expect(mocks.inventoryBalanceUpsert).not.toHaveBeenCalled();
    expect(mocks.stockMovementCreate).not.toHaveBeenCalled();
  });

  test("rejects inactive warehouse", async () => {
    mocks.warehouseFindFirst.mockResolvedValue({
      id: validInput.warehouseId,
      isActive: false,
    });

    await expect(receiveStock(validInput)).rejects.toBeInstanceOf(AppError);

    expect(mocks.inventoryBalanceUpsert).not.toHaveBeenCalled();
  });

  test("rejects inactive product", async () => {
    mocks.productFindFirst.mockResolvedValue({
      id: validInput.productId,
      isActive: false,
    });

    await expect(receiveStock(validInput)).rejects.toMatchObject({
      statusCode: 409,
      code: "product-inactive",
    });

    expect(mocks.inventoryBalanceUpsert).not.toHaveBeenCalled();
  });

  test("rejects inactive membership", async () => {
    mocks.membershipFindFirst.mockResolvedValue({
      id: validInput.membershipId,
      isActive: false,
    });

    await expect(receiveStock(validInput)).rejects.toMatchObject({
      statusCode: 403,
      code: "membership-inactive",
    });

    expect(mocks.inventoryBalanceUpsert).not.toHaveBeenCalled();
  });

  test("retries a transaction after a serialization conflict", async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError(
      "Transaction failed due to a write conflict or a deadlock.",
      {
        code: "P2034",
        clientVersion: "7.10.1",
      },
    );

    mocks.transaction.mockRejectedValueOnce(conflict);

    const result = await receiveStock(validInput);

    expect(result.movementId).toBe("movement-001");
    expect(mocks.transaction).toHaveBeenCalledTimes(2);
    expect(mocks.inventoryBalanceUpsert).toHaveBeenCalledOnce();
    expect(mocks.stockMovementCreate).toHaveBeenCalledOnce();
  });

  test("returns a 503 error after all transaction attempts fail", async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError(
      "Transaction failed due to a write conflict or a deadlock.",
      {
        code: "P2034",
        clientVersion: "7.10.1",
      },
    );

    mocks.transaction.mockRejectedValue(conflict);

    await expect(receiveStock(validInput)).rejects.toMatchObject({
      statusCode: 503,
      code: "inventory-transaction-failed",
    });

    expect(mocks.transaction).toHaveBeenCalledTimes(3);
    expect(mocks.inventoryBalanceUpsert).not.toHaveBeenCalled();
    expect(mocks.stockMovementCreate).not.toHaveBeenCalled();
  });
});
