import { prisma } from '../lib/prisma.js';

// Deja pasar solo al superadministrador.
// Se ejecuta después del middleware de autenticación.
// Rechaza tokens que no sean de superadmin o tengan un ID inválido.
export async function soloSuperadmin(req, res, next) {
  if (req.auth?.tipo !== 'superadmin' || !Number.isInteger(req.auth.id)) {
    return res.status(403).json({ error: 'Acceso no permitido' });
  }

  // Comprueba que la cuenta siga existiendo, aunque el token sea válido.
  const cuenta = await prisma.superadministrador.findUnique({
    where: { id: req.auth.id },
    select: { id: true },
  });
  if (!cuenta) {
    return res.status(403).json({ error: 'Acceso no permitido' });
  }

  next();
}