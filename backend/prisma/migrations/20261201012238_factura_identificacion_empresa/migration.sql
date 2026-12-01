/*
  Warnings:

  - Added the required column `empresaNumeroIdentificacion` to the `Factura` table without a default value. This is not possible if the table is not empty.
  - Added the required column `empresaTipoIdentificacion` to the `Factura` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Factura" ADD COLUMN     "empresaDigitoVerificacion" TEXT,
ADD COLUMN     "empresaNumeroIdentificacion" TEXT NOT NULL,
ADD COLUMN     "empresaTipoIdentificacion" "TipoDocumento" NOT NULL;
