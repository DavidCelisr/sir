import { prisma } from '../lib/prisma.js';

// Permite el acceso únicamente a usuarios de empresas activas.
export async function soloEmpresa(req, res, next) {
  // Rechaza tokens de superadmin y tokens sin empresaId 
  if (req.auth?.tipo !== 'empresa' || !req.auth.empresaId) {
    return res.status(403).json({ error: 'Acceso no permitido' });
  }

  // Comprueba el estado actual de la cuenta y la empresa, ya que pueden
  // haberse desactivado después de emitir el token.
  // La búsqueda verifica que el usuario pertenezca a la empresa del token.
  const usuario = await prisma.usuario.findFirst({
    where: { id: req.auth.id, empresaId: req.auth.empresaId },
    select: { activo: true, empresa: { select: { estado: true } } },
  });

  if (!usuario || !usuario.activo || usuario.empresa.estado !== 'ACTIVA') {
    return res.status(403).json({ error: 'Cuenta o empresa inactiva' });
  }

  next();
}