import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import { ETIQUETAS_TIPO_LINEA } from '../constants/cotizaciones.js'
import { TIPOS_DOCUMENTO } from '../constants/tiposDocumento.js'
import { fechaHora, pesos } from '../utils/formato.js'

const etiquetaTipo = (valor) => TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.etiqueta ?? valor

// Detalle de una factura (solo el Administrador). Es la vista que se imprime, igual que la cotización: al imprimir
// se ocultan la cabecera y los botones (clase «no-imprimir»). Todo lo que muestra es la FOTOGRAFÍA que se guardó al
// cerrar el caso: no cambia si después se edita el cliente, la sede, la pieza o la empresa. El aviso de que es un
// documento interno de cobro (no una factura electrónica de la DIAN) viene del backend y SIEMPRE se muestra.
export default function FacturaDetalle() {
  const { id } = useParams()
  const { llamar } = useSesion()
  const ubicacion = useLocation()
  const volver = `/facturacion${ubicacion.state?.volver ?? ''}` // conserva el período del listado

  const [factura, setFactura] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-existe' | 'error'
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    llamar(`/api/portal/facturas/${id}`)
      .then((respuesta) => {
        if (!activo) return
        setFactura(respuesta)
        setCarga('listo')
      })
      // 404 (no existe o es de otra empresa) y 400 (id que no es un número) se tratan igual
      .catch((error) => { if (activo) setCarga(error.estado === 404 || error.estado === 400 ? 'no-existe' : 'error') })
    return () => { activo = false }
  }, [llamar, id, version])

  // El título de la pestaña es lo que el navegador escribe en el encabezado de la impresión y propone como nombre
  // del archivo PDF: «SIR FAC-000123». Al salir de la pantalla se restaura. Va antes de los «return» de más abajo:
  // los hooks no pueden ejecutarse de forma condicional.
  useEffect(() => {
    if (!factura) return
    const anterior = document.title
    document.title = `SIR ${factura.codigo}`
    return () => { document.title = anterior }
  }, [factura])

  if (carga === 'cargando') return <section><p>Cargando factura…</p></section>

  if (carga === 'no-existe') {
    return (
      <section>
        <h1>Factura no encontrada</h1>
        <p>La factura no existe o no pertenece a su empresa.</p>
        <Link to="/facturacion">Volver al listado</Link>
      </section>
    )
  }

  if (carga === 'error') {
    return (
      <section>
        <div className="alerta" role="alert">
          No se pudo cargar la factura. <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
        <Link to="/facturacion">Volver al listado</Link>
      </section>
    )
  }

  const f = factura
  const ident = f.empresa.identificacion

  return (
    <section>
      {/* Todo lo que lleva «no-imprimir» desaparece al imprimir o guardar como PDF */}
      <div className="no-imprimir">
        <div className="acciones-cotizacion">
          <Link to={volver}>Volver al listado</Link>
          {/* El PDF sale de «Guardar como PDF» del diálogo de impresión del navegador */}
          <button type="button" onClick={() => window.print()}>Imprimir o guardar como PDF</button>
          <Link to={`/casos/${f.caso.id}`}>Ver el caso {f.caso.codigo}</Link>
        </div>
      </div>

      <article className="documento-factura">
        <h1>Factura {f.codigo}</h1>
        <p><strong>{f.empresa.nombre}</strong> · {etiquetaTipo(ident.tipo)} {ident.numero}{ident.digitoVerificacion ? `-${ident.digitoVerificacion}` : ''}</p>
        <p>Fecha: {fechaHora(f.fecha)} · Emitida por: {f.emitidaPor} · Caso {f.caso.codigo}</p>

        {/* Texto fijo del backend: sin cambios, y también al imprimir */}
        <p className="aviso-factura">{f.aviso}</p>

        <h2>Cliente</h2>
        <dl className="info-cuenta">
          <dt>Nombre</dt>
          <dd>{f.cliente.nombre}</dd>
          <dt>Documento</dt>
          <dd>{etiquetaTipo(f.cliente.tipoDocumento)} {f.cliente.numeroDocumento}</dd>
          {/* Solo se muestran los datos que el cliente tenía registrados */}
          {f.cliente.correo && (<><dt>Correo</dt><dd>{f.cliente.correo}</dd></>)}
          {f.cliente.telefono && (<><dt>Teléfono</dt><dd>{f.cliente.telefono}</dd></>)}
          {f.cliente.departamento && (<><dt>Departamento de residencia</dt><dd>{f.cliente.departamento}</dd></>)}
          {f.cliente.ciudad && (<><dt>Ciudad de residencia</dt><dd>{f.cliente.ciudad}</dd></>)}
          {f.cliente.direccion && (<><dt>Dirección</dt><dd>{f.cliente.direccion}</dd></>)}
        </dl>

        <h2>Sede</h2>
        <dl className="info-cuenta">
          <dt>Sede de servicio</dt>
          <dd>{f.sede.nombre} · {f.sede.ciudad}</dd>
          {f.sede.direccion && (<><dt>Dirección de la sede</dt><dd>{f.sede.direccion}</dd></>)}
          <dt>Departamento de la sede</dt>
          <dd>{f.sede.departamento}</dd>
        </dl>

        <h2>Detalle</h2>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Descripción</th>
                <th>Cantidad</th>
                <th className="num">Valor unitario</th>
                <th className="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {f.lineas.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.descripcion}
                    <small className="detalle-linea">
                      {ETIQUETAS_TIPO_LINEA[l.tipo]}{l.codigo ? ` · Código ${l.codigo}` : ''}
                    </small>
                  </td>
                  <td>{l.cantidad}</td>
                  <td className="num">{pesos(l.precioUnitario)}</td>
                  <td className="num">{pesos(l.subtotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={3}>Subtotal</th>
                <td className="num">{pesos(f.subtotal)}</td>
              </tr>
              <tr>
                <th scope="row" colSpan={3}>IVA ({Number(f.ivaPorcentaje)} %)</th>
                <td className="num">{pesos(f.iva)}</td>
              </tr>
              <tr>
                <th scope="row" colSpan={3}>Total</th>
                <td className="num"><strong>{pesos(f.total)}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </article>
    </section>
  )
}