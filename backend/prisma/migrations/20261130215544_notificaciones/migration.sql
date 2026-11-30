-- CreateEnum
CREATE TYPE "TipoNotificacion" AS ENUM ('NUEVA_SOLICITUD');

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "tipo" "TipoNotificacion" NOT NULL,
    "pieza" TEXT NOT NULL,
    "casoNumero" INTEGER NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leidaEn" TIMESTAMP(3),

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notificacion_usuarioId_creadaEn_idx" ON "Notificacion"("usuarioId", "creadaEn");

-- CreateIndex
CREATE INDEX "Notificacion_empresaId_idx" ON "Notificacion"("empresaId");

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reglas de las notificaciones que Prisma no puede expresar.
ALTER TABLE "Notificacion"
  ADD CONSTRAINT "Notificacion_pieza_valida" CHECK (char_length(btrim("pieza")) BETWEEN 1 AND 80),
  ADD CONSTRAINT "Notificacion_caso_valido" CHECK ("casoNumero" BETWEEN 1 AND 99999999);
-- El límite de 20 por usuario lo aplica el servicio en la misma transacción: ninguna restricción puede expresarlo.
-- Sin disparador de inmutabilidad: las notificaciones se marcan como leídas y se eliminan.