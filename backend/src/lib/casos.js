// Un caso "abierto" es cualquiera que no esté Cerrado ni Cancelado. Es la ÚNICA definición del sistema:
// la usan «Mis casos» y los bloqueos al eliminar usuarios y sedes.
export const ESTADOS_TERMINALES = ['CERRADO', 'CANCELADO'];

// Los números de caso van de 1 a 99.999.999 (8 dígitos)
export const MAX_NUMERO_CASO = 99_999_999;

// Número de caso para mostrar: 123 -> "00000123"
export const codigoCaso = (numero) => String(numero).padStart(8, '0');