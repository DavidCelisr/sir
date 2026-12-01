import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { casoAbierto, nombreDe } from './casos.bloqueo.js';
import { LIMITE_SERVICIOS } from './casos.servicios.validacion.js';

const { Prisma } = prismaClient;
const GESTORES = ['ADMINISTRADOR', 'TECNICO_LIDER'];

// Quién agrega y quita servicios: el Administrador y el Técnico Líder en cualquier caso abierto, y el Técnico
// solo si es el propietario del caso.
export const puedeGestionarServicios = (rol, caso, usuarioId) =>
  GESTORES.includes(rol) || (rol === 'TECNICO' && caso.propietarioId === usuarioId);

const MSG_SIN_PERMISO = 'Solo el Administrador, el Técnico Líder o el Técnico propietario del caso pueden gestionar los servicios';

const aServicio = (s) => ({
  id: s.id,
  tipo: s.tipo,
  descripcion: s.descripcion,
  valor: s.valor.toString(), // los importes viajan como TEXTO
  deCotizacion: s.deCotizacion,
  agregadoPor: s.agregadoPorNombre,
  fecha: s.creadoEn,
});

// Los servicios del caso y su total (sin IVA). Los leen los tres roles. Un caso de otra empresa responde 404.
export async function listarServicios({ empresaId }, casoId) {
  const caso = await prisma.caso.findFirst({ where: { id: casoId, empresaId }, select: { id: true } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');

  const filas = await prisma.servicioCaso.findMany({ where: { casoId, empresaId }, orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }] });
  const total = filas.reduce((suma, s) => suma.plus(s.valor), new Prisma.Decimal(0));
  return { servicios: filas.map(aServicio), total: total.toString() };
}

// Agrega un servicio (el caso se bloquea: el límite se comprueba sin carreras y no se agrega a un caso cancelado)
export async function agregarServicio({ empresaId, usuarioId, rol }, casoId, { tipo, descripcion, valor }) {
  return prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, casoId);
    if (!puedeGestionarServicios(rol, caso, usuarioId)) throw new ErrorNegocio(403, MSG_SIN_PERMISO);

    const cantidad = await tx.servicioCaso.count({ where: { casoId } });
    if (cantidad >= LIMITE_SERVICIOS) throw new ErrorNegocio(409, `Un caso admite hasta ${LIMITE_SERVICIOS} servicios`);

    const creado = await tx.servicioCaso.create({
      data: {
        empresaId, casoId, tipo, descripcion, valor: new Prisma.Decimal(valor),
        agregadoPorId: usuarioId, agregadoPorNombre: await nombreDe(tx, empresaId, usuarioId),
      },
    });
    return aServicio(creado);
  });
}

// Quita un servicio mientras el caso esté abierto, con el mismo permiso que agregarlo
export async function quitarServicio({ empresaId, usuarioId, rol }, casoId, servicioId) {
  await prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, casoId);
    if (!puedeGestionarServicios(rol, caso, usuarioId)) throw new ErrorNegocio(403, MSG_SIN_PERMISO);
    const { count } = await tx.servicioCaso.deleteMany({ where: { id: servicioId, casoId, empresaId } });
    if (count === 0) throw new ErrorNegocio(404, 'Servicio no encontrado');
  });
}

// Al crear un caso desde una cotización se copian SUS servicios. Las piezas no se copian. La cotización no
// cambia. Se llama dentro de la transacción de la creación del caso.
export async function copiarServiciosDeCotizacion(tx, { empresaId, casoId, cotizacionId, usuarioId, actorNombre }) {
  const lineas = await tx.cotizacionLinea.findMany({
    where: { cotizacionId, tipo: { not: 'PIEZA' } },
    orderBy: { orden: 'asc' },
  });
  if (lineas.length === 0) return 0;
  await tx.servicioCaso.createMany({
    data: lineas.map((l) => ({
      empresaId, casoId, tipo: l.tipo, descripcion: l.descripcion, valor: l.precioUnitario,
      deCotizacion: true, agregadoPorId: usuarioId, agregadoPorNombre: actorNombre,
    })),
  });
  return lineas.length;
}