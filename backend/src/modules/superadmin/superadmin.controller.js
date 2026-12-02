import * as service from './superadmin.service.js';
import { ErrorNegocio } from '../../lib/errores.js';

export async function login(req, res) {
  const { nombreUsuario, password } = req.body ?? {};

  if (typeof nombreUsuario !== 'string' || typeof password !== 'string' || !nombreUsuario || !password) {
    return res.status(400).json({ error: 'nombreUsuario y password son obligatorios' });
  }

  const token = await service.login(nombreUsuario, password);
  if (!token) {
    return res.status(401).json({ error: 'Credenciales incorrectas' });
  }

  res.json({ token });
}

// GET /api/superadmin/sesion: el frontend la usa para comprobar el token al abrir o recargar
export async function sesion(req, res) {
  try {
    res.json(await service.obtenerSesion(req.auth.id));
  } catch (error) {
    if (error instanceof ErrorNegocio) {
      return res.status(error.estado).json({ error: error.message });
    }
    throw error; // inesperado: Express responde 500
  }
}