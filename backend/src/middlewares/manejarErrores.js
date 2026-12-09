import { ErrorNegocio } from '../lib/errores.js';

// Rutas de la API que no existen: JSON en lugar de la página HTML de Express
export function rutaNoEncontrada(req, res) {
  res.status(404).json({ error: 'Recurso no encontrado' });
}

// Los tokens viajan en la URL (consulta pública, invitaciones): no deben quedar escritos en los registros
const ocultarTokens = (url) => url.replace(/(\/api\/(?:consulta|registro\/invitaciones)\/)[^/?]+/, '$1…');

// Último middleware: todo error que ningún controller atrapó termina aquí (Express 5 envía hasta los errores
// lanzados en funciones async). La respuesta es siempre JSON y NUNCA incluye el mensaje ni la traza de un error
// inesperado: eso queda solo en el registro del servidor.
// Express reconoce un manejador de errores por sus CUATRO parámetros: «next» debe quedar aunque no se use.
export function manejarErrores(error, req, res, next) {
  if (res.headersSent) return next(error);

  // Un error del negocio que se escapó de un controller conserva su código y su mensaje
  if (error instanceof ErrorNegocio) {
    return res.status(error.estado).json({ error: error.message });
  }
  // Errores del lector de JSON (express.json): los causa el cliente, no el servidor
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El cuerpo de la petición es demasiado grande' });
  }

  console.error(`[${new Date().toISOString()}] ${req.method} ${ocultarTokens(req.originalUrl)} →`, error);
  res.status(500).json({ error: 'Error interno del servidor' });
}