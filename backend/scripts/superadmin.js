// Gestión manual de la cuenta del superadministrador (no hay pantalla para esto).
// Se ejecuta desde la carpeta backend. La contraseña se lee de una variable de entorno
// para que no quede en el historial de la terminal ni en la lista de procesos.
//
//   PowerShell:
//     $env:SIR_SUPERADMIN_PASSWORD = 'una-clave-larga'
//     node scripts/superadmin.js crear siradmin
//     node scripts/superadmin.js cambiar-password siradmin
//     Remove-Item Env:SIR_SUPERADMIN_PASSWORD
//
// Solo puede existir UN superadministrador: "crear" se niega si ya hay uno.
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';

const [accion, nombreUsuario] = process.argv.slice(2);
const password = process.env.SIR_SUPERADMIN_PASSWORD ?? '';

function salir(mensaje) {
  console.error(mensaje);
  process.exitCode = 1;
}

async function main() {
  if (!['crear', 'cambiar-password'].includes(accion) || !nombreUsuario?.trim()) {
    return salir('Uso: node scripts/superadmin.js <crear|cambiar-password> <nombreUsuario>');
  }
  // Mismas reglas provisionales que la contraseña del portal: de 8 a 72 caracteres
  if (password.length < 8 || password.length > 72) {
    return salir('Defina SIR_SUPERADMIN_PASSWORD con entre 8 y 72 caracteres.');
  }

  const usuario = nombreUsuario.trim();
  const passwordHash = await bcrypt.hash(password, 12);

  if (accion === 'crear') {
    if ((await prisma.superadministrador.count()) > 0) {
      return salir('Ya existe un superadministrador. Solo puede haber uno.');
    }
    await prisma.superadministrador.create({ data: { nombreUsuario: usuario, passwordHash } });
    console.log(`Superadministrador "${usuario}" creado.`);
  } else {
    const existente = await prisma.superadministrador.findUnique({ where: { nombreUsuario: usuario } });
    if (!existente) return salir(`No existe el superadministrador "${usuario}".`);
    await prisma.superadministrador.update({ where: { id: existente.id }, data: { passwordHash } });
    console.log(`Contraseña de "${usuario}" actualizada.`);
  }
}

main()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());