import { consultarCaso } from './consulta.service.js';
import { ErrorNegocio } from '../../lib/errores.js';

// GET /api/consulta/:token : sin sesión. El cliente llega con el enlace del correo.
export async function consultar(req, res) {
  try {
    res.json(await consultarCaso(req.params.token));
  } catch (error) {
    if (error instanceof ErrorNegocio) return res.status(error.estado).json({ error: error.message });
    throw error;
  }
}