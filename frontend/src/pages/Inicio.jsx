import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import CambiarPropietario from '../components/casos/CambiarPropietario.jsx'
import ClientesCoincidentes from '../components/clientes/ClientesCoincidentes.jsx'
import FiltrosBandeja from '../components/casos/FiltrosBandeja.jsx'
import TablaCasos from '../components/casos/TablaCasos.jsx'
import { ETIQUETA_ESTADO, VISTAS } from '../constants/casos.js'
import { numero } from '../utils/formato.js'

// Claves de la dirección que se envían al backend. Todo lo demás de la URL se ignora (incluidos los antiguos
// "desde" y "hasta": la fecha ahora es una sola, la de apertura).
const CLAVES = ['busqueda', 'vista', 'estado', 'sedeId', 'propietarioId', 'fecha', 'pagina']

// "2026-11-28" -> "28/11/2026"
const fechaLegible = (iso) => iso.split('-').reverse().join('/')

// Bandeja de casos: la pantalla principal del portal, la misma para los tres
// roles. Todos ven todos los casos de la empresa; «Mis casos» muestra solo los abiertos del usuario.
// Administrador y Técnico Líder pueden crear casos; el Técnico solo consulta. Los TRES roles pueden cambiar el
// propietario de los casos seleccionados. Esto es comodidad de interfaz: los permisos reales los aplica el backend.
// La vista, los filtros y la búsqueda viven en la dirección (/inicio?vista=mis&estado=NUEVO…).
export default function Inicio() {
  const { usuario, llamar } = useSesion()
  const [params, setParams] = useSearchParams()
  const puedeCrear = usuario.rol === 'ADMINISTRADOR' || usuario.rol === 'TECNICO_LIDER'

  const valor = (nombre) => params.get(nombre) ?? ''
  const vista = valor('vista') === 'mis' ? 'mis' : 'todos'
  const filtros = {
    estado: valor('estado'), sedeId: valor('sedeId'), propietarioId: valor('propietarioId'), fecha: valor('fecha'),
  }
  const busqueda = valor('busqueda')
  const pagina = /^\d+$/.test(valor('pagina')) && Number(valor('pagina')) >= 1 ? Number(valor('pagina')) : 1
  const hayFiltros = Object.values(filtros).some(Boolean) || Boolean(busqueda)

  // Lo que realmente se pide al backend: solo las claves conocidas
  const consulta = new URLSearchParams()
  for (const clave of CLAVES) if (params.get(clave)) consulta.set(clave, params.get(clave))
  const claveConsulta = consulta.toString()

  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error' | 'filtros-invalidos'
  const [mensajeFiltros, setMensajeFiltros] = useState('')
  const [version, setVersion] = useState(0) // sube para volver a pedir la bandeja
  const [seleccion, setSeleccion] = useState([]) // ids de los casos seleccionados
  const [opciones, setOpciones] = useState({ sedes: [], propietarios: [] })
  const [cargaOpciones, setCargaOpciones] = useState('cargando')
  const [dialogoAbierto, setDialogoAbierto] = useState(false)
  const [aviso, setAviso] = useState('')

  // Cambia uno o varios parámetros de la dirección. Cualquier cambio de filtro vuelve a la primera página.
  function cambiar(cambios) {
    const siguiente = new URLSearchParams(params)
    for (const [clave, nuevoValor] of Object.entries(cambios)) {
      if (!nuevoValor || nuevoValor === 'todos' || (clave === 'pagina' && nuevoValor === '1')) siguiente.delete(clave)
      else siguiente.set(clave, nuevoValor)
    }
    if (!('pagina' in cambios)) siguiente.delete('pagina')
    setAviso('')
    setParams(siguiente)
  }

  // «Mis casos» ya filtra por propietario: al elegirla se quita el filtro de propietario, para no combinarlos
  const cambiarVista = (nueva) => cambiar(nueva === 'mis' ? { vista: 'mis', propietarioId: '' } : { vista: nueva })

  // «Quitar filtros» limpia filtros y búsqueda, y conserva la vista elegida
  const quitarFiltros = () => {
    setAviso('')
    setParams(vista === 'mis' ? { vista: 'mis' } : {})
  }

  // Las listas de los filtros y del selector de propietario se piden una vez
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    llamar('/api/portal/casos/filtros')
      .then((respuesta) => {
        if (!activo) return
        setOpciones(respuesta)
        setCargaOpciones('listo')
      })
      .catch(() => { if (activo) setCargaOpciones('error') })
    return () => { activo = false }
  }, [llamar])

  // La bandeja se pide al abrir la pantalla y cada vez que cambia la dirección o sube 'version'
  useEffect(() => {
    let activo = true
    setCarga('cargando')
    setSeleccion([]) // la selección no sobrevive a un cambio de página, de filtro o de propietario (provisional)
    llamar(`/api/portal/casos?${claveConsulta}`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch((error) => {
        if (!activo) return
        // 400: la dirección trae un valor inválido (por ejemplo, ?estado=XX o una fecha imposible)
        if (error.estado === 400) {
          setMensajeFiltros(error.errores?.join('. ') || error.message)
          setCarga('filtros-invalidos')
        } else {
          setCarga('error')
        }
      })
    return () => { activo = false }
  }, [llamar, claveConsulta, version])

  const alternar = (id) => setSeleccion((previo) => (previo.includes(id) ? previo.filter((x) => x !== id) : [...previo, id]))
  const alternarTodos = () =>
    setSeleccion((previo) => (previo.length === datos.casos.length ? [] : datos.casos.map((c) => c.id)))

  // El cambio de propietario se hizo: se cierra el cuadro, se avisa y se vuelve a pedir la bandeja
  function alCambiarPropietario(respuesta) {
    setDialogoAbierto(false)
    setAviso(
      `${respuesta.cambiados === 1 ? 'El caso' : `Los ${respuesta.cambiados} casos`} ${respuesta.casos.join(', ')} ` +
      `${respuesta.cambiados === 1 ? 'ahora es de' : 'ahora son de'} ${respuesta.propietario}.`,
    )
    setVersion((v) => v + 1)
  }

  // Línea de información: lo que se está viendo y con qué filtros
  const resumen = [`Vista: ${VISTAS.find((v) => v.valor === vista).etiqueta}${vista === 'mis' ? ' (abiertos)' : ''}`]
  if (filtros.estado) resumen.push(`Estado: ${ETIQUETA_ESTADO[filtros.estado] ?? filtros.estado}`)
  if (filtros.sedeId) {
    const sede = opciones.sedes.find((s) => String(s.id) === filtros.sedeId)
    resumen.push(`Sede: ${sede ? `${sede.nombre} · ${sede.ciudad}` : filtros.sedeId}`)
  }
  if (filtros.propietarioId) {
    const propietario = opciones.propietarios.find((p) => String(p.id) === filtros.propietarioId)
    resumen.push(`Propietario: ${filtros.propietarioId === 'sistema' ? 'Sistema' : (propietario?.nombre ?? filtros.propietarioId)}`)
  }
  if (filtros.fecha) resumen.push(`Fecha de apertura: ${fechaLegible(filtros.fecha)}`)
  if (busqueda) resumen.push(`Búsqueda: «${busqueda}»`)

  return (
    <section className="bandeja">
      {/* Encabezado: título y selector de vistas a la izquierda; herramientas a la derecha */}
      <div className="barra-bandeja">
        <div className="encabezado-bandeja">
          <h1>Casos</h1>
          <label htmlFor="vista-casos" className="solo-lectores">Vista de casos</label>
          <select id="vista-casos" className="selector-vista" value={vista} onChange={(e) => cambiarVista(e.target.value)}>
            {VISTAS.map((v) => <option key={v.valor} value={v.valor}>{v.etiqueta}</option>)}
          </select>
        </div>

        <div className="herramientas">
          {/* Solo el Administrador y el Técnico Líder crean casos */}
          {puedeCrear && <Link to="/casos/nuevo" className="boton-enlace">Nuevo</Link>}
          {/* Los tres roles cambian el propietario: actúa sobre los casos seleccionados */}
          <button type="button" disabled={seleccion.length === 0} aria-describedby="nota-propietario"
            onClick={() => { setAviso(''); setDialogoAbierto(true) }}>
            Cambiar propietario
          </button>
          <small id="nota-propietario">
            {seleccion.length === 0 ? 'Seleccione uno o más casos' : `${numero(seleccion.length)} ${seleccion.length === 1 ? 'caso' : 'casos'}`}
          </small>
        </div>
      </div>

      {/* Barra de información */}
      <p className="barra-info" role="status">
        {carga === 'listo' ? `${numero(datos.total)} ${datos.total === 1 ? 'caso' : 'casos'}` : 'Casos'}
        {' · '}{resumen.join(' · ')}
        {seleccion.length > 0 && ` · ${numero(seleccion.length)} ${seleccion.length === 1 ? 'seleccionado' : 'seleccionados'}`}
      </p>

      {aviso && <div className="exito" role="status">{aviso}</div>}

      {/* Con una búsqueda, los clientes que coinciden y el enlace a su ficha */}
      <ClientesCoincidentes busqueda={busqueda} />

      <FiltrosBandeja
        valores={filtros} opciones={opciones} cargaOpciones={cargaOpciones}
        propietarioBloqueado={vista === 'mis'} hayFiltros={hayFiltros}
        onCambio={cambiar} onQuitar={quitarFiltros}
      />

      {carga === 'cargando' && <p>Cargando casos…</p>}

      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar los casos. <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {carga === 'filtros-invalidos' && (
        <div className="alerta" role="alert">
          Los filtros no son válidos: {mensajeFiltros}. <button type="button" onClick={quitarFiltros}>Quitar filtros</button>
        </div>
      )}

      {carga === 'listo' && datos.casos.length === 0 && (
        <p>
          {hayFiltros
            ? 'No hay casos que coincidan con la búsqueda y los filtros.'
            : vista === 'mis'
              ? 'No tiene casos abiertos asignados.'
              : `Todavía no hay casos en la empresa.${puedeCrear ? ' Use «Nuevo» para crear el primero.' : ''}`}
        </p>
      )}

      {carga === 'listo' && datos.casos.length > 0 && (
        <>
          <TablaCasos casos={datos.casos} desplazamiento={(datos.pagina - 1) * datos.porPagina}
            seleccion={seleccion} onAlternar={alternar} onAlternarTodos={alternarTodos} />

          {datos.totalPaginas > 1 && (
            <nav aria-label="Paginación" className="paginacion">
              <button type="button" disabled={pagina <= 1} onClick={() => cambiar({ pagina: String(pagina - 1) })}>Anterior</button>
              <span>Página {datos.pagina} de {datos.totalPaginas}</span>
              <button type="button" disabled={pagina >= datos.totalPaginas} onClick={() => cambiar({ pagina: String(pagina + 1) })}>Siguiente</button>
            </nav>
          )}
        </>
      )}

      <CambiarPropietario
        abierto={dialogoAbierto} casoIds={seleccion} propietarios={opciones.propietarios}
        onCerrar={() => setDialogoAbierto(false)} onCambiado={alCambiarPropietario}
      />
    </section>
  )
}