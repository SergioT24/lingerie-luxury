import { Link } from 'react-router-dom'
import { resolverImagen } from '../../utils/imagenes'

/** Grilla de categorías de la home (equivalente a las categorías destacadas de Cuesta Blanca). */
export function CategoryTiles({ categorias = [] }) {
  if (categorias.length === 0) return null

  return (
    <section className="contenedor py-16 lg:py-24">
      <div className="mb-9 text-center">
        <p className="etiqueta text-wine">Comprá por categoría</p>
        <h2 className="titulo-seccion mt-3">Explorá la colección</h2>
        <p className="mx-auto mt-4 max-w-xl text-sm font-light leading-relaxed text-ink/60">
          Encontrá tu conjunto ideal o sumá piezas sueltas a tu cajón de básicos favoritos.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {categorias.map((categoria) => (
          <Link
            key={categoria.id}
            to={`/coleccion/${categoria.slug}`}
            className="group relative block aspect-[4/5] overflow-hidden bg-shell"
          >
            <img
              src={resolverImagen(categoria.imagen)}
              alt={categoria.nombre}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-ink/70 via-ink/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3 text-center text-cream sm:p-4">
              <span className="block font-display text-[22px] font-medium leading-tight sm:text-2xl">{categoria.nombre}</span>
              <span className="mt-1.5 block text-[10px] uppercase tracking-[0.2em] text-cream/0 transition-colors duration-500 group-hover:text-cream/85">
                Ver colección
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
