import { useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import { fechaHora } from '../../utils/formato.js'

// Certificación del caso. Siempre visible. La casilla pertenece al CASO, no al propietario: se
// conserva si el caso se reasigna. Solo la cambia el Administrador o el Técnico Líder que es el propietario actual
// (puedeCertificar viene de GET /casos/:id/gestion); para los demás se ve, pero no es editable.
//  - certificacion: { certificado, fecha, por }. onCambiado(mensaje): se llama al cambiar la casilla.
export default function SeccionCertificacion({ casoId, certificacion, puedeCertificar, onCambiado }) {
  const { llamar } = useSesion()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function cambiar(e) {
    const nuevo = e.target.checked
    setEnviando(true) // desactiva la casilla: evita enviar dos veces con un doble clic
    setError('')
    try {
      await llamar(`/api/portal/casos/${casoId}/certificacion`, { metodo: 'PATCH', cuerpo: { certificado: nuevo } })
      onCambiado(nuevo ? 'El caso fue certificado.' : 'Se quitó la certificación del caso.')
    } catch (err) {
      // 403: dejó de ser el propietario del caso; 409: el caso se cerró o se canceló
      setError(err.errores?.length > 0 ? err.errores.join('. ') : err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div>
      <label htmlFor="casilla-certificacion">
        <input id="casilla-certificacion" type="checkbox" checked={certificacion.certificado}
          disabled={!puedeCertificar || enviando} onChange={cambiar} aria-describedby="nota-certificacion" />
        {' '}Caso certificado
      </label>

      <p role="status">
        {certificacion.certificado
          ? <>Certificado por <strong>{certificacion.por}</strong> el {fechaHora(certificacion.fecha)}.</>
          : 'Sin certificar.'}
      </p>

      <small id="nota-certificacion" className="detalle-linea">
        {puedeCertificar
          ? 'La certificación pertenece al caso y se conserva si el caso se reasigna.'
          : 'Solo el Administrador o el Técnico Líder puede cambiarla, y únicamente cuando es el propietario del caso. La certificación pertenece al caso y se conserva si se reasigna.'}
      </small>

      {error && <div className="alerta" role="alert">{error}</div>}
    </div>
  )
}