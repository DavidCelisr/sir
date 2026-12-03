import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { llamarApi } from '../api/cliente.js'
import { armarSolicitud } from './registro/solicitud.js'
import FormularioRegistroEmpresa from './registro/FormularioRegistroEmpresa.jsx'
import Exito from './registro/Exito.jsx'

// Pantalla 1: registro de empresa por invitación. Verifica el enlace y, si sigue vigente,
// muestra el formulario compartido (con el paso de términos).
export default function RegistroEmpresa() {
  const { token } = useParams() // el :token de la URL /invitacion/:token

  // 'cargando' | 'valida' | 'invalida' | 'error'
  const [estadoToken, setEstadoToken] = useState('cargando')
  const [resultado, setResultado] = useState(null) // { numeroContrato, correo } al terminar

  // Al abrir el enlace, se consulta si la invitación sigue vigente
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    async function verificar() {
      try {
        await llamarApi(`/api/registro/invitaciones/${encodeURIComponent(token)}`)
        if (activo) setEstadoToken('valida')
      } catch (error) {
        // 404 = inexistente, vencida o ya usada; otro fallo = problema de conexión
        if (activo) setEstadoToken(error.estado === 404 ? 'invalida' : 'error')
      }
    }
    verificar()
    return () => { activo = false }
  }, [token])

  // POST /api/registro/empresas. Los errores que no son de la invitación los muestra el formulario.
  async function enviar({ afiliacion, datos }) {
    try {
      const respuesta = await llamarApi('/api/registro/empresas', {
        metodo: 'POST',
        cuerpo: armarSolicitud(token, afiliacion, datos),
      })
      setResultado({ ...respuesta, correo: datos.correo })
    } catch (error) {
      // 404: la invitación venció o se usó mientras se llenaba el formulario
      if (error.estado === 404) return setEstadoToken('invalida')
      throw error
    }
  }

  // --- Qué se muestra según el estado ---
  if (estadoToken === 'cargando') return <main><p>Verificando invitación…</p></main>

  if (estadoToken === 'invalida') {
    // Mensaje provisional
    return (
      <main>
        <h1>Invitación no válida</h1>
        <p>La invitación no es válida o ya no está vigente. Solicite una nueva.</p>
      </main>
    )
  }

  if (estadoToken === 'error') {
    return <main><p>No se pudo verificar la invitación. Intente de nuevo más tarde.</p></main>
  }

  if (resultado) {
    return <main><Exito numeroContrato={resultado.numeroContrato} correo={resultado.correo} /></main>
  }

  return (
    <main>
      <h1>Registro de empresa</h1>
      <FormularioRegistroEmpresa onEnviar={enviar} />
    </main>
  )
}