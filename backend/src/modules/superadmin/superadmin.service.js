import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';

export async function login(nombreUsuario, password) {
  const superadmin = await prisma.superadministrador.findUnique({
    where: { nombreUsuario },
  });

  const credencialesValidas =
    superadmin && (await bcrypt.compare(password, superadmin.passwordHash));

  if (!credencialesValidas) return null;

  return jwt.sign({ tipo: 'superadmin' }, process.env.JWT_SECRET, {
    subject: String(superadmin.id),
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });
}

// Datos de la sesión del superadministrador. El id sale del token, nunca del cliente.
// Nunca se devuelve el hash de la contraseña.
export async function obtenerSesion(id) {
  const superadmin = await prisma.superadministrador.findUnique({
    where: { id },
    select: { nombreUsuario: true, creadoEn: true },
  });
  if (!superadmin) throw new ErrorNegocio(404, 'Cuenta no encontrada');
  return { superadmin };
}