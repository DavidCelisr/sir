// Limita los intentos fallidos de login mediante contadores en memoria.
// Usa dos contadores: IP + usuario y solo IP, para controlar intentos contra una cuenta
// y pruebas contra múltiples cuentas.
// Los intentos se cuentan al recibir la petición y se descuentan al finalizar,
// excepto cuando la respuesta es 401 por credenciales incorrectas.
// Funciona para una sola instancia del servidor. Cada instancia mantiene sus propios contadores.
// La IP se obtiene de lib/ipCliente.js para identificar correctamente al cliente detrás de Railway.
// VALORES PROVISIONALES: pendientes de confirmar.
import { ipCliente } from '../lib/ipCliente.js';

const VENTANA_MS = 15 * 60_000;
const MAX_POR_USUARIO = 5;
const MAX_POR_IP = 20;
const MAX_ENTRADAS = 10_000; // Límite de entradas por contador; se descartan las más antiguas al superarlo

export function crearLimitadorLogin({ ventanaMs = VENTANA_MS, maxPorUsuario = MAX_POR_USUARIO, maxPorIp = MAX_POR_IP } = {}) {
  const porUsuario = new Map(); // "ip|usuario" -> { inicio, cuenta }
  const porIp = new Map(); // ip -> { inicio, cuenta }

  // Obtiene el contador vigente o inicia una nueva ventana.
  function tomar(almacen, clave, ahora) {
    let entrada = almacen.get(clave);
    if (!entrada || ahora - entrada.inicio >= ventanaMs) {
      almacen.delete(clave);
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
    // Limita la longitud del usuario para evitar entradas excesivas en memoria.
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

    // Solo las respuestas 401 mantienen el intento contado
    res.on('finish', () => {
      if (res.statusCode === 401) return;
      if (eIp.cuenta > 0) eIp.cuenta -= 1;
      if (res.statusCode === 200) {
        if (porUsuario.get(claveUsuario) === eUsuario) porUsuario.delete(claveUsuario);
      } else if (eUsuario.cuenta > 0) {
        eUsuario.cuenta -= 1;
      }
    });
    next();
  };
}

// Cada tipo de login tiene su propio contador independiente.
export const limitarLoginEmpresa = crearLimitadorLogin();
export const limitarLoginSuperadmin = crearLimitadorLogin();