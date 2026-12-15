// Campo reutilizable para los formularios de acceso.
export default function CampoLogin({
  etiqueta, nombre, valor, onCambio, tipo = 'text', Icono, opciones, accion, ayuda, error, ...resto
}) {
  const id = `campo-${nombre}`
  const propiedades = {
    id,
    name: nombre,
    value: valor,
    onChange: onCambio,
    className: 'login-input',
    'aria-invalid': error ? 'true' : undefined,
    ...resto,
  }

  return (
    <div className="login-campo">
      <div className="login-etiqueta-fila">
        <label htmlFor={id} className="login-etiqueta">{etiqueta}</label>
        {accion}
      </div>

      <div className={`login-control${Icono ? ' login-control-con-icono' : ''}`}>
        {Icono && <Icono className="login-control-icono" aria-hidden="true" />}
        {opciones ? (
          <select {...propiedades}>
            <option value="">Seleccione…</option>
            {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
          </select>
        ) : (
          <input type={tipo} {...propiedades} />
        )}
      </div>

      {ayuda && <small className="login-ayuda">{ayuda}</small>}
      {error && <small className="login-error-campo" role="alert">{error}</small>}
    </div>
  )
}