import * as service from './casos.service.js';
import {
  validarCasoNuevo, validarCasoDesdeCotizacion, validarConsulta, validarIdCaso,
} from './casos.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Responde los errores esperados del negocio con su código HTTP; los inesperados siguen a Express (500)
function responderError(res, error) {
  if (error instanceof ErrorNegocio) {
    return res.status(error.estado).json({ error: error.message });
  }
  throw error;
}

// Quién actúa y de qué empresa: SIEMPRE del token firmado, nunca del cuerpo
const actor = (req) => ({ empresaId: req.auth.empresaId, usuarioId: req.auth.id, rol: req.auth.rol });

// GET /api/portal/casos : bandeja (los tres roles)
export async function listar(req, res) {
  const { errores, datos } = validarConsulta(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.listarCasos(actor(req), datos));
}

// GET /api/portal/casos/:id : detalle (los tres roles)
export async function ver(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json({ error: 'El id del caso no es válido' });
  try {
    res.json(await service.obtenerCaso(actor(req), id));
  } catch (error) {
    responderError(res, error);
  }
}

// POST /api/portal/casos/desde-cotizacion : Administrador y Técnico Líder
export async function crearDesdeCotizacion(req, res) {
  const { errores, datos } = validarCasoDesdeCotizacion(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.status(201).json(await service.crearCasoDesdeCotizacion(actor(req), datos));
  } catch (error) {
    responderError(res, error);
  }
}

// POST /api/portal/casos : crear sin cotización. Administrador y Técnico Líder
export async function crear(req, res) {
  const { errores, datos } = validarCasoNuevo(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.status(201).json(await service.crearCaso(actor(req), datos));
  } catch (error) {
    responderError(res, error);
  }
}
// GET /api/portal/casos/filtros : opciones de los filtros de la bandeja (los tres roles)
export async function filtros(req, res) {
  res.json(await service.listarFiltros(actor(req)));
}