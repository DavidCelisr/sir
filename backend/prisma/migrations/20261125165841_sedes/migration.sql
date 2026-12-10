-- CreateTable
CREATE TABLE "Sede" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "direccion" TEXT,
    "departamento" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "esPrincipal" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sede_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Sede_empresaId_idx" ON "Sede"("empresaId");

-- AddForeignKey
ALTER TABLE "Sede" ADD CONSTRAINT "Sede_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de integridad para las sedes.

-- 1. Crear una sede principal para cada empresa registrada, conservando su ubicación actual
INSERT INTO "Sede" ("empresaId", "nombre", "departamento", "ciudad", "esPrincipal")
SELECT e."id", 'Sede principal', e."departamento", e."ciudad", true FROM "Empresa" e;

-- 2. Permitir una sola sede principal por empresa.
CREATE UNIQUE INDEX "Sede_una_principal_por_empresa"
  ON "Sede" ("empresaId") WHERE "esPrincipal" = true;

-- 3. Impedir la inactivación de la sede principal
ALTER TABLE "Sede"
  ADD CONSTRAINT "Sede_principal_activa" CHECK (NOT "esPrincipal" OR "activo");

-- 4. Evitar nombres duplicados entre sedes activas de una misma empresa, sin distinguir mayúsculas.
CREATE UNIQUE INDEX "Sede_nombre_unico_por_empresa"
  ON "Sede" ("empresaId", lower("nombre")) WHERE "activo" = true;