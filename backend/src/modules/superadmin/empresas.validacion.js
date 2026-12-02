import prismaClient from '@prisma/client';
import { fechaValida } from '../../lib/fechas.js';

const { EstadoEmpresa } = prismaClient;

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

export function validarIdEmpresa(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}

// GET /empresas?busqueda=&estado=&pagina=
export function validarListado(query = {}) {
  const errores = [];
  const busqueda = texto(query.busqueda);
  if (busqueda.length > 60) errores.push('busqueda no puede pasar de 60 caracteres');

  let estado = null;
  if (query.estado !== undefined && query.estado !== '') {
    if (!Object.values(EstadoEmpresa).includes(query.estado)) errores.push('estado no es válido');
    else estado = query.estado;
  }

  let pagina = 1;
  if (query.pagina !== undefined) {
    pagina = typeof query.pagina === 'string' && /^\d+$/.test(query.pagina) ? Number(query.pagina) : NaN;
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) {
      errores.push('pagina debe ser un entero mayor o igual a 1');
    }
  }
  return { errores, datos: { busqueda, estado, pagina } };
}

// PATCH /empresas/:id/estado
export function validarEstado(body = {}) {
  if (!Object.values(EstadoEmpresa).includes(body?.estado)) {
    return { errores: ['estado debe ser ACTIVA o INACTIVA'] };
  }
  return { errores: [], datos: { estado: body.estado } };
}

// PATCH /empresas/:id/contrato. Las dos fechas son obligatorias en el cuerpo: «null» las quita.
// Ambas o ninguna; la final no puede ser anterior a la inicial (extremos incluidos).
export function validarContrato(body = {}) {
  const errores = [];
  const b = body ?? {};

  if (!('contratoInicio' in b) || !('contratoFin' in b)) {
    return { errores: ['contratoInicio y contratoFin son obligatorios (use null para quitar las fechas)'] };
  }

  const vacio = (v) => v === null || v === '';
  const inicio = vacio(b.contratoInicio) ? null : b.contratoInicio;
  const fin = vacio(b.contratoFin) ? null : b.contratoFin;

  if (inicio !== null && !fechaValida(inicio)) errores.push('contratoInicio debe ser una fecha válida (AAAA-MM-DD)');
  if (fin !== null && !fechaValida(fin)) errores.push('contratoFin debe ser una fecha válida (AAAA-MM-DD)');
  if (errores.length > 0) return { errores };

  if ((inicio === null) !== (fin === null)) {
    return { errores: ['Registre las dos fechas del contrato o déjelas vacías'] };
  }
  // AAAA-MM-DD se puede comparar como texto
  if (inicio !== null && fin < inicio) {
    return { errores: ['La fecha final no puede ser anterior a la inicial'] };
  }
  return { errores: [], datos: { inicio, fin } };
}
