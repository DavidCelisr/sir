import { useState } from 'react'
import { User, Lock, Loader2, ArrowRight } from 'lucide-react'
import CampoLogin from '../../components/login/CampoLogin.jsx'
import { llamarApi } from '../../api/cliente.js'
import { useSesion } from '../../auth/SesionContext.jsx'

// Inicio de sesion. El login no lleva token, así que una clave incorrecta
// no dispara el cierre de sesión global.
export default function FormularioLogin({ onOlvido }) {
  const { iniciarSesion } = useSesion()
  const [datos, setDatos] = useState({ nombreUsuario: '', password: '' })
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [enviando, setEnviando] = useState(false)

  const cambiar = (e) => setDatos((previo) => ({ ...previo, [e.target.name]: e.target.value }))

  async function enviar(e) {
    e.preventDefault()
    setErrorServidor('')

    // Validación de formato, el backend siempre vuelve a validar
    const encontrados = {}
    if (!datos.nombreUsuario.trim()) encontrados.nombreUsuario = 'Este campo es obligatorio'
    if (!datos.password) encontrados.password = 'Este campo es obligatorio'
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // desactiva el botón: evita enviar dos veces con un doble clic
    try {
      const { token } = await llamarApi('/api/auth/login', {
        metodo: 'POST',
        cuerpo: { nombreUsuario: datos.nombreUsuario.trim(), password: datos.password },
      })
      await iniciarSesion(token) // guarda el token y pide usuario y empresa
    } catch (error) {
      // Mensajes del backend: credenciales incorrectas, cuenta desactivada, empresa inactiva
      setErrorServidor(error.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form noValidate onSubmit={enviar} className="login-form">
      <CampoLogin etiqueta="Usuario" nombre="nombreUsuario" valor={datos.nombreUsuario} onCambio={cambiar}
        Icono={User} placeholder="Tu nombre de usuario" autoComplete="username" error={errores.nombreUsuario} />

      {/* RF-11: todos los usuarios pueden recuperar su contraseña */}
      <CampoLogin etiqueta="Contraseña" nombre="password" tipo="password" valor={datos.password} onCambio={cambiar}
        Icono={Lock} placeholder="••••••••" autoComplete="current-password" error={errores.password}
        accion={<button type="button" className="login-enlace" onClick={onOlvido}>¿Olvidaste tu contraseña?</button>} />

      {errorServidor && <div className="login-alerta" role="alert">{errorServidor}</div>}

      <button type="submit" className="login-boton" disabled={enviando}>
        {enviando ? (
          <><Loader2 className="login-boton-cargando" aria-hidden="true" />Iniciando sesión...</>
        ) : (
          <>Iniciar sesión<ArrowRight className="login-boton-flecha" aria-hidden="true" /></>
        )}
      </button>
    </form>
  )
}