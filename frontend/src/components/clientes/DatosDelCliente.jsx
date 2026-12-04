import { etiquetaTipoDocumento } from '../../utils/clientes.js'

// Datos ACTUALES del cliente, solo lectura. Los usan el detalle del caso (sección «Cliente») y la ficha del cliente,
// para que se vean igual. Los datos opcionales que no se registraron simplemente no aparecen.
export default function DatosDelCliente({ cliente }) {
  return (
    <dl className="info-cuenta">
      <dt>Nombre</dt>
      <dd>{cliente.nombre}</dd>
      <dt>Documento</dt>
      <dd>{etiquetaTipoDocumento(cliente.tipoDocumento)} {cliente.numeroDocumento}</dd>
      {cliente.correo && (<><dt>Correo</dt><dd>{cliente.correo}</dd></>)}
      {cliente.telefono && (<><dt>Teléfono</dt><dd>{cliente.telefono}</dd></>)}
      {cliente.departamento && (<><dt>Departamento de residencia</dt><dd>{cliente.departamento}</dd></>)}
      {cliente.ciudad && (<><dt>Ciudad de residencia</dt><dd>{cliente.ciudad}</dd></>)}
      {cliente.direccion && (<><dt>Dirección</dt><dd>{cliente.direccion}</dd></>)}
    </dl>
  )
}