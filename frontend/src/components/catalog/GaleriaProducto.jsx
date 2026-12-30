import { useState } from 'react'
import { Icono } from '../ui/Icono'
import { resolverImagen } from '../../utils/imagenes'

/**
 * Galería de la ficha de producto.
 * Recibe las imágenes ordenadas desde la API / JSON demo. La primera es la principal.
 */
export function GaleriaProducto({ imagenes, nombre }) {
  const [indice, setIndice] = useState(0)

  if (!imagenes || imagenes.length === 0) {
    return <div className="aspect-[4/5] bg-shell" />
  }

  const actual = imagenes[Math.min(indice, imagenes.length - 1)]
  const total = imagenes.length
  const mover = (paso) => setIndice((i) => (i + paso + total) % total)

  return (
    <div>
      <div className="group relative aspect-[4/5] overflow-hidden bg-shell">
        <img
          key={actual.id || actual.url}
          src={resolverImagen(actual.url)}
          alt={actual.alt || nombre}
          className="animar-aparecer h-full w-full object-cover"
          decoding="async"
        />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => mover(-1)}
              aria-label="Imagen anterior"
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-cream/85 text-ink backdrop-blur-sm transition-colors hover:bg-cream hover:text-wine"
            >
              <Icono nombre="flecha-izquierda" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => mover(1)}
              aria-label="Imagen siguiente"
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-cream/85 text-ink backdrop-blur-sm transition-colors hover:bg-cream hover:text-wine"
            >
              <Icono nombre="flecha-derecha" className="h-4 w-4" />
            </button>
            <span className="absolute bottom-3 right-3 bg-cream/85 px-2.5 py-1 text-[10px] tracking-[0.18em] text-ink backdrop-blur-sm">
              {indice + 1} / {total}
            </span>
          </>
        )}
      </div>

      {total > 1 && (
        <div className="sin-scrollbar mt-3 flex gap-2.5 overflow-x-auto">
          {imagenes.map((img, i) => (
            <button
              key={img.id || img.url}
              type="button"
              onClick={() => setIndice(i)}
              aria-label={`Ver imagen ${i + 1} de ${nombre}`}
              aria-current={i === indice}
              className={`relative aspect-[4/5] w-20 shrink-0 overflow-hidden bg-shell transition-all ${
                i === indice ? 'ring-2 ring-wine ring-offset-2 ring-offset-cream' : 'opacity-60 hover:opacity-100'
              }`}
            >
              <img src={resolverImagen(img.url)} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
