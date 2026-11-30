import * as service from './casos.gestion.service.js';
import { validarIdCaso } from './casos.validacion.js';
import {
  validarEstado, validarDetalles, validarNota, validarCertificacion, validarCancelacion,
} from './casos.gestion.validacion.js';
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

// Ejecuta una acción sobre el caso de la URL: valida el id y el cuerpo, y responde con el resultado.
// 'validar' es opcional (las acciones sin cuerpo no la usan).
function accion(validar, ejecutar, estadoOk = 200) {
  return async (req, res) => {
    const id = validarIdCaso(req.params.id);
    if (id === null) return res.status(400).json({ error: 'El id del caso no es válido' });

    let datos = {};
    if (validar) {
      const resultado = validar(req.body);
      if (resultado.errores.length > 0) return res.status(400).json({ errores: resultado.errores });
      datos = resultado.datos;
    }
    try {
      res.status(estadoOk).json(await ejecutar(actor(req), id, datos));
    } catch (error) {
      responderError(res, error);
    }
  };
}

// GET /api/portal/casos/:id/gestion : certificación, «Lo realizado», notas y permisos del usuario (los tres roles)
export const gestion = accion(null, (a, id) => service.obtenerGestion(a, id));

// PATCH /:id/estado : cambio manual de estado (los tres roles)
export const estado = accion(validarEstado, (a, id, d) => service.cambiarEstado(a, id, d));

// PATCH /:id/detalles : diagnóstico y serial (los tres roles)
export const detalles = accion(validarDetalles, (a, id, d) => service.actualizarDetalles(a, id, d));

// POST /:id/realizado : una entrada de «Lo realizado» (los tres roles)
export const realizado = accion(validarNota, (a, id, d) => service.agregarNota(a, id, 'REALIZADO', d), 201);

// POST /:id/notas-certificacion : una nota interna de certificación (Administrador y Técnico Líder)
export const notaCertificacion = accion(validarNota, (a, id, d) => service.agregarNota(a, id, 'CERTIFICACION', d), 201);

// PATCH /:id/certificacion : la casilla de certificación (Administrador o Líder que es el propietario)
export const certificacion = accion(validarCertificacion, (a, id, d) => service.cambiarCertificacion(a, id, d));

// POST /:id/cancelar : cancelar el caso (los tres roles)
export const cancelar = accion(validarCancelacion, (a, id, d) => service.cancelarCaso(a, id, d));