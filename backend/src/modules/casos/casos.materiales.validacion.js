export const LIMITE_MATERIALES = 50; // líneas por caso
export const LIMITE_CANTIDAD = 10000;

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const limpio = (v) => texto(v).replace(/\s+/g, ' ');

// Convierte a entero: acepta 5 o "5". Devuelve NaN si no lo es.
function entero(valor) {
  if (typeof valor === 'number') return Number.isInteger(valor) ? valor : NaN;
  if (typeof valor === 'string' && /^-?\d+$/.test(valor.trim())) return Number(valor.trim());
  return NaN;
}

// Importe como texto ("285000" o "120000.50"): mayor que 0, hasta 10 dígitos enteros y 2 decimales.
// Devuelve null si no es válido. Nunca se usa un decimal de JavaScript.
function importe(valor) {
  const t = typeof valor === 'number' ? String(valor) : texto(valor);
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(t)) return null;
  return Number(t) > 0 ? t : null;
}

export function validarIdMaterial(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}

// Búsqueda de piezas en la ventana «Agregar material» (nombre o código)
export function validarBusquedaPiezas(query = {}) {
  const errores = [];
  if (query.busqueda !== undefined && typeof query.busqueda !== 'string') errores.push('busqueda no es válida');
  const busqueda = limpio(query.busqueda);
  if (busqueda.length > 60) errores.push('busqueda no puede pasar de 60 caracteres');
  return { errores, datos: { busqueda } };
}

// Agregar un material: la pieza, la cantidad y el precio que vio quien lo agrega. Aquí NO se leen nombre, código,
// subtotal ni empresaId: el servidor copia los datos de la pieza.
export function validarMaterial(body = {}) {
  const errores = [];

  const piezaId = entero(body.piezaId);
  if (!Number.isInteger(piezaId) || piezaId < 1 || piezaId > 2147483647) errores.push('piezaId no es válido');

  const cantidad = entero(body.cantidad);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > LIMITE_CANTIDAD) {
    errores.push(`cantidad debe ser un entero entre 1 y ${LIMITE_CANTIDAD}`);
  }

  const precioUnitario = importe(body.precioUnitario);
  if (precioUnitario === null) errores.push('precioUnitario debe ser un número mayor que 0, con hasta 2 decimales');

  return { errores, datos: { piezaId, cantidad, precioUnitario } };
}