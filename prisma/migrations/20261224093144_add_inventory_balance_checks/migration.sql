-- CreateTable
CREATE TABLE "inventory_balances" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "on_hand_qty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reserved_qty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_balances_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inventory_balances_warehouse_id_product_id_key"
ON "inventory_balances"("warehouse_id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_balances_organization_id_id_key"
ON "inventory_balances"("organization_id", "id");

-- AddForeignKey: Organization
ALTER TABLE "inventory_balances"
ADD CONSTRAINT "inventory_balances_organization_id_fkey"
FOREIGN KEY ("organization_id")
REFERENCES "organizations"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: Warehouse (Composite)
ALTER TABLE "inventory_balances"
ADD CONSTRAINT "inventory_balances_organization_id_warehouse_id_fkey"
FOREIGN KEY ("organization_id", "warehouse_id")
REFERENCES "warehouses"("organization_id", "id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: Product (Composite)
ALTER TABLE "inventory_balances"
ADD CONSTRAINT "inventory_balances_organization_id_product_id_fkey"
FOREIGN KEY ("organization_id", "product_id")
REFERENCES "products"("organization_id", "id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- Prevent negative physical stock
ALTER TABLE "inventory_balances"
ADD CONSTRAINT "inventory_balances_on_hand_qty_check"
CHECK ("on_hand_qty" >= 0);

-- Prevent negative reserved stock
ALTER TABLE "inventory_balances"
ADD CONSTRAINT "inventory_balances_reserved_qty_check"
CHECK ("reserved_qty" >= 0);

-- Reserved stock cannot exceed physical stock
ALTER TABLE "inventory_balances"
ADD CONSTRAINT "inventory_balances_reserved_not_exceed_on_hand_check"
CHECK ("reserved_qty" <= "on_hand_qty");