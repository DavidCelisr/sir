import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import Campo from '../../components/Campo.jsx'
import DialogoConfirmar from '../../components/DialogoConfirmar.jsx'
import {
  ETIQUETA_AFILIACION, ETIQUETA_ESTADO_CONTRATO, ETIQUETA_ESTADO_EMPRESA, textoDocumento,
} from '../../constants/empresas.js'
import { fechaDia } from '../../utils/fechaDia.js'
import { fechaHora } from '../../utils/formato.js'

// Detalle administrativo de una empresa. El superadministrador consulta sus datos, activa o inactiva
// su acceso y registra las fechas del contrato. No ve casos, clientes, facturas ni usuarios internos.
export default function EmpresaDetalle() {
  const { id } = useParams()
  const { llamar } = useSesionSuperadmin()
  const ubicacion = useLocation()

  const [empresa, setEmpresa] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-existe' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir el detalle
  const [aviso, setAviso] = useState('')

  // Activar / inactivar
  const [confirmando, setConfirmando] = useState(false)
  const [errorEstado, setErrorEstado] = useState('')
  const [cambiando, setCambiando] = useState(false)

  // Fechas del contrato
  const [fechas, setFechas] = useState({ inicio: '', fin: '' })
  const [erroresContrato, setErroresContrato] = useState([])
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga((actual) => (actual === 'listo' ? actual : 'cargando')) // al refrescar no se parpadea
    llamar(`/api/superadmin/empresas/${encodeURIComponent(id)}`)
      .then((respuesta) => {
        if (!activo) return
        setEmpresa(respuesta)
        setFechas({ inicio: respuesta.contrato.inicio ?? '', fin: respuesta.contrato.fin ?? '' })
        setCarga('listo')
      })
      .catch((error) => {
        if (!activo) return
        // 404 = no existe; 400 = el id de la dirección no es un número válido
        setCarga(error.estado === 404 || error.estado === 400 ? 'no-existe' : 'error')
      })
    return () => { activo = false }
  }, [llamar, id, version])

  const volver = `/superadmin/empresas${ubicacion.state?.volver ?? ''}`

  async function cambiarEstado() {
    const nuevo = empresa.estado === 'ACTIVA' ? 'INACTIVA' : 'ACTIVA'
    setCambiando(true)
    setErrorEstado('')
    try {
      await llamar(`/api/superadmin/empresas/${empresa.id}/estado`, { metodo: 'PATCH', cuerpo: { estado: nuevo } })
      setAviso(nuevo === 'ACTIVA' ? 'La empresa fue activada.' : 'La empresa fue inactivada.')
      setConfirmando(false)
      setVersion((v) => v + 1)
    } catch (error) {
      // 409: alguien ya la cambió; el mensaje se muestra en el diálogo y el detalle se refresca de fondo
      setErrorEstado(error.message)
      if (error.estado === 409) setVersion((v) => v + 1)
    } finally {
      setCambiando(false)
    }
  }

  const cambiarFecha = (e) => setFechas((previo) => ({ ...previo, [e.target.name]: e.target.value }))

  async function guardarContrato(inicio, fin) {
    setAviso('')
    setErroresContrato([])
    setGuardando(true)
    try {
      await llamar(`/api/superadmin/empresas/${empresa.id}/contrato`, {
        metodo: 'PATCH',
        cuerpo: { contratoInicio: inicio || null, contratoFin: fin || null },
      })
      setAviso(inicio ? 'Las fechas del contrato fueron guardadas.' : 'Las fechas del contrato fueron quitadas.')
      setVersion((v) => v + 1)
    } catch (error) {
      setErroresContrato(error.errores?.length > 0 ? error.errores : [error.message])
    } finally {
      setGuardando(false)
    }
  }

  function enviarContrato(e) {
    e.preventDefault()
    // Validación de formato; el backend siempre vuelve a validar
    if (!fechas.inicio !== !fechas.fin) {
      setErroresContrato(['Registre las dos fechas del contrato o déjelas vacías'])
      return
    }
    if (fechas.inicio && fechas.fin < fechas.inicio) {
      setErroresContrato(['La fecha final no puede ser anterior a la inicial'])
      return
    }
    guardarContrato(fechas.inicio, fechas.fin)
  }

  if (carga === 'cargando') return <section><p>Cargando empresa…</p></section>

  if (carga === 'no-existe') {
    return (
      <section>
        <h1>Empresa no encontrada</h1>
        <p>La empresa que busca no existe.</p>
        <Link to={volver}>Volver al listado</Link>
      </section>
    )
  }

  if (carga === 'error') {
    return (
      <section>
        <div className="alerta" role="alert">
          No se pudo cargar la empresa.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
        <Link to={volver}>Volver al listado</Link>
      </section>
    )
  }

  const activa = empresa.estado === 'ACTIVA'
  const { responsable, usuarioPrincipal, contrato } = empresa

  return (
    <section>
      <p><Link to={volver}>← Volver al listado</Link></p>
      <h1>{empresa.nombre}</h1>

      {aviso && <div className="exito" role="status">{aviso}</div>}

      <h2>Datos generales</h2>
      <dl className="info-cuenta">
        <dt>Estado</dt>
        <dd>{ETIQUETA_ESTADO_EMPRESA[empresa.estado]}</dd>
        <dt>Afiliación</dt>
        <dd>{ETIQUETA_AFILIACION[empresa.tipoAfiliacion]}</dd>
        <dt>Documento</dt>
        <dd>{textoDocumento(empresa.documento)}</dd>
        <dt>Ubicación</dt>
        <dd>{empresa.ciudad}, {empresa.departamento}</dd>
        <dt>Registrada</dt>
        <dd>{fechaHora(empresa.creadaEn)}</dd>
      </dl>

      <h2>Responsable del registro</h2>
      <dl className="info-cuenta">
        <dt>Nombre</dt>
        <dd>{responsable ? `${responsable.nombres} ${responsable.apellidos}` : '—'}</dd>
        <dt>Identificación</dt>
        <dd>{responsable ? textoDocumento({ tipo: responsable.tipoDocumento, numero: responsable.numeroDocumento }) : '—'}</dd>
        <dt>Correo</dt>
        <dd>{responsable?.correo ?? '—'}</dd>
      </dl>

      <h2>Usuario principal</h2>
      {usuarioPrincipal ? (
        <dl className="info-cuenta">
          <dt>Nombre</dt>
          <dd>{usuarioPrincipal.nombre}</dd>
          <dt>Usuario</dt>
          <dd>{usuarioPrincipal.nombreUsuario}</dd>
          <dt>Correo</dt>
          <dd>{usuarioPrincipal.correo}</dd>
        </dl>
      ) : (
        <p>La empresa todavía no ha creado su usuario principal desde el portal.</p>
      )}

      <h2>Contrato</h2>
      <dl className="info-cuenta">
        <dt>Número</dt>
        <dd>{contrato.numero}</dd>
        <dt>Inicio</dt>
        <dd>{fechaDia(contrato.inicio)}</dd>
        <dt>Fin</dt>
        <dd>{fechaDia(contrato.fin)}</dd>
        <dt>Estado</dt>
        <dd>{ETIQUETA_ESTADO_CONTRATO[contrato.estado]}</dd>
      </dl>
      <p className="ayuda">
        El estado del contrato es solo informativo: no cambia el acceso de la empresa, que depende únicamente de activarla o inactivarla.
      </p>

      <form noValidate onSubmit={enviarContrato}>
        <Campo etiqueta="Fecha de inicio del contrato" nombre="inicio" tipo="date" valor={fechas.inicio}
          onCambio={cambiarFecha} requerido={false} />
        <Campo etiqueta="Fecha de fin del contrato" nombre="fin" tipo="date" valor={fechas.fin}
          onCambio={cambiarFecha} requerido={false} ayuda="Registre las dos fechas o déjelas vacías. Ambos días se incluyen." />

        {erroresContrato.length > 0 && (
          <div className="alerta" role="alert">
            <ul>{erroresContrato.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}

        <div className="acciones">
          <button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar fechas'}</button>
          {contrato.inicio && (
            <button type="button" disabled={guardando} onClick={() => guardarContrato('', '')}>Quitar fechas</button>
          )}
        </div>
      </form>

      <h2>Acceso a SIR</h2>
      <p>
        {activa
          ? 'La empresa está activa: sus usuarios pueden ingresar y operar.'
          : 'La empresa está inactiva: sus usuarios no pueden ingresar ni operar. Su información y su historial se conservan.'}
      </p>
      <div className="acciones">
        <button type="button" onClick={() => { setErrorEstado(''); setConfirmando(true) }}>
          {activa ? 'Inactivar empresa' : 'Activar empresa'}
        </button>
      </div>

      <DialogoConfirmar
        abierto={confirmando}
        titulo={activa ? 'Inactivar empresa' : 'Activar empresa'}
        error={errorEstado}
        enviando={cambiando}
        textoConfirmar={activa ? 'Inactivar' : 'Activar'}
        onConfirmar={cambiarEstado}
        onCancelar={() => { if (!cambiando) setConfirmando(false) }}
      >
        {activa ? (
          <>
            <p>¿Está seguro de inactivar a {empresa.nombre}?</p>
            <p>Ninguno de sus usuarios podrá iniciar sesión ni realizar operaciones mientras esté inactiva. No se elimina nada: su información y su historial se conservan, y podrá activarla de nuevo.</p>
          </>
        ) : (
          <>
            <p>¿Está seguro de activar a {empresa.nombre}?</p>
            <p>Sus usuarios podrán volver a ingresar y operar con normalidad.</p>
          </>
        )}
      </DialogoConfirmar>
    </section>
  )
}