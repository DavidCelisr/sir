// Cómo se explica cada estado al cliente. Se muestra el nombre REAL del estado de SIR, con una frase breve y
// sencilla. No hay estados adicionales ni una clasificación paralela.
export const ESTADOS_PUBLICOS = {
  NUEVO: { etiqueta: 'Nuevo', explicacion: 'Recibimos su equipo y el caso fue registrado.' },
  REVISION: { etiqueta: 'Revisión', explicacion: 'Estamos revisando su equipo.' },
  PENDIENTE: { etiqueta: 'Pendiente', explicacion: 'Estamos esperando una respuesta o una pieza para continuar con la reparación.' },
  EN_REPARACION: { etiqueta: 'En reparación', explicacion: 'Su equipo está siendo reparado.' },
  ESCALADO: { etiqueta: 'Escalado', explicacion: 'Su equipo está en una revisión final antes de entregarse.' },
  CERRADO: { etiqueta: 'Cerrado / Atendido', explicacion: 'La reparación terminó. Su equipo está listo para recoger en el taller.' },
  CANCELADO: { etiqueta: 'Cancelado', explicacion: 'El proceso fue cancelado. Puede pasar por su equipo.' },
};

// Un solo mensaje para un token mal formado y para uno que no existe: no se revela nada sobre la existencia del caso
export const MENSAJE_NO_ENCONTRADO = 'Este enlace no es válido. Revise que lo haya copiado completo del correo.';