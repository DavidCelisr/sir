import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'

// Pantalla inicial del superadministrador.
// PROVISIONAL: los indicadores (empresas activas, inactivas, invitaciones pendientes) llegan
// en la rama del panel general; hasta entonces solo da la bienvenida.
export default function PanelSuperadmin() {
  const { superadmin } = useSesionSuperadmin()
  return (
    <section>
      <h1>Panel general</h1>
      <p>Bienvenido, {superadmin.nombreUsuario}. Use el menú ☰ para navegar.</p>
    </section>
  )
}