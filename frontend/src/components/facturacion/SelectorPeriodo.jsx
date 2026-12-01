import { useState } from 'react'
import { errorDePeriodo, periodoEsteMes, periodoHoy, periodoMesAnterior } from '../../utils/facturacion.js'

// El formulario se monta de nuevo cada vez que cambia el período aplicado (ver la «key» de abajo): así los campos
// siempre muestran el período vigente, también cuando el cambio vino de un atajo.
function Formulario({ desde, hasta, onCambiar }) {
  const [borrador, setBorrador] = useState({ desde, hasta })
  const [error, setError] = useState(() => errorDePeriodo(desde, hasta)) // un enlace con fechas malas muestra el error

  function aplicar(e) {
    e.preventDefault()
    const mensaje = errorDePeriodo(borrador.desde, borrador.hasta)
    setError(mensaje)
    if (!mensaje) onCambiar(borrador)
  }

  return (
    <form onSubmit={aplicar} noValidate>
      <div>
        <label htmlFor="periodo-desde">Desde</label>
        <input id="periodo-desde" type="date" value={borrador.desde} aria-invalid={Boolean(error)}
          aria-describedby={error ? 'error-periodo' : undefined}
          onChange={(e) => setBorrador({ ...borrador, desde: e.target.value })} />
      </div>
      <div>
        <label htmlFor="periodo-hasta">Hasta</label>
        <input id="periodo-hasta" type="date" value={borrador.hasta} aria-invalid={Boolean(error)}
          aria-describedby={error ? 'error-periodo' : undefined}
          onChange={(e) => setBorrador({ ...borrador, hasta: e.target.value })} />
      </div>
      <button type="submit">Aplicar período</button>

      <div className="atajos-periodo" role="group" aria-label="Períodos rápidos">
        <button type="button" onClick={() => onCambiar(periodoHoy())}>Hoy</button>
        <button type="button" onClick={() => onCambiar(periodoEsteMes())}>Este mes</button>
        <button type="button" onClick={() => onCambiar(periodoMesAnterior())}>Mes anterior</button>
      </div>

      {error && <p id="error-periodo" className="error" role="alert">{error}</p>}
    </form>
  )
}

// Período «Desde / Hasta», inclusive, en hora de Colombia, con los atajos «Hoy», «Este mes» y «Mes anterior».
export default function SelectorPeriodo({ desde, hasta, onCambiar }) {
  return (
    <div className="selector-periodo">
      <Formulario key={`${desde}|${hasta}`} desde={desde} hasta={hasta} onCambiar={onCambiar} />
    </div>
  )
}