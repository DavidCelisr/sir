import { useEffect, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import Campo from '../Campo.jsx'
import DialogoConfirmar from '../DialogoConfirmar.jsx'
import { ETIQUETAS_TIPO_LINEA } from '../../constants/cotizaciones.js'
import { importeValido } from '../../utils/importes.js'
import { fechaHora, pesos } from '../../utils/formato.js'

const OPCIONES_TIPO = [
  { valor: 'SERVICIO_BASICO', etiqueta: ETIQUETAS_TIPO_LINEA.SERVICIO_BASICO },
  { valor: 'SERVICIO_ESPECIALIZADO', etiqueta: ETIQUETAS_TIPO_LINEA.SERVICIO_ESPECIALIZADO },
]
const INICIAL = { tipoServicio: '', descripcionServicio: '', valorServicio: '' }

// Servicios del caso: servicio básico o especializado, con descripción y valor digitados, como en la
// cotización. Se cobran en la factura al cerrar. Los lee cualquier rol; los agregan y quitan el Administrador, el
// Técnico Líder y el Técnico propietario del caso (puedeGestionar viene de GET /casos/:id/gestion). Los servicios de
// la cotización de origen pasaron al caso al crearlo.
export default function SeccionServicios({ casoId, puedeGestionar, terminado }) {
  const { llamar } = useSesion()
  const [datos, setDatos] = useState({ servicios: [], total: '0' })
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0)
  const [formulario, setFormulario] = useState(INICIAL)
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [quitando, setQuitando] = useState(null)
  const [errorQuitar, setErrorQuitar] = useState('')
  const [procesando, setProcesando] = useState(false)

  // En las recargas no se vuelve a mostrar «Cargando», y si fallan se conserva lo que ya estaba en pantalla
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    llamar(`/api/portal/casos/${casoId}/servicios`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga((previo) => (previo === 'listo' ? previo : 'error')) })
    return () => { activo = false }
  }, [llamar, casoId, version])

  const recargar = () => setVersion((v) => v + 1)
  const cambiar = (e) => setFormulario((previo) => ({ ...previo, [e.target.name]: e.target.value }))
  // En el valor solo caben dígitos, coma y punto
  const soloImporte = (e) => setFormulario((previo) => ({ ...previo, valorServicio: e.target.value.replace(/[^\d.,]/g, '') }))

  async function agregar(e) {
    e.preventDefault()
    const descripcion = formulario.descripcionServicio.trim().replace(/\s+/g, ' ')
    const valor = importeValido(formulario.valorServicio)
    const encontrados = {}
    if (!formulario.tipoServicio) encontrados.tipoServicio = 'Este campo es obligatorio'
    if (!descripcion) encontrados.descripcionServicio = 'Este campo es obligatorio'
    if (valor === null) {
      encontrados.valorServicio = 'Escriba un valor mayor que 0, solo números, sin puntos de miles y con hasta 2 decimales'
    }
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // desactiva el botón: evita agregar dos veces con un doble clic
    setErrorServidor('')
    setAviso('')
    try {
      await llamar(`/api/portal/casos/${casoId}/servicios`, {
        metodo: 'POST',
        cuerpo: { tipo: formulario.tipoServicio, descripcion, valor },
      })
      setFormulario(INICIAL)
      setAviso('Servicio agregado.')
      recargar()
    } catch (error) {
      // 403: dejó de ser el propietario; 409: el caso se cerró o se canceló, o se llegó al máximo. Lo escrito se conserva.
      setErrorServidor(error.errores?.length > 0 ? error.errores.join('. ') : error.message)
    } finally {
      setEnviando(false)
    }
  }

  async function confirmarQuitar() {
    setProcesando(true)
    setErrorQuitar('')
    try {
      await llamar(`/api/portal/casos/${casoId}/servicios/${quitando.id}`, { metodo: 'DELETE' })
      setAviso(`Se quitó el servicio «${quitando.descripcion}».`)
      setQuitando(null)
      recargar()
    } catch (error) {
      setErrorQuitar(error.message)
      if (error.estado === 404 || error.estado === 409) recargar()
    } finally {
      setProcesando(false)
    }
  }

  const { servicios } = datos
  const vistaPrevia = importeValido(formulario.valorServicio)

  return (
    <section className="bloque" aria-labelledby="titulo-servicios">
      <h3 id="titulo-servicios">Servicios</h3>
      <p><small>
        Servicio básico y servicio especializado que se cobran al cerrar el caso, junto con los materiales.
        {terminado && ' Un caso cerrado o cancelado no admite cambios en los servicios.'}
        {!terminado && !puedeGestionar && ' Solo el Administrador, el Técnico Líder o el Técnico propietario del caso los agregan o los quitan.'}
      </small></p>

      {aviso && <div className="exito" role="status">{aviso}</div>}
      {carga === 'cargando' && <p>Cargando servicios…</p>}
      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar los servicios. <button type="button" onClick={recargar}>Reintentar</button>
        </div>
      )}
      {carga === 'listo' && servicios.length === 0 && <p>Todavía no hay servicios en este caso.</p>}

      {carga === 'listo' && servicios.length > 0 && (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Descripción</th>
                <th className="num">Valor</th>
                <th>Agregado por</th>
                <th>Fecha y hora</th>
                {puedeGestionar && <th>Acción</th>}
              </tr>
            </thead>
            <tbody>
              {servicios.map((s) => (
                <tr key={s.id}>
                  <td>{ETIQUETAS_TIPO_LINEA[s.tipo]}</td>
                  <td>
                    {s.descripcion}
                    {s.deCotizacion && <small className="detalle-linea">De la cotización</small>}
                  </td>
                  <td className="num">{pesos(s.valor)}</td>
                  <td>{s.agregadoPor}</td>
                  <td>{fechaHora(s.fecha)}</td>
                  {puedeGestionar && (
                    <td>
                      <button type="button" aria-label={`Quitar el servicio ${s.descripcion}`}
                        onClick={() => { setErrorQuitar(''); setAviso(''); setQuitando(s) }}>Quitar</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>Total de servicios (sin IVA)</th>
                <td className="num"><strong>{pesos(datos.total)}</strong></td>
                <td colSpan={puedeGestionar ? 3 : 2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {puedeGestionar && (
        <form noValidate onSubmit={agregar}>
          <h4>Agregar un servicio</h4>
          <Campo etiqueta="Tipo de servicio" nombre="tipoServicio" valor={formulario.tipoServicio}
            onCambio={cambiar} opciones={OPCIONES_TIPO} error={errores.tipoServicio} />
          <Campo etiqueta="Descripción" nombre="descripcionServicio" valor={formulario.descripcionServicio}
            onCambio={cambiar} maxLength={200} autoComplete="off" error={errores.descripcionServicio} />
          <Campo etiqueta="Valor (en pesos)" nombre="valorServicio" valor={formulario.valorServicio}
            onCambio={soloImporte} inputMode="decimal" maxLength={13} autoComplete="off"
            ayuda={vistaPrevia ? `Se agregará como ${pesos(vistaPrevia)}` : 'Solo números, sin puntos de miles. Use coma para los centavos.'}
            error={errores.valorServicio} />
          {errorServidor && <div className="alerta" role="alert">{errorServidor}</div>}
          <div className="acciones">
            <button type="submit" disabled={enviando}>{enviando ? 'Agregando…' : 'Agregar servicio'}</button>
          </div>
        </form>
      )}

      <DialogoConfirmar
        abierto={quitando !== null}
        titulo="Quitar servicio"
        error={errorQuitar}
        enviando={procesando}
        textoConfirmar="Quitar"
        onConfirmar={confirmarQuitar}
        onCancelar={() => { if (!procesando) setQuitando(null) }}
      >
        <p>¿Quitar el servicio «{quitando?.descripcion}» ({quitando ? pesos(quitando.valor) : ''}) del caso?</p>
        <p>Dejará de cobrarse en la factura.</p>
      </DialogoConfirmar>
    </section>
  )
}