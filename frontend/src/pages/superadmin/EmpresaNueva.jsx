import { useState } from 'react'
import { Link } from 'react-router'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import FormularioRegistroEmpresa from '../registro/FormularioRegistroEmpresa.jsx'
import { armarSolicitud } from '../registro/solicitud.js'

// Registro directo de una empresa (excepcional: lo normal es la invitación). Es el MISMO formulario
// y la misma lógica del registro por invitación, sin el paso de términos. El número de contrato lo
// asigna el sistema; aquí no se digita.
export default function EmpresaNueva() {
  const { llamar } = useSesionSuperadmin()
  const [resultado, setResultado] = useState(null) // { id, numeroContrato, correo }
  const [intento, setIntento] = useState(0) // cambia la 'key' para empezar un formulario limpio

  async function enviar({ afiliacion, datos }) {
    // Sin token de invitación: la sesión del superadministrador autoriza la petición
    const respuesta = await llamar('/api/superadmin/empresas', {
      metodo: 'POST',
      cuerpo: armarSolicitud(undefined, afiliacion, datos),
    })
    setResultado({ ...respuesta, correo: datos.correo })
  }

  if (resultado) {
    return (
      <section>
        <h1>Empresa registrada</h1>
        <div className="exito" role="status">
          <p>El número de contrato asignado es <strong>{resultado.numeroContrato}</strong>.</p>
          <p>Enviamos un correo de bienvenida a {resultado.correo} con las instrucciones para crear su usuario en el portal.</p>
        </div>
        <div className="acciones">
          <Link to={`/superadmin/empresas/${resultado.id}`} className="boton-enlace">Ver detalle de la empresa</Link>
          <button type="button" onClick={() => { setResultado(null); setIntento((n) => n + 1) }}>Registrar otra empresa</button>
        </div>
      </section>
    )
  }

  return (
    <section>
      <p><Link to="/superadmin/empresas">← Volver al listado</Link></p>
      <h1>Registrar empresa</h1>
      <p>Use esta opción solo cuando la empresa no pueda registrarse con una invitación. Los términos y condiciones se atienden fuera del aplicativo.</p>
      <FormularioRegistroEmpresa key={intento} conTerminos={false} onEnviar={enviar} />
    </section>
  )
}