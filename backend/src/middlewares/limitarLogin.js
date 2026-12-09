// Límite de intentos FALLIDOS de login, EN MEMORIA y sin dependencias (el mismo enfoque del limitador de la
// consulta pública). Sirve para UNA sola instancia del servidor: con varias, cada una llevaría su propia cuenta.
// Cada limitador lleva dos contadores, en una ventana fija:
//   - por IP + usuario: frena a quien intenta adivinar la clave de UNA cuenta;
//   - por IP: frena a quien prueba muchas cuentas distintas.
// Un intento se cuenta al LLEGAR la petición (así, 50 peticiones simultáneas no esquivan el límite) y se devuelve
// si el resultado no fue «credenciales incorrectas» (401). Un login correcto reinicia el contador de IP + usuario.
// La IP sale de lib/ipCliente.js: detrás de Railway, de X-Real-IP; si no, todos compartirían la IP del proxy.
// VALORES PROVISIONALES: no figuran en la documentación y falta confirmarlos.
import { ipCliente } from '../lib/ipCliente.js';

const VENTANA_MS = 15 * 60_000;
const MAX_POR_USUARIO = 5;
const MAX_POR_IP = 20;
const MAX_ENTRADAS = 10_000; // tope de memoria por contador: al llenarse, se descartan las más antiguas

export function crearLimitadorLogin({ ventanaMs = VENTANA_MS, maxPorUsuario = MAX_POR_USUARIO, maxPorIp = MAX_POR_IP } = {}) {
  const porUsuario = new Map(); // "ip|usuario" -> { inicio, cuenta }
  const porIp = new Map(); // ip -> { inicio, cuenta }

  // Cuenta un intento en la ventana vigente de la clave, o abre una ventana nueva
  function tomar(almacen, clave, ahora) {
    let entrada = almacen.get(clave);
    if (!entrada || ahora - entrada.inicio >= ventanaMs) {
      almacen.delete(clave); // se vuelve a insertar al final: el Map recuerda el orden de inserción
      entrada = { inicio: ahora, cuenta: 0 };
      almacen.set(clave, entrada);
      while (almacen.size > MAX_ENTRADAS) almacen.delete(almacen.keys().next().value);
    }
    entrada.cuenta += 1;
    return entrada;
  }

  return function limitarLogin(req, res, next) {
    const ahora = Date.now();
    const ip = ipCliente(req);
    // El usuario se recorta: el cuerpo puede traer un texto enorme y no debe llenar la memoria
    const usuario = typeof req.body?.nombreUsuario === 'string' ? req.body.nombreUsuario.slice(0, 60) : '';
    const claveUsuario = `${ip}|${usuario}`;

    const eUsuario = tomar(porUsuario, claveUsuario, ahora);
    const eIp = tomar(porIp, ip, ahora);

    const excedidas = [];
    if (eUsuario.cuenta > maxPorUsuario) excedidas.push(eUsuario);
    if (eIp.cuenta > maxPorIp) excedidas.push(eIp);
    if (excedidas.length > 0) {
      const fin = Math.max(...excedidas.map((e) => e.inicio + ventanaMs));
      const segundos = Math.max(1, Math.ceil((fin - ahora) / 1000));
      res.set('Retry-After', String(segundos));
      return res
        .status(429)
        .json({ error: `Demasiados intentos fallidos. Intente de nuevo en ${Math.ceil(segundos / 60)} minuto(s).` });
    }

    // Cuando se sabe el resultado: solo el 401 (credenciales incorrectas) queda contado
    res.on('finish', () => {
      if (res.statusCode === 401) return;
      if (eIp.cuenta > 0) eIp.cuenta -= 1;
      if (res.statusCode === 200) {
        if (porUsuario.get(claveUsuario) === eUsuario) porUsuario.delete(claveUsuario);
      } else if (eUsuario.cuenta > 0) {
        eUsuario.cuenta -= 1; // 400, 403, 500…: no fue una clave equivocada
      }
    });
    next();
  };
}

// Un limitador por cada login: los intentos contra uno no gastan los del otro
export const limitarLoginEmpresa = crearLimitadorLogin();
export const limitarLoginSuperadmin = crearLimitadorLogin();