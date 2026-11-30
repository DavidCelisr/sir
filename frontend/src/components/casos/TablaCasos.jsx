import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN } from '../../constants/casos.js'
import { fechaHora } from '../../utils/formato.js'

// Tabla de la bandeja: casilla de selección, numeración consecutiva, y número de caso destacado
// como enlace a su detalle. 'desplazamiento' es la cantidad de filas de las páginas anteriores.
// 'onAbrir(caso)' es opcional: se llama al seleccionar un caso y, si devuelve false, no se navega (lo usan las
// pestañas, con su límite de 10).
export default function TablaCasos({ casos, desplazamiento, seleccion, onAlternar, onAlternarTodos, onAbrir }) {
  const casillaTodos = useRef(null)
  const todos = casos.length > 0 && seleccion.length === casos.length

  // La casilla del encabezado queda «a medias» cuando hay algunas filas seleccionadas
  useEffect(() => {
    if (casillaTodos.current) casillaTodos.current.indeterminate = seleccion.length > 0 && seleccion.length < casos.length
  }, [seleccion, casos])

  return (
    <div className="tabla-contenedor">
      <table className="tabla tabla-casos">
        <thead>
          <tr>
            <th className="col-casilla">
              <input type="checkbox" ref={casillaTodos} checked={todos} onChange={onAlternarTodos}
                aria-label="Seleccionar todos los casos de esta página" />
            </th>
            <th className="num">#</th>
            <th>Caso</th>
            <th>Estado</th>
            <th>Origen</th>
            <th>Sede</th>
            <th>Contacto</th>
            <th>Diagnóstico</th>
            <th>Fecha y hora de apertura</th>
            <th>Propietario</th>
          </tr>
        </thead>
        <tbody>
          {casos.map((c, i) => (
            <tr key={c.id} className={seleccion.includes(c.id) ? 'fila-seleccionada' : undefined}>
              <td className="col-casilla">
                <input type="checkbox" checked={seleccion.includes(c.id)} onChange={() => onAlternar(c.id)}
                  aria-label={`Seleccionar el caso ${c.codigo}`} />
              </td>
              <td className="num">{desplazamiento + i + 1}</td>
              {/* El número de caso es el dato principal: destacado y enlazado a su detalle */}
              <td>
                <Link to={`/casos/${c.id}`} onClick={(e) => { if (onAbrir && !onAbrir(c)) e.preventDefault() }}>
                  <strong>{c.codigo}</strong>
                </Link>
              </td>
              <td>{ETIQUETA_ESTADO[c.estado] ?? c.estado}</td>
              <td>{ETIQUETA_ORIGEN[c.origen] ?? c.origen}</td>
              <td>{c.sede}</td>
              <td>{c.contacto}</td>
              <td>{c.diagnostico ?? '—'}</td>
              {/* Fecha y hora en que el caso se registró por primera vez (no cuándo alguien lo consultó) */}
              <td>{fechaHora(c.fecha)}</td>
              <td>{c.propietario}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}