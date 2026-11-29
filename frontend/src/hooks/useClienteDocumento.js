import { useRef, useState } from 'react'
import { useSesion } from '../auth/SesionContext.jsx'
import { DOCUMENTO_VALIDO, MSG_DOCUMENTO, normalizarDocumento } from '../utils/documento.js'

const DOCUMENTO_INICIAL = { tipoDocumento: '', numeroDocumento: '' }
const NUEVO_INICIAL = { nombre: '', correo: '', telefono: '', departamentoResidencia: '', ciudad: '', direccion: '' }
const OBLIGATORIO = 'Este campo es obligatorio'

// Recupera al cliente por documento. Devuelve todo lo que necesita <DatosCliente>.
// Un 404 de la búsqueda NO es un error: significa que es un cliente nuevo. Si el cliente existe, sus datos se
// muestran sin edición y NO se envían: el servidor usa los almacenados. (Lógica equivalente a la de
// CotizacionNueva; unificarlas queda como pendiente.)
export function useClienteDocumento() {
  const { llamar } = useSesion()
  const [documento, setDocumento] = useState(DOCUMENTO_INICIAL)
  const [estado, setEstado] = useState('sin-buscar') // 'sin-buscar' | 'buscando' | 'existente' | 'nuevo'
  const [existente, setExistente] = useState(null)
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [nuevo, setNuevo] = useState(NUEVO_INICIAL)
  const [errores, setErrores] = useState({})
  const consulta = useRef(0) // descarta respuestas atrasadas

  // Al cambiar el documento, el cliente mostrado ya no corresponde: se invalida cualquier búsqueda
  function cambiarDocumento(e) {
    const { name, value } = e.target
    setDocumento((previo) => ({ ...previo, [name]: value }))
    consulta.current += 1
    setEstado('sin-buscar')
    setExistente(null)
    setErrorBusqueda('')
    setNuevo(NUEVO_INICIAL)
  }

  function cambiarNuevo(e) {
    const { name, value } = e.target
    setNuevo((previo) => ({
      ...previo,
      [name]: value,
      // Al cambiar el departamento, la ciudad elegida ya no corresponde
      ...(name === 'departamentoResidencia' ? { ciudad: '' } : {}),
    }))
  }

  async function buscar() {
    const numeroDoc = normalizarDocumento(documento.numeroDocumento)
    const encontrados = {}
    if (!documento.tipoDocumento) encontrados.tipoDocumento = OBLIGATORIO
    if (!DOCUMENTO_VALIDO.test(numeroDoc)) encontrados.numeroDocumento = MSG_DOCUMENTO
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    const turno = ++consulta.current
    setEstado('buscando')
    setErrorBusqueda('')
    try {
      const parametros = new URLSearchParams({ tipoDocumento: documento.tipoDocumento, numeroDocumento: numeroDoc })
      const ficha = await llamar(`/api/portal/clientes/por-documento?${parametros}`)
      if (turno !== consulta.current) return
      setExistente(ficha)
      setEstado('existente')
    } catch (error) {
      if (turno !== consulta.current) return
      if (error.estado === 404) {
        setEstado('nuevo')
      } else {
        setEstado('sin-buscar')
        setErrorBusqueda(error.message)
      }
    }
  }

  // Revisa el formato antes de enviar (el backend siempre vuelve a validar). Devuelve true si todo está bien.
  function validar() {
    const encontrados = {}
    if (!documento.tipoDocumento) encontrados.tipoDocumento = OBLIGATORIO
    if (!DOCUMENTO_VALIDO.test(normalizarDocumento(documento.numeroDocumento))) encontrados.numeroDocumento = MSG_DOCUMENTO

    // El cliente debe haberse buscado: así se sabe si existe o es nuevo
    if (!encontrados.tipoDocumento && !encontrados.numeroDocumento && estado !== 'existente' && estado !== 'nuevo') {
      encontrados.cliente = 'Busque al cliente con «Buscar cliente» antes de continuar'
    }

    if (estado === 'nuevo') {
      if (!nuevo.nombre.trim()) encontrados.nombre = OBLIGATORIO
      const correo = nuevo.correo.trim()
      if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) encontrados.correo = 'El correo no tiene un formato válido'
      const telefono = nuevo.telefono.trim()
      if (telefono && !/^[0-9+()\s-]{7,20}$/.test(telefono)) encontrados.telefono = 'El teléfono no tiene un formato válido'
      // Los dos campos son opcionales, pero un departamento sin ciudad se descartara
      if (nuevo.departamentoResidencia && !nuevo.ciudad) encontrados.ciudad = 'Elija la ciudad o deje el departamento sin seleccionar'
    }
    setErrores(encontrados)
    return Object.keys(encontrados).length === 0
  }

  // Lo que se envía al backend: con un cliente existente, SOLO el documento
  function datosParaEnviar() {
    const numeroDoc = normalizarDocumento(documento.numeroDocumento)
    if (estado === 'existente') return { tipoDocumento: documento.tipoDocumento, numeroDocumento: numeroDoc }
    return {
      tipoDocumento: documento.tipoDocumento,
      numeroDocumento: numeroDoc,
      nombre: nuevo.nombre,
      correo: nuevo.correo,
      telefono: nuevo.telefono,
      departamento: nuevo.departamentoResidencia, // si se diligencia, viaja junto con la ciudad
      ciudad: nuevo.ciudad,
      direccion: nuevo.direccion,
    }
  }

  return {
    documento, nuevo, estado, existente, errores, errorBusqueda,
    cambiarDocumento, cambiarNuevo, buscar, validar, datosParaEnviar,
  }
}