import { TIPOS_DOCUMENTO } from '../constants/tiposDocumento.js'

// «CC» -> «Cédula de ciudadanía»: el nombre del tipo de documento tal como se muestra en pantalla.
// Si llegara un valor desconocido se muestra tal cual, para no ocultar el dato.
export const etiquetaTipoDocumento = (valor) => TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.etiqueta ?? valor