export const LIMITE_SERVICIOS = 50; // servicios por caso
const TIPOS = ['SERVICIO_BASICO', 'SERVICIO_ESPECIALIZADO'];

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const limpio = (v) => texto(v).replace(/\s+/g, ' ');

// Importe como texto ("40000" o "120000.50"): mayor que 0, hasta 10 dígitos enteros y 2 decimales.
// Devuelve null si no es válido. Nunca se usa un decimal de JavaScript.
function importe(valor) {
  const t = typeof valor === 'number' ? String(valor) : texto(valor);
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(t)) return null;
  return Number(t) > 0 ? t : null;
}

export function validarIdServicio(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}

// Un servicio del caso: tipo, descripción y valor, como en la cotización. Aquí NO se leen empresaId ni autor.
export function validarServicio(body = {}) {
  const errores = [];
  if (!TIPOS.includes(body.tipo)) errores.push('tipo debe ser SERVICIO_BASICO o SERVICIO_ESPECIALIZADO');

  const descripcion = limpio(body.descripcion);
  if (!descripcion) errores.push('descripcion es obligatoria');
  else if (descripcion.length > 200) errores.push('descripcion no puede pasar de 200 caracteres');

  const valor = importe(body.valor);
  if (valor === null) errores.push('valor debe ser un número mayor que 0, con hasta 2 decimales');

  return { errores, datos: { tipo: body.tipo, descripcion, valor } };
}