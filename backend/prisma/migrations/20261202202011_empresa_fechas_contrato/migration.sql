-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN "contratoInicio" DATE,
ADD COLUMN "contratoFin" DATE;

-- Las dos fechas juntas o ninguna, y fin >= inicio
ALTER TABLE "Empresa" ADD CONSTRAINT "Empresa_contrato_fechas_chk" CHECK (
  ("contratoInicio" IS NULL) = ("contratoFin" IS NULL)
  AND ("contratoInicio" IS NULL OR "contratoFin" >= "contratoInicio")
);