import { Outlet } from 'react-router'
import MenuLateralSuperadmin from './MenuLateralSuperadmin.jsx'
import MenuPerfilSuperadmin from './MenuPerfilSuperadmin.jsx'

// Estructura común de las pantallas del superadministrador. Reutiliza las clases del portal
// (cabecera, panel lateral, círculo de perfil) pero no sus componentes ni sus opciones.
export default function LayoutSuperadmin() {
  return (
    <>
      <header className="cabecera">
      <MenuLateralSuperadmin />

      <strong>SIR</strong>
      <span>Administración</span>

      <MenuPerfilSuperadmin />
      </header>

      <main>
        <Outlet />
      </main>
    </>
  )
}