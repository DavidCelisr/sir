import { useEffect, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import { ESTADOS_BARRA, ESTADOS_TERMINALES, ETIQUETA_ESTADO } from '../../constants/casos.js'

// Barra de estados del caso. El cambio es MANUAL: se elige un estado y se confirma con
// «Marcar status completado». El orden es solo una guía: se puede avanzar, omitir un estado o volver a uno anterior,
// y el sistema nunca cambia de estado por su cuenta. Un cambio de estado no notifica al cliente.
// «Cerrado / Atendido» se elige igual, pero al confirmar NO cambia el estado de inmediato: abre el resumen del cierre
// (onPedirCierre), donde se confirma. Se habilita con puedeCerrar, que calcula el servidor.
//  - estado: el estado actual del caso. puedeCambiar y puedeCerrar: vienen de GET /casos/:id/gestion.
//  - onCambiado(): se llama cuando el cambio se hizo, para que el detalle se vuelva a pedir.
export default function BarraEstados({ casoId, estado, puedeCambiar, puedeCerrar, onCambiado, onPedirCierre }) {
  const { llamar } = useSesion()
  const [elegido, setElegido] = useState(estado)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  // Si el estado real cambia (por ejemplo, tras recargar el caso), la selección vuelve a él
  useEffect(() => { setElegido(estado) }, [estado])

  // Un caso Cerrado o Cancelado no cambia de estado: ni se reabre ni se anula un cierre
  if (ESTADOS_TERMINALES.includes(estado)) {
    return (
      <p className="barra-estados-terminal" role="status">
        Estado: <strong>{ETIQUETA_ESTADO[estado]}</strong>. Un caso cerrado o cancelado no cambia de estado.
      </p>
    )
  }

  async function marcar() {
    // «Cerrado / Atendido» pasa por el resumen: ahí se ve lo que se cobra y se confirma
    if (elegido === 'CERRADO') {
      setError('')
      onPedirCierre()
      return
    }
    setEnviando(true) // desactiva el botón: evita enviar dos veces con un doble clic
    setError('')
    try {
      await llamar(`/api/portal/casos/${casoId}/estado`, { metodo: 'PATCH', cuerpo: { estado: elegido } })
      onCambiado()
    } catch (e) {
      setError(e.errores?.length > 0 ? e.errores.join('. ') : e.message)
    } finally {
      setEnviando(false)
    }
  }

  const cierreHabilitado = puedeCambiar && puedeCerrar

  return (
    <div className="barra-estados">
      <ol aria-label="Estados del caso">
        {ESTADOS_BARRA.map((e) => (
          <li key={e.valor}>
            <button type="button" aria-pressed={elegido === e.valor} aria-current={estado === e.valor ? 'step' : undefined}
              className={estado === e.valor ? 'estado-actual' : undefined}
              disabled={!puedeCambiar || enviando} onClick={() => setElegido(e.valor)}>
              {e.etiqueta}{estado === e.valor ? ' (actual)' : ''}
            </button>
          </li>
        ))}
        <li>
          <button type="button" aria-pressed={elegido === 'CERRADO'} aria-describedby="nota-cierre"
            disabled={!cierreHabilitado || enviando} onClick={() => setElegido('CERRADO')}>
            Cerrado / Atendido
          </button>
        </li>
      </ol>
      <small id="nota-cierre">
        {cierreHabilitado
          ? 'Al marcarlo se muestra un resumen de lo que se cobra antes de cerrar el caso.'
          : 'Solo el propietario del caso puede cerrarlo; un Técnico, además, cuando el caso está certificado.'}
      </small>

      {puedeCambiar && (
        <div className="acciones">
          <button type="button" onClick={marcar} disabled={enviando || elegido === estado}>
            {enviando ? 'Guardando…' : 'Marcar status completado'}
          </button>
          <small>El orden es una guía: puede avanzar, omitir un estado o volver a uno anterior.</small>
        </div>
      )}
      {error && <div className="alerta" role="alert">{error}</div>}
    </div>
  )
}