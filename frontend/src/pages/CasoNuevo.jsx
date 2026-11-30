import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Campo from '../components/Campo.jsx'
import DatosCliente from '../components/cotizaciones/DatosCliente.jsx'
import { useSesion } from '../auth/SesionContext.jsx'
import { avisoDeCreacion } from '../constants/casos.js'
import { useClienteDocumento } from '../hooks/useClienteDocumento.js'
import { numero } from '../utils/formato.js'

const OBLIGATORIO = 'Este campo es obligatorio'
const LIMITE_DIAGNOSTICO = 2000

// Crear caso sin cotización. Solo el Administrador y el Técnico Líder. El caso nace
// en estado Nuevo. El propietario inicial es OPCIONAL: sin elegir, queda en «Sistema»; si se elige un usuario, el
// Feed registra «de Sistema a X». El serial del equipo (S/N) es obligatorio. El borrador no se guarda.
export default function CasoNuevo() {
  const { llamar } = useSesion()
  const navegar = useNavigate()
  const cliente = useClienteDocumento()

  const [datos, setDatos] = useState({ sedeId: '', propietarioId: '', diagnostico: '', serial: '' })
  const [sedes, setSedes] = useState([])
  const [cargaSedes, setCargaSedes] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [propietarios, setPropietarios] = useState([])
  const [cargaPropietarios, setCargaPropietarios] = useState('cargando')
  const [erroresPagina, setErroresPagina] = useState({})
  const [erroresServidor, setErroresServidor] = useState([])
  const [enviando, setEnviando] = useState(false)

  // Pide las sedes activas. La primera vez deja preseleccionada la sede PRINCIPAL (como en las cotizaciones); si
  // se vuelve a pedir tras un conflicto, conserva la elección y la borra si esa sede ya no está disponible.
  const cargarSedes = useCallback(async (preseleccionar) => {
    setCargaSedes('cargando')
    try {
      const { sedes: lista } = await llamar('/api/portal/sedes')
      setSedes(lista)
      setDatos((previo) => {
        if (preseleccionar && !previo.sedeId) {
          const principal = lista.find((s) => s.esPrincipal)
          return principal ? { ...previo, sedeId: String(principal.id) } : previo
        }
        return lista.some((s) => String(s.id) === previo.sedeId) ? previo : { ...previo, sedeId: '' }
      })
      setCargaSedes('listo')
    } catch {
      setCargaSedes('error')
    }
  }, [llamar])

  // Pide los usuarios para el propietario inicial. Sale de /casos/filtros porque el Técnico Líder no puede leer
  // /usuarios. Solo se ofrecen los ACTIVOS. Tras un conflicto, la elección se borra si ese usuario ya no está.
  const cargarPropietarios = useCallback(async () => {
    setCargaPropietarios('cargando')
    try {
      const respuesta = await llamar('/api/portal/casos/filtros')
      const activos = respuesta.propietarios.filter((p) => !p.eliminado)
      setPropietarios(activos)
      setDatos((previo) => (
        !previo.propietarioId || activos.some((p) => String(p.id) === previo.propietarioId)
          ? previo
          : { ...previo, propietarioId: '' }
      ))
      setCargaPropietarios('listo')
    } catch {
      setCargaPropietarios('error')
    }
  }, [llamar])

  useEffect(() => { cargarSedes(true) }, [cargarSedes])
  useEffect(() => { cargarPropietarios() }, [cargarPropietarios])

  const cambiar = (e) => setDatos((previo) => ({ ...previo, [e.target.name]: e.target.value }))

  async function crear() {
    setErroresServidor([])

    const clienteOk = cliente.validar()
    const propios = {}
    if (!datos.sedeId) propios.sedeId = OBLIGATORIO
    const serial = datos.serial.trim().replace(/\s+/g, ' ')
    if (!serial) propios.serial = OBLIGATORIO
    else if (serial.length < 3 || serial.length > 60) propios.serial = 'Debe tener de 3 a 60 caracteres'
    setErroresPagina(propios)
    if (!clienteOk || Object.keys(propios).length > 0) return

    setEnviando(true) // desactiva el botón: evita crear dos casos con un doble clic
    try {
      const creado = await llamar('/api/portal/casos', {
        metodo: 'POST',
        cuerpo: {
          cliente: cliente.datosParaEnviar(),
          sedeId: Number(datos.sedeId),
          diagnostico: datos.diagnostico,
          serial,
          // Sin elegir, no se envía propietario y el caso queda en «Sistema»
          propietarioId: datos.propietarioId ? Number(datos.propietarioId) : null,
        },
      })
      const asignado = creado.propietarioId ? ` Quedó asignado a ${creado.propietario}.` : ''
      navegar(`/casos/${creado.id}`, { state: { aviso: `${avisoDeCreacion(creado)}${asignado}` } })
    } catch (error) {
      // 409: la sede o el usuario elegido ya no están disponibles. Lo escrito se conserva; las listas se vuelven a pedir.
      setErroresServidor(error.errores?.length > 0 ? error.errores : [error.message])
      if (error.estado === 409) {
        cargarSedes(false)
        cargarPropietarios()
      }
    } finally {
      setEnviando(false)
    }
  }

  const errores = { ...cliente.errores, ...erroresPagina }
  const opcionesSede = sedes.map((s) => ({
    valor: String(s.id),
    etiqueta: `${s.nombre} · ${s.ciudad}${s.esPrincipal ? ' (principal)' : ''}`,
  }))
  const sedeElegida = sedes.find((s) => String(s.id) === datos.sedeId)

  return (
    <section>
      <h1>Crear caso</h1>
      <p>El caso se crea en estado Nuevo. Si no elige un propietario inicial, queda en «Sistema».</p>

      {/* Sin <form> envolvente: un Enter en cualquier campo no debe crear el caso */}
      <div>
        <DatosCliente
          documento={cliente.documento} nuevo={cliente.nuevo} estado={cliente.estado} existente={cliente.existente}
          errores={errores} errorBusqueda={cliente.errorBusqueda}
          onCambioDocumento={cliente.cambiarDocumento} onCambioNuevo={cliente.cambiarNuevo} onBuscar={cliente.buscar}
          ayudaCorreo="Sin correo, el cliente no recibirá el aviso con el enlace para consultar su caso."
        />

        <section className="bloque" aria-labelledby="titulo-caso">
          <h2 id="titulo-caso">Caso</h2>

          {cargaSedes === 'error' ? (
            <div className="alerta" role="alert">
              No se pudieron cargar las sedes. <button type="button" onClick={() => cargarSedes(true)}>Reintentar</button>
            </div>
          ) : (
            <Campo etiqueta="Sede" nombre="sedeId" valor={datos.sedeId} onCambio={cambiar}
              opciones={opcionesSede} disabled={cargaSedes === 'cargando'}
              ayuda={sedeElegida
                ? `Dirección: ${sedeElegida.direccion ?? 'No registrada'} · Departamento: ${sedeElegida.departamento}`
                : 'Sede a la que corresponde el caso.'}
              error={errores.sedeId} />
          )}

          {/* Propietario inicial: opcional. El valor vacío significa «Sistema» (sin técnico asignado) */}
          {cargaPropietarios === 'error' ? (
            <div className="alerta" role="alert">
              No se pudieron cargar los usuarios; el caso se puede crear en «Sistema».{' '}
              <button type="button" onClick={cargarPropietarios}>Reintentar</button>
            </div>
          ) : (
            <div className="campo">
              <label htmlFor="campo-propietarioId">Propietario inicial (opcional)</label>
              <select id="campo-propietarioId" name="propietarioId" value={datos.propietarioId} onChange={cambiar}
                disabled={cargaPropietarios === 'cargando'}>
                <option value="">Sistema (sin técnico)</option>
                {propietarios.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              <small className="ayuda">Si no elige a nadie, el caso queda en «Sistema» y se asigna después desde la bandeja.</small>
            </div>
          )}

          <Campo etiqueta="Serial del equipo (S/N)" nombre="serial" valor={datos.serial} onCambio={cambiar}
            maxLength={60} autoComplete="off" error={errores.serial} />
          <Campo etiqueta="Diagnóstico" nombre="diagnostico" multilinea requerido={false} valor={datos.diagnostico}
            onCambio={cambiar} maxLength={LIMITE_DIAGNOSTICO}
            ayuda={`${numero(datos.diagnostico.length)} de ${numero(LIMITE_DIAGNOSTICO)} caracteres. Se puede completar después, en los detalles del caso.`} />
        </section>

        {Object.keys(errores).length > 0 && <div className="alerta" role="alert">Revise los campos marcados.</div>}
        {erroresServidor.length > 0 && (
          <div className="alerta" role="alert">
            <ul>{erroresServidor.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}

        <div className="acciones">
          <Link to="/inicio">Cancelar</Link>
          <button type="button" onClick={crear} disabled={enviando}>{enviando ? 'Creando…' : 'Crear caso'}</button>
        </div>
      </div>
    </section>
  )
}