import { ESTADOS_CASO } from '../../constants/casos.js'

// Filtros de la bandeja: estado, sede, propietario y rango de fecha de llegada. Cada cambio se aplica al
// instante. Las listas de sedes y propietarios salen de GET /api/portal/casos/filtros (los tres roles la leen).
export default function FiltrosBandeja({ valores, opciones, cargaOpciones, propietarioBloqueado, hayFiltros, onCambio, onQuitar }) {
  const cambiar = (nombre) => (e) => onCambio({ [nombre]: e.target.value })
  const sinOpciones = cargaOpciones !== 'listo'

  return (
    <div className="filtros-bandeja" role="group" aria-label="Filtros de la bandeja">
      <div>
        <label htmlFor="filtro-estado">Estado</label>
        <select id="filtro-estado" value={valores.estado} onChange={cambiar('estado')}>
          <option value="">Todos</option>
          {ESTADOS_CASO.map((e) => <option key={e.valor} value={e.valor}>{e.etiqueta}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="filtro-sede">Sede</label>
        <select id="filtro-sede" value={valores.sedeId} onChange={cambiar('sedeId')} disabled={sinOpciones}>
          <option value="">Todas</option>
          {opciones.sedes.map((s) => (
            <option key={s.id} value={s.id}>{s.nombre} · {s.ciudad}{s.eliminada ? ' (eliminada)' : ''}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filtro-propietario">Propietario</label>
        <select id="filtro-propietario" value={valores.propietarioId} onChange={cambiar('propietarioId')}
          disabled={sinOpciones || propietarioBloqueado}>
          <option value="">Todos</option>
          <option value="sistema">Sistema (sin técnico)</option>
          {opciones.propietarios.map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}{p.eliminado ? ' (eliminado)' : ''}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filtro-desde">Llegada desde</label>
        <input id="filtro-desde" type="date" value={valores.desde} onChange={cambiar('desde')} />
      </div>

      <div>
        <label htmlFor="filtro-hasta">Llegada hasta</label>
        <input id="filtro-hasta" type="date" value={valores.hasta} onChange={cambiar('hasta')} />
      </div>

      {hayFiltros && <button type="button" onClick={onQuitar}>Quitar filtros</button>}

      {propietarioBloqueado && <small>«Mis casos» ya filtra por propietario.</small>}
      {cargaOpciones === 'error' && <small className="error" role="alert">No se pudieron cargar las sedes y los propietarios.</small>}
    </div>
  )
}