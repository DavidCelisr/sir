// Importe en pesos colombianos para los correos: "285000" -> "$ 285.000" ; "120000.5" -> "$ 120.000,50"
export const pesos = (valor) => {
  const cifra = Number(valor);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: Number.isInteger(cifra) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cifra);
};