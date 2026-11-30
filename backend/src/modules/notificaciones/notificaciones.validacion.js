// El id llega por la URL (/notificaciones/:id/leida). Devuelve el número o null si no es válido.
export function validarId(valor) {
  const id = Number(valor);
  return /^\d+$/.test(valor) && id > 0 && id <= 2147483647 ? id : null;
}