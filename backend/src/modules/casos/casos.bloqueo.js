import { ErrorNegocio } from '../../lib/errores.js';
import { ESTADOS_TERMINALES } from '../../lib/casos.js';

// Bloquea el caso durante la transacción para evitar modificaciones concurrentes.
// Solo permite casos de la empresa indicada que no estén en estado terminal.
export async function casoAbierto(tx, empresaId, id) {
  await tx.$queryRaw`SELECT "id" FROM "Caso" WHERE "id" = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
  const caso = await tx.caso.findFirst({ where: { id, empresaId } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');
  if (ESTADOS_TERMINALES.includes(caso.estado)) {
    throw new ErrorNegocio(409, 'Un caso cerrado o cancelado no se puede modificar');
  }
  return caso;
}

// Obtiene el nombre actual del usuario para registrar quién realizó la acción.
export async function nombreDe(tx, empresaId, usuarioId) {
  const u = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId }, select: { nombre: true } });
  return u?.nombre ?? 'Usuario desconocido';
}