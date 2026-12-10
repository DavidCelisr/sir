-- nombres, apellidos y documento propio de cada usuario.

-- 1. campos de identificación personal a los usuarios
ALTER TABLE "Usuario"
  ADD COLUMN "nombres" TEXT,
  ADD COLUMN "apellidos" TEXT,
  ADD COLUMN "tipoDocumento" "TipoDocumento",
  ADD COLUMN "numeroDocumento" TEXT;

-- 2. Asignar los datos del responsable registrado a los usuarios administradores
UPDATE "Usuario" u
SET "nombres" = r."nombres",
    "apellidos" = r."apellidos",
    "tipoDocumento" = r."tipoDocumento",
    "numeroDocumento" = r."numeroDocumento"
FROM "Responsable" r
WHERE r."empresaId" = u."empresaId" AND u."rol" = 'ADMINISTRADOR';

-- 3. Conservar el nombre actual de los usuarios que aún no tienen nombres asignados
UPDATE "Usuario" SET "nombres" = "nombre" WHERE "nombres" IS NULL;

-- 4. Establecer el campo nombres como obligatorio
ALTER TABLE "Usuario" ALTER COLUMN "nombres" SET NOT NULL;