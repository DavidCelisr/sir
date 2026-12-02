import { useEffect, useRef, useState } from 'react'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import { fechaHora } from '../../utils/formato.js'

// Perfil básico: usuario, rol y fecha de creación de la cuenta (solo lectura) y Cerrar sesión.
// No hay cambio de contraseña: se hace por script.
export default function MenuPerfilSuperadmin() {
  const { superadmin, cerrarSesion } = useSesionSuperadmin()
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef(null)
  const boton = useRef(null)

  // Con el panel abierto: se cierra al hacer clic fuera o al pulsar Escape
  useEffect(() => {
    if (!abierto) return
    const alHacerClic = (e) => {
      if (!contenedor.current?.contains(e.target)) setAbierto(false)
    }
    const alPulsarTecla = (e) => {
      if (e.key === 'Escape') {
        setAbierto(false)
        boton.current?.focus() // devuelve el foco al círculo
      }
    }
    document.addEventListener('mousedown', alHacerClic)
    document.addEventListener('keydown', alPulsarTecla)
    return () => {
      document.removeEventListener('mousedown', alHacerClic)
      document.removeEventListener('keydown', alPulsarTecla)
    }
  }, [abierto])

  return (
    <div className="menu-perfil" ref={contenedor}>
      <button
        id="boton-perfil"
        ref={boton}
        type="button"
        className="avatar"
        aria-label={`Menú de la cuenta de ${superadmin.nombreUsuario}`}
        aria-expanded={abierto}
        aria-controls="panel-perfil"
        onClick={() => setAbierto((previo) => !previo)}
      >
        {superadmin.nombreUsuario.slice(0, 2).toUpperCase()}
      </button>

      {abierto && (
        <div id="panel-perfil" className="desplegable">
          <dl className="info-cuenta">
            <dt>Usuario</dt>
            <dd>{superadmin.nombreUsuario}</dd>
            <dt>Rol</dt>
            <dd>Superadministrador</dd>
            <dt>Cuenta creada</dt>
            <dd>{fechaHora(superadmin.creadoEn)}</dd>
          </dl>

          <div className="grupo-opciones">
            {/* Función flecha: cerrarSesion() sin argumentos (con el evento lo tomaría como "motivo") */}
            <button type="button" onClick={() => cerrarSesion()}>Cerrar sesión</button>
          </div>
        </div>
      )}
    </div>
  )
}