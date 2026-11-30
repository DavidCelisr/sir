import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { codigoCaso } from '../../lib/casos.js';
import { casoAbierto, nombreDe } from '../casos/casos.bloqueo.js';
import { notificarNuevaSolicitud } from '../notificaciones/notificaciones.service.js';
import { POR_PAGINA, MAX_PENDIENTES_POR_CASO } from './solicitudes.validacion.js';

const aSolicitud = (s, caso) => ({
  id: s.id,
  nombre: s.nombre,
  codigo: s.codigo,
  detalle: s.detalle,
  cantidad: s.cantidad,
  caso: { id: s.casoId, codigo: codigoCaso(caso.numero) },
  tecnico: s.solicitadoPorNombre,
  fecha: s.creadoEn,
});

// El Técnico solicita una pieza que todavía no existe en el inventario. Cualquier Técnico, desde
// cualquier caso ABIERTO, sin exigir ser el propietario. El caso se bloquea: el límite de pendientes se
// comprueba sin carreras y no se solicita sobre un caso que otra persona acaba de cancelar. empresaId y usuarioId
// vienen del token. La notificación a los Administradores y Líderes se crea en la MISMA transacción:
// si algo falla, no queda ni solicitud ni notificación.
export async function crearSolicitud({ empresaId, usuarioId }, { casoId, nombre, codigo, detalle, cantidad }) {
  return prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, casoId);

    const pendientes = await tx.solicitudPieza.count({ where: { casoId, empresaId } });
    if (pendientes >= MAX_PENDIENTES_POR_CASO) {
      throw new ErrorNegocio(409, `Un caso admite hasta ${MAX_PENDIENTES_POR_CASO} solicitudes pendientes`);
    }

    const creada = await tx.solicitudPieza.create({
      data: {
        empresaId, casoId, nombre, codigo, detalle, cantidad,
        solicitadoPorId: usuarioId,
        solicitadoPorNombre: await nombreDe(tx, empresaId, usuarioId),
      },
    });

    await notificarNuevaSolicitud(tx, { empresaId, pieza: nombre, casoNumero: caso.numero });
    return aSolicitud(creada, caso);
  });
}

// Inventario a Solicitudes: las solicitudes de la empresa, de la más reciente a la más antigua. Solo el
// Administrador y el Técnico Líder (la ruta lo exige). El caso se muestra aunque ya esté cerrado.
export async function listarSolicitudes({ empresaId }, { pagina }) {
  const where = { empresaId };
  const [total, filas] = await Promise.all([
    prisma.solicitudPieza.count({ where }),
    prisma.solicitudPieza.findMany({
      where,
      include: { caso: { select: { numero: true } } },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
    }),
  ]);
  return {
    solicitudes: filas.map((s) => aSolicitud(s, s.caso)),
    total, pagina, porPagina: POR_PAGINA, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
  };
}

// Las solicitudes pendientes de UN caso, para mostrarlas en su pestaña Materiales (solo lectura). Las leen los tres
// roles. Un caso de otra empresa responde 404, no 403.
export async function listarDelCaso({ empresaId }, casoId) {
  const caso = await prisma.caso.findFirst({ where: { id: casoId, empresaId }, select: { id: true, numero: true } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');

  const filas = await prisma.solicitudPieza.findMany({
    where: { casoId, empresaId },
    orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
  });
  return { solicitudes: filas.map((s) => aSolicitud(s, caso)) };
}

// Eliminar una solicitud: ELIMINACIÓN FÍSICA, sin estados ni historial. NO toca la pieza del inventario ni
// los materiales del caso: son registros independientes. Tampoco toca las notificaciones ya enviadas: son
// el aviso de que la solicitud existió. Funciona aunque el caso ya esté cerrado. La condición incluye empresaId
// una solicitud de otra empresa responde 404.
export async function eliminarSolicitud({ empresaId }, id) {
  const { count } = await prisma.solicitudPieza.deleteMany({ where: { id, empresaId } });
  if (count === 0) throw new ErrorNegocio(404, 'Solicitud no encontrada');
}