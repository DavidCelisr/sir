import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import PestanasFacturacion from '../components/PestanasFacturacion.jsx'
import SelectorPeriodo from '../components/facturacion/SelectorPeriodo.jsx'
import usePeriodo from '../components/facturacion/usePeriodo.js'
import { errorDePeriodo } from '../utils/facturacion.js'
import { fechaHora, pesos } from '../utils/formato.js'

// Facturación a Facturas (solo el Administrador): las facturas de la empresa, la más reciente primero, de 25 en 25.
// Se filtran por período (por defecto, este mes) y por una búsqueda de número de factura, cliente, documento o número
// de caso. Muestra el total del período filtrado. UX: los permisos reales los aplica el backend.
export default function Facturas() {
  const { llamar } = useSesion()
  const ubicacion = useLocation()
  const { desde, hasta, cambiar } = usePeriodo()
  const errorPeriodo = errorDePeriodo(desde, hasta)

  const [texto, setTexto] = useState('') // lo que se está escribiendo en el buscador
  const [busqueda, setBusqueda] = useState('') // la búsqueda que ya se aplicó
  const [pagina, setPagina] = useState(1)
  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir el listado

  useEffect(() => {
    if (errorPeriodo) return // con un período inválido no se consulta: el selector explica el error
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    const consulta = new URLSearchParams({ desde, hasta, pagina: String(pagina) })
    if (busqueda) consulta.set('busqueda', busqueda)

    llamar(`/api/portal/facturas?${consulta}`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga('error') })
    return () => { activo = false }
  }, [llamar, desde, hasta, busqueda, pagina, version, errorPeriodo])

  // La búsqueda se aplica con Enter o con el botón, no en cada tecla
  function buscar(e) {
    e.preventDefault()
    setPagina(1)
    setBusqueda(texto.trim())
  }

  function limpiar() {
    setTexto('')
    setBusqueda('')
    setPagina(1)
  }

  function cambiarPeriodo(nuevo) {
    setPagina(1)
    cambiar(nuevo)
  }

  return (
    <section>
      <h1>Facturación</h1>
      <PestanasFacturacion />

      <SelectorPeriodo desde={desde} hasta={hasta} onCambiar={cambiarPeriodo} />

      <div className="barra-listado">
        <form onSubmit={buscar} className="buscador" role="search">
          <label htmlFor="busqueda-factura">Buscar por factura, cliente, documento o caso</label>
          <input id="busqueda-factura" type="search" value={texto} maxLength={60} autoComplete="off"
            onChange={(e) => setTexto(e.target.value)} />
          <button type="submit">Buscar</button>
          {busqueda && <button type="button" onClick={limpiar}>Limpiar búsqueda</button>}
        </form>
      </div>

      {!errorPeriodo && carga === 'cargando' && <p>Cargando facturas…</p>}

      {!errorPeriodo && carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar las facturas.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {!errorPeriodo && carga === 'listo' && datos.facturas.length === 0 && (
        <p>
          {busqueda
            ? `No hay facturas que coincidan con «${busqueda}» en este período.`
            : 'No hay facturas en este período. Se generan al cerrar un caso.'}
        </p>
      )}

      {!errorPeriodo && carga === 'listo' && datos.facturas.length > 0 && (
        <>
          <p className="resumen-periodo">
            {datos.cantidad} {datos.cantidad === 1 ? 'factura' : 'facturas'}
            {busqueda && ` para «${busqueda}»`}
            {' · '}
            <strong>{busqueda ? 'Total de las facturas encontradas' : 'Total del período'}: {pesos(datos.totales.total)}</strong>
            <small className="detalle-linea">
              Subtotal {pesos(datos.totales.subtotal)} · IVA {pesos(datos.totales.iva)}
            </small>
          </p>

          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Factura</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Documento</th>
                  <th>Caso</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {datos.facturas.map((f) => (
                  <tr key={f.id}>
                    {/* Enlaces reales: se alcanzan con el teclado y se pueden abrir en otra pestaña. El período
                        viaja en el estado para que «Volver al listado» lo conserve. */}
                    <td><Link to={`/facturacion/${f.id}`} state={{ volver: ubicacion.search }}>{f.codigo}</Link></td>
                    <td>{fechaHora(f.fecha)}</td>
                    <td>{f.cliente}</td>
                    <td>{f.documento}</td>
                    <td><Link to={`/casos/${f.caso.id}`}>{f.caso.codigo}</Link></td>
                    <td className="num">{pesos(f.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {datos.totalPaginas > 1 && (
            <nav aria-label="Paginación" className="paginacion">
              <button type="button" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
              <span>Página {datos.pagina} de {datos.totalPaginas}</span>
              <button type="button" disabled={pagina >= datos.totalPaginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}