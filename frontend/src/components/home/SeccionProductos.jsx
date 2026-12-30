import { Link } from 'react-router-dom'
import { ProductGrid } from '../catalog/ProductGrid'
import { Icono } from '../ui/Icono'

/** Bloque de home con título, enlace "ver todo" y grilla de productos. */
export function SeccionProductos({ titulo, bajada, productos = [], enlace, enlaceTexto = 'Ver todo', className = '' }) {
  if (productos.length === 0) return null

  return (
    <section className={`contenedor py-16 lg:py-24 ${className}`}>
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="titulo-seccion">{titulo}</h2>
          {bajada && <p className="mt-3 max-w-xl text-sm font-light leading-relaxed text-ink/60">{bajada}</p>}
        </div>
        {enlace && (
          <Link
            to={enlace}
            className="group inline-flex items-center gap-2 border-b border-ink/30 pb-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-ink transition-colors hover:border-wine hover:text-wine"
          >
            {enlaceTexto}
            <Icono nombre="flecha-derecha" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        )}
      </div>
      <ProductGrid productos={productos} />
    </section>
  )
}
