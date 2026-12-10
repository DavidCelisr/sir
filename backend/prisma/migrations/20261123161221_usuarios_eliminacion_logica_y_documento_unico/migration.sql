-- La eliminación de usuarios es lógica; los registros se conservan inactivos.
-- Los índices únicos solo aplican a usuarios activos.

-- 1. Permitir un solo Técnico Líder activo por empresa.
DROP INDEX "Usuario_un_tecnico_lider_por_empresa";
CREATE UNIQUE INDEX "Usuario_un_tecnico_lider_por_empresa"
  ON "Usuario" ("empresaId") WHERE "rol" = 'TECNICO_LIDER' AND "activo" = true;

-- 2. Evitar documentos duplicados entre usuarios activos de una misma empresa.
CREATE UNIQUE INDEX "Usuario_documento_unico_por_empresa"
  ON "Usuario" ("empresaId", "tipoDocumento", "numeroDocumento")
  WHERE "activo" = true;