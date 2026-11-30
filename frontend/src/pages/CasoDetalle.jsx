import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import BarraEstados from '../components/casos/BarraEstados.jsx'
import CambiarPropietario from '../components/casos/CambiarPropietario.jsx'
import CancelarCaso from '../components/casos/CancelarCaso.jsx'
import ListaNotas from '../components/casos/ListaNotas.jsx'
import SeccionCertificacion from '../components/casos/SeccionCertificacion.jsx'
import SeccionCliente from '../components/casos/SeccionCliente.jsx'
import SeccionDetalles from '../components/casos/SeccionDetalles.jsx'
import { ESTADOS_TERMINALES, ETIQUETA_ESTADO, ETIQUETA_ORIGEN, avisoDeCancelacion } from '../constants/casos.js'
import { usePestanasCasos } from '../pestanas/PestanasCasos.jsx'
import { fechaHora } from '../utils/formato.js'

// Mientras la gestión no cargue (o falle), ninguna acción queda habilitada: la pantalla nunca adivina permisos
const SIN_PERMISOS = {
  editar: false, cambiarEstado: false, cancelar: false, certificar: false, notasCertificacion: false, editarCliente: false,
}
const SIN_CERTIFICACION = { certificado: false, fecha: null, por: null }

// Una entrada del Feed: solo cambios de propietario y la cancelación. Los nombres son los DE ENTONCES
// y cada entrada trae el estado que tenía el caso en ese momento. En la cancelación es el estado PREVIO.
function EntradaFeed({ evento }) {
  const estado = ETIQUETA_ESTADO[evento.estado] ?? evento.estado
  const esCancelacion = evento.tipo === 'CANCELACION'
  return (
    <li>
      <time dateTime={evento.fecha}>{fechaHora(evento.fecha)}</time>
      {' · '}
      {esCancelacion
        ? <>Caso cancelado por <strong>{evento.usuario}</strong>. Motivo: {evento.motivo}.</>
        : <><strong>{evento.usuario}</strong> cambió el propietario de <strong>{evento.propietarioAnterior}</strong> a <strong>{evento.propietarioNuevo}</strong>.</>}
      {' '}<span className="estado-feed">{esCancelacion ? 'Estado antes de cancelar' : 'Estado del caso'}: {estado}</span>
    </li>
  )
}

// Detalle de un caso: la barra de estados, los datos del caso, los «Detalles» en
// desplegables (cliente, diagnóstico y serial, «Lo realizado», notas internas y certificación) y, a su lado, el Feed.
// Los permisos de cada acción vienen de GET /casos/:id/gestion, calculados por el servidor. Los materiales del caso
// llegan en la rama siguiente. El Técnico ve que el caso viene de una cotización, pero no su número.
function DetalleCaso({ id }) {
  const { llamar } = useSesion()
  const ubicacion = useLocation()
  const navegar = useNavigate()
  const { fijarCodigo, quitar } = usePestanasCasos()

  const [aviso, setAviso] = useState(ubicacion.state?.aviso ?? '') // "El caso 000000XX fue creado…"
  const [caso, setCaso] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-existe' | 'error'
  const [eventos, setEventos] = useState([])
  const [cargaFeed, setCargaFeed] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [gestion, setGestion] = useState(null)
  const [cargaGestion, setCargaGestion] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [propietarios, setPropietarios] = useState([])
  const [cargaPropietarios, setCargaPropietarios] = useState('cargando')
  const [version, setVersion] = useState(0) // sube para volver a pedir el caso, el Feed y la gestión
  const [dialogoPropietario, setDialogoPropietario] = useState(false)
  const [dialogoCancelar, setDialogoCancelar] = useState(false)

  // El aviso viaja en el estado de la navegación, que sobrevive a una recarga:
  // una vez leído se borra, para que no reaparezca al pulsar F5.
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true, state: null })
  }, [ubicacion, navegar])

  // El caso, su Feed y su gestión se piden juntos. En las recargas (después de cualquier cambio) no se vuelve a
  // mostrar «Cargando»: la pantalla se actualiza en su lugar y, si la recarga falla, conserva lo que ya tenía.
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    llamar(`/api/portal/casos/${id}`)
      .then((respuesta) => {
        if (!activo) return
        setCaso(respuesta)
        setCarga('listo')
      })
      .catch((error) => {
        if (!activo) return
        // 404 (no existe o es de otra empresa) y 400 (id que no es un número) se tratan igual
        const noExiste = error.estado === 404 || error.estado === 400
        setCarga((previo) => (noExiste ? 'no-existe' : previo === 'listo' ? previo : 'error'))
      })

    llamar(`/api/portal/casos/${id}/feed`)
      .then((respuesta) => {
        if (!activo) return
        setEventos(respuesta.eventos)
        setCargaFeed('listo')
      })
      .catch(() => { if (activo) setCargaFeed((previo) => (previo === 'listo' ? previo : 'error')) })

    llamar(`/api/portal/casos/${id}/gestion`)
      .then((respuesta) => {
        if (!activo) return
        setGestion(respuesta)
        setCargaGestion('listo')
      })
      .catch(() => { if (activo) setCargaGestion((previo) => (previo === 'listo' ? previo : 'error')) })
    return () => { activo = false }
  }, [llamar, id, version])

  // Los usuarios para el cuadro de propietario salen de /casos/filtros (el Técnico no puede leer /usuarios)
  const cargarPropietarios = useCallback(async () => {
    setCargaPropietarios('cargando')
    try {
      const respuesta = await llamar('/api/portal/casos/filtros')
      setPropietarios(respuesta.propietarios)
      setCargaPropietarios('listo')
    } catch {
      setCargaPropietarios('error')
    }
  }, [llamar])

  useEffect(() => { cargarPropietarios() }, [cargarPropietarios])

  // La pestaña del caso (en la cabecera) muestra su número: se fija al cargar el caso, y se retira si no existe
  useEffect(() => { if (caso) fijarCodigo(caso.id, caso.codigo) }, [caso, fijarCodigo])
  useEffect(() => { if (carga === 'no-existe') quitar(Number(id)) }, [carga, id, quitar])

  // Cualquier cambio hecho en una sección: se muestra el aviso y se vuelve a pedir todo
  const recargar = useCallback((mensaje) => {
    if (mensaje) setAviso(mensaje)
    setVersion((v) => v + 1)
  }, [])

  function alCambiarPropietario(respuesta) {
    setDialogoPropietario(false)
    recargar(`El caso ahora es de ${respuesta.propietario}.`)
  }

  function alCancelar(respuesta) {
    setDialogoCancelar(false)
    recargar(avisoDeCancelacion(respuesta))
  }

  if (carga === 'cargando') return <section><p>Cargando caso…</p></section>

  if (carga === 'no-existe') {
    return (
      <section>
        <h1>Caso no encontrado</h1>
        <p>El caso no existe o no pertenece a su empresa.</p>
        <Link to="/inicio">Volver a la bandeja</Link>
      </section>
    )
  }

  if (carga === 'error') {
    return (
      <section>
        <div className="alerta" role="alert">
          No se pudo cargar el caso.{' '}
          <button type="button" onClick={() => { setCarga('cargando'); setVersion((v) => v + 1) }}>Reintentar</button>
        </div>
        <Link to="/inicio">Volver a la bandeja</Link>
      </section>
    )
  }

  const c = caso
  const permisos = gestion?.permisos ?? SIN_PERMISOS
  const terminado = ESTADOS_TERMINALES.includes(c.estado) // un caso Cerrado o Cancelado no se modifica

  return (
    <section>
      <p><Link to="/inicio">Volver a la bandeja</Link></p>
      <h1>Caso {c.codigo}</h1>

      {aviso && <div className="exito" role="status">{aviso}</div>}

      {/* Barra de estados: el cambio es manual y se confirma con «Marcar status completado» */}
      <BarraEstados casoId={c.id} estado={c.estado} puedeCambiar={permisos.cambiarEstado} onCambiado={() => recargar('El estado del caso fue actualizado.')} />

      {cargaGestion === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar los permisos ni los detalles de gestión; las acciones están desactivadas.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {/* Cancelar: cualquier usuario, desde cualquier estado abierto. Un caso cancelado no se reabre. */}
      {permisos.cancelar && (
        <div className="acciones">
          <button type="button" onClick={() => { setAviso(''); setDialogoCancelar(true) }}>Cancelar caso</button>
        </div>
      )}

      <h2>Datos del caso</h2>
      <dl className="info-cuenta">
        <dt>Estado</dt>
        <dd>{ETIQUETA_ESTADO[c.estado] ?? c.estado}</dd>
        <dt>Origen</dt>
        <dd>
          {ETIQUETA_ORIGEN[c.origen] ?? c.origen}
          {c.cotizacion && <> · <Link to={`/cotizaciones/${c.cotizacion.id}`}>{c.cotizacion.codigo}</Link></>}
        </dd>
        <dt>Propietario</dt>
        <dd>
          <span className="propietario-actual">{c.propietario}</span>
          {/* El mismo mecanismo de la bandeja: se busca un usuario y se elige; se asigna al instante */}
          <button type="button" className="boton-propietario" aria-describedby="nota-propietario-caso"
            disabled={terminado || cargaPropietarios !== 'listo'}
            onClick={() => { setAviso(''); setDialogoPropietario(true) }}>
            Cambiar propietario
          </button>
          <small id="nota-propietario-caso" className="detalle-linea">
            {terminado
              ? 'Un caso cerrado o cancelado no cambia de propietario.'
              : cargaPropietarios === 'cargando' ? 'Cargando usuarios…' : null}
          </small>
          {cargaPropietarios === 'error' && (
            <small className="error" role="alert">
              No se pudieron cargar los usuarios. <button type="button" onClick={cargarPropietarios}>Reintentar</button>
            </small>
          )}
        </dd>
        <dt>Fecha y hora de apertura</dt>
        <dd>{fechaHora(c.fecha)}</dd>
        <dt>Creado por</dt>
        <dd>{c.creadoPor}</dd>
        <dt>Sede</dt>
        <dd>
          {c.sede.nombre} · {c.sede.ciudad}
          <small className="detalle-linea">
            {c.sede.direccion ? `${c.sede.direccion} · ` : ''}Departamento: {c.sede.departamento}
          </small>
        </dd>
      </dl>

      {/* Detalles a la izquierda y, a su lado, el Feed. En pantallas estrechas, uno debajo del otro. */}
      <div className="detalle-caso">
        <section aria-labelledby="titulo-detalles">
          <h2 id="titulo-detalles">Detalles</h2>

          <details className="desplegable">
            <summary>Cliente</summary>
            <SeccionCliente cliente={c.cliente} puedeEditar={permisos.editarCliente} onGuardado={recargar} />
          </details>

          <details className="desplegable" open>
            <summary>Diagnóstico y serial</summary>
            <SeccionDetalles caso={c} puedeEditar={permisos.editar} onGuardado={recargar} />
          </details>

          <details className="desplegable" open>
            <summary>Lo realizado</summary>
            <ListaNotas casoId={c.id} ruta="realizado" entradas={gestion?.realizado ?? []}
              puedeAgregar={permisos.editar} idCampo="texto-realizado" etiqueta="Registrar lo realizado"
              vacio={cargaGestion === 'cargando' ? 'Cargando…' : 'Todavía no hay nada registrado (por ejemplo, si se habló con el cliente, o comentarios).'}
              sinPermiso={terminado ? 'Un caso cerrado o cancelado no admite nuevas entradas.' : null}
              onAgregada={recargar} />
          </details>

          <details className="desplegable">
            <summary>Notas internas</summary>
            <ListaNotas casoId={c.id} ruta="notas-certificacion" entradas={gestion?.notasCertificacion ?? []}
              puedeAgregar={permisos.notasCertificacion} idCampo="texto-nota-certificacion" etiqueta="Agregar una nota interna"
              vacio={cargaGestion === 'cargando' ? 'Cargando…' : 'Todavía no hay notas internas.'}
              sinPermiso={terminado
                ? 'Un caso cerrado o cancelado no admite nuevas notas.'
                : 'Solo el Administrador y el Técnico Líder agregan notas internas.'}
              onAgregada={recargar} />
          </details>

          <details className="desplegable">
            <summary>Certificación</summary>
            {/* Siempre visible; editable solo para el Administrador o Líder que es el propietario actual */}
            <SeccionCertificacion casoId={c.id} certificacion={gestion?.certificacion ?? SIN_CERTIFICACION}
              puedeCertificar={permisos.certificar} onCambiado={recargar} />
          </details>
        </section>

        {/* Feed: solo cambios de propietario y la cancelación */}
        <aside className="feed-lateral" aria-labelledby="titulo-feed">
          <h2 id="titulo-feed">Feed</h2>
          {cargaFeed === 'cargando' && <p>Cargando el Feed…</p>}
          {cargaFeed === 'error' && (
            <div className="alerta" role="alert">
              No se pudo cargar el Feed. <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
            </div>
          )}
          {cargaFeed === 'listo' && eventos.length === 0 && <p>Todavía no hay cambios de propietario en este caso.</p>}
          {cargaFeed === 'listo' && eventos.length > 0 && (
            <ol className="feed">
              {eventos.map((e) => <EntradaFeed key={e.id} evento={e} />)}
            </ol>
          )}
        </aside>
      </div>

      <CambiarPropietario
        abierto={dialogoPropietario} casoIds={[c.id]} propietarios={propietarios}
        onCerrar={() => setDialogoPropietario(false)} onCambiado={alCambiarPropietario}
      />
      <CancelarCaso
        abierto={dialogoCancelar} casoId={c.id} clienteTieneCorreo={Boolean(c.cliente.correo)}
        onCerrar={() => setDialogoCancelar(false)} onCancelado={alCancelar}
      />
    </section>
  )
}

// Cada caso se monta con su propia clave: al pasar de un caso a otro nunca se ve, ni un instante, el anterior
export default function CasoDetalle() {
  const { id } = useParams()
  return <DetalleCaso key={id} id={id} />
}