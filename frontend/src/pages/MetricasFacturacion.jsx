import { useEffect, useState } from 'react'
import { useSesion } from '../auth/SesionContext.jsx'
import PestanasFacturacion from '../components/PestanasFacturacion.jsx'
import SelectorPeriodo from '../components/facturacion/SelectorPeriodo.jsx'
import usePeriodo from '../components/facturacion/usePeriodo.js'
import { ETIQUETA_ESTADO } from '../constants/casos.js'
import { ETIQUETAS_TIPO_LINEA } from '../constants/cotizaciones.js'
import { duracion, errorDePeriodo } from '../utils/facturacion.js'
import { pesos } from '../utils/formato.js'

// Facturación a Métricas (solo el Administrador): cifras y tablas del período elegido, sin gráficos. Las de facturación
// salen de las facturas emitidas; las de operación, de los casos. Una sola excepción: los casos abiertos por estado son
// una FOTOGRAFÍA DE HOY y no dependen del período.
export default function MetricasFacturacion() {
  const { llamar } = useSesion()
  const { desde, hasta, cambiar } = usePeriodo()
  const errorPeriodo = errorDePeriodo(desde, hasta)

  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (errorPeriodo) return // con un período inválido no se consulta: el selector explica el error
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    llamar(`/api/portal/facturas/metricas?${new URLSearchParams({ desde, hasta })}`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga('error') })
    return () => { activo = false }
  }, [llamar, desde, hasta, version, errorPeriodo])

  const listo = !errorPeriodo && carga === 'listo'
  const fact = datos?.facturacion
  const oper = datos?.operacion

  return (
    <section>
      <h1>Facturación</h1>
      <PestanasFacturacion />

      <SelectorPeriodo desde={desde} hasta={hasta} onCambiar={cambiar} />

      {!errorPeriodo && carga === 'cargando' && <p>Cargando métricas…</p>}

      {!errorPeriodo && carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar las métricas.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {listo && (
        <>
          <div className="bloque">
            <h2>Facturación del período</h2>
            {fact.cantidad === 0 && <p>No hay facturas en este período. Se generan al cerrar un caso.</p>}
            <dl className="info-cuenta">
              <dt>Total facturado</dt>
              <dd><strong>{pesos(fact.total)}</strong> <small>(con IVA)</small></dd>
              <dt>Subtotal</dt>
              <dd>{pesos(fact.subtotal)}</dd>
              <dt>IVA</dt>
              <dd>{pesos(fact.iva)}</dd>
              <dt>Facturas emitidas</dt>
              <dd>{fact.cantidad}</dd>
              <dt>Promedio por factura</dt>
              <dd>{pesos(fact.promedio)}</dd>
            </dl>

            <h3>Por sede</h3>
            {fact.porSede.length === 0 ? (
              <p>Sin facturas en este período.</p>
            ) : (
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr><th>Sede</th><th className="num">Facturas</th><th className="num">Total</th></tr>
                  </thead>
                  <tbody>
                    {fact.porSede.map((s) => (
                      <tr key={s.sedeId}>
                        <td>{s.nombre} · {s.ciudad}{s.eliminada ? ' (eliminada)' : ''}</td>
                        <td className="num">{s.cantidad}</td>
                        <td className="num">{pesos(s.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h3>Por tipo de línea</h3>
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr><th>Tipo</th><th className="num">Unidades</th><th className="num">Subtotal (sin IVA)</th></tr>
                </thead>
                <tbody>
                  {fact.porTipo.map((t) => (
                    <tr key={t.tipo}>
                      <td>{ETIQUETAS_TIPO_LINEA[t.tipo] ?? t.tipo}</td>
                      <td className="num">{t.unidades}</td>
                      <td className="num">{pesos(t.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bloque">
            <h2>Operación</h2>
            <dl className="info-cuenta">
              <dt>Casos cerrados</dt>
              <dd>{oper.cerrados}</dd>
              <dt>Casos cancelados</dt>
              <dd>{oper.cancelados}</dd>
              <dt>Tiempo promedio de reparación</dt>
              <dd>{duracion(oper.tiempoPromedioSegundos)}</dd>
            </dl>
            <p className="nota-metrica">
              Los cerrados y los cancelados se cuentan por la fecha en que se cerraron o cancelaron. El tiempo promedio es
              el transcurrido entre la apertura y el cierre de los casos cerrados en el período.
            </p>

            <h3>Casos abiertos por estado</h3>
            <p className="nota-metrica">Fotografía de hoy: no depende del período elegido.</p>
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr><th>Estado</th><th className="num">Casos</th></tr>
                </thead>
                <tbody>
                  {oper.abiertosPorEstado.map((a) => (
                    <tr key={a.estado}>
                      <td>{ETIQUETA_ESTADO[a.estado] ?? a.estado}</td>
                      <td className="num">{a.cantidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  )
}