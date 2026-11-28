-- CreateEnum
CREATE TYPE "EstadoCaso" AS ENUM ('NUEVO', 'REVISION', 'PENDIENTE', 'EN_REPARACION', 'ESCALADO', 'CERRADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "OrigenCaso" AS ENUM ('COTIZACION', 'PLATAFORMA');

-- CreateTable
CREATE TABLE "ContadorCaso" (
    "empresaId" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ContadorCaso_pkey" PRIMARY KEY ("empresaId")
);

-- CreateTable
CREATE TABLE "Caso" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "estado" "EstadoCaso" NOT NULL DEFAULT 'NUEVO',
    "origen" "OrigenCaso" NOT NULL,
    "cotizacionId" INTEGER,
    "clienteId" INTEGER NOT NULL,
    "sedeId" INTEGER NOT NULL,
    "sedeNombre" TEXT NOT NULL,
    "sedeDireccion" TEXT,
    "sedeDepartamento" TEXT NOT NULL,
    "sedeCiudad" TEXT NOT NULL,
    "diagnostico" TEXT,
    "serial" TEXT,
    "propietarioId" INTEGER,
    "creadoPorId" INTEGER NOT NULL,
    "creadoPorNombre" TEXT NOT NULL,
    "tokenPublico" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Caso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Caso_tokenPublico_key" ON "Caso"("tokenPublico");

-- CreateIndex
CREATE INDEX "Caso_empresaId_estado_idx" ON "Caso"("empresaId", "estado");

-- CreateIndex
CREATE INDEX "Caso_empresaId_creadoEn_idx" ON "Caso"("empresaId", "creadoEn");

-- CreateIndex
CREATE INDEX "Caso_empresaId_propietarioId_idx" ON "Caso"("empresaId", "propietarioId");

-- CreateIndex
CREATE INDEX "Caso_sedeId_idx" ON "Caso"("sedeId");

-- CreateIndex
CREATE INDEX "Caso_clienteId_idx" ON "Caso"("clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "Caso_empresaId_numero_key" ON "Caso"("empresaId", "numero");

-- AddForeignKey
ALTER TABLE "ContadorCaso" ADD CONSTRAINT "ContadorCaso_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_cotizacionId_fkey" FOREIGN KEY ("cotizacionId") REFERENCES "Cotizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_propietarioId_fkey" FOREIGN KEY ("propietarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de los casos que Prisma no puede expresar.

-- 1. Numeración: de 1 a 99.999.999 (8 dígitos). La unicidad por empresa ya la da el índice (empresaId, numero).
ALTER TABLE "ContadorCaso" ADD CONSTRAINT "ContadorCaso_no_negativo" CHECK ("ultimo" >= 0);
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_numero_8_digitos" CHECK ("numero" BETWEEN 1 AND 99999999);

-- 2. Un solo caso NO cancelado por cotización y empresa. Un caso cerrado sigue contando como no cancelado.
--    Si el caso se cancela, se puede crear otro desde la misma cotización.
CREATE UNIQUE INDEX "Caso_un_caso_activo_por_cotizacion"
  ON "Caso" ("empresaId", "cotizacionId")
  WHERE "cotizacionId" IS NOT NULL AND "estado" <> 'CANCELADO';

-- 3. Origen coherente con la cotización: desde cotización siempre la tiene; desde cero nunca.
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_origen_coherente" CHECK (
  ("origen" = 'COTIZACION' AND "cotizacionId" IS NOT NULL)
  OR ("origen" = 'PLATAFORMA' AND "cotizacionId" IS NULL)
);

-- 4. Serial del equipo: un caso creado desde cero lo exige. Uno desde cotización puede nacer sin él
--    (se completa en los detalles del caso). Si existe, no puede ser un valor vacío.
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_serial_requerido" CHECK ("origen" = 'COTIZACION' OR "serial" IS NOT NULL);
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_serial_no_vacio" CHECK ("serial" IS NULL OR char_length(btrim("serial")) >= 3);