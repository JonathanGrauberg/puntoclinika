ALTER TABLE "Practica"
  ADD COLUMN "preparacion" TEXT,
  ADD COLUMN "otrosNombres" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "requierePedidoMedico" BOOLEAN NOT NULL DEFAULT true;
