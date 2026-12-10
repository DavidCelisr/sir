// Estados que indican que un caso está cerrado o cancelado.
export const ESTADOS_TERMINALES = ['CERRADO', 'CANCELADO'];

// Número máximo de caso (8 dígitos).
export const MAX_NUMERO_CASO = 99_999_999;

// Formatear el número de caso con 8 dígitos.
export const codigoCaso = (numero) => String(numero).padStart(8, '0');