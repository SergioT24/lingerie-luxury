import { Link } from 'react-router-dom'
import { Icono } from '../ui/Icono'
import { Precio } from '../ui/Precio'
import { useFavoritos } from '../../context/favoritosContexto'
import { calcularDescuento } from '../../utils/format'
import { resolverImagen } from '../../utils/imagenes'

/**
 * Tarjeta de producto (grilla de colección, home, favoritos, relacionados).
 * Muestra imagen principal + segunda imagen al hacer hover, como en Cuesta Blanca.
 */
export function ProductCard({ producto, prioridad = false }) {
  const { esFavorito, alternarFavorito } = useFavoritos()
  const favorito = esFavorito(producto.id)
  const descuento = calcularDescuento(producto.precio, producto.precio_anterior)
  const sinStock = Array.isArray(producto.variantes) && producto.variantes.length > 0 && producto.variantes.every((v) => v.stock <= 0)

  return (
    <article className="group animar-aparecer">
      <div className="relative">
        <Link
          to={`/producto/${producto.slug}`}
          className="relative block aspect-[4/5] overflow-hidden bg-shell"
          aria-label={`Ver ${producto.nombre}`}
        >
          <img
            src={resolverImagen(producto.imagen_principal)}
            alt={producto.nombre}
            loading={prioridad ? 'eager' : 'lazy'}
            decoding="async"
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out ${
              producto.imagen_hover ? 'group-hover:scale-[1.03] group-hover:opacity-0' : 'group-hover:scale-[1.04]'
            }`}
          />
          {producto.imagen_hover && (
            <img
              src={resolverImagen(producto.imagen_hover)}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full scale-[1.03] object-cover opacity-0 transition-all duration-700 ease-out group-hover:scale-100 group-hover:opacity-100"
            />
          )}

          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {producto.nuevo && (
              <span className="bg-cream/95 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-ink">
                Nuevo
              </span>
            )}
            {descuento > 0 && (
              <span className="bg-wine px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-cream">
                -{descuento}% OFF
              </span>
            )}
            {sinStock && (
              <span className="bg-ink/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-cream">
                Sin stock
              </span>
            )}
          </div>
        </Link>

        <button
          type="button"
          onClick={() => alternarFavorito(producto)}
          aria-label={favorito ? `Quitar ${producto.nombre} de favoritos` : `Agregar ${producto.nombre} a favoritos`}
          aria-pressed={favorito}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-sm transition-all duration-300 ${
            favorito ? 'bg-wine text-cream' : 'bg-cream/85 text-ink hover:bg-cream hover:text-wine'
          }`}
        >
          <Icono nombre="corazon" className="h-[18px] w-[18px]" relleno={favorito} />
        </button>
      </div>

      <div className="mt-3.5 px-0.5">
        {producto.categoria && (
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink/45">{producto.categoria.nombre}</p>
        )}
        <h3 className="mt-1 font-display text-[19px] font-medium leading-snug text-ink">
          <Link to={`/producto/${producto.slug}`} className="transition-colors hover:text-wine">
            {producto.nombre}
          </Link>
        </h3>
        <Precio className="mt-1.5" precio={producto.precio} precioAnterior={producto.precio_anterior} />
      </div>
    </article>
  )
}
