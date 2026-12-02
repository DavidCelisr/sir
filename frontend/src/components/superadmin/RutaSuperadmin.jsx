import { Navigate } from 'react-router'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import EstadoSesion from '../EstadoSesion.jsx'

// Envuelve las pantallas del superadministrador: sin sesión, lleva a /superadmin.
// UX: la autoridad es el backend (autenticar + soloSuperadmin en cada petición).
export default function RutaSuperadmin({ children }) {
  const { estado, reintentar } = useSesionSuperadmin()

  if (estado === 'verificando' || estado === 'sin-conexion') {
    return <EstadoSesion estado={estado} reintentar={reintentar} />
  }
  if (estado === 'anonimo') return <Navigate to="/superadmin" replace />
  return children
}