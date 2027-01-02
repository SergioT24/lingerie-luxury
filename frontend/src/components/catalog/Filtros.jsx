import { formatearPrecio } from '../../utils/format'

export const RANGOS_PRECIO = [
  { id: 'todos', nombre: 'Todos los precios', min: 0, max: Infinity },
  { id: 'hasta-20000', nombre: `Hasta ${formatearPrecio(20000)}`, min: 0, max: 20000 },
  { id: '20000-50000', nombre: `${formatearPrecio(20000)} a ${formatearPrecio(50000)}`, min: 20000, max: 50000 },
  { id: 'mas-de-50000', nombre: `Más de ${formatearPrecio(50000)}`, min: 50000, max: Infinity },
]

export const FILTROS_VACIOS = { categorias: [], subcategorias: [], talles: [], colores: [], precio: 'todos' }

export function contarFiltrosActivos(filtros) {
  return (filtros.categorias?.length || 0) + (filtros.subcategorias?.length || 0) + filtros.talles.length + filtros.colores.length + (filtros.precio !== 'todos' ? 1 : 0)
}

/**
 * Panel de filtros de la colección (talle, color y precio).
 * Las opciones se calculan a partir de los productos de la categoría.
 */
export function Filtros({ opciones, filtros, onCambiar, onLimpiar }) {
  const activos = contarFiltrosActivos(filtros)

  const alternar = (clave, valor) => {
    const actuales = filtros[clave]
    const nuevos = actuales.includes(valor) ? actuales.filter((v) => v !== valor) : [...actuales, valor]
    onCambiar({ ...filtros, [clave]: nuevos })
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between border-b border-ink/10 pb-4">
        <h2 className="etiqueta text-ink">Filtros {activos > 0 && <span className="text-wine">({activos})</span>}</h2>
        {activos > 0 && (
          <button type="button" onClick={onLimpiar} className="text-[11px] uppercase tracking-[0.14em] text-wine underline underline-offset-4 hover:text-wine-dark">
            Limpiar
          </button>
        )}
      </div>

      {opciones.categorias?.length > 0 && (
        <fieldset>
          <legend className="etiqueta mb-3 text-ink/70">Categoría</legend>
          <ul className="space-y-2.5">
            {opciones.categorias.map((categoria) => {
              const activo = filtros.categorias?.includes(categoria.slug)
              return (
                <li key={categoria.slug}>
                  <button
                    type="button"
                    onClick={() => alternar('categorias', categoria.slug)}
                    aria-pressed={activo}
                    className={`text-sm font-light transition-colors ${activo ? 'font-normal text-wine' : 'text-ink/75 hover:text-ink'}`}
                  >
                    {categoria.nombre}
                  </button>
                </li>
              )
            })}
          </ul>
        </fieldset>
      )}

      {opciones.subcategorias?.length > 0 && (
        <fieldset>
          <legend className="etiqueta mb-3 text-ink/70">Subcategoría</legend>
          <ul className="space-y-2.5">
            {opciones.subcategorias.map((subcategoria) => {
              const activo = filtros.subcategorias?.includes(subcategoria.slug)
              return (
                <li key={subcategoria.slug}>
                  <button
                    type="button"
                    onClick={() => alternar('subcategorias', subcategoria.slug)}
                    aria-pressed={activo}
                    className={`text-sm font-light transition-colors ${activo ? 'font-normal text-wine' : 'text-ink/75 hover:text-ink'}`}
                  >
                    {subcategoria.nombre}
                  </button>
                </li>
              )
            })}
          </ul>
        </fieldset>
      )}

      {opciones.talles.length > 0 && (
        <fieldset>
          <legend className="etiqueta mb-3 text-ink/70">Talle</legend>
          <div className="flex flex-wrap gap-2">
            {opciones.talles.map((talle) => {
              const activo = filtros.talles.includes(talle)
              return (
                <button
                  key={talle}
                  type="button"
                  onClick={() => alternar('talles', talle)}
                  aria-pressed={activo}
                  className={`min-w-11 border px-3 py-2 text-xs tracking-wider transition-colors ${
                    activo ? 'border-wine bg-wine text-cream' : 'border-ink/15 bg-transparent text-ink hover:border-wine hover:text-wine'
                  }`}
                >
                  {talle}
                </button>
              )
            })}
          </div>
        </fieldset>
      )}

      {opciones.colores.length > 0 && (
        <fieldset>
          <legend className="etiqueta mb-3 text-ink/70">Color</legend>
          <ul className="space-y-2.5">
            {opciones.colores.map((color) => {
              const activo = filtros.colores.includes(color.nombre)
              return (
                <li key={color.nombre}>
                  <button
                    type="button"
                    onClick={() => alternar('colores', color.nombre)}
                    aria-pressed={activo}
                    className={`group flex items-center gap-3 text-sm font-light transition-colors ${
                      activo ? 'text-wine' : 'text-ink/75 hover:text-ink'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                        activo ? 'border-wine ring-1 ring-wine ring-offset-2 ring-offset-cream' : 'border-ink/15'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: color.hex || '#ccc' }} />
                    </span>
                    <span className={activo ? 'font-normal' : ''}>{color.nombre}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </fieldset>
      )}

      <fieldset>
        <legend className="etiqueta mb-3 text-ink/70">Precio</legend>
        <ul className="space-y-2.5">
          {RANGOS_PRECIO.map((rango) => (
            <li key={rango.id}>
              <label className="flex cursor-pointer items-center gap-3 text-sm font-light text-ink/75 hover:text-ink">
                <input
                  type="radio"
                  name="rango-precio"
                  value={rango.id}
                  checked={filtros.precio === rango.id}
                  onChange={() => onCambiar({ ...filtros, precio: rango.id })}
                  className="h-3.5 w-3.5 accent-[#7d2340]"
                />
                <span className={filtros.precio === rango.id ? 'font-normal text-wine' : ''}>{rango.nombre}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  )
}
