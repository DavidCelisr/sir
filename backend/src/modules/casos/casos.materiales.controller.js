import * as service from './casos.materiales.service.js';
import { validarIdCaso } from './casos.validacion.js';
import { validarBusquedaPiezas, validarMaterial, validarIdMaterial } from './casos.materiales.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Responde los errores esperados del negocio con su código HTTP; los inesperados siguen a Express (500)
function responderError(res, error) {
  if (error instanceof ErrorNegocio) return res.status(error.estado).json({ error: error.message });
  throw error;
}

// Quién actúa y de qué empresa: SIEMPRE del token firmado, nunca del cuerpo 
const actor = (req) => ({ empresaId: req.auth.empresaId, usuarioId: req.auth.id });
const ID_INVALIDO = { error: 'El id del caso no es válido' };

// GET /api/portal/casos/piezas?busqueda= : piezas para la ventana «Agregar material» (los tres roles)
export async function piezas(req, res) {
  const { errores, datos } = validarBusquedaPiezas(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.listarPiezas(actor(req), datos));
}

// GET /:id/materiales : lista, total y existencias actuales (los tres roles)
export async function listar(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json(ID_INVALIDO);
  try {
    res.json(await service.listarMateriales(actor(req), id));
  } catch (error) {
    responderError(res, error);
  }
}

// POST /:id/materiales : agregar un material (los tres roles, caso abierto)
export async function agregar(req, res) {
  const id = validarIdCaso(req.params.id);
  if (id === null) return res.status(400).json(ID_INVALIDO);
  const { errores, datos } = validarMaterial(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.status(201).json(await service.agregarMaterial(actor(req), id, datos));
  } catch (error) {
    responderError(res, error);
  }
}

// DELETE /:id/materiales/:materialId : quitar una línea (los tres roles, caso abierto)
export async function quitar(req, res) {
  const id = validarIdCaso(req.params.id);
  const materialId = validarIdMaterial(req.params.materialId);
  if (id === null || materialId === null) return res.status(400).json({ error: 'El id del caso o del material no es válido' });
  try {
    await service.quitarMaterial(actor(req), id, materialId);
    res.status(204).end();
  } catch (error) {
    responderError(res, error);
  }
}