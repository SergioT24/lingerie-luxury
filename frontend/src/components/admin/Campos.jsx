/** Piezas de formulario compartidas por el panel de administración. */

export function Campo({ etiqueta, nombre, error, ayuda, children, className = '', ...props }) {
  return (
    <div className={className}>
      <label htmlFor={`admin-${nombre}`} className="etiqueta text-[10px] text-ink/55">
        {etiqueta}
      </label>
      {children || (
        <input
          id={`admin-${nombre}`}
          name={nombre}
          aria-invalid={Boolean(error)}
          className={`campo mt-2 ${error ? 'border-wine' : ''}`}
          {...props}
        />
      )}
      {ayuda && !error && <p className="mt-1.5 text-[11px] font-light leading-relaxed text-ink/45">{ayuda}</p>}
      {error && <p className="mt-1.5 text-xs text-wine">{error}</p>}
    </div>
  )
}

export function Casilla({ nombre, etiqueta, descripcion, checked, onChange }) {
  return (
    <label
      htmlFor={`admin-${nombre}`}
      className="flex cursor-pointer items-start gap-3 border border-ink/12 bg-white/50 px-4 py-3 transition-colors hover:border-ink/25"
    >
      <input
        id={`admin-${nombre}`}
        name={nombre}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#7d2340]"
      />
      <span>
        <span className="block text-sm font-normal leading-tight text-ink">{etiqueta}</span>
        {descripcion && <span className="mt-0.5 block text-xs font-light leading-snug text-ink/55">{descripcion}</span>}
      </span>
    </label>
  )
}

export function Insignia({ children, tono = 'neutro' }) {
  const tonos = {
    neutro: 'border-ink/15 text-ink/60',
    vino: 'border-wine/30 bg-wine/5 text-wine',
    oro: 'border-gold/45 bg-gold/10 text-[#7a5a39]',
    verde: 'border-emerald-700/25 bg-emerald-700/5 text-emerald-800',
    apagado: 'border-ink/15 bg-ink/5 text-ink/45',
  }
  return (
    <span className={`inline-block border px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] ${tonos[tono] || tonos.neutro}`}>
      {children}
    </span>
  )
}

export function Aviso({ tipo = 'ok', children, onCerrar }) {
  const estilos =
    tipo === 'error'
      ? 'border-wine/25 bg-wine/5 text-wine'
      : 'border-emerald-700/25 bg-emerald-700/5 text-emerald-900'
  return (
    <div role={tipo === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-4 border px-4 py-3 text-sm font-light leading-relaxed ${estilos}`}>
      <span>{children}</span>
      {onCerrar && (
        <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className="shrink-0 opacity-60 transition-opacity hover:opacity-100">
          ✕
        </button>
      )}
    </div>
  )
}
