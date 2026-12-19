-- Add persistent per-customer shopping cart table
CREATE TABLE IF NOT EXISTS "customer_cart_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "customer_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1 CHECK ("quantity" > 0),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_cart_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "customer_cart_items_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "customer_cart_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "customer_cart_items_customer_id_product_id_key" ON "customer_cart_items"("customer_id", "product_id");
CREATE INDEX IF NOT EXISTS "customer_cart_items_customer_id_idx" ON "customer_cart_items"("customer_id");
