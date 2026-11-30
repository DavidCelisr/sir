export const POR_PAGINA = 25; // solicitudes por página
export const MAX_PENDIENTES_POR_CASO = 50; // máximo de solicitudes pendientes por caso

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
// Recorta y colapsa los espacios repetidos: "  Tornillo   M3 " -> "Tornillo M3"
const limpio = (v) => texto(v).replace(/\s+/g, ' ');
// Texto libre: se conservan los saltos de línea
const libre = (v) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '');

// Convierte a entero: acepta 5 o "5". Devuelve NaN si no lo es.
function entero(valor) {
  if (typeof valor === 'number') return Number.isInteger(valor) ? valor : NaN;
  if (typeof valor === 'string' && /^-?\d+$/.test(valor.trim())) return Number(valor.trim());
  return NaN;
}

const idValido = (n) => Number.isInteger(n) && n >= 1 && n <= 2147483647;

// El id llega por la URL. Devuelve el número o null si no es válido.
export function validarId(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}

export function validarConsulta(query = {}) {
  const errores = [];
  let pagina = 1;
  if (query.pagina !== undefined) {
    pagina = typeof query.pagina === 'string' && /^\d+$/.test(query.pagina) ? Number(query.pagina) : NaN;
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) errores.push('pagina debe ser un entero mayor o igual a 1');
  }
  return { errores, datos: { pagina } };
}

// Crear una solicitud. Aquí NO se leen empresaId, quién solicita ni fecha: el servidor los determina.
// El código y el detalle son OPCIONALES: vacíos se guardan como nulos.
export function validarSolicitud(body = {}) {
  const errores = [];

  const casoId = entero(body.casoId);
  if (!idValido(casoId)) errores.push('casoId es obligatorio y debe ser el id de un caso');

  const nombre = limpio(body.nombre);
  if (!nombre) errores.push('nombre de la pieza es obligatorio');
  else if (nombre.length > 80) errores.push('nombre no puede pasar de 80 caracteres');

  let codigo = null;
  if (body.codigo !== undefined && body.codigo !== null) {
    if (typeof body.codigo !== 'string') errores.push('codigo no es válido');
    else {
      codigo = limpio(body.codigo) || null;
      if (codigo && codigo.length > 40) errores.push('codigo no puede pasar de 40 caracteres');
    }
  }

  let detalle = null;
  if (body.detalle !== undefined && body.detalle !== null) {
    if (typeof body.detalle !== 'string') errores.push('detalle no es válido');
    else {
      detalle = libre(body.detalle) || null;
      if (detalle && detalle.length > 500) errores.push('detalle no puede pasar de 500 caracteres');
    }
  }

  const cantidad = entero(body.cantidad);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 10000) {
    errores.push('cantidad debe ser un entero entre 1 y 10000');
  }

  return { errores, datos: { casoId, nombre, codigo, detalle, cantidad } };
}