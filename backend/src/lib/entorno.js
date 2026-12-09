// Validación de las variables de entorno al arrancar. Si falta alguna o está mal, el servidor NO inicia y
// avisa de todo a la vez (mejor que descubrirlo en medio de una petición, por ejemplo un enlace de correo
// que dice "undefined/consulta/..."). Debe ser el PRIMER import de index.js.
const { DATABASE_URL, JWT_SECRET, FRONTEND_URL, JWT_EXPIRES_IN, PORT, IP_HEADER } = process.env;
const errores = [];

if (!DATABASE_URL) errores.push('DATABASE_URL: falta (cadena de conexión de PostgreSQL)');

if (!JWT_SECRET) errores.push('JWT_SECRET: falta');
else if (JWT_SECRET.length < 32) errores.push('JWT_SECRET: debe tener al menos 32 caracteres');

// Se usa para armar los enlaces de los correos: `${FRONTEND_URL}/consulta/...`
if (!FRONTEND_URL) {
  errores.push('FRONTEND_URL: falta (por ejemplo http://localhost:5173)');
} else {
  try {
    if (!['http:', 'https:'].includes(new URL(FRONTEND_URL).protocol)) throw new Error('protocolo');
    if (FRONTEND_URL.endsWith('/')) errores.push('FRONTEND_URL: no debe terminar en «/»');
  } catch {
    errores.push('FRONTEND_URL: no es una URL válida (por ejemplo http://localhost:5173)');
  }
}

// Opcionales: si vienen, deben tener sentido
// Sin unidad, jsonwebtoken lee el número como milisegundos: por eso se exige una unidad
if (JWT_EXPIRES_IN && !/^\d+[smhd]$/.test(JWT_EXPIRES_IN)) {
  errores.push('JWT_EXPIRES_IN: debe ser un número con unidad s, m, h o d (por ejemplo 8h)');
}
if (PORT && !(Number.isInteger(Number(PORT)) && Number(PORT) > 0 && Number(PORT) < 65536)) {
  errores.push('PORT: debe ser un número entre 1 y 65535');
}
// Encabezado del que se lee la IP del cliente cuando hay un proxy (en Railway: x-real-ip). Ver lib/ipCliente.js
if (IP_HEADER && !/^[a-z0-9-]+$/i.test(IP_HEADER)) {
  errores.push('IP_HEADER: debe ser el nombre de un encabezado HTTP (por ejemplo x-real-ip)');
}

if (errores.length > 0) {
  console.error('Configuración inválida. Corrija el archivo .env (o las variables del servidor):');
  for (const e of errores) console.error(`  - ${e}`);
  process.exit(1);
}

// Aviso, no error: en Railway sin IP_HEADER todos los usuarios compartirían la IP del proxy y los límites por IP
// (login y consulta pública) bloquearían a todos a la vez.
if (process.env.RAILWAY_ENVIRONMENT_NAME && !IP_HEADER) {
  console.warn('AVISO: se detectó Railway pero falta IP_HEADER (use x-real-ip): los límites por IP verían una sola dirección.');
}