import { useState } from 'react'
import { Navigate } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import EstadoSesion from '../components/EstadoSesion.jsx'
import FormularioLogin from './portal/FormularioLogin.jsx'
import FormularioCrearUsuario from './portal/FormularioCrearUsuario.jsx'
import RecuperarPassword from './portal/RecuperarPassword.jsx'
import LayoutLogin from '../components/login/LayoutLogin.jsx'

// Pantalla 2: portal de ingreso, creación del usuario y recuperación de contraseña
// Una sola ruta con tres vistas: "ingreso", "crear" (se cambia con el enlace de abajo) y el flujo de recuperación.
export default function Portal() {
  const { estado, aviso, reintentar } = useSesion()
  const [vista, setVista] = useState('ingreso') // 'ingreso' | 'crear' | 'recuperar'
  const [mensaje, setMensaje] = useState('') // aviso de éxito que se muestra en el ingreso

  // Con sesión válida no tiene sentido ver el login
  if (estado === 'autenticado') return <Navigate to="/inicio" replace />
  if (estado === 'verificando' || estado === 'sin-conexion') {
    return <EstadoSesion estado={estado} reintentar={reintentar} />
  }

  // Al crear el usuario se pasa al ingreso con un mensaje de éxito
  const alCrear = (nombreUsuario) => {
    setMensaje(`El usuario ${nombreUsuario} fue creado. Enviamos la confirmación al correo registrado. Ya puede iniciar sesión.`)
    setVista('ingreso')
  }

  // Al cambiar la contraseña se vuelve al ingreso; no se inicia sesión automáticamente
  const alRecuperar = () => {
    setMensaje('Su contraseña fue actualizada. Ya puede iniciar sesión.')
    setVista('ingreso')
  }

  // La recuperación es un flujo aparte: sin enlace de crear usuario
  if (vista === 'recuperar') {
    return (
      <LayoutLogin titulo="Recuperar contraseña"
        subtitulo="Restablece tu acceso con un código de verificación enviado a tu correo.">
        <RecuperarPassword onTerminado={alRecuperar} onVolver={() => setVista('ingreso')} />
      </LayoutLogin>
    )
  }

  const enIngreso = vista === 'ingreso'

  // El cambio entre "iniciar sesión" y "crear usuario" se hace con el enlace de abajo (antes eran pestañas)
  const pie = enIngreso ? (
    <>¿Aún no tienes usuario?{' '}
      <button type="button" className="login-enlace login-enlace-grande"
        onClick={() => { setVista('crear'); setMensaje('') }}>Crear usuario</button></>
  ) : (
    <>¿Ya tienes usuario?{' '}
      <button type="button" className="login-enlace login-enlace-grande"
        onClick={() => setVista('ingreso')}>Iniciar sesión</button></>
  )

  return (
    <LayoutLogin
      titulo={enIngreso ? 'Iniciar sesión' : 'Crear usuario'}
      subtitulo={enIngreso ? 'Accede a tu panel de control del taller' : 'Diligencia los datos de la Empresa a la que estás vinculado.'}
      pie={pie}
    >
      {/* Aviso si la sesión terminó (vencida o inválida) */}
      {aviso && <div className="login-alerta" role="alert">{aviso}</div>}
      {mensaje && <div className="login-exito" role="status">{mensaje}</div>}

      {enIngreso
        ? <FormularioLogin onOlvido={() => { setMensaje(''); setVista('recuperar') }} />
        : <FormularioCrearUsuario onCreado={alCrear} />}
    </LayoutLogin>
  )
}