// Textos del módulo de empresas del superadministrador
import { TIPOS_DOCUMENTO } from './tiposDocumento.js'

export const ETIQUETA_AFILIACION = {
  PERSONA_NATURAL: 'Persona natural',
  PERSONA_JURIDICA: 'Persona jurídica',
}

export const ETIQUETA_ESTADO_EMPRESA = { ACTIVA: 'Activa', INACTIVA: 'Inactiva' }

// Estado del contrato (solo informativo: no bloquea el acceso de la empresa)
export const ETIQUETA_ESTADO_CONTRATO = {
  SIN_FECHAS: 'Sin fechas',
  POR_INICIAR: 'Por iniciar',
  VIGENTE: 'Vigente',
  VENCIDO: 'Vencido',
}

const SIGLAS = { CEDULA_CIUDADANIA: 'CC', CEDULA_EXTRANJERIA: 'CE', TARJETA_IDENTIDAD: 'TI', NIT: 'NIT', NUIP: 'NUIP' }

// Para tablas: "NIT 900123456-7", "CC 1012345678"
export function textoDocumento({ tipo, numero, digitoVerificacion }) {
  const sigla = SIGLAS[tipo] ?? TIPOS_DOCUMENTO.find((t) => t.valor === tipo)?.etiqueta ?? tipo
  return `${sigla} ${numero}${digitoVerificacion ? `-${digitoVerificacion}` : ''}`
}