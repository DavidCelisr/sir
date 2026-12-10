-- CreateTable
CREATE TABLE "Cliente" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "tipoDocumento" "TipoDocumento" NOT NULL,
    "numeroDocumento" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "correo" TEXT,
    "telefono" TEXT,
    "ciudad" TEXT,
    "direccion" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_empresaId_tipoDocumento_numeroDocumento_key" ON "Cliente"("empresaId", "tipoDocumento", "numeroDocumento");

-- AddForeignKey
ALTER TABLE "Cliente" ADD CONSTRAINT "Cliente_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Garantizar que los documentos se almacenen normalizados.

-- 1. Cliente: validar el formato del número de documento
ALTER TABLE "Cliente"
  ADD CONSTRAINT "Cliente_documento_normalizado" CHECK ("numeroDocumento" ~ '^[A-Z0-9]{3,20}$');

-- 2. Usuario: verificar que la normalización no genere documentos duplicados entre usuarios activos
DO $$
DECLARE duplicados INT;
BEGIN
  SELECT COUNT(*) INTO duplicados FROM (
    SELECT 1 FROM "Usuario"
    WHERE "activo" = true AND "numeroDocumento" IS NOT NULL
    GROUP BY "empresaId", "tipoDocumento", upper(regexp_replace("numeroDocumento", '[[:space:].-]', '', 'g'))
    HAVING COUNT(*) > 1
  ) d;
  IF duplicados > 0 THEN
    RAISE EXCEPTION 'Hay % grupo(s) de usuarios activos que quedarían con el mismo documento al normalizarlo. Corríjalos antes de migrar', duplicados;
  END IF;
END $$;

-- 3. Usuario: normalizar los documentos existentes.
UPDATE "Usuario"
SET "numeroDocumento" = upper(regexp_replace("numeroDocumento", '[[:space:].-]', '', 'g'))
WHERE "numeroDocumento" IS NOT NULL;

-- 4. Usuario: validar que los documentos nuevos se almacenen normalizados.
ALTER TABLE "Usuario"
  ADD CONSTRAINT "Usuario_documento_normalizado" CHECK ("numeroDocumento" IS NULL OR "numeroDocumento" ~ '^[A-Z0-9]{3,20}$');