import { useEffect, useState } from 'react'
import { useParams } from 'react-router'

const FECHA_HORA = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' })
const HORA = new Intl.DateTimeFormat('es-CO', { timeStyle: 'medium', timeZone: 'America/Bogota' })

// Pone una etiqueta <meta> mientras la pantalla está abierta y la quita al salir
function usarMeta(nombre, contenido) {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = nombre
    meta.content = contenido
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [nombre, contenido])
}

// Consulta pública del caso. Se llega con el enlace único del correo: sin cuenta, sin sesión y sin escribir
// ningún número. Es SOLO LECTURA y muestra únicamente el estado actual, la fecha y hora de apertura, la empresa y la
// sede. No usa el cliente del portal (llamar), porque aquí no hay sesión que cerrar. No carga nada de otros sitios,
// para que el token del enlace no se filtre. Fuera del portal: sin cabecera ni menú.
export default function ConsultaPublica() {
  const { token } = useParams()
  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-valido' | 'limite' | 'error'
  const [actualizando, setActualizando] = useState(false)
  const [fallo, setFallo] = useState('') // error de una actualización cuando ya había datos en pantalla
  const [consultadoEn, setConsultadoEn] = useState(null)
  const [version, setVersion] = useState(0) // sube con «Actualizar»

  // La página no se indexa y no envía Referer (también hay cabeceras equivalentes en el servidor)
  usarMeta('robots', 'noindex, nofollow')
  usarMeta('referrer', 'no-referrer')

  useEffect(() => {
    const anterior = document.title
    document.title = 'Consulta de su caso'
    return () => { document.title = anterior }
  }, [])

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setActualizando(true)
    fetch(`/api/consulta/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (respuesta) => {
        if (!activo) return
        if (respuesta.ok) {
          setDatos(await respuesta.json())
          setConsultadoEn(new Date())
          setFallo('')
          setCarga('listo')
        } else if (respuesta.status === 404) {
          setDatos(null)
          setCarga('no-valido')
        } else if (respuesta.status === 429) {
          setFallo('Demasiadas consultas. Intente de nuevo en un minuto.')
          setCarga((previo) => (previo === 'listo' ? previo : 'limite'))
        } else {
          throw new Error('respuesta no válida')
        }
      })
      .catch(() => {
        if (!activo) return
        // Sin conexión o error del servidor: si ya había datos se conservan y se avisa
        setFallo('No se pudo actualizar. Revise su conexión e intente de nuevo.')
        setCarga((previo) => (previo === 'listo' ? previo : 'error'))
      })
      .finally(() => { if (activo) setActualizando(false) })
    return () => { activo = false }
  }, [token, version])

  const actualizar = () => setVersion((v) => v + 1)

  return (
    <main className="consulta">
      <h1>Consulta de su caso</h1>

      {carga === 'cargando' && <p role="status">Consultando…</p>}

      {carga === 'no-valido' && (
        <div className="alerta" role="alert">
          <p><strong>Este enlace no es válido.</strong></p>
          <p>Revise que lo haya copiado completo del correo que recibió.</p>
        </div>
      )}

      {carga === 'limite' && (
        <div className="alerta" role="alert">
          <p>Demasiadas consultas. Espere un minuto e intente de nuevo.</p>
          <button type="button" onClick={actualizar} disabled={actualizando}>Intentar de nuevo</button>
        </div>
      )}

      {carga === 'error' && (
        <div className="alerta" role="alert">
          <p>No se pudo consultar su caso. Revise su conexión e intente de nuevo.</p>
          <button type="button" onClick={actualizar} disabled={actualizando}>Intentar de nuevo</button>
        </div>
      )}

      {carga === 'listo' && datos && (
        <>
          <p className="consulta-empresa">{datos.empresa}</p>

          {/* El estado actual, destacado */}
          <section className="consulta-estado" aria-labelledby="titulo-estado">
            <h2 id="titulo-estado">Estado actual</h2>
            <p className="consulta-etiqueta">{datos.estado.etiqueta}</p>
            <p>{datos.estado.explicacion}</p>
          </section>

          <dl className="info-cuenta">
            <dt>Fecha y hora de apertura</dt>
            <dd>{FECHA_HORA.format(new Date(datos.apertura))}</dd>
            <dt>Sede donde debe recoger su equipo</dt>
            <dd>
              {datos.sede.nombre}
              <small className="detalle-linea">
                {datos.sede.ciudad}{datos.sede.direccion ? ` · ${datos.sede.direccion}` : ''}
              </small>
            </dd>
          </dl>

          <div className="acciones">
            <button type="button" onClick={actualizar} disabled={actualizando}>
              {actualizando ? 'Actualizando…' : 'Actualizar'}
            </button>
          </div>
          {consultadoEn && <p><small>Consultado a las {HORA.format(consultadoEn)}.</small></p>}
          {fallo && <div className="alerta" role="alert">{fallo}</div>}
        </>
      )}
    </main>
  )
}