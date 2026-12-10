-- CreateEnum
CREATE TYPE "TipoNotaCaso" AS ENUM ('REALIZADO', 'CERTIFICACION');

-- AlterTable
ALTER TABLE "Caso" ADD COLUMN     "certificado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "certificadoEn" TIMESTAMP(3),
ADD COLUMN     "certificadoPorNombre" TEXT;

-- CreateTable
CREATE TABLE "NotaCaso" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "casoId" INTEGER NOT NULL,
    "tipo" "TipoNotaCaso" NOT NULL,
    "texto" TEXT NOT NULL,
    "autorId" INTEGER NOT NULL,
    "autorNombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotaCaso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NotaCaso_casoId_tipo_creadoEn_idx" ON "NotaCaso"("casoId", "tipo", "creadoEn");

-- CreateIndex
CREATE INDEX "NotaCaso_empresaId_idx" ON "NotaCaso"("empresaId");

-- AddForeignKey
ALTER TABLE "NotaCaso" ADD CONSTRAINT "NotaCaso_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCaso" ADD CONSTRAINT "NotaCaso_casoId_fkey" FOREIGN KEY ("casoId") REFERENCES "Caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCaso" ADD CONSTRAINT "NotaCaso_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de integridad para la gestión de casos.

-- 1. Garantizar la coherencia de los datos de certificación
ALTER TABLE "Caso" ADD CONSTRAINT "Caso_certificacion_coherente" CHECK (
  ("certificado" AND "certificadoEn" IS NOT NULL AND "certificadoPorNombre" IS NOT NULL)
  OR (NOT "certificado" AND "certificadoEn" IS NULL AND "certificadoPorNombre" IS NULL)
);

-- 2. Exigir que las notas tengan entre 1 y 2000 caracteres
ALTER TABLE "NotaCaso" ADD CONSTRAINT "NotaCaso_texto_valido" CHECK (char_length(btrim("texto")) BETWEEN 1 AND 2000);

-- 3. Impedir la modificación y eliminación de las entradas del historial
CREATE FUNCTION "rechazar_cambios_nota_caso"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Las entradas de «Lo realizado» y las notas no se pueden modificar ni eliminar';
END;
$$;

CREATE TRIGGER "NotaCaso_inmutable"
  BEFORE UPDATE OR DELETE ON "NotaCaso"
  FOR EACH ROW EXECUTE FUNCTION "rechazar_cambios_nota_caso"();

-- 4. Impedir cambios de estado en casos cerrados o cancelados.
CREATE FUNCTION "proteger_estado_terminal_caso"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."estado" IN ('CERRADO', 'CANCELADO') AND NEW."estado" <> OLD."estado" THEN
    RAISE EXCEPTION 'Un caso Cerrado o Cancelado no puede cambiar de estado';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Caso_estado_terminal"
  BEFORE UPDATE OF "estado" ON "Caso"
  FOR EACH ROW EXECUTE FUNCTION "proteger_estado_terminal_caso"();