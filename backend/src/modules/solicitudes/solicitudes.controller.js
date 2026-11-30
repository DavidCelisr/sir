import * as service from './solicitudes.service.js';
import { validarSolicitud, validarConsulta, validarId } from './solicitudes.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Responde los errores esperados del negocio con su código HTTP; los inesperados siguen a Express (500)
function responderError(res, error) {
  if (error instanceof ErrorNegocio) return res.status(error.estado).json({ error: error.message });
  throw error;
}

// Quién actúa y de qué empresa: SIEMPRE del token firmado, nunca del cuerpo
const actor = (req) => ({ empresaId: req.auth.empresaId, usuarioId: req.auth.id });

// POST /api/portal/solicitudes-piezas : solicitar una pieza (solo el Técnico)
export async function crear(req, res) {
  const { errores, datos } = validarSolicitud(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.status(201).json(await service.crearSolicitud(actor(req), datos));
  } catch (error) {
    responderError(res, error);
  }
}

// GET /api/portal/solicitudes-piezas : Inventario a Solicitudes (Administrador y Técnico Líder)
export async function listar(req, res) {
  const { errores, datos } = validarConsulta(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.listarSolicitudes(actor(req), datos));
}

// GET /api/portal/solicitudes-piezas/caso/:casoId : las pendientes de un caso (los tres roles)
export async function delCaso(req, res) {
  const casoId = validarId(req.params.casoId);
  if (casoId === null) return res.status(400).json({ error: 'El id del caso no es válido' });
  try {
    res.json(await service.listarDelCaso(actor(req), casoId));
  } catch (error) {
    responderError(res, error);
  }
}

// DELETE /api/portal/solicitudes-piezas/:id : eliminar (Administrador y Técnico Líder)
export async function eliminar(req, res) {
  const id = validarId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'El id de la solicitud no es válido' });
  try {
    await service.eliminarSolicitud(actor(req), id);
    res.status(204).end(); // sin cuerpo: no hay nada que devolver
  } catch (error) {
    responderError(res, error);
  }
}