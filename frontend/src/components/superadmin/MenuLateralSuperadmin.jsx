import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { OPCIONES_SUPERADMIN } from '../../superadmin/menu.js'

// Botón y panel lateral deslizable, con el mismo aspecto y comportamiento que el del portal.
export default function MenuLateralSuperadmin() {
  const { pathname } = useLocation()
  const dialogo = useRef(null)
  const [abierto, setAbierto] = useState(false)

  // Si la dirección cambia con el panel abierto (por ejemplo, con el botón "atrás"), se cierra
  useEffect(() => {
    if (dialogo.current?.open) dialogo.current.close()
  }, [pathname])

  const abrir = () => {
    dialogo.current.showModal()
    setAbierto(true)
  }
  // close() dispara el evento "close", que actualiza el estado (también cuando se cierra con Esc)
  const cerrar = () => dialogo.current?.close()

  return (
    <>
      <button
        id="boton-menu"
        type="button"
        className="boton-menu"
        aria-label="Abrir menú de administración"
        aria-expanded={abierto}
        aria-controls="panel-modulos"
        onClick={abrir}
      >
        ☰
      </button>

      <dialog
        id="panel-modulos"
        ref={dialogo}
        className="panel-lateral"
        aria-labelledby="titulo-panel-modulos"
        onClose={() => setAbierto(false)}
        // Un clic fuera del panel llega al <dialog> mismo: se cierra
        onClick={(e) => { if (e.target === e.currentTarget) cerrar() }}
      >
        <div className="panel-contenido">
          <div className="panel-cabecera">
            <h2 id="titulo-panel-modulos">Administración</h2>
            <button type="button" aria-label="Cerrar menú de administración" onClick={cerrar}>✕</button>
          </div>

          <nav aria-label="Administración" className="nav-modulos">
            <ul>
              {OPCIONES_SUPERADMIN.map((opcion) => (
                <li key={opcion.ruta}>
                  <NavLink to={opcion.ruta} onClick={cerrar}>{opcion.texto}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  )
}