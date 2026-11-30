-- CreateTable
CREATE TABLE "SolicitudPieza" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "casoId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT,
    "detalle" TEXT,
    "cantidad" INTEGER NOT NULL,
    "solicitadoPorId" INTEGER NOT NULL,
    "solicitadoPorNombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SolicitudPieza_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SolicitudPieza_empresaId_creadoEn_idx" ON "SolicitudPieza"("empresaId", "creadoEn");

-- CreateIndex
CREATE INDEX "SolicitudPieza_casoId_idx" ON "SolicitudPieza"("casoId");

-- AddForeignKey
ALTER TABLE "SolicitudPieza" ADD CONSTRAINT "SolicitudPieza_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudPieza" ADD CONSTRAINT "SolicitudPieza_casoId_fkey" FOREIGN KEY ("casoId") REFERENCES "Caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudPieza" ADD CONSTRAINT "SolicitudPieza_solicitadoPorId_fkey" FOREIGN KEY ("solicitadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de las solicitudes que Prisma no puede expresar.
ALTER TABLE "SolicitudPieza"
  ADD CONSTRAINT "SolicitudPieza_cantidad_valida" CHECK ("cantidad" BETWEEN 1 AND 10000),
  ADD CONSTRAINT "SolicitudPieza_nombre_valido" CHECK (char_length(btrim("nombre")) BETWEEN 1 AND 80),
  ADD CONSTRAINT "SolicitudPieza_codigo_valido" CHECK ("codigo" IS NULL OR char_length(btrim("codigo")) BETWEEN 1 AND 40),
  ADD CONSTRAINT "SolicitudPieza_detalle_valido" CHECK ("detalle" IS NULL OR char_length(btrim("detalle")) BETWEEN 1 AND 500);
-- Sin disparador de inmutabilidad: las solicitudes se eliminan de verdad.