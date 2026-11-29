import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN } from '../constants/casos.js'
import { TIPOS_DOCUMENTO } from '../constants/tiposDocumento.js'
import { fechaHora } from '../utils/formato.js'

const etiquetaTipo = (valor) => TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.etiqueta ?? valor

// Detalle de un caso, en SOLO LECTURA: los tres roles lo consultan. Los detalles editables (diagnóstico,
// serial, certificación, notas…), el cambio de estado y de propietario, y el Feed llegan en las ramas siguientes.
// El Técnico ve que el caso viene de una cotización, pero no su número (no accede a Cotizaciones).
export default function CasoDetalle() {
  const { id } = useParams()
  const { llamar } = useSesion()
  const ubicacion = useLocation()
  const navegar = useNavigate()

  const [aviso, setAviso] = useState(ubicacion.state?.aviso ?? '') // "El caso 000000XX fue creado…"
  const [caso, setCaso] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'no-existe' | 'error'
  const [version, setVersion] = useState(0)

  // El aviso viaja en el estado de la navegación, que sobrevive a una recarga:
  // una vez leído se borra, para que no reaparezca al pulsar F5.
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true, state: null })
  }, [ubicacion, navegar])

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    llamar(`/api/portal/casos/${id}`)
      .then((respuesta) => {
        if (!activo) return
        setCaso(respuesta)
        setCarga('listo')
      })
      // 404 (no existe o es de otra empresa) y 400 (id que no es un número) se tratan igual
      .catch((error) => { if (activo) setCarga(error.estado === 404 || error.estado === 400 ? 'no-existe' : 'error') })
    return () => { activo = false }
  }, [llamar, id, version])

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
        <dd>{c.propietario}</dd>
        <dt>Fecha de llegada</dt>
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
    </section>
  )
}