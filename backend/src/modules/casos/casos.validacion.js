import prismaClient from '@prisma/client';
import { normalizarDocumento, DOCUMENTO_VALIDO, MSG_DOCUMENTO } from '../../lib/documentos.js';
import { errorUbicacion } from '../../lib/ubicacion.js';

const { TipoDocumento, EstadoCaso } = prismaClient;
const TIPOS_DOCUMENTO = Object.values(TipoDocumento);
const ESTADOS = Object.values(EstadoCaso);

export const POR_PAGINA = 25; // casos por página
export const MAX_CASOS_POR_OPERACION = 25; // casos que se pueden reasignar a la vez en la bandeja de casos

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
// Recorta y colapsa los espacios repetidos: "  SN   123 " -> "SN 123"
const limpio = (v) => texto(v).replace(/\s+/g, ' ');
const correoValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Convierte a entero: acepta 5 o "5". Devuelve NaN si no lo es.
function entero(valor) {
  if (typeof valor === 'number') return Number.isInteger(valor) ? valor : NaN;
  if (typeof valor === 'string' && /^-?\d+$/.test(valor.trim())) return Number(valor.trim());
  return NaN;
}

const idValido = (n) => Number.isInteger(n) && n >= 1 && n <= 2147483647;

// El id llega por la URL (/casos/:id). Devuelve el número o null si no es válido.
export function validarIdCaso(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}

// Fecha AAAA-MM-DD válida de calendario (rechaza 2026-02-31). Devuelve el mismo texto, o null.
function fechaIso(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor ? valor : null;
}

// Bandeja: vista «todos» o «mis» (mis casos abiertos), filtros por estado, sede,
// propietario y FECHA DE APERTURA (un solo día), búsqueda por número, nombre o documento del cliente, y página.
export function validarConsulta(query = {}) {
  const errores = [];

  if (query.busqueda !== undefined && typeof query.busqueda !== 'string') errores.push('busqueda no es válida');
  const busqueda = limpio(query.busqueda);
  if (busqueda.length > 60) errores.push('busqueda no puede pasar de 60 caracteres');

  let pagina = 1;
  if (query.pagina !== undefined) {
    pagina = typeof query.pagina === 'string' && /^\d+$/.test(query.pagina) ? Number(query.pagina) : NaN;
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000) {
      errores.push('pagina debe ser un entero mayor o igual a 1');
    }
  }

  const vista = query.vista === undefined ? 'todos' : query.vista;
  if (vista !== 'todos' && vista !== 'mis') errores.push("vista debe ser 'todos' o 'mis'");

  let estado = null;
  if (query.estado !== undefined && query.estado !== '') {
    if (typeof query.estado === 'string' && ESTADOS.includes(query.estado)) estado = query.estado;
    else errores.push('estado no es un estado válido');
  }

  let sedeId = null;
  if (query.sedeId !== undefined && query.sedeId !== '') {
    const n = typeof query.sedeId === 'string' && /^\d+$/.test(query.sedeId) ? Number(query.sedeId) : NaN;
    if (idValido(n)) sedeId = n;
    else errores.push('sedeId no es válido');
  }

  // Propietario: el id de un usuario, o «sistema» (casos sin técnico asignado)
  let propietario = null;
  if (query.propietarioId !== undefined && query.propietarioId !== '') {
    if (query.propietarioId === 'sistema') {
      propietario = 'sistema';
    } else {
      const n = typeof query.propietarioId === 'string' && /^\d+$/.test(query.propietarioId) ? Number(query.propietarioId) : NaN;
      if (idValido(n)) propietario = n;
      else errores.push("propietarioId debe ser el id de un usuario o 'sistema'");
    }
  }

  // Fecha de apertura: el día (hora de Colombia) en que el caso se registró por primera vez
  let fecha = null;
  if (query.fecha !== undefined && query.fecha !== '') {
    fecha = fechaIso(query.fecha);
    if (!fecha) errores.push('fecha debe ser una fecha válida con formato AAAA-MM-DD');
  }

  return { errores, datos: { busqueda, pagina, vista, estado, sedeId, propietario, fecha } };
}

// Serial del equipo (S/N): de 3 a 60 caracteres. 'obligatorio' depende del origen del caso.
function validarSerial(valor, obligatorio, errores) {
  const vacio = valor === undefined || valor === null || (typeof valor === 'string' && !valor.trim());
  if (vacio) {
    if (obligatorio) errores.push('serial (S/N del equipo) es obligatorio');
    return null;
  }
  if (typeof valor !== 'string') {
    errores.push('serial no es válido');
    return null;
  }
  const serial = limpio(valor);
  if (serial.length < 3 || serial.length > 60) {
    errores.push('serial debe tener de 3 a 60 caracteres');
    return null;
  }
  return serial;
}

// Datos del cliente de un caso nuevo: mismas reglas que en las cotizaciones. Solo se revisa el
// FORMATO: si el cliente ya existe, el servidor usa sus datos almacenados y no estos. (Lógica duplicada con
// cotizaciones.validacion.js; unificarla queda como pendiente.)
function validarCliente(c, errores) {
  const cliente = {
    tipoDocumento: c.tipoDocumento,
    numeroDocumento: normalizarDocumento(c.numeroDocumento),
    nombre: limpio(c.nombre) || null,
    correo: texto(c.correo) || null,
    telefono: limpio(c.telefono) || null,
    departamento: limpio(c.departamento) || null,
    ciudad: limpio(c.ciudad) || null,
    direccion: limpio(c.direccion) || null,
  };

  if (!TIPOS_DOCUMENTO.includes(cliente.tipoDocumento)) errores.push('cliente.tipoDocumento no es un tipo de documento válido');
  if (!DOCUMENTO_VALIDO.test(cliente.numeroDocumento)) errores.push(`cliente.numeroDocumento ${MSG_DOCUMENTO}`);
  if (cliente.nombre && cliente.nombre.length > 150) errores.push('cliente.nombre no puede pasar de 150 caracteres');
  if (cliente.correo && (cliente.correo.length > 120 || !correoValido(cliente.correo))) errores.push('cliente.correo no tiene un formato válido');
  if (cliente.telefono && !/^[0-9+()\s-]{7,20}$/.test(cliente.telefono)) errores.push('cliente.telefono no tiene un formato válido');
  const errorSitio = errorUbicacion(cliente.departamento, cliente.ciudad, 'cliente');
  if (errorSitio) errores.push(errorSitio);
  if (cliente.direccion && cliente.direccion.length > 200) errores.push('cliente.direccion no puede pasar de 200 caracteres');
  return cliente;
}

// Crear un caso SIN cotización. Aquí NO se leen empresaId, numero, estado ni token: se ignoran a
// propósito. Serial obligatorio. propietarioId es OPCIONAL: sin él, el caso queda en «Sistema».
export function validarCasoNuevo(body = {}) {
  const errores = [];
  const c = body.cliente && typeof body.cliente === 'object' && !Array.isArray(body.cliente) ? body.cliente : {};
  const cliente = validarCliente(c, errores);

  const sedeId = entero(body.sedeId);
  if (!idValido(sedeId)) errores.push('sedeId es obligatorio y debe ser el id de una sede');

  const diagnostico = texto(body.diagnostico) || null; // opcional: se completa en los detalles del caso
  if (diagnostico && diagnostico.length > 2000) errores.push('diagnostico no puede pasar de 2000 caracteres');

  const serial = validarSerial(body.serial, true, errores);

  let propietarioId = null;
  if (body.propietarioId !== undefined && body.propietarioId !== null && body.propietarioId !== '') {
    const n = entero(body.propietarioId);
    if (idValido(n)) propietarioId = n;
    else errores.push('propietarioId no es válido');
  }

  return { errores, datos: { cliente, sedeId, diagnostico, serial, propietarioId } };
}

// Crear un caso DESDE una cotización. La sede solo se pide si la cotización es anterior a las sedes
// (el servicio lo comprueba). El serial es opcional aquí. El caso nace SIEMPRE en «Sistema»: cualquier
// propietarioId que llegue se ignora.
export function validarCasoDesdeCotizacion(body = {}) {
  const errores = [];

  const cotizacionId = entero(body.cotizacionId);
  if (!idValido(cotizacionId)) errores.push('cotizacionId es obligatorio y debe ser el id de una cotización');

  let sedeId = null;
  if (body.sedeId !== undefined && body.sedeId !== null && body.sedeId !== '') {
    const n = entero(body.sedeId);
    if (idValido(n)) sedeId = n;
    else errores.push('sedeId no es válido');
  }

  const serial = validarSerial(body.serial, false, errores);
  return { errores, datos: { cotizacionId, sedeId, serial } };
}

// Cambiar el propietario de uno o varios casos. casoIds: de 1 a 25 ids distintos.
// propietarioId es OBLIGATORIO: el id de un usuario, o null para devolver los casos a «Sistema».
export function validarCambioPropietario(body = {}) {
  const errores = [];

  let casoIds = [];
  if (!Array.isArray(body.casoIds) || body.casoIds.length === 0) {
    errores.push('casoIds debe incluir al menos un caso');
  } else if (body.casoIds.length > MAX_CASOS_POR_OPERACION) {
    errores.push(`casoIds no puede pasar de ${MAX_CASOS_POR_OPERACION} casos por operación`);
  } else {
    casoIds = body.casoIds.map(entero);
    if (casoIds.some((n) => !idValido(n))) errores.push('casoIds solo puede contener ids de casos');
    else if (new Set(casoIds).size !== casoIds.length) errores.push('casoIds no puede repetir casos');
  }

  let propietarioId = null;
  if (body.propietarioId === undefined) {
    errores.push('propietarioId es obligatorio: el id de un usuario, o null para «Sistema»');
  } else if (body.propietarioId !== null) {
    const n = entero(body.propietarioId);
    if (idValido(n)) propietarioId = n;
    else errores.push('propietarioId no es válido');
  }

  return { errores, datos: { casoIds, propietarioId } };
}