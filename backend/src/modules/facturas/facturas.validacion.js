export const POR_PAGINA = 25; // facturas por página
export const MAX_DIAS = 366; // límite TÉCNICO del módulo, no una restricción del negocio
const DIA_MS = 24 * 60 * 60 * 1000;

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const limpio = (v) => texto(v).replace(/\s+/g, ' ');

// El id llega por la URL. Devuelve el número o null si no es válido.
export function validarIdFactura(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}

// Fecha AAAA-MM-DD válida de calendario (rechaza 2026-02-31). Devuelve el mismo texto, o null.
function fechaIso(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor ? valor : null;
}

// Rango «desde / hasta» (inclusive, hora de Colombia). 'obligatorio' exige las dos fechas. Si vienen las dos:
// desde no puede ser posterior a hasta y el rango no puede pasar de MAX_DIAS días.
function validarRango(query, obligatorio, errores) {
  const leer = (nombre) => {
    const v = query[nombre];
    if (v === undefined || v === '') {
      if (obligatorio) errores.push(`${nombre} es obligatoria`);
      return null;
    }
    const iso = fechaIso(v);
    if (!iso) errores.push(`${nombre} debe ser una fecha válida con formato AAAA-MM-DD`);
    return iso;
  };
  const desde = leer('desde');
  const hasta = leer('hasta');

  if (desde && hasta) {
    const dias = (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / DIA_MS + 1;
    if (dias < 1) errores.push('desde no puede ser posterior a hasta');
    else if (dias > MAX_DIAS) errores.push(`el rango no puede pasar de ${MAX_DIAS} días`);
  }
  return { desde, hasta };
}

// Listado: búsqueda y página opcionales; el rango es opcional (así se puede buscar una factura sin acotar fechas)
export function validarConsulta(query = {}) {
  const errores = [];

  if (query.busqueda !== undefined && typeof query.busqueda !== 'string') errores.push('busqueda no es válida');
  const busqueda = limpio(query.busqueda);
  if (busqueda.length > 60) errores.push('busqueda no puede pasar de 60 caracteres');

  let pagina = 1;
  if (query.pagina !== undefined) {
    pagina = typeof query.pagina === 'string' && /^\d+$/.test(query.pagina) ? Number(query.pagina) : NaN;
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) errores.push('pagina debe ser un entero mayor o igual a 1');
  }

  const { desde, hasta } = validarRango(query, false, errores);
  return { errores, datos: { busqueda, pagina, desde, hasta } };
}

// Métricas: el período es OBLIGATORIO
export function validarMetricas(query = {}) {
  const errores = [];
  const { desde, hasta } = validarRango(query, true, errores);
  return { errores, datos: { desde, hasta } };
}