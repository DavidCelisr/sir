import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import CambiarPropietario from '../components/casos/CambiarPropietario.jsx'
import { usePestanasCasos } from '../pestanas/PestanasCasos.jsx'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN } from '../constants/casos.js'
import { TIPOS_DOCUMENTO } from '../constants/tiposDocumento.js'
import { fechaHora } from '../utils/formato.js'

const etiquetaTipo = (valor) => TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.etiqueta ?? valor
const TERMINALES = ['CERRADO', 'CANCELADO']

// Una entrada del Feed: solo cambios de propietario y la cancelación. Los nombres son los DE ENTONCES
// y cada entrada trae el estado que tenía el caso en ese momento.
function EntradaFeed({ evento }) {
  const estado = ETIQUETA_ESTADO[evento.estado] ?? evento.estado
  return (
    <li>
      <time dateTime={evento.fecha}>{fechaHora(evento.fecha)}</time>
      {' · '}
      {evento.tipo === 'CANCELACION'
        ? <>Caso cancelado por <strong>{evento.usuario}</strong>. Motivo: {evento.motivo}.</>
        : <><strong>{evento.usuario}</strong> cambió el propietario de <strong>{evento.propietarioAnterior}</strong> a <strong>{evento.propietarioNuevo}</strong>.</>}
      {' '}<span className="estado-feed">Estado del caso: {estado}</span>
    </li>
  )
}

// Detalle de un caso: los tres roles lo consultan y los tres pueden cambiar su propietario.
// Incluye el Feed. Los detalles editables (diagnóstico, serial, certificación, notas y demás) y el cambio de estado llegan
// en la rama siguiente. El Técnico ve que el caso viene de una cotización, pero no su número.
function DetalleCaso({ id }) {
  const { llamar } = useSesion()
  const ubicacion = useLocation()
  const navegar = useNavigate()

  const [aviso, setAviso] = useState(ubicacion.state?.aviso ?? '') // "El caso 000000XX fue creado…"
  const [caso, setCaso] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-existe' | 'error'
  const [eventos, setEventos] = useState([])
  const [cargaFeed, setCargaFeed] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [propietarios, setPropietarios] = useState([])
  const [cargaPropietarios, setCargaPropietarios] = useState('cargando')
  const [version, setVersion] = useState(0) // sube para volver a pedir el caso y el Feed
  const [dialogoAbierto, setDialogoAbierto] = useState(false)

  // El aviso viaja en el estado de la navegación, que sobrevive a una recarga:
  // una vez leído se borra, para que no reaparezca al pulsar F5.
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true, state: null })
  }, [ubicacion, navegar])

  // El caso y su Feed se piden juntos. En las recargas (después de cambiar el propietario) no se vuelve a mostrar
  // «Cargando»: la pantalla se actualiza en su lugar.
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    llamar(`/api/portal/casos/${id}`)
      .then((respuesta) => {
        if (!activo) return
        setCaso(respuesta)
        setCarga('listo')
      })
      // 404 (no existe o es de otra empresa) y 400 (id que no es un número) se tratan igual
      .catch((error) => { if (activo) setCarga(error.estado === 404 || error.estado === 400 ? 'no-existe' : 'error') })

    llamar(`/api/portal/casos/${id}/feed`)
      .then((respuesta) => {
        if (!activo) return
        setEventos(respuesta.eventos)
        setCargaFeed('listo')
      })
      .catch(() => { if (activo) setCargaFeed('error') })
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
  const { fijarCodigo, quitar } = usePestanasCasos()
  useEffect(() => { if (caso) fijarCodigo(caso.id, caso.codigo) }, [caso, fijarCodigo])
  useEffect(() => { if (carga === 'no-existe') quitar(Number(id)) }, [carga, id, quitar])

  function alCambiarPropietario(respuesta) {
    setDialogoAbierto(false)
    setAviso(`El caso ahora es de ${respuesta.propietario}.`)
    setVersion((v) => v + 1)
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
          No se pudo cargar el caso. <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
        <Link to="/inicio">Volver a la bandeja</Link>
      </section>
    )
  }

  const c = caso
  const terminado = TERMINALES.includes(c.estado) // un caso Cerrado o Cancelado no cambia de propietario

  return (
    <section>
      {aviso && <div className="exito" role="status">{aviso}</div>}
      <p><Link to="/inicio">Volver a la bandeja</Link></p>

      <h1>Caso {c.codigo}</h1>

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
            disabled={terminado || cargaPropietarios !== 'listo'} onClick={() => { setAviso(''); setDialogoAbierto(true) }}>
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
      </dl>

      <h2>Sede</h2>
      <dl className="info-cuenta">
        <dt>Sede</dt>
        <dd>{c.sede.nombre} · {c.sede.ciudad}</dd>
        {c.sede.direccion && (<><dt>Dirección de la sede</dt><dd>{c.sede.direccion}</dd></>)}
        <dt>Departamento de la sede</dt>
        <dd>{c.sede.departamento}</dd>
      </dl>

      <h2>Cliente</h2>
      <dl className="info-cuenta">
        <dt>Nombre</dt>
        <dd>{c.cliente.nombre}</dd>
        <dt>Documento</dt>
        <dd>{etiquetaTipo(c.cliente.tipoDocumento)} {c.cliente.numeroDocumento}</dd>
        {c.cliente.correo && (<><dt>Correo</dt><dd>{c.cliente.correo}</dd></>)}
        {c.cliente.telefono && (<><dt>Teléfono</dt><dd>{c.cliente.telefono}</dd></>)}
        {c.cliente.departamento && (<><dt>Departamento de residencia</dt><dd>{c.cliente.departamento}</dd></>)}
        {c.cliente.ciudad && (<><dt>Ciudad de residencia</dt><dd>{c.cliente.ciudad}</dd></>)}
        {c.cliente.direccion && (<><dt>Dirección</dt><dd>{c.cliente.direccion}</dd></>)}
      </dl>

      <h2>Equipo y diagnóstico</h2>
      <dl className="info-cuenta">
        <dt>Serial del equipo (S/N)</dt>
        <dd>
          {c.serial ?? 'Pendiente de registrar'}
          {!c.serial && <small className="detalle-linea">El serial es obligatorio y se completa en los detalles del caso (próxima etapa).</small>}
        </dd>
        <dt>Diagnóstico</dt>
        <dd className="texto-libre">{c.diagnostico ?? 'Sin diagnóstico registrado'}</dd>
      </dl>

      {/* Feed: solo cambios de propietario y la cancelación. Se reubicará junto a «Detalles». */}
      <h2 id="titulo-feed">Feed</h2>
      {cargaFeed === 'cargando' && <p>Cargando el Feed…</p>}
      {cargaFeed === 'error' && (
        <div className="alerta" role="alert">
          No se pudo cargar el Feed. <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}
      {cargaFeed === 'listo' && eventos.length === 0 && <p>Todavía no hay cambios de propietario en este caso.</p>}
      {cargaFeed === 'listo' && eventos.length > 0 && (
        <ol className="feed" aria-labelledby="titulo-feed">
          {eventos.map((e) => <EntradaFeed key={e.id} evento={e} />)}
        </ol>
      )}

      <CambiarPropietario
        abierto={dialogoAbierto} casoIds={[c.id]} propietarios={propietarios}
        onCerrar={() => setDialogoAbierto(false)} onCambiado={alCambiarPropietario}
      />
    </section>
  )
}

// Cada caso se monta con su propia clave: al pasar de un caso a otro nunca se ve, ni un instante, el anterior
export default function CasoDetalle() {
  const { id } = useParams()
  return <DetalleCaso key={id} id={id} />
}