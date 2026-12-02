import { prisma } from '../lib/prisma.js';

// Deja pasar solo al superadministrador. Va DESPUÉS de autenticar.
// 1) El token debe ser de tipo "superadmin": un token de empresa nunca pasa.
// 2) La cuenta debe seguir existiendo: un token firmado no basta (igual que soloEmpresa,
//    que consulta la base en cada petición).
export async function soloSuperadmin(req, res, next) {
  if (req.auth?.tipo !== 'superadmin' || !Number.isInteger(req.auth.id)) {
    return res.status(403).json({ error: 'Acceso no permitido' });
  }

  const cuenta = await prisma.superadministrador.findUnique({
    where: { id: req.auth.id },
    select: { id: true },
  });
  if (!cuenta) {
    return res.status(403).json({ error: 'Acceso no permitido' });
  }

  next();
}