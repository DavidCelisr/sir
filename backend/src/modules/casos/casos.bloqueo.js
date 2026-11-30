import { ErrorNegocio } from '../../lib/errores.js';
import { ESTADOS_TERMINALES } from '../../lib/casos.js';

// Bloquea el caso (SELECT … FOR UPDATE) y lo lee, DENTRO de la transacción: las operaciones sobre el mismo caso
// quedan en fila. Un caso de otra empresa responde 404, no 403. Un caso terminado no se modifica.
// (Duplica el auxiliar de casos.gestion.service.js; unificarlos queda como pendiente.)
export async function casoAbierto(tx, empresaId, id) {
  await tx.$queryRaw`SELECT "id" FROM "Caso" WHERE "id" = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
  const caso = await tx.caso.findFirst({ where: { id, empresaId } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');
  if (ESTADOS_TERMINALES.includes(caso.estado)) {
    throw new ErrorNegocio(409, 'Un caso cerrado o cancelado no se puede modificar');
  }
  return caso;
}

// Nombre de quien actúa, de ESTE momento
export async function nombreDe(tx, empresaId, usuarioId) {
  const u = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId }, select: { nombre: true } });
  return u?.nombre ?? 'Usuario desconocido';
}