import * as service from './facturas.service.js';
import { validarConsulta, validarMetricas, validarIdFactura } from './facturas.validacion.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Responde los errores esperados del negocio con su código HTTP; los inesperados siguen a Express (500)
function responderError(res, error) {
  if (error instanceof ErrorNegocio) return res.status(error.estado).json({ error: error.message });
  throw error;
}

// La empresa sale SIEMPRE del token firmado, nunca del cuerpo ni de la URL
const actor = (req) => ({ empresaId: req.auth.empresaId });

// GET /api/portal/facturas?desde=&hasta=&busqueda=&pagina= : listado y total del período
export async function listar(req, res) {
  const { errores, datos } = validarConsulta(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.listarFacturas(actor(req), datos));
}

// GET /api/portal/facturas/metricas?desde=&hasta= : métricas de facturación y de operación
export async function metricas(req, res) {
  const { errores, datos } = validarMetricas(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.obtenerMetricas(actor(req), datos));
}

// GET /api/portal/facturas/:id : detalle completo
export async function ver(req, res) {
  const id = validarIdFactura(req.params.id);
  if (id === null) return res.status(400).json({ error: 'El id de la factura no es válido' });
  try {
    res.json(await service.obtenerFactura(actor(req), id));
  } catch (error) {
    responderError(res, error);
  }
}