import { NavLink } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'

// Pestañas del módulo Inventario: «Inventario» y «Solicitudes». Son enlaces a rutas reales
// (/inventario y /inventario/solicitudes), así se pueden abrir directo, en otra pestaña del navegador o desde la
// campana. «Solicitudes» solo la ven el Administrador y el Técnico Líder: es comodidad de interfaz, los permisos
// reales los aplica el backend.
export default function PestanasInventario() {
  const { usuario } = useSesion()
  const veSolicitudes = usuario.rol === 'ADMINISTRADOR' || usuario.rol === 'TECNICO_LIDER'

  return (
    <nav className="pestanas-modulo" aria-label="Secciones de Inventario">
      <ul>
        {/* «end»: /inventario/solicitudes no debe marcar también «Inventario» como activa */}
        <li><NavLink to="/inventario" end>Inventario</NavLink></li>
        {veSolicitudes && <li><NavLink to="/inventario/solicitudes">Solicitudes</NavLink></li>}
      </ul>
    </nav>
  )
}