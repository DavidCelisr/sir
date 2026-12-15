import { useState } from 'react'
import { Navigate } from 'react-router'
import { User, Lock, Loader2, ArrowRight } from 'lucide-react'
import CampoLogin from '../../components/login/CampoLogin.jsx'
import LayoutLogin from '../../components/login/LayoutLogin.jsx'
import EstadoSesion from '../../components/EstadoSesion.jsx'
import { llamarApi } from '../../api/cliente.js'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'

// Acceso administrativo de SIR. No tiene registro, ni recuperación de contraseña, ni enlaces
// desde el portal: la cuenta se crea y se cambia por script.
export default function LoginSuperadmin() {
  const { estado, aviso, reintentar, iniciarSesion } = useSesionSuperadmin()
  const [datos, setDatos] = useState({ nombreUsuario: '', password: '' })
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (estado === 'autenticado') return <Navigate to="/superadmin/panel" replace />
  if (estado === 'verificando' || estado === 'sin-conexion') {
    return <EstadoSesion estado={estado} reintentar={reintentar} />
  }

  const cambiar = (e) => setDatos((previo) => ({ ...previo, [e.target.name]: e.target.value }))

  async function enviar(e) {
    e.preventDefault()
    setErrorServidor('')

    // Validación de formato; el backend siempre vuelve a validar
    const encontrados = {}
    if (!datos.nombreUsuario.trim()) encontrados.nombreUsuario = 'Este campo es obligatorio'
    if (!datos.password) encontrados.password = 'Este campo es obligatorio'
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // evita enviar dos veces con un doble clic
    try {
      // El login no lleva token: una clave incorrecta no cierra ninguna sesión
      const { token } = await llamarApi('/api/superadmin/login', {
        metodo: 'POST',
        cuerpo: { nombreUsuario: datos.nombreUsuario.trim(), password: datos.password },
      })
      await iniciarSesion(token)
    } catch (error) {
      setErrorServidor(error.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <LayoutLogin marca="superadmin" titulo="Iniciar sesión" subtitulo="Acceso al portal administrativo de SIR">
      {aviso && <div className="login-alerta" role="alert">{aviso}</div>}

      <form noValidate onSubmit={enviar} className="login-form">
        <CampoLogin etiqueta="Usuario" nombre="nombreUsuario" valor={datos.nombreUsuario} onCambio={cambiar}
          Icono={User} placeholder="Tu nombre de usuario" autoComplete="username" error={errores.nombreUsuario} />
        <CampoLogin etiqueta="Contraseña" nombre="password" tipo="password" valor={datos.password} onCambio={cambiar}
          Icono={Lock} placeholder="••••••••" autoComplete="current-password" error={errores.password} />

        {errorServidor && <div className="login-alerta" role="alert">{errorServidor}</div>}

        <button type="submit" className="login-boton" disabled={enviando}>
          {enviando ? (
            <><Loader2 className="login-boton-cargando" aria-hidden="true" />Iniciando sesión...</>
          ) : (
            <>Iniciar sesión<ArrowRight className="login-boton-flecha" aria-hidden="true" /></>
          )}
        </button>
      </form>
    </LayoutLogin>
  )
}