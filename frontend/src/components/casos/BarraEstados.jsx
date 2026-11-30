import { useEffect, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import { ESTADOS_BARRA, ESTADOS_TERMINALES, ETIQUETA_ESTADO } from '../../constants/casos.js'

// Barra de estados del caso. El cambio es MANUAL: se elige un estado y se confirma con
// «Marcar status completado». El orden es solo una guía: se puede avanzar, omitir un estado o volver a uno anterior,
// y el sistema nunca cambia de estado por su cuenta. No notifica al cliente (RN-32) ni deja entrada en el Feed.
//  - estado: el estado actual del caso. puedeCambiar: viene de GET /casos/:id/gestion.
//  - onCambiado(): se llama cuando el cambio se hizo, para que el detalle se vuelva a pedir.
export default function BarraEstados({ casoId, estado, puedeCambiar, onCambiado }) {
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
        {/* El cierre se habilita con la facturación (rama 6): la razón está en texto visible */}
        <li>
          <button type="button" disabled aria-describedby="nota-cierre">Cerrado / Atendido</button>
        </li>
      </ol>
      <small id="nota-cierre">Se habilita junto con la facturación.</small>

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