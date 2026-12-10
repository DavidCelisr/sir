import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';

// Hash usado cuando el usuario no existe para evitar diferencias de tiempo
// que permitan identificar qué usuarios están registrados.
const HASH_FALSO = bcrypt.hashSync('clave-que-nadie-usa', 12);

// Autentica usuarios de empresa.
export async function login(nombreUsuario, password) {
  const usuario = await prisma.usuario.findUnique({
    where: { nombreUsuario },
    include: { empresa: { select: { estado: true } } },
  });

  const claveCorrecta = await bcrypt.compare(password, usuario ? usuario.passwordHash : HASH_FALSO);

  // Evita revelar si el usuario existe o si la contraseña es incorrecta.
  if (!usuario || !claveCorrecta) {
    throw new ErrorNegocio(401, 'Credenciales incorrectas');
  }

  // Verifica que la cuenta y la empresa estén activas.
  if (!usuario.activo) throw new ErrorNegocio(403, 'La cuenta está desactivada');
  if (usuario.empresa.estado !== 'ACTIVA') throw new ErrorNegocio(403, 'La empresa está inactiva');

  // El token contiene los datos de la empresa obtenidos de la base de datos.
  const token = jwt.sign(
    { tipo: 'empresa', rol: usuario.rol, empresaId: usuario.empresaId },
    process.env.JWT_SECRET,
    { subject: String(usuario.id), expiresIn: process.env.JWT_EXPIRES_IN || '8h' },
  );

  // Datos utilizados por el frontend para mostrar las opciones del menú.
  return {
    token,
    usuario: { nombre: usuario.nombre, nombreUsuario: usuario.nombreUsuario, rol: usuario.rol },
  };
}