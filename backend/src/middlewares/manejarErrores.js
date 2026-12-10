import { ErrorNegocio } from '../lib/errores.js';

// Responde en JSON cuando una ruta de la API no existe.
export function rutaNoEncontrada(req, res) {
  res.status(404).json({ error: 'Recurso no encontrado' });
}

// Oculta los tokens de consulta pública e invitaciones en los registros.
const ocultarTokens = (url) => url.replace(/(\/api\/(?:consulta|registro\/invitaciones)\/)[^/?]+/, '$1…');

// Middleware final para manejar errores no capturados por los controllers.
// Las respuestas no exponen detalles internos de errores inesperados.
// Express identifica este middleware por sus cuatro parámetros; next es obligatorio.
export function manejarErrores(error, req, res, next) {
  if (res.headersSent) return next(error);

  // Conserva el código y mensaje de los errores de negocio.
  if (error instanceof ErrorNegocio) {
    return res.status(error.estado).json({ error: error.message });
  }
  // Errores de formato o tamaño del JSON enviado por el cliente
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El cuerpo de la petición es demasiado grande' });
  }

  console.error(`[${new Date().toISOString()}] ${req.method} ${ocultarTokens(req.originalUrl)} →`, error);
  res.status(500).json({ error: 'Error interno del servidor' });
}