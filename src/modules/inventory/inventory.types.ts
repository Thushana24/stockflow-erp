import type { z } from "zod";
import type { StockMovementType } from "../../../generated/prisma/enums";

import type { inventoryOperationSchema } from "./inventory.validation";

export type InventoryOperationInput = z.infer<typeof inventoryOperationSchema>;

export interface InventoryOperationResult {
  movementId: string;
  balanceId: string;
  movementType: StockMovementType;
  quantity: string;
  quantityOnHand: string;
  quantityReserved: string;
  availableQuantity: string;
}
