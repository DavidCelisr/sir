import { Outlet } from 'react-router'
import { SesionSuperadminProvider } from '../../auth/SesionSuperadminContext.jsx'

// Todo lo que cuelga de /superadmin comparte esta sesión, separada de la del portal.
export default function RaizSuperadmin() {
  return (
    <SesionSuperadminProvider>
      <Outlet />
    </SesionSuperadminProvider>
  )
}