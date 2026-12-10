import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { codigoCaso } from '../../lib/casos.js';

const { Prisma } = prismaClient;

export const LIMITE_POR_USUARIO = 20; // notificaciones que se conservan por usuario
const DESTINATARIOS = ['ADMINISTRADOR', 'TECNICO_LIDER']; // quienes reciben «nueva solicitud»

// Notifica a los Administradores y Técnicos Líderes activos de la empresa.
// Se ejecuta dentro de la transacción para que la solicitud y sus notificaciones se confirmen juntas.
export async function notificarNuevaSolicitud(tx, { empresaId, pieza, casoNumero }) {
  const destinatarios = await tx.usuario.findMany({
    where: { empresaId, activo: true, rol: { in: DESTINATARIOS } },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  if (destinatarios.length === 0) return 0;
  const ids = destinatarios.map((d) => d.id);

  // NO KEY UPDATE: serializa estas operaciones sin bloquear las inserciones que solo referencian al usuario
  await tx.$queryRaw`SELECT "id" FROM "Usuario" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR NO KEY UPDATE`;

  await tx.notificacion.createMany({
    data: ids.map((usuarioId) => ({ empresaId, usuarioId, tipo: 'NUEVA_SOLICITUD', pieza, casoNumero })),
  });

  // Mantiene las 20 notificaciones más recientes por usuario, priorizando las no leídas.
  await tx.$executeRaw`
    DELETE FROM "Notificacion" n
    USING (
      SELECT "id" FROM (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "usuarioId"
          ORDER BY ("leidaEn" IS NULL) DESC, "creadaEn" DESC, "id" DESC
        ) AS posicion
        FROM "Notificacion"
        WHERE "usuarioId" IN (${Prisma.join(ids)})
      ) t
      WHERE t.posicion > ${LIMITE_POR_USUARIO}::int
    ) sobrantes
    WHERE n."id" = sobrantes."id"`;

  return ids.length;
}

const aNotificacion = (n) => ({
  id: n.id,
  tipo: n.tipo,
  texto: `Nueva solicitud: ${n.pieza} · caso ${codigoCaso(n.casoNumero)}`,
  leida: n.leidaEn !== null,
  fecha: n.creadaEn,
});

// Lista las notificaciones del usuario y calcula cuántas están sin leer.
export async function listarNotificaciones({ empresaId, usuarioId }) {
  const filas = await prisma.notificacion.findMany({
    where: { usuarioId, empresaId },
    orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
    take: LIMITE_POR_USUARIO,
  });
  return {
    sinLeer: filas.filter((n) => n.leidaEn === null).length,
    notificaciones: filas.map(aNotificacion),
  };
}

// Marca UNA notificación como leída. Es idempotente: marcar una ya leída no falla. Una notificación de otra persona
// (o que el límite ya eliminó) responde 404.
export async function marcarLeida({ empresaId, usuarioId }, id) {
  const { count } = await prisma.notificacion.updateMany({
    where: { id, usuarioId, empresaId, leidaEn: null },
    data: { leidaEn: new Date() },
  });
  if (count === 0) {
    const existe = await prisma.notificacion.findFirst({ where: { id, usuarioId, empresaId }, select: { id: true } });
    if (!existe) throw new ErrorNegocio(404, 'Notificación no encontrada');
  }
}

// «Marcar todas como leídas»: solo las del usuario
export async function marcarTodasLeidas({ empresaId, usuarioId }) {
  const { count } = await prisma.notificacion.updateMany({
    where: { usuarioId, empresaId, leidaEn: null },
    data: { leidaEn: new Date() },
  });
  return { marcadas: count };
}

// «Eliminar notificaciones»: elimina TODAS las del usuario (leídas y sin leer), de verdad. Las de los demás
// destinatarios no se tocan.
export async function eliminarTodas({ empresaId, usuarioId }) {
  const { count } = await prisma.notificacion.deleteMany({ where: { usuarioId, empresaId } });
  return { eliminadas: count };
}