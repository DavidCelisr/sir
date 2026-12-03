import * as service from './empresas.service.js';
import { validarListado, validarIdEmpresa, validarEstado, validarContrato } from './empresas.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { validarRegistro } from '../registro/registro.validacion.js';
import { registrarEmpresaDirecta } from '../registro/registro.service.js';

function responderError(res, error) {
  if (error instanceof ErrorNegocio) {
    return res.status(error.estado).json({ error: error.message });
  }
  throw error; // inesperado: Express responde 500
}

// El id de la URL debe ser un entero positivo; si no, 400
function leerId(req, res) {
  const id = validarIdEmpresa(req.params.id);
  if (id === null) res.status(400).json({ error: 'El id de la empresa no es válido' });
  return id;
}

// GET /api/superadmin/empresas?busqueda=&estado=&pagina=
export async function listar(req, res) {
  const { errores, datos } = validarListado(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.listarEmpresas(datos));
}

// GET /api/superadmin/empresas/:id
export async function ver(req, res) {
  const id = leerId(req, res);
  if (id === null) return;
  try {
    res.json(await service.obtenerEmpresa(id));
  } catch (error) {
    responderError(res, error);
  }
}

// PATCH /api/superadmin/empresas/:id/estado  { estado: 'ACTIVA' | 'INACTIVA' }
export async function cambiarEstado(req, res) {
  const id = leerId(req, res);
  if (id === null) return;
  const { errores, datos } = validarEstado(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.json(await service.cambiarEstado(id, datos.estado));
  } catch (error) {
    responderError(res, error);
  }
}

// PATCH /api/superadmin/empresas/:id/contrato  { contratoInicio, contratoFin }
export async function cambiarContrato(req, res) {
  const id = leerId(req, res);
  if (id === null) return;
  const { errores, datos } = validarContrato(req.body);
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.json(await service.cambiarContrato(id, datos));
  } catch (error) {
    responderError(res, error);
  }
}

// POST /api/superadmin/empresas: registro directo. Excepcional: el flujo normal es por invitación.
// Reutiliza la validación y la lógica del registro existente; sin token y sin que nadie digite el contrato.
export async function registrar(req, res) {
  const { errores, empresa, responsable } = validarRegistro(req.body, { exigirToken: false });
  if (errores.length > 0) return res.status(400).json({ errores });
  try {
    res.status(201).json(await registrarEmpresaDirecta(empresa, responsable));
  } catch (error) {
    responderError(res, error);
  }
}