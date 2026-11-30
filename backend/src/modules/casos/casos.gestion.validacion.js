const texto = (v) => (typeof v === 'string' ? v.trim() : '');
// Recorta y colapsa los espacios repetidos: "  SN   123 " -> "SN 123"
const limpio = (v) => texto(v).replace(/\s+/g, ' ');
// Texto libre: se conservan los saltos de línea
const libre = (v) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '');

// Estados a los que se puede pasar a mano. «Cerrado» llega con la facturación; «Cancelado»
// tiene su propia acción, que pide el motivo.
export const ESTADOS_CAMBIABLES = ['NUEVO', 'REVISION', 'PENDIENTE', 'EN_REPARACION', 'ESCALADO'];

export function validarEstado(body = {}) {
  const errores = [];
  const estado = body.estado;
  if (estado === 'CERRADO') errores.push('El cierre del caso se habilitará junto con la facturación; por ahora no se puede cerrar');
  else if (estado === 'CANCELADO') errores.push('Para cancelar un caso use la cancelación, que pide el motivo');
  else if (!ESTADOS_CAMBIABLES.includes(estado)) errores.push('estado no es un estado válido');
  return { errores, datos: { estado } };
}

// Diagnóstico y serial. Reemplaza AMBOS: las dos claves son obligatorias (pueden ir vacías), para que un
// cliente que envíe solo una no borre la otra sin querer.
export function validarDetalles(body = {}) {
  const errores = [];
  if (!('diagnostico' in body) || !('serial' in body)) errores.push('diagnostico y serial son obligatorios (pueden ir vacíos)');

  let diagnostico = null;
  if (body.diagnostico !== undefined && body.diagnostico !== null) {
    if (typeof body.diagnostico !== 'string') errores.push('diagnostico no es válido');
    else {
      diagnostico = libre(body.diagnostico) || null;
      if (diagnostico && diagnostico.length > 2000) errores.push('diagnostico no puede pasar de 2000 caracteres');
    }
  }

  let serial = null;
  if (body.serial !== undefined && body.serial !== null) {
    if (typeof body.serial !== 'string') errores.push('serial no es válido');
    else {
      serial = limpio(body.serial) || null;
      if (serial && (serial.length < 3 || serial.length > 60)) errores.push('serial debe tener de 3 a 60 caracteres');
    }
  }
  return { errores, datos: { diagnostico, serial } };
}

// Una entrada de «Lo realizado» o una nota de certificación
export function validarNota(body = {}) {
  const errores = [];
  const textoNota = libre(body.texto);
  if (!textoNota) errores.push('texto es obligatorio');
  else if (textoNota.length > 2000) errores.push('texto no puede pasar de 2000 caracteres');
  return { errores, datos: { texto: textoNota } };
}

export function validarCertificacion(body = {}) {
  const errores = [];
  if (typeof body.certificado !== 'boolean') errores.push('certificado debe ser true o false');
  return { errores, datos: { certificado: body.certificado } };
}

// Cancelación: motivo obligatorio y casilla «Notificar al cliente» (opcional)
export function validarCancelacion(body = {}) {
  const errores = [];
  const motivo = limpio(body.motivo);
  if (!motivo) errores.push('motivo es obligatorio');
  else if (motivo.length < 3 || motivo.length > 500) errores.push('motivo debe tener de 3 a 500 caracteres');

  let notificarCliente = false;
  if (body.notificarCliente !== undefined) {
    if (typeof body.notificarCliente !== 'boolean') errores.push('notificarCliente debe ser true o false');
    else notificarCliente = body.notificarCliente;
  }
  return { errores, datos: { motivo, notificarCliente } };
}