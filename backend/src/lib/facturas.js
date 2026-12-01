// Número de factura para mostrar: 123 -> "FAC-000123"
export const codigoFactura = (numero) => `FAC-${String(numero).padStart(6, '0')}`;

export const MAX_NUMERO_FACTURA = 999_999_999;