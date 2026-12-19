-- Add unit (kg, gram, pack, piece, etc.) and MOQ (Minimum Order Quantity) to products
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "unit" VARCHAR(30) NOT NULL DEFAULT 'piece',
  ADD COLUMN IF NOT EXISTS "moq" INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_moq_check'
  ) THEN
    ALTER TABLE "products" ADD CONSTRAINT "products_moq_check" CHECK ("moq" >= 1);
  END IF;
END $$;
