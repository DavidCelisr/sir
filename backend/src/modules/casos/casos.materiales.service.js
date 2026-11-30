import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { casoAbierto, nombreDe } from './casos.bloqueo.js';
import { POR_PAGINA } from './casos.validacion.js';
import { LIMITE_MATERIALES, LIMITE_CANTIDAD } from './casos.materiales.validacion.js';

const { Prisma } = prismaClient;

// Piezas del inventario ACTIVO para la ventana «Agregar material», con precio y existencias. La necesitan
// los tres roles: el Técnico no puede leer /inventario. Solo expone lo que la ventana muestra.
export async function listarPiezas({ empresaId }, { busqueda }) {
  const where = {
    empresaId,
    activo: true,
    ...(busqueda
      ? { OR: [{ nombre: { contains: busqueda, mode: 'insensitive' } }, { codigo: { contains: busqueda, mode: 'insensitive' } }] }
      : {}),
  };
  const [total, piezas] = await Promise.all([
    prisma.pieza.count({ where }),
    prisma.pieza.findMany({ where, orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take: POR_PAGINA }),
  ]);
  return {
    piezas: piezas.map((p) => ({
      id: p.id, codigo: p.codigo, nombre: p.nombre,
      precioUnitario: p.precioUnitario.toString(), // los importes viajan como TEXTO
      existencias: p.unidades,
    })),
    total,
  };
}

// Lista los materiales del caso, con el total (sin IVA) y las existencias ACTUALES de cada pieza. Una línea queda
// marcada si la cantidad de esa pieza en el caso supera hoy las existencias: no se reserva nada, así que otros
// casos pueden haber tomado las unidades. Lo leen los tres roles. Un caso de otra empresa responde 404.
export async function listarMateriales({ empresaId }, casoId) {
  const caso = await prisma.caso.findFirst({ where: { id: casoId, empresaId }, select: { id: true } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');

  const lineas = await prisma.materialCaso.findMany({
    where: { casoId, empresaId },
    orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }],
  });

  const piezas = await prisma.pieza.findMany({
    where: { empresaId, id: { in: [...new Set(lineas.map((l) => l.piezaId))] } },
    select: { id: true, unidades: true },
  });
  const existencias = new Map(piezas.map((p) => [p.id, p.unidades]));

  // Cantidad total de cada pieza en el caso (puede haber líneas con distinto precio)
  const enElCaso = new Map();
  for (const l of lineas) enElCaso.set(l.piezaId, (enElCaso.get(l.piezaId) ?? 0) + l.cantidad);

  let total = new Prisma.Decimal(0);
  const materiales = lineas.map((l) => {
    total = total.plus(l.subtotal);
    const disponibles = existencias.get(l.piezaId) ?? 0;
    return {
      id: l.id, piezaId: l.piezaId, codigo: l.codigo, nombre: l.nombre, cantidad: l.cantidad,
      precioUnitario: l.precioUnitario.toString(), subtotal: l.subtotal.toString(),
      agregadoPor: l.agregadoPorNombre, fecha: l.creadoEn,
      existencias: disponibles,
      existenciasInsuficientes: enElCaso.get(l.piezaId) > disponibles,
    };
  });

  return { materiales, total: total.toString() };
}

// Agrega un material. La pieza debe ser del inventario ACTIVO de la empresa. Quien lo agrega vio un
// precio: si el inventario lo cambió mientras tanto, 409 «revise» (como en las cotizaciones). Copia código, nombre
// y precio de ESTE momento. Agregar la misma pieza al mismo precio SUMA a la línea existente. NO reserva ni
// descuenta existencias: si la cantidad en el caso supera el stock, solo devuelve una ADVERTENCIA.
export async function agregarMaterial({ empresaId, usuarioId }, casoId, { piezaId, cantidad, precioUnitario }) {
  return prisma.$transaction(async (tx) => {
    await casoAbierto(tx, empresaId, casoId);

    const pieza = await tx.pieza.findFirst({ where: { id: piezaId, empresaId, activo: true } });
    if (!pieza) throw new ErrorNegocio(409, 'La pieza ya no está disponible (no existe o fue eliminada). Vuelva a buscarla');
    if (!pieza.precioUnitario.equals(new Prisma.Decimal(precioUnitario))) {
      throw new ErrorNegocio(409, `El precio de «${pieza.nombre}» cambió mientras lo agregaba. Vuelva a buscarla para ver el valor vigente`);
    }

    const existente = await tx.materialCaso.findFirst({ where: { casoId, piezaId, precioUnitario: pieza.precioUnitario } });
    let material;
    if (existente) {
      const suma = existente.cantidad + cantidad;
      if (suma > LIMITE_CANTIDAD) throw new ErrorNegocio(409, `La cantidad de «${pieza.nombre}» en el caso no puede pasar de ${LIMITE_CANTIDAD}`);
      material = await tx.materialCaso.update({
        where: { id: existente.id },
        data: { cantidad: suma, subtotal: pieza.precioUnitario.times(suma) },
      });
    } else {
      const lineas = await tx.materialCaso.count({ where: { casoId } });
      if (lineas >= LIMITE_MATERIALES) throw new ErrorNegocio(409, `Un caso admite hasta ${LIMITE_MATERIALES} materiales`);
      material = await tx.materialCaso.create({
        data: {
          empresaId, casoId, piezaId,
          codigo: pieza.codigo, nombre: pieza.nombre, cantidad,
          precioUnitario: pieza.precioUnitario, subtotal: pieza.precioUnitario.times(cantidad),
          agregadoPorId: usuarioId, agregadoPorNombre: await nombreDe(tx, empresaId, usuarioId),
        },
      });
    }

    // Advertencia (no bloquea): cantidad total de la pieza en el caso frente a las existencias actuales
    const suma = await tx.materialCaso.aggregate({ where: { casoId, piezaId }, _sum: { cantidad: true } });
    const solicitadas = suma._sum.cantidad ?? 0;

    return {
      material: {
        id: material.id, piezaId, codigo: material.codigo, nombre: material.nombre, cantidad: material.cantidad,
        precioUnitario: material.precioUnitario.toString(), subtotal: material.subtotal.toString(),
      },
      advertencia: solicitadas > pieza.unidades ? { solicitadas, existencias: pieza.unidades } : null,
    };
  });
}

// Quita una línea de materiales mientras el caso esté abierto. No toca el inventario (nunca se descontó).
export async function quitarMaterial({ empresaId }, casoId, materialId) {
  await prisma.$transaction(async (tx) => {
    await casoAbierto(tx, empresaId, casoId);
    const { count } = await tx.materialCaso.deleteMany({ where: { id: materialId, casoId, empresaId } });
    if (count === 0) throw new ErrorNegocio(404, 'Material no encontrado');
  });
}