-- AlterEnum
ALTER TYPE "TipoEventoCaso" ADD VALUE 'CAMBIO_ESTADO';

-- AlterTable
ALTER TABLE "EventoCaso" ADD COLUMN     "estadoNuevo" "EstadoCaso";

-- CreateTable
CREATE TABLE "MaterialCaso" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "casoId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "codigo" TEXT,
    "nombre" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(18,2) NOT NULL,
    "agregadoPorId" INTEGER NOT NULL,
    "agregadoPorNombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialCaso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MaterialCaso_casoId_idx" ON "MaterialCaso"("casoId");

-- CreateIndex
CREATE INDEX "MaterialCaso_piezaId_idx" ON "MaterialCaso"("piezaId");

-- CreateIndex
CREATE INDEX "MaterialCaso_empresaId_idx" ON "MaterialCaso"("empresaId");

-- AddForeignKey
ALTER TABLE "MaterialCaso" ADD CONSTRAINT "MaterialCaso_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialCaso" ADD CONSTRAINT "MaterialCaso_casoId_fkey" FOREIGN KEY ("casoId") REFERENCES "Caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialCaso" ADD CONSTRAINT "MaterialCaso_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialCaso" ADD CONSTRAINT "MaterialCaso_agregadoPorId_fkey" FOREIGN KEY ("agregadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de integridad para los materiales y eventos de casos.

-- 1. Validar cantidades, precios y subtotales de los materiales.
ALTER TABLE "MaterialCaso"
  ADD CONSTRAINT "MaterialCaso_cantidad_valida" CHECK ("cantidad" BETWEEN 1 AND 10000),
  ADD CONSTRAINT "MaterialCaso_precio_positivo" CHECK ("precioUnitario" > 0),
  ADD CONSTRAINT "MaterialCaso_subtotal_exacto" CHECK ("subtotal" = "cantidad" * "precioUnitario");

-- 2. Evitar líneas duplicadas para una misma pieza y precio dentro de un caso.
CREATE UNIQUE INDEX "MaterialCaso_una_linea_por_pieza_y_precio"
  ON "MaterialCaso" ("casoId", "piezaId", "precioUnitario");

-- 3. Exigir el estado nuevo en los cambios de estado y evitarlo en los demás eventos.
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_estado_coherente" CHECK (
  ("tipo"::text = 'CAMBIO_ESTADO' AND "estadoNuevo" IS NOT NULL AND "estadoNuevo" <> "estadoCaso")
  OR ("tipo"::text <> 'CAMBIO_ESTADO' AND "estadoNuevo" IS NULL)
);