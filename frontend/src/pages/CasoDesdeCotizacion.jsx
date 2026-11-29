import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import Campo from '../components/Campo.jsx'
import { useSesion } from '../auth/SesionContext.jsx'
import { avisoDeCreacion } from '../constants/casos.js'
import { pesos } from '../utils/formato.js'

// Crear un caso desde una cotización. El caso toma el cliente, el diagnóstico y la sede
// de la cotización, que no se modifica. La aceptación es verbal: no se registra en el sistema, El
// serial es opcional aquí y se puede completar después. Solo el Administrador y el Técnico Líder.
export default function CasoDesdeCotizacion() {
  const { id } = useParams()
  const { llamar } = useSesion()
  const navegar = useNavigate()

  const [cotizacion, setCotizacion] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-existe' | 'error'
  const [version, setVersion] = useState(0)
  const [sedes, setSedes] = useState([])
  const [datos, setDatos] = useState({ serial: '', sedeId: '' })
  const [errores, setErrores] = useState({})
  const [erroresServidor, setErroresServidor] = useState([])
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    llamar(`/api/portal/cotizaciones/${id}`)
      .then(async (c) => {
        if (!activo) return
        // Una cotización anterior a las sedes no tiene sede: hay que elegir una sede activa
        if (c.sede === null) {
          const { sedes: lista } = await llamar('/api/portal/sedes')
          if (!activo) return
          setSedes(lista)
          const principal = lista.find((s) => s.esPrincipal)
          setDatos((previo) => ({ ...previo, sedeId: principal ? String(principal.id) : '' }))
        }
        setCotizacion(c)
        setCarga('listo')
      })
      .catch((error) => { if (activo) setCarga(error.estado === 404 || error.estado === 400 ? 'no-existe' : 'error') })
    return () => { activo = false }
  }, [llamar, id, version])

  const cambiar = (e) => setDatos((previo) => ({ ...previo, [e.target.name]: e.target.value }))

  async function crear() {
    setErroresServidor([])
    const encontrados = {}
    const serial = datos.serial.trim().replace(/\s+/g, ' ')
    if (serial && (serial.length < 3 || serial.length > 60)) encontrados.serial = 'Debe tener de 3 a 60 caracteres'
    if (cotizacion.sede === null && !datos.sedeId) encontrados.sedeId = 'Este campo es obligatorio'
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // desactiva el botón: evita crear dos casos con un doble clic
    try {
      const creado = await llamar('/api/portal/casos/desde-cotizacion', {
        metodo: 'POST',
        cuerpo: {
          cotizacionId: Number(id),
          serial,
          // La sede solo viaja si la cotización no tiene: si la tiene, el servidor usa la de la cotización
          ...(cotizacion.sede === null ? { sedeId: Number(datos.sedeId) } : {}),
        },
      })
      navegar(`/casos/${creado.id}`, { state: { aviso: avisoDeCreacion(creado) } })
    } catch (error) {
      // 409: ya existe un caso activo para esta cotización (el mensaje dice cuál) o la sede no está disponible
      setErroresServidor(error.errores?.length > 0 ? error.errores : [error.message])
    } finally {
      setEnviando(false)
    }
  }

  if (carga === 'cargando') return <section><p>Cargando cotización…</p></section>
  if (carga === 'no-existe') {
    return (
      <section>
        <h1>Cotización no encontrada</h1>
        <p>La cotización no existe o no pertenece a su empresa.</p>
        <Link to="/cotizaciones">Volver al listado</Link>
      </section>
    )
  }
  if (carga === 'error') {
    return (
      <section>
        <div className="alerta" role="alert">
          No se pudo cargar la cotización. <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
        <Link to="/cotizaciones">Volver al listado</Link>
      </section>
    )
  }

  const c = cotizacion
  const opcionesSede = sedes.map((s) => ({
    valor: String(s.id),
    etiqueta: `${s.nombre} · ${s.ciudad}${s.esPrincipal ? ' (principal)' : ''}`,
  }))

  return (
    <section>
      <h1>Crear caso desde la cotización {c.codigo}</h1>
      <p>El caso se crea en estado Nuevo, con propietario «Sistema», y la cotización no se modifica.</p>

      <h2>Datos que pasan al caso</h2>
      <dl className="info-cuenta">
        <dt>Cliente</dt>
        <dd>{c.cliente.nombre} · {c.cliente.numeroDocumento}</dd>
        <dt>Total estimado</dt>
        <dd>{pesos(c.total)}</dd>
        {c.sede ? (
          <>
            <dt>Sede</dt>
            <dd>{c.sede.nombre} · {c.sede.ciudad}</dd>
          </>
        ) : (
          <>
            <dt>Ciudad del servicio (cotización anterior a las sedes)</dt>
            <dd>{c.ciudadServicio}</dd>
          </>
        )}
        <dt>Diagnóstico</dt>
        <dd className="texto-libre">{c.diagnostico}</dd>
      </dl>

      {/* Solo las cotizaciones anteriores a las sedes necesitan elegir una */}
      {c.sede === null && (
        <Campo etiqueta="Sede del caso" nombre="sedeId" valor={datos.sedeId} onCambio={cambiar}
          opciones={opcionesSede} error={errores.sedeId} />
      )}

      <Campo etiqueta="Serial del equipo (S/N)" nombre="serial" valor={datos.serial} onCambio={cambiar}
        requerido={false} maxLength={60} autoComplete="off"
        ayuda="Es obligatorio para el caso. Puede registrarlo ahora o después, en los detalles del caso."
        error={errores.serial} />

      {erroresServidor.length > 0 && (
        <div className="alerta" role="alert">
          <ul>{erroresServidor.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}

      <div className="acciones">
        <Link to={`/cotizaciones/${id}`}>Cancelar</Link>
        <button type="button" onClick={crear} disabled={enviando}>{enviando ? 'Creando…' : 'Crear caso'}</button>
      </div>
    </section>
  )
}