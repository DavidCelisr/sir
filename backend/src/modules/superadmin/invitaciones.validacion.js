export const ESTADOS_INVITACION = ['VIGENTE', 'USADA', 'VENCIDA'];

// GET /invitaciones?estado=&pagina=
export function validarListadoInvitaciones(query = {}) {
  const errores = [];

  let estado = null;
  if (query.estado !== undefined && query.estado !== '') {
    if (!ESTADOS_INVITACION.includes(query.estado)) errores.push('estado debe ser VIGENTE, USADA o VENCIDA');
    else estado = query.estado;
  }

  let pagina = 1;
  if (query.pagina !== undefined) {
    pagina = typeof query.pagina === 'string' && /^\d+$/.test(query.pagina) ? Number(query.pagina) : NaN;
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) {
      errores.push('pagina debe ser un entero mayor o igual a 1');
    }
  }
  return { errores, datos: { estado, pagina } };
}