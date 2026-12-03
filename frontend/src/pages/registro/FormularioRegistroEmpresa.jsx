import { useState } from 'react'
import { validar } from './validaciones.js'
import PasoAfiliacion from './PasoAfiliacion.jsx'
import PasoEmpresa from './PasoEmpresa.jsx'
import PasoPersonaNatural from './PasoPersonaNatural.jsx'
import PasoTerminos from './PasoTerminos.jsx'
import PasoRepresentante from './PasoRepresentante.jsx'

// Pasos de cada tipo de afiliación, después de elegirla
// No hay paso de OTP: el último paso envía el registro.
const PASOS = {
  PERSONA_JURIDICA: ['empresa', 'terminos', 'representante'],
  PERSONA_NATURAL: ['datos', 'terminos'],
}

// Registro directo del superadministrador: los términos se atienden fuera del aplicativo
const PASOS_SIN_TERMINOS = {
  PERSONA_JURIDICA: ['empresa', 'representante'],
  PERSONA_NATURAL: ['datos'],
}

// Todos los campos del formulario, en un solo objeto plano
const DATOS_INICIALES = {
  numeroIdentificacion: '', digitoVerificacion: '', consecutivo: '', razonSocial: '',
  departamento: '', ciudad: '',
  nombres: '', apellidos: '', tipoDocumento: '', numeroDocumento: '', fechaExpedicion: '',
  telefono: '', correo: '', direccion: '',
  nacionalidad1: '', nacionalidad2: '', paisNacimiento: '', ciudadNacimiento: '', profesionOcupacion: '',
}

// Formulario de registro de empresa, compartido por el registro por invitación (/invitacion/:token)
// y el registro directo del superadministrador. Solo dibuja los pasos y valida el formato; QUÉ se envía
// y adónde lo decide quien lo usa: 'onEnviar({ afiliacion, datos })' devuelve una promesa y, si falla,
// lanza el error para que este formulario lo muestre. 'conTerminos' agrega el paso de términos.
export default function FormularioRegistroEmpresa({ onEnviar, conTerminos = true }) {
  const [afiliacion, setAfiliacion] = useState(null)
  const [paso, setPaso] = useState('afiliacion')
  const [datos, setDatos] = useState(DATOS_INICIALES)
  const [errores, setErrores] = useState({}) // errores por campo, del frontend
  const [erroresServidor, setErroresServidor] = useState([]) // errores que devuelve el backend
  const [enviando, setEnviando] = useState(false)

  // Pasos del tipo elegido y posición actual
  const pasos = afiliacion ? (conTerminos ? PASOS : PASOS_SIN_TERMINOS)[afiliacion] : []
  const indice = pasos.indexOf(paso)
  const esUltimo = indice === pasos.length - 1

  // Cada input actualiza su clave en 'datos' usando su atributo name
  const cambiar = (e) => {
    const { name, value } = e.target
    setDatos((previo) => ({
      ...previo,
      [name]: value,
      // Al cambiar el departamento, el municipio anterior ya no corresponde
      ...(name === 'departamento' ? { ciudad: '' } : {}),
    }))
  }

  function elegirAfiliacion(tipo) {
    setAfiliacion(tipo)
    setPaso((conTerminos ? PASOS : PASOS_SIN_TERMINOS)[tipo][0])
    setErrores({})
  }

  function atras() {
    setErrores({})
    setErroresServidor([])
    setPaso(indice === 0 ? 'afiliacion' : pasos[indice - 1])
  }

  // Valida el paso actual: avanza, o envía si es el último
  function continuar() {
    const encontrados = validar(paso, datos)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    if (esUltimo) enviar()
    else setPaso(pasos[indice + 1])
  }

  async function enviar() {
    setEnviando(true)
    setErroresServidor([])
    try {
      await onEnviar({ afiliacion, datos })
    } catch (error) {
      setErroresServidor(error.errores?.length > 0 ? error.errores : [error.message])
    } finally {
      setEnviando(false)
    }
  }

  if (paso === 'afiliacion') return <PasoAfiliacion onElegir={elegirAfiliacion} />

  return (
    // noValidate: la validación la hacemos nosotros, con nuestros mensajes.
    // El envío del formulario (Enter o botón) siempre pasa por continuar().
    <form noValidate onSubmit={(e) => { e.preventDefault(); continuar() }}>
      <p>Paso {indice + 2} de {pasos.length + 1}</p>

      {paso === 'empresa' && <PasoEmpresa datos={datos} errores={errores} onCambio={cambiar} />}
      {paso === 'datos' && <PasoPersonaNatural datos={datos} errores={errores} onCambio={cambiar} />}
      {paso === 'terminos' && <PasoTerminos afiliacion={afiliacion} />}
      {paso === 'representante' && <PasoRepresentante datos={datos} errores={errores} onCambio={cambiar} />}

      {erroresServidor.length > 0 && (
        <div className="alerta" role="alert">
          <ul>{erroresServidor.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}

      <div className="acciones">
        <button type="button" onClick={atras} disabled={enviando}>Atrás</button>
        {/* Desactivado mientras envía: evita registrar dos veces con un doble clic */}
        <button type="submit" disabled={enviando}>
          {enviando
            ? 'Registrando…'
            : paso === 'terminos'
              ? (esUltimo ? 'Aceptar y registrar empresa' : 'Aceptar y continuar')
              : (esUltimo ? 'Registrar empresa' : 'Continuar')}
        </button>
      </div>
    </form>
  )
}