import * as service from './invitaciones.service.js';
import { validarListadoInvitaciones } from './invitaciones.validacion.js';

// POST /api/superadmin/invitaciones: genera una invitación NUEVA (nunca revive ni modifica una anterior)
export async function generar(req, res) {
  const invitacion = await service.generarInvitacion();
  res.status(201).json(invitacion);
}

// GET /api/superadmin/invitaciones?estado=&pagina=
export async function listar(req, res) {
  const { errores, datos } = validarListadoInvitaciones(req.query);
  if (errores.length > 0) return res.status(400).json({ errores });
  res.json(await service.listarInvitaciones(datos));
}