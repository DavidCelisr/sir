import * as service from './notificaciones.service.js';
import { validarId } from './notificaciones.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Responde los errores esperados del negocio con su código HTTP; los inesperados siguen a Express (500)
function responderError(res, error) {
  if (error instanceof ErrorNegocio) return res.status(error.estado).json({ error: error.message });
  throw error;
}

// Quién consulta y de qué empresa: SIEMPRE del token firmado. Cada quien ve y modifica solo las suyas.
const actor = (req) => ({ empresaId: req.auth.empresaId, usuarioId: req.auth.id });

// GET /api/portal/notificaciones : la campana (la consulta periódica de la cabecera)
export async function listar(req, res) {
  res.json(await service.listarNotificaciones(actor(req)));
}

// POST /api/portal/notificaciones/:id/leida : marcar una como leída
export async function marcarLeida(req, res) {
  const id = validarId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'El id de la notificación no es válido' });
  try {
    await service.marcarLeida(actor(req), id);
    res.status(204).end(); // sin cuerpo: no hay nada que devolver
  } catch (error) {
    responderError(res, error);
  }
}

// POST /api/portal/notificaciones/marcar-leidas : «Marcar todas como leídas»
export async function marcarTodas(req, res) {
  res.json(await service.marcarTodasLeidas(actor(req)));
}

// DELETE /api/portal/notificaciones : «Eliminar notificaciones» (todas las del usuario)
export async function eliminarTodas(req, res) {
  res.json(await service.eliminarTodas(actor(req)));
}