import { Hammer, ShieldCheck, Wrench, BarChart3, Building2, FileText, Send } from 'lucide-react'
import '../../estilos/login.css'

// Textos del panel azul. 
const MARCAS = {
  portal: {
    encabezado: 'Gestión inteligente para tu taller técnico',
    descripcion: 'Administra clientes, equipos, diagnósticos y facturación desde una sola plataforma diseñada para talleres de reparación de tecnología.',
    destacados: [
      { Icono: ShieldCheck, texto: 'Control total del ciclo de reparación' },
      { Icono: Wrench, texto: 'Técnicos, repuestos y equipos en un solo lugar' },
      { Icono: BarChart3, texto: 'Facturación y estadísticas básicas' },
    ],
  },
  superadmin: {
    encabezado: 'Administración de la plataforma SIR',
    descripcion: 'Consulta las empresas registradas y gestiona sus contratos e invitaciones desde un solo lugar.',
    destacados: [
      { Icono: Building2, texto: 'Empresas registradas y su estado' },
      { Icono: FileText, texto: 'Contratos y fechas de vigencia' },
      { Icono: Send, texto: 'Invitaciones para registrar empresas' },
    ],
  },
}

// Pantalla dividida del acceso
export default function LayoutLogin({ marca = 'portal', titulo, subtitulo, pie, children }) {
  const textos = MARCAS[marca]

  return (
    <div className="login-pagina">
      <aside className="login-marca">
        <div className="login-brillo login-brillo-1" aria-hidden="true" />
        <div className="login-brillo login-brillo-2" aria-hidden="true" />

        <div className="login-marca-logo">
          <div className="login-marca-icono"><Hammer aria-hidden="true" /></div>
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
          {/* Logo pequeño */}
          <div className="login-logo-movil">
            <div className="login-logo-movil-icono"><Hammer aria-hidden="true" /></div>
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