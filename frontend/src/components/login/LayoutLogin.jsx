import { ShieldCheck, Wrench, BarChart3 } from 'lucide-react'
import logoSir from '../../assets/logo-sir.png'
import '../../estilos/login.css'

// Textos del panel azul.
const MARCAS = {
  portal: {
    encabezado: 'Gestión inteligente para tu taller técnico',
    descripcion: 'Administra clientes, equipos, diagnósticos y facturación desde una sola plataforma diseñada para talleres de reparación de tecnología.',
    destacados: [
      { Icono: ShieldCheck, texto: 'Control total del ciclo de reparación' },
      { Icono: Wrench, texto: 'Técnicos, repuestos y equipos en un solo lugar' },
      { Icono: BarChart3, texto: 'Facturación e indicadores en tiempo real' },
    ],
  },
}

// Pantalla dividida del acceso: panel de marca a la izquierda y el formulario a la derecha.
export default function LayoutLogin({ titulo, subtitulo, pie, children }) {
  const textos = MARCAS.portal

  return (
    <div className="login-pagina">
      <aside className="login-marca">
        <div className="login-brillo login-brillo-1" aria-hidden="true" />
        <div className="login-brillo login-brillo-2" aria-hidden="true" />

        <div className="login-marca-logo">
          <div className="login-marca-icono"><img src={logoSir} alt="" /></div>
          <div>
            <p className="login-marca-nombre">SIR</p>
            <p className="login-marca-sistema">Sistema Integrado de Reparaciones</p>
          </div>
        </div>

        <div className="login-marca-centro">
          <h1 className="login-marca-titulo">{textos.encabezado}</h1>
          <p className="login-marca-descripcion">{textos.descripcion}</p>
          <ul className="login-marca-lista">
            {textos.destacados.map(({ Icono, texto }) => (
              <li key={texto}>
                <span className="login-marca-lista-icono"><Icono aria-hidden="true" /></span>
                <span>{texto}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="login-marca-pie">
          <ShieldCheck aria-hidden="true" />
          Conexión segura · Datos protegidos
        </div>
      </aside>

      <main className="login-formulario">
        <div className="login-columna">
          {/* Logo pequeño: solo se ve cuando el panel de marca está oculto */}
          <div className="login-logo-movil">
            <div className="login-logo-movil-icono"><img src={logoSir} alt="" /></div>
            <div className="login-logo-movil-texto">
              <p className="login-logo-movil-nombre">SIR</p>
              <p className="login-logo-movil-sistema">Sistema Integrado de Reparaciones</p>
            </div>
          </div>

          <div className="login-encabezado">
            <h2 className="login-titulo">{titulo}</h2>
            {subtitulo && <p className="login-subtitulo">{subtitulo}</p>}
          </div>

          {children}

          {pie && <p className="login-pie">{pie}</p>}
        </div>
      </main>
    </div>
  )
}