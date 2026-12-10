-- AlterTable
ALTER TABLE "Cliente" ADD COLUMN     "departamento" TEXT;

-- AlterTable
ALTER TABLE "Cotizacion" ADD COLUMN     "clienteDepartamento" TEXT;

-- Exigir ciudad cuando se registra un departamento, sin obligar a registrar ambos campos.
ALTER TABLE "Cliente"
  ADD CONSTRAINT "Cliente_departamento_con_ciudad" CHECK ("departamento" IS NULL OR "ciudad" IS NOT NULL);

ALTER TABLE "Cotizacion"
  ADD CONSTRAINT "Cotizacion_departamento_con_ciudad" CHECK ("clienteDepartamento" IS NULL OR "clienteCiudad" IS NOT NULL);