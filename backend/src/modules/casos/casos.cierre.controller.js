import * as cierre from './casos.cierre.service.js';
import * as servicios from './casos.servicios.service.js';
import { validarIdCaso } from './casos.validacion.js';
import { validarServicio, validarIdServicio } from './casos.servicios.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Responde los errores esperados del negocio con su código HTTP; los inesperados siguen a Express (500)
function responderError(res, error) {
  if (error instanceof ErrorNegocio) return res.status(error.estado).json({ error: error.message });
  throw error;
}

// Quién actúa y de qué empresa: SIEMPRE del token firmado, nunca del cuerpo
const actor = (req) => ({ empresaId: req.auth.empresaId, usuarioId: req.auth.id, rol: req.auth.rol });
const ID_INVALIDO = { error: 'El id del caso no es válido' };

// GET /api/portal/casos/:id/cierre : resumen para el modal de confirmación (los tres roles)
export async function resumen(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json(ID_INVALIDO);
  try {
    res.json(await cierre.obtenerResumenCierre(actor(req), id));
  } catch (error) {
    responderError(res, error);
  }
}

// POST /api/portal/casos/:id/cerrar : cerrar el caso (solo el propietario; un Técnico, con certificación)
export async function cerrar(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json(ID_INVALIDO);
  try {
    res.json(await cierre.cerrarCaso(actor(req), id));
  } catch (error) {
    responderError(res, error);
  }
}

// GET /api/portal/casos/:id/servicios : servicios del caso y su total (los tres roles)
export async function listarServicios(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json(ID_INVALIDO);
  try {
    res.json(await servicios.listarServicios(actor(req), id));
  } catch (error) {
    responderError(res, error);
  }
}

// POST /api/portal/casos/:id/servicios : agregar (Administrador, Líder, o Técnico propietario)
export async function agregarServicio(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json(ID_INVALIDO);
  const { errores, datos } = validarServicio(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.status(201).json(await servicios.agregarServicio(actor(req), id, datos));
  } catch (error) {
    responderError(res, error);
  }
}

// DELETE /api/portal/casos/:id/servicios/:servicioId : quitar (mismo permiso)
export async function quitarServicio(req, res) {
  const id = validarIdCaso(req.params.id);
  const servicioId = validarIdServicio(req.params.servicioId);
  if (id === null || servicioId === null) return res.status(400).json({ error: 'El id del caso o del servicio no es válido' });
  try {
    await servicios.quitarServicio(actor(req), id, servicioId);
    res.status(204).end();
  } catch (error) {
    responderError(res, error);
  }
}