import '../../estilos/login.css' // base compartida
import '../../estilos/superadmin-login.css' // solo el aspecto diferente de esta pantalla

// Acceso del superadmin: fondo oscuro y solo el formulario centrado.
export default function LayoutSuperadmin({ children }) {
  return (
    <div className="login-pagina sa-pagina">
      <main className="sa-centro">
        <p className="sa-etiqueta">Portal administrativo</p>
        <h1 className="sa-titulo">Inicio de sesión</h1>
        <div className="sa-tarjeta">{children}</div>
      </main>
    </div>
  )
}