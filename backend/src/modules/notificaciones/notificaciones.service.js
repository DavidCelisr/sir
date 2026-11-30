import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { codigoCaso } from '../../lib/casos.js';

const { Prisma } = prismaClient;

export const LIMITE_POR_USUARIO = 20; // notificaciones que se conservan por usuario
const DESTINATARIOS = ['ADMINISTRADOR', 'TECNICO_LIDER']; // quienes reciben «nueva solicitud»

// Una nueva solicitud de pieza avisa a los Administradores y Técnicos Líderes ACTIVOS de la empresa. Se llama
// DENTRO de la transacción de la solicitud: si la solicitud falla, no queda ninguna notificación. Crea una fila por
// destinatario y recorta a LIMITE_POR_USUARIO: se eliminan primero las LEÍDAS más antiguas y, si todas están sin
// leer, las más antiguas. Los destinatarios se bloquean (ordenados por id, para evitar interbloqueos) antes de
// insertar, así dos solicitudes simultáneas no recortan a la vez y nadie queda con más de 20.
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

  // Se conservan 20 por usuario: primero las SIN LEER y, dentro de cada grupo, las más recientes. Lo que queda
  // después de la posición 20 se elimina: así sobran primero las leídas más antiguas y, solo si todas están sin
  // leer, las más antiguas sin leer. La notificación recién creada es la más reciente y nunca sobra.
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

// Las notificaciones del usuario, de la más reciente a la más antigua, y cuántas están sin leer. Como se conservan
// 20 por usuario, la lista es completa; el número sale de la misma consulta para que la campana y la lista no se
// contradigan. empresaId y usuarioId vienen del token: cada quien ve solo las suyas.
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