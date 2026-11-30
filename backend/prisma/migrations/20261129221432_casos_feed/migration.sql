-- CreateEnum
CREATE TYPE "TipoEventoCaso" AS ENUM ('CAMBIO_PROPIETARIO', 'CANCELACION');

-- CreateTable
CREATE TABLE "EventoCaso" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "casoId" INTEGER NOT NULL,
    "tipo" "TipoEventoCaso" NOT NULL,
    "estadoCaso" "EstadoCaso" NOT NULL,
    "propietarioAnteriorId" INTEGER,
    "propietarioAnteriorNombre" TEXT,
    "propietarioNuevoId" INTEGER,
    "propietarioNuevoNombre" TEXT,
    "motivo" TEXT,
    "actorId" INTEGER NOT NULL,
    "actorNombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoCaso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventoCaso_casoId_creadoEn_idx" ON "EventoCaso"("casoId", "creadoEn");

-- CreateIndex
CREATE INDEX "EventoCaso_empresaId_idx" ON "EventoCaso"("empresaId");

-- AddForeignKey
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_casoId_fkey" FOREIGN KEY ("casoId") REFERENCES "Caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_propietarioAnteriorId_fkey" FOREIGN KEY ("propietarioAnteriorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_propietarioNuevoId_fkey" FOREIGN KEY ("propietarioNuevoId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas del Feed que Prisma no puede expresar.

-- 1. Un cambio de propietario lleva los nombres de entonces y siempre cambia algo
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_cambio_completo" CHECK (
  "tipo" <> 'CAMBIO_PROPIETARIO'
  OR ("propietarioAnteriorNombre" IS NOT NULL AND "propietarioNuevoNombre" IS NOT NULL
      AND "propietarioAnteriorId" IS DISTINCT FROM "propietarioNuevoId")
);

-- 2. Una cancelación lleva su motivo
ALTER TABLE "EventoCaso" ADD CONSTRAINT "EventoCaso_cancelacion_con_motivo" CHECK ("tipo" <> 'CANCELACION' OR "motivo" IS NOT NULL);

-- 3. El Feed es un historial: no se actualiza ni se elimina, ni siquiera desde la base de datos
CREATE FUNCTION "rechazar_cambios_evento_caso"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El Feed del caso no se puede modificar ni eliminar (RN-33)';
END;
$$;

CREATE TRIGGER "EventoCaso_inmutable"
  BEFORE UPDATE OR DELETE ON "EventoCaso"
  FOR EACH ROW EXECUTE FUNCTION "rechazar_cambios_evento_caso"();