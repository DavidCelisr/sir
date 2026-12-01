import { pesos } from '../utils/formato.js'
// Estados del caso. Un caso «abierto» es cualquiera que no esté Cerrado ni Cancelado.
export const ESTADOS_CASO = [
  { valor: 'NUEVO', etiqueta: 'Nuevo' },
  { valor: 'REVISION', etiqueta: 'Revisión' },
  { valor: 'PENDIENTE', etiqueta: 'Pendiente' },
  { valor: 'EN_REPARACION', etiqueta: 'En reparación' },
  { valor: 'ESCALADO', etiqueta: 'Escalado' },
  { valor: 'CERRADO', etiqueta: 'Cerrado / Atendido' },
  { valor: 'CANCELADO', etiqueta: 'Cancelado' },
]
export const ETIQUETA_ESTADO = Object.fromEntries(ESTADOS_CASO.map((e) => [e.valor, e.etiqueta]))
export const ETIQUETA_ORIGEN = { COTIZACION: 'Cotización', PLATAFORMA: 'Plataforma' }
export const ESTADOS_TERMINALES = ['CERRADO', 'CANCELADO']

// Estados que se pueden marcar a mano desde la barra, en su orden de referencia. «Cerrado» llega con la
// facturación y «Cancelado» tiene su propia acción con motivo.
export const ESTADOS_BARRA = ESTADOS_CASO.filter((e) => !ESTADOS_TERMINALES.includes(e.valor))

// Vistas de la bandeja: «Mis casos» muestra solo los casos ABIERTOS del usuario
export const VISTAS = [
  { valor: 'todos', etiqueta: 'Todos los casos' },
  { valor: 'mis', etiqueta: 'Mis casos' },
]

// Mensaje tras crear un caso, según lo que ocurrió con el aviso al cliente
export function avisoDeCreacion(caso) {
  const aviso = {
    ENVIADO: ' Se envió al cliente el aviso con el número de caso y el enlace de consulta.',
    SIN_CORREO: ' El cliente no tiene correo registrado: no se envió ningún aviso.',
    FALLIDO: ' No se pudo enviar el aviso al cliente.',
  }[caso.avisoCliente] ?? ''
  return `El caso ${caso.codigo} fue creado.${aviso}`
}

// Mensaje tras cancelar un caso, según lo que ocurrió con el aviso al cliente
export function avisoDeCancelacion(respuesta) {
  const aviso = {
    ENVIADO: ' Se avisó al cliente.',
    SIN_CORREO: ' El cliente no tiene correo registrado: no se le pudo avisar.',
    FALLIDO: ' No se pudo enviar el aviso al cliente.',
  }[respuesta.avisoCliente] ?? ''
  return `El caso fue cancelado.${aviso}`
}
// Mensaje tras cerrar un caso: la factura y qué pasó con el correo al cliente
export function avisoDeCierre(respuesta) {
  const aviso = {
    ENVIADO: ' Se avisó al cliente que su equipo está listo para recoger, con el detalle de la factura.',
    SIN_CORREO: ' El cliente no tiene correo registrado: no se le pudo avisar.',
    FALLIDO: ' No se pudo enviar el aviso al cliente, pero el caso quedó cerrado.',
  }[respuesta.avisoCliente] ?? ''
  return `El caso fue cerrado. Factura ${respuesta.factura.codigo} por ${pesos(respuesta.factura.total)}.${aviso}`
}