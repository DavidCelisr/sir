import { useState } from 'react'
import Campo from '../Campo.jsx'
import CamposUbicacion from '../CamposUbicacion.jsx'
import { useSesion } from '../../auth/SesionContext.jsx'
import { TIPOS_DOCUMENTO, etiquetaNumero } from '../../constants/tiposDocumento.js'
import { DOCUMENTO_VALIDO, MSG_DOCUMENTO, normalizarDocumento } from '../../utils/documento.js'
import { ubicacionValida } from '../../utils/ubicacion.js'

const OPCIONES_DOCUMENTO = TIPOS_DOCUMENTO.map((t) => ({ valor: t.valor, etiqueta: t.etiqueta }))
const etiquetaTipo = (valor) => TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.etiqueta ?? valor
const OBLIGATORIO = 'Este campo es obligatorio'

// ¿La ubicación guardada coincide con las listas? Los clientes anteriores a D-35 tienen la ciudad escrita a mano
const sinUbicacion = (c) => !c.departamento && !c.ciudad
const ubicacionAntigua = (c) => !sinUbicacion(c) && !ubicacionValida(c.departamento, c.ciudad)

function inicial(c) {
  const usar = !ubicacionAntigua(c) // una ubicación que no coincide con las listas se pide de nuevo
  return {
    tipoDocumento: c.tipoDocumento,
    numeroDocumento: c.numeroDocumento,
    nombre: c.nombre,
    correo: c.correo ?? '',
    telefono: c.telefono ?? '',
    departamento: usar ? (c.departamento ?? '') : '',
    ciudad: usar ? (c.ciudad ?? '') : '',
    direccion: c.direccion ?? '',
  }
}

// Revisa el formato; el backend siempre vuelve a validar (incluido que la ciudad pertenezca al departamento)
function validar(d) {
  const e = {}
  if (!d.tipoDocumento) e.tipoDocumento = OBLIGATORIO
  if (!DOCUMENTO_VALIDO.test(normalizarDocumento(d.numeroDocumento))) e.numeroDocumento = MSG_DOCUMENTO
  if (!d.nombre.trim()) e.nombre = OBLIGATORIO
  const correo = d.correo.trim()
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) e.correo = 'El correo no tiene un formato válido'
  const telefono = d.telefono.trim()
  if (telefono && !/^[0-9+()\s-]{7,20}$/.test(telefono)) e.telefono = 'El teléfono no tiene un formato válido'
  // Departamento y ciudad van juntos (D-35)
  if (d.departamento && !d.ciudad) e.ciudad = 'Elija la ciudad o deje el departamento sin seleccionar'
  return e
}

// Datos del cliente del caso. Son los datos ACTUALES: corregirlos actualiza la ficha del cliente
// y NO cambia las cotizaciones anteriores. Solo el Administrador y el Técnico Líder los editan
// (puedeEditar viene de GET /casos/:id/gestion). onGuardado(mensaje): se llama al guardar.
export default function SeccionCliente({ cliente, puedeEditar, onGuardado }) {
  const { llamar } = useSesion()
  const [editando, setEditando] = useState(false)
  const [datos, setDatos] = useState(() => inicial(cliente))
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState([])
  const [enviando, setEnviando] = useState(false)

  function abrir() {
    setDatos(inicial(cliente))
    setErrores({})
    setErrorServidor([])
    setEditando(true)
  }

  const cambiar = (e) => {
    const { name, value } = e.target
    setDatos((previo) => ({
      ...previo,
      [name]: value,
      // Al cambiar el departamento, la ciudad elegida ya no corresponde
      ...(name === 'departamento' ? { ciudad: '' } : {}),
    }))
  }

  async function guardar(e) {
    e.preventDefault()
    const encontrados = validar(datos)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // desactiva el botón: evita guardar dos veces con un doble clic
    setErrorServidor([])
    try {
      await llamar(`/api/portal/clientes/${cliente.id}`, {
        metodo: 'PATCH',
        cuerpo: {
          tipoDocumento: datos.tipoDocumento,
          numeroDocumento: normalizarDocumento(datos.numeroDocumento),
          nombre: datos.nombre,
          correo: datos.correo,
          telefono: datos.telefono,
          departamento: datos.departamento,
          ciudad: datos.ciudad,
          direccion: datos.direccion,
        },
      })
      setEditando(false)
      onGuardado('Los datos del cliente fueron actualizados.')
    } catch (error) {
      // 409: ya existe otro cliente con ese documento. Lo escrito se conserva.
      setErrorServidor(error.errores?.length > 0 ? error.errores : [error.message])
    } finally {
      setEnviando(false)
    }
  }

  if (!editando) {
    return (
      <>
        <dl className="info-cuenta">
          <dt>Nombre</dt>
          <dd>{cliente.nombre}</dd>
          <dt>Documento</dt>
          <dd>{etiquetaTipo(cliente.tipoDocumento)} {cliente.numeroDocumento}</dd>
          {cliente.correo && (<><dt>Correo</dt><dd>{cliente.correo}</dd></>)}
          {cliente.telefono && (<><dt>Teléfono</dt><dd>{cliente.telefono}</dd></>)}
          {cliente.departamento && (<><dt>Departamento de residencia</dt><dd>{cliente.departamento}</dd></>)}
          {cliente.ciudad && (<><dt>Ciudad de residencia</dt><dd>{cliente.ciudad}</dd></>)}
          {cliente.direccion && (<><dt>Dirección</dt><dd>{cliente.direccion}</dd></>)}
        </dl>
        {puedeEditar
          ? <div className="acciones"><button type="button" onClick={abrir}>Editar cliente</button></div>
          : <p><small>Solo el Administrador y el Técnico Líder corrigen los datos del cliente.</small></p>}
      </>
    )
  }

  return (
    <form noValidate onSubmit={guardar}>
      <div className="info">
        Los cambios actualizan la ficha del cliente y se ven en todos sus casos. Las cotizaciones anteriores no cambian.
      </div>
      {ubicacionAntigua(cliente) && (
        <div className="info" role="status">
          La ubicación registrada ({cliente.departamento ?? 'sin departamento'}, {cliente.ciudad}) no coincide con las
          listas. Elija el departamento y la ciudad de nuevo, o déjelos vacíos.
        </div>
      )}

      <Campo etiqueta="Tipo de documento" nombre="tipoDocumento" valor={datos.tipoDocumento} onCambio={cambiar}
        opciones={OPCIONES_DOCUMENTO} error={errores.tipoDocumento} />
      <Campo etiqueta={etiquetaNumero(datos.tipoDocumento)} nombre="numeroDocumento" valor={datos.numeroDocumento}
        onCambio={cambiar} maxLength={30} autoComplete="off" error={errores.numeroDocumento} />
      <Campo etiqueta="Nombre completo o razón social" nombre="nombre" valor={datos.nombre} onCambio={cambiar}
        maxLength={150} autoComplete="off" error={errores.nombre} />
      <Campo etiqueta="Correo electrónico" nombre="correo" tipo="email" valor={datos.correo} onCambio={cambiar}
        requerido={false} maxLength={120} autoComplete="off" error={errores.correo} />
      <Campo etiqueta="Teléfono o celular" nombre="telefono" tipo="tel" valor={datos.telefono} onCambio={cambiar}
        requerido={false} maxLength={20} autoComplete="off" error={errores.telefono} />
      <CamposUbicacion datos={datos} errores={errores} onCambio={cambiar} requerido={false}
        etiquetaDepartamento="Departamento de residencia" etiquetaCiudad="Ciudad de residencia" />
      <Campo etiqueta="Dirección" nombre="direccion" valor={datos.direccion} onCambio={cambiar}
        requerido={false} maxLength={200} autoComplete="off" error={errores.direccion} />

      {errorServidor.length > 0 && (
        <div className="alerta" role="alert"><ul>{errorServidor.map((m) => <li key={m}>{m}</li>)}</ul></div>
      )}
      <div className="acciones">
        <button type="button" onClick={() => setEditando(false)} disabled={enviando}>Cancelar</button>
        <button type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar cambios'}</button>
      </div>
    </form>
  )
}