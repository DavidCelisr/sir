import { readFileSync } from 'node:fs';

// Departamentos y municipios de Colombia (DIVIPOLA, DANE).
// Esta lista también existe en frontend/src/data/colombia.json; ambas deben mantenerse sincronizadas.
const colombia = JSON.parse(readFileSync(new URL('../data/colombia.json', import.meta.url), 'utf8'));
const MUNICIPIOS = new Map(colombia.map((d) => [d.departamento, new Set(d.municipios)]));

// Validar que la ciudad pertenezca al departamento.
// Ambos campos son opcionales, pero deben diligenciarse juntos.
// Devuelve el mensaje de error o null si la ubicación es válida.
export function errorUbicacion(departamento, ciudad, prefijo = '') {
  const campo = (nombre) => (prefijo ? `${prefijo}.${nombre}` : nombre);

  if (!departamento && !ciudad) return null; // Ambos vacíos están permitidos
  if (!departamento || !ciudad) {
    return `${campo('departamento')} y ${campo('ciudad')} deben diligenciarse juntos`;
  }
  const municipios = MUNICIPIOS.get(departamento);
  if (!municipios) return `${campo('departamento')} no es un departamento válido`;
  if (!municipios.has(ciudad)) return `${campo('ciudad')} no pertenece al departamento ${departamento}`;
  return null;
}