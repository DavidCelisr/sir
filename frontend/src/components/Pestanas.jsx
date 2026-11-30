import { useRef, useState } from 'react'

// Pestañas dentro de una pantalla. Patrón accesible de pestañas: flechas izquierda/derecha, Inicio y Fin
// mueven el foco y la selección; solo la pestaña activa está en el orden de tabulación. Los paneles inactivos se
// OCULTAN pero siguen montados, para no perder lo que se esté escribiendo al cambiar de pestaña.
// (Las pestañas de la cabecera son otra cosa: enlaces a rutas.)
//  - pestanas: [{ clave, titulo, contenido }]. idBase: prefijo único de los ids. inicial: clave de la pestaña inicial.
export default function Pestanas({ etiqueta, idBase, pestanas, inicial, className }) {
  const [activa, setActiva] = useState(inicial ?? pestanas[0].clave)
  const botones = useRef({})

  function alPulsar(e, indice) {
    let siguiente = null
    if (e.key === 'ArrowRight') siguiente = (indice + 1) % pestanas.length
    else if (e.key === 'ArrowLeft') siguiente = (indice - 1 + pestanas.length) % pestanas.length
    else if (e.key === 'Home') siguiente = 0
    else if (e.key === 'End') siguiente = pestanas.length - 1
    if (siguiente === null) return
    e.preventDefault()
    const clave = pestanas[siguiente].clave
    setActiva(clave)
    botones.current[clave]?.focus()
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label={etiqueta} className="tabs">
        {pestanas.map((p, i) => (
          <button key={p.clave} type="button" role="tab" className="tab"
            id={`${idBase}-tab-${p.clave}`} aria-controls={`${idBase}-panel-${p.clave}`}
            aria-selected={activa === p.clave} tabIndex={activa === p.clave ? 0 : -1}
            ref={(el) => { botones.current[p.clave] = el }}
            onClick={() => setActiva(p.clave)} onKeyDown={(e) => alPulsar(e, i)}>
            {p.titulo}
          </button>
        ))}
      </div>
      {pestanas.map((p) => (
        <div key={p.clave} role="tabpanel" className="panel-tab"
          id={`${idBase}-panel-${p.clave}`} aria-labelledby={`${idBase}-tab-${p.clave}`} hidden={activa !== p.clave}>
          {p.contenido}
        </div>
      ))}
    </div>
  )
}