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