import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import DialogoConfirmar from './DialogoConfirmar.jsx'
import { fechaHora } from '../utils/formato.js'

// Cada cuánto se consulta. Para probar más rápido, cámbialo temporalmente (por ejemplo, a 5000).
const INTERVALO_MS = 30000

// Campana de notificaciones internas: solo el Administrador y el Técnico Líder (LayoutPortal solo la
// monta para ellos; el backend responde 403 a los demás). Muestra las nuevas solicitudes de piezas. Consulta cada 30 s,
// de inmediato al entrar al portal y al volver a mostrarse la pestaña, y se PAUSA con la pestaña oculta. Nunca hay dos
// consultas a la vez. Pulsar una notificación la marca como leída y lleva a Inventario → Solicitudes.
export default function Campana() {
  const { llamar } = useSesion()
  const [datos, setDatos] = useState({ sinLeer: 0, notificaciones: [] })
  const [cargado, setCargado] = useState(false)
  const [falloConsulta, setFalloConsulta] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [anuncio, setAnuncio] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [errorAccion, setErrorAccion] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [errorEliminar, setErrorEliminar] = useState('')

  const envoltorio = useRef(null)
  const boton = useRef(null)
  const panel = useRef(null)
  const temporizador = useRef(null)
  const montado = useRef(false)
  const enVuelo = useRef(false) // hay una consulta en curso
  const repetir = useRef(false) // se pidió otra mientras había una en curso
  const anterior = useRef(null) // sin leer de la consulta anterior (null = todavía no hubo ninguna)

  // UNA consulta a la vez. Si se pide otra mientras hay una en curso, se hace UNA sola al terminar. La siguiente
  // consulta periódica se programa cuando esta termina (no antes) y solo si la pestaña está visible.
  const consultar = useCallback(async () => {
    clearTimeout(temporizador.current)
    if (enVuelo.current) {
      repetir.current = true
      return
    }
    enVuelo.current = true
    try {
      const respuesta = await llamar('/api/portal/notificaciones')
      if (montado.current) {
        // Solo se anuncia lo que llega DESPUÉS de la primera carga
        if (anterior.current !== null && respuesta.sinLeer > anterior.current) {
          setAnuncio(`Nueva notificación. ${respuesta.sinLeer} sin leer.`)
        } else if (anterior.current !== null && respuesta.sinLeer < anterior.current) {
          setAnuncio('')
        }
        anterior.current = respuesta.sinLeer
        setDatos(respuesta)
        setCargado(true)
        setFalloConsulta(false)
      }
    } catch {
      // Se conservan las últimas notificaciones recibidas; el panel avisa. Si la sesión venció, llamar() la cierra.
      if (montado.current) setFalloConsulta(true)
    }
    enVuelo.current = false
    if (!montado.current) return
    if (repetir.current) {
      repetir.current = false
      consultar()
      return
    }
    if (!document.hidden) temporizador.current = setTimeout(consultar, INTERVALO_MS)
  }, [llamar])

  // Al entrar al portal: consulta inmediata. Al ocultarse la pestaña: pausa. Al volver a mostrarse: consulta inmediata.
  useEffect(() => {
    montado.current = true
    consultar()
    const alCambiarVisibilidad = () => {
      if (document.hidden) clearTimeout(temporizador.current)
      else consultar()
    }
    document.addEventListener('visibilitychange', alCambiarVisibilidad)
    return () => {
      montado.current = false
      clearTimeout(temporizador.current)
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
    }
  }, [consultar])

  // Al abrir el panel el foco pasa a él. Un clic fuera lo cierra (no mientras se confirma una eliminación).
  useEffect(() => {
    if (!abierto) return undefined
    panel.current?.focus()
    const alHacerClic = (e) => {
      if (!confirmando && envoltorio.current && !envoltorio.current.contains(e.target)) setAbierto(false)
    }
    document.addEventListener('mousedown', alHacerClic)
    return () => document.removeEventListener('mousedown', alHacerClic)
  }, [abierto, confirmando])

  function alPulsarTecla(e) {
    // Esc cierra el panel y devuelve el foco a la campana. El cuadro de confirmación maneja su propio Esc.
    if (e.key === 'Escape' && abierto && !confirmando) {
      setAbierto(false)
      boton.current?.focus()
    }
  }

  function alternar() {
    setErrorAccion('')
    setAbierto((previo) => !previo)
    if (!abierto) consultar() // al abrirla se actualiza la lista
  }

  // Pulsar una notificación: se marca como leída y el enlace lleva a Inventario → Solicitudes. La notificación no
  // depende de que la solicitud exista. Si marcarla falla, igual se navega.
  async function alPulsarNotificacion(n) {
    setAbierto(false)
    if (n.leida) return
    try {
      await llamar(`/api/portal/notificaciones/${n.id}/leida`, { metodo: 'POST' })
    } catch {
      // 404: el límite de 20 ya la eliminó. No importa: la consulta siguiente refleja la realidad.
    }
    consultar()
  }

  async function marcarTodas() {
    setOcupado(true) // desactiva los botones: evita enviar dos veces con un doble clic
    setErrorAccion('')
    try {
      await llamar('/api/portal/notificaciones/marcar-leidas', { metodo: 'POST' })
      await consultar()
    } catch (error) {
      setErrorAccion(error.message)
    } finally {
      setOcupado(false)
    }
  }

  async function eliminarTodas() {
    setOcupado(true)
    setErrorEliminar('')
    try {
      await llamar('/api/portal/notificaciones', { metodo: 'DELETE' })
      setConfirmando(false)
      await consultar()
    } catch (error) {
      setErrorEliminar(error.message)
    } finally {
      setOcupado(false)
    }
  }

  const { sinLeer, notificaciones } = datos

  return (
    <div className="campana" ref={envoltorio} onKeyDown={alPulsarTecla}>
      {/* Aviso para lectores de pantalla: cortés, solo cuando llega algo nuevo */}
      <span className="solo-lectores" role="status" aria-live="polite">{anuncio}</span>

      <button type="button" ref={boton} className="boton-campana" aria-expanded={abierto}
        aria-controls="panel-notificaciones" onClick={alternar}>
        <span aria-hidden="true">🔔</span> Notificaciones
        {sinLeer > 0 && (
          <span className="campana-numero">{sinLeer}<span className="solo-lectores"> sin leer</span></span>
        )}
      </button>

      {abierto && (
        <div id="panel-notificaciones" ref={panel} tabIndex={-1} className="panel-campana"
          role="region" aria-labelledby="titulo-notificaciones">
          <div className="panel-campana-cabecera">
            <h2 id="titulo-notificaciones">Notificaciones</h2>
            <div className="acciones">
              <button type="button" onClick={marcarTodas} disabled={ocupado || sinLeer === 0}>Marcar todas como leídas</button>
              <button type="button" onClick={() => { setErrorEliminar(''); setConfirmando(true) }}
                disabled={ocupado || notificaciones.length === 0}>Eliminar notificaciones</button>
            </div>
          </div>

          {errorAccion && <div className="alerta" role="alert">{errorAccion}</div>}
          {falloConsulta && (
            <small className="error" role="status">
              No se pudo actualizar; se muestran las últimas notificaciones recibidas.
            </small>
          )}

          {!cargado && !falloConsulta && <p>Cargando notificaciones…</p>}
          {!cargado && falloConsulta && <p>No se pudieron cargar las notificaciones.</p>}
          {cargado && notificaciones.length === 0 && <p>No tiene notificaciones.</p>}

          {notificaciones.length > 0 && (
            <ul className="lista-notificaciones">
              {notificaciones.map((n) => (
                <li key={n.id} className={n.leida ? undefined : 'sin-leer'}>
                  {/* Un enlace real: lleva a la lista de solicitudes, que existe aunque la solicitud original no */}
                  <Link to="/inventario/solicitudes" onClick={() => alPulsarNotificacion(n)}>
                    <span>{n.texto}</span>
                    <small>
                      {fechaHora(n.fecha)}
                      {/* Texto y no solo color: se entiende sin depender de verlo */}
                      {!n.leida && <strong className="etiqueta-sin-leer"> · Sin leer</strong>}
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <small className="detalle-linea">Se conservan las últimas 20 notificaciones.</small>
        </div>
      )}

      <DialogoConfirmar
        abierto={confirmando}
        titulo="Eliminar notificaciones"
        error={errorEliminar}
        enviando={ocupado}
        textoConfirmar="Eliminar"
        onConfirmar={eliminarTodas}
        onCancelar={() => { if (!ocupado) setConfirmando(false) }}
      >
        <p>¿Eliminar todas sus notificaciones ({notificaciones.length})?</p>
        <p>
          La eliminación es definitiva y solo afecta a las suyas: las de los demás usuarios no cambian. No elimina las
          solicitudes de piezas.
        </p>
      </DialogoConfirmar>
    </div>
  )
}