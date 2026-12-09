// Limitador sencillo EN MEMORIA, sin dependencias: máximo 30 consultas por minuto por dirección IP, en ventana
// fija. Es una solución inicial para UNA sola instancia del servidor: con varias, cada una llevaría su propia cuenta.
// La IP sale de lib/ipCliente.js: detrás de Railway se lee de X-Real-IP (variable IP_HEADER); si no, todos contarían como uno.
import { ipCliente } from '../../lib/ipCliente.js';

const VENTANA_MS = 60_000;
const MAXIMO = 30;
const MAX_DIRECCIONES = 10_000; // tope de memoria: al llenarse, se descartan las más antiguas

const visitas = new Map(); // ip -> { inicio, cuenta }

export function limitarConsultas(req, res, next) {
  const ahora = Date.now();
  const ip = ipCliente(req);

  let visita = visitas.get(ip);
  if (!visita || ahora - visita.inicio >= VENTANA_MS) {
    visitas.delete(ip); // se vuelve a insertar al final: el Map recuerda el orden de inserción
    visita = { inicio: ahora, cuenta: 0 };
    visitas.set(ip, visita);
    while (visitas.size > MAX_DIRECCIONES) visitas.delete(visitas.keys().next().value);
  }

  visita.cuenta += 1;
  if (visita.cuenta > MAXIMO) {
    res.set('Retry-After', String(Math.max(1, Math.ceil((visita.inicio + VENTANA_MS - ahora) / 1000))));
    return res.status(429).json({ error: 'Demasiadas consultas. Intente de nuevo en un minuto.' });
  }
  return next();
}