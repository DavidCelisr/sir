-- AlterEnum
ALTER TYPE "TipoMovimientoPieza" ADD VALUE 'CIERRE_CASO';

-- AlterTable
ALTER TABLE "MovimientoPieza" ADD COLUMN     "casoNumero" INTEGER,
ADD COLUMN     "facturaNumero" INTEGER;

-- CreateTable
CREATE TABLE "ServicioCaso" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "casoId" INTEGER NOT NULL,
    "tipo" "TipoLineaCotizacion" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "deCotizacion" BOOLEAN NOT NULL DEFAULT false,
    "agregadoPorId" INTEGER NOT NULL,
    "agregadoPorNombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServicioCaso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContadorFactura" (
    "empresaId" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ContadorFactura_pkey" PRIMARY KEY ("empresaId")
);

-- CreateTable
CREATE TABLE "Factura" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "casoId" INTEGER NOT NULL,
    "casoNumero" INTEGER NOT NULL,
    "empresaNombre" TEXT NOT NULL,
    "empresaTipoAfiliacion" TEXT NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "clienteTipoDocumento" "TipoDocumento" NOT NULL,
    "clienteNumeroDocumento" TEXT NOT NULL,
    "clienteNombre" TEXT NOT NULL,
    "clienteCorreo" TEXT,
    "clienteTelefono" TEXT,
    "clienteDepartamento" TEXT,
    "clienteCiudad" TEXT,
    "clienteDireccion" TEXT,
    "sedeNombre" TEXT NOT NULL,
    "sedeDireccion" TEXT,
    "sedeDepartamento" TEXT NOT NULL,
    "sedeCiudad" TEXT NOT NULL,
    "subtotal" DECIMAL(18,2) NOT NULL,
    "ivaPorcentaje" DECIMAL(5,2) NOT NULL,
    "iva" DECIMAL(18,2) NOT NULL,
    "total" DECIMAL(18,2) NOT NULL,
    "emitidaPorId" INTEGER NOT NULL,
    "emitidaPorNombre" TEXT NOT NULL,
    "emitidaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Factura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacturaLinea" (
    "id" SERIAL NOT NULL,
    "facturaId" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL,
    "tipo" "TipoLineaCotizacion" NOT NULL,
    "piezaId" INTEGER,
    "codigo" TEXT,
    "descripcion" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "FacturaLinea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ServicioCaso_casoId_idx" ON "ServicioCaso"("casoId");

-- CreateIndex
CREATE INDEX "ServicioCaso_empresaId_idx" ON "ServicioCaso"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "Factura_casoId_key" ON "Factura"("casoId");

-- CreateIndex
CREATE INDEX "Factura_empresaId_emitidaEn_idx" ON "Factura"("empresaId", "emitidaEn");

-- CreateIndex
CREATE INDEX "Factura_clienteId_idx" ON "Factura"("clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "Factura_empresaId_numero_key" ON "Factura"("empresaId", "numero");

-- CreateIndex
CREATE INDEX "FacturaLinea_facturaId_idx" ON "FacturaLinea"("facturaId");

-- CreateIndex
CREATE INDEX "FacturaLinea_piezaId_idx" ON "FacturaLinea"("piezaId");

-- AddForeignKey
ALTER TABLE "ServicioCaso" ADD CONSTRAINT "ServicioCaso_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServicioCaso" ADD CONSTRAINT "ServicioCaso_casoId_fkey" FOREIGN KEY ("casoId") REFERENCES "Caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServicioCaso" ADD CONSTRAINT "ServicioCaso_agregadoPorId_fkey" FOREIGN KEY ("agregadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContadorFactura" ADD CONSTRAINT "ContadorFactura_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Factura" ADD CONSTRAINT "Factura_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Factura" ADD CONSTRAINT "Factura_casoId_fkey" FOREIGN KEY ("casoId") REFERENCES "Caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Factura" ADD CONSTRAINT "Factura_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Factura" ADD CONSTRAINT "Factura_emitidaPorId_fkey" FOREIGN KEY ("emitidaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaLinea" ADD CONSTRAINT "FacturaLinea_facturaId_fkey" FOREIGN KEY ("facturaId") REFERENCES "Factura"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaLinea" ADD CONSTRAINT "FacturaLinea_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Pieza"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas del cierre que Prisma no puede expresar.

-- 1. Servicios: solo de servicio, con valor y descripción válidos
ALTER TABLE "ServicioCaso"
  ADD CONSTRAINT "ServicioCaso_tipo_servicio" CHECK ("tipo" <> 'PIEZA'),
  ADD CONSTRAINT "ServicioCaso_valor_positivo" CHECK ("valor" > 0),
  ADD CONSTRAINT "ServicioCaso_descripcion_valida" CHECK (char_length(btrim("descripcion")) BETWEEN 1 AND 200);

-- 2. Factura: importes coherentes. El IVA es EXACTAMENTE el porcentaje del subtotal, redondeado a 2 decimales.
ALTER TABLE "ContadorFactura" ADD CONSTRAINT "ContadorFactura_no_negativo" CHECK ("ultimo" >= 0);
ALTER TABLE "Factura"
  ADD CONSTRAINT "Factura_numero_positivo" CHECK ("numero" > 0),
  ADD CONSTRAINT "Factura_caso_valido" CHECK ("casoNumero" BETWEEN 1 AND 99999999),
  ADD CONSTRAINT "Factura_subtotal_positivo" CHECK ("subtotal" > 0),
  ADD CONSTRAINT "Factura_porcentaje_valido" CHECK ("ivaPorcentaje" BETWEEN 0 AND 100),
  ADD CONSTRAINT "Factura_iva_exacto" CHECK ("iva" = round("subtotal" * "ivaPorcentaje" / 100, 2)),
  ADD CONSTRAINT "Factura_total_exacto" CHECK ("total" = "subtotal" + "iva");

-- 3. Líneas de la factura: igual que las de la cotización
ALTER TABLE "FacturaLinea"
  ADD CONSTRAINT "FacturaLinea_cantidad_positiva" CHECK ("cantidad" >= 1),
  ADD CONSTRAINT "FacturaLinea_precio_positivo" CHECK ("precioUnitario" > 0),
  ADD CONSTRAINT "FacturaLinea_subtotal_exacto" CHECK ("subtotal" = "cantidad" * "precioUnitario"),
  ADD CONSTRAINT "FacturaLinea_pieza_coherente" CHECK (
    ("tipo" = 'PIEZA' AND "piezaId" IS NOT NULL) OR ("tipo" <> 'PIEZA' AND "piezaId" IS NULL)
  ),
  ADD CONSTRAINT "FacturaLinea_servicio_una_unidad" CHECK ("tipo" = 'PIEZA' OR "cantidad" = 1);

-- 4. Movimiento de pieza por cierre: lleva el caso y la factura juntos. No se compara "tipo" a propósito:
--    PostgreSQL no deja usar un valor de enum recién agregado dentro de la misma transacción en que se agregó.
ALTER TABLE "MovimientoPieza"
  ADD CONSTRAINT "MovimientoPieza_cierre_coherente" CHECK (("casoNumero" IS NULL) = ("facturaNumero" IS NULL)),
  ADD CONSTRAINT "MovimientoPieza_numeros_validos" CHECK (
    ("casoNumero" IS NULL OR "casoNumero" BETWEEN 1 AND 99999999)
    AND ("facturaNumero" IS NULL OR "facturaNumero" > 0)
  );

-- 5. Inmutabilidad: una factura y sus líneas no se actualizan ni se eliminan, ni desde la base de datos
CREATE FUNCTION "rechazar_cambios_factura"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Las facturas no se pueden modificar ni eliminar (RN-25)';
END;
$$;

CREATE TRIGGER "Factura_inmutable"
  BEFORE UPDATE OR DELETE ON "Factura"
  FOR EACH ROW EXECUTE FUNCTION "rechazar_cambios_factura"();

CREATE TRIGGER "FacturaLinea_inmutable"
  BEFORE UPDATE OR DELETE ON "FacturaLinea"
  FOR EACH ROW EXECUTE FUNCTION "rechazar_cambios_factura"();