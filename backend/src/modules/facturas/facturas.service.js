import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { normalizarDocumento } from '../../lib/documentos.js';
import { ESTADOS_TERMINALES, codigoCaso } from '../../lib/casos.js';
import { codigoFactura } from '../../lib/facturas.js';
import { POR_PAGINA } from './facturas.validacion.js';
import { AVISO_FACTURA } from './facturas.texto.js';

const { Prisma } = prismaClient;
const { Decimal } = Prisma;

// Las fechas del período son de Colombia (UTC-5, sin horario de verano). «Hasta» incluye todo ese día.
const DIA_MS = 24 * 60 * 60 * 1000;
const inicioDelDia = (iso) => new Date(`${iso}T00:00:00-05:00`);
const finExclusivo = (iso) => new Date(inicioDelDia(iso).getTime() + DIA_MS);

// Los importes viajan como TEXTO. Las sumas las hace PostgreSQL; aquí solo se convierte (null -> 0).
const dec = (valor) => new Decimal(valor ?? 0).toString();

// Condición del período sobre un campo de fecha, solo con las fechas que llegaron
const periodo = (desde, hasta) => ({
  ...(desde ? { gte: inicioDelDia(desde) } : {}),
  ...(hasta ? { lt: finExclusivo(hasta) } : {}),
});

// ---------- Listado ----------

// Facturas de la empresa, la más reciente primero. Busca por número de factura (FAC-000123 o 123),
// nombre o documento del cliente, o número de caso (00000123 o 123). Devuelve también el TOTAL del período filtrado,
// calculado por PostgreSQL con los mismos filtros. empresaId viene del token.
export async function listarFacturas({ empresaId }, { busqueda, pagina, desde, hasta }) {
  const documento = normalizarDocumento(busqueda);
  const conPrefijo = /^FAC-?0*(\d{1,9})$/i.exec(busqueda);
  const soloDigitos = /^0*(\d{1,8})$/.exec(busqueda);
  const numeroFactura = conPrefijo ? Number(conPrefijo[1]) : null;
  const numeroSuelto = soloDigitos ? Number(soloDigitos[1]) : null;

  const where = {
    empresaId,
    ...(desde || hasta ? { emitidaEn: periodo(desde, hasta) } : {}),
    // La búsqueda solo se agrega si llegó: con "undefined" Prisma ignoraría la condición
    ...(busqueda
      ? {
          OR: [
            { clienteNombre: { contains: busqueda, mode: 'insensitive' } },
            ...(documento ? [{ clienteNumeroDocumento: { contains: documento } }] : []),
            // «FAC-…» es solo una factura; un número suelto puede ser de factura o de caso
            ...(numeroFactura ? [{ numero: numeroFactura }] : []),
            ...(numeroSuelto ? [{ numero: numeroSuelto }, { casoNumero: numeroSuelto }] : []),
          ],
        }
      : {}),
  };

  const [cantidad, sumas, filas] = await Promise.all([
    prisma.factura.count({ where }),
    prisma.factura.aggregate({ where, _sum: { subtotal: true, iva: true, total: true } }),
    prisma.factura.findMany({
      where,
      orderBy: [{ emitidaEn: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
    }),
  ]);

  return {
    facturas: filas.map((f) => ({
      id: f.id,
      numero: f.numero,
      codigo: codigoFactura(f.numero),
      fecha: f.emitidaEn,
      cliente: f.clienteNombre,
      documento: f.clienteNumeroDocumento,
      caso: { id: f.casoId, codigo: codigoCaso(f.casoNumero) },
      total: f.total.toString(),
    })),
    cantidad, pagina, porPagina: POR_PAGINA, totalPaginas: Math.max(1, Math.ceil(cantidad / POR_PAGINA)),
    totales: { subtotal: dec(sumas._sum.subtotal), iva: dec(sumas._sum.iva), total: dec(sumas._sum.total) },
  };
}

// ---------- Detalle ----------

// Una factura completa: es la fotografía que se guardó al cerrar el caso. Una factura de otra empresa
// responde 404, no 403, para no confirmar que existe.
export async function obtenerFactura({ empresaId }, id) {
  const f = await prisma.factura.findFirst({ where: { id, empresaId }, include: { lineas: { orderBy: { orden: 'asc' } } } });
  if (!f) throw new ErrorNegocio(404, 'Factura no encontrada');

  return {
    id: f.id,
    numero: f.numero,
    codigo: codigoFactura(f.numero),
    fecha: f.emitidaEn,
    emitidaPor: f.emitidaPorNombre, // el nombre de ENTONCES
    caso: { id: f.casoId, codigo: codigoCaso(f.casoNumero) },
    empresa: {
      nombre: f.empresaNombre,
      tipoAfiliacion: f.empresaTipoAfiliacion,
      identificacion: {
        tipo: f.empresaTipoIdentificacion,
        numero: f.empresaNumeroIdentificacion,
        digitoVerificacion: f.empresaDigitoVerificacion,
      },
    },
    cliente: {
      tipoDocumento: f.clienteTipoDocumento,
      numeroDocumento: f.clienteNumeroDocumento,
      nombre: f.clienteNombre,
      correo: f.clienteCorreo,
      telefono: f.clienteTelefono,
      departamento: f.clienteDepartamento,
      ciudad: f.clienteCiudad,
      direccion: f.clienteDireccion,
    },
    sede: { nombre: f.sedeNombre, direccion: f.sedeDireccion, departamento: f.sedeDepartamento, ciudad: f.sedeCiudad },
    lineas: f.lineas.map((l) => ({
      id: l.id, tipo: l.tipo, codigo: l.codigo, descripcion: l.descripcion, cantidad: l.cantidad,
      precioUnitario: l.precioUnitario.toString(), subtotal: l.subtotal.toString(),
    })),
    subtotal: f.subtotal.toString(),
    ivaPorcentaje: f.ivaPorcentaje.toString(),
    iva: f.iva.toString(),
    total: f.total.toString(),
    aviso: AVISO_FACTURA,
  };
}

// ---------- Métricas ----------

const TIPOS = ['PIEZA', 'SERVICIO_BASICO', 'SERVICIO_ESPECIALIZADO'];
const ABIERTOS = ['NUEVO', 'REVISION', 'PENDIENTE', 'EN_REPARACION', 'ESCALADO'];

// Métricas del período. Facturación: total, subtotal, IVA, cantidad y promedio, por sede y por tipo de
// línea. Operación: casos cerrados y cancelados (por la fecha del evento en el Feed), casos abiertos por estado (una
// FOTO DE HOY, no del período) y tiempo promedio entre apertura y cierre. Las sumas las hace PostgreSQL.
export async function obtenerMetricas({ empresaId }, { desde, hasta }) {
  const inicio = inicioDelDia(desde);
  const fin = finExclusivo(hasta);

  const [sumas, porSede, porTipo, cerrados, cancelados, tiempo, abiertos] = await Promise.all([
    prisma.factura.aggregate({
      where: { empresaId, emitidaEn: { gte: inicio, lt: fin } },
      _sum: { subtotal: true, iva: true, total: true },
      _count: { _all: true },
    }),
    // Por sede: la del CASO (la factura guarda la fotografía de la sede, no su identificador). Las sedes no se borran.
    prisma.$queryRaw`
      SELECT s."id" AS "sedeId", s."nombre", s."ciudad", s."activo",
             COUNT(f."id")::int AS "cantidad", SUM(f."total") AS "total"
      FROM "Factura" f
      JOIN "Caso" c ON c."id" = f."casoId"
      JOIN "Sede" s ON s."id" = c."sedeId"
      WHERE f."empresaId" = ${empresaId} AND f."emitidaEn" >= ${inicio} AND f."emitidaEn" < ${fin}
      GROUP BY s."id", s."nombre", s."ciudad", s."activo"
      ORDER BY SUM(f."total") DESC, s."id"`,
    // Por tipo de línea: importes SIN IVA (suman el subtotal del período)
    prisma.$queryRaw`
      SELECT l."tipo"::text AS "tipo", SUM(l."cantidad")::int AS "unidades", SUM(l."subtotal") AS "subtotal"
      FROM "FacturaLinea" l
      JOIN "Factura" f ON f."id" = l."facturaId"
      WHERE f."empresaId" = ${empresaId} AND f."emitidaEn" >= ${inicio} AND f."emitidaEn" < ${fin}
      GROUP BY l."tipo"`,
    prisma.eventoCaso.count({
      where: { empresaId, tipo: 'CAMBIO_ESTADO', estadoNuevo: 'CERRADO', creadoEn: { gte: inicio, lt: fin } },
    }),
    prisma.eventoCaso.count({ where: { empresaId, tipo: 'CANCELACION', creadoEn: { gte: inicio, lt: fin } } }),
    // Tiempo promedio entre la apertura del caso y su cierre, de los casos cerrados en el período
    prisma.$queryRaw`
      SELECT AVG(EXTRACT(EPOCH FROM (e."creadoEn" - c."creadoEn"))) AS "segundos"
      FROM "EventoCaso" e
      JOIN "Caso" c ON c."id" = e."casoId"
      WHERE e."empresaId" = ${empresaId} AND e."tipo" = 'CAMBIO_ESTADO' AND e."estadoNuevo" = 'CERRADO'
        AND e."creadoEn" >= ${inicio} AND e."creadoEn" < ${fin}`,
    prisma.caso.groupBy({
      by: ['estado'],
      where: { empresaId, estado: { notIn: ESTADOS_TERMINALES } },
      _count: { _all: true },
    }),
  ]);

  const cantidad = sumas._count._all;
  const total = new Decimal(sumas._sum.total ?? 0);
  const promedio = cantidad > 0 ? total.dividedBy(cantidad).toDecimalPlaces(2, Decimal.ROUND_HALF_UP) : new Decimal(0);

  const tipos = new Map(porTipo.map((t) => [t.tipo, t]));
  const conteoAbiertos = new Map(abiertos.map((a) => [a.estado, a._count._all]));
  const segundos = tiempo[0]?.segundos;

  return {
    periodo: { desde, hasta },
    facturacion: {
      total: total.toString(),
      subtotal: dec(sumas._sum.subtotal),
      iva: dec(sumas._sum.iva),
      cantidad,
      promedio: promedio.toString(),
      porSede: porSede.map((s) => ({
        sedeId: s.sedeId, nombre: s.nombre, ciudad: s.ciudad, eliminada: !s.activo,
        cantidad: s.cantidad, total: dec(s.total),
      })),
      porTipo: TIPOS.map((tipo) => ({
        tipo, unidades: tipos.get(tipo)?.unidades ?? 0, subtotal: dec(tipos.get(tipo)?.subtotal),
      })),
    },
    operacion: {
      cerrados,
      cancelados,
      tiempoPromedioSegundos: segundos === null || segundos === undefined ? null : Math.round(Number(segundos)),
      // Foto de HOY, no del período: siempre las cinco etapas abiertas, aunque tengan 0
      abiertosPorEstado: ABIERTOS.map((estado) => ({ estado, cantidad: conteoAbiertos.get(estado) ?? 0 })),
    },
  };
}