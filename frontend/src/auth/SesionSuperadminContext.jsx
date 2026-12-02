import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { llamarApi, ErrorApi } from '../api/cliente.js'
import { expiracionToken } from './almacen.js'
import { borrarTokenSuperadmin, guardarTokenSuperadmin, leerTokenSuperadmin } from './almacenSuperadmin.js'

const SesionSuperadminContext = createContext(null)
export const useSesionSuperadmin = () => useContext(SesionSuperadminContext)

const AVISO_VENCIDA = 'Su sesión expiró. Inicie sesión de nuevo.'
const AVISO_INVALIDA = 'Su sesión ya no es válida. Inicie sesión de nuevo.'

// Sesión del superadministrador, independiente de la del portal (otro token, otra clave de
// almacenamiento, otro endpoint de verificación). Estados: 'verificando' | 'autenticado' |
// 'anonimo' | 'sin-conexion'. Solo se monta dentro de /superadmin.
export function SesionSuperadminProvider({ children }) {
  const [estado, setEstado] = useState('verificando')
  const [token, setToken] = useState(null)
  const [superadmin, setSuperadmin] = useState(null) // { nombreUsuario, creadoEn }
  const [aviso, setAviso] = useState('')

  // Quita el token del navegador. No lo anula en el servidor (queda como mejora futura,
  // igual que en el portal): sigue siendo válido hasta su vencimiento.
  const cerrarSesion = useCallback((motivo = '') => {
    borrarTokenSuperadmin()
    setToken(null)
    setSuperadmin(null)
    setAviso(motivo)
    setEstado('anonimo')
  }, [])

  // Manejador propio para un 401: no usa el global del portal
  const alVencer = useCallback(() => cerrarSesion(AVISO_VENCIDA), [cerrarSesion])

  const validar = useCallback(async (tokenGuardado) => {
    try {
      const respuesta = await llamarApi('/api/superadmin/sesion', { token: tokenGuardado, alExpirar: alVencer })
      setToken(tokenGuardado)
      setSuperadmin(respuesta.superadmin)
      setAviso('')
      setEstado('autenticado')
    } catch (error) {
      // 401 ya lo atiende alVencer; 403 = el token no es de superadmin o la cuenta ya no existe
      if (error instanceof ErrorApi && error.estado === 403) cerrarSesion(AVISO_INVALIDA)
      else if (!(error instanceof ErrorApi) || error.estado !== 401) setEstado('sin-conexion')
    }
  }, [alVencer, cerrarSesion])

  // Al abrir o recargar la página
  useEffect(() => {
    const guardado = leerTokenSuperadmin()
    if (!guardado) {
      setEstado('anonimo')
      return
    }
    const exp = expiracionToken(guardado)
    if (exp && exp <= Date.now()) {
      cerrarSesion(AVISO_VENCIDA) // ya venció: ni siquiera se consulta al backend
      return
    }
    validar(guardado)
  }, [validar, cerrarSesion])

  // Cierra la sesión a la hora exacta en que vence el token
  useEffect(() => {
    if (!token) return
    const exp = expiracionToken(token)
    if (!exp) return
    const temporizador = setTimeout(() => cerrarSesion(AVISO_VENCIDA), Math.max(exp - Date.now(), 0))
    return () => clearTimeout(temporizador)
  }, [token, cerrarSesion])

  // Después de un login correcto: se guarda el token y se piden los datos de la cuenta
  const iniciarSesion = useCallback(async (nuevoToken) => {
    guardarTokenSuperadmin(nuevoToken)
    await validar(nuevoToken)
  }, [validar])

  const reintentar = useCallback(() => {
    const guardado = leerTokenSuperadmin()
    if (!guardado) return cerrarSesion()
    setEstado('verificando')
    validar(guardado)
  }, [validar, cerrarSesion])

  // Llama al backend con el token de la sesión; un 401 cierra esta sesión (no la del portal)
  const llamar = useCallback(
    (ruta, opciones = {}) => llamarApi(ruta, { ...opciones, token, alExpirar: alVencer }),
    [token, alVencer],
  )

  return (
    <SesionSuperadminContext.Provider
      value={{ estado, aviso, superadmin, iniciarSesion, cerrarSesion, reintentar, llamar }}
    >
      {children}
    </SesionSuperadminContext.Provider>
  )
}