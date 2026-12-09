// IP real del cliente, para los límites por dirección (login y consulta pública).
// Detrás de Railway, req.ip sería la del proxy y todos los usuarios compartirían una sola dirección. En las
// peticiones públicas el borde de Railway SOBRESCRIBE el encabezado X-Real-IP con la IP del cliente (lo que el
// cliente envíe se descarta), así que se lee de ahí. El nombre del encabezado se define en IP_HEADER; sin
// definirlo (desarrollo local) se usa req.ip.
const ENCABEZADO = process.env.IP_HEADER?.toLowerCase();

export function ipCliente(req) {
  const valor = ENCABEZADO ? req.headers[ENCABEZADO] : undefined;
  const ip = typeof valor === 'string' && valor.trim() ? valor.split(',')[0].trim().slice(0, 64) : req.ip;
  return (ip ?? 'desconocida').replace(/^::ffff:/, ''); // "::ffff:1.2.3.4" y "1.2.3.4" son la misma dirección
}