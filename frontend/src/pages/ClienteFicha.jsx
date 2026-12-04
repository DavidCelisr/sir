import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import DatosDelCliente from '../components/clientes/DatosDelCliente.jsx'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN } from '../constants/casos.js'
import { usePestanasCasos } from '../pestanas/PestanasCasos.jsx'
import { ADMIN_Y_LIDER } from '../portal/menu.js'
import { fechaHora, numero, pesos } from '../utils/formato.js'

// Pide una ruta del backend y devuelve { estado, datos } más una función para reintentar.
// estado: 'cargando' | 'listo' | 'no-existe' (404) | 'error'
function useConsulta(ruta) {
  const { llamar } = useSesion()
  const [resultado, setResultado] = useState({ estado: 'cargando', datos: null })
  const [version, setVersion] = useState(0) // sube para volver a pedir

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setResultado({ estado: 'cargando', datos: null })
    llamar(ruta)
      .then((datos) => { if (activo) setResultado({ estado: 'listo', datos }) })
      .catch((error) => { if (activo) setResultado({ estado: error.estado === 404 ? 'no-existe' : 'error', datos: null }) })
    return () => { activo = false }
  }, [llamar, ruta, version])

  return [resultado, () => setVersion((v) => v + 1)]
}

// «N casos» o, si hay más de los que se muestran, «Se muestran los 50 más recientes de N casos».
function resumenTotal({ total, limite }, singular, plural) {
  if (total > limite) return `Se muestran los ${numero(limite)} más recientes de ${numero(total)} ${plural}.`
  return `${numero(total)} ${total === 1 ? singular : plural}`
}

function Historial({ titulo, idTitulo, consulta, reintentar, vacio, errorTexto, singular, plural, children }) {
  return (
    <section aria-labelledby={idTitulo}>
      <h2 id={idTitulo}>{titulo}</h2>
      {consulta.estado === 'cargando' && <p>Cargando…</p>}
      {(consulta.estado === 'error' || consulta.estado === 'no-existe') && (
        <div className="alerta" role="alert">
          {errorTexto} <button type="button" onClick={reintentar}>Reintentar</button>
        </div>
      )}
      {consulta.estado === 'listo' && consulta.datos.total === 0 && <p>{vacio}</p>}
      {consulta.estado === 'listo' && consulta.datos.total > 0 && (
        <>
          <p>{resumenTotal(consulta.datos, singular, plural)}</p>
          <div className="tabla-contenedor">{children(consulta.datos)}</div>
        </>
      )}
    </section>
  )
}

// Casos del cliente (los tres roles). Cada caso abre su detalle, con su pestaña.
function HistorialCasos({ id }) {
  const [consulta, reintentar] = useConsulta(`/api/portal/clientes/${id}/casos`)
  return (
    <Historial titulo="Casos" idTitulo="titulo-casos-cliente" consulta={consulta} reintentar={reintentar}
      vacio="Este cliente todavía no tiene casos." errorTexto="No se pudieron cargar los casos."
      singular="caso" plural="casos">
      {(datos) => (
        <table className="tabla">
          <thead>
            <tr>
              <th>Caso</th>
              <th>Estado</th>
              <th>Origen</th>
              <th>Sede</th>
              <th>Fecha y hora de apertura</th>
              <th>Propietario</th>
            </tr>
          </thead>
          <tbody>
            {datos.casos.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/casos/${c.id}`}><strong>{c.codigo}</strong></Link></td>
                <td>{ETIQUETA_ESTADO[c.estado] ?? c.estado}</td>
                <td>{ETIQUETA_ORIGEN[c.origen] ?? c.origen}</td>
                <td>{c.sede}</td>
                <td>{fechaHora(c.fecha)}</td>
                <td>{c.propietario}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Historial>
  )
}

// Cotizaciones del cliente, aceptadas o no. Solo Administrador y Técnico Líder: el Técnico no las ve (el backend le
// respondería 403, por eso ni siquiera se piden).
function HistorialCotizaciones({ id }) {
  const [consulta, reintentar] = useConsulta(`/api/portal/clientes/${id}/cotizaciones`)
  return (
    <Historial titulo="Cotizaciones" idTitulo="titulo-cotizaciones-cliente" consulta={consulta} reintentar={reintentar}
      vacio="Este cliente todavía no tiene cotizaciones." errorTexto="No se pudieron cargar las cotizaciones."
      singular="cotización" plural="cotizaciones">
      {(datos) => (
        <table className="tabla">
          <thead>
            <tr>
              <th>Número</th>
              <th>Fecha</th>
              <th>Sede</th>
              <th className="num">Total</th>
              <th>Elaborada por</th>
            </tr>
          </thead>
          <tbody>
            {datos.cotizaciones.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/cotizaciones/${c.id}`}>{c.codigo}</Link></td>
                <td>{fechaHora(c.fecha)}</td>
                {/* Las cotizaciones anteriores a las sedes no la tienen */}
                <td>{c.sede ?? '—'}</td>
                <td className="num">{pesos(c.total)}</td>
                <td>{c.creadaPor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Historial>
  )
}

function Ficha({ id }) {
  const { usuario } = useSesion()
  const { bandeja } = usePestanasCasos()
  const [ficha, reintentarFicha] = useConsulta(`/api/portal/clientes/${id}`)
  const volver = <p><Link to={`/inicio${bandeja}`}>Volver a la bandeja</Link></p>

  if (ficha.estado === 'cargando') return <p>Cargando la ficha del cliente…</p>

  if (ficha.estado === 'no-existe') {
    return (
      <section>
        <h1>Cliente no encontrado</h1>
        <p>No se encontró el cliente que busca.</p>
        {volver}
      </section>
    )
  }

  if (ficha.estado === 'error') {
    return (
      <section>
        <h1>Cliente</h1>
        <div className="alerta" role="alert">
          No se pudo cargar la ficha del cliente. <button type="button" onClick={reintentarFicha}>Reintentar</button>
        </div>
        {volver}
      </section>
    )
  }

  return (
    <section>
      {volver}
      <h1>{ficha.datos.nombre}</h1>
      <DatosDelCliente cliente={ficha.datos} />
      <p><small>Son los datos actuales del cliente. Las cotizaciones y los casos anteriores conservan los suyos.</small></p>

      {/* Los historiales se piden después de la ficha: un cliente inexistente no dispara más llamadas */}
      <HistorialCasos id={id} />
      {ADMIN_Y_LIDER.includes(usuario.rol) && <HistorialCotizaciones id={id} />}
    </section>
  )
}

// Ficha del cliente (/clientes/:id): sus datos actuales y el historial de sus casos y cotizaciones. Es de SOLO
// LECTURA: los datos se corrigen desde el detalle de un caso. La ven los tres roles; el historial de cotizaciones, solo
// el Administrador y el Técnico Líder. Los permisos reales los aplica el backend.
export default function ClienteFicha() {
  const { id } = useParams()
  // Un id que no es un entero positivo (o no cabe en la base) se muestra como «no encontrado», sin llamar al backend
  const valido = /^\d+$/.test(id) && Number(id) >= 1 && Number(id) <= 2147483647
  if (!valido) {
    return (
      <section>
        <h1>Cliente no encontrado</h1>
        <p>No se encontró el cliente que busca.</p>
        <p><Link to="/inicio">Volver a la bandeja</Link></p>
      </section>
    )
  }
  // La clave reinicia la pantalla al pasar de un cliente a otro
  return <Ficha key={id} id={id} />
}